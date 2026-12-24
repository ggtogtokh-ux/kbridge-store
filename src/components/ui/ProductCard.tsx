'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { fmtPrice, liveFor, type Product } from '@/lib/catalog';
import LiveBadge from './LiveBadge';
import { useI18n } from '@/lib/i18n';
import { isWishlisted, toggleWishlist } from '@/lib/wishlist';
import { useT } from '@/lib/tx';

export default function ProductCard({ p, showNew }: { p: Product; showNew?: boolean }) {
  const { add } = useCart();
  const { d, lang } = useI18n();
  const x = useT();
  const isKo = lang === 'ko';
  const live = liveFor(p.id);
  const livePrice = live?.livePrices?.[p.id];
  const price = livePrice ?? p.price;
  const was = livePrice ? p.price : p.orig;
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
          <img src={p.img} alt={p.name} className="w-full h-full object-cover" loading="lazy"
            onError={e => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600&q=80'; }} />
          {p.gallery[1] && (
            <img
              src={p.gallery[1]}
              alt=""
              aria-hidden
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-700"
            />
          )}
        </Link>

        <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 pointer-events-none">
          {live && <LiveBadge size="sm" label={d.card.inLive} />}
          {showNew && p.isNew && (
            <span className="bg-ivory text-ink px-2 py-[3px]" style={{ fontSize: isKo ? 11 : 9, letterSpacing: '0.15em', textTransform: isKo ? 'none' : 'uppercase' }}>{d.card.isNew}</span>
          )}
        </div>

        <button
          onClick={handleWishlist}
          aria-label={wishlisted ? x.common.unsave : x.common.save}
          className="absolute top-3 right-3 w-8 h-8 bg-ivory/90 backdrop-blur flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 hover:bg-ivory"
        >
          <Heart size={14} strokeWidth={1.5} className={wishlisted ? 'fill-live text-live' : 'text-stone'} />
        </button>

        <button
          onClick={() => add({ productId: p.id, name: p.name, brand: p.brand, img: p.img, price, size: p.sizes?.[Math.floor(p.sizes.length / 2)], liveId: livePrice ? live?.id : undefined })}
          className="absolute inset-x-3 bottom-3 h-11 bg-ivory/95 backdrop-blur translate-y-[calc(100%+12px)] group-hover:translate-y-0 transition-transform duration-500 ease-out hover:bg-ink hover:text-ivory"
          style={{ fontSize: isKo ? 13 : 10.5, letterSpacing: isKo ? '0.06em' : '0.2em', textTransform: isKo ? 'none' : 'uppercase' }}
        >
          {d.card.add}
        </button>
      </div>

      <Link href={`/shop/${p.id}`} className="block pt-4">
        <span className="eyebrow">{p.brand}</span>
        <h3 className="text-[14px] mt-1.5 leading-snug">{p.name}</h3>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 whitespace-nowrap text-[13px] tabular-nums">
          <span className={livePrice ? 'text-live' : ''}>{fmtPrice(price)}</span>
          {was && <span className="text-mute line-through text-[12px]">{fmtPrice(was)}</span>}
          {p.stock > 0 && p.stock <= 5 && (
            <span className="text-[10px] text-live ml-1">{x.common.stockLeft(p.stock)}</span>
          )}
          {p.stock === 0 && (
            <span className="text-[10px] text-mute ml-1">{x.common.soldOut}</span>
          )}
        </div>
      </Link>
    </article>
  );
}
