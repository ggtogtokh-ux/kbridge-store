'use client';

import { useEffect } from 'react';
import { useT } from '@/lib/tx';

/** Something broke on a page: explain and offer a way on, instead of a white screen. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const E = useT().ease;
  useEffect(() => {
    console.error('[page]', error);
    // a new version was published while this tab was open → its old files are gone: load the new one, once
    if (/ChunkLoadError|Loading chunk|Failed to fetch dynamically|module factory/i.test(`${error.name} ${error.message}`)) {
      try {
        if (Date.now() - Number(sessionStorage.getItem('kb-reload') ?? 0) > 60e3) { sessionStorage.setItem('kb-reload', String(Date.now())); window.location.reload(); }
      } catch { /* ignore */ }
    }
  }, [error]);
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
      <p className="text-[20px] font-bold">{E.errTitle}</p>
      <p className="text-[14px] text-stone mt-2 max-w-sm">{E.errSub}</p>
      <div className="mt-6 flex gap-2">
        <button onClick={reset} className="h-12 px-6 rounded-full bg-ink text-ivory text-[14px] font-semibold">{E.retry}</button>
        {/* a full load on purpose: the app itself may be broken */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="h-12 px-6 rounded-full border border-line text-[14px] flex items-center">{E.home}</a>
      </div>
    </div>
  );
}
