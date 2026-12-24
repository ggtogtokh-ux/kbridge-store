'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { supabase } from '@/lib/auth';
import { fmtPrice } from '@/lib/catalog';
import { ubDay, type SaleRow } from '@/lib/sales';
import { useT } from '@/lib/tx';

type Payout = { id: string; store_id: string; amount: number; paid_on: string; note: string | null };
const today = () => ubDay(new Date());

/** What each store has earned, what was already transferred, what is left (all time, independent of the period above). */
export default function Payouts({ rows, stores, isAdmin }: { rows: SaleRow[]; stores: { id: string; name: string }[]; isAdmin: boolean }) {
  const x = useT();
  const P = x.payout;
  const [list, setList] = useState<Payout[] | null>(null);
  const [form, setForm] = useState({ store: '', amount: '', date: today(), note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('store_payouts').select('*').order('paid_on', { ascending: false }).order('created_at', { ascending: false }).limit(1000);
    setList(error ? null : ((data ?? []) as Payout[]).map((p) => ({ ...p, amount: Number(p.amount) })));
  }, []);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  const lines = useMemo(() => stores.map((s) => {
    const earned = rows.filter((r) => r.o.store_id === s.id).reduce((t, r) => t + r.payout, 0);
    const paid = (list ?? []).filter((p) => p.store_id === s.id).reduce((t, p) => t + p.amount, 0);
    return { ...s, earned, paid, left: earned - paid };
  }).filter((l) => l.earned || l.paid), [rows, stores, list]);

  if (list === null || !lines.length) return null;
  const names = new Map(stores.map((s) => [s.id, s.name]));
  const amount = Number(form.amount);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !form.store || !(amount > 0)) return;
    setBusy(true); setErr('');
    const { error } = await supabase.from('store_payouts').insert({ store_id: form.store, amount, paid_on: form.date || today(), note: form.note.trim() || null });
    setBusy(false);
    if (error) { setErr(`${P.fail} (${error.message})`); return; }
    setForm({ store: '', amount: '', date: today(), note: '' });
    load();
  };
  const del = async (id: string) => {
    if (!supabase || !confirm(P.del)) return;
    const { error } = await supabase.from('store_payouts').delete().eq('id', id);
    if (error) setErr(`${P.fail} (${error.message})`); else load();
  };
  const cell = 'px-3 py-2.5 whitespace-nowrap', num = `${cell} text-right tabular-nums`, field = 'h-10 px-3 border border-line bg-ivory text-[13.5px] outline-none focus:border-ink';

  return (
    <section>
      <h2 className="text-[15px] font-bold mb-2">{P.title} <span className="text-[12.5px] font-normal text-stone">· {P.sub}</span></h2>
      <div className="border border-line rounded-xl bg-paper overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead><tr className="border-b border-line text-stone">
              {[x.sales.cols.store, P.earned, P.paid, P.left].map((h, i) => <th key={h} className={`${i ? num : `${cell} text-left`} font-medium`}>{h}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-line">
              {lines.map((l) => (
                <tr key={l.id} className={isAdmin ? 'cursor-pointer hover:bg-sand/40' : ''} onClick={() => isAdmin && setForm((f) => ({ ...f, store: l.id, amount: l.left > 0 ? String(l.left) : '' }))}>
                  <td className={`${cell} font-medium`}>{l.name}</td><td className={num}>{fmtPrice(l.earned)}</td><td className={num}>{fmtPrice(l.paid)}</td>
                  <td className={`${num} font-bold ${l.left > 0 ? 'text-live' : 'text-emerald-700'}`}>{fmtPrice(l.left)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isAdmin && (
          <form onSubmit={add} className="border-t border-line p-3 grid gap-2 sm:grid-cols-[1fr_130px_150px_1fr_auto]">
            <select required value={form.store} aria-label={x.sales.cols.store} className={field}
              onChange={(e) => { const l = lines.find((v) => v.id === e.target.value); setForm((f) => ({ ...f, store: e.target.value, amount: l && l.left > 0 ? String(l.left) : f.amount })); }}>
              <option value="">{x.sales.cols.store}</option>
              {lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <input required inputMode="numeric" value={form.amount} placeholder={`${P.amount} ₮`} aria-label={P.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value.replace(/\D/g, '').slice(0, 12) }))} className={`${field} tabular-nums`} />
            <input type="date" value={form.date} aria-label={x.sales.from} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className={field} />
            <input value={form.note} maxLength={200} placeholder={P.note} aria-label={P.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} className={field} />
            <button disabled={busy || !form.store || !(amount > 0)} className="h-10 px-4 rounded-full bg-ink text-ivory text-[13px] font-semibold disabled:opacity-40">{P.add}</button>
            <p className="sm:col-span-5 text-[12px] text-stone">{P.hint}</p>
          </form>
        )}
        {err && <p className="px-3 pb-3 text-[12.5px] text-live">{err}</p>}
        {list.length === 0 ? <p className="border-t border-line px-3 py-3 text-[12.5px] text-stone">{P.none}</p> : (
          <ul className="border-t border-line divide-y divide-line">
            {list.slice(0, 20).map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                <span className="tabular-nums text-stone">{p.paid_on}</span><span className="flex-1 min-w-0 truncate">{names.get(p.store_id) ?? '—'}{p.note ? <span className="text-stone"> · {p.note}</span> : ''}</span>
                <b className="tabular-nums whitespace-nowrap">{fmtPrice(p.amount)}</b>
                {isAdmin && <button onClick={() => del(p.id)} aria-label={P.del} className="p-1 text-mute hover:text-live"><Trash2 size={14} /></button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
