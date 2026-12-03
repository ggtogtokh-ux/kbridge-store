'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { lives, getLive, getProduct, type Product, type LiveSession } from '@/lib/catalog';
import LiveRoom from '@/components/live/LiveRoom';
import { supabase } from '@/lib/auth';

const PLACEHOLDER = (id: string): LiveSession => ({
  id,
  title: { mn: 'Лайв эхлэхийг хүлээж байна...', ko: '라이브 준비 중...', en: 'Stream starting...' },
  host: 'KBridge',
  hostAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120',
  viewers: 0,
  img: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200',
  status: 'live',
  productIds: [],
  streamUrl: undefined,
});

export default function LiveRoomPage() {
  const params = useParams();
  const id = params.id as string;
  const [live, setLive] = useState<LiveSession | null>(null);

  useEffect(() => {
    const staticLive = getLive(id);
    if (staticLive) { setLive(staticLive); return; }

    if (supabase) {
      supabase.from('live_sessions').select('*').eq('id', id).single().then(({ data }) => {
        if (data) {
          setLive({
            id: data.id,
            title: { mn: data.title ?? 'Лайв', ko: data.title_ko ?? data.title ?? '라이브', en: data.title ?? 'Live' },
            host: data.host_name ?? 'KBridge',
            hostAvatar: data.host_avatar ?? 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120',
            viewers: data.viewer_count ?? 0,
            img: data.thumbnail_url ?? 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200',
            status: (data.status as LiveSession['status']) ?? 'live',
            productIds: data.product_ids ?? [],
            streamUrl: data.stream_url ?? undefined,
          });
        } else {
          setLive(PLACEHOLDER(id));
        }
      });
    } else {
      setLive(PLACEHOLDER(id));
    }
  }, [id]);

  if (!live) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-ink">
        <div className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
      </main>
    );
  }

  const items = live.productIds.map(getProduct).filter((p): p is Product => Boolean(p));
  const others = lives.filter((l) => l.status === 'live' && l.id !== id);

  return <LiveRoom live={live} items={items} others={others} />;
}
