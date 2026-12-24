'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/auth';
import { authedPost } from '@/lib/push';

export type OrderItem = { productId: string; qty: number; size?: string; color?: string; liveId?: string | null };
export type QuoteLine = {
  i: number; product_id: string | null; name: string | null; price: number | null; qty: number; stock: number | null;
  error: 'GONE' | 'STOCK' | 'OPTION' | null; goods: number; discount: number; shipping: number;
};
export type Quote = { lines: QuoteLine[]; goods: number; discount: number; shipping: number; total: number };

const payload = (items: OrderItem[]) =>
  items.map((l) => ({ product_id: l.productId, qty: l.qty, size: l.size ?? null, color: l.color ?? null, live_id: l.liveId ?? null }));

/** Prices, coupon and delivery fee computed by the database: the same function that places the order. */
export function useQuote(items: OrderItem[], couponId: string | null, on = true) {
  const key = JSON.stringify([payload(items), couponId]);
  const [res, setRes] = useState<{ key: string; quote: Quote | null }>({ key: '', quote: null });
  const [tick, setTick] = useState(0);
  const active = on && items.length > 0;
  useEffect(() => {
    if (!active || !supabase) return;
    let alive = true;
    const sb = supabase, [p_items, p_coupon] = JSON.parse(key);
    const t = setTimeout(async () => {
      const { data, error } = await sb.rpc('quote_order', { p_items, p_coupon });
      if (error) console.error('[quote]', error.message);
      if (alive) setRes({ key, quote: error ? null : (data as Quote) });
    }, 150);
    return () => { alive = false; clearTimeout(t); };
  }, [key, active, tick]);
  const fresh = active && res.key === key;
  return { quote: fresh ? res.quote : null, loading: active && !fresh, failed: fresh && !res.quote, reload: () => { setRes({ key: '', quote: null }); setTick((n) => n + 1); } };
}

export type PlaceError = { code: string; name: string };

/** Creates all orders in one transaction: either every line is ordered or none. */
export async function placeOrder(items: OrderItem[], form: { name: string; phone: string; address: string }, couponId: string | null, expected: number):
Promise<{ ids: string[]; error?: undefined } | { ids?: undefined; error: PlaceError }> {
  if (!supabase) return { error: { code: 'FAIL', name: '' } };
  const { data, error } = await supabase.rpc('place_order', {
    p_items: payload(items), p_name: form.name, p_phone: form.phone, p_address: form.address, p_coupon: couponId, p_expected: expected,
  });
  if (error) {
    console.error('[placeOrder]', error.message);
    const m = error.message.match(/KB:([A-Z]+)(?:\|(.*))?/);
    return { error: { code: m?.[1] ?? 'FAIL', name: m?.[2] ?? '' } };
  }
  const ids = (data as { ids: string[] }).ids;
  void authedPost('/api/orders/notify', { orderIds: ids });
  return { ids };
}

/** "M · Улаан" */
export const optionText = (o: { size?: string | null; color?: string | null }) => [o.size, o.color].filter(Boolean).join(' · ');
