'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { fetchProductsByIds } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import type { Product } from '@/lib/catalog';
import { useWishlist } from '@/lib/wishlist';
import { useT } from '@/lib/tx';
import ProductCard from '@/components/ui/ProductCard';

const GROUP = 80; // long URLs fail, so ask for the products in groups

/** Everything the visitor marked with ♥, newest first. Works without signing in. */
export default function SavedList() {
  const x = useT(), W = x.wish;
  const { user, loading } = useAuth();
  const ids = useWishlist();
  const [found, setFound] = useState<Map<string, Product> | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const missing = ids?.filter((id) => !found?.has(id)).join(',') ?? '';

  useEffect(() => {
    if (!missing) return;
    const want = missing.split(',');
    let alive = true;
    Promise.all(Array.from({ length: Math.ceil(want.length / GROUP) }, (_, i) => fetchProductsByIds(want.slice(i * GROUP, (i + 1) * GROUP)))).then((parts) => {
      if (!alive) return;
      const rows = parts.flat();
      setFailed(!rows.length);
      if (rows.length) setFound((m) => new Map([...(m ?? []), ...rows.map((r) => [r.id, dbToProduct(r)] as const)]));
    });
    return () => { alive = false; };
  }, [missing, tries]);

  const list = [...(ids ?? [])].reverse().map((id) => found?.get(id)).filter((p): p is Product => !!p);
  return (
    <div className="container-lux pt-4 md:pt-12 pb-16 min-h-[60vh]">
      <h1 className="text-[24px] md:text-[32px] font-bold flex items-center gap-2">{W.title} {list.length > 0 && <span className="text-[15px] font-normal text-stone tabular-nums">{list.length}</span>}</h1>
      {!loading && !user && !!ids?.length && (
        <p className="mt-2 text-[13.5px] text-stone">{W.loginHint} <Link href="/login?from=/wishlist" className="text-ink font-semibold underline underline-offset-4">{W.login}</Link></p>
      )}
      {ids && !ids.length ? (
        <div className="py-20 text-center">
          <Heart size={40} strokeWidth={1} className="mx-auto text-mute" />
          <p className="mt-4 text-[15px]">{W.empty}</p>
          <p className="mt-1 text-[13.5px] text-stone">{W.emptySub}</p>
          <Link href="/" className="mt-6 inline-flex h-12 px-7 items-center rounded-full bg-ink text-ivory text-[14.5px] font-semibold">{x.common.browse}</Link>
        </div>
      ) : list.length ? (
        <div className="mt-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-7">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      ) : failed ? (
        <div className="py-16 text-center">
          <p className="text-[14px] text-stone">{x.ease.loadFail}</p>
          <button onClick={() => { setFailed(false); setTries((n) => n + 1); }} className="mt-4 h-11 px-6 rounded-full bg-ink text-ivory text-[14px] font-semibold">{x.ease.retry}</button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[3/4] bg-sand animate-pulse" />)}</div>
      )}
    </div>
  );
}
