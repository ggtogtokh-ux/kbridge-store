'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/tx';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import { fmtPrice, fmtViewers, type LiveSession, type Product } from '@/lib/catalog';
import { fetchLiveNow } from '@/lib/liveSessions';
import { loadLiveItems } from '@/lib/liveItems';
import { isWhepUrl } from '@/lib/whep';
import { WhepPreview } from '@/components/ui/LiveCard';
import { useI18n } from '@/lib/i18n';
import LiveBadge from '@/components/ui/LiveBadge';

function ytHeroEmbed(url: string) {
  const match = url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/);
  const id = match?.[1];
  if (!id) return null;
  return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&controls=0&rel=0&playsinline=1`;
}

export default function HeroSection() {
  const { d, pick, lang } = useI18n();
  const h = d.hero;
  const x = useT();
  const [onAir, setOnAir] = useState<LiveSession[]>([]);
  const [pinned, setPinned] = useState<Product | null>(null);
  const featured = onAir[0] ?? null;

  useEffect(() => {
    let alive = true;
    const load = () => fetchLiveNow().then((l) => { if (alive) setOnAir(l.sort((a, b) => b.viewers - a.viewers)); });
    load();
    const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  const featuredKey = featured ? `${featured.id}:${featured.productIds[0] ?? ''}` : '';
  useEffect(() => {
    if (!featured?.productIds.length) { setPinned(null); return; }
    loadLiveItems(featured.productIds.slice(0, 1)).then((it) => setPinned(it[0] ?? null));
  }, [featuredKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const pinnedPrice = pinned && featured ? featured.livePrices?.[pinned.id] : undefined;
  const liveCount = onAir.length;
  const title = featured ? pick(featured.title) : '';
  const embedUrl = featured?.streamUrl ? ytHeroEmbed(featured.streamUrl) : null;
  const whep = featured && isWhepUrl(featured.streamUrl) ? featured.streamUrl : null;

  return (
    <section className="container-lux pt-6 md:pt-10 pb-20 md:pb-28">
      <div className="grid lg:grid-cols-[1fr_1.05fr] gap-10 lg:gap-16 items-stretch">
        {/* editorial copy */}
        <div className="flex flex-col justify-between order-2 lg:order-1 lg:py-10">
          <div>
            <div className="flex items-center gap-3 mb-10">
              <span className="live-dot w-1.5 h-1.5 rounded-full bg-live" />
              <span className="eyebrow">{h.liveCount(liveCount)}</span>
            </div>
            <h1 className={`display ${lang === 'ko' ? 'text-[48px] sm:text-[64px] xl:text-[84px]' : 'text-[56px] sm:text-[76px] xl:text-[104px]'}`}>
              {h.l1}<br />
              <em className="italic text-gold">{h.l2}</em><br />
              {h.l3}
            </h1>
            <p className="mt-10 max-w-md text-[15px] leading-[1.8] text-stone">{h.sub}</p>
            <div className="mt-12 flex flex-wrap gap-3">
              <Link href={featured ? `/live/${featured.id}` : '/live'} className="btn btn-ink">
                <span className="live-dot w-1.5 h-1.5 rounded-full bg-live" /> {h.join}
              </Link>
              <Link href="/shop" className="btn btn-line">{h.collection}</Link>
            </div>
          </div>

          <dl className="mt-16 grid grid-cols-3 border-t border-line pt-8 max-w-lg">
            {h.stats.map(([v, l]) => (
              <div key={l}>
                <dt className="display text-[26px]">{v}</dt>
                <dd className="eyebrow mt-1">{l}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* featured live */}
        {!featured ? (
          <Link href="/live" className="relative order-1 lg:order-2 min-h-[320px] lg:min-h-[760px] bg-ink overflow-hidden flex flex-col items-center justify-center text-center text-ivory px-8">
            <span className="w-14 h-14 rounded-full border border-ivory/30 flex items-center justify-center mb-5"><Eye size={22} strokeWidth={1.25} /></span>
            <p className="display text-[30px] md:text-[44px]">{x.live.heroNoLive}</p>
            <p className="text-sm text-ivory/60 mt-3">{x.live.heroNoLiveSub}</p>
          </Link>
        ) : (
        <Link href={`/live/${featured.id}`} className="group relative block order-1 lg:order-2 min-h-[560px] lg:min-h-[760px] bg-ink overflow-hidden">
          {whep ? (
            <WhepPreview src={whep} />
          ) : embedUrl ? (
            <iframe
              src={embedUrl}
              className="absolute inset-0 w-full h-full pointer-events-none"
              allow="autoplay; encrypted-media"
              style={{ border: 'none' }}
            />
          ) : (
            <img src={featured.img} alt={title} className="kenburns absolute inset-0 w-full h-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/5 to-ink/30" />

          <div className="absolute top-6 left-6 right-6 flex items-center justify-between text-ivory">
            <LiveBadge />
            <span className="flex items-center gap-2 text-[11px] tabular-nums">
              <Eye size={14} strokeWidth={1.5} /> {h.watching(fmtViewers(featured.viewers))}
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-6 md:p-10 text-ivory">
            <div className="flex items-center gap-3 mb-4">
              <img src={featured.hostAvatar} alt="" className="w-8 h-8 rounded-full object-cover ring-1 ring-ivory/50" />
              <span className="text-[12px] text-ivory/80">@{featured.host}</span>
            </div>
            <h2 className="display text-[40px] md:text-[56px] max-w-md">{title}</h2>

            {pinned && (
              <div className="mt-8 flex items-center gap-4 bg-ivory text-ink p-3 pr-5 max-w-sm">
                <img src={pinned.img} alt="" className="w-14 h-[72px] object-cover" />
                <div className="flex-1 min-w-0">
                  <span className="text-[9px] tracking-[0.2em] uppercase text-live">{h.nowPresenting}</span>
                  <p className="text-[13px] truncate mt-0.5">{pinned.name}</p>
                  <p className="text-[13px] tabular-nums mt-0.5">
                    {fmtPrice(pinnedPrice ?? pinned.price)}
                    {pinnedPrice && <span className="ml-2 text-mute line-through text-[11px]">{fmtPrice(pinned.price)}</span>}
                  </p>
                </div>
                <span className="text-[10px] tracking-[0.2em] uppercase border-b border-ink pb-0.5 group-hover:text-gold group-hover:border-gold transition-colors">{h.buy}</span>
              </div>
            )}
          </div>
        </Link>
        )}
      </div>
    </section>
  );
}
