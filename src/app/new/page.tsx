'use client';

import { useEffect, useMemo, useState } from 'react';
import { products as catalogProducts, type Product } from '@/lib/catalog';
import ProductCard from '@/components/ui/ProductCard';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/auth';
import type { DbProduct } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import { useT } from '@/lib/tx';

export default function NewPage() {
  const { d } = useI18n();
  const x = useT();
  const t = d.newPage;
  const [dbProducts, setDbProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    if (!supabase) { setDbProducts([]); return; }
    supabase
      .from('products')
      .select('*, stores(name)')
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => {
        setDbProducts(data ? (data as unknown as (DbProduct & { stores?: { name: string } | null })[]).map(p => dbToProduct({ ...p, store_name: p.stores?.name }, { isNew: true })) : []);
      });
  }, []);

  const items = useMemo(() => {
    const catalogNew = catalogProducts.filter(p => p.isNew);
    if (dbProducts === null) return null;
    const catalogIds = new Set(catalogNew.map(p => p.id));
    const newFromDb = dbProducts.filter(p => !catalogIds.has(p.id));
    return [...newFromDb, ...catalogNew].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }, [dbProducts]);

  const [hero, ...rest] = items ?? [];

  return (
    <div className="container-lux pt-6 md:pt-20 pb-32">
      <header className="mb-6 md:mb-20 max-w-3xl">
        <span className="eyebrow">{t.eyebrow}</span>
        <h1 className="display text-[34px] md:text-[96px] mt-2 md:mt-3">{t.titleA}<em className="italic">{t.titleEm}</em></h1>
      </header>

      {!items ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 md:gap-x-6 gap-y-8 md:gap-y-16">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={`animate-pulse ${i === 0 ? 'md:col-span-2 md:row-span-2' : ''}`}>
              <div className="aspect-[3/4] bg-sand" />
              <div className="mt-3 h-3 bg-sand w-1/2" />
              <div className="mt-2 h-4 bg-sand w-3/4" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="display text-3xl text-stone py-24 text-center">{x.common.noNew}</p>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 md:gap-x-6 gap-y-8 md:gap-y-16">
          {hero && (
            <div className="md:col-span-2 md:row-span-2">
              <ProductCard p={hero} showNew />
            </div>
          )}
          {rest.map((p) => <ProductCard key={p.id} p={p} showNew />)}
        </div>
      )}
    </div>
  );
}
