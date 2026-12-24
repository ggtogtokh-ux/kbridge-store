'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchProductsByIds } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import { fmtPrice, type Product } from '@/lib/catalog';
import { getRecent } from '@/lib/recent';
import { thumbOf } from '@/lib/img';
import { useT } from '@/lib/tx';

/** Products this visitor opened before (kept on the device only). */
export default function RecentlyViewed({ exclude, className = '' }: { exclude?: string; className?: string }) {
  const M = useT().more;
  const [items, setItems] = useState<Product[]>([]);
  useEffect(() => {
    const ids = getRecent().filter((id) => id !== exclude).slice(0, 12);
    if (!ids.length) return;
    let alive = true;
    fetchProductsByIds(ids).then((rows) => {
      if (alive) setItems(rows.map((r) => dbToProduct(r)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)));
    });
    return () => { alive = false; };
  }, [exclude]);
  if (!items.length) return null;
  return (
    <section className={className}>
      <h2 className="text-[15px] font-semibold mb-3">{M.recent}</h2>
      <div className="flex gap-3 overflow-x-auto no-scrollbar">
        {items.map((p) => (
          <Link key={p.id} href={`/shop/${p.id}`} className="w-24 shrink-0">
            <img src={thumbOf(p.img)} alt="" loading="lazy" className="w-24 h-32 object-cover bg-sand rounded-lg" />
            <span className="block text-[12px] mt-1.5 truncate">{p.name}</span>
            <span className="block text-[12.5px] font-semibold tabular-nums">{fmtPrice(p.price)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
