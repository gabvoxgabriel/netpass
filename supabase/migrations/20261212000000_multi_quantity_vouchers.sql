-- Multi-quantity voucher purchases (1-10 per checkout) and public stock availability helper.
-- Security invariants:
--   * Prices remain strictly server-authoritative in integer kobo.
--   * `public.purchases` allows multiple rows per transaction_id while strictly enforcing UNIQUE(voucher_id)
--     so no voucher code can ever be assigned twice.
--   * Reservation locks exact `p_quantity` available vouchers atomically with FOR UPDATE SKIP LOCKED
--     and raises an exception if stock is insufficient so nothing is partially reserved.

-- 1. Add bounded `quantity` column (1..10) to `public.transactions`
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS quantity integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'transactions_quantity_check'
      AND conrelid = 'public.transactions'::regclass
  ) THEN
    ALTER TABLE public.transactions
      ADD CONSTRAINT transactions_quantity_check
      CHECK (quantity >= 1 AND quantity <= 10);
  END IF;
END $$;

COMMENT ON COLUMN public.transactions.quantity IS
  'Number of vouchers purchased in this transaction (1..10). Server computes amount_kobo = package.price_kobo * quantity.';

-- 2. Drop any UNIQUE constraint or UNIQUE index on `public.purchases(transaction_id)`
--    while keeping / enforcing UNIQUE(voucher_id) so a voucher can never be sold twice.
DO $$
DECLARE
  v_tx_attnum smallint;
  v_voucher_attnum smallint;
  v_rec record;
  v_has_voucher_unique boolean := false;
BEGIN
  SELECT attnum
  INTO v_tx_attnum
  FROM pg_attribute
  WHERE attrelid = 'public.purchases'::regclass
    AND attname = 'transaction_id'
    AND NOT attisdropped;

  SELECT attnum
  INTO v_voucher_attnum
  FROM pg_attribute
  WHERE attrelid = 'public.purchases'::regclass
    AND attname = 'voucher_id'
    AND NOT attisdropped;

  -- Drop any single-column UNIQUE constraint on purchases(transaction_id)
  IF v_tx_attnum IS NOT NULL THEN
    FOR v_rec IN
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'public.purchases'::regclass
        AND contype = 'u'
        AND conkey = ARRAY[v_tx_attnum]
    LOOP
      EXECUTE format('ALTER TABLE public.purchases DROP CONSTRAINT IF EXISTS %I', v_rec.conname);
    END LOOP;

    -- Drop any remaining standalone single-column UNIQUE index on purchases(transaction_id)
    FOR v_rec IN
      SELECT c.relname AS index_name, n.nspname AS schema_name
      FROM pg_index i
      JOIN pg_class c ON c.oid = i.indexrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE i.indrelid = 'public.purchases'::regclass
        AND i.indisunique = true
        AND i.indisprimary = false
        AND (i.indkey::smallint[]) = ARRAY[v_tx_attnum]
        AND NOT EXISTS (
          SELECT 1 FROM pg_constraint con WHERE con.conindid = i.indexrelid
        )
    LOOP
      EXECUTE format('DROP INDEX IF EXISTS %I.%I', v_rec.schema_name, v_rec.index_name);
    END LOOP;
  END IF;

  -- Verify / enforce UNIQUE(voucher_id) on public.purchases
  IF v_voucher_attnum IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM pg_index i
      WHERE i.indrelid = 'public.purchases'::regclass
        AND i.indisunique = true
        AND (i.indkey::smallint[]) = ARRAY[v_voucher_attnum]
    )
    INTO v_has_voucher_unique;

    IF NOT v_has_voucher_unique THEN
      ALTER TABLE public.purchases
        ADD CONSTRAINT purchases_voucher_id_key UNIQUE (voucher_id);
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_purchases_transaction_id
  ON public.purchases (transaction_id);

-- 3. Update `reserve_voucher_for_order` to atomically reserve `p_quantity` available vouchers
DROP FUNCTION IF EXISTS public.reserve_voucher_for_order(uuid, text);
DROP FUNCTION IF EXISTS public.reserve_voucher_for_order(uuid, text, integer);
DROP FUNCTION IF EXISTS public.reserve_voucher_for_order(uuid, text, integer, integer);

