'use client';

import { useState } from 'react';
import { supabase } from '@/lib/auth';
import { fmtPrice } from '@/lib/catalog';
import { authedPost } from '@/lib/push';
import { useT } from '@/lib/tx';
import type { DbOrder } from '@/lib/db';

/** Seller answers a cancel / return request; the admin (who holds the money) confirms the refund. */
export default function ReturnPanel({ order: o, isAdmin, onDone }: { order: DbOrder; isAdmin: boolean; onDone: () => void }) {
  const R = useT().ret;
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const owes = o.payment_status === 'paid' && (o.return_status === 'approved' || (o.status === 'cancelled' && o.return_status !== 'refunded'));
  if (!o.return_status && !owes) return null;

  const act = async (action: 'approved' | 'rejected' | 'refunded') => {
    if (!supabase) return;
    if (action === 'refunded' && !confirm(R.refundConfirm(fmtPrice(o.total ?? 0)))) return;
    setBusy(true); setErr('');
    const { data, error } = await supabase.rpc('resolve_return', { p_order: o.id, p_action: action, p_note: note || null });
    setBusy(false);
    if (error || data !== true) { if (error) console.error('[return]', error.message); setErr(R.fail); return; }
    void authedPost('/api/orders/return-notify', { orderId: o.id });
    onDone();
  };
  const btn = 'h-8 px-3 rounded-full text-[12px] font-semibold disabled:opacity-40';

  return (
    <div className="mt-2 rounded-lg bg-amber-50 text-amber-950 p-3 text-[12.5px] space-y-2 max-w-lg">
      <p><b>{o.return_status ? R.state[o.return_status] : R.owes}</b>{o.return_reason ? ` — ${o.return_reason}` : ''}</p>
      {o.return_status === 'requested' && (
        <div className="flex flex-wrap gap-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={R.answerPh} aria-label={R.answerPh} className="h-8 px-2 flex-1 min-w-[160px] border border-amber-200 bg-white outline-none" />
          <button disabled={busy} onClick={() => act('approved')} className={`${btn} bg-emerald-700 text-white`}>{R.approve}</button>
          <button disabled={busy} onClick={() => act('rejected')} className={`${btn} border border-amber-300`}>{R.reject}</button>
        </div>
      )}
      {owes && (isAdmin
        ? <button disabled={busy} onClick={() => act('refunded')} className={`${btn} bg-ink text-ivory`}>{R.markRefunded(fmtPrice(o.total ?? 0))}</button>
        : <p className="opacity-70">{R.adminRefunds}</p>)}
      {err && <p className="text-live">{err}</p>}
    </div>
  );
}
