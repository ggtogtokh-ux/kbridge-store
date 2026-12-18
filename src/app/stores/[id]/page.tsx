'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Store as StoreIcon, Package } from 'lucide-react';
import { supabase } from '@/lib/auth';
import { fetchAllProducts } from '@/lib/db';
import type { Store } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import type { Product } from '@/lib/catalog';
import ProductCard from '@/components/ui/ProductCard';

export default function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    params.then(p => setId(p.id));
  }, [params]);

  useEffect(() => {
    if (!id || !supabase) return;
    supabase.from('stores').select('*').eq('id', id).single().then(({ data }) => {
      setStore(data as Store ?? null);
    });
    fetchAllProducts(100).then(data => {
      const storeProds = data
        .filter(p => p.store_id === id)
        .map(p => dbToProduct(p, p.store_name ? { brand: p.store_name } : undefined));
      setProducts(storeProds);
    });
  }, [id]);

  if (!store && products === null) {
    return (
      <main className="min-h-screen flex items-center justify-center pt-[var(--nav-h)]">
        <div className="w-8 h-8 border-2 border-line border-t-ink rounded-full animate-spin" />
      </main>
    );
  }

  if (!store) {
    return (
      <main className="container-lux pt-20 pb-32 text-center">
        <p className="text-sm text-stone">Дэлгүүр олдсонгүй</p>
        <Link href="/brands" className="btn btn-ink mt-6 inline-flex h-10 px-5 text-xs">Брэндүүд</Link>
      </main>
    );
  }

  return (
    <div className="pb-32">
      {/* Store header */}
      <header className="bg-ink text-ivory">
        <div className="container-lux pt-16 pb-14">
          <div className="flex items-start gap-6">
            {store.avatar_url ? (
              <img src={store.avatar_url} alt="" className="w-20 h-20 object-cover shrink-0" />
            ) : (
              <div className="w-20 h-20 bg-ivory/10 flex items-center justify-center shrink-0">
                <StoreIcon size={32} strokeWidth={1} className="text-ivory/50" />
              </div>
            )}
            <div>
              <span className="eyebrow text-ivory/50">KBridge.Store</span>
              <h1 className="display text-[48px] md:text-[72px] mt-2">{store.name}</h1>
              {store.name_ko && <p className="text-ivory/60 mt-1">{store.name_ko}</p>}
              {store.description && <p className="text-sm text-ivory/50 mt-3 max-w-md">{store.description}</p>}
            </div>
          </div>
          <div className="flex items-center gap-6 mt-10 text-sm text-ivory/50">
            {store.category && <span>{store.category}</span>}
            <span>{products?.length ?? 0} бараа</span>
          </div>
        </div>
      </header>

      {/* Products */}
      <section className="container-lux mt-16">
        {products === null ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[3/4] bg-sand" />
                <div className="mt-3 h-3 bg-sand w-1/2" />
                <div className="mt-2 h-4 bg-sand w-3/4" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="border border-dashed border-line py-20 text-center">
            <Package size={32} strokeWidth={1} className="mx-auto mb-4 text-mute" />
            <p className="text-sm text-stone">Бараа байхгүй байна</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-12 md:gap-y-16">
            {products.map(p => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
      </section>
    </div>
  );
}
