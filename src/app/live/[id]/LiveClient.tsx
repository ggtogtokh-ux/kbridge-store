'use client';

import { useEffect, useState } from 'react';
import { lives, getLive, getProduct, type Product, type LiveSession } from '@/lib/catalog';
import { fetchProductsByIds, type DbProduct } from '@/lib/db';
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

function dbToProduct(p: DbProduct): Product {
  return {
    id: p.id,
    name: p.name,
    brand: p.name_ko ?? p.name,
    price: p.price,
    orig: p.original_price ?? undefined,
    img: p.img_url ?? 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600',
    gallery: p.gallery_urls?.length ? p.gallery_urls : p.img_url ? [p.img_url] : [],
    cat: 'clothing',
    addedAt: p.created_at.slice(0, 10),
    stock: p.stock,
    desc: { mn: p.description ?? '', ko: p.description ?? '', en: p.description ?? '' },
    freeShipping: p.free_shipping,
    storeId: p.store_id,
  };
}

export default function LiveClient({ id }: { id: string }) {
  const [live, setLive] = useState<LiveSession | null>(null);
  const [items, setItems] = useState<Product[]>([]);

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
        viewers: data.viewer_count ?? 0,
        img: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200',
        status: (data.status as LiveSession['status']) ?? 'live',
        productIds: data.product_ids ?? [],
        streamUrl: data.stream_url ?? undefined,
      };
      setLive(session);

      const ids: string[] = data.product_ids ?? [];
      const catalogItems = ids.map(getProduct).filter((p): p is Product => Boolean(p));
      const catalogIds = new Set(catalogItems.map(p => p.id));
      const dbIds = ids.filter(i => !catalogIds.has(i));
      const dbProds = await fetchProductsByIds(dbIds);
      setItems([...catalogItems, ...dbProds.map(dbToProduct)]);
    });
  }, [id]);

  if (!live) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-ink">
        <div className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
      </main>
    );
  }

  const others = lives.filter((l) => l.status === 'live' && l.id !== id);
  return <LiveRoom live={live} items={items} others={others} />;
}
