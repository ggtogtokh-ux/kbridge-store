'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { categories, type Category, type Product } from '@/lib/catalog';
import { cachedProducts, feedFailed, fetchAllProducts, type DbProduct } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import ProductGrid from '@/components/ui/ProductGrid';
import RecentlyViewed from '@/components/product/RecentlyViewed';
import SignupPromo from '@/components/ui/SignupPromo';
import LiveStrip from './LiveStrip';
import FollowedStores from './FollowedStores';
import { followedFirst, useFollowedIds } from '@/lib/follows';
import UpcomingLives from '@/components/live/UpcomingLives';
import { InstallBanner } from '@/components/pwa/AppCards';

const FOLLOW_CHIP = { key: 'follow' as const, label: { mn: '', ko: '', en: '' } };

type Sort = 'new' | 'low' | 'high' | 'sale';

const toItems = (data: (DbProduct & { store_name?: string })[]) => data.map((p) => dbToProduct(p));
const view: { cat: Category | 'all' | 'follow'; sort: Sort } = { cat: 'all', sort: 'new' }; // kept while the app is open

/** App-style home: live strip on top, then the product feed (this is the "Бараа" tab). */
export default function HomeFeed() {
  const { pick } = useI18n();
  const x = useT();
  const router = useRouter();
  const [items, setItems] = useState<Product[] | null>(() => { const c = cachedProducts(); return c && toItems(c); });
  const [cat, setCat] = useState<Category | 'all' | 'follow'>(view.cat);
  const followed = useFollowedIds();
  const [sort, setSort] = useState<Sort>(view.sort);
  const [q, setQ] = useState('');

  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    fetchAllProducts().then((data) => {
      const bad = feedFailed() && !data.length;
      setFailed(bad);
      if (!bad) setItems(toItems(data));
    });
  }, []);
  useEffect(() => {
    load();
    window.addEventListener('online', load);
    return () => window.removeEventListener('online', load);
  }, [load]);
  useEffect(() => { view.cat = cat; view.sort = sort; }, [cat, sort]);

  const shown = useMemo(() => {
    let list = [...(items ?? [])];
    if (cat === 'follow') list = list.filter((p) => p.storeId && followed.has(p.storeId));
    else if (cat !== 'all') list = list.filter((p) => p.cat === cat);
    if (sort === 'new') list = followedFirst(list, followed, (p) => p.storeId);
    if (sort === 'low') list.sort((a, b) => a.price - b.price);
    if (sort === 'high') list.sort((a, b) => b.price - a.price);
    if (sort === 'sale') list = list.filter((p) => p.orig && p.orig > p.price);
    return list;
  }, [items, cat, sort, followed]);

  const sorts: [Sort, string][] = [['new', x.home.sortNew], ['sale', x.live.sale], ['low', x.home.sortLow], ['high', x.home.sortHigh]];

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-8 pt-3 md:pt-8 pb-10 space-y-5">
      {/* search */}
      <form
        onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/shop?q=${encodeURIComponent(q.trim())}`); }}
        className="flex items-center gap-2 h-11 px-4 rounded-full bg-sand/70"
      >
        <Search size={17} className="text-stone shrink-0" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={x.home.search}
          type="search"
          enterKeyHint="search"
          className="flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-stone min-w-0"
        />
      </form>

      <LiveStrip />
      <FollowedStores />
      <UpcomingLives />
      <SignupPromo />
      <InstallBanner />
      <RecentlyViewed />

      {/* categories + sort (sticky under the top bar) */}
      <div className="sticky top-[var(--nav-h)] z-20 -mx-4 px-4 md:mx-0 md:px-0 py-2 bg-ivory/95 backdrop-blur">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {[categories[0], ...(followed.size ? [FOLLOW_CHIP] : []), ...categories.slice(1)].map((c) => (
            <button
              key={c.key}
              onClick={() => setCat(c.key)}
              className={`shrink-0 h-9 px-4 rounded-full text-[13px] border transition-colors ${cat === c.key ? 'bg-ink text-ivory border-ink' : 'border-line text-ink'}`}
            >
              {c.key === 'follow' ? x.follow.tab : pick(c.label)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 mt-2 text-[12.5px]">
          <span className="text-stone tabular-nums">{x.common.items(shown.length)}</span>
          <span className="flex-1" />
          {sorts.map(([k, l]) => (
            <button key={k} onClick={() => setSort(k)} className={sort === k ? 'font-semibold text-ink' : 'text-stone'}>{l}</button>
          ))}
        </div>
      </div>

      {/* feed */}
      {items === null && failed ? (
        <div className="py-16 text-center">
          <p className="text-[14px] text-stone">{x.ease.loadFail}</p>
          <button onClick={load} className="mt-4 h-11 px-6 rounded-full bg-ink text-ivory text-[14px] font-semibold">{x.ease.retry}</button>
        </div>
      ) : items === null ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="animate-pulse"><div className="aspect-[3/4] bg-sand rounded-xl" /><div className="h-3 bg-sand rounded mt-2 w-3/4" /><div className="h-3 bg-sand rounded mt-1.5 w-1/2" /></div>
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="py-20 text-center text-sm text-stone">{x.common.noProducts}</p>
      ) : (
        <ProductGrid key={cat + sort} id={`home:${cat}${sort}`} items={shown} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-7" />
      )}
    </div>
  );
}
