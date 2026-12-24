'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Check, Play, Share2, ShoppingCart } from 'lucide-react';
import { fmtPrice, type LiveSession, type Product } from '@/lib/catalog';
import { useCart } from '@/lib/cart';
import { followedFirst, useFollow, useFollowedIds } from '@/lib/follows';
import { fetchReplays } from '@/lib/liveSessions';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import ReplayPlayer from './ReplayPlayer';
import VideoPlayer from './VideoPlayer';

/**
 * Watch page for an ended live. Phones: full-screen dark page like an app, the video stays on top while
 * products scroll under it, and turning the phone sideways fills the screen. Desktop: normal page with products beside the video.
 */
export default function ReplayRoom({ live, items }: { live: LiveSession; items: Product[] }) {
  const { pick } = useI18n();
  const x = useT();
  const router = useRouter();
  const { add, count, total, setOpen } = useCart();
  const follow = useFollow(live.storeId);
  const followed = useFollowedIds();
  const [copied, setCopied] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const [portrait, setPortrait] = useState(false);
  const [others, setOthers] = useState<LiveSession[]>([]);
  const title = pick(live.title);
  const src = live.hasReplay ? live.streamUrl : undefined;

  useEffect(() => {
    let alive = true;
    fetchReplays().then((r) => { if (alive) setOthers(r.filter((l) => l.id !== live.id)); });
    return () => { alive = false; };
  }, [live.id]);

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* closed */ } return; }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* blocked */ }
  };

  const addToCart = (it: Product) => {
    add({ productId: it.id, name: it.name, brand: it.brand, img: it.img, price: it.price, size: it.sizes?.[0] });
    // on phones keep watching: the bar at the bottom shows the cart instead of the drawer covering the video
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setOpen(false);
      setAdded(it.id);
      setTimeout(() => setAdded((a) => (a === it.id ? null : a)), 1600);
    }
  };

  const round = 'w-10 h-10 rounded-full bg-black/45 flex items-center justify-center text-white';
  const topBar = (
    <div className="lg:hidden flex items-center gap-2 p-2">
      <button onClick={() => router.push('/live')} aria-label={x.common.close} className={round}><ChevronLeft size={24} /></button>
      <span className="flex-1" />
      <button onClick={share} aria-label={x.common.share} className={round}>{copied ? <Check size={18} /> : <Share2 size={18} />}</button>
    </div>
  );

  const host = (
    <>
      <img src={live.hostAvatar} alt="" className="w-11 h-11 rounded-full object-cover shrink-0" />
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold truncate">{live.host}</span>
        <span className="block text-[12px] opacity-60">♥ {follow.count}</span>
      </span>
    </>
  );

  return (
    <div
      key={live.id}
      className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-[#0f0f0f] text-ivory pt-[env(safe-area-inset-top)] lg:static lg:z-auto lg:overflow-visible lg:bg-transparent lg:text-ink lg:max-w-[1360px] lg:mx-auto lg:px-10 lg:pt-6 lg:pb-16"
    >
      <Link href="/live" className="hidden lg:inline-flex items-center gap-1 h-11 text-[13px] text-stone hover:text-ink">
        <ChevronLeft size={16} /> {x.live.replay}
      </Link>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        {/* `contents` on phones so the sticky video stays for the whole page, not just this column */}
        <div className="contents lg:block min-w-0">
          <div
            className={`sticky z-10 lg:static w-full bg-black overflow-hidden lg:rounded-2xl lg:h-auto lg:aspect-video lg:max-h-[78svh] ${
              portrait ? 'h-[70svh] top-[-28svh]' : 'aspect-video top-0'
            } [@media(orientation:landscape)_and_(max-height:500px)]:h-[100dvh] [@media(orientation:landscape)_and_(max-height:500px)]:aspect-auto [@media(orientation:landscape)_and_(max-height:500px)]:top-0`}
          >
            {!src ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-ivory/80">
                <Play size={36} strokeWidth={1.25} />
                <p className="text-sm">{x.live.ended}</p>
                <div className="absolute inset-x-0 top-0">{topBar}</div>
              </div>
            ) : /\.m3u8(\?|$)/.test(src) ? (
              <ReplayPlayer id={live.id} src={src} poster={live.img} top={topBar} onSize={(w, h) => setPortrait(h > w)} />
            ) : (
              <>
                <VideoPlayer src={src} poster={live.img} />
                <div className="absolute inset-x-0 top-0 pointer-events-none [&_button]:pointer-events-auto">{topBar}</div>
              </>
            )}
          </div>

          <div className="px-4 lg:px-0 pt-4">
            <h1 className="text-[18px] lg:text-[22px] font-bold leading-snug break-words">{title}</h1>
            <div className="mt-3 flex items-center gap-3">
              {live.storeId
                ? <Link href={`/stores/${live.storeId}`} className="flex items-center gap-2.5 min-w-0">{host}</Link>
                : <span className="flex items-center gap-2.5 min-w-0">{host}</span>}
              {follow.canFollow && (
                <button onClick={follow.toggle} className={`ml-auto lg:ml-0 h-9 px-4 rounded-full text-[13px] font-semibold shrink-0 ${follow.following ? 'bg-white/15 lg:bg-sand' : 'bg-live text-ivory'}`}>
                  {follow.following ? x.live.following : x.live.follow}
                </button>
              )}
              <button onClick={share} className="hidden lg:flex ml-auto h-9 px-3.5 rounded-full bg-sand text-[13px] items-center gap-1.5 shrink-0">
                {copied ? <Check size={15} /> : <Share2 size={15} />} {x.common.share}
              </button>
            </div>
          </div>
        </div>

        <aside className="px-4 lg:px-0 pt-6 lg:pt-0 min-w-0">
          <h2 className="text-[15px] font-bold mb-1">{x.live.productsTab(items.length)}</h2>
          {items.length === 0 && <p className="text-[13px] opacity-60 py-4">{x.live.noItems}</p>}
          <ul className="divide-y divide-white/10 lg:divide-line">
            {items.map((it) => (
              <li key={it.id} className="flex items-center gap-3 py-3">
                <Link href={`/shop/${it.id}`} className="w-[72px] h-[72px] rounded-xl overflow-hidden bg-white/10 lg:bg-sand shrink-0">
                  <img src={it.img} alt="" className="w-full h-full object-cover" />
                </Link>
                <div className="flex-1 min-w-0">
                  <Link href={`/shop/${it.id}`} className="block text-[14px] leading-snug line-clamp-2">{it.name}</Link>
                  <p className="mt-0.5 text-[15px] font-bold tabular-nums">
                    {fmtPrice(it.price)}
                    {it.orig && it.orig > it.price && <span className="ml-1.5 text-[12px] font-normal opacity-50 line-through">{fmtPrice(it.orig)}</span>}
                  </p>
                </div>
                <button
                  onClick={() => addToCart(it)} aria-label={x.live.addCart}
                  className="h-10 min-w-[84px] px-3.5 rounded-full bg-ivory text-ink lg:bg-ink lg:text-ivory text-[13px] font-semibold shrink-0 flex items-center justify-center"
                >
                  {added === it.id ? <Check size={17} /> : x.live.addCart}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {others.length > 0 && (
        <section className="px-4 lg:px-0 pt-7 lg:pt-10">
          <h2 className="text-[15px] font-bold mb-3">{x.follow.moreReplays}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-5">
            {followedFirst(others, followed, (l) => l.storeId).slice(0, 12).map((l) => (
              <Link key={l.id} href={`/live/${l.id}`} className="min-w-0">
                <span className="relative block aspect-video rounded-xl overflow-hidden bg-white/10 lg:bg-sand">
                  <img src={l.img} alt="" loading="lazy" className="w-full h-full object-cover" />
                  <Play size={22} className="absolute inset-0 m-auto text-white fill-white drop-shadow" />
                </span>
                <span className="block mt-1.5 text-[13.5px] font-medium leading-snug line-clamp-2">{pick(l.title)}</span>
                <span className="block text-[12px] opacity-60 truncate">{l.host}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* phone: cart bar */}
      <div className="lg:hidden h-[calc(84px+env(safe-area-inset-bottom))]" />
      {count > 0 && (
        <button
          onClick={() => setOpen(true)}
          className="lg:hidden [@media(orientation:landscape)_and_(max-height:500px)]:hidden fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-20 h-[52px] px-5 rounded-full bg-live text-ivory flex items-center gap-2.5 text-[15px] font-semibold shadow-lg shadow-black/40"
        >
          <ShoppingCart size={19} /> {x.live.cartTab(count)} <span className="ml-auto tabular-nums">{fmtPrice(total)}</span>
        </button>
      )}
    </div>
  );
}
