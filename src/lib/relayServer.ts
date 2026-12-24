import type { SupabaseClient } from '@supabase/supabase-js';
import { cfConfig, cfErrorMessage } from '@/lib/liveServer';
import { inputBody, openEncoder, outputsOf, syncOutputs } from '@/lib/encoderServer';

/*
 * Sends a live made with the BROWSER camera to other platforms, without any app.
 * Cloudflare Stream does not forward WebRTC lives, so Cloudflare RealtimeKit opens our own page
 * /relay/<live id> in a Chrome on its servers and streams that picture (RTMPS) into the store's
 * permanent input, which forwards it to every chosen channel ("outputs").
 *
 *   phone ──WebRTC──▶ Stream ──▶ our viewers
 *                       └─▶ /relay page (RealtimeKit) ──RTMPS──▶ store input ──▶ Facebook, YouTube …
 *
 * It is billed by the minute while it runs, so it must always be stopped with the live.
 */
type Cf = NonNullable<ReturnType<typeof cfConfig>>;
type Relay = { session: string; app: string; meeting: string; recording: string };
type Target = { id: string; server_url: string; stream_key: string };
export type RelayState = 'off' | 'starting' | 'sending' | 'error';

const APP = 'kbridge-live';
/** Safety net if everything else fails to stop it. */
const MAX_SECONDS = 6 * 3600;

/** Setup problems the seller cannot solve; the screen shows them in words. */
export class RelayError extends Error {}

async function kit(cf: Cf, path: string, method = 'GET', body?: unknown) {
  const res = await fetch(cf.base.replace('/stream/live_inputs', `/realtime/kit${path}`), {
    method, headers: cf.headers, cache: 'no-store', ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  let j: { data?: unknown; result?: unknown; error?: { message?: string } } = {};
  try { j = JSON.parse(text); } catch { /* not JSON */ }
  if (res.ok) return (j.data ?? j.result ?? null) as never;
  console.error('[relay]', method, path, res.status, text.slice(0, 400));
  if (res.status === 401 || res.status === 403) throw new RelayError('relay_permission');
  throw new Error(`Cloudflare RealtimeKit (${res.status}) ${j.error?.message ?? cfErrorMessage(text)}`);
}

async function appId(cf: Cf): Promise<string> {
  const apps = ((await kit(cf, '/apps')) ?? []) as { id: string; name: string }[];
  const have = apps.find((a) => a.name === APP);
  if (have) return have.id;
  const made = (await kit(cf, '/apps', 'POST', { name: APP })) as { app?: { id: string }; id?: string };
  const id = made.app?.id ?? made.id;
  if (!id) throw new Error('RealtimeKit app үүссэнгүй');
  return id;
}

async function current(db: SupabaseClient, storeId: string) {
  const { data, error } = await db.from('store_encoders').select('*').eq('store_id', storeId).maybeSingle();
  if (error) throw new Error(error.message);
  if (data && !('relay' in data)) throw new RelayError('relay_sql');
  return data as { input_uid: string; relay: Relay | null } | null;
}

async function status(cf: Cf, r: Relay): Promise<RelayState> {
  const d = (await kit(cf, `/${r.app}/recordings/${r.recording}`)) as { status?: string } | null;
  return d?.status === 'RECORDING' ? 'sending' : d?.status === 'INVOKED' ? 'starting' : 'error';
}

async function halt(cf: Cf, r: Relay) {
  await kit(cf, `/${r.app}/recordings/${r.recording}`, 'PUT', { action: 'stop' }).catch(() => {});
  await kit(cf, `/${r.app}/meetings/${r.meeting}`, 'PATCH', { status: 'INACTIVE' }).catch(() => {});
}

/** Start sending this live to the channels; if it is already being sent, only change the list. */
export async function startRelay(db: SupabaseClient, cf: Cf, s: { id: string; store_id: string; title: string }, targets: Target[], origin: string) {
  const row = await current(db, s.store_id);
  if (row?.relay?.session === s.id && (await status(cf, row.relay).catch(() => 'error')) !== 'error') {
    return syncOutputs(cf, row.input_uid, targets);
  }
  if (row?.relay) await halt(cf, row.relay);
  const app = await appId(cf); // before anything is switched on: fails here if the token lacks the right

  const enc = await openEncoder(db, cf, s.store_id, s.title, false);
  await current(db, s.store_id); // first use of this store: is the column there?
  const failed = await syncOutputs(cf, enc.input_uid, targets);
  const meeting = (await kit(cf, `/${app}/meetings`, 'POST', { title: `live ${s.id}` })) as { id: string };
  const rec = (await kit(cf, `/${app}/recordings`, 'POST', {
    meeting_id: meeting.id,
    url: `${origin}/relay/${s.id}`,
    max_seconds: MAX_SECONDS,
    realtimekit_bucket_config: { enabled: false }, // the replay comes from the seller's browser
    rtmp_out_config: { rtmp_url: `${enc.server_url.replace(/\/+$/, '')}/${enc.stream_key}` },
    video_config: { codec: 'H264', width: 720, height: 1280 },
    audio_config: { codec: 'AAC', channel: 'stereo' },
  })) as { id: string };
  const relay: Relay = { session: s.id, app, meeting: meeting.id, recording: rec.id };
  const { error } = await db.from('store_encoders').update({ relay }).eq('store_id', s.store_id);
  if (error) { await halt(cf, relay); throw new Error(error.message); } // never leave one running that we can't find again
  return failed;
}

/** Stop forwarding. `sessionId`: only if it belongs to this live. Safe to call when nothing runs. */
export async function stopRelay(db: SupabaseClient, cf: Cf, storeId: string | null, sessionId?: string) {
  if (!storeId) return;
  const { data } = await db.from('store_encoders').select('*').eq('store_id', storeId).maybeSingle();
  const r = data?.relay as Relay | null | undefined;
  if (!r || (sessionId && r.session !== sessionId)) return;
  await halt(cf, r);
  await syncOutputs(cf, data.input_uid, []).catch((e) => console.error('[outputs]', e));
  await fetch(`${cf.base}/${data.input_uid}`, { method: 'PUT', headers: cf.headers, body: inputBody('KBridge', false) }).catch(() => null);
  await db.from('store_encoders').update({ relay: null }).eq('store_id', storeId);
}

export async function relayState(db: SupabaseClient, cf: Cf, storeId: string, sessionId: string) {
  const row = await current(db, storeId);
  if (row?.relay?.session !== sessionId) return { state: 'off' as RelayState, outs: [] };
  const [state, outs] = await Promise.all([status(cf, row.relay), outputsOf(cf, row.input_uid)]);
  return { state, outs };
}
