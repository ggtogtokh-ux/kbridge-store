'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/auth';

const catalogBrands = [
  'Nike', 'COS', 'Arket', 'Massimo Dutti', 'Zara', 'KBridge Atelier',
  'Mango', 'Uniqlo', 'BeautyMN', 'KBridge Jewelry', 'HomeDecorMN',
];

export default function BrandTicker() {
  const [brands, setBrands] = useState(catalogBrands);

  useEffect(() => {
    if (!supabase) return;
    supabase.from('stores').select('name').order('created_at', { ascending: false }).limit(10)
      .then(({ data }) => {
        if (!data?.length) return;
        const dbNames = (data as { name: string }[]).map(s => s.name);
        const catalogSet = new Set(catalogBrands.map(b => b.toLowerCase()));
        const newOnes = dbNames.filter(n => !catalogSet.has(n.toLowerCase()));
        if (newOnes.length) setBrands([...newOnes, ...catalogBrands]);
      });
  }, []);

  const doubled = [...brands, ...brands];
  return (
    <div className="border-y border-line py-7 overflow-hidden" aria-label="Brands">
      <div className="marquee flex w-max items-center">
        {doubled.map((b, i) => (
          <span key={i} className="flex items-center">
            <span className="display italic text-[26px] text-stone whitespace-nowrap px-10">{b}</span>
            <span className="text-gold text-xs">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
