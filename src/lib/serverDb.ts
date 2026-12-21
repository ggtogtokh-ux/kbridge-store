import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Public site URL. On Vercel the real production domain wins (it follows a custom domain once one is
 * attached), so a stale NEXT_PUBLIC_SITE_URL can't break share links or QPay callbacks.
 */
export const SITE_URL = (
  (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
  || process.env.NEXT_PUBLIC_SITE_URL
  || 'https://kbridge-store.vercel.app'
).replace(/\/$/, '');

/** Read-only anon client for server components (metadata, sitemap). Respects RLS. */
export function publicDb(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export function fmtMnt(n: number) {
  return `${Math.round(n).toLocaleString('en-US')}₮`;
}

export function clip(s: string | null | undefined, n = 150) {
  const t = (s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}
