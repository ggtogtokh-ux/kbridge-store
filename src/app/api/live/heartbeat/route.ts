import { NextResponse } from 'next/server';
import { adminClient, requireSeller } from '@/lib/liveServer';

/** Broadcaster studio pings this every ~20s while on air → viewers only see lives that are really broadcasting. */
export async function POST(req: Request) {
  const { sessionId } = await req.json().catch(() => ({} as { sessionId?: string }));
  if (!sessionId) return NextResponse.json({ error: 'sessionId' }, { status: 400 });
  const db = adminClient();
  if (!db) return NextResponse.json({ error: 'config' }, { status: 500 });
  const seller = await requireSeller(req, db);
  if ('error' in seller) return NextResponse.json({ error: seller.error }, { status: seller.status });

  let q = db.from('live_sessions').update({ last_seen_at: new Date().toISOString() }).eq('id', sessionId).eq('status', 'live');
  if (seller.role !== 'admin' && seller.storeId) q = q.eq('store_id', seller.storeId);
  const { error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
