import { NextResponse } from 'next/server';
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
  let q = db.from('live_sessions').update({ last_seen_at: new Date().toISOString(), ...(n === null ? {} : { viewer_count: n }) }).eq('id', sessionId).eq('status', 'live');
  if (seller.role !== 'admin' && seller.storeId) q = q.eq('store_id', seller.storeId);
  const { error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
