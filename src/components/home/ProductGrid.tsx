'use client';

import { products } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import ProductCard from '@/components/ui/ProductCard';
import SectionHeader from '@/components/ui/SectionHeader';

export default function ProductGrid() {
  const { d } = useI18n();
  const t = d.picks;
  const picks = [...products.filter((p) => p.isNew), ...products.filter((p) => !p.isNew)].slice(0, 8);
  return (
    <section className="bg-paper py-24 md:py-32">
      <div className="container-lux">
        <SectionHeader eyebrow={t.eyebrow} title={<>{t.titleA}<em className="italic">{t.titleEm}</em></>} href="/shop" linkLabel={t.link} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12 md:gap-y-16">
          {picks.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </div>
    </section>
  );
}
