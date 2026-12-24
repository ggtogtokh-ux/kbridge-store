'use client';

import { useEffect, useMemo, useState } from 'react';
import { categories, products as catalogProducts, liveFor, type Category, type Product } from '@/lib/catalog';
import ProductGrid from '@/components/ui/ProductGrid';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/auth';
import type { DbProduct } from '@/lib/db';
import { cachedProducts, fetchAllProducts } from '@/lib/db';
import { dbToProduct, matches } from '@/lib/productUtils';
import type { CSSProperties } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useT } from '@/lib/tx';

type Sort = 'new' | 'price-asc' | 'price-desc';

export default function ShopPage() {
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [brand, setBrand] = useState<string | null>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [onlyLive, setOnlyLive] = useState(false);
  const [sort, setSort] = useState<Sort>('new');
  const [q, setQ] = useState('');
  const [dbProducts, setDbProducts] = useState<Product[] | null>(() => cachedProducts()?.map((p) => dbToProduct(p)) ?? null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const { d, pick, lang } = useI18n();
  const x = useT();
  const t = d.shop;
  const isKo = lang === 'ko';
  const filterStyle: CSSProperties = { fontSize: isKo ? 13 : 11, letterSpacing: isKo ? '0.06em' : '0.2em', textTransform: isKo ? 'none' : 'uppercase' };

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const c = sp.get('cat');
    if (c && categories.some((x) => x.key === c)) setCat(c as Category);
    const b = sp.get('brand');
    if (b) setBrand(b);
    const sid = sp.get('storeId');
    if (sid) setStoreId(sid);
    const qParam = sp.get('q');
    if (qParam) setQ(qParam);
  }, []);

  useEffect(() => {
    if (!supabase) { setDbProducts([]); return; }
    fetchAllProducts().then(data => {
      setDbProducts(data.map(p => dbToProduct(p, p.store_name ? { brand: p.store_name } : undefined)));
    });
  }, []);

  const products = useMemo(() => {
    if (dbProducts === null) return null;
    const catalogIds = new Set(catalogProducts.map(p => p.id));
    const newOnes = dbProducts.filter(p => !catalogIds.has(p.id));
    return [...newOnes, ...catalogProducts];
  }, [dbProducts]);

  const list = useMemo(() => {
    if (!products) return null;
    let r = products.filter((p) =>
      (cat === 'all' || p.cat === cat) &&
      (!brand || p.brand === brand) &&
      (!storeId || p.storeId === storeId) &&
      (!onlyLive || liveFor(p.id)) &&
      (!q || matches(p, q)),
    );
    r = [...r].sort((a, b) =>
      sort === 'price-asc' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price : b.addedAt.localeCompare(a.addedAt),
    );
    return r;
  }, [products, cat, brand, storeId, onlyLive, sort, q]);

  return (
    <div className="container-lux pt-4 md:pt-20 pb-32">
      <header className="mb-4 md:mb-16 grid md:grid-cols-[1fr_auto] gap-3 md:gap-8 items-end">
        <div>
          <span className="eyebrow">{t.eyebrow}</span>
          <h1 className="display text-[34px] md:text-[88px] mt-1 md:mt-3">{brand ?? t.title}</h1>
          {storeId && <p className="eyebrow text-stone mt-2">{x.common.storeProducts}</p>}
        </div>
        <label className="flex items-center border-b border-ink/30 focus-within:border-ink w-full md:w-72 transition-colors">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.search}
            className="flex-1 bg-transparent py-3 text-sm placeholder:text-mute outline-none"
          />
        </label>
      </header>

      {/* filter bar */}
      <div className="sticky top-[var(--nav-h)] z-20 bg-ivory/95 backdrop-blur border-y border-line -mx-5 px-5 md:mx-0 md:px-0 mb-5 md:mb-12">
        <div className="flex items-center justify-between gap-6 h-14">
          <div className="flex gap-7 overflow-x-auto no-scrollbar">
            {categories.map((c) => (
              <button
                key={c.key}
                onClick={() => setCat(c.key)}
                className={`whitespace-nowrap pb-0.5 border-b transition-colors ${
                  cat === c.key ? 'border-ink text-ink' : 'border-transparent text-stone hover:text-ink'
                }`}
                style={filterStyle}
              >
                {pick(c.label)}
              </button>
            ))}
          </div>
          <div className="hidden md:flex items-center gap-6 shrink-0">
            <button
              onClick={() => setOnlyLive(!onlyLive)}
              className={`flex items-center gap-2 ${onlyLive ? 'text-live' : 'text-stone hover:text-ink'}`}
              style={filterStyle}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${onlyLive ? 'bg-live live-dot' : 'bg-mute'}`} /> {t.onlyLive}
            </button>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="bg-transparent text-stone outline-none cursor-pointer"
              style={filterStyle}
            >
              <option value="new">{t.sortNew}</option>
              <option value="price-asc">{t.sortAsc}</option>
              <option value="price-desc">{t.sortDesc}</option>
            </select>
          </div>
          {/* mobile filter toggle */}
          <button
            className="md:hidden flex items-center gap-1.5 text-stone shrink-0"
            style={filterStyle}
            onClick={() => setMobileFilterOpen(true)}
          >
            <SlidersHorizontal size={15} />
            {sort !== 'new' || onlyLive ? <span className="w-1.5 h-1.5 rounded-full bg-ink" /> : null}
          </button>
        </div>
      </div>

      {/* mobile filter sheet */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setMobileFilterOpen(false)} />
          <div className="absolute bottom-0 left-0 right-0 bg-ivory p-6 space-y-6 rounded-t-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="eyebrow">{x.common.filter}</span>
              <button onClick={() => setMobileFilterOpen(false)}><X size={18} strokeWidth={1.25} /></button>
            </div>
            <div>
              <p className="text-xs text-stone mb-3" style={filterStyle}>{x.common.sort}</p>
              <div className="space-y-2">
                {(['new', 'price-asc', 'price-desc'] as Sort[]).map(s => (
                  <button key={s} onClick={() => setSort(s)} className={`w-full text-left py-2.5 px-3 text-sm border transition-colors ${sort === s ? 'border-ink bg-ink text-ivory' : 'border-line'}`}>
                    {s === 'new' ? t.sortNew : s === 'price-asc' ? t.sortAsc : t.sortDesc}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <button
                onClick={() => setOnlyLive(!onlyLive)}
                className={`w-full flex items-center justify-between py-3 px-3 border transition-colors ${onlyLive ? 'border-live bg-live/5 text-live' : 'border-line'}`}
              >
                <span className="text-sm">{t.onlyLive}</span>
                <span className={`w-2 h-2 rounded-full ${onlyLive ? 'bg-live' : 'bg-mute'}`} />
              </button>
            </div>
            <button onClick={() => setMobileFilterOpen(false)} className="btn btn-ink w-full h-11 text-xs">{x.common.close}</button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-4 md:mb-8 text-xs text-stone">
        <span className="tabular-nums">{list ? t.count(list.length) : '...'}</span>
        {(brand || storeId || onlyLive || q) && (
          <button className="underline underline-offset-4" onClick={() => { setBrand(null); setStoreId(null); setOnlyLive(false); setQ(''); }}>
            {t.clear}
          </button>
        )}
      </div>

      {!list ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12 md:gap-y-16">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="aspect-[3/4] bg-sand" />
              <div className="mt-3 h-3 bg-sand w-1/2" />
              <div className="mt-2 h-4 bg-sand w-3/4" />
            </div>
          ))}
        </div>
      ) : list.length ? (
        <ProductGrid key={`${cat}${sort}${q}`} id={`shop:${cat}${sort}${q}`} items={list} showNew className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 md:gap-x-6 gap-y-8 md:gap-y-16" />
      ) : (
        <p className="display text-3xl text-stone py-24 text-center">{t.empty}</p>
      )}
    </div>
  );
}
