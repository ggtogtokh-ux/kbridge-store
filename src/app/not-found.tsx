'use client';

import Link from 'next/link';
import { useT } from '@/lib/tx';

export default function NotFound() {
  const x = useT();
  return (
    <main className="min-h-screen flex items-center justify-center bg-ivory pt-[var(--nav-h)]">
      <div className="text-center px-6 max-w-md">
        <p className="display text-[120px] md:text-[160px] leading-none text-line select-none">404</p>
        <h1 className="display text-[32px] md:text-[44px] mt-4">{x.notFound.title}</h1>
        <p className="text-sm text-stone mt-4 leading-relaxed">
          {x.notFound.sub}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-10">
          <Link href="/" className="btn btn-ink h-12 px-8">{x.common.home}</Link>
          <Link href="/shop" className="btn btn-line h-12 px-8">{x.common.browseShop}</Link>
        </div>
      </div>
    </main>
  );
}
