'use client';

import { useEffect, useMemo, useState } from 'react';
import { categories, products, liveFor, type Category } from '@/lib/catalog';
import ProductCard from '@/components/ui/ProductCard';
import { useI18n } from '@/lib/i18n';
import type { CSSProperties } from 'react';

type Sort = 'new' | 'price-asc' | 'price-desc';

export default function ShopPage() {
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [brand, setBrand] = useState<string | null>(null);
  const [onlyLive, setOnlyLive] = useState(false);
  const [sort, setSort] = useState<Sort>('new');
  const [q, setQ] = useState('');
  const { d, pick, lang } = useI18n();
  const t = d.shop;
  const isKo = lang === 'ko';
  const filterStyle: CSSProperties = { fontSize: isKo ? 13 : 11, letterSpacing: isKo ? '0.06em' : '0.2em', textTransform: isKo ? 'none' : 'uppercase' };

  // honour ?cat= and ?brand= links from the home page / brands page
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const c = sp.get('cat');
    if (c && categories.some((x) => x.key === c)) setCat(c as Category);
    const b = sp.get('brand');
    if (b) setBrand(b);
  }, []);

  const list = useMemo(() => {
    let r = products.filter((p) =>
      (cat === 'all' || p.cat === cat) &&
      (!brand || p.brand === brand) &&
      (!onlyLive || liveFor(p.id)) &&
      (!q || `${p.name} ${p.brand}`.toLowerCase().includes(q.toLowerCase())),
    );
    r = [...r].sort((a, b) =>
      sort === 'price-asc' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price : b.addedAt.localeCompare(a.addedAt),
    );
    return r;
  }, [cat, brand, onlyLive, sort, q]);

  return (
    <div className="container-lux pt-14 md:pt-20 pb-32">
      <header className="mb-12 md:mb-16 grid md:grid-cols-[1fr_auto] gap-8 items-end">
        <div>
          <span className="eyebrow">{t.eyebrow}</span>
          <h1 className="display text-[56px] md:text-[88px] mt-3">{brand ?? t.title}</h1>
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
      <div className="sticky top-[var(--nav-h)] z-20 bg-ivory/95 backdrop-blur border-y border-line -mx-5 px-5 md:mx-0 md:px-0 mb-12">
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
        </div>
      </div>

      <div className="flex items-center justify-between mb-8 text-xs text-stone">
        <span className="tabular-nums">{t.count(list.length)}</span>
        {(brand || onlyLive || q) && (
          <button className="underline underline-offset-4" onClick={() => { setBrand(null); setOnlyLive(false); setQ(''); }}>
            {t.clear}
          </button>
        )}
      </div>

      {list.length ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12 md:gap-y-16">
          {list.map((p) => <ProductCard key={p.id} p={p} showNew />)}
        </div>
      ) : (
        <p className="display text-3xl text-stone py-24 text-center">{t.empty}</p>
      )}
    </div>
  );
}
