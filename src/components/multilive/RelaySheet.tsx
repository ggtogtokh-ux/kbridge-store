'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useT } from '@/lib/tx';
import { useBackClose } from '@/lib/useBackClose';
import ChannelPicker from './ChannelPicker';
import { liveApi } from './api';

export type RelayState = 'off' | 'starting' | 'sending' | 'error';
const store = {
  get: (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } },
  set: (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

/** Which channels a browser live also goes to. Starts by itself when the live goes on air. */
export function useRelay(sessionId: string | undefined, storeId: string | null | undefined, onAir: boolean) {
  const key = `kb-relay-${storeId ?? ''}`;
  const [ids, setIds] = useState<string[]>([]);
  const [state, setState] = useState<RelayState>('off');
  const [sending, setSending] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const idsRef = useRef<string[]>([]);
  const working = useRef(false);
  const again = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sendRef = useRef(() => {});
  useEffect(() => { const v = store.get(key); idsRef.current = v; setIds(v); }, [key]); // eslint-disable-line react-hooks/set-state-in-effect

  const send = useCallback(async () => {
    if (!sessionId || working.current) return;
    working.current = true; setBusy(true); setError('');
    let sent = '';
    try {
      // the seller may flip another switch while we are talking to the server
      do {
        sent = idsRef.current.join();
        if (sent) setState((s) => (s === 'sending' ? s : 'starting'));
        const { failed } = await liveApi<{ failed: { id: string; error: string }[] }>('relay', 'POST', { id: sessionId, channelIds: idsRef.current });
        setError(failed.map((f) => f.error).join(' · '));
        if (!sent) { setState('off'); setSending([]); }
      } while (sent !== idsRef.current.join());
    } catch (e) {
      const m = (e as Error).message;
      if (m === 'not live') again.current = setTimeout(() => sendRef.current(), 3000); // its first heartbeat is still on the way
      else { setState('error'); setError(m); }
    }
    working.current = false; setBusy(false);
  }, [sessionId]);

  useEffect(() => { sendRef.current = send; }, [send]);
  useEffect(() => { if (!onAir) clearTimeout(again.current); }, [onAir]);

  const change = (v: string[]) => {
    idsRef.current = v; setIds(v); store.set(key, v);
    if (onAir) send();
  };

  // the live must be public before it can be sent on: the first heartbeat needs a moment
  useEffect(() => {
    if (!onAir || !idsRef.current.length) return;
    const t = setTimeout(send, 2500);
    return () => clearTimeout(t);
  }, [onAir, send]);

  const on = ids.length > 0;
  useEffect(() => {
    if (!onAir || !on || !sessionId) return;
    const t = setInterval(async () => {
      if (working.current) return;
      try {
        const r = await liveApi<{ state: RelayState; sending: string[] }>(`relay?id=${sessionId}`);
        if (working.current) return;
        setSending(r.sending);
        setState((s) => (r.state === 'off' && s === 'error' ? s : r.state));
      } catch { /* next time */ }
    }, 8000);
    return () => clearInterval(t);
  }, [onAir, on, sessionId]);

  return { ids, change, state, sending, error, busy, retry: send };
}

export default function RelaySheet({ relay, onAir, onClose }: { relay: ReturnType<typeof useRelay>; onAir: boolean; onClose: () => void }) {
  const M = useT().multi, L = M.relay;
  const close = useBackClose(true, onClose);
  const { ids, state, error } = relay;
  const words = (e: string) => (L.errs as Record<string, string>)[e] ?? e;
  const tone = state === 'sending' ? 'bg-emerald-50 text-emerald-800' : state === 'error' ? 'bg-red-50 text-live' : 'bg-sand text-ink';
  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center text-ink" role="dialog" aria-modal="true" aria-label={L.title}>
      <div className="absolute inset-0 bg-ink/60" onClick={close} />
      <div className="relative w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-ivory rounded-t-2xl sm:rounded-2xl p-5 pb-[max(env(safe-area-inset-bottom),20px)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-[18px] font-bold">{L.title}</p><p className="text-[13px] text-stone mt-0.5 leading-snug">{onAir ? L.subLive : L.sub}</p></div>
          <button onClick={close} aria-label={M.cancel} className="w-10 h-10 -mr-2 -mt-1 flex items-center justify-center shrink-0"><X size={20} /></button>
        </div>
        {onAir && ids.length > 0 && state !== 'off' && (
          <div role="status" className={`rounded-xl px-3.5 py-3 text-[13.5px] leading-snug ${tone}`}>
            <p className="font-semibold">{L.states[state]}</p>
            {state === 'sending' && <p className="mt-0.5">{M.goLiveNote}</p>}
            {state === 'error' && <button type="button" onClick={relay.retry} disabled={relay.busy} className="mt-2 h-9 px-4 rounded-full bg-ink text-ivory text-[13px] font-semibold disabled:opacity-50">{L.retry}</button>}
          </div>
        )}
        {error && <p role="alert" className="text-[13px] text-live break-words">{words(error)}</p>}
        <ChannelPicker on={ids} onChange={relay.change} />
        <p className="text-[12.5px] text-stone leading-snug">{L.note}</p>
      </div>
    </div>
  );
}
