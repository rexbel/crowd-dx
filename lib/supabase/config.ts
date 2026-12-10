// Public values: the project URL and publishable key ship to every browser anyway,
// and access is enforced by Row Level Security. Env vars override them when set.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wyrfsohboescwjpswexl.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_nZB9FFVrcaBI_GVfdSb9sw_DDfrcNPM";
