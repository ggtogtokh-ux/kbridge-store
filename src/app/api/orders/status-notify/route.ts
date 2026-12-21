import { NextResponse } from 'next/server';
import { adminDb, currentUser } from '@/lib/qpayServer';
import { pushToUsers } from '@/lib/pushServer';

const TEXT: Record<string, string> = {
  confirmed: '✅ Захиалга баталгаажлаа',
  shipping: '🚚 Захиалга хүргэлтэнд гарлаа',
  delivered: '📦 Захиалга хүргэгдлээ',
  cancelled: 'Захиалга цуцлагдлаа',
};

/** Seller changed an order's status / tracking → tell the buyer. Caller must own the order's store (or be admin). */
export async function POST(req: Request) {
  const me = await currentUser(req);
  if (!me) return NextResponse.json({ ok: false }, { status: 401 });
  let orderId = '';
  try { orderId = String((await req.json()).orderId ?? ''); } catch { /* empty */ }
  if (!orderId) return NextResponse.json({ ok: false }, { status: 400 });

  const db = adminDb();
  const { data: o } = await db.from('orders').select('*').eq('id', orderId).maybeSingle();
  if (!o) return NextResponse.json({ ok: false }, { status: 404 });
  const [{ data: st }, { data: prof }] = await Promise.all([
    o.store_id ? db.from('stores').select('owner_id, name').eq('id', o.store_id).maybeSingle() : Promise.resolve({ data: null }),
    db.from('profiles').select('role').eq('id', me.id).maybeSingle(),
  ]);
  if (st?.owner_id !== me.id && prof?.role !== 'admin') return NextResponse.json({ ok: false }, { status: 403 });

  const head = TEXT[o.status as string];
  if (!head || !o.buyer_id) return NextResponse.json({ ok: true, sent: 0 });
  const track = o.tracking_number ? ` · ${o.carrier ? `${o.carrier} ` : ''}${o.tracking_number}` : '';
  const sent = await pushToUsers(db, [o.buyer_id], {
    title: head,
    body: `${o.product_name ?? 'Бараа'}${st?.name ? ` — ${st.name}` : ''}${track}`,
    url: '/account',
    tag: `order-${o.id}`,
  });
  return NextResponse.json({ ok: true, sent });
}
