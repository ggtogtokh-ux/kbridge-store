'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Minus, Plus, ArrowRight, Share2, Check } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { fmtPrice, fmtViewers, liveFor, products, type Product } from '@/lib/catalog';
import ProductCard from '@/components/ui/ProductCard';
import LiveBadge from '@/components/ui/LiveBadge';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/auth';
import type { DbProduct } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import { useT } from '@/lib/tx';
import ProductReviews from './ProductReviews';

export default function ProductDetail({ product: p }: { product: Product }) {
  const { add } = useCart();
  const { d, pick } = useI18n();
  const x = useT();
  const t = d.pdp;
  const details = [[t.desc, pick(p.desc)], [t.shipping, t.shippingText], [t.returns, t.returnsText]];
  const [img, setImg] = useState(0);
  const [size, setSize] = useState<string | undefined>(p.sizes?.[0]);
  const [qty, setQty] = useState(1);
  const [openRow, setOpenRow] = useState(0);
  const [dbRelated, setDbRelated] = useState<Product[]>([]);
  const [copied, setCopied] = useState(false);

  function handleShare() {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.share) {
      navigator.share({ title: p.name, text: p.name, url });
    } else {
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.from('products').select('*').eq('category', p.cat).neq('id', p.id).limit(4)
      .then(({ data }) => { if (data) setDbRelated((data as DbProduct[]).map(p => dbToProduct(p))); });
  }, [p.id, p.cat]);

  const live = liveFor(p.id);
  const livePrice = live?.livePrices?.[p.id];
  const price = livePrice ?? p.price;
  const was = livePrice ? p.price : p.orig;
  const catalogRelated = products.filter((x) => x.cat === p.cat && x.id !== p.id);
  const related = [...dbRelated, ...catalogRelated.filter(x => !dbRelated.find(d => d.id === x.id))].slice(0, 4);

  const addToCart = () =>
    add({ productId: p.id, name: p.name, brand: p.brand, img: p.img, price, size, liveId: livePrice ? live?.id : undefined }, qty);

  return (
    <div className="pb-32">
      <div className="container-lux pt-8">
        <nav className="text-[11px] tracking-[0.15em] uppercase text-stone flex gap-2">
          <Link href="/shop" className="hover:text-ink">{d.nav.shop}</Link><span>/</span>
          <span className="text-ink truncate">{p.name}</span>
        </nav>
      </div>

      <div className="container-lux mt-8 grid lg:grid-cols-[1.25fr_1fr] gap-10 lg:gap-20">
        {/* gallery — phones: swipe carousel with counter; desktop: scrollable thumbnails + main image */}
        <div>
          <div className="md:hidden -mx-5 relative">
            <div
              className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
              onScroll={(e) => { const el = e.currentTarget; setImg(Math.round(el.scrollLeft / el.clientWidth)); }}
            >
              {p.gallery.map((g, i) => (
                <div key={g + i} className="w-full shrink-0 snap-center aspect-[4/5] bg-sand">
                  <img src={g} alt={i === 0 ? p.name : ''} loading={i < 2 ? 'eager' : 'lazy'} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
            {p.gallery.length > 1 && (
              <span className="absolute bottom-3 right-3 bg-ink/60 text-ivory text-[11px] tabular-nums px-2 py-0.5 rounded-full">
                {img + 1} / {p.gallery.length}
              </span>
            )}
          </div>

          <div className="hidden md:grid grid-cols-[80px_1fr] gap-4">
            <div className="relative">
              <div className="absolute inset-0 flex flex-col gap-3 overflow-y-auto no-scrollbar">
                {p.gallery.map((g, i) => (
                  <button key={g + i} onClick={() => setImg(i)} className={`shrink-0 aspect-[3/4] bg-sand overflow-hidden border ${i === img ? 'border-ink' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                    <img src={g} alt="" loading="lazy" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
            <div className="relative aspect-[4/5] bg-sand overflow-hidden group">
              <img src={p.gallery[img]} alt={p.name} className="w-full h-full object-cover fade-up" key={img} />
              {p.gallery.length > 1 && (
                <>
                  <button onClick={() => setImg((img - 1 + p.gallery.length) % p.gallery.length)} aria-label="prev"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-ivory/80 text-ink text-xl opacity-0 group-hover:opacity-100 transition-opacity">‹</button>
                  <button onClick={() => setImg((img + 1) % p.gallery.length)} aria-label="next"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-ivory/80 text-ink text-xl opacity-0 group-hover:opacity-100 transition-opacity">›</button>
                  <span className="absolute bottom-3 right-3 bg-ink/60 text-ivory text-[11px] tabular-nums px-2 py-0.5 rounded-full">{img + 1} / {p.gallery.length}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* info */}
        <div className="lg:sticky lg:top-[calc(var(--nav-h)+32px)] self-start">
          <span className="eyebrow">{p.brand}</span>
          <h1 className="display text-[44px] md:text-[56px] mt-3">{p.name}</h1>

          <div className="mt-6 flex items-baseline gap-3 tabular-nums">
            <span className={`text-xl ${livePrice ? 'text-live' : ''}`}>{fmtPrice(price)}</span>
            {was && <span className="text-mute line-through">{fmtPrice(was)}</span>}
          </div>

          {live && (
            <Link href={`/live/${live.id}`} className="group mt-8 flex items-center gap-4 border border-line hover:border-ink transition-colors p-3">
              <div className="relative w-14 h-20 shrink-0 overflow-hidden bg-ink">
                <img src={live.img} alt="" className="w-full h-full object-cover opacity-80" />
              </div>
              <div className="flex-1 min-w-0">
                <LiveBadge size="sm" label={t.liveNow} />
                <p className="text-[13px] mt-2 truncate">{pick(live.title)}</p>
                <p className="text-[11px] text-stone">@{live.host} · {t.watching(fmtViewers(live.viewers))}</p>
              </div>
              <ArrowRight size={16} strokeWidth={1.25} className="group-hover:translate-x-1 transition-transform" />
            </Link>
          )}
          {livePrice && <p className="text-xs text-stone mt-3">{t.livePriceNote}</p>}

          {p.sizes && (
            <div className="mt-10">
              <div className="flex justify-between mb-3">
                <span className="eyebrow text-ink">{t.size}</span>
                <button className="text-[11px] text-stone underline underline-offset-4">{t.sizeChart}</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSize(s)}
                    className={`min-w-12 h-11 px-3 text-[13px] border transition-colors ${s === size ? 'border-ink bg-ink text-ivory' : 'border-line hover:border-ink'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex gap-3">
            <div className="flex items-center border border-line h-12">
              <button className="px-3 h-full" aria-label={d.cart.minus} onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={13} /></button>
              <span className="w-8 text-center text-sm tabular-nums">{qty}</span>
              <button className="px-3 h-full" aria-label={d.cart.plus} onClick={() => setQty(Math.min(p.stock, qty + 1))}><Plus size={13} /></button>
            </div>
            <button onClick={addToCart} className="btn btn-ink flex-1">{t.add}</button>
            <button onClick={handleShare} className="w-12 h-12 border border-line flex items-center justify-center hover:border-ink transition-colors shrink-0" aria-label={x.common.share}>
              {copied ? <Check size={15} className="text-emerald-600" /> : <Share2 size={15} strokeWidth={1.25} />}
            </button>
          </div>
          <p className="text-xs text-stone mt-3">{p.stock <= 8 ? t.lowStock(p.stock) : t.inStock}</p>

          <div className="mt-10 border-t border-line">
            {details.map(([t, d], i) => (
              <div key={t} className="border-b border-line">
                <button onClick={() => setOpenRow(openRow === i ? -1 : i)} className="w-full flex justify-between items-center py-5 text-[11px] tracking-[0.2em] uppercase">
                  {t}<span className="text-stone text-base leading-none">{openRow === i ? '−' : '+'}</span>
                </button>
                {openRow === i && <p className="pb-6 text-sm text-stone leading-relaxed fade-up">{d}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <ProductReviews productId={p.id} />

      {related.length > 0 && (
        <section className="container-lux mt-32">
          <h2 className="display text-[40px] mb-10">{t.related}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12">
            {related.map((r) => <ProductCard key={r.id} p={r} />)}
          </div>
        </section>
      )}
    </div>
  );
}
