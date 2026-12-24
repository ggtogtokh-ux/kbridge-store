import { type LiveSession } from '@/lib/catalog';
import { supabase } from '@/lib/auth';

const DEFAULT_IMG = 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200&q=85&auto=format&fit=crop';
/** Letter avatar (no external image needed) */
export function letterAvatar(name: string): string {
  const ch = (name.trim()[0] ?? 'K').toUpperCase();
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><rect width='80' height='80' fill='hsl(${hue},45%,42%)'/><text x='50%' y='54%' font-family='Arial,sans-serif' font-size='38' font-weight='700' fill='white' text-anchor='middle' dominant-baseline='middle'>${ch}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** A "live" row older than this that was never ended is treated as abandoned. */
export const STALE_LIVE_MS = 12 * 60 * 60 * 1000;
/** No heartbeat from the broadcaster for this long → treat as off air. */
export const OFFLINE_MS = 2 * 60 * 1000;

function ytThumbnail(url: string): string | null {
  const id = url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/)?.[1];
  return id ? `https://img.youtube.com/vi/${id}/maxresdefault.jpg` : null;
}

export function mapLiveRow(row: Record<string, unknown>): LiveSession {
  const streamUrl = (row.stream_url as string) ?? undefined;
  const cfInputId = row.cf_input_id as string | undefined;
  const isWebRtc = /\/webRTC\/play/i.test(streamUrl ?? '');
  const recordingUid = row.recording_uid as string | undefined;
  const img = (row.cover_image as string)
    || (recordingUid ? `https://videodelivery.net/${recordingUid}/thumbnails/thumbnail.jpg?time=10s&height=640` : '')
    || (streamUrl && ytThumbnail(streamUrl))
    || (cfInputId && !isWebRtc ? `https://videodelivery.net/${cfInputId}/thumbnails/thumbnail.jpg` : '')
    || DEFAULT_IMG;
  let status = (row.status as LiveSession['status']) ?? 'live';
  if (status !== 'replay' && row.created_at && Date.now() - new Date(row.created_at as string).getTime() > STALE_LIVE_MS) {
    status = 'replay';
  }
  // Browser studio sends a heartbeat; if it stopped (tab closed, phone locked) the live is off air
  if (status === 'live' && row.last_seen_at && Date.now() - new Date(row.last_seen_at as string).getTime() > OFFLINE_MS) {
    status = 'replay';
  }
  return {
    id: row.id as string,
    title: {
      mn: (row.title as string) ?? 'Лайв',
      ko: (row.title_ko as string) ?? (row.title as string) ?? '라이브',
      en: (row.title as string) ?? 'Live',
    },
    host: (row.host_name as string) || 'KBridge',
    hostAvatar: letterAvatar((row.host_name as string) || 'KBridge'),
    storeId: (row.store_id as string) ?? undefined,
    // a public replay needs a playable (non-WebRTC) video and must not be hidden by the seller
    hasReplay: row.replay_visible !== false && !!streamUrl && !isWebRtc,
    viewers: (row.viewer_count as number) ?? 0,
    img,
    status,
    productIds: (row.product_ids as string[]) ?? [],
    streamUrl,
  };
}

let pulsing: Promise<unknown> | null = null;
/** Several parts of a page ask at once: one request is enough. */
export function pulse() {
  pulsing ??= fetch('/api/live/pulse', { method: 'POST' }).catch(() => null).finally(() => { setTimeout(() => { pulsing = null; }, 10e3); });
  return pulsing;
}

/** Real (database) sessions that are live right now and have a stream. */
export async function fetchLiveNow(): Promise<LiveSession[]> {
  if (!supabase) return [];
  const cutoff = new Date(Date.now() - STALE_LIVE_MS).toISOString();
  const sb = supabase;
  const read = () => sb
    .from('live_sessions')
    .select('*')
    .in('status', ['live', 'upcoming'])
    .not('stream_url', 'is', null)
    .gte('created_at', cutoff)
    .order('created_at', { ascending: false })
    .limit(60);
  let { data, error } = await read();
  // app / OBS lives: nobody reports for them, so ask the server to look whether the picture is still coming
  if (data?.some((r) => r.source === 'encoder' && (!r.last_seen_at || Date.now() - Date.parse(r.last_seen_at) > 40e3))) {
    await pulse();
    ({ data, error } = await read());
  }
  if (error) { console.error('[fetchLiveNow]', error.message); return []; }
  return withHosts((data as Record<string, unknown>[]).map(mapLiveRow).filter((l) => l.status === 'live'));
}

/** Public saved lives, newest first. */
export async function fetchReplays(limit = 30): Promise<LiveSession[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('live_sessions').select('*').eq('status', 'replay').not('stream_url', 'is', null)
    .order('created_at', { ascending: false }).limit(limit);
  if (error) { console.error('[fetchReplays]', error.message); return []; }
  return withHosts((data as Record<string, unknown>[]).map(mapLiveRow).filter((l) => l.hasReplay));
}

/** Attach store name + logo to sessions (host shown on the live screen). */
export async function withHosts(lives: LiveSession[]): Promise<LiveSession[]> {
  const ids = [...new Set(lives.map((l) => l.storeId).filter(Boolean))] as string[];
  if (!supabase || ids.length === 0) return lives;
  const { data } = await supabase.from('stores').select('*').in('id', ids);
  type Row = { id: string; name: string; logo_url?: string | null; avatar_url?: string | null; cover_url?: string | null };
  const map = new Map(((data ?? []) as Row[]).map((s) => [s.id, s]));
  return lives.map((l) => {
    const st = l.storeId ? map.get(l.storeId) : undefined;
    if (!st) return l;
    const custom = l.img.includes('unsplash.com') ? (st.cover_url || l.img) : l.img;
    return { ...l, host: st.name, hostAvatar: st.logo_url || st.avatar_url || letterAvatar(st.name), img: custom };
  });
}
