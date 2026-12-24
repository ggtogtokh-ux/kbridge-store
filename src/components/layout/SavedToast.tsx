'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, ChevronRight } from 'lucide-react';
import { useT } from '@/lib/tx';

/** After tapping ♥: says it worked and leads to the saved list. */
export default function SavedToast() {
  const W = useT().wish;
  const path = usePathname();
  const [n, setN] = useState(0);
  useEffect(() => {
    const on = () => setN((v) => v + 1);
    window.addEventListener('kb-saved', on);
    return () => window.removeEventListener('kb-saved', on);
  }, []);
  useEffect(() => { if (!n) return; const t = setTimeout(() => setN(0), 3500); return () => clearTimeout(t); }, [n]);
  if (!n || path === '/wishlist') return null;
  return (
    <Link href="/wishlist" onClick={() => setN(0)} role="status"
      className="fixed left-1/2 -translate-x-1/2 bottom-[calc(130px+env(safe-area-inset-bottom))] lg:bottom-8 z-[60] h-12 pl-4 pr-3 rounded-full bg-ink text-ivory shadow-xl flex items-center gap-2 text-[14px] whitespace-nowrap fade-up">
      <Heart size={16} className="fill-live text-live" /> {W.saved} <span className="font-semibold underline underline-offset-4 ml-1">{W.see}</span><ChevronRight size={16} />
    </Link>
  );
}
