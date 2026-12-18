'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Ticket, Check } from 'lucide-react';
import { fmtPrice } from '@/lib/catalog';
import { isUsable, bestCoupon, WELCOME_COUPON_AMOUNT, type Coupon } from '@/lib/coupons';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/tx';

/**
 * Coupon selector for checkout. Auto-selects the best usable coupon.
 * Logged-out users see a sign-up promo instead.
 */
export default function CouponPicker({ coupons, total, value, onChange }: {
  coupons: Coupon[]; total: number; value: string | null; onChange: (id: string | null) => void;
}) {
  const { user } = useAuth();
  const C = useT().coupon;
  const usable = coupons.filter((c) => isUsable(c, total));

  // pick the best coupon by default; drop selection if it becomes unusable
  useEffect(() => {
    if (value && !usable.some((c) => c.id === value)) onChange(null);
    if (value === null && usable.length) onChange(bestCoupon(usable, total)?.id ?? null);
  }, [usable.length, total]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) {
    return (
      <Link href={`/login?from=${typeof window !== 'undefined' ? encodeURIComponent(window.location.pathname) : '/'}`}
        className="flex items-center gap-3 rounded-xl bg-[#FEE500] text-ink p-3">
        <Ticket size={20} className="shrink-0" />
        <span className="flex-1 text-[13px] font-semibold">{C.bannerTitle(fmtPrice(WELCOME_COUPON_AMOUNT))}</span>
        <span className="text-[12px] underline underline-offset-2">{C.join}</span>
      </Link>
    );
  }
  if (usable.length === 0) return null;

  return (
    <div className="rounded-xl border border-line overflow-hidden">
      <p className="px-3 py-2 text-[12px] font-semibold bg-sand/60 flex items-center gap-1.5"><Ticket size={14} /> {C.use}</p>
      {usable.map((c) => (
        <button key={c.id} type="button" onClick={() => onChange(c.id)} className="w-full flex items-center gap-3 px-3 py-2.5 border-t border-line text-left">
          <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${value === c.id ? 'bg-live border-live text-ivory' : 'border-line'}`}>
            {value === c.id && <Check size={12} />}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[13.5px] font-semibold text-live">{C.off(fmtPrice(c.amount))}</span>
            <span className="block text-[11.5px] text-stone truncate">
              {c.kind === 'welcome' ? C.welcome : c.title}
              {c.expires_at && ` · ${C.until(new Date(c.expires_at).toLocaleDateString())}`}
            </span>
          </span>
        </button>
      ))}
      <button type="button" onClick={() => onChange(null)} className="w-full flex items-center gap-3 px-3 py-2.5 border-t border-line text-left">
        <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${value === null ? 'bg-ink border-ink text-ivory' : 'border-line'}`}>
          {value === null && <Check size={12} />}
        </span>
        <span className="text-[13px] text-stone">{C.noCoupon}</span>
      </button>
    </div>
  );
}
