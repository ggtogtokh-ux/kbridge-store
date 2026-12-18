'use client';

import { useEffect, useMemo, useState } from 'react';
import { products as catalogProducts, type Product } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/auth';
import type { DbProduct } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import ProductCard from '@/components/ui/ProductCard';
import SectionHeader from '@/components/ui/SectionHeader';

export default function ProductGrid() {
  const { d } = useI18n();
  const t = d.picks;
  const [dbProducts, setDbProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    if (!supabase) { setDbProducts([]); return; }
    supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        setDbProducts(data ? (data as DbProduct[]).map(p => dbToProduct(p)) : []);
      });
  }, []);

  const picks = useMemo(() => {
    const catalogIds = new Set(catalogProducts.map(p => p.id));
    const dbOnly = (dbProducts ?? []).filter(p => !catalogIds.has(p.id));
    const catalogPicks = [...catalogProducts.filter(p => p.isNew), ...catalogProducts.filter(p => !p.isNew)];
    return [...dbOnly, ...catalogPicks].slice(0, 8);
  }, [dbProducts]);

  return (
    <section className="bg-paper py-24 md:py-32">
      <div className="container-lux">
        <SectionHeader eyebrow={t.eyebrow} title={<>{t.titleA}<em className="italic">{t.titleEm}</em></>} href="/shop" linkLabel={t.link} />
        {dbProducts === null ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12 md:gap-y-16">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[3/4] bg-sand" />
                <div className="mt-3 h-3 bg-sand w-1/2" />
                <div className="mt-2 h-4 bg-sand w-3/4" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12 md:gap-y-16">
            {picks.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
      </div>
    </section>
  );
}
