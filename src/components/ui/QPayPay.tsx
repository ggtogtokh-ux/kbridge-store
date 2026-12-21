'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/auth';
import { fmtPrice } from '@/lib/catalog';
import { useT } from '@/lib/tx';

type Invoice = {
  senderNo: string; amount: number; invoice_id: string; qr_image: string; qr_text: string;
  shortUrl?: string | null; urls: { name: string; description: string; logo: string; link: string }[];
};

async function authed(body: unknown): Promise<RequestInit> {
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  };
}

const POLL_MS = 3000;
const POLL_FOR_MS = 10 * 60 * 1000;

/**
 * Creates a QPay invoice for the given orders (amount computed on the server),
 * shows the QR + bank-app buttons, and polls until the payment is verified.
 */
export default function QPayPay({ orderIds, onPaid, onLater }: { orderIds: string[]; onPaid: () => void; onLater?: () => void }) {
  const P = useT().pay;
  const [inv, setInv] = useState<Invoice | null>(null);
  const [state, setState] = useState<'creating' | 'waiting' | 'paid' | 'error' | 'timeout'>('creating');
  const [err, setErr] = useState('');
  const [checking, setChecking] = useState(false);
  const [hint, setHint] = useState('');
  const started = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const key = orderIds.join(',');

  const stop = () => { if (timer.current) { clearInterval(timer.current); timer.current = null; } };

  const check = useCallback(async (manual = false) => {
    if (!inv) return;
    if (manual) { setChecking(true); setHint(''); }
    try {
      const res = await fetch('/api/checkout/qpay/check', await authed({ senderNo: inv.senderNo }));
      const j = await res.json().catch(() => ({}));
      if (j.paid) { stop(); setState('paid'); onPaid(); return; }
      if (manual) setHint(P.notYet);
    } catch { /* network blip — keep polling */ }
    finally { if (manual) setChecking(false); }
    if (!manual && Date.now() - started.current > POLL_FOR_MS) { stop(); setState('timeout'); }
  }, [inv, onPaid, P.notYet]);

  const create = useCallback(async () => {
    setState('creating'); setErr(''); setInv(null);
    try {
      const res = await fetch('/api/checkout/qpay', await authed({ orderIds }));
      const j = await res.json().catch(() => ({}));
      if (res.status === 401) { setErr(P.login); setState('error'); return; }
      if (!res.ok) { setErr(j.error ?? P.fail); setState('error'); return; }
      if (j.paid) { setState('paid'); onPaid(); return; } // fully covered by coupon
      setInv(j); setState('waiting'); started.current = Date.now();
    } catch (e) {
      setErr(e instanceof Error ? e.message : P.fail); setState('error');
    }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { create(); return stop; }, [create]);

  useEffect(() => {
    if (state !== 'waiting' || !inv) return;
    stop();
    timer.current = setInterval(() => check(false), POLL_MS);
    // re-check right away when the buyer comes back from the bank app
    const onVis = () => { if (document.visibilityState === 'visible') check(false); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stop(); document.removeEventListener('visibilitychange', onVis); };
  }, [state, inv, check]);

  if (state === 'paid') {
    return (
      <div className="flex flex-col items-center text-center gap-3 py-8">
        <CheckCircle2 size={56} className="text-emerald-500" strokeWidth={1.5} />
        <p className="text-[18px] font-bold">{P.paid}</p>
        <p className="text-[13px] text-stone">{P.paidSub}</p>
      </div>
    );
  }

  if (state === 'creating') {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-stone text-[13px]">
        <span className="w-8 h-8 border-2 border-line border-t-ink rounded-full animate-spin" /> {P.creating}
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="flex flex-col items-center text-center gap-4 py-8">
        <p className="text-[14px] font-semibold text-live">{P.fail}</p>
        {err && <p className="text-[12px] text-stone break-words max-w-xs">{err}</p>}
        <button onClick={create} className="h-11 px-6 rounded-full bg-ink text-ivory text-[13px] flex items-center gap-2"><RefreshCw size={14} /> {P.retry}</button>
        {onLater && <button onClick={onLater} className="text-[12.5px] text-stone underline underline-offset-4">{P.later}</button>}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-[13px] text-stone text-center">{P.scan}</p>
      {inv && (
        <div className="rounded-2xl border border-line p-3 bg-white">
          <img src={`data:image/png;base64,${inv.qr_image}`} alt="QPay QR" className="w-56 h-56 object-contain" />
        </div>
      )}
      {inv && <p className="text-[22px] font-bold tabular-nums">{fmtPrice(inv.amount)}</p>}
      {state === 'timeout'
        ? <p className="text-[12.5px] text-live text-center">{P.expired}</p>
        : <p className="flex items-center gap-2 text-[12.5px] text-stone"><span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" /> {P.waiting}</p>}

      {inv && inv.urls.length > 0 && (
        <div className="w-full">
          <p className="text-[11px] tracking-[0.15em] uppercase text-stone text-center mb-2">{P.openBank}</p>
          <div className="grid grid-cols-4 gap-2">
            {inv.urls.map((u) => (
              <a key={u.name + u.link} href={u.link} className="flex flex-col items-center gap-1 rounded-xl border border-line p-2 active:bg-sand">
                <img src={u.logo} alt="" className="w-9 h-9 rounded-lg object-contain" />
                <span className="text-[9.5px] text-stone text-center leading-tight line-clamp-2">{u.description || u.name}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="w-full flex flex-col items-center gap-2 pt-1">
        <button
          onClick={() => check(true)}
          disabled={checking}
          className="w-full h-12 rounded-xl bg-ink text-ivory text-[14px] font-semibold disabled:opacity-60"
        >
          {checking ? P.checking : P.check}
        </button>
        {hint && <p className="text-[12px] text-stone">{hint}</p>}
        {onLater && <button onClick={onLater} className="text-[12.5px] text-stone underline underline-offset-4">{P.later}</button>}
      </div>
    </div>
  );
}
