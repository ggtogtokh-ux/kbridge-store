'use client';

import { supabase } from '@/lib/auth';
import type { DbOrder } from '@/lib/db';
import { optionText } from '@/lib/order';
import { makeXlsx, type Cell } from '@/lib/xlsx';

export type Rate = { commission: number; qpay: number };
/** Used until the admin sets the store's own numbers. */
export const DEFAULT_RATE: Rate = { commission: 0, qpay: 1 };

/** Every paid order the signed-in user may see (RLS: seller → own store, admin → all). */
export async function fetchPaidOrders(storeId?: string): Promise<{ rows: DbOrder[]; error: string | null }> {
  if (!supabase) return { rows: [], error: null };
  const rows: DbOrder[] = [], PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from('orders').select('*').eq('payment_status', 'paid')
      .order('created_at', { ascending: false }).order('id').range(from, from + PAGE - 1);
    if (storeId) q = q.eq('store_id', storeId);
    const { data, error } = await q;
    if (error) return { rows, error: error.message };
    rows.push(...((data ?? []) as DbOrder[]));
    if ((data ?? []).length < PAGE) return { rows, error: null };
  }
}

/** null = the table is not installed yet. */
export async function fetchRates(): Promise<Record<string, Rate> | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('store_rates').select('store_id, commission_pct, qpay_pct');
  if (error) return null;
  return Object.fromEntries((data ?? []).map((r) => [r.store_id, { commission: Number(r.commission_pct), qpay: Number(r.qpay_pct) }]));
}

export async function saveRate(storeId: string, r: Rate): Promise<string | null> {
  if (!supabase) return 'no db';
  const { error } = await supabase.from('store_rates')
    .upsert({ store_id: storeId, commission_pct: r.commission, qpay_pct: r.qpay, updated_at: new Date().toISOString() }, { onConflict: 'store_id' });
  return error?.message ?? null;
}

/* ── dates are Ulaanbaatar days (UTC+8, no daylight saving) wherever the browser is ── */
const UB = 8 * 3600e3;
export const paidAt = (o: DbOrder) => o.paid_at || o.created_at;
export const ubDay = (iso: string | number | Date) => new Date(new Date(iso).getTime() + UB).toISOString().slice(0, 10);
export const ubTime = (iso: string) => new Date(new Date(iso).getTime() + UB).toISOString().slice(0, 16).replace('T', ' ');

export type Period = 'today' | 'week' | 'month' | 'prev' | 'all' | 'custom';
export function periodRange(p: Period, now = Date.now()): [string, string] {
  const today = ubDay(now), [y, m] = today.split('-').map(Number);
  const iso = (d: number) => new Date(d).toISOString().slice(0, 10);
  if (p === 'today') return [today, today];
  if (p === 'week') return [ubDay(now - 6 * 86400e3), today];
  if (p === 'month') return [`${today.slice(0, 7)}-01`, today];
  if (p === 'prev') return [iso(Date.UTC(y, m - 2, 1)), iso(Date.UTC(y, m - 1, 0))];
  return ['', ''];
}

export type SaleRow = { o: DbOrder; store: string; rate: Rate; qty: number; shipping: number; total: number; qpay: number; commission: number; payout: number };
export type Sum = { orders: number; qty: number; total: number; qpay: number; commission: number; payout: number };

/** `current` is only used when the order has no rates of its own (paid before the store's % was set). */
export function toSale(o: DbOrder, store: string, current: Rate): SaleRow {
  const rate = { commission: Number(o.commission_pct ?? current.commission), qpay: Number(o.qpay_pct ?? current.qpay) };
  const shipping = o.shipping_fee ?? 0;
  const total = Math.round(Number(o.total ?? (o.unit_price ?? 0) * (o.quantity ?? 1)));
  const qpay = Math.round((total * rate.qpay) / 100), commission = Math.round(((total - shipping) * rate.commission) / 100); // no commission on delivery
  return { o, store, rate, qty: o.quantity ?? 1, shipping, total, qpay, commission, payout: total - qpay - commission };
}
export const sumUp = (rows: SaleRow[]): Sum => rows.reduce((s, r) => ({
  orders: s.orders + 1, qty: s.qty + r.qty, total: s.total + r.total, qpay: s.qpay + r.qpay, commission: s.commission + r.commission, payout: s.payout + r.payout,
}), { orders: 0, qty: 0, total: 0, qpay: 0, commission: 0, payout: 0 });

