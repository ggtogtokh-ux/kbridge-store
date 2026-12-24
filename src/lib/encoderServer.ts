import type { SupabaseClient } from '@supabase/supabase-js';
import { cfConfig, cfErrorMessage } from '@/lib/liveServer';
import { notifyLiveStarted } from '@/lib/liveNotify';

/*
 * "Encoder" lives: the picture comes from a phone app or OBS over RTMPS.
 * Cloudflare turns it into HLS for our viewers, records it and forwards it to other platforms ("outputs").
 * (Lives made with the browser camera use WebRTC, which Cloudflare neither forwards nor records.)
 */
type Cf = NonNullable<ReturnType<typeof cfConfig>>;
export type Encoder = { store_id: string; input_uid: string; server_url: string; stream_key: string; playback_host: string };
export type EncoderSession = {
  id: string; store_id: string; title: string; status: string; source: string | null; cf_input_id: string | null; stream_url: string | null;
  recording_uid: string | null; signal_at: string | null; lost_at: string | null; last_seen_at: string | null; created_at: string;
  product_ids: string[] | null; pinned_product_index: number | null;
};

/** After this long without video the live ends by itself (somebody forgot to press "end"). */
const LOST_MS = 10 * 60e3;

export const inputBody = (name: string, enabled: boolean, record = true) => JSON.stringify({
  meta: { name }, enabled, deleteRecordingAfterDays: 30,
  recording: { mode: record ? 'automatic' : 'off', requireSignedURLs: false, timeoutSeconds: 60 },
});

async function cfJson(cf: Cf, path: string, init?: RequestInit) {
  const res = await fetch(`${cf.base}${path}`, { ...init, headers: cf.headers, cache: 'no-store' });
  const text = await res.text();
  if (!res.ok) throw new Error(`Cloudflare (${res.status}) ${cfErrorMessage(text)}`);
  return text ? JSON.parse(text).result : null;
}

/** The store's permanent input, switched on. Created the first time (or again if it was removed at Cloudflare). */
export async function openEncoder(db: SupabaseClient, cf: Cf, storeId: string, name: string, record = true): Promise<Encoder> {
  const { data: have, error } = await db.from('store_encoders').select('*').eq('store_id', storeId).maybeSingle();
  if (error) throw new Error(error.message);
  if (have) {
    const res = await fetch(`${cf.base}/${have.input_uid}`, { method: 'PUT', headers: cf.headers, body: inputBody(name, true, record) });
    if (res.ok) return have as Encoder;
    if (res.status !== 404) throw new Error(`Cloudflare (${res.status}) ${cfErrorMessage(await res.text())}`);
  }
  const made = await cfJson(cf, '', { method: 'POST', body: inputBody(name, true, record) });
  if (!made?.rtmps?.url || !made?.webRTCPlayback?.url) throw new Error('Cloudflare RTMPS хаяг ирсэнгүй');
  const row: Encoder = {
    store_id: storeId, input_uid: made.uid, server_url: made.rtmps.url, stream_key: made.rtmps.streamKey,
    playback_host: new URL(made.webRTCPlayback.url).host,
  };
  const { error: e } = await db.from('store_encoders').upsert(row, { onConflict: 'store_id' });
  if (e) throw new Error(e.message);
  return row;
}

export const manifestOf = (e: Pick<Encoder, 'input_uid' | 'playback_host'>) => `https://${e.playback_host}/${e.input_uid}/manifest/video.m3u8`;

type Output = { uid: string; url: string; streamKey: string; enabled?: boolean };
type Target = { id: string; server_url: string; stream_key: string };
const same = (o: Output, t: Target) => o.streamKey === t.stream_key && o.url.replace(/\/+$/, '') === t.server_url.replace(/\/+$/, '');
export const outputsOf = async (cf: Cf, uid: string) => ((await cfJson(cf, `/${uid}/outputs`)) ?? []) as Output[];

