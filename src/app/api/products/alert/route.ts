import { NextResponse } from 'next/server';
import { adminDb, currentUser } from '@/lib/qpayServer';
import { pushToUsers, won } from '@/lib/pushServer';

const MIN = 60e3, DAY = 86400e3;

/**
 * Called after a seller saves a product → tells people who saved it (♥) that it is back or cheaper.
 * What changed is read from the database (set by a trigger), at most one alert per product a day.
 */
export async function POST(req: Request) {
  const me = await currentUser(req);
  if (!me) return NextResponse.json({ ok: false }, { status: 401 });
  const { productId } = await req.json().catch(() => ({}));
  if (typeof productId !== 'string') return NextResponse.json({ ok: false }, { status: 400 });

  const db = adminDb();
  const { data: p } = await db.from('products').select('*').eq('id', productId).maybeSingle();
  if (!p) return NextResponse.json({ ok: false }, { status: 404 });
  const [{ data: st }, { data: prof }] = await Promise.all([
    db.from('stores').select('owner_id, name').eq('id', p.store_id).maybeSingle(),
    db.from('profiles').select('role').eq('id', me.id).maybeSingle(),
  ]);
  if (st?.owner_id !== me.id && prof?.role !== 'admin') return NextResponse.json({ ok: false }, { status: 403 });

  const now = Date.now(), fresh = (t?: string | null) => !!t && now - Date.parse(t) < 5 * MIN;
  const back = fresh(p.back_at), drop = fresh(p.drop_at) && Number(p.drop_from) > Number(p.price);
  if (!(p.stock > 0) || !(back || drop) || (p.alerted_at && now - Date.parse(p.alerted_at) < DAY)) return NextResponse.json({ ok: true, sent: 0 });

  const { data: fans } = await db.from('wishlist').select('user_id').eq('product_id', p.id).limit(1000);
  if (!fans?.length) return NextResponse.json({ ok: true, sent: 0 });
  await db.from('products').update({ alerted_at: new Date().toISOString() }).eq('id', p.id);
  const sent = await pushToUsers(db, fans.map((f) => f.user_id), {
    title: back ? '❤️ Таны хадгалсан бараа дахин ирлээ' : '💸 Таны хадгалсан барааны үнэ буурлаа',
    body: `${p.name} · ${!back ? `${won(p.drop_from)} → ` : ''}${won(p.price)}${st?.name ? ` · ${st.name}` : ''}`,
    url: `/shop/${p.id}`, tag: `wish-${p.id}`,
  });
  return NextResponse.json({ ok: true, sent });
}
