'use client';

import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useSavedProducts } from '@/lib/useSavedProducts';
import { useT } from '@/lib/tx';
import ProductCard from '@/components/ui/ProductCard';

/** Everything the visitor marked with ♥, newest first. Works without signing in. */
export default function SavedList() {
  const x = useT(), W = x.wish;
  const { user, loading } = useAuth();
  const { ids, list, failed, retry } = useSavedProducts();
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
          <button onClick={retry} className="mt-4 h-11 px-6 rounded-full bg-ink text-ivory text-[14px] font-semibold">{x.ease.retry}</button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[3/4] bg-sand animate-pulse" />)}</div>
      )}
    </div>
  );
}
