'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, useAuth } from '@/lib/auth';

export type Coupon = {
  id: string;
  kind: string;
  title: string;
  amount: number;
  min_order: number;
  expires_at: string | null;
  used_at: string | null;
  created_at: string;
};

/** Amount shown in sign-up promos before the user has an account (keep in sync with SQL welcome_coupon_amount). */
export const WELCOME_COUPON_AMOUNT = 5000;

export const isUsable = (c: Coupon, orderTotal = Infinity) =>
  !c.used_at && (!c.expires_at || new Date(c.expires_at).getTime() > Date.now()) && orderTotal >= c.min_order;

/** The signed-in user's coupons. Claims the welcome coupon on first load (no-op if already given). */
export function useCoupons() {
  const { user } = useAuth();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!supabase || !user) { setCoupons([]); return; }
    setLoading(true);
    const { data, error } = await supabase.rpc('claim_welcome_coupon');
    if (error) {
      // function not installed yet → plain read
      const r = await supabase.from('coupons').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
      setCoupons((r.data as Coupon[]) ?? []);
    } else {
      setCoupons((data as Coupon[]) ?? []);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { reload(); }, [reload]);

  return { coupons, usable: coupons.filter((c) => isUsable(c)), loading, reload };
}

/** Best usable coupon for an order total (largest discount). */
export function bestCoupon(coupons: Coupon[], total: number): Coupon | null {
  return coupons.filter((c) => isUsable(c, total)).sort((a, b) => b.amount - a.amount)[0] ?? null;
}

/** Mark a coupon as used for an order. */
export async function redeemCoupon(couponId: string, orderId: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('redeem_coupon', { p_coupon: couponId, p_order: orderId });
  if (error) { console.error('[redeemCoupon]', error.message); return false; }
  return data === true;
}
