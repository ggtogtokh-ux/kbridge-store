'use client';

import Link from 'next/link';
import { Gift, ChevronRight } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { fmtPrice } from '@/lib/catalog';
import { WELCOME_COUPON_AMOUNT } from '@/lib/coupons';
import { useT } from '@/lib/tx';

/** Grip-style yellow sign-up incentive. Hidden for signed-in users. */
export default function SignupPromo({ variant = 'card', className = '' }: { variant?: 'card' | 'bar'; className?: string }) {
  const { user, loading } = useAuth();
  const C = useT().coupon;
  if (loading || user) return null;
  const amount = fmtPrice(WELCOME_COUPON_AMOUNT);
  const href = `/login?from=${typeof window !== 'undefined' ? encodeURIComponent(window.location.pathname) : '/'}`;

  if (variant === 'bar') {
    return (
      <Link href={href} className={`flex items-center justify-center gap-2 h-12 bg-[#FEE500] text-ink text-[14px] font-semibold ${className}`}>
        <Gift size={18} /> {C.bannerTitle(amount)}
      </Link>
    );
  }
  return (
    <Link href={href} className={`flex items-center gap-3 rounded-2xl bg-[#FEE500] text-ink p-4 active:scale-[0.99] transition-transform ${className}`}>
      <span className="w-11 h-11 rounded-full bg-ink text-[#FEE500] flex items-center justify-center shrink-0"><Gift size={20} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-bold leading-tight">{C.bannerTitle(amount)}</span>
        <span className="block text-[12.5px] text-ink/70 mt-0.5">{C.bannerSub}</span>
      </span>
      <span className="shrink-0 h-9 px-3.5 rounded-full bg-ink text-ivory text-[12.5px] font-semibold flex items-center gap-0.5">{C.join} <ChevronRight size={14} /></span>
    </Link>
  );
}
