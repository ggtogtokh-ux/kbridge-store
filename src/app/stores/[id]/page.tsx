'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Phone, AtSign, Globe, MapPin, Truck, Play } from 'lucide-react';
import { supabase } from '@/lib/auth';
import { fetchAllProducts, type Store } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import { type LiveSession, type Product } from '@/lib/catalog';
import { fetchLiveNow, letterAvatar } from '@/lib/liveSessions';
import { useFollow } from '@/lib/follows';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import ProductCard from '@/components/ui/ProductCard';
import UpcomingLives from '@/components/live/UpcomingLives';

export default function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const x = useT();
  const { lang } = useI18n();
  const [id, setId] = useState('');
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [live, setLive] = useState<LiveSession | null>(null);
  const follow = useFollow(id || null);

  useEffect(() => { params.then((p) => setId(p.id)); }, [params]);

  useEffect(() => {
    if (!id || !supabase) return;
    supabase.from('stores').select('*').eq('id', id).maybeSingle().then(({ data }) => setStore((data as Store) ?? null));
    fetchAllProducts(3000, id).then((data) => {
      setProducts(data.map((p) => dbToProduct(p, p.store_name ? { brand: p.store_name } : undefined)));
    });
    fetchLiveNow().then((l) => setLive(l.find((s) => s.storeId === id) ?? null));
  }, [id]);

  if (!store && products === null) {
    return <main className="min-h-[70vh] flex items-center justify-center"><div className="w-8 h-8 border-2 border-line border-t-ink rounded-full animate-spin" /></main>;
  }
  if (!store) {
    return (
      <main className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
        <p className="text-sm text-stone">{x.common.storeNotFound}</p>
        <Link href="/brands" className="btn btn-ink mt-6 inline-flex h-10 px-5 text-xs">{x.common.brands}</Link>
      </main>
    );
  }

  const name = lang === 'ko' && store.name_ko ? store.name_ko : store.name;
  const about = (lang === 'ko' && store.description_ko) || (lang === 'en' && store.description_en) || store.description;
  const logo = store.logo_url || store.avatar_url || letterAvatar(store.name);
  const ig = store.instagram?.replace(/^@/, '');

  return (
    <main className="pb-16">
      {/* cover */}
      <div className="relative h-44 md:h-72 bg-gradient-to-br from-ink to-stone">
        {store.cover_url && <img src={store.cover_url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
      </div>

      <div className="max-w-5xl mx-auto px-4 md:px-8">
        {/* header */}
        <div className="flex items-start gap-3 md:gap-4">
          <span className="relative shrink-0 -mt-12">
            <img src={logo} alt="" className={`w-24 h-24 rounded-full object-cover ring-4 ring-ivory bg-sand ${live ? 'outline outline-2 outline-live outline-offset-2' : ''}`} />
            {live && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-live text-ivory text-[9px] font-bold px-1.5 rounded-sm">LIVE</span>}
          </span>
          <div className="flex-1 min-w-0 pt-3">
            <h1 className="text-[20px] md:text-[28px] font-bold leading-tight line-clamp-2">{name}</h1>
            <p className="text-[13px] text-stone">
              {x.store.followers(follow.count)} · {x.common.items(products?.length ?? 0)}
            </p>
          </div>
          <button
            onClick={follow.toggle}
            className={`shrink-0 mt-3 h-10 px-5 rounded-full text-[14px] font-semibold transition-colors ${follow.following ? 'border border-line bg-paper' : 'bg-live text-ivory'}`}
          >
            {follow.following ? x.live.following : x.live.follow}
          </button>
        </div>

        {about && <p className="mt-4 text-[14.5px] leading-relaxed text-ink/80 whitespace-pre-line max-w-2xl">{about}</p>}

        {/* contacts */}
        {(store.phone || ig || store.facebook || store.address || store.shipping_note) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {store.phone && <a href={`tel:${store.phone}`} className="h-9 px-3 rounded-full bg-sand text-[13px] flex items-center gap-1.5"><Phone size={14} /> {store.phone}</a>}
            {ig && <a href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer" className="h-9 px-3 rounded-full bg-sand text-[13px] flex items-center gap-1.5"><AtSign size={14} /> {ig}</a>}
            {store.facebook && <a href={store.facebook.startsWith('http') ? store.facebook : `https://facebook.com/${store.facebook}`} target="_blank" rel="noopener noreferrer" className="h-9 px-3 rounded-full bg-sand text-[13px] flex items-center gap-1.5"><Globe size={14} /> Facebook</a>}
            {store.address && <span className="h-9 px-3 rounded-full bg-sand text-[13px] flex items-center gap-1.5"><MapPin size={14} /> {store.address}</span>}
            {store.shipping_note && <span className="min-h-9 py-1.5 px-3 rounded-full bg-emerald-50 text-emerald-800 text-[13px] flex items-center gap-1.5"><Truck size={14} /> {store.shipping_note}</span>}
          </div>
        )}

        {/* live now */}
        {live && (
          <Link href={`/live/${live.id}`} className="mt-6 flex items-center gap-3 bg-ink text-ivory rounded-2xl p-3 pr-4">
            <span className="w-11 h-11 rounded-full bg-live flex items-center justify-center shrink-0"><Play size={18} className="fill-ivory" /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-[11px] font-bold tracking-[0.15em] text-live">{x.store.liveNow}</span>
              <span className="block text-[15px] font-semibold truncate">{live.title[lang] ?? live.title.mn}</span>
            </span>
            <span className="shrink-0 h-9 px-4 rounded-full bg-live text-[13px] font-semibold flex items-center">{x.live.watchNow}</span>
          </Link>
        )}

        {id && <UpcomingLives storeId={id} className="mt-6" />}

        {/* products */}
        <h2 className="mt-10 mb-4 text-[17px] font-bold">{x.store.products}</h2>
        {products && products.length === 0 ? (
          <p className="text-sm text-stone py-12 text-center border border-dashed border-line rounded-xl">{x.common.noProducts}</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-8">
            {(products ?? []).map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
      </div>
    </main>
  );
}
