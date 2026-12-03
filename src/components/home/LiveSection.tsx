'use client';

import Link from 'next/link';
import { lives, fmtSchedule } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import LiveCard from '@/components/ui/LiveCard';
import SectionHeader from '@/components/ui/SectionHeader';

export default function LiveSection() {
  const { d, pick } = useI18n();
  const t = d.liveSection;
  const now = lives.filter((l) => l.status === 'live');
  const next = lives.filter((l) => l.status === 'upcoming').slice(0, 3);

  return (
    <section className="py-24 md:py-32">
      <div className="container-lux">
        <SectionHeader live eyebrow={t.eyebrow} title={<>{t.titleA}<em className="italic">{t.titleEm}</em></>} href="/live" linkLabel={t.viewAll} />
      </div>

      {/* horizontal rail on mobile, grid on desktop */}
      <div className="container-lux">
        <div className="flex lg:grid lg:grid-cols-4 gap-4 md:gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-5 px-5 md:mx-0 md:px-0">
          {now.map((l) => (
            <div key={l.id} className="snap-start shrink-0 w-[68%] sm:w-[42%] lg:w-auto">
              <LiveCard live={l} />
            </div>
          ))}
        </div>

        {/* schedule strip */}
        <div className="mt-16 grid md:grid-cols-[200px_1fr] gap-6 md:gap-10 border-t border-line pt-10">
          <div>
            <span className="eyebrow">{t.upcoming}</span>
            <p className="display text-3xl mt-3">{t.schedule}</p>
          </div>
          <ul className="divide-y divide-line">
            {next.map((l) => {
              const s = fmtSchedule(l.startsAt!, d.weekdays);
              return (
                <li key={l.id}>
                  <Link href={`/live/${l.id}`} className="group grid grid-cols-[72px_1fr_auto] sm:grid-cols-[110px_1fr_auto] items-center gap-4 py-5">
                    <span className="tabular-nums">
                      <span className="display text-2xl">{s.time}</span>
                      <span className="block eyebrow mt-0.5">{s.weekday} · {s.day}</span>
                    </span>
                    <span>
                      <span className="block text-[15px] group-hover:text-gold transition-colors">{pick(l.title)}</span>
                      <span className="text-xs text-stone">@{l.host}</span>
                    </span>
                    <span className="text-[10.5px] tracking-[0.2em] uppercase link-u">{t.remind}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
