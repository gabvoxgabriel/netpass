-- Add INTECU voucher password alongside the existing username (`code`) column.
-- Voucher credentials (`code` and `password`) remain strictly server-side and are
-- returned only by the ownership-verified `get-voucher` Edge Function for paid orders.

ALTER TABLE public.vouchers
  ADD COLUMN IF NOT EXISTS password text;

COMMENT ON COLUMN public.vouchers.code IS 'INTECU Wi-Fi voucher username.';
COMMENT ON COLUMN public.vouchers.password IS 'INTECU Wi-Fi voucher password paired with vouchers.code.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'vouchers_password_not_blank'
      AND conrelid = 'public.vouchers'::regclass
  ) THEN
    ALTER TABLE public.vouchers
      ADD CONSTRAINT vouchers_password_not_blank
      CHECK (password IS NULL OR length(btrim(password)) > 0);
  END IF;
END $$;
