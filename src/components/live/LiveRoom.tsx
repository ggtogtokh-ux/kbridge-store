'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, Heart, Share2, Send, ChevronLeft, Bell, Play, Volume2, VolumeX, Maximize2, Square, Trash2, Pin, X, ShoppingBag, ChevronRight, Check, ShoppingCart, Zap, Minus, Plus } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { fmtPrice, fmtSchedule, fmtViewers, type LiveSession, type Product } from '@/lib/catalog';
import LiveBadge from '@/components/ui/LiveBadge';
import VideoPlayer from './VideoPlayer';
import { useI18n } from '@/lib/i18n';
import { useAuth, supabase } from '@/lib/auth';
import { useRouter } from 'next/navigation';
import { placeOrder, useQuote } from '@/lib/order';
import OptionPicker, { hasOptions, needsChoice, type Choice } from '@/components/ui/OptionPicker';
import { useT } from '@/lib/tx';
import { useFollow } from '@/lib/follows';
import { useLiveSound } from '@/lib/sound';
import { useMyStoreId } from '@/lib/myStore';
import { useCoupons } from '@/lib/coupons';
import CouponPicker from '@/components/ui/CouponPicker';
import SignupPromo from '@/components/ui/SignupPromo';
import QPayPay from '@/components/ui/QPayPay';
import { useMyProfile, rememberCheckout } from '@/lib/profile';

type Msg = { id: number; key?: string; user: string; text: string; kind?: 'order' | 'host' };

type RoomProps = {
  live: LiveSession;
  items: Product[];
  others: LiveSession[];
  /** Full-screen vertical (TikTok/Instagram style) layout for phones */
  immersive?: boolean;
  onClose?: () => void;
};

