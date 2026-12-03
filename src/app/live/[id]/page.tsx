import { notFound } from 'next/navigation';
import { lives, getLive, getProduct, type Product, type LiveSession } from '@/lib/catalog';
import LiveRoom from '@/components/live/LiveRoom';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export function generateStaticParams() {
  return lives.map((l) => ({ id: l.id }));
}

async function getLiveFromSupabase(id: string): Promise<LiveSession | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  try {
    const sb = createClient(url, key);
    const { data } = await sb.from('live_sessions').select('*').eq('id', id).single();
    if (!data) return null;

    return {
      id: data.id,
      title: { mn: data.title ?? 'Лайв', ko: data.title_ko ?? data.title ?? '라이브', en: data.title ?? 'Live' },
      host: data.host_name ?? 'KBridge',
      hostAvatar: data.host_avatar ?? 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120',
      viewers: data.viewer_count ?? 0,
      img: data.thumbnail_url ?? 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200',
      status: data.status ?? 'live',
      productIds: data.product_ids ?? [],
      streamUrl: data.stream_url ?? undefined,
    };
  } catch {
    return null;
  }
}

export default async function LiveRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let live = getLive(id);
  if (!live) {
    live = await getLiveFromSupabase(id);
  }
  if (!live) notFound();

  const items = live.productIds.map(getProduct).filter((p): p is Product => Boolean(p));
  const others = lives.filter((l) => l.status === 'live' && l.id !== live!.id);

  return <LiveRoom live={live} items={items} others={others} />;
}
