import { pushToUsers, won } from '@/lib/pushServer';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { checkQPayPayment } from '@/lib/qpay';
import { ADMIN_EMAIL, emailHtml, sendEmail, siteUrl } from '@/lib/email';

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
  // only the request that actually flips pending → paid sends the emails (callback + polling can race)
  const { data: flipped } = await db.from('qpay_invoices').update({ status: 'paid', paid_at: now })
    .eq('sender_no', inv.sender_no).neq('status', 'paid').select('sender_no');
  if (flipped?.length && ids.length) await notifyPaid(db, ids).catch((e) => console.error('[notifyPaid]', e));
}

/** Email the seller(s) and the admin inbox about a paid order. */
async function notifyPaid(db: SupabaseClient, ids: string[]) {
  const { data: orders } = await db.from('orders').select('*').in('id', ids);
  if (!orders?.length) return;
  const byStore = new Map<string, typeof orders>();
  orders.forEach((o) => { const k = o.store_id ?? '—'; byStore.set(k, [...(byStore.get(k) ?? []), o]); });

  const storeIds = [...byStore.keys()].filter((k) => k !== '—');
  const { data: stores } = storeIds.length ? await db.from('stores').select('id, name, owner_id').in('id', storeIds) : { data: [] };
  const rowsFor = (os: typeof orders) => {
    const o0 = os[0];
    return [
      ...os.map((o, i) => [`${i + 1}. ${o.product_name ?? 'Бараа'}`, `×${o.quantity} · ${Number(o.total ?? 0).toLocaleString('en-US')}₮`] as [string, unknown]),
      ['Нийт', `${os.reduce((t, o) => t + Number(o.total ?? 0), 0).toLocaleString('en-US')}₮`],
      ['Захиалагч', o0.customer_name], ['Утас', o0.phone], ['Хаяг', o0.address],
    ] as [string, unknown][];
  };

  for (const [storeId, os] of byStore) {
    const st = (stores ?? []).find((x: { id: string }) => x.id === storeId) as { name: string; owner_id: string } | undefined;
    if (st?.owner_id) {
      const sum = os.reduce((t, o) => t + Number(o.total ?? 0), 0);
      await pushToUsers(db, [st.owner_id], {
        title: `💰 Төлбөр орлоо — ${st.name}`,
        body: `${os[0].product_name ?? 'Бараа'}${os.length > 1 ? ` +${os.length - 1}` : ''} · ${won(sum)}`,
        url: '/dashboard?tab=orders', tag: `paid-${os[0].id}`,
      }).catch(() => 0);
      const { data: u } = await db.auth.admin.getUserById(st.owner_id);
      if (u?.user?.email) {
        await sendEmail(u.user.email, `🛍 Шинэ төлөгдсөн захиалга — ${st.name}`,
          emailHtml('Шинэ захиалга (төлбөр орсон)', rowsFor(os), { label: 'Захиалга харах', url: `${siteUrl()}/dashboard?tab=orders` }));
      }
    }
  }
  await sendEmail(ADMIN_EMAIL, `🛍 Төлөгдсөн захиалга (${orders.length})`,
    emailHtml('Төлөгдсөн захиалга', rowsFor(orders), { label: 'Dashboard', url: `${siteUrl()}/dashboard?tab=orders` }));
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
