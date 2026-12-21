'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/tx';
import Link from 'next/link';
import { fetchAllStores, type Store } from '@/lib/db';
import { useI18n } from '@/lib/i18n';

export default function BrandsPage() {
  const { d } = useI18n();
  const t = d.brandsPage;
  const x = useT();
  const [dbStores, setDbStores] = useState<Store[]>([]);

  useEffect(() => {
    fetchAllStores().then(setDbStores);
  }, []);

  const dbOnly = [...dbStores].sort((a, b) => a.name.localeCompare(b.name));
  const allStoreItems = dbOnly.map(s => ({
    name: s.name,
    nameKo: s.name_ko,
    category: s.category ?? '—',
    isDb: true,
    id: s.id,
  }));

  return (
    <div className="pb-32">
      <header className="container-lux pt-14 md:pt-20 mb-12 md:mb-16">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1 className="display text-[56px] md:text-[96px] mt-3">{t.title}</h1>
      </header>

      {/* Real DB stores */}
      {dbOnly.length > 0 && (
        <section className="container-lux">
          <span className="eyebrow mb-6 block">{x.live.storesTitle}</span>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {allStoreItems.map(s => (
              <Link key={s.id} href={`/stores/${s.id}`} className="group border border-line hover:border-ink transition-colors p-6 flex flex-col gap-2">
                <p className="display text-2xl group-hover:italic transition-all">{s.name}</p>
                {s.nameKo && <p className="text-xs text-stone">{s.nameKo}</p>}
                <p className="text-xs text-mute mt-auto">{s.category}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* A–Z list */}
      <section className="container-lux mt-24">
        <span className="eyebrow">{t.az}</span>
        {dbOnly.length === 0 && <p className="mt-6 text-sm text-stone">{x.common.noStores}</p>}
        <ul className="mt-6 border-t border-line">
          {dbOnly.map(s => (
            <li key={s.id} className="border-b border-line">
              <Link href={`/stores/${s.id}`} className="group grid grid-cols-[1fr_auto] md:grid-cols-[1fr_1fr_auto] items-center gap-6 py-6">
                <span className="display text-3xl md:text-4xl group-hover:italic group-hover:text-gold transition-all">{s.name}</span>
                <span className="hidden md:block text-sm text-stone">{s.name_ko ?? s.category ?? ''}</span>
                <span className="text-xs text-stone tabular-nums">→</span>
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
          <Link href="/seller/apply" className="btn btn-light">{t.apply}</Link>
        </div>
      </section>
    </div>
  );
}
