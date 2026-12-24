import { redirect } from 'next/navigation';
import { publicDb } from '@/lib/serverDb';

export const dynamic = 'force-dynamic';

/**
 * A store's permanent live link (for an Instagram / TikTok bio): opens the live that is on now or about to
 * start, otherwise the store itself.
 */
export default async function StoreLivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let to = `/stores/${id}`;
  const db = publicDb();
  if (db && /^[0-9a-f-]{36}$/i.test(id)) {
    const { data } = await db.from('live_sessions').select('*').eq('store_id', id).in('status', ['live', 'upcoming'])
      .gte('created_at', new Date(Date.now() - 12 * 3600e3).toISOString()).order('created_at', { ascending: false }).limit(5);
    const on = (data ?? []).find((s) => s.status === 'live' && (!s.last_seen_at || s.source === 'encoder' || Date.now() - Date.parse(s.last_seen_at) < 2 * 60e3))
      ?? (data ?? []).find((s) => s.status === 'upcoming');
    if (on) to = `/live/${on.id}`;
  }
  redirect(to);
}
