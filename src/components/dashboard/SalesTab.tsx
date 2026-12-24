'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/auth';
import { fmtPrice } from '@/lib/catalog';
import type { DbOrder } from '@/lib/db';
import { useT } from '@/lib/tx';
import { optionText } from '@/lib/order';
import Payouts from './Payouts';
import {
  DEFAULT_RATE, fetchPaidOrders, fetchRates, groupBy, paidAt, periodRange, salesXlsx, saveRate, sumUp, toSale, ubDay, ubTime,
  type Period, type Rate,
} from '@/lib/sales';

const PAGE = 50;
const th = 'px-3 py-2.5 text-left font-medium text-stone whitespace-nowrap';
const td = 'px-3 py-2.5 whitespace-nowrap';
const num = 'text-right tabular-nums';

/** Paid orders as a self-calculating sales sheet: sales → QPay fee → commission → amount due to the store. */
export default function SalesTab({ isAdmin, storeId, stores }: { isAdmin: boolean; storeId?: string; stores: { id: string; name: string }[] }) {
  const x = useT();
  const S = x.sales;
  const status = x.status as Record<string, string>;
  const [orders, setOrders] = useState<DbOrder[] | null>(null);
  const [rates, setRates] = useState<Record<string, Rate> | null>({});
  const [err, setErr] = useState('');
  const [period, setPeriod] = useState<Period>('month');
  const [custom, setCustom] = useState<[string, string]>(() => periodRange('month'));
  const [store, setStore] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const load = useCallback(async () => {
    if (!isAdmin && !storeId) { setOrders([]); return; }
    const [o, r] = await Promise.all([fetchPaidOrders(isAdmin ? undefined : storeId), fetchRates()]);
    setOrders(o.rows); setErr(o.error ?? ''); setRates(r);
  }, [isAdmin, storeId]);

  // first load + a new payment / status change shows up by itself
  useEffect(() => {
    load(); // eslint-disable-line react-hooks/set-state-in-effect
    if (!supabase) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const ch = supabase.channel('sales-orders').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
      clearTimeout(t); t = setTimeout(load, 800);
    }).subscribe();
    return () => { clearTimeout(t); ch.unsubscribe(); };
  }, [load]);

  const { rows, refunds, all } = useMemo(() => {
    const names = new Map(stores.map((s) => [s.id, s.name]));
    const [from, to] = period === 'custom' ? custom : periodRange(period);
    const inside = (orders ?? []).filter((o) => {
      const d = ubDay(paidAt(o));
      return (!from || d >= from) && (!to || d <= to) && (!store || o.store_id === store);
    });
    const sale = (o: DbOrder) => toSale(o, names.get(o.store_id ?? '') ?? '—', rates?.[o.store_id ?? ''] ?? DEFAULT_RATE);
    return {
      all: (orders ?? []).filter((o) => o.status !== 'cancelled').map(sale),
      rows: inside.filter((o) => o.status !== 'cancelled').map(sale)
        .sort((a, b) => paidAt(b.o).localeCompare(paidAt(a.o))),
      refunds: inside.filter((o) => o.status === 'cancelled' && o.return_status !== 'refunded'), // money came in, goods won't go out
    };
  }, [orders, rates, period, custom, store, stores]);

  const sum = useMemo(() => sumUp(rows), [rows]);
  const byStore = useMemo(() => groupBy(rows, (r) => r.o.store_id ?? '', (r) => r.store), [rows]);
  const byProduct = useMemo(() => groupBy(rows, (r) => r.o.product_id ?? r.o.product_name ?? '', (r) => r.o.product_name ?? '—'), [rows]);
  // the rate table also lists stores without sales so the % can be set in advance
  const storeLines = useMemo(() => {
    const zero = sumUp([]);
    const rest = store ? [] : stores.filter((s) => !byStore.some((b) => b.key === s.id)).map((s) => ({ key: s.id, name: s.name, ...zero }));
    // the editable % is the store's current one; orders already paid keep the % they were paid with
    return [...byStore, ...rest].map((g) => ({ ...g, rate: rates?.[g.key] ?? DEFAULT_RATE }));
  }, [byStore, stores, rates, store]);

  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(salesXlsx(rows, S.cols, status));
    const [from, to] = period === 'custom' ? custom : periodRange(period);
    a.download = `KBridge_sales_${from || 'all'}${to && to !== from ? `_${to}` : ''}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  const changeRate = async (id: string, r: Rate) => {
    const before = rates;
    setRates({ ...(rates ?? {}), [id]: r }); setErr('');
    const e = await saveRate(id, r);
    if (e) { setRates(before); setErr(`${S.rateErr} (${e})`); }
  };

  const periods: [Period, string][] = [['today', S.today], ['week', S.week], ['month', S.month], ['prev', S.prev], ['all', S.all], ['custom', S.custom]];
  const cards: [string, string, string][] = [
    [S.cols.total, fmtPrice(sum.total), S.nOrders(sum.orders, sum.qty)],
    [S.cols.qpay, `−${fmtPrice(sum.qpay)}`, ''],
    [S.cols.commission, `${isAdmin ? '' : '−'}${fmtPrice(sum.commission)}`, isAdmin ? S.yourIncome : ''],
    [S.cols.payout, fmtPrice(sum.payout), ''],
  ];

  if (orders === null) return <div className="py-20 flex justify-center"><span className="w-7 h-7 border-2 border-line border-t-ink rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2">
        {periods.map(([k, l]) => (
          <button key={k} onClick={() => { setPeriod(k); setLimit(PAGE); }}
            className={`h-9 px-4 rounded-full text-[13px] border ${period === k ? 'bg-ink text-ivory border-ink' : 'border-line'}`}>{l}</button>
        ))}
        {period === 'custom' && ([0, 1] as const).map((i) => (
          <input key={i} type="date" value={custom[i]} aria-label={i ? S.to : S.from}
            onChange={(e) => setCustom((c) => (i ? [c[0], e.target.value] : [e.target.value, c[1]]))}
            className="h-9 px-2 border border-line bg-paper text-[13px]" />
        ))}
        {isAdmin && (
          <select value={store} onChange={(e) => { setStore(e.target.value); setLimit(PAGE); }} aria-label={S.cols.store} className="h-9 px-3 border border-line bg-paper text-[13px] max-w-[200px]">
            <option value="">{S.allStores}</option>
            {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        <span className="flex-1" />
        <button onClick={load} aria-label={S.refresh} className="h-9 w-9 rounded-full border border-line flex items-center justify-center"><RefreshCw size={15} /></button>
        <button onClick={download} disabled={!rows.length} className="h-9 px-4 rounded-full bg-emerald-700 text-ivory text-[13px] font-semibold flex items-center gap-1.5 disabled:opacity-40">
          <Download size={15} /> Excel
        </button>
      </div>

      {err && <p className="text-[13px] text-live">{err}</p>}
      {rates === null && <p className="text-[13px] text-live">{S.needSql}</p>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map(([l, v, s], i) => (
          <div key={l} className={`rounded-xl p-4 border ${i === 3 ? 'bg-ink text-ivory border-ink' : 'bg-paper border-line'}`}>
            <p className="text-[12.5px] opacity-65">{l}</p>
            <p className="text-[19px] md:text-[23px] font-bold tabular-nums mt-1 whitespace-nowrap">{v}</p>
            {s && <p className="text-[12px] opacity-65 mt-0.5">{s}</p>}
          </div>
        ))}
      </div>

      {refunds.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 text-amber-900 text-[13px] p-3">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          {S.refund(refunds.length, fmtPrice(refunds.reduce((t, o) => t + Number(o.total ?? 0), 0)))} {refunds.slice(0, 5).map((o) => o.id.slice(0, 8).toUpperCase()).join(', ')}
        </p>
      )}

      {storeLines.length > 0 && (
        <Block title={S.byStore}>
          <thead><tr className="border-b border-line">
            <th className={th}>{S.cols.store}</th><th className={`${th} text-right`}>{S.cols.orders}</th><th className={`${th} text-right`}>{S.cols.total}</th>
            <th className={`${th} text-right`}>{S.cols.qpay}</th><th className={`${th} text-right`}>{S.cols.commission}</th><th className={`${th} text-right`}>{S.cols.payout}</th>
          </tr></thead>
          <tbody className="divide-y divide-line">
            {storeLines.map((g) => (
              <tr key={g.key}>
                <td className={`${td} font-medium`}>{g.name}</td>
                <td className={`${td} ${num}`}>{g.orders}</td>
                <td className={`${td} ${num}`}>{fmtPrice(g.total)}</td>
                <td className={`${td} ${num}`}>
                  <Pct label={`${g.name} ${S.cols.qpay} %`} value={g.rate.qpay} edit={isAdmin && !!g.key && rates !== null} onSave={(v) => changeRate(g.key, { ...g.rate, qpay: v })} />
                  {fmtPrice(g.qpay)}
                </td>
                <td className={`${td} ${num}`}>
                  <Pct label={`${g.name} ${S.cols.commission} %`} value={g.rate.commission} edit={isAdmin && !!g.key && rates !== null} onSave={(v) => changeRate(g.key, { ...g.rate, commission: v })} />
                  {fmtPrice(g.commission)}
                </td>
                <td className={`${td} ${num} font-bold`}>{fmtPrice(g.payout)}</td>
              </tr>
            ))}
          </tbody>
        </Block>
      )}

      <Payouts rows={all} stores={stores} isAdmin={isAdmin} />

      {rows.length === 0 ? (
        <p className="border border-dashed border-line rounded-xl py-16 text-center text-[13.5px] text-stone">{S.empty}</p>
      ) : (
        <>
          <Block title={S.byProduct}>
            <thead><tr className="border-b border-line">
              <th className={th}>{S.cols.product}</th><th className={`${th} text-right`}>{S.cols.qty}</th><th className={`${th} text-right`}>{S.cols.total}</th>
            </tr></thead>
            <tbody className="divide-y divide-line">
              {byProduct.slice(0, 10).map((g) => (
                <tr key={g.key}><td className={`${td} max-w-[280px] truncate`}>{g.name}</td><td className={`${td} ${num}`}>{g.qty}</td><td className={`${td} ${num}`}>{fmtPrice(g.total)}</td></tr>
              ))}
            </tbody>
          </Block>

          <Block title={`${S.paidOrders} (${rows.length})`}>
            <thead><tr className="border-b border-line">
              <th className={th}>{S.cols.date}</th>{isAdmin && <th className={th}>{S.cols.store}</th>}<th className={th}>{S.cols.product}</th>
              <th className={`${th} text-right`}>{S.cols.qty}</th><th className={`${th} text-right`}>{S.cols.discount}</th><th className={`${th} text-right`}>{S.cols.shipping}</th><th className={`${th} text-right`}>{S.cols.total}</th><th className={`${th} text-right`}>{S.cols.payout}</th>
              <th className={th}>{S.cols.buyer}</th><th className={th}>{S.cols.phone}</th><th className={th}>{S.cols.status}</th>
            </tr></thead>
            <tbody className="divide-y divide-line">
              {rows.slice(0, limit).map((r) => (
                <tr key={r.o.id}>
                  <td className={`${td} tabular-nums`}>{ubTime(paidAt(r.o))}</td>
                  {isAdmin && <td className={td}>{r.store}</td>}
                  <td className={`${td} max-w-[220px] truncate`}>{r.o.product_name ?? '—'}{optionText(r.o) && <span className="text-stone"> · {optionText(r.o)}</span>}</td>
                  <td className={`${td} ${num}`}>{r.qty}</td>
                  <td className={`${td} ${num}`}>{r.o.discount ? `−${fmtPrice(r.o.discount)}` : ''}</td>
                  <td className={`${td} ${num}`}>{r.shipping ? fmtPrice(r.shipping) : ''}</td>
                  <td className={`${td} ${num}`}>{fmtPrice(r.total)}</td>
                  <td className={`${td} ${num} font-semibold`}>{fmtPrice(r.payout)}</td>
                  <td className={td}>{r.o.customer_name ?? '—'}</td>
                  <td className={`${td} tabular-nums`}>{r.o.phone ?? ''}</td>
                  <td className={td}>{status[r.o.status] ?? r.o.status}</td>
                </tr>
              ))}
            </tbody>
          </Block>
          {rows.length > limit && <button onClick={() => setLimit((l) => l + PAGE)} className="w-full h-11 border border-line rounded-xl text-[13px]">{S.more(rows.length - limit)}</button>}
        </>
      )}
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[15px] font-bold mb-2">{title}</h2>
      <div className="overflow-x-auto border border-line rounded-xl bg-paper"><table className="w-full text-[13px]">{children}</table></div>
    </section>
  );
}

/** "8%" — admins can type a new number; saved on Enter / leaving the field. */
function Pct({ label, value, edit, onSave }: { label: string; value: number; edit: boolean; onSave: (v: number) => void }) {
  if (!edit) return <span className="text-stone mr-2">{value}%</span>;
  const commit = (el: HTMLInputElement) => {
    const v = Math.round(Number(el.value.replace(',', '.')) * 100) / 100;
    if (el.value.trim() === '' || !Number.isFinite(v) || v < 0 || v > 100) { el.value = String(value); return; }
    if (v !== value) onSave(v);
  };
  return (
    <span className="mr-2 text-stone">
      <input key={value} defaultValue={value} inputMode="decimal" aria-label={label}
        onBlur={(e) => commit(e.currentTarget)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        className="w-12 h-7 px-1.5 text-right border border-line rounded bg-ivory text-ink outline-none focus:border-ink" />%
    </span>
  );
}
