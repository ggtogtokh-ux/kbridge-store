'use client';

import { useEffect, useState } from 'react';
import { lives, getLive, getProduct, type Product, type LiveSession } from '@/lib/catalog';
import { fetchProductsByIds, type DbProduct } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import LiveRoom from '@/components/live/LiveRoom';
import LiveFeed from '@/components/live/LiveFeed';
import ReplayRoom from '@/components/live/ReplayRoom';
import { supabase } from '@/lib/auth';
import { mapLiveRow, pulse, withHosts } from '@/lib/liveSessions';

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

      const [session] = await withHosts([mapLiveRow(data)]);
      setLive(session);

      const ids: string[] = data.product_ids ?? [];
      const catalogItems = ids.map(getProduct).filter((p): p is Product => Boolean(p));
      const catalogIds = new Set(catalogItems.map(p => p.id));
      const dbIds = ids.filter(i => !catalogIds.has(i));
      const dbProds = await fetchProductsByIds(dbIds);
      setItems([...catalogItems, ...dbProds.map(p => dbToProduct(p))]);
    });
  }, [id]);

  // prepared but no picture yet: look every 5 seconds, then switch to the live by itself
  const waiting = live?.status === 'upcoming' && !!live.streamUrl;
  const src = live?.streamUrl ?? '';
  useEffect(() => {
    if (!waiting || !supabase) return;
    const sb = supabase;
    const t = setInterval(async () => {
      if (!/\/webRTC\/play/i.test(src)) await pulse(); // app / OBS lives
      const { data, error } = await sb.from('live_sessions').select('*').eq('id', id).maybeSingle();
      if (data && data.status !== 'upcoming') { const [s] = await withHosts([mapLiveRow(data)]); setLive(s); }
      else if (!data && !error) setLive((l) => l && { ...l, status: 'replay', hasReplay: false, streamUrl: undefined }); // the seller gave it up
    }, 5e3);
    return () => clearInterval(t);
  }, [waiting, id, src]);

  if (!live) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-ink">
        <div className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
      </main>
    );
  }

  if (live.status === 'replay') return <ReplayRoom live={live} items={items} />;
  if (isPhone) return <LiveFeed key={live.status} initial={live} initialItems={items} />;

  const others = lives.filter((l) => l.status === 'live' && l.id !== id);
  return <LiveRoom key={live.status} live={live} items={items} others={others} />;
}
