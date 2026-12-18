'use client';

import { useEffect, useState } from 'react';
import { lives, getLive, getProduct, type Product, type LiveSession } from '@/lib/catalog';
import { fetchProductsByIds, type DbProduct } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import LiveRoom from '@/components/live/LiveRoom';
import LiveFeed from '@/components/live/LiveFeed';
import { supabase } from '@/lib/auth';

/** Phones / small tablets get the full-screen vertical feed. */
function useIsPhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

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

export default function LiveClient({ id }: { id: string }) {
  const [live, setLive] = useState<LiveSession | null>(null);
  const [items, setItems] = useState<Product[]>([]);
  const isPhone = useIsPhone();

  useEffect(() => {
    const staticLive = getLive(id);
    if (staticLive) {
      setLive(staticLive);
      const catalogItems = staticLive.productIds.map(getProduct).filter((p): p is Product => Boolean(p));
      setItems(catalogItems);
      return;
    }

    if (!supabase) { setLive(PLACEHOLDER(id)); return; }

    supabase.from('live_sessions').select('*').eq('id', id).single().then(async ({ data }) => {
      if (!data) { setLive(PLACEHOLDER(id)); return; }

      const session: LiveSession = {
        id: data.id,
        title: { mn: data.title ?? 'Лайв', ko: data.title_ko ?? data.title ?? '라이브', en: data.title ?? 'Live' },
        host: data.host_name ?? 'KBridge',
        hostAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120',
        viewers: (data.viewer_count ?? 0) + 1,
        img: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200',
        status: (data.status as LiveSession['status']) ?? 'live',
        productIds: data.product_ids ?? [],
        streamUrl: data.stream_url ?? undefined,
      };
      setLive(session);

      if (data.status === 'live') {
        const newCount = (data.viewer_count ?? 0) + 1;
        supabase!.from('live_sessions').update({ viewer_count: newCount }).eq('id', id);
      }

      const ids: string[] = data.product_ids ?? [];
      const catalogItems = ids.map(getProduct).filter((p): p is Product => Boolean(p));
      const catalogIds = new Set(catalogItems.map(p => p.id));
      const dbIds = ids.filter(i => !catalogIds.has(i));
      const dbProds = await fetchProductsByIds(dbIds);
      setItems([...catalogItems, ...dbProds.map(p => dbToProduct(p))]);
    });

    return () => {
      if (!supabase) return;
      supabase.from('live_sessions').select('viewer_count, status').eq('id', id).single().then(({ data }) => {
        if (data?.status === 'live') {
          supabase!.from('live_sessions').update({ viewer_count: Math.max(0, (data.viewer_count ?? 1) - 1) }).eq('id', id);
        }
      });
    };
  }, [id]);

  if (!live) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-ink">
        <div className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
      </main>
    );
  }

  if (isPhone) return <LiveFeed initial={live} initialItems={items} />;

  const others = lives.filter((l) => l.status === 'live' && l.id !== id);
  return <LiveRoom live={live} items={items} others={others} />;
}
