'use client';

import { useState } from 'react';
import { Truck } from 'lucide-react';
import { useT } from '@/lib/tx';
import { updateOrderTracking, type DbOrder } from '@/lib/db';

/** Seller: carrier + tracking number for one order. Saving a number moves the order to "shipping" and notifies the buyer. */
export default function TrackingEditor({ order, onSaved }: { order: DbOrder; onSaved: () => void }) {
  const T = useT().ship;
  const [open, setOpen] = useState(!!order.tracking_number);
  const [carrier, setCarrier] = useState(order.carrier ?? '');
  const [tracking, setTracking] = useState(order.tracking_number ?? '');
  const [state, setState] = useState<'idle' | 'busy' | 'saved' | 'err'>('idle');

  if (order.status === 'cancelled') return null;
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="mt-1.5 text-[11.5px] text-stone hover:text-ink flex items-center gap-1">
        <Truck size={12} /> + {T.add}
      </button>
    );
  }
  const dirty = carrier !== (order.carrier ?? '') || tracking !== (order.tracking_number ?? '');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setState('busy');
        const ok = await updateOrderTracking(order, carrier, tracking);
        setState(ok ? 'saved' : 'err');
        if (ok) onSaved();
      }}
      className="mt-2 flex flex-wrap items-center gap-1.5"
    >
      <Truck size={13} className="text-stone" />
      <input value={carrier} onChange={(e) => { setCarrier(e.target.value); setState('idle'); }} placeholder={T.carrierPh} aria-label={T.carrier} maxLength={40}
        className="h-7 w-36 px-2 border border-line bg-ivory text-[12px] outline-none focus:border-ink" />
      <input value={tracking} onChange={(e) => { setTracking(e.target.value); setState('idle'); }} placeholder={T.tracking} aria-label={T.tracking} maxLength={60}
        className="h-7 w-40 px-2 border border-line bg-ivory text-[12px] tabular-nums outline-none focus:border-ink" />
      {dirty && <button disabled={state === 'busy'} className="h-7 px-3 bg-ink text-ivory text-[11.5px] disabled:opacity-50">{state === 'busy' ? '…' : T.save}</button>}
      {state === 'saved' && !dirty && <span className="text-[11.5px] text-emerald-700">✓ {T.saved}</span>}
      {state === 'err' && <span className="text-[11.5px] text-red-600">!</span>}
    </form>
  );
}
