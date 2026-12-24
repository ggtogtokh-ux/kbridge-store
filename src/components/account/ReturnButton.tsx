'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '@/lib/auth';
import { authedPost } from '@/lib/push';
import { useT } from '@/lib/tx';
import type { DbOrder } from '@/lib/db';

const WEEK = 7 * 86400e3;
// module-level so render stays pure
const recent = (iso?: string | null) => !iso || Date.now() - new Date(iso).getTime() < WEEK;

/** Buyer: ask to cancel (not shipped yet) or return (7 days after delivery) a paid order, and see the answer. */
export default function ReturnButton({ order: o, onChanged }: { order: DbOrder; onChanged: (o: DbOrder) => void }) {
  const R = useT().ret;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (o.return_status) {
    return (
      <span className={`inline-block text-[11.5px] rounded px-1.5 py-0.5 ${o.return_status === 'rejected' ? 'bg-sand text-stone' : 'bg-amber-50 text-amber-900'}`}>
        {R.state[o.return_status]}{o.return_note ? `: ${o.return_note}` : ''}
      </span>
    );
  }
  const early = o.status === 'confirmed';
  if (o.payment_status !== 'paid' || !(early || o.status === 'shipping' || (o.status === 'delivered' && recent(o.delivered_at)))) return null;

  const send = async () => {
    if (!supabase || !reason.trim()) return;
    setBusy(true); setErr('');
    const { data, error } = await supabase.rpc('request_return', { p_order: o.id, p_reason: reason });
    setBusy(false);
    if (error || data !== true) { if (error) console.error('[return]', error.message); setErr(R.fail); return; }
    void authedPost('/api/orders/return-notify', { orderId: o.id });
    setOpen(false);
    onChanged({ ...o, return_status: 'requested', return_reason: reason });
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="h-7 px-2.5 rounded-full text-[11.5px] text-stone underline underline-offset-4">{early ? R.cancel : R.ret}</button>
      {open && (
        <div className="fixed inset-0 z-[120] bg-ink/50 flex items-end sm:items-center justify-center" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" className="bg-ivory w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 pb-[calc(20px+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><p className="text-[16px] font-bold">{early ? R.cancel : R.ret}</p><button onClick={() => setOpen(false)} aria-label="close"><X size={20} /></button></div>
            <p className="text-[13px] text-stone mt-1">{o.product_name}</p>
            <div className="flex flex-wrap gap-2 mt-4">
              {R.reasons.map((r) => <button key={r} onClick={() => setReason(r)} className={`h-9 px-3 rounded-full border text-[13px] ${reason === r ? 'bg-ink text-ivory border-ink' : 'border-line'}`}>{r}</button>)}
            </div>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} placeholder={R.reasonPh} className="mt-3 w-full p-3 rounded-xl border border-line bg-paper text-[14px] outline-none focus:border-ink resize-none" />
            <p className="text-[12px] text-stone mt-2">{R.note}</p>
            {err && <p className="text-[12.5px] text-live mt-2">{err}</p>}
            <button onClick={send} disabled={busy || !reason.trim()} className="mt-4 w-full h-12 rounded-full bg-ink text-ivory text-[14px] font-semibold disabled:opacity-40">{busy ? '…' : R.send}</button>
          </div>
        </div>
      )}
    </>
  );
}
