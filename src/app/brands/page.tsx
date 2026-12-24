'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/tx';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { categories } from '@/lib/catalog';
import { letterAvatar } from '@/lib/liveSessions';
import { fetchAllStores, type Store } from '@/lib/db';
import { useI18n } from '@/lib/i18n';

export default function BrandsPage() {
  const { d, pick, lang } = useI18n();
  const t = d.brandsPage;
  const x = useT();
  const [dbStores, setDbStores] = useState<Store[]>([]);

  useEffect(() => {
    fetchAllStores().then(setDbStores);
  }, []);

  const dbOnly = dbStores.filter((s) => s.is_active !== false).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="pb-32">
      <header className="container-lux pt-6 md:pt-20 mb-6 md:mb-16">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1 className="display text-[36px] md:text-[96px] mt-2 md:mt-3">{t.title}</h1>
      </header>

      {/* Real DB stores */}
      {dbOnly.length > 0 && (
        <section className="container-lux">
          <span className="eyebrow mb-6 block">{x.live.storesTitle}</span>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {dbOnly.map(s => (
              <Link key={s.id} href={`/stores/${s.id}`} className="flex items-center gap-4 rounded-2xl bg-paper border border-line hover:border-ink transition-colors p-4">
                <img src={s.logo_url || s.avatar_url || letterAvatar(s.name)} alt="" loading="lazy" className="w-14 h-14 rounded-full object-cover bg-sand shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[16px] font-semibold truncate">{lang === 'ko' && s.name_ko ? s.name_ko : s.name}</span>
                  <span className="block text-[13px] text-stone truncate">{pick(categories.find((c) => c.key === s.category)?.label ?? s.category ?? '')}</span>
                </span>
                <ChevronRight size={18} className="text-stone shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {dbOnly.length === 0 && <p className="container-lux text-sm text-stone">{x.common.noStores}</p>}

      <section id="seller" className="container-lux mt-14 md:mt-28 scroll-mt-28">
        <div className="bg-ink text-ivory p-7 md:p-16 grid md:grid-cols-[1fr_auto] gap-10 items-end">
          <div>
            <span className="eyebrow text-ivory/50">{t.sellerEyebrow}</span>
            <h2 className="display text-[40px] md:text-[60px] mt-4 max-w-2xl">
              {t.sellerA}<em className="italic text-gold">{t.sellerEm}</em>{t.sellerB}
            </h2>
            <p className="text-sm text-ivory/55 mt-5 max-w-md leading-relaxed">
              {t.sellerSub}
            </p>
          </div>
          <Link href="/seller/apply" className="btn btn-light">{t.apply}</Link>
        </div>
      </section>
    </div>
  );
}
