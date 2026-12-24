'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link2, MoreHorizontal, X } from 'lucide-react';
import { supabase } from '@/lib/auth';
import { useBackClose } from '@/lib/useBackClose';
import Qr from '@/components/ui/Qr';
import { useT } from '@/lib/tx';

/**
 * "Bring people to my live": one tap to Facebook / Messenger / Telegram, a ready text for the places where
 * links are pasted by hand, and the store's permanent link for an Instagram / TikTok profile.
 */
export default function ShareLive({ sessionId, title, storeId, onAir, onClose }: { sessionId: string; title: string; storeId?: string | null; onAir?: boolean; onClose: () => void }) {
  const S = useT().share;
  const close = useBackClose(true, onClose);
  const [done, setDone] = useState('');
  const [store, setStore] = useState('');
  const [phone, setPhone] = useState(false);
  const [native, setNative] = useState(false);
  useEffect(() => {
    setPhone(/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)); // eslint-disable-line react-hooks/set-state-in-effect
    setNative(!!navigator.share);
    if (supabase && storeId) supabase.from('stores').select('name').eq('id', storeId).maybeSingle().then(({ data }) => setStore(data?.name ?? ''));
  }, [storeId]);

  const origin = window.location.origin;
  const url = `${origin}/live/${sessionId}`;
  const bio = storeId ? `${origin}/stores/${storeId}/live` : '';
  const text = S.text(store || 'KBridge', title, !!onAir);
  const e = encodeURIComponent;

  async function copy(what: string, value: string) {
    try { await navigator.clipboard.writeText(value); setDone(what); setTimeout(() => setDone((d) => (d === what ? '' : d)), 2500); }
    catch { window.prompt(S.copyByHand, value); }
  }
  const go = (href: string) => { if (/^https/.test(href)) window.open(href, '_blank', 'noopener'); else window.location.href = href; };
  const apps: { name: string; bg: string; mark: string; run: () => void }[] = [
    // Facebook ignores ready text, so it is copied for pasting above the link
    { name: 'Facebook', bg: '#1877F2', mark: 'f', run: () => { copy('text', text); go(`https://www.facebook.com/sharer/sharer.php?u=${e(url)}`); } },
    ...(phone ? [{ name: 'Messenger', bg: '#0084FF', mark: '✉', run: () => go(`fb-messenger://share/?link=${e(url)}`) }] : []),
    { name: 'Telegram', bg: '#26A5E4', mark: '➤', run: () => go(`https://t.me/share/url?url=${e(url)}&text=${e(text)}`) },
    { name: 'WhatsApp', bg: '#25D366', mark: '✆', run: () => go(`https://wa.me/?text=${e(`${text}\n${url}`)}`) },
  ];
  const row = (id: string, value: string, label: string) => (
    <button type="button" onClick={() => copy(id, value)} className="w-full flex items-center gap-3 rounded-xl border border-line bg-paper pl-3.5 pr-2 py-2 text-left">
      <span className="flex-1 min-w-0"><span className="block text-[13.5px] font-semibold">{label}</span><span className="block text-[12.5px] text-stone truncate">{value}</span></span>
      <span className={`h-9 px-3 rounded-full text-[12.5px] font-semibold flex items-center gap-1 shrink-0 ${done === id ? 'bg-emerald-600 text-ivory' : 'bg-ink text-ivory'}`}>{done === id ? <Check size={14} /> : <Copy size={14} />} {done === id ? S.copied : S.copy}</span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center text-ink" role="dialog" aria-modal="true" aria-label={S.title}>
      <div className="absolute inset-0 bg-ink/60" onClick={close} />
      <div className="relative w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-ivory rounded-t-2xl sm:rounded-2xl p-5 pb-[max(env(safe-area-inset-bottom),20px)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-[18px] font-bold">{S.title}</p><p className="text-[13px] text-stone mt-0.5 leading-snug">{onAir ? (phone ? S.whileLive : S.subLive) : S.before}</p></div>
          <button onClick={close} aria-label={S.close} className="w-10 h-10 -mr-2 -mt-1 flex items-center justify-center shrink-0"><X size={20} /></button>
        </div>

        <div className="flex gap-3 overflow-x-auto no-scrollbar">
          {apps.map((a) => (
            <button key={a.name} type="button" onClick={a.run} className="w-[70px] shrink-0 flex flex-col items-center gap-1.5 text-[12px]">
              <span className="rounded-full text-white text-[24px] font-bold flex items-center justify-center" style={{ background: a.bg, width: 52, height: 52 }}>{a.mark}</span>{a.name}
            </button>
          ))}
          {native && (
            <button type="button" onClick={() => navigator.share({ title, text, url }).catch(() => {})} className="w-[70px] shrink-0 flex flex-col items-center gap-1.5 text-[12px]">
              <span className="rounded-full bg-sand flex items-center justify-center" style={{ width: 52, height: 52 }}><MoreHorizontal size={22} /></span>{S.more}
            </button>
          )}
        </div>
        {done === 'text' && <p role="status" className="text-[13px] text-emerald-700">{S.textCopied}</p>}

        <div className="space-y-2">
          {row('link', url, S.link)}
          {row('text+link', `${text}\n${url}`, S.post)}
        </div>

        {bio && (
          <div className="rounded-xl bg-sand/70 p-3.5 space-y-2">
            <p className="text-[14px] font-bold flex items-center gap-1.5"><Link2 size={16} /> {S.bioTitle}</p>
            <p className="text-[13px] text-stone leading-snug">{S.bioSub}</p>
            {row('bio', bio, S.bio)}
          </div>
        )}

        <details className="text-[13.5px]"><summary className="cursor-pointer py-1 text-stone">{S.qr}</summary><div className="mt-3 flex justify-center"><Qr text={url} /></div></details>
      </div>
    </div>
  );
}
