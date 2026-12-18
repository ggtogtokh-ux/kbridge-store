'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, Play, Flame, Percent, Truck, Sparkles } from 'lucide-react';
import { categories, fmtPrice, fmtViewers, type Category, type LiveSession, type Product } from '@/lib/catalog';
import { loadLiveItems } from '@/lib/liveItems';
import { isWhepUrl } from '@/lib/whep';
import { useI18n } from '@/lib/i18n';
import { WhepPreview } from '@/components/ui/LiveCard';
import { useT } from '@/lib/tx';

/* ── video thumbnail: real live video for browser broadcasts, image otherwise ── */
function LiveThumb({ live, className = '' }: { live: LiveSession; className?: string }) {
  const whep = live.status === 'live' && isWhepUrl(live.streamUrl) ? live.streamUrl : null;
  return (
    <div className={`relative overflow-hidden bg-ink ${className}`}>
      <img src={live.img} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy"
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }} />
      {whep && <WhepPreview src={whep} />}
    </div>
  );
}

function ProductRow({ p, live, compact }: { p?: Product; live: LiveSession; compact?: boolean }) {
  const x = useT();
  if (!p) return <p className="text-[12px] text-stone py-2">{x.live.soon}</p>;
  const lp = live.livePrices?.[p.id];
  const price = lp ?? p.price;
  const base = lp ? p.price : p.orig;
  const off = base && base > price ? Math.round((1 - price / base) * 100) : 0;
  return (
    <div className="flex gap-2.5 min-w-0">
      <img src={p.img} alt="" className={`${compact ? 'w-12 h-12' : 'w-14 h-14'} rounded-md object-cover bg-sand shrink-0`} />
      <div className="min-w-0 flex-1">
        <p className={`${compact ? 'text-[12.5px]' : 'text-[14px]'} leading-snug line-clamp-2`}>{p.name}</p>
        <p className={`${compact ? 'text-[15px]' : 'text-[18px]'} font-semibold tabular-nums mt-0.5`}>
          {off > 0 && <span className="text-live mr-1">{off}%</span>}
          {fmtPrice(price)}
        </p>
      </div>
    </div>
  );
}

function WatchButton({ id }: { id: string }) {
  const x = useT();
  return (
    <Link href={`/live/${id}`} className="flex items-center justify-center gap-1.5 h-10 rounded-lg bg-live text-ivory text-[13px] font-semibold active:scale-[0.98] transition-transform">
      <Play size={13} className="fill-ivory" /> {x.live.watchNow}
    </Link>
  );
}

function HostChip({ live }: { live: LiveSession }) {
  return (
    <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1.5 text-ivory">
      <img src={live.hostAvatar} alt="" className="w-7 h-7 rounded-full object-cover ring-2 ring-live shrink-0" />
      <span className="text-[12.5px] font-semibold truncate drop-shadow">{live.host}</span>
    </div>
  );
}

function Overlay({ live, rank }: { live: LiveSession; rank: number }) {
  return (
    <>
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/55 pointer-events-none" />
      <span className="absolute top-1 left-2.5 text-ivory text-[34px] font-bold italic leading-none drop-shadow">{rank}</span>
      <span className="absolute top-2 right-2 flex items-center gap-1 text-ivory text-[11.5px] tabular-nums drop-shadow">
        <Eye size={12} /> {fmtViewers(live.viewers)}
      </span>
      {live.status === 'live' && rank > 1 && (
        <span className="absolute top-9 left-2.5 bg-live text-ivory text-[9px] font-bold tracking-[0.15em] px-1.5 py-0.5 rounded-sm">LIVE</span>
      )}
      <HostChip live={live} />
    </>
  );
}

/**
 * Grip-style "popular live" ranking: #1 as a wide card, the rest as a horizontal rail
 * (grid on desktop). Lives are ranked by viewers.
 */
