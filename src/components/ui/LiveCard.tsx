'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { isWhepUrl, useWhep } from '@/lib/whep';
import { Eye } from 'lucide-react';
import { fmtSchedule, fmtViewers, getProduct, type LiveSession } from '@/lib/catalog';
import LiveBadge from './LiveBadge';
import { useI18n } from '@/lib/i18n';

function ytCardEmbed(url: string) {
  const match = url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/);
  const id = match?.[1];
  if (!id) return null;
  return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&controls=0&rel=0&playsinline=1&disablekb=1&modestbranding=1`;
}

/** Muted real-time preview of a browser (WebRTC) live — only connects while the card is on screen. */
export function WhepPreview({ src }: { src: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const { videoRef, connected } = useWhep(src, visible);
  return (
    <div ref={boxRef} className="absolute inset-0">
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        className={`w-full h-full object-cover transition-opacity duration-500 ${connected ? 'opacity-100' : 'opacity-0'}`}
      />
      {!connected && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="w-6 h-6 border-2 border-ivory/20 border-t-ivory/80 rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}

/** Vertical 9:16 tile — the format live sellers actually stream in. */
export default function LiveCard({ live, large }: { live: LiveSession; large?: boolean }) {
  const { d, pick, lang } = useI18n();
  const isKo = lang === 'ko';
  const first = getProduct(live.productIds[0]);
  const sched = live.startsAt ? fmtSchedule(live.startsAt, d.weekdays) : null;
  const title = pick(live.title);
  const embedUrl = live.status === 'live' && live.streamUrl ? ytCardEmbed(live.streamUrl) : null;
  const whepSrc = live.status === 'live' && isWhepUrl(live.streamUrl) ? live.streamUrl : null;

  return (
    <Link href={`/live/${live.id}`} className="group block">
      <div className={`relative ${large ? 'aspect-[4/5]' : 'aspect-[9/14]'} bg-ink overflow-hidden img-zoom`}>
        {whepSrc ? (
          <div className="absolute inset-0 bg-ink">
            <WhepPreview src={whepSrc} />
          </div>
        ) : embedUrl ? (
          <iframe
            src={embedUrl}
            className="absolute inset-0 w-full h-full pointer-events-none"
            allow="autoplay; encrypted-media"
            style={{ border: 'none' }}
          />
        ) : (
          <img
            src={live.img}
            alt={title}
            className={`w-full h-full object-cover ${live.status !== 'live' ? 'opacity-70' : ''}`}
            loading="lazy"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-ink/25" />

        <div className="absolute top-3 left-3 right-3 flex justify-between items-start">
          {live.status === 'live' && <LiveBadge size="sm" />}
          {live.status === 'upcoming' && sched && (
            <span className="bg-ivory text-ink px-2 py-[3px]" style={{ fontSize: isKo ? 11 : 9, letterSpacing: '0.15em', textTransform: isKo ? 'none' : 'uppercase' }}>
              {sched.weekday} · {sched.time}
            </span>
          )}
          {live.status === 'replay' && (
            <span className="border border-ivory/60 text-ivory px-2 py-[3px]" style={{ fontSize: isKo ? 11 : 9, letterSpacing: '0.15em', textTransform: isKo ? 'none' : 'uppercase' }}>{d.card.replay}</span>
          )}
          {live.viewers > 0 && (
            <span className="flex items-center gap-1.5 text-ivory/90 tabular-nums" style={{ fontSize: isKo ? 12 : 10 }}>
              <Eye size={12} strokeWidth={1.5} /> {fmtViewers(live.viewers)}
            </span>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 p-4 md:p-5 text-ivory">
          <div className="flex items-center gap-2 mb-2">
            <img src={live.hostAvatar} alt="" className="w-6 h-6 rounded-full object-cover ring-1 ring-ivory/40" />
            <span className="text-ivory/75" style={{ fontSize: isKo ? 13 : 11 }}>@{live.host}</span>
          </div>
          <h3 className={`display ${large ? 'text-[34px]' : 'text-[22px]'} leading-[1.05]`}>{title}</h3>

          {first && (
            <div className="mt-4 flex items-center gap-3 bg-ivory/10 backdrop-blur-md border border-ivory/15 p-2 pr-3">
              <img src={first.img} alt="" className="w-9 h-11 object-cover" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] truncate">{first.name}</p>
                <p className="text-[10px] text-ivory/60">{d.card.presents(live.productIds.length)}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