export function groupBy(rows: SaleRow[], key: (r: SaleRow) => string, name: (r: SaleRow) => string) {
  const m = new Map<string, SaleRow[]>();
  rows.forEach((r) => { const k = key(r); const l = m.get(k); if (l) l.push(r); else m.set(k, [r]); });
  return [...m].map(([k, l]) => ({ key: k, name: name(l[0]), ...sumUp(l) })).sort((a, b) => b.total - a.total);
}

export type SalesWords = {
  title: string; date: string; no: string; store: string; product: string; option: string; qty: string; price: string; discount: string; shipping: string; total: string;
  qpay: string; commission: string; payout: string; buyer: string; phone: string; address: string; status: string; tracking: string; orders: string; sum: string;
};

/** Workbook with live formulas: change a % in the sheet and the money columns follow. */
export function salesXlsx(rows: SaleRow[], w: SalesWords, status: Record<string, string>): Blob {
  const n = rows.length + 1; // last data row in the sheet
  const S = sumUp(rows);
  const sum = (col: string, v: number): Cell => (rows.length ? { f: `SUM(${col}2:${col}${n})`, v } : 0);
  const main: Cell[][] = [
    [w.date, w.no, w.store, w.product, w.option, w.qty, w.price, w.discount, w.shipping, w.total, `${w.qpay} %`, w.qpay, `${w.commission} %`, w.commission, w.payout, w.buyer, w.phone, w.address, w.status, w.tracking],
    ...rows.map((r, i): Cell[] => {
      const k = i + 2;
      return [ubTime(paidAt(r.o)), r.o.id.slice(0, 8).toUpperCase(), r.store, r.o.product_name ?? '', optionText(r.o), r.qty, r.o.unit_price ?? null, r.o.discount || 0, r.shipping, r.total,
        { plain: r.rate.qpay }, { f: `ROUND(J${k}*K${k}/100,0)`, v: r.qpay }, { plain: r.rate.commission }, { f: `ROUND((J${k}-I${k})*M${k}/100,0)`, v: r.commission }, { f: `J${k}-L${k}-N${k}`, v: r.payout },
        r.o.customer_name ?? '', r.o.phone ?? '', r.o.address ?? '', status[r.o.status] ?? r.o.status, [r.o.carrier, r.o.tracking_number].filter(Boolean).join(' ')];
    }),
    [w.sum, null, null, null, null, sum('F', S.qty), null, sum('H', rows.reduce((t, r) => t + (r.o.discount || 0), 0)), sum('I', rows.reduce((t, r) => t + r.shipping, 0)), sum('J', S.total), null, sum('L', S.qpay), null, sum('N', S.commission), sum('O', S.payout), null, null, null, null, null],
  ];
  const ref = `'${w.title.replace(/'/g, "''")}'!`;
  const by = (head: string, col: string, groups: ReturnType<typeof groupBy>): Cell[][] => {
    const m = groups.length + 1;
    // EXACT: "Mist" and "mist" are different products (SUMIF would merge them)
    const si = (c: string, k: number, v: number): Cell => ({ f: `SUMPRODUCT(EXACT(${ref}$${col}$2:$${col}$${n},$A${k})*${ref}$${c}$2:$${c}$${n})`, v });
    const tot = (c: string, v: number): Cell => (groups.length ? { f: `SUM(${c}2:${c}${m})`, v } : 0);
    return [
      [head, w.orders, w.qty, w.total, w.qpay, w.commission, w.payout],
      ...groups.map((g, i): Cell[] => [g.name, g.orders, si('F', i + 2, g.qty), si('J', i + 2, g.total), si('L', i + 2, g.qpay), si('N', i + 2, g.commission), si('O', i + 2, g.payout)]),
      [w.sum, tot('B', S.orders), tot('C', S.qty), tot('D', S.total), tot('E', S.qpay), tot('F', S.commission), tot('G', S.payout)],
    ];
  };
  const small = [28, 12, 10, 14, 14, 14, 20];
  return makeXlsx([
    { name: w.title, total: true, rows: main, widths: [17, 11, 18, 28, 14, 8, 12, 12, 11, 14, 9, 12, 12, 14, 20, 18, 14, 36, 16, 22] },
    { name: w.store, total: true, rows: by(w.store, 'C', groupBy(rows, (r) => r.store, (r) => r.store)), widths: small },
    { name: w.product, total: true, rows: by(w.product, 'D', groupBy(rows, (r) => r.o.product_name ?? '', (r) => r.o.product_name ?? '')), widths: small },
  ]);
}