export default function LiveRanking({ lives, showChips = true, title }: { lives: LiveSession[]; showChips?: boolean; title?: string }) {
  const { pick } = useI18n();
  const x = useT();
  const [items, setItems] = useState<Record<string, Product[]>>({});
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [mode, setMode] = useState<'popular' | 'sale' | 'free' | 'new'>('popular');

  const key = lives.map((l) => l.id).join(',');
  useEffect(() => {
    let alive = true;
    Promise.all(lives.map(async (l) => [l.id, await loadLiveItems(l.productIds)] as const)).then((pairs) => {
      if (alive) setItems(Object.fromEntries(pairs));
    });
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const ranked = useMemo(() => {
    const its = (l: LiveSession) => items[l.id] ?? [];
    // `lives` arrives newest-first
    let list = mode === 'new' ? [...lives] : [...lives].sort((a, b) => b.viewers - a.viewers);
    if (mode === 'sale') list = list.filter((l) => its(l).some((p) => (p.orig && p.orig > p.price) || l.livePrices?.[p.id] !== undefined));
    if (mode === 'free') list = list.filter((l) => its(l).some((p) => p.freeShipping));
    if (cat !== 'all') list = list.filter((l) => its(l).some((p) => p.cat === cat));
    return list;
  }, [lives, cat, mode, items]);

  const [first, ...rest] = ranked;

  const quick = [
    { key: 'popular' as const, icon: <Flame size={15} />, label: x.live.popular, tone: 'bg-live text-ivory' },
    { key: 'sale' as const, icon: <Percent size={15} />, label: x.live.sale, tone: 'bg-gold text-ink' },
    { key: 'free' as const, icon: <Truck size={15} />, label: x.live.freeShip, tone: 'bg-emerald-600 text-ivory' },
    { key: 'new' as const, icon: <Sparkles size={15} />, label: x.live.newest, tone: 'bg-ink text-ivory' },
  ];

  return (
    <div>
      {showChips && (
        <>
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
            {quick.map((q) => (
              <button
                key={q.key}
                onClick={() => setMode(q.key)}
                className={`shrink-0 flex items-center gap-2 h-10 pl-1.5 pr-4 rounded-full text-[13px] border transition-colors ${mode === q.key ? 'bg-paper border-ink font-semibold' : 'bg-sand border-transparent'}`}
              >
                <span className={`w-7 h-7 rounded-full flex items-center justify-center ${q.tone}`}>{q.icon}</span>
                {q.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-5 px-5 mt-3">
            {categories.map((c) => (
              <button
                key={c.key}
                onClick={() => setCat(c.key)}
                className={`shrink-0 h-8 px-3.5 rounded-full text-[12.5px] border transition-colors ${cat === c.key ? 'bg-ink text-ivory border-ink' : 'border-line text-stone'}`}
              >
                {pick(c.label)}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="flex items-center gap-2 mt-6 mb-3">
        <span className="bg-live text-ivory text-[11px] font-bold tracking-[0.12em] px-2 py-0.5 rounded-full">LIVE</span>
        <h2 className="text-[19px] font-semibold">{title ?? x.live.popularTitle}</h2>
      </div>

      {!first && (
        <p className="text-sm text-stone py-12 text-center border border-dashed border-line rounded-xl">
          {x.live.noLive}
        </p>
      )}

      {first && (
        <div className="grid grid-cols-[44%_1fr] md:grid-cols-[260px_1fr] border border-line rounded-xl overflow-hidden bg-paper">
          <Link href={`/live/${first.id}`} className="relative aspect-[3/4]">
            <LiveThumb live={first} className="absolute inset-0" />
            <Overlay live={first} rank={1} />
          </Link>
          <div className="p-3 md:p-5 flex flex-col gap-3 min-w-0">
            <p className="text-[13px] text-stone truncate">{pick(first.title)}</p>
            <ProductRow p={(items[first.id] ?? [])[0]} live={first} />
            <div className="flex-1" />
            <WatchButton id={first.id} />
          </div>
        </div>
      )}

      {rest.length > 0 && (
        <div className="mt-4 flex lg:grid lg:grid-cols-4 gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-5 px-5 lg:mx-0 lg:px-0">
          {rest.map((l, i) => (
            <div key={l.id} className="snap-start shrink-0 w-[42%] sm:w-[30%] lg:w-auto flex flex-col">
              <Link href={`/live/${l.id}`} className="relative block aspect-[3/4] rounded-xl overflow-hidden">
                <LiveThumb live={l} className="absolute inset-0" />
                <Overlay live={l} rank={i + 2} />
              </Link>
              <p className="text-[13px] text-stone truncate mt-2">{pick(l.title)}</p>
              <div className="mt-1.5 flex-1">
                <ProductRow p={(items[l.id] ?? [])[0]} live={l} compact />
              </div>
              <div className="mt-2.5"><WatchButton id={l.id} /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
