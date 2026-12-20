/**
 * Public settings read from .env.local at build time.
 * Only NEXT_PUBLIC_* values are available in a static export, and they end up in
 * the browser bundle, so never put a secret here.
 */
export const env = {
  // Without a trailing slash, so "${supabaseUrl}/auth/v1/..." never becomes "//auth".
  supabaseUrl: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+$/, ""),
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
};

export const isSupabaseConfigured =
  env.supabaseUrl.length > 0 &&
  env.supabaseAnonKey.length > 0 &&
  !env.supabaseAnonKey.startsWith("paste-");
