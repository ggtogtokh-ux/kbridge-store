import { NextResponse } from 'next/server';
import { adminClient, cfConfig, requireSeller } from '@/lib/liveServer';
import { stopRelay } from '@/lib/relayServer';
import { closeEncoder } from '@/lib/encoderServer';

export const dynamic = 'force-dynamic';

type Action = 'save' | 'discard' | 'delete';

/**
 * POST { sessionId, action?: 'save' | 'discard' | 'delete' }
 *  save    → ended, shown under "Replays" (uses the uploaded browser recording, or the
 *            Cloudflare recording for OBS/RTMPS lives)
 *  discard → ended, hidden from the public (kept in the seller's history / orders)
 *  delete  → removed completely (and its Cloudflare video)
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({} as { sessionId?: string; action?: Action }));
  const sessionId = body.sessionId;
  const action: Action = body.action === 'discard' || body.action === 'delete' ? body.action : 'save';
  if (!sessionId) return NextResponse.json({ error: 'sessionId байхгүй' }, { status: 400 });

  const db = adminClient();
  if (!db) return NextResponse.json({ error: 'Supabase тохиргоо байхгүй' }, { status: 500 });
  const seller = await requireSeller(req, db);
  if ('error' in seller) return NextResponse.json({ error: seller.error }, { status: seller.status });

  const { data: session } = await db.from('live_sessions').select('*').eq('id', sessionId).maybeSingle();
  if (!session) return NextResponse.json({ error: 'Лайв олдсонгүй' }, { status: 404 });
  if (seller.role !== 'admin' && session.store_id && session.store_id !== seller.storeId) {
    return NextResponse.json({ error: 'Энэ лайвыг удирдах эрхгүй' }, { status: 403 });
  }

  const cf = cfConfig();
  const cfInputId = session.cf_input_id as string | undefined;
  // stop the live input so the WHIP/RTMPS key can't be reused
  const encoder = session.source === 'encoder';
  // app / OBS lives share one permanent input per store: touch it only if THIS live is the one running
  if (cf && encoder && ['live', 'upcoming'].includes(session.status)) await closeEncoder(cf, session);
  if (cf && !encoder) await stopRelay(db, cf, session.store_id, session.id);
  if (cf && cfInputId && !encoder) {
    await fetch(`${cf.base}/${cfInputId}`, {
      method: 'PUT',
      headers: cf.headers,
      body: JSON.stringify({ enabled: false, meta: { name: `${session.title ?? 'live'} (ended)` } }),
    }).catch(() => {});
  }
  const streamApi = cf ? cf.base.replace('/live_inputs', '') : null;

  if (action === 'delete') {
    if (cf && streamApi && session.recording_uid) {
      await fetch(`${streamApi}/${session.recording_uid}`, { method: 'DELETE', headers: cf.headers }).catch(() => {});
    }
    const { error } = await db.from('live_sessions').delete().eq('id', sessionId);
    if (!error) return NextResponse.json({ ok: true, action });
    // still referenced (e.g. by orders) → hide instead of deleting
    await db.from('live_sessions').update({ status: 'replay', ended_at: new Date().toISOString(), replay_visible: false }).eq('id', sessionId);
    return NextResponse.json({ ok: true, action: 'discard', note: error.message });
  }

  const update: Record<string, unknown> = { status: 'replay', ended_at: session.ended_at ?? new Date().toISOString() };
  if (action === 'discard') {
    update.replay_visible = false;
  } else {
    update.replay_visible = true;
    let uid = session.recording_uid as string | null;
    // OBS / RTMPS lives: Cloudflare records them automatically → use the latest recording
    if (!uid && cf && cfInputId) {
      const r = await fetch(`${cf.base}/${cfInputId}/videos`, { headers: cf.headers }).catch(() => null);
      const j = r?.ok ? await r.json().catch(() => null) : null;
      const vids = ((j?.result ?? []) as { uid: string; created?: string }[]).filter((v) => !encoder || (v.created ?? '') >= session.created_at.slice(0, 19));
      uid = vids.sort((a, b) => (b.created ?? '').localeCompare(a.created ?? ''))[0]?.uid ?? null;
      if (uid) update.recording_uid = uid;
    }
    if (!uid && encoder) update.replay_visible = false; // nothing was recorded
    if (uid) {
      update.stream_url = `https://videodelivery.net/${uid}/manifest/video.m3u8`;
      update.cover_image = `https://videodelivery.net/${uid}/thumbnails/thumbnail.jpg?time=10s&height=640`;
    }
  }

  let { error } = await db.from('live_sessions').update(update).eq('id', sessionId);
  if (error && /column/.test(error.message)) {
    // supabase_live_replay.sql not run yet → at least end the live
    ({ error } = await db.from('live_sessions').update({ status: 'replay', ended_at: update.ended_at }).eq('id', sessionId));
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, action });
}
