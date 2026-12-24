'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Copy, Check } from 'lucide-react';
import { externalUrl, inAppBrowser } from '@/lib/inApp';
import { useT } from '@/lib/tx';

/** Shown on the login page inside Facebook / Instagram: how to continue in a real browser. */
export default function OpenOutside() {
  const E = useT().ease;
  const [os, setOs] = useState<'android' | 'ios' | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { setOs(inAppBrowser()); }, []); // eslint-disable-line react-hooks/set-state-in-effect
  if (!os) return null;
  return (
    <div className="mb-8 rounded-xl border border-ink bg-paper p-4">
      <p className="text-[15px] font-bold">{E.outTitle}</p>
      <p className="text-[13.5px] text-stone mt-1 leading-relaxed">{os === 'android' ? E.outAndroid : E.outIos}</p>
      {os === 'android' ? (
        <a href={externalUrl(window.location.href)} className="mt-3 h-12 rounded-full bg-ink text-ivory text-[14px] font-semibold flex items-center justify-center gap-2"><ExternalLink size={16} /> {E.outOpen}</a>
      ) : (
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(window.location.href); setCopied(true); } catch { /* blocked */ } }}
          className="mt-3 w-full h-12 rounded-full bg-ink text-ivory text-[14px] font-semibold flex items-center justify-center gap-2">{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? E.copied : E.copy}</button>
      )}
    </div>
  );
}
