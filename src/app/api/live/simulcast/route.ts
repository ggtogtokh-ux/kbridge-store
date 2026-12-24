import { NextResponse } from 'next/server';
import { adminClient, cfConfig, cfErrorMessage, requireSeller } from '@/lib/liveServer';

// NOTE: Cloudflare only restreams (simulcasts) RTMPS/SRT inputs — i.e. when broadcasting from OBS.
// Browser (WebRTC/WHIP) broadcasts are NOT forwarded to YouTube/Facebook/TikTok.

async function guard(req: Request) {
  const cf = cfConfig();
  const db = adminClient();
  if (!cf || !db) return { res: NextResponse.json({ error: 'Тохиргоо байхгүй' }, { status: 500 }) };
  const seller = await requireSeller(req, db);
  if ('error' in seller) return { res: NextResponse.json({ error: seller.error }, { status: seller.status }) };
  return { cf, db, seller };
}

/** The stream must belong to the caller's own store (its id is visible to viewers). */
async function owns(g: { db: NonNullable<ReturnType<typeof adminClient>>; seller: { role: string; storeId: string | null } }, cfInputId: string) {
  if (g.seller.role === 'admin') return true;
  const { data } = await g.db.from('live_sessions').select('store_id').eq('cf_input_id', cfInputId).maybeSingle();
  return !!data?.store_id && data.store_id === g.seller.storeId;
}

// POST — add simulcast output (YouTube/Facebook/TikTok)
export async function POST(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const { cfInputId, platform, rtmpUrl, streamKey } = await req.json();
  if (!cfInputId || !rtmpUrl || !streamKey) return NextResponse.json({ error: 'cfInputId / rtmpUrl / streamKey дутуу' }, { status: 400 });
  if (!(await owns(g, String(cfInputId)))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const res = await fetch(`${g.cf.base}/${cfInputId}/outputs`, {
    method: 'POST',
    headers: g.cf.headers,
    body: JSON.stringify({ url: rtmpUrl, streamKey, enabled: true }),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error('[simulcast] CF error:', text);
    return NextResponse.json({ error: `Simulcast нэмэхэд алдаа гарлаа (${cfErrorMessage(text)})` }, { status: 502 });
  }
  const { result } = JSON.parse(text);
  return NextResponse.json({ outputId: result.uid, platform });
}

// DELETE — remove simulcast output
export async function DELETE(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const { cfInputId, outputId } = await req.json();
  if (!cfInputId || !outputId) return NextResponse.json({ error: 'cfInputId / outputId дутуу' }, { status: 400 });
  if (!(await owns(g, String(cfInputId)))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  await fetch(`${g.cf.base}/${cfInputId}/outputs/${outputId}`, { method: 'DELETE', headers: g.cf.headers });
  return NextResponse.json({ ok: true });
}

// GET — list outputs for a live input
export async function GET(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const cfInputId = new URL(req.url).searchParams.get('cfInputId');
  if (!cfInputId) return NextResponse.json({ outputs: [] });
  const res = await fetch(`${g.cf.base}/${cfInputId}/outputs`, { headers: g.cf.headers });
  if (!res.ok) return NextResponse.json({ outputs: [] });
  const { result } = await res.json();
  return NextResponse.json({ outputs: result ?? [] });
}
