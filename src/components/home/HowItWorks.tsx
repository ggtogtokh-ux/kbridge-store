'use client';

import { useI18n } from '@/lib/i18n';

export default function HowItWorks() {
  const { d } = useI18n();
  const t = d.how;
  return (
    <section className="bg-ink text-ivory py-24 md:py-32">
      <div className="container-lux grid lg:grid-cols-[1fr_2fr] gap-16">
        <div>
          <span className="eyebrow text-ivory/50">{t.eyebrow}</span>
          <h2 className="display text-[44px] md:text-[60px] mt-4">
            {t.titleA}<br /><em className="italic text-gold">{t.titleEm}</em>
          </h2>
        </div>
        <ol className="grid sm:grid-cols-3 gap-10 sm:gap-8">
          {t.steps.map(([title, desc], i) => (
            <li key={title} className="border-t border-ivory/15 pt-6">
              <span className="display italic text-gold text-2xl">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="display text-3xl mt-6">{title}</h3>
              <p className="text-sm text-ivory/55 leading-relaxed mt-4">{desc}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
