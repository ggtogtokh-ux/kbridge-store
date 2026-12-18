'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, TrendingUp } from 'lucide-react';
import { categories, fmtPrice, fmtViewers, type Category, type LiveSession, type Product } from '@/lib/catalog';
import { loadLiveItems } from '@/lib/liveItems';
import { isWhepUrl } from '@/lib/whep';
import { useI18n } from '@/lib/i18n';
import { WhepPreview } from '@/components/ui/LiveCard';

const FOLLOW_KEY = 'kbridge-follow';
function readFollows(): string[] {
  try { return JSON.parse(localStorage.getItem(FOLLOW_KEY) ?? '[]'); } catch { return []; }
}

function GridCard({ live, items, hot, followed, onFollow }: {
  live: LiveSession; items: Product[]; hot: boolean; followed: boolean; onFollow: () => void;
}) {
  const { pick } = useI18n();
  const whep = live.status === 'live' && isWhepUrl(live.streamUrl) ? live.streamUrl : null;
  const p = items[0];
  const lp = p ? live.livePrices?.[p.id] : undefined;
  const price = p ? lp ?? p.price : 0;
  const sale = !!p && (lp !== undefined || (!!p.orig && p.orig > p.price));

  return (
    <div className="min-w-0">
      <Link
        href={`/live/${live.id}`}
        className={`relative block aspect-[3/4] rounded-xl overflow-hidden bg-[#1c1c1c] ${hot ? 'ring-2 ring-live' : ''}`}
      >
        <img
          src={live.img}
          alt=""
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }}
        />
        {whep && <WhepPreview src={whep} />}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 pointer-events-none" />

        {hot ? (
          <span className="absolute top-2 left-2 flex items-center gap-1 text-[11.5px] font-semibold text-ivory drop-shadow">
            <TrendingUp size={13} className="text-live" /> Одоо эрэлттэй
          </span>
        ) : (
          <span className="absolute top-2 right-2 flex items-center gap-1 text-[11px] text-ivory tabular-nums drop-shadow">
            <Eye size={12} /> {fmtViewers(live.viewers)}
          </span>
        )}

        <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2">
          <span className="relative shrink-0">
            <img src={live.hostAvatar} alt="" className="w-9 h-9 rounded-full object-cover ring-2 ring-live" />
            {live.status === 'live' && (
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-live text-ivory text-[8px] font-bold tracking-wider px-1 rounded-sm leading-[13px]">LIVE</span>
            )}
          </span>
          <span className="flex-1 min-w-0 text-[12.5px] font-semibold text-ivory truncate drop-shadow">{live.host}</span>
          <button
            onClick={(e) => { e.preventDefault(); onFollow(); }}
            className={`shrink-0 h-7 px-2.5 rounded-full text-[11px] font-semibold border backdrop-blur-sm transition-colors ${followed ? 'bg-ivory text-ink border-ivory' : 'bg-black/25 text-ivory border-ivory/60'}`}
          >
            {followed ? 'Дагасан' : 'Дагах'}
          </button>
        </div>
      </Link>

      <Link href={`/live/${live.id}`} className="block mt-2 px-0.5">
        <p className="text-[14.5px] font-semibold text-ivory truncate">{pick(live.title)}</p>
        {p && <p className="text-[12.5px] text-ivory/55 truncate">{items.slice(0, 2).map((x) => x.name).join(' · ')}</p>}
        {p && (
          <p className="mt-0.5 flex items-center gap-1.5">
            <span className="text-[14px] font-bold text-ivory tabular-nums">{fmtPrice(price)}</span>
            {sale && <span className="text-[10px] font-semibold text-live border border-live rounded px-1 leading-4">Хямдрал</span>}
          </p>
        )}
      </Link>
    </div>
  );
}

/** Dark 2-column live grid with category tabs (mobile-first, 4 columns on desktop). */
export default function LiveGrid({ lives }: { lives: LiveSession[] }) {
  const { pick } = useI18n();
  const [tab, setTab] = useState<'all' | 'rank' | Category>('all');
  const [items, setItems] = useState<Record<string, Product[]>>({});
  const [follows, setFollows] = useState<string[]>([]);

  useEffect(() => { setFollows(readFollows()); }, []); // eslint-disable-line react-hooks/set-state-in-effect

  const key = lives.map((l) => l.id).join(',');
  useEffect(() => {
    let alive = true;
    Promise.all(lives.map(async (l) => [l.id, await loadLiveItems(l.productIds)] as const))
      .then((pairs) => { if (alive) setItems(Object.fromEntries(pairs)); });
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFollow = (host: string) => {
    setFollows((f) => {
      const next = f.includes(host) ? f.filter((x) => x !== host) : [...f, host];
      try { localStorage.setItem(FOLLOW_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const byViewers = useMemo(() => [...lives].sort((a, b) => b.viewers - a.viewers), [lives]);
  const hotIds = useMemo(() => new Set(byViewers.filter((l) => l.viewers > 0).slice(0, 2).map((l) => l.id)), [byViewers]);

  const shown = useMemo(() => {
    if (tab === 'all') return lives;
    if (tab === 'rank') return byViewers;
    return lives.filter((l) => (items[l.id] ?? []).some((p) => p.cat === tab));
  }, [tab, lives, byViewers, items]);

  const tabs: { key: 'all' | 'rank' | Category; label: string }[] = [
    { key: 'all', label: 'Бүгд' },
    { key: 'rank', label: '🏅 Эрэмбэ' },
    ...categories.filter((c) => c.key !== 'all').map((c) => ({ key: c.key as Category, label: pick(c.label) })),
  ];

  return (
    <div>
      <div className="sticky top-[var(--nav-h)] z-20 bg-[#111]/95 backdrop-blur-md -mx-4 px-4 md:mx-0 md:px-0">
        <div className="flex gap-5 overflow-x-auto no-scrollbar h-12 items-center">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`shrink-0 h-12 text-[15px] border-b-2 transition-colors ${tab === t.key ? 'text-ivory font-bold border-ivory' : 'text-ivory/55 border-transparent'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="py-24 text-center">
          <p className="text-ivory/70 text-[15px]">Одоогоор шууд нэвтрүүлэг алга байна</p>
          <p className="text-ivory/40 text-[13px] mt-1">Шинэ лайв эхлэхэд энд харагдана</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-2.5 gap-y-6 mt-3">
          {shown.map((l) => (
            <GridCard
              key={l.id}
              live={l}
              items={items[l.id] ?? []}
              hot={hotIds.has(l.id)}
              followed={follows.includes(l.host)}
              onFollow={() => toggleFollow(l.host)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
