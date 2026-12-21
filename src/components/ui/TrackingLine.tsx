'use client';

import { useState } from 'react';
import { Truck, Copy, Check } from 'lucide-react';
import { useT } from '@/lib/tx';

/** Buyer-facing "CJ 1234567890 [copy]" line. Renders nothing without a tracking number. */
export default function TrackingLine({ carrier, tracking, className = '' }: { carrier?: string | null; tracking?: string | null; className?: string }) {
  const T = useT().ship;
  const [copied, setCopied] = useState(false);
  if (!tracking) return null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(tracking); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11.5px] text-violet-800 bg-violet-50 rounded px-1.5 py-0.5 max-w-full ${className}`}>
      <Truck size={12} className="shrink-0" />
      <span className="truncate">{carrier ? `${carrier} · ` : ''}<span className="tabular-nums font-medium">{tracking}</span></span>
      <button type="button" onClick={copy} aria-label={T.copy} className="shrink-0">{copied ? <Check size={12} /> : <Copy size={12} />}</button>
    </span>
  );
}
