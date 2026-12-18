import { NextResponse } from 'next/server';
import { adminClient, cfConfig, requireSeller } from '@/lib/liveServer';

export async function POST(req: Request) {
  const { sessionId } = await req.json().catch(() => ({} as { sessionId?: string }));
  if (!sessionId) return NextResponse.json({ error: 'sessionId байхгүй' }, { status: 400 });

  const db = adminClient();
  if (!db) return NextResponse.json({ error: 'Supabase тохиргоо байхгүй' }, { status: 500 });

  const seller = await requireSeller(req, db);
  if ('error' in seller) return NextResponse.json({ error: seller.error }, { status: seller.status });

  const { data: session } = await db.from('live_sessions').select('*').eq('id', sessionId).maybeSingle();
  if (!session) return NextResponse.json({ error: 'Лайв олдсонгүй' }, { status: 404 });
  if (seller.role !== 'admin' && session.store_id && session.store_id !== seller.storeId) {
    return NextResponse.json({ error: 'Энэ лайвыг дуусгах эрхгүй' }, { status: 403 });
  }

  // Disable the Cloudflare live input so the stream key/WHIP URL can't be reused
  const cf = cfConfig();
  const cfInputId = session.cf_input_id as string | undefined;
  if (cf && cfInputId) {
    await fetch(`${cf.base}/${cfInputId}`, {
      method: 'PUT',
      headers: cf.headers,
      body: JSON.stringify({ enabled: false, meta: { name: `${session.title ?? 'live'} (ended)` } }),
    }).catch(e => console.error('[live/end] Cloudflare error:', e));
  }

  const { error } = await db
    .from('live_sessions')
    .update({ status: 'replay', ended_at: new Date().toISOString() })
    .eq('id', sessionId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
