'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Heart, ShoppingCart } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { fmtPrice, type Product } from '@/lib/catalog';
import { thumbOf } from '@/lib/img';
import { useT } from '@/lib/tx';
import { useSavedProducts } from '@/lib/useSavedProducts';
import { toggleWishlist } from '@/lib/wishlist';

/** The "Saved" side of the cart window: put a saved product into the cart with one tap. */
export default function SavedRows({ onLeave }: { onLeave: () => void }) {
  const x = useT(), W = x.wish;
  const { user, loading } = useAuth();
  const { lines, addProduct } = useCart();
  const { ids, list, failed, retry } = useSavedProducts();
  const [just, setJust] = useState('');
  const inCart = (p: Product) => lines.filter((l) => l.productId === p.id).reduce((s, l) => s + l.qty, 0);
  const add = (p: Product) => addProduct(p, { quiet: true, onAdded: () => { setJust(p.id); setTimeout(() => setJust((j) => (j === p.id ? '' : j)), 1800); } });

  if (ids && !ids.length) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-10">
        <Heart size={40} strokeWidth={1} className="text-mute" />
        <p className="mt-4 text-[15px]">{W.empty}</p>
        <p className="mt-1 text-[13.5px] text-stone">{W.emptySub}</p>
        <Link href="/" onClick={onLeave} className="btn btn-ink mt-8">{x.common.browse}</Link>
      </div>
    );
  }
  if (!list.length) {
    return failed ? (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-10">
        <p className="text-[14px] text-stone">{x.ease.loadFail}</p>
        <button onClick={retry} className="mt-4 h-11 px-6 rounded-full bg-ink text-ivory text-[14px] font-semibold">{x.ease.retry}</button>
      </div>
    ) : <div className="flex-1 px-5 sm:px-8 py-5 space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-28 bg-sand animate-pulse" />)}</div>;
  }
  return (
    <div className="flex-1 overflow-y-auto px-5 sm:px-8 pb-[calc(20px+env(safe-area-inset-bottom))]">
      {!loading && !user && (
        <p className="pt-4 text-[13px] text-stone">{W.loginHint} <Link href="/login?from=/wishlist" onClick={onLeave} className="text-ink font-semibold underline underline-offset-4">{W.login}</Link></p>
      )}
      <ul className="divide-y divide-line">
        {list.map((p) => {
          const n = inCart(p), out = p.stock <= 0;
          return (
            <li key={p.id} className="py-5 flex gap-4">
              <Link href={`/shop/${p.id}`} onClick={onLeave} className="w-24 aspect-[3/4] bg-sand shrink-0 overflow-hidden">
                <img src={thumbOf(p.img)} alt={p.name} className={`w-full h-full object-cover ${out ? 'opacity-50' : ''}`} />
              </Link>
              <div className="flex-1 min-w-0 flex flex-col">
                <div className="flex items-start gap-2">
                  <Link href={`/shop/${p.id}`} onClick={onLeave} className="flex-1 min-w-0">
                    <span className="eyebrow block truncate">{p.brand}</span>
                    <span className="text-[14px] mt-1 line-clamp-2">{p.name}</span>
                  </Link>
                  <button type="button" onClick={() => toggleWishlist(p.id)} aria-label={x.common.unsave} className="w-10 h-10 -mr-2 -mt-2 flex items-center justify-center shrink-0"><Heart size={18} className="fill-live text-live" /></button>
                </div>
                <p className="mt-1 text-[14.5px] font-semibold tabular-nums">{fmtPrice(p.price)}
                  {p.stock > 0 && p.stock <= 5 && <span className="ml-2 text-[11.5px] font-normal text-live">{x.common.stockLeft(p.stock)}</span>}
                </p>
                <div className="mt-auto pt-2 flex items-center gap-3">
                  <button type="button" onClick={() => add(p)} disabled={out}
                    className={`h-10 px-4 rounded-full text-[13px] font-semibold flex items-center gap-1.5 disabled:opacity-40 ${just === p.id ? 'bg-emerald-600 text-ivory' : 'bg-ink text-ivory'}`}>
                    {just === p.id ? <Check size={15} /> : <ShoppingCart size={15} />} {out ? x.common.soldOut : just === p.id ? W.added : W.toCart}
                  </button>
                  {n > 0 && <span className="text-[12px] text-stone">{W.inCart(n)}</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
