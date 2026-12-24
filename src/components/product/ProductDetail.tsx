'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Minus, Plus, ArrowRight, Share2, Check, Heart, Truck, ChevronRight, Bell } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { fmtPrice, fmtViewers, liveFor, products, type Product } from '@/lib/catalog';
import ProductCard from '@/components/ui/ProductCard';
import LiveBadge from '@/components/ui/LiveBadge';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/auth';
import type { DbProduct, Store } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import { useT } from '@/lib/tx';
import OptionPicker, { hasOptions, needsChoice, type Choice } from '@/components/ui/OptionPicker';
import ProductReviews from './ProductReviews';
import RecentlyViewed from './RecentlyViewed';
import { addRecent } from '@/lib/recent';
import { enablePush } from '@/lib/push';
import { useAuth } from '@/lib/auth';
import { useRouter } from 'next/navigation';
import { isWishlisted, toggleWishlist } from '@/lib/wishlist';
import { letterAvatar } from '@/lib/liveSessions';
import { thumbOf } from '@/lib/img';

export default function ProductDetail({ product: p }: { product: Product }) {
  const { add } = useCart();
  const { d, pick } = useI18n();
  const x = useT();
  const t = d.pdp;
  const [img, setImg] = useState(0);
  const [choice, setChoice] = useState<Choice>({});
  const [warn, setWarn] = useState(false);
  const optRef = useRef<HTMLDivElement>(null);
  const [qty, setQty] = useState(1);
  const [openRow, setOpenRow] = useState(0);
  const [dbRelated, setDbRelated] = useState<Product[]>([]);
  const [copied, setCopied] = useState(false);
  const [store, setStore] = useState<Store | null>(null);
  const [saved, setSaved] = useState(false);
  const { user } = useAuth();
  const router = useRouter();
  const [alertMsg, setAlertMsg] = useState('');
  async function notifyMe() {
    if (!isWishlisted(p.id)) setSaved(toggleWishlist(p.id));
    if (!user) { router.push(`/login?from=${encodeURIComponent(`/shop/${p.id}`)}`); return; }
    const r = await enablePush();
    setAlertMsg(r === 'on' ? x.inbox.willTell : x.inbox.savedOnly);
  }
  const buyRef = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState(false);

  useEffect(() => { addRecent(p.id); setSaved(isWishlisted(p.id)); }, [p.id]); // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (!supabase || !p.storeId) return;
    supabase.from('stores').select('*').eq('id', p.storeId).maybeSingle().then(({ data }) => setStore((data as Store) ?? null));
  }, [p.storeId]);
  // phones: keep "add to cart" at hand once the main button has scrolled away
  useEffect(() => {
    if (!buyRef.current) return;
    const io = new IntersectionObserver(([e]) => setBar(!e.isIntersecting));
    io.observe(buyRef.current);
    return () => io.disconnect();
  }, []);

  // the fee the store has really set: the same numbers the cart charges
  const fee = store?.shipping_fee ?? 0;
  const freeShip = p.freeShipping || fee <= 0;
  const shipLine = freeShip ? x.more.shipFree : x.more.ship(fmtPrice(fee)) + (store?.free_over ? ` · ${x.more.shipOver(fmtPrice(store.free_over))}` : '');
  const details = [
    [t.desc, pick(p.desc)],
    [t.shipping, [store ? `${shipLine}.` : '', x.more.shipTime, store?.shipping_note].filter(Boolean).join('\n')],
    [t.returns, t.returnsText],
  ].filter(([, v]) => v);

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
    supabase.from('products').select('*, stores(name, is_active)').eq('category', p.cat).neq('id', p.id).gt('stock', 0).order('created_at', { ascending: false }).limit(8)
      .then(({ data }) => { if (data) setDbRelated((data as unknown as (DbProduct & { stores?: { name: string; is_active?: boolean | null } | null })[]).filter((r) => r.stores?.is_active !== false).map((r) => dbToProduct({ ...r, store_name: r.stores?.name }))); });
  }, [p.id, p.cat]);

  const live = liveFor(p.id);
  const livePrice = live?.livePrices?.[p.id];
  const price = livePrice ?? p.price;
  const was = livePrice ? p.price : p.orig;
  const catalogRelated = products.filter((x) => x.cat === p.cat && x.id !== p.id);
  const related = [...dbRelated, ...catalogRelated.filter(x => !dbRelated.find(d => d.id === x.id))].slice(0, 4);

  const addToCart = () => {
    if (needsChoice(p, choice)) { setWarn(true); optRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    add({ productId: p.id, name: p.name, brand: p.brand, img: p.img, price, ...choice, liveId: livePrice ? live?.id : undefined }, qty);
  };

  return (
    <div className="pb-32">
      <div className="container-lux pt-8">
        <nav className="text-[11px] tracking-[0.15em] uppercase text-stone flex gap-2">
          <Link href="/shop" className="hover:text-ink">{d.nav.shop}</Link><span>/</span>
          <span className="text-ink truncate">{p.name}</span>
        </nav>
      </div>

      <div className="container-lux mt-4 md:mt-8 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-6 lg:gap-20">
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
                    <img src={thumbOf(g)} alt="" loading="lazy" className="w-full h-full object-cover" />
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
          <div className="mt-3 flex items-start gap-1">
            <h1 className="display text-[30px] leading-tight md:text-[56px] flex-1 min-w-0 break-words">{p.name}</h1>
            <button onClick={() => { setSaved(toggleWishlist(p.id)); window.dispatchEvent(new Event('wishlist-change')); }} aria-pressed={saved} aria-label={saved ? x.common.unsave : x.common.save}
              className="w-11 h-11 flex items-center justify-center shrink-0">
              <Heart size={21} strokeWidth={1.5} className={saved ? 'fill-live text-live' : ''} />
            </button>
            <button onClick={handleShare} className="w-11 h-11 -mr-2 flex items-center justify-center shrink-0" aria-label={x.common.share}>
              {copied ? <Check size={20} className="text-emerald-600" /> : <Share2 size={20} strokeWidth={1.5} />}
            </button>
          </div>

          <div className="mt-3 md:mt-6 flex items-baseline gap-3 tabular-nums">
            <span className={`text-[22px] font-semibold ${livePrice ? 'text-live' : ''}`}>{fmtPrice(price)}</span>
            {was && <><span className="text-mute line-through">{fmtPrice(was)}</span>{was > price && <span className="text-live font-semibold">−{Math.round((1 - price / was) * 100)}%</span>}</>}
          </div>
          {store && <p className="mt-2 flex items-start gap-1.5 text-[13px] text-stone"><Truck size={15} className="mt-0.5 shrink-0" />{shipLine}</p>}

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

          {hasOptions(p) && <div ref={optRef} className="mt-8 scroll-mt-32"><OptionPicker p={p} value={choice} onChange={setChoice} warn={warn} /></div>}

          <div ref={buyRef} className="mt-8 flex gap-2 md:gap-3">
            <div className="flex items-center border border-line h-12">
              <button className="px-3 h-full" aria-label={d.cart.minus} onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={13} /></button>
              <span className="w-8 text-center text-sm tabular-nums">{qty}</span>
              <button className="px-3 h-full" aria-label={d.cart.plus} onClick={() => setQty(Math.max(1, Math.min(p.stock, qty + 1)))}><Plus size={13} /></button>
            </div>
            <button onClick={addToCart} disabled={p.stock <= 0} className="btn btn-ink flex-1 disabled:opacity-40">{p.stock <= 0 ? x.opt.soldOut : t.add}</button>
          </div>
          {p.stock <= 0 && (
            <div className="mt-3">
              <button onClick={notifyMe} className="w-full h-12 border border-ink text-[14px] font-semibold flex items-center justify-center gap-2"><Bell size={16} /> {x.inbox.tellMe}</button>
              {alertMsg && <p role="status" className="text-[13px] text-stone mt-2">{alertMsg}</p>}
            </div>
          )}
          <p className="text-xs text-stone mt-3">{p.stock <= 0 ? '' : p.stock <= 8 ? t.lowStock(p.stock) : t.inStock}</p>

          {store && (
            <Link href={`/stores/${store.id}`} className="mt-6 flex items-center gap-3 rounded-xl bg-sand/60 p-3">
              <img src={store.logo_url || store.avatar_url || letterAvatar(store.name)} alt="" className="w-11 h-11 rounded-full object-cover bg-sand shrink-0" />
              <span className="flex-1 min-w-0"><span className="block text-[14.5px] font-semibold truncate">{store.name}</span><span className="block text-[12.5px] text-stone">{x.more.visit}</span></span>
              <ChevronRight size={18} className="text-stone shrink-0" />
            </Link>
          )}

          <div className="mt-8 border-t border-line">
            {details.map(([t, d], i) => (
              <div key={t} className="border-b border-line">
                <button onClick={() => setOpenRow(openRow === i ? -1 : i)} className="w-full flex justify-between items-center py-5 text-[11px] tracking-[0.2em] uppercase">
                  {t}<span className="text-stone text-base leading-none">{openRow === i ? '−' : '+'}</span>
                </button>
                {openRow === i && <p className="pb-6 text-sm text-stone leading-relaxed whitespace-pre-line fade-up">{d}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <ProductReviews productId={p.id} />

      {related.length > 0 && (
        <section className="container-lux mt-16 md:mt-32">
          <h2 className="display text-[26px] md:text-[40px] mb-5 md:mb-10">{t.related}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12">
            {related.map((r) => <ProductCard key={r.id} p={r} />)}
          </div>
        </section>
      )}

      <RecentlyViewed exclude={p.id} className="container-lux mt-14" />

      {bar && p.stock > 0 && (
        <div className="md:hidden fixed inset-x-0 z-30 bottom-[calc(58px+env(safe-area-inset-bottom))] bg-ivory border-t border-line px-4 py-2.5 flex items-center gap-3">
          <span className="flex-1 min-w-0"><span className="block text-[12px] text-stone truncate">{p.name}</span><span className="block text-[16px] font-bold tabular-nums">{fmtPrice(price)}</span></span>
          <button onClick={addToCart} className="h-11 px-6 rounded-full bg-ink text-ivory text-[14px] font-semibold shrink-0">{t.add}</button>
        </div>
      )}
    </div>
  );
}