export default function LiveRoom({ live, items, others, immersive, onClose }: RoomProps) {
  const { addProduct, lines: cartLines, total: cartTotal, setOpen: setCartOpen, setQty } = useCart();
  const { d, pick } = useI18n();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const x = useT();
  const follow = useFollow(live.storeId);
  const [activity, setActivity] = useState<{ id: number; name: string; kind: 'cart' | 'order' }[]>([]);
  const [gripSheet, setGripSheet] = useState(false);
  const [sheetTab, setSheetTab] = useState<'items' | 'cart'>('items');
  const { coupons, reload: reloadCoupons } = useCoupons();
  const [couponId, setCouponId] = useState<string | null>(null);
  const myStoreId = useMyStoreId();
  // Only an admin, or the seller who OWNS this live's store, can end / delete / pin
  const canManage = !!user && (user.role === 'admin' || (user.role === 'seller' && !!live.storeId && myStoreId === live.storeId));
  const t = d.room;
  const title = pick(live.title);
  const who = (u: string) => (u === '__me__' ? t.you : u);
  const msgText = (m: Msg) => (m.text === '__welcome__' ? t.welcome : m.kind === 'order' ? t.ordered(m.text) : m.text);
  const [over, setOver] = useState(false); // the seller ended it while we were watching
  const isLive = live.status === 'live' && !over;

  const [pinned, setPinned] = useState(0);
  const [viewers, setViewers] = useState(live.viewers);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [hearts, setHearts] = useState<number[]>([]);
  const [likes, setLikes] = useState(0);
  const [secs, setSecs] = useState(15 * 60);
  const [toast, setToast] = useState<string | null>(null);
  // starts with sound; only the seller watching their own live starts silent (echo)
  const sound = useLiveSound(!!live.storeId && myStoreId === live.storeId);
  const muted = sound.muted;
  const [reminded, setReminded] = useState(false);
  const [pinnedChat, setPinnedChat] = useState<{ text: string; userName: string } | null>(null);
  const [showSheet, setShowSheet] = useState(false);
  const [sheetProduct, setSheetProduct] = useState<Product | null>(null);
  const [orderProduct, setOrderProduct] = useState<Product | null>(null);
  const [orderForm, setOrderForm] = useState({ name: user?.name ?? '', phone: '', address: '' });
  const { profile: myProfile } = useMyProfile();
  useEffect(() => {
    if (!myProfile) return;
    setOrderForm((f) => ({ name: f.name || myProfile.name, phone: f.phone || myProfile.phone, address: f.address || myProfile.address })); // eslint-disable-line react-hooks/set-state-in-effect
  }, [myProfile]);
  const [ordering, setOrdering] = useState(false);
  const [orderDone, setOrderDone] = useState(false);
  const [payOrderId, setPayOrderId] = useState<string | null>(null);
  const [orderErr, setOrderErr] = useState('');
  const chatRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(100);
  const pinRef = useRef(0);
  const hostPinned = useRef(false); // the seller chose a product → stop rotating
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const channelRef = useRef<any>(null);
  const anonKey = useRef(`anon_${Math.random().toString(36).slice(2, 8)}`);
  const maskedMe = () => `${(user?.name ?? x.live.guest).trim().slice(0, 1)}**`;
  const pushActivity = (kind: 'cart' | 'order', name: string) => {
    const id = idRef.current++;
    setActivity((a) => [...a.slice(-2), { id, name, kind }]);
    setTimeout(() => setActivity((a) => a.filter((v) => v.id !== id)), 4500);
  };
  const floatHeart = () => {
    const id = idRef.current++;
    setHearts((h) => [...h, id]);
    setTimeout(() => setHearts((h) => h.filter((v) => v !== id)), 2600);
  };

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
    const rotate = items.length > 1 ? setInterval(() => { if (!hostPinned.current) setPinned((i) => (i + 1) % items.length); }, 30000) : undefined;
    return () => { clearInterval(timer); if (rotate) clearInterval(rotate); };
  }, [isLive, items.length]);

  useEffect(() => {
    if (!supabase) { console.warn('[LiveRoom] supabase client is null — check NEXT_PUBLIC_SUPABASE_URL env var'); return; }
    if (!isLive) return;

    const presenceKey = user?.id ?? anonKey.current;

    // Latest messages, for people who join in the middle of a live
    supabase
      .from('live_chat_messages')
      .select('*')
      .eq('live_id', live.id)
      .neq('kind', 'hidden')
      .order('created_at', { ascending: false })
      .limit(80)
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const old = [...data].reverse().map((row: { id: string; user_key: string; user_name: string; text: string; kind?: string }) => ({
          id: idRef.current++, key: row.id,
          user: row.user_key === presenceKey ? '__me__' : row.user_name,
          text: row.text,
          kind: row.kind === 'host' ? 'host' as const : undefined,
        }));
        setMsgs((prev) => [...old, ...prev.filter((m) => !m.key || !old.some((o) => o.key === m.key))]);
      });

    // Load initial pinned state from DB
    supabase
      .from('live_sessions')
      .select('pinned_message, pinned_product_index')
      .eq('id', live.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.pinned_message) setPinnedChat(data.pinned_message as { text: string; userName: string });
        if (data) pinRef.current = data.pinned_product_index ?? 0;
        if (typeof data?.pinned_product_index === 'number' && data.pinned_product_index >= 0 && data.pinned_product_index < items.length) {
          setPinned(data.pinned_product_index);
        }
      });

    const ch = supabase
      .channel(`live-room-${live.id}`, {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: presenceKey },
        },
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        setMsgs((prev) => [...prev, {
          id: idRef.current++,
          user: payload.userName as string,
          key: payload.key as string | undefined,
          text: String(payload.text ?? '').slice(0, 300),
        }]);
      })
      // The seller's words, pins and deletions come from the database only: a visitor can't fake them
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_chat_messages', filter: `live_id=eq.${live.id}` }, ({ new: r }) => {
        if (r.kind === 'host') setMsgs((prev) => (prev.some((m) => m.key === r.id) ? prev : [...prev, { id: idRef.current++, key: r.id, user: r.user_name, text: r.text, kind: 'host' }]));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'live_chat_messages', filter: `live_id=eq.${live.id}` }, ({ new: r }) => {
        if (r.kind === 'hidden') setMsgs((prev) => prev.filter((m) => m.key !== r.id));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'live_sessions', filter: `id=eq.${live.id}` }, ({ new: r }) => {
        setPinnedChat((r.pinned_message as { text: string; userName: string } | null) ?? null);
        if (r.status && r.status !== 'live') setOver(true);
        const idx = (r.pinned_product_index as number | null) ?? 0;
        if (idx !== pinRef.current) { pinRef.current = idx; hostPinned.current = true; if (idx >= 0 && idx < items.length) setPinned(idx); }
      })
      .on('broadcast', { event: 'activity' }, ({ payload }) => {
        pushActivity(payload.kind === 'order' ? 'order' : 'cart', String(payload.name ?? '**'));
      })
      .on('broadcast', { event: 'like' }, () => {
        setLikes((n) => n + 1);
        floatHeart();
      })
      .on('presence', { event: 'sync' }, () => {
        setViewers(Object.keys(ch.presenceState()).length);
      })
      .subscribe(async (status) => {
        console.log('[LiveRoom] channel status:', status);
        if (status === 'SUBSCRIBED') {
          await ch.track({ joined: true });
        }
      });

    channelRef.current = ch;
    return () => { ch.unsubscribe(); channelRef.current = null; };
  }, [live.id, isLive, user?.id, items.length]);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs]);

  // a Supabase query only runs once it is awaited / then-ed
  const save = (q?: PromiseLike<{ error: { message: string } | null }>) => { q?.then(({ error }) => { if (error) console.warn('[live]', error.message); }); };
  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    const id = idRef.current++;
    const key = crypto.randomUUID();
    setMsgs((prev) => [...prev, { id, key, user: '__me__', text }]);
    setDraft('');
    const presenceKey = user?.id ?? anonKey.current;
    // Broadcast for real-time delivery
    channelRef.current?.send({
      type: 'broadcast',
      event: 'chat',
      payload: { key, userName: user?.name ?? x.live.guest, text },
    });
    // DB insert for persistence (new viewers loading the page will see it)
    save(supabase?.from('live_chat_messages').insert({
      id: key,
      live_id: live.id,
      user_name: user?.name ?? x.live.guest,
      user_key: presenceKey,
      text,
    }));
  };
  const pinMsg = async (msg: Msg) => {
    const pinData = { text: msg.text, userName: msg.user === '__me__' ? (user?.name ?? x.live.guest) : msg.user };
    setPinnedChat(pinData);
    save(supabase?.from('live_sessions').update({ pinned_message: pinData }).eq('id', live.id));
  };
  const unpinMsg = async () => {
    setPinnedChat(null);
    save(supabase?.from('live_sessions').update({ pinned_message: null }).eq('id', live.id));
  };

  const heart = () => {
    setLikes((n) => n + 1);
    floatHeart();
    channelRef.current?.send({ type: 'broadcast', event: 'like', payload: {} });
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
    if (!supabase || !confirm(x.live.endConfirm)) return;
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    const res = await fetch('/api/live/end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ sessionId: live.id }),
    }).catch(() => null);
    if (!res?.ok) await supabase.from('live_sessions').update({ status: 'replay', ended_at: new Date().toISOString() }).eq('id', live.id);
    router.push('/live');
  };

  const deleteLive = async () => {
    if (!supabase || !confirm(x.live.deleteConfirm)) return;
    await supabase.from('live_sessions').delete().eq('id', live.id);
    router.push('/live');
  };

  const pinProduct = async (idx: number) => {
    setPinned(idx);
    hostPinned.current = true; pinRef.current = idx;
    save(supabase?.from('live_sessions').update({ pinned_product_index: idx }).eq('id', live.id));
  };

  const buy = (item: Product) => {
    const lp = live.livePrices?.[item.id];
    addProduct(item, {
      price: lp ?? item.price,
      liveId: isLive ? live.id : undefined,
      quiet: immersive, // stay in the live; cart is shown in the product sheet
      onAdded: () => {
        if (!isLive) return;
        const name = maskedMe();
        pushActivity('cart', name);
        channelRef.current?.send({ type: 'broadcast', event: 'activity', payload: { kind: 'cart', name } });
      },
    });
  };

  const orderLivePrice = orderProduct
    ? (isLive ? (live.livePrices?.[orderProduct.id] ?? orderProduct.price) : orderProduct.price)
    : 0;
  const [choice, setChoice] = useState<Choice>({});
  const [warnChoice, setWarnChoice] = useState(false);
  const chosen = !!orderProduct && !needsChoice(orderProduct, choice);
  const orderItems = orderProduct ? [{ productId: orderProduct.id, qty: 1, ...choice, liveId: isLive ? live.id : null }] : [];
  const { quote, failed: quoteFailed, reload: requote } = useQuote(orderItems, couponId, chosen && !payOrderId);
  const quoteErr = quote?.lines[0]?.error;
  // back from signing in (…?buy=product): open that order again
  const buyRef = useRef(false);
  useEffect(() => {
    if (!user || buyRef.current || !items.length) return;
    const q = new URLSearchParams(window.location.search).get('buy');
    if (!q) return;
    buyRef.current = true;
    window.history.replaceState(window.history.state, '', window.location.pathname);
    const it = items.find((i) => i.id === q);
    if (it) openOrder(it); // eslint-disable-line react-hooks/set-state-in-effect
  }, [user, items]); // eslint-disable-line react-hooks/exhaustive-deps
  const openOrder = (item: Product) => { setChoice({}); setWarnChoice(false); setOrderErr(''); setOrderProduct(item); };

  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const sched = live.startsAt ? fmtSchedule(live.startsAt, d.weekdays) : null;

  const overlays = (
    <>
      {/* ── Product Sheet (mobile bottom drawer) ── */}
      {showSheet && (
        <div className="fixed inset-0 z-[80] flex flex-col justify-end">
          <div className="absolute inset-0 bg-ink/50" onClick={() => { setShowSheet(false); setSheetProduct(null); }} />
          <div className="relative bg-ivory text-ink rounded-t-2xl max-h-[80vh] flex flex-col z-10">
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              {sheetProduct ? (
                <button onClick={() => setSheetProduct(null)} className="flex items-center gap-1 text-sm text-stone">
                  <ChevronLeft size={16} /> {t.backToList}
                </button>
              ) : (
                <span className="text-sm font-medium">{t.liveProducts(items.length)}</span>
              )}
              <button onClick={() => { setShowSheet(false); setSheetProduct(null); }}><X size={18} className="text-stone" /></button>
            </div>

            {!sheetProduct ? (
              /* Product list */
              <div className="overflow-y-auto flex-1 divide-y divide-line">
                {items.map((item, i) => (
                  <button
                    key={item.id}
                    onClick={() => setSheetProduct(item)}
                    className="w-full flex items-center gap-4 px-5 py-4 hover:bg-sand/50 transition-colors text-left"
                  >
                    <span className="w-7 h-7 rounded-full bg-gold flex items-center justify-center text-[11px] font-bold text-ink shrink-0">
                      #{i + 1}
                    </span>
                    <div className="w-14 h-[72px] bg-sand overflow-hidden shrink-0">
                      {item.img && <img src={item.img} alt="" className="w-full h-full object-cover" />}
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-[13px] font-medium truncate">{item.name}</p>
                      <p className="text-[13px] tabular-nums mt-1">{fmtPrice(item.price)}</p>
                      {item.orig && <p className="text-[11px] text-mute line-through">{fmtPrice(item.orig)}</p>}
                      {item.freeShipping && <p className="text-[10px] text-emerald-600 mt-0.5">{t.freeShipping}</p>}
                    </div>
                    <ChevronRight size={16} className="text-mute shrink-0" />
                  </button>
                ))}
              </div>
            ) : (
              /* Product detail */
              <div className="overflow-y-auto flex-1">
                <div className="aspect-square bg-sand max-h-64 overflow-hidden">
                  {sheetProduct.img && <img src={sheetProduct.img} alt={sheetProduct.name} className="w-full h-full object-cover" />}
                </div>
                <div className="p-5 space-y-3">
                  <p className="text-[11px] text-stone uppercase tracking-widest">{sheetProduct.brand}</p>
                  <h3 className="display text-2xl">{sheetProduct.name}</h3>
                  <div className="flex items-baseline gap-3">
                    <span className="text-xl tabular-nums text-live font-medium">
                      {fmtPrice(isLive && live.livePrices?.[sheetProduct.id] ? (live.livePrices[sheetProduct.id] ?? sheetProduct.price) : sheetProduct.price)}
                    </span>
                    {(isLive && live.livePrices?.[sheetProduct.id])
                      ? <span className="text-sm text-mute line-through">{fmtPrice(sheetProduct.price)}</span>
                      : sheetProduct.orig && <span className="text-sm text-mute line-through">{fmtPrice(sheetProduct.orig)}</span>
                    }
                  </div>
                  {sheetProduct.freeShipping && (
                    <p className="text-xs text-emerald-600 flex items-center gap-1"><Check size={12} /> {t.freeShipping}</p>
                  )}
                  <p className="text-xs text-stone">{t.stock(sheetProduct.stock)}</p>
                </div>
                <div className="px-5 pb-8 flex gap-3">
                  <button
                    onClick={() => { buy(sheetProduct); setShowSheet(false); setSheetProduct(null); }}
                    className="flex-1 btn btn-line h-12 text-sm"
                  >
                    {t.add}
                  </button>
                  <button
                    onClick={() => { openOrder(sheetProduct); setShowSheet(false); setSheetProduct(null); }}
                    className="flex-1 btn btn-ink h-12 text-sm"
                  >
                    {t.buyNow}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Order Modal ── */}
      {orderProduct && (
        <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-ink/50" onClick={() => { if (!ordering) { setOrderProduct(null); setOrderDone(false); setPayOrderId(null); } }} />
          <div className="relative bg-ivory text-ink w-full sm:max-w-md sm:mx-4 max-h-[90vh] overflow-y-auto z-10">
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              <span className="text-sm font-medium">{t.placeOrder}</span>
              {!ordering && <button onClick={() => { setOrderProduct(null); setOrderDone(false); setPayOrderId(null); }}><X size={18} className="text-stone" /></button>}
            </div>
            {payOrderId && !orderDone ? (
              <div className="p-5">
                <QPayPay
                  orderIds={[payOrderId]}
                  onPaid={() => setTimeout(() => setOrderDone(true), 1200)}
                  onLater={() => setOrderDone(true)}
                />
              </div>
            ) : orderDone ? (
              <div className="p-8 text-center">
                <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                  <Check size={28} className="text-emerald-500" />
                </div>
                <p className="display text-xl mb-2">{x.live.orderSent}</p>
                <p className="text-sm text-stone mb-6">{x.live.orderSentSub}</p>
                <button onClick={() => { setOrderProduct(null); setOrderDone(false); setPayOrderId(null); }} className="btn btn-ink h-11 px-8 text-sm">{x.common.close}</button>
              </div>
            ) : (
              <div className="p-5 space-y-4">
                <div className="flex items-center gap-4 p-3 bg-sand">
                  {orderProduct.img && <img src={orderProduct.img} alt="" className="w-14 h-[72px] object-cover shrink-0" />}
                  <div>
                    <p className="text-xs text-stone">{orderProduct.brand}</p>
                    <p className="text-sm font-medium">{orderProduct.name}</p>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <p className="text-sm tabular-nums text-live">{fmtPrice(orderLivePrice)}</p>
                      {orderLivePrice !== orderProduct.price && (
                        <p className="text-xs text-mute line-through tabular-nums">{fmtPrice(orderProduct.price)}</p>
                      )}
                    </div>
                  </div>
                </div>
                {!user && !authLoading && (
                  <div className="rounded-xl border border-ink p-4 text-center">
                    <p className="text-[14px]">{x.share.loginFirst}</p>
                    <button onClick={() => router.push(`/login?from=${encodeURIComponent(`/live/${live.id}?buy=${orderProduct.id}`)}`)} className="mt-3 w-full h-12 rounded-full bg-ink text-ivory text-[14.5px] font-semibold">{x.share.login}</button>
                  </div>
                )}
                {user && <>
                {hasOptions(orderProduct) && <OptionPicker p={orderProduct} value={choice} onChange={setChoice} warn={warnChoice} />}
                <div className="space-y-3">
                  <div>
                    <label className="eyebrow block mb-1.5">{t.formName}</label>
                    <input
                      value={orderForm.name}
                      onChange={e => setOrderForm(f => ({ ...f, name: e.target.value }))}
                      placeholder={t.namePlaceholder}
                      className="w-full border border-line focus:border-ink outline-none px-3 h-10 text-sm bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="eyebrow block mb-1.5">{t.formPhone}</label>
                    <input
                      value={orderForm.phone}
                      onChange={e => setOrderForm(f => ({ ...f, phone: e.target.value }))}
                      placeholder={t.phonePlaceholder}
                      className="w-full border border-line focus:border-ink outline-none px-3 h-10 text-sm bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="eyebrow block mb-1.5">{t.formAddress}</label>
                    <input
                      value={orderForm.address}
                      onChange={e => setOrderForm(f => ({ ...f, address: e.target.value }))}
                      placeholder={t.addressPlaceholder}
                      className="w-full border border-line focus:border-ink outline-none px-3 h-10 text-sm bg-transparent"
                    />
                  </div>
                </div>
                <CouponPicker coupons={coupons} total={orderLivePrice} value={couponId} onChange={setCouponId} />
                {quote && (
                  <div className="text-[13px] space-y-1">
                    {quote.discount > 0 && <p className="flex justify-between text-live"><span>{x.coupon.discount}</span><span className="tabular-nums">−{fmtPrice(quote.discount)}</span></p>}
                    <p className="flex justify-between text-stone"><span>{x.order.shipping}</span><span className="tabular-nums">{quote.shipping > 0 ? fmtPrice(quote.shipping) : x.order.free}</span></p>
                    <p className="flex justify-between text-[15px] font-bold"><span>{x.coupon.pay}</span><span className="tabular-nums">{fmtPrice(quote.total)}</span></p>
                  </div>
                )}
                {quoteErr && <p className="text-xs text-live">{x.order.err[quoteErr]}</p>}
                {quoteFailed && <button onClick={requote} className="text-xs text-live underline">{x.order.quoteFail}</button>}
                {orderErr && <p className="text-xs text-live bg-live/10 px-3 py-2">{orderErr}</p>}
                <button
                  disabled={ordering || !orderForm.name || !orderForm.phone || !orderForm.address.trim() || (chosen && (!quote || !!quoteErr))}
                  onClick={async () => {
                    if (!user) { router.push(`/login?from=${encodeURIComponent(window.location.pathname)}`); return; }
                    if (!chosen) { setWarnChoice(true); return; }
                    if (!quote || quoteErr) return;
                    setOrdering(true);
                    setOrderErr('');
                    const r = await placeOrder(orderItems, orderForm, quote.discount > 0 ? couponId : null, quote.total);
                    setOrdering(false);
                    if (r.error) {
                      setOrderErr((x.order.err as Record<string, string>)[r.error.code] ?? x.live.orderErr);
                      requote();
                      return;
                    }
                    if (quote.discount > 0) { setCouponId(null); reloadCoupons(); }
                    if (user) rememberCheckout(user.id, myProfile, orderForm);
                    setPayOrderId(r.ids[0]); // → QPay
                    if (isLive) {
                      setMsgs(m => [...m, { id: idRef.current++, user: '__me__', text: orderProduct.name, kind: 'order' }]);
                      const name = maskedMe();
                      pushActivity('order', name);
                      channelRef.current?.send({ type: 'broadcast', event: 'activity', payload: { kind: 'order', name } });
                    }
                  }}
                  className="btn btn-ink w-full h-12 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {ordering
                    ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" />
                    : t.confirmOrder
                  }
                </button>
                </>}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );

  /* ───────── Full-screen vertical layout (phones) — Grip style ───────── */
  function renderImmersive() {
    const close = () => (onClose ? onClose() : router.push('/live'));
    const shadow = { textShadow: '0 1px 3px rgba(0,0,0,.6)' };
    const priceOf = (it: Product) => (isLive ? live.livePrices?.[it.id] ?? it.price : it.price);
    const openSheet = (tabKey: 'items' | 'cart' = 'items') => { setSheetTab(tabKey); setGripSheet(true); };

    return (
      <div ref={containerRef} className="relative h-full w-full bg-black text-ivory overflow-hidden select-none">
        {/* video */}
        <div className="absolute inset-0" onDoubleClick={isLive ? heart : undefined}>
          <VideoPlayer src={over || live.status === 'upcoming' ? undefined : live.streamUrl} poster={live.img} isLive={isLive} externalMuted={muted} onBlocked={sound.onBlocked} />
        </div>
        <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-black/55 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-t from-black/75 via-black/25 to-transparent pointer-events-none" />

        {/* top: actions */}
        <div className="absolute top-0 inset-x-0 pt-[max(env(safe-area-inset-top),10px)] px-3 flex items-center justify-end gap-4">
          {live.streamUrl && (
            <button data-sound onClick={sound.toggle} aria-label={t.sound} className="drop-shadow">
              {muted ? <VolumeX size={24} /> : <Volume2 size={24} />}
            </button>
          )}
          <button onClick={share} aria-label={x.common.share} className="drop-shadow"><Share2 size={22} /></button>
          <button onClick={close} aria-label={x.common.close} className="drop-shadow"><X size={26} /></button>
        </div>

        {/* host + title */}
        <div className="absolute top-[calc(max(env(safe-area-inset-top),10px)+42px)] left-3 right-3">
          <div className="flex items-center gap-2.5">
            <img src={live.hostAvatar} alt="" className="w-11 h-11 rounded-full object-cover ring-2 ring-live shrink-0" />
            <div className="min-w-0">
              <p className="text-[15px] font-bold leading-tight truncate max-w-[45vw]" style={shadow}>{live.host}</p>
              <p className="flex items-center gap-2.5 text-[12px] text-ivory/85 tabular-nums" style={shadow}>
                <span className="flex items-center gap-0.5"><Heart size={11} className="fill-ivory" /> {fmtViewers(likes + follow.count)}</span>
                <span className="flex items-center gap-0.5"><Eye size={12} /> {fmtViewers(viewers)}</span>
              </p>
            </div>
            {follow.canFollow && (
              <button
                onClick={follow.toggle}
                className={`ml-1 h-8 px-3.5 rounded-full text-[13px] font-semibold transition-colors ${follow.following ? 'bg-black/30 border border-ivory/60' : 'bg-live'}`}
              >
                {follow.following ? x.live.following : x.live.follow}
              </button>
            )}
            {isLive && (
              <span className="ml-auto flex items-center gap-1 bg-live rounded px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em]">
                <span className="w-1.5 h-1.5 rounded-full bg-ivory animate-pulse" /> LIVE
              </span>
            )}
          </div>
          <p className="mt-2 text-[15px] font-medium leading-snug line-clamp-2" style={shadow}>{title}</p>

          {pinnedChat && isLive && (
            <div className="mt-2 inline-flex max-w-full items-start gap-1.5 bg-gold/90 text-ink rounded-lg px-2.5 py-1.5 fade-up">
              <Pin size={12} className="shrink-0 mt-0.5" />
              <p className="text-[12.5px] leading-snug"><b>{pinnedChat.userName}</b> {pinnedChat.text}</p>
              {canManage && <button onClick={unpinMsg} className="shrink-0 opacity-70"><X size={13} /></button>}
            </div>
          )}
        </div>

        {/* the browser is waiting for a first touch — anywhere will do */}
        {live.streamUrl && sound.waiting && isLive && (
          <div className="absolute top-[42%] left-1/2 -translate-x-1/2 z-10 w-max max-w-[86%] pointer-events-none flex items-center gap-2 bg-black/60 backdrop-blur-md rounded-full px-4 py-2.5 text-[13.5px] text-ivory fade-up">
            <VolumeX size={16} className="shrink-0 animate-pulse" /> {x.live.tapUnmute}
          </div>
        )}

        {/* not-live states */}
        {live.status === 'upcoming' && sched && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8">
            <span className="eyebrow text-ivory/70">{t.startsAt}</span>
            <p className="display text-[64px] mt-2 tabular-nums">{sched.time}</p>
            <p className="text-sm text-ivory/70">{sched.weekday}, {sched.day}</p>
            <button onClick={() => setReminded(true)} className="mt-8 h-11 px-6 rounded-full bg-ivory text-ink text-sm flex items-center gap-2">
              <Bell size={14} /> {reminded ? t.reminderOn : t.remindMe}
            </button>
          </div>
        )}
        {live.status === 'upcoming' && !sched && (
          <div className="absolute inset-0 bg-ink flex flex-col items-center justify-center gap-3 text-ivory text-center px-8">
            <span className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
            <p className="text-[18px] font-bold">{x.multi.soon}</p>
            <p className="text-[13.5px] text-ivory/70">{x.multi.soonSub}</p>
          </div>
        )}
        {over && (
          <div className="absolute inset-0 bg-ink/80 flex flex-col items-center justify-center gap-4 text-ivory px-8 text-center">
            <p className="text-[20px] font-bold">{x.live.ended}</p>
            <button onClick={() => router.push('/live')} className="h-11 px-6 rounded-full bg-ivory text-ink text-[14px] font-semibold">{t.all}</button>
          </div>
        )}
        {live.status === 'replay' && !live.streamUrl && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-ivory/80">
            <Play size={36} strokeWidth={1.25} />
            <p className="text-sm">{x.live.ended}</p>
          </div>
        )}

        {/* purchase / cart activity */}
        <div className="absolute right-3 bottom-[calc(env(safe-area-inset-bottom)+190px)] flex flex-col items-end gap-2 pointer-events-none">
          {activity.map((a) => (
            <span key={a.id} className="fade-up flex items-center gap-1.5 bg-black/55 backdrop-blur-md rounded-full pl-2.5 pr-3.5 py-1.5 text-[12.5px]">
              <ShoppingCart size={13} />
              {a.kind === 'order'
                ? <span className="text-gold font-semibold">{x.live.purchased(a.name)}</span>
                : <span>{x.live.addedCart(a.name)}</span>}
            </span>
          ))}
        </div>

        {/* floating hearts */}
        <div className="absolute right-7 bottom-[calc(env(safe-area-inset-bottom)+70px)] w-10 h-10 pointer-events-none">
          {hearts.map((h, i) => (
            <Heart key={h} size={26} className="heart absolute text-live fill-live" style={{ left: (i % 3) * 10 - 10 }} />
          ))}
        </div>

        {/* bottom: chat, product, input */}
        <div className="absolute inset-x-0 bottom-0 pb-[max(env(safe-area-inset-bottom),10px)] px-3 space-y-2.5">
          {isLive && (
            <div
              ref={chatRef}
              className="w-[80%] max-h-[28vh] overflow-y-auto no-scrollbar space-y-1 [mask-image:linear-gradient(to_bottom,transparent,black_30%)] pt-8"
            >
              {msgs.slice(-40).map((m) => (
                <p key={m.id} className="fade-up text-[14px] leading-snug" style={shadow}>
                  {m.kind === 'order' ? (
                    <span className="text-gold font-semibold">🛍 {who(m.user)} · {m.text}</span>
                  ) : (
                    <>
                      <span className={`font-bold mr-1.5 ${m.kind === 'host' ? 'text-gold' : 'text-ivory/75'}`}>
                        {m.kind === 'host' ? `${live.host} · ${x.live.host}` : who(m.user)}
                      </span>
                      <span className="text-ivory">{msgText(m)}</span>
                      {canManage && (
                        <button onClick={() => pinMsg(m)} className="ml-1.5 align-middle text-ivory/50" aria-label="Pin"><Pin size={11} /></button>
                      )}
                    </>
                  )}
                </p>
              ))}
            </div>
          )}

          {p ? (
            <button
              onClick={() => openSheet('items')}
              className="relative w-[86%] max-w-sm flex items-center gap-3 bg-ivory text-ink rounded-xl p-2 pr-3 text-left shadow-lg active:scale-[0.99] transition-transform"
            >
              <span className="absolute -top-2 -left-2 min-w-6 h-6 px-1.5 rounded-full bg-live text-ivory text-[11px] font-bold flex items-center justify-center ring-2 ring-black/20">
                {items.length}
              </span>
              <img src={p.img} alt="" className="w-[60px] h-[60px] object-cover rounded-lg shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block text-[13.5px] truncate">{p.name}</span>
                <span className="block text-[15px] font-bold text-live tabular-nums">{fmtPrice(priceOf(p))}</span>
              </span>
              <span className="shrink-0 h-9 px-3.5 rounded-full bg-ink text-ivory text-[12.5px] font-semibold flex items-center">{x.live.viewProducts}</span>
            </button>
          ) : null}

          {!user && <SignupPromo variant="bar" className="-mx-3 rounded-none" />}
          {isLive && (
            <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-center gap-2">
              <div className="flex-1 flex items-center bg-black/40 backdrop-blur-md border border-ivory/15 rounded-full pl-4 pr-1 h-11">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={x.live.comment}
                  enterKeyHint="send"
                  className="flex-1 bg-transparent text-[14px] outline-none placeholder:text-ivory/55 min-w-0"
                />
                {draft.trim() && (
                  <button type="submit" className="w-9 h-9 rounded-full bg-live flex items-center justify-center" aria-label={x.common.send}>
                    <Send size={15} />
                  </button>
                )}
              </div>
              <button type="button" onClick={() => openSheet('cart')} className="relative w-11 h-11 rounded-full bg-black/40 backdrop-blur-md border border-ivory/15 flex items-center justify-center" aria-label="Cart">
                <ShoppingCart size={19} />
                {cartLines.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-live text-[10px] font-bold flex items-center justify-center">{cartLines.length}</span>
                )}
              </button>
              <button type="button" onClick={heart} className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md border border-ivory/15 flex items-center justify-center active:scale-90 transition-transform" aria-label={t.like}>
                <Heart size={20} className="text-live fill-live" />
              </button>
              {canManage && (
                <button type="button" onClick={endLive} className="h-11 px-3 rounded-full bg-black/40 backdrop-blur-md border border-ivory/15 text-[11px] flex items-center gap-1">
                  <Square size={12} /> {x.live.end}
                </button>
              )}
            </form>
          )}
        </div>

        {/* product / cart sheet */}
        {gripSheet && (
          <div className="absolute inset-0 z-[85] flex flex-col justify-end">
            <div className="absolute inset-0 bg-black/30" onClick={() => setGripSheet(false)} />
            <div className="relative bg-ivory text-ink rounded-t-2xl h-[74%] flex flex-col fade-up">
              <div className="flex items-stretch border-b border-line px-2">
                {(['items', 'cart'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setSheetTab(k)}
                    className={`flex-1 h-14 text-[15px] border-b-2 -mb-px transition-colors ${sheetTab === k ? 'border-live text-live font-bold' : 'border-transparent text-stone'}`}
                  >
                    {k === 'items' ? x.live.productsTab(items.length) : x.live.cartTab(cartLines.length)}
                  </button>
                ))}
                <button onClick={() => setGripSheet(false)} className="w-12 flex items-center justify-center" aria-label={x.common.close}><X size={22} /></button>
              </div>

              {sheetTab === 'items' ? (
                <div className="flex-1 overflow-y-auto divide-y divide-line">
                  {items.length === 0 && <p className="text-center text-stone text-sm py-16">{x.live.noItems}</p>}
                  {items.map((it, i) => {
                    const pr = priceOf(it);
                    const base = isLive && live.livePrices?.[it.id] !== undefined ? it.price : it.orig;
                    const off = base && base > pr ? Math.round((1 - pr / base) * 100) : 0;
                    return (
                      <div key={it.id} className={`flex gap-3.5 p-4 ${i === pinned && isLive ? 'bg-live/[0.04]' : ''}`}>
                        <button onClick={() => { setGripSheet(false); router.push(`/shop/${it.id}`); }} className="relative w-24 h-28 shrink-0 rounded-xl overflow-hidden bg-sand">
                          <img src={it.img} alt="" className="w-full h-full object-cover" />
                          {i === pinned && isLive && (
                            <span className="absolute top-1.5 left-1.5 w-6 h-6 rounded-md bg-violet-600 text-ivory flex items-center justify-center"><Zap size={13} className="fill-ivory" /></span>
                          )}
                        </button>
                        <div className="flex-1 min-w-0 flex flex-col">
                          <p className="text-[15px] leading-snug line-clamp-2">{it.name}</p>
                          <p className="text-[18px] font-bold tabular-nums mt-1">
                            {off > 0 && <span className="text-live mr-1.5">{off}%</span>}
                            {fmtPrice(pr)}
                          </p>
                          <p className="text-[12px] text-stone mt-0.5">{it.freeShipping ? x.live.freeShip : x.live.shipNote}</p>
                          {it.stock > 0 && it.stock <= 5 && <p className="text-[11.5px] text-live mt-0.5">{x.common.stockLeft(it.stock)}</p>}
                          <div className="mt-auto pt-2 flex justify-end gap-2">
                            {canManage && isLive && i !== pinned && (
                              <button onClick={() => pinProduct(i)} className="h-9 px-3 rounded-full border border-line text-[12px]">Pin</button>
                            )}
                            <button
                              onClick={() => buy(it)}
                              disabled={it.stock === 0}
                              className="h-9 px-3 rounded-full border border-line text-[12.5px] disabled:opacity-40"
                            >
                              {x.live.addCart}
                            </button>
                            <button
                              onClick={() => { setGripSheet(false); openOrder(it); }}
                              disabled={it.stock === 0}
                              className="h-9 px-3.5 rounded-full border border-live text-live text-[12.5px] font-semibold flex items-center gap-1 disabled:opacity-40"
                            >
                              <ShoppingCart size={14} /> {it.stock === 0 ? x.common.soldOut : x.live.buy}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex-1 flex flex-col min-h-0">
                  <div className="flex-1 overflow-y-auto divide-y divide-line">
                    {cartLines.length === 0 && <p className="text-center text-stone text-sm py-16">{x.live.cartEmpty}</p>}
                    {cartLines.map((l) => (
                      <div key={l.key} className="flex gap-3 p-4 items-center">
                        <img src={l.img} alt="" className="w-16 h-20 object-cover rounded-lg bg-sand shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] truncate">{l.name}</p>
                          {l.size && <p className="text-[12px] text-stone">{l.size}</p>}
                          <p className="text-[15px] font-bold tabular-nums mt-0.5">{fmtPrice(l.price * l.qty)}</p>
                        </div>
                        <div className="flex items-center border border-line rounded-full">
                          <button onClick={() => setQty(l.key, l.qty - 1)} className="w-8 h-8 flex items-center justify-center" aria-label="-"><Minus size={13} /></button>
                          <span className="w-6 text-center text-[13px] tabular-nums">{l.qty}</span>
                          <button onClick={() => setQty(l.key, l.qty + 1)} className="w-8 h-8 flex items-center justify-center" aria-label="+"><Plus size={13} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                  {cartLines.length > 0 && (
                    <div className="p-4 border-t border-line pb-[max(env(safe-area-inset-bottom),16px)]">
                      <button
                        onClick={() => { setGripSheet(false); setCartOpen(true); }}
                        className="w-full h-12 rounded-xl bg-live text-ivory text-[15px] font-semibold"
                      >
                        {x.live.checkout} · {fmtPrice(cartTotal)}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {overlays}
      </div>
    );
  }

  if (immersive) return renderImmersive();

  return (
    <div className="container-lux pt-6 pb-24">
      <Link href="/live" className="inline-flex items-center gap-1 text-[11px] tracking-[0.2em] uppercase text-stone hover:text-ink mb-6">
        <ChevronLeft size={14} /> {t.all}
      </Link>

      <div className="grid gap-6 lg:gap-8 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)_340px]">
        {/* ───── STREAM ───── */}
        <div ref={containerRef} className="relative aspect-[9/16] max-h-[calc(100svh-var(--nav-h)-var(--bar-h))] w-full mx-auto bg-ink overflow-hidden [&:fullscreen]:max-h-screen [&:fullscreen]:aspect-auto [&:fullscreen]:h-screen">
          <VideoPlayer src={over || live.status === 'upcoming' ? undefined : live.streamUrl} poster={live.img} isLive={isLive} externalMuted={muted} onBlocked={sound.onBlocked} />
          {live.status === 'upcoming' && !sched && (
          <div className="absolute inset-0 bg-ink flex flex-col items-center justify-center gap-3 text-ivory text-center px-8">
            <span className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
            <p className="text-[18px] font-bold">{x.multi.soon}</p>
            <p className="text-[13.5px] text-ivory/70">{x.multi.soonSub}</p>
          </div>
        )}
        {over && (
          <div className="absolute inset-0 bg-ink/80 flex flex-col items-center justify-center gap-4 text-ivory px-8 text-center">
            <p className="text-[20px] font-bold">{x.live.ended}</p>
            <button onClick={() => router.push('/live')} className="h-11 px-6 rounded-full bg-ivory text-ink text-[14px] font-semibold">{t.all}</button>
          </div>
        )}
          <div className="absolute inset-0 bg-gradient-to-b from-ink/50 via-transparent to-ink/80 pointer-events-none" />
        {/* the browser is waiting for a first touch — anywhere will do */}
        {live.streamUrl && sound.waiting && isLive && (
          <div className="absolute top-[42%] left-1/2 -translate-x-1/2 z-10 w-max max-w-[86%] pointer-events-none flex items-center gap-2 bg-black/60 backdrop-blur-md rounded-full px-4 py-2.5 text-[13.5px] text-ivory fade-up">
            <VolumeX size={16} className="shrink-0 animate-pulse" /> {x.live.tapUnmute}
          </div>
        )}

          {/* top bar */}
          <div className="absolute top-0 inset-x-0 p-4 flex items-start justify-between text-ivory">
            <div className="flex items-center gap-2.5">
              <img src={live.hostAvatar} alt="" className="w-9 h-9 rounded-full object-cover ring-1 ring-ivory/50" />
              <div>
                <p className="text-[13px] leading-tight">@{live.host}</p>
                {follow.canFollow && (
                  <button onClick={follow.toggle} className="text-[10px] tracking-[0.18em] uppercase text-ivory/70 hover:text-ivory">{follow.following ? `✓ ${x.live.following}` : `+ ${x.live.follow}`}</button>
                )}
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
                  aria-label={x.live.fullscreen}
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
          {/* pinned message overlay — visible on video for everyone */}
          {pinnedChat && isLive && (
            <div className="absolute top-[4.5rem] inset-x-3 bg-gold/95 text-ink px-3 py-2 flex items-start gap-2 fade-up">
              <Pin size={12} className="shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-semibold tracking-wide">{pinnedChat.userName === '__me__' ? (user?.name ?? x.live.guest) : pinnedChat.userName}</span>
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
              <button data-sound onClick={sound.toggle} className="w-10 h-10 rounded-full bg-ink/40 backdrop-blur flex items-center justify-center" aria-label={t.sound}>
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

        {/* mobile bottom bar: product button + chat input */}
        {isLive && (
          <div className="lg:hidden -mt-2 flex items-center border-b border-ink/30">
            {items.length > 0 && (
              <button
                onClick={() => setShowSheet(true)}
                className="shrink-0 flex items-center gap-1.5 h-11 px-3 bg-gold/90 hover:bg-gold text-ink text-[11px] font-semibold transition-colors"
              >
                <ShoppingBag size={13} />
                <span>{t.liveProducts(items.length)}</span>
              </button>
            )}
            <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex-1 flex focus-within:border-ink">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t.ask}
                className="flex-1 bg-transparent px-3 py-3 text-sm outline-none placeholder:text-mute" />
              <button type="submit" className="px-2 text-stone" aria-label={t.send}><Send size={16} strokeWidth={1.5} /></button>
            </form>
          </div>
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
                  <Square size={12} /> {x.live.end}
                </button>
                <button
                  onClick={deleteLive}
                  className="flex items-center gap-1.5 h-9 px-3 border border-live/40 text-live hover:bg-live hover:text-ivory transition-colors"
                  title={x.live.del}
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
                <div className="mt-6 flex gap-2">
                  <button onClick={() => buy(p)} className="btn btn-line flex-1">{isLive ? t.buyLive : t.add}</button>
                  <button onClick={() => openOrder(p)} className="btn btn-ink flex-1">{t.buyNow}</button>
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
            {items.length === 0 ? (
              <p className="text-sm text-stone py-8 text-center border border-dashed border-line">{x.live.noneSelected}</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {items.map((it, i) => {
                  const lp = live.livePrices?.[it.id];
                  const isCurrent = i === pinned && isLive;
                  return (
                    <div key={it.id} className={`relative group border transition-colors ${isCurrent ? 'border-live' : 'border-line hover:border-ink'}`}>
                      {isCurrent && (
                        <span className="absolute top-2 left-2 z-10 bg-live text-ivory text-[9px] tracking-widest uppercase px-2 py-0.5 pointer-events-none">{t.now}</span>
                      )}
                      {canManage && isLive && !isCurrent && (
                        <button
                          onClick={() => pinProduct(i)}
                          title={x.live.showNow}
                          className="absolute top-2 left-2 z-10 bg-ink/70 text-ivory text-[9px] tracking-widest uppercase px-2 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          Pin
                        </button>
                      )}
                      <button
                        onClick={() => canManage ? pinProduct(i) : setPinned(i)}
                        className="block w-full aspect-[3/4] bg-sand overflow-hidden"
                      >
                        <img src={it.img} alt={it.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                      </button>
                      <div className="p-3">
                        <p className="text-[12px] leading-snug mb-1 truncate">{it.name}</p>
                        <div className="flex items-baseline gap-1.5 mb-2">
                          <span className={`text-[13px] tabular-nums ${lp && isLive ? 'text-live' : ''}`}>
                            {fmtPrice(lp && isLive ? lp : it.price)}
                          </span>
                          {lp && isLive && <span className="text-[11px] text-mute line-through">{fmtPrice(it.price)}</span>}
                        </div>
                        {it.stock > 0 && it.stock <= 5 && (
                          <p className="text-[10px] text-live mb-2">{x.live.stockPcs(it.stock)}</p>
                        )}
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => buy(it)}
                            className="flex-1 h-8 border border-line hover:border-ink text-[9.5px] tracking-[0.15em] uppercase transition-colors"
                          >
                            {t.addShort}
                          </button>
                          <button
                            onClick={() => openOrder(it)}
                            className="flex-1 h-8 bg-ink text-ivory text-[9.5px] tracking-[0.15em] uppercase hover:bg-gold hover:text-ink transition-colors"
                          >
                            {t.buyNow}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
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

      {overlays}
    </div>
  );
}
