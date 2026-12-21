'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, BellOff, Smartphone, Share, X, Check } from 'lucide-react';
import { useT } from '@/lib/tx';
import {
  authedPost, canPromptInstall, enablePush, getPushState, isIos, isStandalone, onInstallChange, promptInstall, type PushState,
} from '@/lib/push';

/* ── "Install as an app" ─────────────────────────────────────────────── */

function useInstallable() {
  const [s, setS] = useState<{ show: boolean; ios: boolean; prompt: boolean }>({ show: false, ios: false, prompt: false });
  useEffect(() => {
    const upd = () => {
      if (isStandalone()) return setS({ show: false, ios: false, prompt: false });
      const prompt = canPromptInstall(), ios = isIos();
      setS({ show: prompt || ios, ios, prompt });
    };
    upd();
    return onInstallChange(upd);
  }, []);
  return s;
}

function IosSteps({ onClose }: { onClose: () => void }) {
  const P = useT().pwa;
  return (
    <div className="fixed inset-0 z-[120] bg-ink/50 flex items-end justify-center" onClick={onClose}>
      <div className="bg-ivory w-full max-w-md rounded-t-2xl p-5 pb-[calc(20px+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <img src="/icons/icon-192.png" alt="" className="w-12 h-12 rounded-xl" />
          <p className="text-[16px] font-bold flex-1">{P.iosTitle}</p>
          <button onClick={onClose} aria-label="close"><X size={20} /></button>
        </div>
        <p className="text-[14px] text-stone mt-4 leading-relaxed flex gap-2">
          <Share size={18} className="shrink-0 mt-0.5 text-sky-600" /> {P.iosSteps}
        </p>
        <button onClick={onClose} className="mt-5 w-full h-11 rounded-full bg-ink text-ivory text-[14px] font-semibold">{P.ok}</button>
      </div>
    </div>
  );
}

/** Card for the profile page. Hidden when already installed or the browser can't install. */
export function InstallCard() {
  const P = useT().pwa;
  const { show, ios } = useInstallable();
  const [steps, setSteps] = useState(false);
  if (!show) return null;
  return (
    <>
      <button
        onClick={() => (ios ? setSteps(true) : promptInstall())}
        className="w-full bg-paper rounded-2xl p-4 flex items-center gap-3 text-left active:scale-[0.99] transition-transform"
      >
        <img src="/icons/icon-192.png" alt="" className="w-10 h-10 rounded-xl shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-semibold">{P.install}</span>
          <span className="block text-[12px] text-stone">{P.installSub}</span>
        </span>
        <span className="h-8 px-3.5 rounded-full bg-ink text-ivory text-[12.5px] font-semibold flex items-center gap-1"><Smartphone size={13} /> {P.installBtn}</span>
      </button>
      {steps && <IosSteps onClose={() => setSteps(false)} />}
    </>
  );
}

/** Slim one-time banner on the home feed (phones only, dismissible). */
export function InstallBanner() {
  const P = useT().pwa;
  const { show, ios } = useInstallable();
  const [hidden, setHidden] = useState(true);
  const [steps, setSteps] = useState(false);
  useEffect(() => {
    let h = true;
    try { h = localStorage.getItem('kb-install-dismissed') === '1'; } catch { /* storage blocked */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(h);
  }, []);
  const dismiss = () => { setHidden(true); try { localStorage.setItem('kb-install-dismissed', '1'); } catch { /* ignore */ } };
  if (!show || hidden) return null;
  return (
    <>
      <div className="lg:hidden flex items-center gap-3 rounded-2xl bg-ink text-ivory p-3">
        <img src="/icons/icon-192.png" alt="" className="w-9 h-9 rounded-lg shrink-0 ring-1 ring-ivory/20" />
        <span className="flex-1 min-w-0">
          <span className="block text-[13.5px] font-semibold leading-tight">{P.install}</span>
          <span className="block text-[11.5px] text-ivory/60 truncate">{P.installSub}</span>
        </span>
        <button onClick={() => (ios ? setSteps(true) : promptInstall())} className="h-8 px-3 rounded-full bg-ivory text-ink text-[12px] font-semibold shrink-0">{P.installBtn}</button>
        <button onClick={dismiss} aria-label={P.later} className="text-ivory/50 shrink-0"><X size={16} /></button>
      </div>
      {steps && <IosSteps onClose={() => { setSteps(false); dismiss(); }} />}
    </>
  );
}

/* ── Push notifications ──────────────────────────────────────────────── */

export function usePushState() {
  const [state, setState] = useState<PushState | null>(null);
  useEffect(() => { getPushState().then(setState).catch(() => setState('unsupported')); }, []);
  return [state, setState] as const;
}

/** Card: turn notifications on for this device. `seller` changes the subtitle. */
export function PushCard({ seller = false, className = '' }: { seller?: boolean; className?: string }) {
  const N = useT().push;
  const [state, setState] = usePushState();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (state === null || state === 'unsupported') return null;

  const turnOn = async () => {
    setBusy(true); setMsg('');
    const r = await enablePush();
    setBusy(false);
    if (r === 'login') return setMsg(N.login);
    if (r === 'error') return setMsg(N.failed);
    setState(r);
  };
  const test = async () => {
    setBusy(true);
    await authedPost('/api/push/test', {});
    setBusy(false); setMsg(N.testSent);
  };

  return (
    <div className={`bg-paper rounded-2xl p-4 ${className}`}>
      <div className="flex items-center gap-3">
        <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${state === 'on' ? 'bg-emerald-50 text-emerald-700' : 'bg-gold/15'}`}>
          {state === 'denied' ? <BellOff size={18} /> : state === 'on' ? <Check size={18} /> : <Bell size={18} />}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-semibold">{state === 'on' ? N.on : N.title}</span>
          <span className="block text-[12px] text-stone">
            {state === 'denied' ? N.blocked : state === 'ios-install' ? N.iosInstall : seller ? N.sellerSub : N.sub}
          </span>
        </span>
        {state === 'default' && (
          <button onClick={turnOn} disabled={busy} className="h-8 px-3.5 rounded-full bg-ink text-ivory text-[12.5px] font-semibold shrink-0 disabled:opacity-50">
            {busy ? '…' : N.enable}
          </button>
        )}
        {state === 'on' && (
          <button onClick={test} disabled={busy} className="h-8 px-3 rounded-full bg-sand text-[12px] shrink-0 disabled:opacity-50">{N.test}</button>
        )}
      </div>
      {msg && (
        <p className="text-[12px] text-stone mt-2">
          {msg === N.login ? <Link href="/login?from=/account" className="underline">{msg}</Link> : msg}
        </p>
      )}
    </div>
  );
}
