import { NextResponse } from 'next/server';
import { adminDb, currentUser } from '@/lib/qpayServer';
import { adminIds, pushToUsers, won } from '@/lib/pushServer';

/** Push about a cancel / return request. The state is read from the database; the caller only names the order. */
export async function POST(req: Request) {
  const me = await currentUser(req);
  if (!me) return NextResponse.json({ ok: false }, { status: 401 });
  const { orderId } = await req.json().catch(() => ({}));
  if (typeof orderId !== 'string') return NextResponse.json({ ok: false }, { status: 400 });
  const db = adminDb();
  const { data: o } = await db.from('orders').select('*').eq('id', orderId).maybeSingle();
  if (!o?.return_status) return NextResponse.json({ ok: false }, { status: 404 });
  const { data: st } = o.store_id ? await db.from('stores').select('owner_id, name').eq('id', o.store_id).maybeSingle() : { data: null };
  const admins = await adminIds(db);
  const staff = st?.owner_id === me.id || admins.includes(me.id);
  if (!staff && o.buyer_id !== me.id) return NextResponse.json({ ok: false }, { status: 403 });

  const what = `${o.product_name ?? 'Бараа'} · ${won(Number(o.total ?? 0))}`, tag = `return-${o.id}`;
  if (o.return_status === 'requested') {
    await pushToUsers(db, [st?.owner_id, ...admins], { title: '↩️ Цуцлах / буцаах хүсэлт ирлээ', body: `${what} · ${o.return_reason ?? ''}`, url: '/dashboard?tab=orders', tag });
  } else if (staff) {
    const head = { approved: '✅ Буцаах хүсэлт зөвшөөрөгдлөө', rejected: 'Буцаах хүсэлтэд татгалзсан хариу ирлээ', refunded: '💸 Мөнгийг тань буцаалаа' }[o.return_status as string];
    if (head) await pushToUsers(db, [o.buyer_id], { title: head, body: `${what}${o.return_note ? ` · ${o.return_note}` : ''}`, url: '/account', tag });
    if (o.return_status === 'approved') await pushToUsers(db, admins, { title: '💸 Мөнгө буцаах шаардлагатай', body: what, url: '/dashboard?tab=orders', tag: `refund-${o.id}` });
  }
  return NextResponse.json({ ok: true });
}
