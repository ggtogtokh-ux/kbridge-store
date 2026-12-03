'use client';

import Link from 'next/link';
import { lives, fmtSchedule } from '@/lib/catalog';
import LiveCard from '@/components/ui/LiveCard';
import { useI18n } from '@/lib/i18n';

export default function LivePage() {
  const { d, pick } = useI18n();
  const t = d.livePage;
  const now = lives.filter((l) => l.status === 'live').sort((a, b) => b.viewers - a.viewers);
  const [featured, ...rest] = now;
  const upcoming = lives.filter((l) => l.status === 'upcoming');
  const replays = lives.filter((l) => l.status === 'replay');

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
