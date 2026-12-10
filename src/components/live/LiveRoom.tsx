'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, Heart, Share2, Send, ChevronLeft, Bell, Play, Volume2, VolumeX, Maximize2, Square, Trash2, Pin, X } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { fmtPrice, fmtSchedule, fmtViewers, type LiveSession, type Product } from '@/lib/catalog';
import LiveBadge from '@/components/ui/LiveBadge';
import VideoPlayer from './VideoPlayer';
import { useI18n } from '@/lib/i18n';
import { useAuth, supabase } from '@/lib/auth';
import { useRouter } from 'next/navigation';

type Msg = { id: number; user: string; text: string; kind?: 'order' | 'host' };

export default function LiveRoom({ live, items, others }: { live: LiveSession; items: Product[]; others: LiveSession[] }) {
  const { add } = useCart();
  const { d, pick } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const canManage = user && (user.role === 'admin' || user.role === 'seller');
  const t = d.room;
  const title = pick(live.title);
  const who = (u: string) => (u === '__me__' ? t.you : u);
  const msgText = (m: Msg) => (m.text === '__welcome__' ? t.welcome : m.kind === 'order' ? t.ordered(m.text) : m.text);
  const isLive = live.status === 'live';

  const [pinned, setPinned] = useState(0);
  const [size, setSize] = useState<Record<string, string>>({});
  const [viewers, setViewers] = useState(live.viewers);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [hearts, setHearts] = useState<number[]>([]);
  const [likes, setLikes] = useState(0);
  const [secs, setSecs] = useState(15 * 60);
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [reminded, setReminded] = useState(false);
  const [pinnedChat, setPinnedChat] = useState<{ text: string; userName: string } | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(100);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const channelRef = useRef<any>(null);
  const sentRef = useRef(new Set<number>());
  const anonKey = useRef(`anon_${Math.random().toString(36).slice(2, 8)}`);

  const enterFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (el.requestFullscreen) { el.requestFullscreen(); return; }
    const webkit = (el as unknown as { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen;
    if (webkit) webkit.call(el);
  };

  const p = items[pinned];
  const livePrice = p ? live.livePrices?.[p.id] : undefined;
  const price = p ? livePrice ?? p.price : 0;

  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    const rotate = items.length > 1 ? setInterval(() => setPinned((i) => (i + 1) % items.length), 30000) : undefined;
    return () => { clearInterval(timer); if (rotate) clearInterval(rotate); };
  }, [isLive, items.length]);

  useEffect(() => {
    if (!supabase) { console.warn('[LiveRoom] supabase client is null — check NEXT_PUBLIC_SUPABASE_URL env var'); return; }
    if (!isLive) return;

    const presenceKey = user?.id ?? anonKey.current;
    const ch = supabase
      .channel(`live-chat-${live.id}`, { config: { presence: { key: presenceKey } } })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        const id = payload.id as number;
        if (sentRef.current.has(id)) { sentRef.current.delete(id); return; }
        setMsgs((prev) => [...prev, { id, user: payload.userName as string, text: payload.text as string }]);
      })
      .on('broadcast', { event: 'pin' }, ({ payload }) => {
        setPinnedChat(payload.msg ? { text: payload.msg.text as string, userName: payload.msg.userName as string } : null);
      })
      .on('presence', { event: 'sync' }, () => {
        type P = { pinned?: { text: string; userName: string } | null };
        const state = ch.presenceState<P>();
        // Update real viewer count
        setViewers(Object.keys(state).length);
        // Late joiner: get current pinned message from host
        const pinned = Object.values(state).flat().find((p) => p.pinned !== undefined)?.pinned;
        if (pinned) setPinnedChat(pinned);
      })
      .subscribe(async (status) => {
        console.log('[LiveRoom] channel status:', status);
        if (status === 'SUBSCRIBED') {
          await ch.track({ pinned: undefined });
        }
      });

    channelRef.current = ch;
    return () => { ch.unsubscribe(); channelRef.current = null; };
  }, [live.id, isLive, user?.id]);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    const id = idRef.current++;
    sentRef.current.add(id);
    setMsgs((prev) => [...prev, { id, user: '__me__', text }]);
    setDraft('');
    channelRef.current?.send({
      type: 'broadcast',
      event: 'chat',
      payload: { id, userName: user?.name ?? 'Зочин', text },
    });
  };
  const pinMsg = (msg: Msg) => {
    const pinned = { text: msg.text, userName: msg.user === '__me__' ? (user?.name ?? 'Зочин') : msg.user };
    setPinnedChat(pinned);
    channelRef.current?.send({ type: 'broadcast', event: 'pin', payload: { msg: pinned } });
    channelRef.current?.track({ pinned });
  };
  const unpinMsg = () => {
    setPinnedChat(null);
    channelRef.current?.send({ type: 'broadcast', event: 'pin', payload: { msg: null } });
    channelRef.current?.track({ pinned: null });
  };

  const heart = () => {
    const id = idRef.current++;
    setLikes((n) => n + 1);
    setHearts((h) => [...h, id]);
    setTimeout(() => setHearts((h) => h.filter((x) => x !== id)), 2600);
  };
  const share = () => {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
    }
  };

  const endLive = async () => {
    if (!supabase || !confirm('Лайвыг дуусгах уу?')) return;
    await supabase.from('live_sessions').update({ status: 'replay', ended_at: new Date().toISOString() }).eq('id', live.id);
    router.push('/live');
  };

  const deleteLive = async () => {
    if (!supabase || !confirm('Лайвыг устгах уу? Энэ үйлдлийг буцаах боломжгүй.')) return;
    await supabase.from('live_sessions').delete().eq('id', live.id);
    router.push('/live');
  };

  const buy = (item: Product) => {
    const lp = live.livePrices?.[item.id];
    add({
      productId: item.id, name: item.name, brand: item.brand, img: item.img,
      price: lp ?? item.price,
      size: size[item.id] ?? item.sizes?.[0],
      liveId: lp && isLive ? live.id : undefined,
    });
    if (isLive) setMsgs((m) => [...m, { id: idRef.current++, user: '__me__', text: item.name, kind: 'order' }]);
  };

  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const sched = live.startsAt ? fmtSchedule(live.startsAt, d.weekdays) : null;

  return (
    <div className="container-lux pt-6 pb-24">
      <Link href="/live" className="inline-flex items-center gap-1 text-[11px] tracking-[0.2em] uppercase text-stone hover:text-ink mb-6">
        <ChevronLeft size={14} /> {t.all}
      </Link>

      <div className="grid gap-6 lg:gap-8 lg:grid-cols-[minmax(0,440px)_1fr] xl:grid-cols-[minmax(0,440px)_1fr_340px]">
        {/* ───── STREAM ───── */}
        <div ref={containerRef} className="relative aspect-[9/16] max-h-[calc(100svh-var(--nav-h)-var(--bar-h))] w-full mx-auto bg-ink overflow-hidden [&:fullscreen]:max-h-screen [&:fullscreen]:aspect-auto [&:fullscreen]:h-screen">
          <VideoPlayer src={live.streamUrl} poster={live.img} isLive={isLive} externalMuted={muted} />
          <div className="absolute inset-0 bg-gradient-to-b from-ink/50 via-transparent to-ink/80 pointer-events-none" />

          {/* top bar */}
          <div className="absolute top-0 inset-x-0 p-4 flex items-start justify-between text-ivory">
            <div className="flex items-center gap-2.5">
              <img src={live.hostAvatar} alt="" className="w-9 h-9 rounded-full object-cover ring-1 ring-ivory/50" />
              <div>
                <p className="text-[13px] leading-tight">@{live.host}</p>
                <button className="text-[10px] tracking-[0.18em] uppercase text-ivory/70 hover:text-ivory">{t.follow}</button>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              {isLive && <LiveBadge size="sm" />}
              <div className="flex items-center gap-2">
                {isLive && (
                  <span className="flex items-center gap-1.5 text-[11px] tabular-nums bg-ink/40 backdrop-blur px-2 py-1">
                    <Eye size={12} /> {fmtViewers(viewers)}
                  </span>
                )}
                <button
                  onClick={enterFullscreen}
                  className="w-8 h-8 rounded-full bg-ink/40 backdrop-blur flex items-center justify-center text-ivory"
                  aria-label="Бүтэн дэлгэц"
                >
                  <Maximize2 size={14} strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>

          {/* not-live states */}
          {live.status === 'upcoming' && sched && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-ivory px-8">
              <span className="eyebrow text-ivory/70">{t.startsAt}</span>
              <p className="display text-[64px] mt-2 tabular-nums">{sched.time}</p>
              <p className="text-sm text-ivory/70">{sched.weekday}, {sched.day}</p>
              <button onClick={() => setReminded(true)} className={`btn mt-8 ${reminded ? 'btn-line !text-ivory !border-ivory' : 'btn-light'}`}>
                <Bell size={14} /> {reminded ? t.reminderOn : t.remindMe}
              </button>
            </div>
          )}
          {live.status === 'replay' && (
            <button className="absolute inset-0 flex items-center justify-center text-ivory group" aria-label={t.play}>
              <span className="w-20 h-20 rounded-full border border-ivory/70 flex items-center justify-center group-hover:bg-ivory/10 transition-colors">
                <Play size={26} strokeWidth={1.25} className="ml-1" />
              </span>
            </button>
          )}

          {/* pinned message overlay — visible on video for everyone */}
          {pinnedChat && isLive && (
            <div className="absolute top-[4.5rem] inset-x-3 bg-gold/95 text-ink px-3 py-2 flex items-start gap-2 fade-up">
              <Pin size={12} className="shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-semibold tracking-wide">{pinnedChat.userName === '__me__' ? (user?.name ?? 'Зочин') : pinnedChat.userName}</span>
                <p className="text-[12px] leading-snug">{pinnedChat.text}</p>
              </div>
              {canManage && (
                <button onClick={unpinMsg} className="shrink-0 opacity-70 hover:opacity-100">
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          {/* purchase toast */}
          {toast && (
            <div className="absolute top-20 left-4 fade-up bg-ivory/95 text-ink text-[11px] px-3 py-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-gold" /> {t.justOrdered(toast)}
            </div>
          )}

          {/* hearts */}
          <div className="absolute right-6 bottom-40 w-10 h-10 pointer-events-none">
            {hearts.map((h, i) => (
              <Heart key={h} size={22} className="heart absolute text-ivory fill-ivory/80" style={{ left: (i % 3) * 8 - 8 }} />
            ))}
          </div>

          {/* mobile chat overlay */}
          {isLive && (
            <div className="xl:hidden absolute left-0 right-16 bottom-36 px-4 space-y-1.5 max-h-40 overflow-hidden [mask-image:linear-gradient(to_top,black_70%,transparent)]">
              {msgs.slice(-5).map((m) => (
                <p key={m.id} className="text-[12px] text-ivory leading-snug fade-up">
                  <span className={m.kind === 'host' ? 'text-gold' : 'text-ivory/60'}>{m.kind === 'host' ? live.host : who(m.user)}</span>{' '}
                  {msgText(m)}
                </p>
              ))}
            </div>
          )}

          {/* side actions */}
          <div className="absolute right-3 bottom-36 flex flex-col items-center gap-4 text-ivory">
            {isLive && (
              <button onClick={heart} className="flex flex-col items-center gap-1" aria-label={t.like}>
                <span className="w-10 h-10 rounded-full bg-ink/40 backdrop-blur flex items-center justify-center"><Heart size={18} /></span>
                <span className="text-[10px] tabular-nums">{likes}</span>
              </button>
            )}
            <button onClick={share} className="w-10 h-10 rounded-full bg-ink/40 backdrop-blur flex items-center justify-center" aria-label={t.share}><Share2 size={16} /></button>
            {live.streamUrl && (
              <button onClick={() => setMuted(!muted)} className="w-10 h-10 rounded-full bg-ink/40 backdrop-blur flex items-center justify-center" aria-label={t.sound}>
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
            )}
          </div>

          {/* pinned product on stream */}
          {p && (
            <div className="absolute inset-x-3 bottom-3 bg-ivory text-ink p-2.5 flex items-center gap-3">
              <img src={p.img} alt="" className="w-14 h-[72px] object-cover" />
              <div className="flex-1 min-w-0">
                <span className="text-[9px] tracking-[0.2em] uppercase text-live">{isLive ? t.nowPresenting : t.inThisLive}</span>
                <p className="text-[13px] truncate">{p.name}</p>
                <p className="text-[13px] tabular-nums">
                  <span className={livePrice && isLive ? 'text-live' : ''}>{fmtPrice(isLive ? price : p.price)}</span>
                  {livePrice && isLive && <span className="ml-2 text-[11px] text-mute line-through">{fmtPrice(p.price)}</span>}
                </p>
              </div>
              <button onClick={() => buy(p)} className="btn btn-ink h-11 px-4 text-[10px]">{t.buy}</button>
            </div>
          )}
        </div>

        {/* mobile chat input — directly under the stream */}
        {isLive && (
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="lg:hidden -mt-2 flex border-b border-ink/30 focus-within:border-ink">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t.ask}
              className="flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-mute" />
            <button type="submit" className="px-2 text-stone" aria-label={t.send}><Send size={16} strokeWidth={1.5} /></button>
          </form>
        )}

        {/* ───── PRODUCTS ───── */}
        <section className="min-w-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="eyebrow">@{live.host}</span>
              <h1 className="display text-[40px] md:text-[52px] mt-2">{title}</h1>
            </div>
            {canManage && isLive && (
              <div className="flex items-center gap-2 mt-1 shrink-0">
                <button
                  onClick={endLive}
                  className="flex items-center gap-1.5 h-9 px-4 border border-ink text-ink hover:bg-ink hover:text-ivory transition-colors text-[11px] tracking-widest uppercase"
                >
                  <Square size={12} /> Дуусгах
                </button>
                <button
                  onClick={deleteLive}
                  className="flex items-center gap-1.5 h-9 px-3 border border-live/40 text-live hover:bg-live hover:text-ivory transition-colors"
                  title="Устгах"
                >
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
              </div>
            )}
          </div>

          {isLive && livePrice && (
            <div className="mt-6 flex items-center justify-between border border-live/30 bg-live/[0.04] px-5 py-4">
              <div>
                <span className="text-[10px] tracking-[0.2em] uppercase text-live">{t.priceEnds}</span>
                <p className="text-3xl font-light tabular-nums mt-0.5">{mm}:{ss}</p>
              </div>
              <p className="text-xs text-stone max-w-[180px] text-right">{t.priceNote}</p>
            </div>
          )}

          {/* pinned detail */}
          {p && (
            <div className="mt-8 grid sm:grid-cols-[180px_1fr] gap-6 pb-10 border-b border-line">
              <Link href={`/shop/${p.id}`} className="aspect-[3/4] bg-sand overflow-hidden img-zoom">
                <img src={p.img} alt={p.name} className="w-full h-full object-cover" />
              </Link>
              <div className="flex flex-col">
                <span className="eyebrow">{p.brand}</span>
                <Link href={`/shop/${p.id}`} className="display text-3xl mt-1 hover:text-gold transition-colors">{p.name}</Link>
                <p className="text-sm text-stone leading-relaxed mt-3">{pick(p.desc)}</p>
                <div className="mt-4 flex items-baseline gap-3 tabular-nums">
                  <span className={`text-xl ${livePrice && isLive ? 'text-live' : ''}`}>{fmtPrice(isLive ? price : p.price)}</span>
                  {livePrice && isLive && <span className="text-mute line-through text-sm">{fmtPrice(p.price)}</span>}
                </div>
                {p.sizes && (
                  <div className="flex flex-wrap gap-1.5 mt-5">
                    {p.sizes.map((s) => {
                      const sel = (size[p.id] ?? p.sizes![0]) === s;
                      return (
                        <button key={s} onClick={() => setSize({ ...size, [p.id]: s })}
                          className={`min-w-10 h-9 px-2.5 text-[12px] border transition-colors ${sel ? 'border-ink bg-ink text-ivory' : 'border-line hover:border-ink'}`}>
                          {s}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="mt-6 flex gap-2">
                  <button onClick={() => buy(p)} className="btn btn-ink flex-1">{isLive ? t.buyLive : t.add}</button>
                </div>
                <p className="text-[11px] text-stone mt-2">{p.stock <= 8 ? t.stock(p.stock) : t.inStock}</p>
              </div>
            </div>
          )}

          {/* shelf */}
          <div className="mt-10">
            <div className="flex items-baseline justify-between mb-5">
              <span className="eyebrow text-ink">{t.shelf}</span>
              <span className="text-xs text-stone tabular-nums">{items.length}</span>
            </div>
            <ul className="divide-y divide-line border-y border-line">
              {items.map((it, i) => {
                const lp = live.livePrices?.[it.id];
                return (
                  <li key={it.id} className={`flex items-center gap-4 py-4 ${i === pinned ? 'bg-paper' : ''}`}>
                    <button onClick={() => setPinned(i)} className="flex items-center gap-4 flex-1 min-w-0 text-left">
                      <span className="text-[11px] text-mute w-5 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                      <img src={it.img} alt="" className="w-12 h-16 object-cover" />
                      <span className="min-w-0">
                        <span className="block text-[13px] truncate">{it.name}</span>
                        <span className="block text-[12px] tabular-nums mt-0.5">
                          <span className={lp && isLive ? 'text-live' : ''}>{fmtPrice(lp && isLive ? lp : it.price)}</span>
                          {lp && isLive && <span className="ml-2 text-mute line-through">{fmtPrice(it.price)}</span>}
                        </span>
                        {i === pinned && isLive && <span className="text-[9px] tracking-[0.2em] uppercase text-live">{t.now}</span>}
                      </span>
                    </button>
                    <button onClick={() => buy(it)} className="text-[10.5px] tracking-[0.2em] uppercase link-u shrink-0 pr-2">{t.addShort}</button>
                  </li>
                );
              })}
            </ul>
          </div>

          {others.length > 0 && (
            <div className="mt-14">
              <span className="eyebrow text-ink">{t.others}</span>
              <div className="mt-5 grid grid-cols-3 gap-3">
                {others.slice(0, 3).map((o) => (
                  <Link key={o.id} href={`/live/${o.id}`} className="group relative aspect-[3/4] bg-ink overflow-hidden img-zoom">
                    <img src={o.img} alt={pick(o.title)} className="w-full h-full object-cover opacity-85" />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/80 to-transparent" />
                    <span className="absolute top-2 left-2"><LiveBadge size="sm" /></span>
                    <span className="absolute bottom-2 left-2 right-2 text-ivory text-[11px] leading-tight">{pick(o.title)}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ───── CHAT (desktop xl) ───── */}
        <aside className="hidden xl:flex flex-col border border-line bg-paper h-[calc(100vh-var(--nav-h)-var(--bar-h)-80px)] sticky top-[calc(var(--nav-h)+16px)]">
          <div className="px-5 h-14 flex items-center justify-between border-b border-line">
            <span className="eyebrow text-ink">{t.chat}</span>
            {isLive && <span className="text-[11px] text-stone tabular-nums">{t.people(fmtViewers(viewers))}</span>}
          </div>

          {/* pinned banner */}
          {pinnedChat && isLive && (
            <div className="bg-gold/15 border-b border-gold/30 px-4 py-2.5 flex items-start gap-2">
              <Pin size={11} className="shrink-0 mt-0.5 text-gold" />
              <div className="flex-1 min-w-0">
                <span className="text-[10px] text-gold font-semibold">{pinnedChat.userName}</span>
                <p className="text-[12px] text-ink leading-snug">{pinnedChat.text}</p>
              </div>
              {canManage && (
                <button onClick={unpinMsg} className="shrink-0 text-stone hover:text-ink">
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          <div ref={chatRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
            {msgs.map((m) => (
              <div key={m.id} className="group text-[13px] leading-snug fade-up flex items-start gap-1.5">
                <div className="flex-1">
                  {m.kind === 'order' ? (
                    <p className="text-gold text-[12px]">✦ {t.ordered(m.text)}</p>
                  ) : (
                    <p>
                      <span className={`mr-1.5 ${m.kind === 'host' ? 'text-gold' : 'text-stone'}`}>
                        {m.kind === 'host' ? live.host : who(m.user)}
                      </span>
                      {msgText(m)}
                    </p>
                  )}
                </div>
                {canManage && isLive && m.kind !== 'order' && (
                  <button
                    onClick={() => pinMsg(m)}
                    className="shrink-0 text-stone/40 hover:text-gold transition-colors mt-0.5"
                    title="Pin"
                  >
                    <Pin size={11} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-line flex items-center">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={isLive ? t.ask : t.chatClosed}
              disabled={!isLive}
              className="flex-1 bg-transparent px-5 h-14 text-sm outline-none placeholder:text-mute disabled:opacity-60"
            />
            <button type="submit" disabled={!isLive} className="px-4 h-14 text-stone hover:text-ink disabled:opacity-40" aria-label={t.send}>
              <Send size={16} strokeWidth={1.5} />
            </button>
          </form>
        </aside>
      </div>

      {/* tablet chat input */}
      {isLive && (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="hidden lg:flex xl:hidden mt-6 border-b border-ink/30 focus-within:border-ink">
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t.ask}
            className="flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-mute" />
          <button type="submit" className="px-2 text-stone" aria-label={t.send}><Send size={16} strokeWidth={1.5} /></button>
        </form>
      )}
    </div>
  );
}
