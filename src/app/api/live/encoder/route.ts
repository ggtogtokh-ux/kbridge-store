import { NextResponse } from 'next/server';
import { adminClient, cfConfig, requireSeller } from '@/lib/liveServer';
import { closeEncoder, endedRow, manifestOf, openEncoder, outputsOf, sendingTo, syncOutputs, tick, type EncoderSession } from '@/lib/encoderServer';
import { stopRelay } from '@/lib/relayServer';
import type { EncoderState } from '@/lib/channels';

export const dynamic = 'force-dynamic';

async function guard(req: Request) {
  const cf = cfConfig(), db = adminClient();
  if (!cf || !db) return { res: NextResponse.json({ error: 'Cloudflare / Supabase тохиргоо байхгүй' }, { status: 500 }) };
  const seller = await requireSeller(req, db);
  if ('error' in seller) return { res: NextResponse.json({ error: seller.error }, { status: seller.status }) };
  return { cf, db, seller };
}
const fail = (e: unknown) => { const m = e instanceof Error ? e.message : 'error'; console.error('[encoder]', m); return NextResponse.json({ error: m }, { status: 502 }); };
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 50) : []);

/** POST { title, titleKo, productIds, channelIds } → prepares a live. It becomes public when the first picture arrives. */
export async function POST(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const { cf, db, seller } = g;
  if (!seller.storeId) return NextResponse.json({ error: 'Эхлээд дэлгүүрээ нээнэ үү' }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const title = String(b.title ?? '').trim().slice(0, 150);
  if (!title) return NextResponse.json({ error: 'Гарчиг оруулна уу' }, { status: 400 });
  try {
    // one live per store
    const { data: open } = await db.from('live_sessions').select('*').eq('store_id', seller.storeId).in('status', ['live', 'upcoming']);
    for (const s of ((open ?? []) as EncoderSession[]).filter((x) => x.source === 'encoder')) {
      if (s.signal_at) await db.from('live_sessions').update(endedRow(s)).eq('id', s.id);
      else await db.from('live_sessions').delete().eq('id', s.id); // prepared but never started
    }
    const others = ((open ?? []) as EncoderSession[]).filter((x) => x.source !== 'encoder' && x.status === 'live').map((x) => x.id);
    const never = ((open ?? []) as EncoderSession[]).filter((x) => x.source !== 'encoder' && x.status === 'upcoming').map((x) => x.id);
    if (never.length) await db.from('live_sessions').delete().in('id', never);
    if (others.length) await db.from('live_sessions').update({ status: 'replay', ended_at: new Date().toISOString() }).in('id', others);

    await stopRelay(db, cf, seller.storeId); // it uses the same input
    const enc = await openEncoder(db, cf, seller.storeId, title);
    const want = ids(b.channelIds);
    const { data: chans } = want.length ? await db.from('live_channels').select('*').eq('store_id', seller.storeId).in('id', want) : { data: [] };
    const failed = await syncOutputs(cf, enc.input_uid, chans ?? []);
    const { data, error } = await db.from('live_sessions').insert({
      title, title_ko: String(b.titleKo ?? '').trim() || null, status: 'upcoming', source: 'encoder', store_id: seller.storeId,
      cf_input_id: enc.input_uid, stream_url: manifestOf(enc), product_ids: ids(b.productIds),
    }).select('id').single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ sessionId: data.id, failed });
  } catch (e) { return fail(e); }
}

async function load(g: Exclude<Awaited<ReturnType<typeof guard>>, { res: NextResponse }>, id: string) {
  const { data } = await g.db.from('live_sessions').select('*').eq('id', id).maybeSingle();
  const s = data as EncoderSession | null;
  if (!s || s.source !== 'encoder' || (g.seller.role !== 'admin' && s.store_id !== g.seller.storeId)) return null;
  return s;
}

/** GET ?id= → state for the control screen (polled); also moves the live along. */
export async function GET(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const s = await load(g, new URL(req.url).searchParams.get('id') ?? '');
  if (!s) return NextResponse.json({ error: 'not found' }, { status: 404 });
  try {
    const t = await tick(g.db, s);
    const open = t.status === 'live' || t.status === 'upcoming';
    const [{ data: enc }, { data: chans }, outs] = await Promise.all([
      g.db.from('store_encoders').select('*').eq('store_id', s.store_id).maybeSingle(),
      g.db.from('live_channels').select('*').eq('store_id', s.store_id),
      open && s.cf_input_id ? outputsOf(g.cf, s.cf_input_id) : Promise.resolve([]),
    ]);
    const body: EncoderState = {
      session: { id: s.id, title: s.title, status: t.status, product_ids: s.product_ids ?? [], pinned_product_index: s.pinned_product_index, signal_at: s.signal_at ?? (t.status === 'live' ? new Date().toISOString() : null) },
      signal: t.signal,
      conn: open && enc ? { server: enc.server_url, key: enc.stream_key } : null,
      sending: sendingTo(outs, chans ?? []),
    };
    return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return fail(e); }
}

/** PATCH { id, channelIds } → change where the live is sent, also while it is running. */
export async function PATCH(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const b = await req.json().catch(() => ({}));
  const s = await load(g, String(b.id ?? ''));
  if (!s?.cf_input_id || !['live', 'upcoming'].includes(s.status)) return NextResponse.json({ error: 'not found' }, { status: 404 });
  try {
    const want = ids(b.channelIds);
    const { data: chans } = want.length ? await g.db.from('live_channels').select('*').eq('store_id', s.store_id).in('id', want) : { data: [] };
    return NextResponse.json({ failed: await syncOutputs(g.cf, s.cf_input_id, chans ?? []) });
  } catch (e) { return fail(e); }
}

/** DELETE { id } → drop a live that was prepared but never started. */
export async function DELETE(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const { id } = await req.json().catch(() => ({}));
  const s = await load(g, String(id ?? ''));
  if (!s) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (s.status !== 'upcoming') return NextResponse.json({ error: 'already started' }, { status: 409 });
  await closeEncoder(g.cf, s);
  await g.db.from('live_sessions').delete().eq('id', s.id).eq('status', 'upcoming');
  return NextResponse.json({ ok: true });
}
