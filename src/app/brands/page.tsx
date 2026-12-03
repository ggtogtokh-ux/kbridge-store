'use client';

import Link from 'next/link';
import { brands } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';

export default function BrandsPage() {
  const { d, pick } = useI18n();
  const t = d.brandsPage;
  const featured = brands.filter((b) => b.featured);
  const all = [...brands].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="pb-32">
      <header className="container-lux pt-14 md:pt-20 mb-12 md:mb-16">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1 className="display text-[56px] md:text-[96px] mt-3">{t.title}</h1>
      </header>

      <section className="container-lux grid md:grid-cols-3 gap-4 md:gap-5">
        {featured.map((b) => (
          <Link key={b.name} href={`/shop?brand=${encodeURIComponent(b.name)}`} className="group relative block aspect-[3/4] bg-sand overflow-hidden img-zoom">
            <img src={b.img} alt={b.name} className="w-full h-full object-cover" loading="lazy" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
            <div className="absolute bottom-0 left-0 p-7 text-ivory">
              <span className="eyebrow text-ivory/70">{t.items(b.items)}</span>
              <h2 className="display text-[44px] mt-1">{b.name}</h2>
            </div>
          </Link>
        ))}
      </section>

      <section className="container-lux mt-24">
        <span className="eyebrow">{t.az}</span>
        <ul className="mt-6 border-t border-line">
          {all.map((b) => (
            <li key={b.name} className="border-b border-line">
              <Link href={`/shop?brand=${encodeURIComponent(b.name)}`} className="group grid grid-cols-[1fr_auto] md:grid-cols-[1fr_1fr_auto] items-center gap-6 py-6">
                <span className="display text-3xl md:text-4xl group-hover:italic group-hover:text-gold transition-all">{b.name}</span>
                <span className="hidden md:block text-sm text-stone">{pick(b.category)}</span>
                <span className="text-xs text-stone tabular-nums">{t.items(b.items)} →</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="seller" className="container-lux mt-28 scroll-mt-28">
        <div className="bg-ink text-ivory p-10 md:p-16 grid md:grid-cols-[1fr_auto] gap-10 items-end">
          <div>
            <span className="eyebrow text-ivory/50">{t.sellerEyebrow}</span>
            <h2 className="display text-[40px] md:text-[60px] mt-4 max-w-2xl">
              {t.sellerA}<em className="italic text-gold">{t.sellerEm}</em>{t.sellerB}
            </h2>
            <p className="text-sm text-ivory/55 mt-5 max-w-md leading-relaxed">
              {t.sellerSub}
            </p>
          </div>
          <Link href="#" className="btn btn-light">{t.apply}</Link>
        </div>
      </section>
    </div>
  );
}
