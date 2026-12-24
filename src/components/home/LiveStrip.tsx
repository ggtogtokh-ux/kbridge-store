'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { type LiveSession } from '@/lib/catalog';
import { fetchLiveNow } from '@/lib/liveSessions';
import { isWhepUrl } from '@/lib/whep';
import { WhepPreview } from '@/components/ui/LiveCard';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import { followedFirst, useFollowedIds } from '@/lib/follows';

/**
 * Clean "live now" strip for the top of the product feed. Hidden when nothing is on air.
 * One live → a wide card with the real video; several → story-style circles.
 */
export default function LiveStrip() {
  const { pick } = useI18n();
  const x = useT();
  const [all, setLives] = useState<LiveSession[]>([]);
  const lives = followedFirst(all, useFollowedIds(), (l) => l.storeId);

  useEffect(() => {
    let alive = true;
    const load = () => fetchLiveNow().then((l) => { if (alive) setLives(l.sort((a, b) => b.viewers - a.viewers)); });
    load();
    const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  if (!lives.length) return null;

  const header = (
    <div className="flex items-center justify-between mb-2.5">
      <span className="flex items-center gap-2 text-[15px] font-bold">
        <span className="w-2 h-2 rounded-full bg-live animate-pulse" /> {x.home.liveNow}
        <span className="text-[12px] font-normal text-stone">{lives.length}</span>
      </span>
      <Link href="/live" className="text-[12.5px] text-stone flex items-center">{x.common.all} <ChevronRight size={14} /></Link>
    </div>
  );

  if (lives.length === 1) {
    const l = lives[0];
    const whep = isWhepUrl(l.streamUrl) ? l.streamUrl : null;
    return (
      <section>
        {header}
        <Link href={`/live/${l.id}`} className="relative flex items-stretch gap-0 rounded-2xl overflow-hidden bg-ink text-ivory h-28">
          <div className="relative w-24 shrink-0 bg-black">
            <img src={l.img} alt="" className="absolute inset-0 w-full h-full object-cover opacity-70" />
            {whep && <WhepPreview src={whep} />}
            <span className="absolute top-1.5 left-1.5 bg-live text-[9px] font-bold tracking-wider px-1.5 rounded-sm">LIVE</span>
          </div>
          <div className="flex-1 min-w-0 p-3 flex flex-col justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <img src={l.hostAvatar} alt="" className="w-6 h-6 rounded-full object-cover shrink-0" />
              <span className="text-[13px] font-semibold truncate">{l.host}</span>
            </div>
            <p className="text-[14px] leading-snug line-clamp-2">{pick(l.title)}</p>
            <span className="self-start h-7 px-3 rounded-full bg-live text-[12px] font-semibold flex items-center">{x.live.watchNow}</span>
          </div>
        </Link>
      </section>
    );
  }

  return (
    <section>
      {header}
      <div className="flex gap-3.5 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
        {lives.map((l) => (
          <Link key={l.id} href={`/live/${l.id}`} className="shrink-0 w-[68px] flex flex-col items-center gap-1.5">
            <span className="relative p-[2.5px] rounded-full bg-gradient-to-tr from-live via-[#ff5e7e] to-gold">
              <img src={l.hostAvatar} alt="" className="w-[60px] h-[60px] rounded-full object-cover border-[3px] border-ivory bg-sand" />
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-live text-ivory text-[8.5px] font-bold tracking-wider px-1.5 rounded-sm border border-ivory">LIVE</span>
            </span>
            <span className="text-[11px] truncate w-full text-center mt-0.5">{l.host}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
