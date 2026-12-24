'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Eye, Pin, Share2 } from 'lucide-react';
import { supabase, useAuth } from '@/lib/auth';
import type { EncoderState } from '@/lib/channels';
import { fmtPrice, type Product } from '@/lib/catalog';
import { loadLiveItems } from '@/lib/liveItems';
import { thumbOf } from '@/lib/img';
import { useT } from '@/lib/tx';
import VideoPlayer from '@/components/live/VideoPlayer';
import { liveApi } from './api';
import ChannelPicker from './ChannelPicker';
import Connect from './Connect';
import LiveChat from './LiveChat';

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-2xl bg-paper border border-line p-4 md:p-5"><h2 className="text-[16px] font-bold mb-3">{title}</h2>{children}</section>
);
const clock = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((v) => String(v).padStart(2, '0')).join(':');

/** Runs a live filmed with a phone app / OBS and sent to our site plus Facebook, Instagram, TikTok, YouTube. */
export default function ControlRoom({ id }: { id: string }) {
  const x = useT(), M = x.multi;
  const { user, loading } = useAuth();
  const router = useRouter();
  const [st, setSt] = useState<EncoderState | null>(null);
  const [src, setSrc] = useState('');
  const [host, setHost] = useState('KBridge');
  const [on, setOn] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [viewers, setViewers] = useState(0);
  const [items, setItems] = useState<Product[]>([]);
  const [pinned, setPinned] = useState(0);
  const [now, setNow] = useState(0);
  const [ending, setEnding] = useState(false);
  const [shared, setShared] = useState(false);
  const saving = useRef(false);

  useEffect(() => { if (!loading && !user) router.replace(`/login?from=/seller/live/${id}`); }, [loading, user, router, id]);

  const poll = useCallback(async () => {
    try {
      const s = await liveApi<EncoderState>(`encoder?id=${id}`);
      setSt(s); setErr('');
      if (!saving.current) setOn(s.sending);
    } catch (e) { setErr((e as Error).message); }
  }, [id]);
  const status = st?.session.status;
  const open = status === 'live' || status === 'upcoming' || !st;
  const uid = user?.id;
  useEffect(() => {
    if (!uid || !open) return;
    poll(); // eslint-disable-line react-hooks/set-state-in-effect
    const t = setInterval(poll, 5000);
    return () => clearInterval(t);
  }, [uid, open, poll]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const pids = st?.session.product_ids.join(',') ?? '';
  useEffect(() => { if (pids) loadLiveItems(pids.split(',')).then((l) => setItems(pids.split(',').map((i) => l.find((p) => p.id === i)).filter((p): p is Product => !!p))); }, [pids]);
  useEffect(() => {
    if (!supabase || !uid) return;
    supabase.from('live_sessions').select('*').eq('id', id).maybeSingle().then(async ({ data }) => {
      if (!data) return;
      setSrc(data.stream_url ?? ''); setPinned(data.pinned_product_index ?? 0);
      const { data: s } = await supabase!.from('stores').select('name').eq('id', data.store_id).maybeSingle();
      if (s) setHost(s.name);
    });
  }, [id, uid]);

  async function change(next: string[]) {
    const before = on ?? [];
    setOn(next); setBusy(true); saving.current = true; setErr('');
    try {
      const { failed } = await liveApi<{ failed: { id: string; error: string }[] }>('encoder', 'PATCH', { id, channelIds: next });
      if (failed.length) { setOn(next.filter((i) => !failed.some((f) => f.id === i))); setErr(`${M.refused} ${failed[0].error}`); }
    } catch (e) { setOn(before); setErr((e as Error).message); }
    saving.current = false; setBusy(false);
  }
  function pin(i: number) {
    setPinned(i);
    supabase?.from('live_sessions').update({ pinned_product_index: i }).eq('id', id).then(({ error }) => { if (error) setErr(error.message); });
  }
  async function end(action: 'save' | 'discard' | 'cancel') {
    setBusy(true); setErr('');
    try {
      if (action === 'cancel') await liveApi('encoder', 'DELETE', { id }); else await liveApi('end', 'POST', { sessionId: id, action });
      router.replace('/dashboard?tab=live');
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  async function share() {
    const url = `${window.location.origin}/live/${id}`;
    if (navigator.share) navigator.share({ title: st?.session.title, url }).catch(() => {});
    else { try { await navigator.clipboard.writeText(url); setShared(true); setTimeout(() => setShared(false), 1500); } catch { /* blocked */ } }
  }

  if (!st) return <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-6 text-center">{err ? <><p className="text-[14px] text-live">{err}</p><Link href="/dashboard?tab=live" className="underline text-[14px]">Dashboard</Link></> : <span className="w-8 h-8 border-2 border-line border-t-ink rounded-full animate-spin" />}</div>;
  const live = status === 'live';
  if (!open) return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-center px-6">
      <p className="text-[20px] font-bold">{x.live.ended}</p><p className="text-[14px] text-stone max-w-sm">{M.endedSub}</p>
      <Link href="/dashboard?tab=live" className="mt-2 h-12 px-6 rounded-full bg-ink text-ivory text-[14px] font-semibold flex items-center">Dashboard</Link>
    </div>
  );
  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 pt-4 md:pt-10 pb-16 space-y-4">
      <div className="flex items-center gap-2">
        <Link href="/dashboard?tab=live" aria-label="Dashboard" className="w-10 h-10 -ml-2 flex items-center justify-center"><ChevronLeft size={22} /></Link>
        <h1 className="flex-1 min-w-0 text-[19px] font-bold truncate">{st.session.title}</h1>
        <button onClick={share} className="h-10 px-4 rounded-full border border-line text-[13.5px] flex items-center gap-1.5"><Share2 size={15} /> {shared ? '✓' : M.share}</button>
      </div>

      <div role="status" className={`rounded-2xl p-4 flex items-center gap-3 ${st.signal ? 'bg-live text-ivory' : live ? 'bg-amber-100 text-amber-950' : 'bg-ink text-ivory'}`}>
        <span className={`w-3 h-3 rounded-full shrink-0 ${st.signal ? 'bg-ivory animate-pulse' : live ? 'bg-amber-600' : 'bg-ivory/50'}`} />
        <span className="flex-1 min-w-0"><span className="block text-[15.5px] font-bold">{st.signal ? M.onAir : live ? M.lost : M.waiting}</span><span className="block text-[13px] opacity-80">{st.signal ? M.onAirSub(on?.length ?? 0) : live ? M.lostSub : M.waitingSub}</span></span>
        {live && <span className="text-right shrink-0 text-[13px] tabular-nums"><span className="block font-bold">{st.session.signal_at && now ? clock(Math.max(0, Math.floor((now - Date.parse(st.session.signal_at)) / 1000))) : ''}</span><span className="flex items-center gap-1 justify-end"><Eye size={13} /> {viewers}</span></span>}
      </div>
      {err && <p role="alert" className="text-[13.5px] text-live bg-live/10 rounded-xl px-4 py-3 break-words">{err}</p>}

      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
          {live ? (
            <Card title={M.preview}>
              <div className="aspect-[9/16] max-h-[420px] mx-auto rounded-xl overflow-hidden bg-ink">{st.signal && src ? <VideoPlayer src={src} isLive externalMuted /> : null}</div>
              <p className="text-[12.5px] text-stone mt-2">{M.delay}</p>
            </Card>
          ) : st.conn && <Card title={M.step1}><Connect server={st.conn.server} streamKey={st.conn.key} /></Card>}
        </div>
        <div className="space-y-4">
          <Card title={live ? M.channels : M.step2}>
            <ChannelPicker on={on ?? []} onChange={change} busy={busy} />
            <p className="text-[12.5px] text-stone mt-3 leading-relaxed">{M.goLiveNote}</p>
          </Card>
          {live && <Card title={M.chat}><LiveChat sessionId={id} host={host} onViewers={setViewers} /><p className="text-[12.5px] text-stone mt-2">{M.chatNote}</p></Card>}
          {items.length > 0 && (
            <Card title={M.products}>
              <ul className="space-y-1">
                {items.map((p, i) => (
                  <li key={p.id}><button onClick={() => pin(i)} aria-pressed={pinned === i} className={`w-full flex items-center gap-3 p-2 rounded-xl text-left ${pinned === i ? 'bg-sand' : ''}`}>
                    <img src={thumbOf(p.img)} alt="" className="w-11 h-11 rounded-lg object-cover bg-sand shrink-0" />
                    <span className="flex-1 min-w-0"><span className="block text-[14px] truncate">{p.name}</span><span className="block text-[13px] font-semibold tabular-nums">{fmtPrice(p.price)}</span></span>
                    {pinned === i ? <span className="text-[12px] font-semibold flex items-center gap-1"><Pin size={13} /> {M.shown}</span> : <span className="text-[12px] text-stone">{M.show}</span>}
                  </button></li>
                ))}
              </ul>
            </Card>
          )}
          {live && st.conn && <details className="rounded-2xl border border-line p-4"><summary className="text-[14px] font-medium cursor-pointer">{M.step1}</summary><div className="mt-4"><Connect server={st.conn.server} streamKey={st.conn.key} /></div></details>}
        </div>
      </div>

      {ending ? (
        <div className="rounded-2xl border border-live/40 p-4 space-y-2">
          <p className="text-[16px] font-bold">{x.rec.endTitle}</p>
          <button disabled={busy} onClick={() => end('save')} className="w-full h-12 rounded-full bg-ink text-ivory text-[14.5px] font-semibold disabled:opacity-50">{x.rec.save}</button>
          <button disabled={busy} onClick={() => end('discard')} className="w-full h-12 rounded-full border border-line text-[14.5px] disabled:opacity-50">{x.rec.discard}</button>
          <button disabled={busy} onClick={() => setEnding(false)} className="w-full h-11 text-[14px] text-stone">{x.rec.back}</button>
        </div>
      ) : (
        <button disabled={busy} onClick={() => (live ? setEnding(true) : confirm(M.cancelAsk) && end('cancel'))} className={`w-full h-13 min-h-12 rounded-full text-[15px] font-semibold disabled:opacity-50 ${live ? 'bg-live text-ivory' : 'border border-line text-stone'}`}>{live ? x.live.end : M.cancelLive}</button>
      )}
    </div>
  );
}
