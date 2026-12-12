/**
 * Public frontend environment configuration.
 * ONLY `VITE_*` public variables are read here.
 * NEVER expose Supabase `service_role` keys or payment gateway secret keys to the client.
 */
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  ''

const explicitDataMode = (import.meta.env.VITE_DATA_MODE as string | undefined)
  ?.trim()
  .toLowerCase()
const explicitMockFlag = (import.meta.env.VITE_USE_MOCK_ADAPTER as string | undefined)
  ?.trim()
  .toLowerCase()
const speedTestUrl =
  (import.meta.env.VITE_SPEED_TEST_URL as string | undefined)?.trim() ||
  'https://speed.cloudflare.com/__down?bytes=1500000'
const speedTestPingUrl =
  (import.meta.env.VITE_SPEED_TEST_PING_URL as string | undefined)?.trim() ||
  'https://speed.cloudflare.com/__down?bytes=0'

const useMockAdapter =
  explicitDataMode === 'supabase'
    ? false
    : explicitDataMode === 'mock'
      ? true
      : explicitMockFlag === 'true' ||
        (explicitMockFlag !== 'false' && (!supabaseUrl || !supabaseAnonKey))

export const env = {
  supabaseUrl,
  supabaseAnonKey,
  isSupabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
  dataMode: useMockAdapter ? ('mock' as const) : ('supabase' as const),
  /**
   * Uses the in-memory mock adapter only when explicitly requested via
   * `VITE_DATA_MODE=mock` / `VITE_USE_MOCK_ADAPTER=true` (or when neither
   * `VITE_DATA_MODE=supabase` nor Supabase credentials are configured).
   */
  useMockAdapter,
  speedTestUrl,
  speedTestPingUrl,
} as const
