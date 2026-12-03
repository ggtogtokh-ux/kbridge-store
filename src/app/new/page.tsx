'use client';

import { products } from '@/lib/catalog';
import ProductCard from '@/components/ui/ProductCard';
import { useI18n } from '@/lib/i18n';

export default function NewPage() {
  const { d } = useI18n();
  const t = d.newPage;
  const items = products.filter((p) => p.isNew).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const [hero, ...rest] = items;

  return (
    <div className="container-lux pt-14 md:pt-20 pb-32">
      <header className="mb-14 md:mb-20 max-w-3xl">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1 className="display text-[56px] md:text-[96px] mt-3">{t.titleA}<em className="italic">{t.titleEm}</em></h1>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12 md:gap-y-16">
        {hero && (
          <div className="col-span-2 row-span-2">
            <ProductCard p={hero} showNew />
          </div>
        )}
        {rest.map((p) => <ProductCard key={p.id} p={p} showNew />)}
      </div>
    </div>
  );
}
