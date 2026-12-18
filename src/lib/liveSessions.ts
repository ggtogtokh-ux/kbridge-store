import { type LiveSession } from '@/lib/catalog';
import { supabase } from '@/lib/auth';

const DEFAULT_IMG = 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200&q=85&auto=format&fit=crop';
const AVATAR = 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120';

/** A "live" row older than this that was never ended is treated as abandoned. */
export const STALE_LIVE_MS = 12 * 60 * 60 * 1000;

function ytThumbnail(url: string): string | null {
  const id = url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/)?.[1];
  return id ? `https://img.youtube.com/vi/${id}/maxresdefault.jpg` : null;
}

export function mapLiveRow(row: Record<string, unknown>): LiveSession {
  const streamUrl = (row.stream_url as string) ?? undefined;
  const cfInputId = row.cf_input_id as string | undefined;
  const isWebRtc = /\/webRTC\/play/i.test(streamUrl ?? '');
  const img = cfInputId && !isWebRtc
    ? `https://videodelivery.net/${cfInputId}/thumbnails/thumbnail.jpg`
    : (streamUrl && ytThumbnail(streamUrl)) || (row.cover_image as string) || DEFAULT_IMG;
  let status = (row.status as LiveSession['status']) ?? 'live';
  if (status === 'live' && row.created_at && Date.now() - new Date(row.created_at as string).getTime() > STALE_LIVE_MS) {
    status = 'replay';
  }
  return {
    id: row.id as string,
    title: {
      mn: (row.title as string) ?? 'Лайв',
      ko: (row.title_ko as string) ?? (row.title as string) ?? '라이브',
      en: (row.title as string) ?? 'Live',
    },
    host: (row.host_name as string) ?? 'KBridge',
    hostAvatar: AVATAR,
    viewers: (row.viewer_count as number) ?? 0,
    img,
    status,
    productIds: (row.product_ids as string[]) ?? [],
    streamUrl,
  };
}

/** Real (database) sessions that are live right now and have a stream. */
export async function fetchLiveNow(): Promise<LiveSession[]> {
  if (!supabase) return [];
  const cutoff = new Date(Date.now() - STALE_LIVE_MS).toISOString();
  const { data, error } = await supabase
    .from('live_sessions')
    .select('*')
    .eq('status', 'live')
    .not('stream_url', 'is', null)
    .gte('created_at', cutoff)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) { console.error('[fetchLiveNow]', error.message); return []; }
  return (data as Record<string, unknown>[]).map(mapLiveRow);
}
