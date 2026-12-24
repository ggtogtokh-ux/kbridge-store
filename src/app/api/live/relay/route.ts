import { NextResponse } from 'next/server';
import { sendingTo } from '@/lib/encoderServer';
import { adminClient, cfConfig, requireSeller } from '@/lib/liveServer';
import { relayState, startRelay, stopRelay } from '@/lib/relayServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** The caller's own browser live that is on air. */
async function guard(req: Request, id: string) {
  const cf = cfConfig(), db = adminClient();
  if (!cf || !db) return { res: NextResponse.json({ error: 'Cloudflare / Supabase тохиргоо байхгүй' }, { status: 500 }) };
  const seller = await requireSeller(req, db);
  if ('error' in seller) return { res: NextResponse.json({ error: seller.error }, { status: seller.status }) };
  const { data: s } = await db.from('live_sessions').select('*').eq('id', id).maybeSingle();
  if (!s?.store_id || s.source || (seller.role !== 'admin' && s.store_id !== seller.storeId)) return { res: NextResponse.json({ error: 'not found' }, { status: 404 }) };
  return { cf, db, s };
}
const fail = (e: unknown) => { const m = e instanceof Error ? e.message : 'error'; console.error('[relay]', m); return NextResponse.json({ error: m }, { status: 502 }); };

/** POST { id, channelIds } → send the live to exactly these channels (none = stop sending). */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const g = await guard(req, String(b.id ?? ''));
  if ('res' in g) return g.res;
  const { cf, db, s } = g;
  const want = (Array.isArray(b.channelIds) ? b.channelIds : []).filter((x: unknown) => typeof x === 'string').slice(0, 10);
  try {
    const { data: chans } = want.length ? await db.from('live_channels').select('*').eq('store_id', s.store_id).in('id', want) : { data: [] };
    if (!chans?.length) { await stopRelay(db, cf, s.store_id, s.id); return NextResponse.json({ failed: [] }); }
    if (s.status !== 'live') return NextResponse.json({ error: 'not live' }, { status: 409 });
    return NextResponse.json({ failed: await startRelay(db, cf, s, chans, new URL(req.url).origin) });
  } catch (e) { return fail(e); }
}

/** GET ?id= → { state, sending } for the studio. */
export async function GET(req: Request) {
  const g = await guard(req, new URL(req.url).searchParams.get('id') ?? '');
  if ('res' in g) return g.res;
  try {
    const { state, outs } = await relayState(g.db, g.cf, g.s.store_id, g.s.id);
    const { data: chans } = await g.db.from('live_channels').select('*').eq('store_id', g.s.store_id);
    return NextResponse.json({ state, sending: sendingTo(outs, chans ?? []) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return fail(e); }
}
