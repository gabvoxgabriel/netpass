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

const explicitMockFlag = (import.meta.env.VITE_USE_MOCK_ADAPTER as string | undefined)?.trim()
const speedTestUrl =
  (import.meta.env.VITE_SPEED_TEST_URL as string | undefined)?.trim() ||
  'https://speed.cloudflare.com/__down?bytes=1500000'
const speedTestPingUrl =
  (import.meta.env.VITE_SPEED_TEST_PING_URL as string | undefined)?.trim() ||
  'https://speed.cloudflare.com/__down?bytes=0'

export const env = {
  supabaseUrl,
  supabaseAnonKey,
  isSupabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
  /**
   * Uses the in-memory mock adapter when explicitly requested OR when public Supabase
   * environment variables have not yet been configured for local development.
   */
  useMockAdapter:
    explicitMockFlag === 'true' ||
    (explicitMockFlag !== 'false' && (!supabaseUrl || !supabaseAnonKey)),
  speedTestUrl,
  speedTestPingUrl,
} as const
