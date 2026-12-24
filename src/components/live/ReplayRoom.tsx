'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Check, Play, Share2 } from 'lucide-react';
import { fmtPrice, type LiveSession, type Product } from '@/lib/catalog';
import { useCart } from '@/lib/cart';
import { useFollow } from '@/lib/follows';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import ReplayPlayer from './ReplayPlayer';
import VideoPlayer from './VideoPlayer';

/** Watch page for an ended live: the video on top with nothing covering it, products beside / below it. */
export default function ReplayRoom({ live, items }: { live: LiveSession; items: Product[] }) {
  const { pick } = useI18n();
  const x = useT();
  const { add } = useCart();
  const follow = useFollow(live.storeId);
  const [copied, setCopied] = useState(false);
  const title = pick(live.title);
  const src = live.hasReplay ? live.streamUrl : undefined;

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* closed */ } return; }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* blocked */ }
  };

  const host = (
    <>
      <img src={live.hostAvatar} alt="" className="w-11 h-11 rounded-full object-cover shrink-0" />
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold truncate">{live.host}</span>
        <span className="block text-[12px] text-stone">♥ {follow.count}</span>
      </span>
    </>
  );

  return (
    <div className="max-w-[1360px] mx-auto pb-16 lg:px-10 lg:pt-6">
      <Link href="/live" className="inline-flex items-center gap-1 h-11 px-4 lg:px-0 text-[13px] text-stone hover:text-ink">
        <ChevronLeft size={16} /> {x.live.replay}
      </Link>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="min-w-0">
          <div className="aspect-video max-h-[78svh] w-full bg-black lg:rounded-2xl overflow-hidden">
            {!src ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-ivory/80">
                <Play size={36} strokeWidth={1.25} />
                <p className="text-sm">{x.live.ended}</p>
              </div>
            ) : /\.m3u8(\?|$)/.test(src) ? (
              <ReplayPlayer key={live.id} id={live.id} src={src} poster={live.img} />
            ) : (
              <VideoPlayer src={src} poster={live.img} />
            )}
          </div>

          <div className="px-4 lg:px-0 pt-4">
            <h1 className="text-[19px] lg:text-[22px] font-bold leading-snug break-words">{title}</h1>
            <div className="mt-3 flex items-center gap-3">
              {live.storeId
                ? <Link href={`/stores/${live.storeId}`} className="flex items-center gap-2.5 min-w-0">{host}</Link>
                : <span className="flex items-center gap-2.5 min-w-0">{host}</span>}
              {follow.canFollow && (
                <button onClick={follow.toggle} className={`h-9 px-4 rounded-full text-[13px] font-semibold shrink-0 ${follow.following ? 'bg-sand text-ink' : 'bg-live text-ivory'}`}>
                  {follow.following ? x.live.following : x.live.follow}
                </button>
              )}
              <button onClick={share} aria-label={x.common.share} className="ml-auto h-9 px-3.5 rounded-full bg-sand text-[13px] flex items-center gap-1.5 shrink-0">
                {copied ? <Check size={15} /> : <Share2 size={15} />} <span className="hidden sm:inline">{x.common.share}</span>
              </button>
            </div>
          </div>
        </div>

        <aside className="px-4 lg:px-0 pt-7 lg:pt-0 min-w-0">
          <h2 className="text-[15px] font-bold mb-2">{x.live.productsTab(items.length)}</h2>
          {items.length === 0 && <p className="text-[13px] text-stone py-6">{x.live.noItems}</p>}
          <ul className="divide-y divide-line">
            {items.map((it) => (
              <li key={it.id} className="flex items-center gap-3 py-3">
                <Link href={`/shop/${it.id}`} className="w-[72px] h-[72px] rounded-xl overflow-hidden bg-sand shrink-0">
                  <img src={it.img} alt="" className="w-full h-full object-cover" />
                </Link>
                <div className="flex-1 min-w-0">
                  <Link href={`/shop/${it.id}`} className="block text-[14px] leading-snug line-clamp-2">{it.name}</Link>
                  <p className="mt-0.5 text-[15px] font-bold tabular-nums">
                    {fmtPrice(it.price)}
                    {it.orig && it.orig > it.price && <span className="ml-1.5 text-[12px] font-normal text-mute line-through">{fmtPrice(it.orig)}</span>}
                  </p>
                </div>
                <button
                  onClick={() => add({ productId: it.id, name: it.name, brand: it.brand, img: it.img, price: it.price, size: it.sizes?.[0] })}
                  className="h-9 px-3.5 rounded-full bg-ink text-ivory text-[12.5px] font-semibold shrink-0"
                >
                  {x.live.addCart}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
