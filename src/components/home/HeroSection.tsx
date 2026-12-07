'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import { lives, getProduct, fmtPrice, fmtViewers, type LiveSession } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import LiveBadge from '@/components/ui/LiveBadge';
import { supabase } from '@/lib/auth';

function ytHeroEmbed(url: string) {
  const match = url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/);
  const id = match?.[1];
  if (!id) return null;
  return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&controls=0&rel=0&playsinline=1`;
}

const catalogFeatured = lives.find((l) => l.status === 'live')!;

export default function HeroSection() {
  const { d, pick, lang } = useI18n();
  const h = d.hero;
  const [featured, setFeatured] = useState<LiveSession>(catalogFeatured);

  useEffect(() => {
    if (!supabase) return;

    function fetch() {
      const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
      supabase!
        .from('live_sessions')
        .select('*')
        .eq('status', 'live')
        .not('stream_url', 'is', null)
        .gte('created_at', cutoff)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error) { console.error('[HeroSection] Supabase error:', error.message, error.code); return; }
          if (!data) { console.log('[HeroSection] No live session in Supabase'); return; }
        setFeatured({
          id: data.id,
          title: { mn: data.title ?? 'Лайв', ko: data.title_ko ?? data.title ?? '라이브', en: data.title ?? 'Live' },
          host: data.host_name ?? 'KBridge',
          hostAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120',
          viewers: data.viewer_count ?? 0,
          img: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200',
          status: 'live',
          productIds: (data.product_ids as string[]) ?? [],
          streamUrl: data.stream_url ?? undefined,
        });
      });
    }

    fetch();
    const id = setInterval(fetch, 30000);
    return () => clearInterval(id);
  }, []);

  const pinned = featured.productIds.length > 0 ? getProduct(featured.productIds[0]) : null;
  const pinnedPrice = pinned ? featured.livePrices?.[pinned.id] : undefined;
  const liveCount = lives.filter((l) => l.status === 'live').length;
  const title = pick(featured.title);
  const embedUrl = featured.streamUrl ? ytHeroEmbed(featured.streamUrl) : null;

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
              <Link href={`/live/${featured.id}`} className="btn btn-ink">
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
        <Link href={`/live/${featured.id}`} className="group relative block order-1 lg:order-2 min-h-[560px] lg:min-h-[760px] bg-ink overflow-hidden">
          {embedUrl ? (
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
      </div>
    </section>
  );
}
