'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/auth';

export default function BrandTicker() {
  const [brands, setBrands] = useState<string[]>([]);

  useEffect(() => {
    if (!supabase) return;
    supabase.from('stores').select('name').order('created_at', { ascending: false }).limit(10)
      .then(({ data }) => {
        if (data?.length) setBrands((data as { name: string }[]).map((st) => st.name));
      });
  }, []);

  if (brands.length === 0) return null;
  const doubled = [...brands, ...brands, ...brands];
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
