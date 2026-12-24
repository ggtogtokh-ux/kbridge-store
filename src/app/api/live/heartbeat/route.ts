import { after, NextResponse } from 'next/server';
import { notifyLiveStarted } from '@/lib/liveNotify';
import { adminClient, requireSeller } from '@/lib/liveServer';

/** Broadcaster studio pings this every ~20s while on air → viewers only see lives that are really broadcasting. */
export async function POST(req: Request) {
  const { sessionId, viewers } = await req.json().catch(() => ({} as { sessionId?: string; viewers?: number }));
  if (!sessionId) return NextResponse.json({ error: 'sessionId' }, { status: 400 });
  const db = adminClient();
  if (!db) return NextResponse.json({ error: 'config' }, { status: 500 });
  const seller = await requireSeller(req, db);
  if ('error' in seller) return NextResponse.json({ error: seller.error }, { status: seller.status });

  // the studio sees everybody in the room (presence); visitors themselves may not write to the table
  const n = Number.isFinite(viewers) ? Math.min(1_000_000, Math.max(0, Math.round(viewers as number))) : null;
  // first picture: open the live to everybody and tell the followers (only the call that flips it does)
  const now = new Date().toISOString();
  let first = db.from('live_sessions').update({ status: 'live', signal_at: now, last_seen_at: now }).eq('id', sessionId).eq('status', 'upcoming').is('source', null);
  if (seller.role !== 'admin' && seller.storeId) first = first.eq('store_id', seller.storeId);
  const { data: opened } = await first.select('id, store_id, title');
  const o = opened?.[0];
  if (o?.store_id) after(() => notifyLiveStarted(db, o.store_id, o.id, o.title).catch((e) => console.error('[live push]', e)));

  let q = db.from('live_sessions').update({ last_seen_at: new Date().toISOString(), ...(n === null ? {} : { viewer_count: n }) }).eq('id', sessionId).eq('status', 'live');
  if (seller.role !== 'admin' && seller.storeId) q = q.eq('store_id', seller.storeId);
  const { error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
