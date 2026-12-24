'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Heart, Plus } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { fmtPrice, liveFor, type Product } from '@/lib/catalog';
import LiveBadge from './LiveBadge';
import { useI18n } from '@/lib/i18n';
import { isWishlisted, toggleWishlist } from '@/lib/wishlist';
import { useT } from '@/lib/tx';
import { thumbOf } from '@/lib/img';

export default function ProductCard({ p, showNew }: { p: Product; showNew?: boolean }) {
  const { addProduct } = useCart();
  const { d, lang } = useI18n();
  const x = useT();
  const isKo = lang === 'ko';
  const live = liveFor(p.id);
  const livePrice = live?.livePrices?.[p.id];
  const price = livePrice ?? p.price;
  const was = livePrice ? p.price : p.orig;
  const soldOut = p.stock <= 0;
  const off = was && was > price ? Math.round((1 - price / was) * 100) : 0;
  const addNow = () => addProduct(p, { price, liveId: livePrice ? live?.id : undefined });
  const [wishlisted, setWishlisted] = useState(false);

  useEffect(() => { setWishlisted(isWishlisted(p.id)); }, [p.id]);

  function handleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    const added = toggleWishlist(p.id);
    setWishlisted(added);
    window.dispatchEvent(new Event('wishlist-change'));
  }

  return (
    <article className="group">
      <div className="relative aspect-[3/4] bg-sand overflow-hidden img-zoom">
        <Link href={`/shop/${p.id}`} aria-label={p.name}>
          <img src={thumbOf(p.img)} alt={p.name} className={`w-full h-full object-cover ${soldOut ? 'opacity-50' : ''}`} loading="lazy"
            onError={e => { const el = e.currentTarget; if (el.dataset.f === '2') return; const first = !el.dataset.f && thumbOf(p.img) !== p.img; el.dataset.f = first ? '1' : '2'; el.src = first ? p.img : 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600&q=80'; }} />
          {p.gallery[1] && (
            <img
              src={thumbOf(p.gallery[1])}
              alt=""
              aria-hidden
              loading="lazy"
              className="hidden [@media(hover:hover)]:block absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-700"
            />
          )}
        </Link>

        <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 pointer-events-none">
          {off >= 1 && <span className="bg-live text-ivory px-1.5 py-[3px] text-[11px] font-bold tabular-nums">−{off}%</span>}
          {soldOut && <span className="bg-ink text-ivory px-2 py-[3px] text-[11px]">{x.common.soldOut}</span>}
          {live && <LiveBadge size="sm" label={d.card.inLive} />}
          {showNew && p.isNew && (
            <span className="bg-ivory text-ink px-2 py-[3px]" style={{ fontSize: isKo ? 11 : 9, letterSpacing: '0.15em', textTransform: isKo ? 'none' : 'uppercase' }}>{d.card.isNew}</span>
          )}
        </div>

        <button
          onClick={handleWishlist}
          aria-label={wishlisted ? x.common.unsave : x.common.save}
          className="absolute top-2 right-2 w-9 h-9 rounded-full bg-ivory/90 backdrop-blur flex items-center justify-center [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100! transition-all duration-300 hover:bg-ivory"
        >
          <Heart size={16} strokeWidth={1.5} className={wishlisted ? 'fill-live text-live' : 'text-stone'} />
        </button>

        {!soldOut && (
          <button onClick={addNow} aria-label={d.card.add}
            className="[@media(hover:hover)]:hidden absolute bottom-2 right-2 w-10 h-10 rounded-full bg-ink text-ivory ring-1 ring-ivory/30 flex items-center justify-center shadow-lg active:scale-95 transition-transform">
            <Plus size={19} />
          </button>
        )}
        {!soldOut && <button
          onClick={addNow}
          className="hidden [@media(hover:hover)]:block absolute inset-x-3 bottom-3 h-11 bg-ivory/95 backdrop-blur translate-y-[calc(100%+12px)] group-hover:translate-y-0 transition-transform duration-500 ease-out hover:bg-ink hover:text-ivory"
          style={{ fontSize: isKo ? 13 : 10.5, letterSpacing: isKo ? '0.06em' : '0.2em', textTransform: isKo ? 'none' : 'uppercase' }}
        >
          {d.card.add}
        </button>}
      </div>

      <Link href={`/shop/${p.id}`} className="block pt-4">
        <span className="eyebrow">{p.brand}</span>
        <h3 className="text-[14px] mt-1.5 leading-snug">{p.name}</h3>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 whitespace-nowrap text-[14.5px] font-semibold tabular-nums">
          <span className={livePrice ? 'text-live' : ''}>{fmtPrice(price)}</span>
          {was && <span className="text-mute line-through font-normal text-[12px]">{fmtPrice(was)}</span>}
          {p.stock > 0 && p.stock <= 5 && (
            <span className="text-[11px] font-normal text-live">{x.common.stockLeft(p.stock)}</span>
          )}
        </div>
      </Link>
    </article>
  );
}
