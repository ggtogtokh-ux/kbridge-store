'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { lives as catalogLives, fmtSchedule, type LiveSession } from '@/lib/catalog';
import LiveCard from '@/components/ui/LiveCard';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/auth';

const u = (id: string) => `https://images.unsplash.com/${id}?w=1200&q=85&auto=format&fit=crop`;

function mapRow(row: Record<string, unknown>): LiveSession {
  return {
    id: row.id as string,
    title: {
      mn: (row.title as string) ?? 'Лайв',
      ko: (row.title_ko as string) ?? (row.title as string) ?? '라이브',
      en: (row.title as string) ?? 'Live',
    },
    host: (row.host_name as string) ?? 'KBridge',
    hostAvatar: u('photo-1494790108377-be9c29b29330'),
    viewers: (row.viewer_count as number) ?? 0,
    img: u('photo-1483985988355-763728e1935b'),
    status: (row.status as LiveSession['status']) ?? 'live',
    productIds: (row.product_ids as string[]) ?? [],
    streamUrl: (row.stream_url as string) ?? undefined,
  };
}

export default function LivePage() {
  const { d, pick } = useI18n();
  const t = d.livePage;
  const [dbLives, setDbLives] = useState<LiveSession[]>([]);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('live_sessions')
      .select('*')
      .in('status', ['live', 'upcoming'])
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data && data.length > 0) {
          const catalogIds = new Set(catalogLives.map((l) => l.id));
          const fresh = (data as Record<string, unknown>[])
            .map(mapRow)
            .filter((l) => !catalogIds.has(l.id));
          setDbLives(fresh);
        }
      });
  }, []);

  const allLives = [...dbLives, ...catalogLives];
  const now = allLives.filter((l) => l.status === 'live').sort((a, b) => b.viewers - a.viewers);
  const [featured, ...rest] = now;
  const upcoming = allLives.filter((l) => l.status === 'upcoming');
  const replays = allLives.filter((l) => l.status === 'replay');

  return (
    <div className="pb-32">
      <header className="container-lux pt-14 md:pt-20 mb-12 md:mb-16">
        <div className="flex items-center gap-3">
          <span className="live-dot w-1.5 h-1.5 rounded-full bg-live" />
          <span className="eyebrow">{t.count(now.length)}</span>
        </div>
        <h1 className="display text-[56px] md:text-[96px] mt-3">{t.titleA}<em className="italic">{t.titleEm}</em></h1>
      </header>

      {/* featured + grid */}
      <section className="container-lux grid lg:grid-cols-[1.15fr_2fr] gap-4 md:gap-5">
        {featured && <LiveCard live={featured} large />}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {rest.map((l) => <LiveCard key={l.id} live={l} />)}
        </div>
      </section>

      {/* schedule */}
      <section id="schedule" className="container-lux mt-28 scroll-mt-28">
        <div className="flex items-end justify-between mb-10">
          <div>
            <span className="eyebrow">{t.scheduleEyebrow}</span>
            <h2 className="display text-[40px] md:text-[56px] mt-3">{t.upcoming}</h2>
          </div>
        </div>
        <ul className="border-t border-line">
          {upcoming.map((l) => {
            const s = fmtSchedule(l.startsAt!, d.weekdays);
            return (
              <li key={l.id} className="border-b border-line">
                <Link href={`/live/${l.id}`} className="group grid grid-cols-[80px_1fr] md:grid-cols-[140px_96px_1fr_auto] items-center gap-5 md:gap-8 py-6">
                  <span>
                    <span className="display text-3xl md:text-4xl tabular-nums">{s.time}</span>
                    <span className="block eyebrow mt-1">{s.weekday} · {s.day}</span>
                  </span>
                  <span className="hidden md:block aspect-[3/4] w-24 overflow-hidden bg-sand">
                    <img src={l.img} alt="" className="w-full h-full object-cover" />
                  </span>
                  <span>
                    <span className="display text-2xl md:text-3xl group-hover:text-gold transition-colors">{pick(l.title)}</span>
                    <span className="block text-xs text-stone mt-1">@{l.host} · {t.items(l.productIds.length)}</span>
                  </span>
                  <span className="hidden md:inline-flex btn btn-line h-10 px-5">{t.remindMe}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* replays */}
      {replays.length > 0 && (
        <section id="replay" className="container-lux mt-28 scroll-mt-28">
          <span className="eyebrow">{t.past}</span>
          <h2 className="display text-[40px] md:text-[56px] mt-3 mb-10">{t.replay}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
            {replays.map((l) => <LiveCard key={l.id} live={l} />)}
          </div>
        </section>
      )}
    </div>
  );
}
