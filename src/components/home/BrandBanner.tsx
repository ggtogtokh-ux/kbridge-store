'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';

const u = (id: string) => `https://images.unsplash.com/${id}?w=1200&q=85&auto=format&fit=crop`;

const cats = [
  { img: u('photo-1483985988355-763728e1935b'), href: '/shop?cat=clothing' },
  { img: u('photo-1548036328-c9fa89d128fa'), href: '/shop?cat=accessories' },
  { img: u('photo-1522335789203-aabd1fc54bc9'), href: '/shop?cat=beauty' },
];

export default function BrandBanner() {
  const { d } = useI18n();
  const [first, ...rest] = cats.map((c, i) => ({ ...c, label: d.banner.cats[i][0], sub: d.banner.cats[i][1] }));

  return (
    <section className="py-24 md:py-32">
      <div className="container-lux">
        <div className="grid md:grid-cols-[1.3fr_1fr] gap-4 md:gap-5">
          {/* large */}
          <Link href={first.href} className="group relative block aspect-[4/5] md:aspect-auto md:row-span-2 overflow-hidden img-zoom bg-sand">
            <img src={first.img} alt={first.label} className="w-full h-full object-cover" loading="lazy" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/55 to-transparent" />
            <div className="absolute bottom-0 left-0 p-8 md:p-12 text-ivory">
              <span className="eyebrow text-ivory/70">{first.sub}</span>
              <h3 className="display text-[56px] md:text-[80px] mt-2">{first.label}</h3>
              <span className="link-u text-[11px] tracking-[0.2em] uppercase">{d.banner.view}</span>
            </div>
          </Link>
          {rest.map((c) => (
            <Link key={c.href} href={c.href} className="group relative block aspect-[4/3] overflow-hidden img-zoom bg-sand">
              <img src={c.img} alt={c.label} className="w-full h-full object-cover" loading="lazy" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/55 to-transparent" />
              <div className="absolute bottom-0 left-0 p-7 md:p-9 text-ivory">
                <span className="eyebrow text-ivory/70">{c.sub}</span>
                <h3 className="display text-[40px] md:text-[48px] mt-1">{c.label}</h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