/** Make Cloudflare forward to exactly these channels. Returns the ones it refused, with the reason. */
export async function syncOutputs(cf: Cf, uid: string, targets: Target[]) {
  const now = await outputsOf(cf, uid);
  await Promise.all(now.filter((o) => !targets.some((t) => same(o, t))).map((o) => cfJson(cf, `/${uid}/outputs/${o.uid}`, { method: 'DELETE' })));
  const failed: { id: string; error: string }[] = [];
  for (const t of targets.filter((x) => !now.some((o) => same(o, x)))) {
    try { await cfJson(cf, `/${uid}/outputs`, { method: 'POST', body: JSON.stringify({ url: t.server_url, streamKey: t.stream_key, enabled: true }) }); }
    catch (e) { failed.push({ id: t.id, error: e instanceof Error ? e.message : 'error' }); }
  }
  return failed;
}
export const sendingTo = (outs: Output[], channels: Target[]) => channels.filter((c) => outs.some((o) => o.enabled !== false && same(o, c))).map((c) => c.id);

/** Is video arriving right now? null = could not ask. */
async function lifecycle(s: EncoderSession): Promise<{ live: boolean; video: string | null } | null> {
  try {
    const u = new URL(s.stream_url ?? '');
    const res = await fetch(`https://${u.host}/${s.cf_input_id}/lifecycle`, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const j = await res.json();
    return { live: j.live === true, video: (j.videoUID as string) ?? null };
  } catch { return null; }
}

/**
 * Looks at the signal and moves the live along: first picture → public + followers are told;
 * picture gone for 10 minutes → ended. Safe to call often and from several places at once.
 */
export async function tick(db: SupabaseClient, s: EncoderSession): Promise<{ status: string; signal: boolean }> {
  if (s.source !== 'encoder' || !['live', 'upcoming'].includes(s.status)) return { status: s.status, signal: false };
  const now = new Date().toISOString();
  const l = await lifecycle(s);
  if (!l) return { status: s.status, signal: false };
  if (l.live) {
    const seen = { last_seen_at: now, lost_at: null, ...(l.video ? { recording_uid: l.video } : {}) };
    if (s.status === 'live') {
      await db.from('live_sessions').update(seen).eq('id', s.id).eq('status', 'live');
      return { status: 'live', signal: true };
    }
    // only the call that really flips it tells the followers
    const { data } = await db.from('live_sessions').update({ ...seen, status: 'live', signal_at: now }).eq('id', s.id).eq('status', 'upcoming').select('id');
    if (data?.length) await notifyLiveStarted(db, s.store_id, s.id, s.title).catch((e) => console.error('[live push]', e));
    return { status: 'live', signal: true };
  }
  if (s.status === 'live') {
    if (!s.lost_at) await db.from('live_sessions').update({ lost_at: now }).eq('id', s.id).is('lost_at', null);
    else if (Date.now() - Date.parse(s.lost_at) > LOST_MS) {
      const cf = cfConfig();
      await db.from('live_sessions').update(endedRow(s)).eq('id', s.id).eq('status', 'live');
      if (cf) await closeEncoder(cf, s);
      return { status: 'replay', signal: false };
    }
  }
  return { status: s.status, signal: false };
}

export function endedRow(s: Pick<EncoderSession, 'recording_uid'>): Record<string, unknown> {
  return {
    status: 'replay', ended_at: new Date().toISOString(), replay_visible: !!s.recording_uid,
    ...(s.recording_uid ? {
      stream_url: `https://videodelivery.net/${s.recording_uid}/manifest/video.m3u8`,
      cover_image: `https://videodelivery.net/${s.recording_uid}/thumbnails/thumbnail.jpg?time=10s&height=640`,
    } : {}),
  };
}

/** Stop forwarding and refuse video until the next live. The address and key stay the same. */
export async function closeEncoder(cf: Cf, s: Pick<EncoderSession, 'cf_input_id' | 'title'>) {
  if (!s.cf_input_id) return;
  await syncOutputs(cf, s.cf_input_id, []).catch((e) => console.error('[outputs]', e));
  await fetch(`${cf.base}/${s.cf_input_id}`, { method: 'PUT', headers: cf.headers, body: inputBody(s.title ?? 'KBridge', false) }).catch(() => null);
}
