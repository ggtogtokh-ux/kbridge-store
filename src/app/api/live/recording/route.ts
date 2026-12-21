import { NextResponse } from 'next/server';
import { adminClient, cfConfig, cfErrorMessage, requireSeller } from '@/lib/liveServer';

export const dynamic = 'force-dynamic';

/**
 * POST { sessionId, size, title } → a resumable (tus) Cloudflare Stream upload URL.
 * The broadcaster's browser uploads its own recording straight to Cloudflare
 * (WebRTC lives are not recorded by Cloudflare itself).
 */
export async function POST(req: Request) {
  const db = adminClient();
  const cf = cfConfig();
  if (!db || !cf) return NextResponse.json({ error: 'config' }, { status: 500 });
  const seller = await requireSeller(req, db);
  if ('error' in seller) return NextResponse.json({ error: seller.error }, { status: seller.status });

  const { sessionId, size, title } = await req.json().catch(() => ({} as { sessionId?: string; size?: number; title?: string }));
  if (!sessionId || !size || size <= 0) return NextResponse.json({ error: 'sessionId / size' }, { status: 400 });

  const { data: s } = await db.from('live_sessions').select('id, store_id, title').eq('id', sessionId).maybeSingle();
  if (!s) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (seller.role !== 'admin' && s.store_id !== seller.storeId) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const b64 = (v: string) => Buffer.from(v).toString('base64');
  const name = `${title || s.title || 'KBridge live'} (replay)`.slice(0, 120);
  const res = await fetch(`${cf.base.replace('/live_inputs', '')}?direct_user=true`, {
    method: 'POST',
    headers: {
      Authorization: cf.headers.Authorization,
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(Math.round(size)),
      'Upload-Metadata': `name ${b64(name)},maxdurationseconds ${b64('21600')}`,
    },
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    return NextResponse.json({ error: `Cloudflare (${res.status}) ${cfErrorMessage(t)}` }, { status: 502 });
  }
  const uploadUrl = res.headers.get('Location');
  const uid = res.headers.get('stream-media-id');
  if (!uploadUrl || !uid) return NextResponse.json({ error: 'Cloudflare upload URL missing' }, { status: 502 });

  await db.from('live_sessions').update({ recording_uid: uid }).eq('id', sessionId);
  return NextResponse.json({ uploadUrl, uid });
}
