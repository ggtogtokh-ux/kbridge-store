import { NextResponse } from 'next/server';
import { adminDb, currentUser } from '@/lib/qpayServer';
import { adminIds, pushToUsers, won } from '@/lib/pushServer';

/**
 * Called by the buyer's browser right after it creates orders → pushes "new order" to the seller(s) and admins.
 * Only the buyer's own orders from the last 10 minutes are considered, so it can't be used to spam.
 */
export async function POST(req: Request) {
  const me = await currentUser(req);
  if (!me) return NextResponse.json({ ok: false }, { status: 401 });
  let ids: string[] = [];
  try { ids = ((await req.json()).orderIds ?? []).filter((x: unknown) => typeof x === 'string').slice(0, 30); } catch { /* empty */ }
  if (!ids.length) return NextResponse.json({ ok: false }, { status: 400 });

  const db = adminDb();
  const since = new Date(Date.now() - 10 * 60e3).toISOString();
  const { data: orders } = await db.from('orders').select('id, store_id, product_name, quantity, total').in('id', ids).eq('buyer_id', me.id).gte('created_at', since);
  if (!orders?.length) return NextResponse.json({ ok: true, sent: 0 });

  const storeIds = [...new Set(orders.map((o) => o.store_id).filter(Boolean))] as string[];
  const { data: stores } = storeIds.length ? await db.from('stores').select('id, name, owner_id').in('id', storeIds) : { data: [] };
  const admins = await adminIds(db);
  let sent = 0;
  for (const st of stores ?? []) {
    const os = orders.filter((o) => o.store_id === st.id);
    const sum = os.reduce((t, o) => t + Number(o.total ?? 0), 0);
    const first = os[0];
    sent += await pushToUsers(db, [st.owner_id, ...admins], {
      title: `🛍 Шинэ захиалга (төлбөр хүлээгдэж байна) — ${st.name}`,
      body: `${first.product_name ?? 'Бараа'} ×${first.quantity}${os.length > 1 ? ` +${os.length - 1}` : ''} · ${won(sum)}`,
      url: '/dashboard?tab=orders',
      tag: `order-${first.id}`,
    });
  }
  return NextResponse.json({ ok: true, sent });
}
