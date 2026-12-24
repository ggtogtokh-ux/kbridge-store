'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Smartphone } from 'lucide-react';
import { qrMatrix } from '@/lib/qr';
import { useT } from '@/lib/tx';

function Row({ label, value, secret }: { label: string; value: string; secret?: boolean }) {
  const M = useT().multi;
  const [ok, setOk] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg bg-sand/70 pl-3 pr-1.5 py-1.5">
      <span className="flex-1 min-w-0"><span className="block text-[11.5px] text-stone">{label}</span><span className="block text-[13px] font-mono truncate">{secret ? `${value.slice(0, 4)}••••••••${value.slice(-4)}` : value}</span></span>
      <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(value); setOk(true); setTimeout(() => setOk(false), 1500); } catch { /* blocked */ } }}
        className="h-9 px-3 rounded-full bg-ivory border border-line text-[12.5px] flex items-center gap-1 shrink-0">{ok ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />} {M.copy}</button>
    </div>
  );
}

function Qr({ text }: { text: string }) {
  const path = useMemo(() => {
    const m = qrMatrix(text);
    return m && { n: m.length, d: m.map((r, y) => r.map((b, x) => (b ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('') };
  }, [text]);
  if (!path) return null;
  return <svg viewBox={`-4 -4 ${path.n + 8} ${path.n + 8}`} className="w-56 h-56 bg-white rounded-xl shrink-0" shapeRendering="crispEdges" role="img" aria-label="QR"><path d={path.d} fill="#000" /></svg>;
}

/** One permanent address per store: set the phone app or OBS up once, reuse it for every live. */
export default function Connect({ server, streamKey }: { server: string; streamKey: string }) {
  const M = useT().multi;
  const [tab, setTab] = useState<'phone' | 'obs'>('phone');
  const url = `${server.replace(/\/+$/, '')}/${streamKey}`;
  const e = encodeURIComponent;
  const larix = `larix://set/v1?conn[][url]=${e(url)}&conn[][name]=KBridge&conn[][mode]=va&conn[][overwrite]=on&enc[vid][res]=1280x720&enc[vid][fps]=30&enc[vid][bitrate]=3500&enc[vid][keyframe]=2&enc[vid][orientation]=portrait`;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {(['phone', 'obs'] as const).map((k) => <button key={k} type="button" onClick={() => setTab(k)} className={`h-11 rounded-full border text-[14px] font-medium ${tab === k ? 'bg-ink text-ivory border-ink' : 'border-line'}`}>{k === 'phone' ? M.phone : M.pc}</button>)}
      </div>
      {tab === 'phone' ? (
        <>
          <ol className="list-decimal pl-4 text-[13.5px] leading-relaxed space-y-1.5">{M.phoneSteps.map((s) => <li key={s}>{s}</li>)}</ol>
          <div className="flex flex-wrap gap-2">
            <a href="https://apps.apple.com/app/larix-broadcaster-live-stream/id1042474385" target="_blank" rel="noopener noreferrer" className="h-10 px-4 rounded-full border border-line text-[13px] flex items-center">Larix · iPhone</a>
            <a href="https://play.google.com/store/apps/details?id=com.wmspanel.larix_broadcaster" target="_blank" rel="noopener noreferrer" className="h-10 px-4 rounded-full border border-line text-[13px] flex items-center">Larix · Android</a>
          </div>
          <div className="hidden md:flex items-center gap-5"><Qr text={larix} /><p className="text-[13.5px] text-stone">{M.qrHint}</p></div>
          <a href={larix} className="md:hidden h-12 rounded-full bg-ink text-ivory text-[14.5px] font-semibold flex items-center justify-center gap-2"><Smartphone size={17} /> {M.setPhone}</a>
          <details className="md:hidden text-[13px]"><summary className="text-stone py-1">{M.otherPhone}</summary><div className="mt-2 flex justify-center"><Qr text={larix} /></div></details>
          <p className="text-[12.5px] text-stone">{M.larixNote}</p>
        </>
      ) : (
        <ol className="list-decimal pl-4 text-[13.5px] leading-relaxed space-y-1.5">{M.obsSteps.map((s) => <li key={s}>{s}</li>)}</ol>
      )}
      <div className="space-y-2">
        <Row label={M.server} value={server} />
        <Row label={M.key} value={streamKey} secret />
        <p className="text-[12px] text-stone">{M.sameKey}</p>
      </div>
    </div>
  );
}
