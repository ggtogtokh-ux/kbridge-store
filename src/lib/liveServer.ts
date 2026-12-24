import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Service-role Supabase client (server only — bypasses RLS). */
export function adminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export function cfConfig() {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token) return null;
  return {
    base: `https://api.cloudflare.com/client/v4/accounts/${account}/stream/live_inputs`,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  };
}

/** Pull a readable message out of a Cloudflare API error body. */
export function cfErrorMessage(body: string): string {
  try {
    const j = JSON.parse(body);
    const e = j?.errors?.[0];
    if (e) return `${e.code ?? ''} ${e.message ?? ''}`.trim();
  } catch { /* not JSON */ }
  return body.slice(0, 200);
}

export type Seller = { userId: string; role: string; storeId: string | null };

/**
 * Verify the caller from the `Authorization: Bearer <supabase access token>` header.
 * Only admins and sellers that own a store may manage live streams.
 */
export async function requireSeller(req: Request, db: SupabaseClient): Promise<Seller | { error: string; status: number }> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return { error: 'Нэвтэрч орсны дараа лайв эхлүүлнэ үү', status: 401 };

  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) return { error: 'Нэвтрэлтийн хугацаа дууссан байна. Дахин нэвтэрнэ үү', status: 401 };

  const [{ data: profile }, { data: store }] = await Promise.all([
    db.from('profiles').select('role').eq('id', user.id).maybeSingle(),
    db.from('stores').select('id').eq('owner_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle(),
  ]);
  const role = (profile?.role as string) ?? 'buyer';
  if (role !== 'admin' && (role !== 'seller' || !store)) return { error: 'Лайв эхлүүлэх эрхгүй байна (дэлгүүр бүртгэлгүй)', status: 403 };

  return { userId: user.id, role, storeId: (store?.id as string) ?? null };
}

/** Verify the caller is an admin (Authorization: Bearer <supabase access token>). */
export async function requireAdmin(req: Request, db: SupabaseClient): Promise<{ userId: string } | { error: string; status: number }> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return { error: 'Unauthorized', status: 401 };
  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) return { error: 'Unauthorized', status: 401 };
  const { data: profile } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (profile?.role !== 'admin') return { error: 'Admin only', status: 403 };
  return { userId: user.id };
}
