'use client';

import { useEffect, useRef, useState } from 'react';
import type { Product } from '@/lib/catalog';
import ProductCard from './ProductCard';

const STEP = 24;
const shown = new Map<string, number>(); // how far each list was opened, for coming back to it

/** Draws 24 cards and adds more as the visitor scrolls, so hundreds of products stay fast on a phone. */
export default function ProductGrid({ id, items, className, showNew }: { id: string; items: Product[]; className: string; showNew?: boolean }) {
  const [n, setN] = useState(() => shown.get(id) ?? STEP);
  useEffect(() => { shown.set(id, n); }, [id, n]);
  const end = useRef<HTMLDivElement>(null);
  const more = items.length > n;
  useEffect(() => {
    if (!more || !end.current) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setN((v) => v + STEP); }, { rootMargin: '800px' });
    io.observe(end.current);
    return () => io.disconnect();
  }, [more, n]);
  return (
    <>
      <div className={className}>{items.slice(0, n).map((p) => <ProductCard key={p.id} p={p} showNew={showNew} />)}</div>
      {more && <div ref={end} className="h-10" />}
    </>
  );
}