CREATE OR REPLACE FUNCTION public.reserve_voucher_for_order(
  p_transaction_id uuid,
  p_package_id text,
  p_hold_minutes integer DEFAULT 15,
  p_quantity integer DEFAULT 1
)
RETURNS uuid[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_voucher_ids uuid[];
  v_hold_until timestamptz;
  v_updated_count integer;
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 10 THEN
    RAISE EXCEPTION 'Invalid voucher quantity: must be between 1 and 10'
      USING ERRCODE = '22023';
  END IF;

  -- Sweep expired reservations first so released stock can be claimed immediately
  UPDATE public.vouchers
  SET
    status = 'available',
    reserved_for_transaction_id = NULL,
    reserved_until = NULL
  WHERE status = 'reserved'
    AND reserved_until IS NOT NULL
    AND reserved_until < now();

  -- Lock p_quantity available vouchers atomically without blocking concurrent buyers
  SELECT array_agg(locked.id)
  INTO v_voucher_ids
  FROM (
    SELECT id
    FROM public.vouchers
    WHERE package_id = p_package_id
      AND status = 'available'
    ORDER BY created_at ASC
    LIMIT p_quantity
    FOR UPDATE SKIP LOCKED
  ) AS locked;

  IF v_voucher_ids IS NULL OR coalesce(array_length(v_voucher_ids, 1), 0) < p_quantity THEN
    RAISE EXCEPTION 'Insufficient voucher stock for requested quantity'
      USING ERRCODE = 'P0001';
  END IF;

  v_hold_until := now() + make_interval(mins => GREATEST(coalesce(p_hold_minutes, 15), 1));

  UPDATE public.vouchers
  SET
    status = 'reserved',
    reserved_for_transaction_id = p_transaction_id,
    reserved_until = v_hold_until
  WHERE id = ANY(v_voucher_ids)
    AND status = 'available';

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;

  IF v_updated_count <> p_quantity THEN
    RAISE EXCEPTION 'Insufficient voucher stock for requested quantity'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN v_voucher_ids;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_voucher_for_order(uuid, text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reserve_voucher_for_order(uuid, text, integer, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_voucher_for_order(uuid, text, integer, integer) TO service_role;

-- 4. Update `finalize_paid_order` to mark all reserved vouchers for the transaction as `sold`
--    and insert one `public.purchases` row per voucher in a single transaction-safe operation.
DROP FUNCTION IF EXISTS public.finalize_paid_order(uuid);
DROP FUNCTION IF EXISTS public.finalize_paid_order(uuid, timestamptz);

CREATE OR REPLACE FUNCTION public.finalize_paid_order(
  p_transaction_id uuid,
  p_paid_at timestamptz DEFAULT now()
)
RETURNS uuid[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx public.transactions%ROWTYPE;
  v_expected_qty integer;
  v_existing_purchase_ids uuid[];
  v_reserved_voucher_ids uuid[];
  v_selected_voucher_ids uuid[];
  v_updated_count integer;
  v_purchase_ids uuid[];
  v_effective_paid_at timestamptz;
BEGIN
  SELECT *
  INTO v_tx
  FROM public.transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction % not found', p_transaction_id
      USING ERRCODE = 'P0002';
  END IF;

  v_expected_qty := GREATEST(coalesce(v_tx.quantity, 1), 1);
  v_effective_paid_at := coalesce(v_tx.paid_at, p_paid_at, now());

  -- Idempotency check: if already fulfilled for the full quantity, ensure status = paid and return IDs
  SELECT array_agg(id ORDER BY created_at ASC)
  INTO v_existing_purchase_ids
  FROM public.purchases
  WHERE transaction_id = p_transaction_id;

  IF coalesce(array_length(v_existing_purchase_ids, 1), 0) >= v_expected_qty THEN
    UPDATE public.transactions
    SET
      status = 'paid',
      paid_at = v_effective_paid_at
    WHERE id = p_transaction_id
      AND (status <> 'paid' OR paid_at IS NULL);

    RETURN v_existing_purchase_ids;
  END IF;

  -- Lock all vouchers currently reserved for this transaction
  SELECT array_agg(locked.id)
  INTO v_reserved_voucher_ids
  FROM (
    SELECT id
    FROM public.vouchers
    WHERE reserved_for_transaction_id = p_transaction_id
      AND package_id = v_tx.package_id
      AND status = 'reserved'
    ORDER BY created_at ASC
    FOR UPDATE
  ) AS locked;

  IF v_reserved_voucher_ids IS NULL OR coalesce(array_length(v_reserved_voucher_ids, 1), 0) < v_expected_qty THEN
    RAISE EXCEPTION 'No reserved voucher found for transaction % (expected %, found %)',
      p_transaction_id,
      v_expected_qty,
      coalesce(array_length(v_reserved_voucher_ids, 1), 0)
      USING ERRCODE = 'P0001';
  END IF;

  v_selected_voucher_ids := v_reserved_voucher_ids[1:v_expected_qty];

  -- Convert all selected reserved vouchers to `sold`
  UPDATE public.vouchers
  SET
    status = 'sold',
    reserved_until = NULL
  WHERE id = ANY(v_selected_voucher_ids)
    AND status = 'reserved'
    AND reserved_for_transaction_id = p_transaction_id;

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;

  IF v_updated_count <> v_expected_qty THEN
    RAISE EXCEPTION 'Unable to finalize all reserved vouchers for transaction %', p_transaction_id
      USING ERRCODE = 'P0001';
  END IF;

  -- Insert one purchase row per sold voucher (UNIQUE(voucher_id) guarantees zero double-assignment)
  WITH inserted AS (
    INSERT INTO public.purchases (
      transaction_id,
      user_id,
      package_id,
      voucher_id
    )
    SELECT
      v_tx.id,
      v_tx.user_id,
      v_tx.package_id,
      v_id
    FROM unnest(v_selected_voucher_ids) AS v_id
    RETURNING id
  )
  SELECT array_agg(id) INTO v_purchase_ids FROM inserted;

  UPDATE public.transactions
  SET
    status = 'paid',
    paid_at = v_effective_paid_at
  WHERE id = p_transaction_id;

  RETURN v_purchase_ids;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_paid_order(uuid, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.finalize_paid_order(uuid, timestamptz) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_paid_order(uuid, timestamptz) TO service_role;

-- 5. Safe read-only helper exposing ONLY integer stock count for an active package (zero voucher credentials)
CREATE OR REPLACE FUNCTION public.get_package_available_stock(p_package_id text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM public.vouchers v
  INNER JOIN public.packages p ON p.id = v.package_id
  WHERE v.package_id = p_package_id
    AND p.is_active = true
    AND v.status = 'available';
$$;

REVOKE ALL ON FUNCTION public.get_package_available_stock(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_package_available_stock(text) TO anon, authenticated, service_role;
