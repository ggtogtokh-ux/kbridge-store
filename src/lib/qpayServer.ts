import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { checkQPayPayment } from '@/lib/qpay';

export function adminDb(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
}

/** Signed-in user from the Bearer header or the Supabase auth cookies. */
export async function currentUser(req: Request): Promise<{ id: string; email?: string } | null> {
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (bearer) {
    const { data } = await adminDb().auth.getUser(bearer);
    if (data.user) return { id: data.user.id, email: data.user.email ?? undefined };
  }
  const cookieStore = await cookies();
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  });
  const { data } = await sb.auth.getUser();
  return data.user ? { id: data.user.id, email: data.user.email ?? undefined } : null;
}

export type Invoice = {
  sender_no: string; invoice_id: string; order_id: string | null; order_ids: string[] | null;
  user_id: string | null; amount: number; status: string;
};

/** Mark the invoice and all of its orders as paid (idempotent). */
export async function markPaid(db: SupabaseClient, inv: Invoice) {
  const ids = inv.order_ids?.length ? inv.order_ids : inv.order_id ? [inv.order_id] : [];
  const now = new Date().toISOString();
  if (ids.length) {
    await db.from('orders').update({ payment_status: 'paid', paid_at: now }).in('id', ids);
    // pending → confirmed (keeps the status flow the dashboard already understands)
    await db.from('orders').update({ status: 'confirmed' }).in('id', ids).eq('status', 'pending');
  }
  await db.from('qpay_invoices').update({ status: 'paid', paid_at: now }).eq('sender_no', inv.sender_no);
}

/** Verify with QPay (never trust the caller) and settle if fully paid. */
export async function verifyAndSettle(db: SupabaseClient, inv: Invoice): Promise<boolean> {
  if (inv.status === 'paid') return true;
  const { paidAmount } = await checkQPayPayment(inv.invoice_id);
  if (paidAmount + 0.5 >= Number(inv.amount)) {
    await markPaid(db, inv);
    return true;
  }
  return false;
}
