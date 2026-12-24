'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Package, Heart, LogOut, Store, ChevronRight, Clock, CheckCircle2, Truck, Home as HomeIcon,
  MapPin, HelpCircle, ShieldCheck, Globe, PlayCircle, XCircle,
} from 'lucide-react';
import { supabase, useAuth } from '@/lib/auth';
import { fmtPrice, type LiveSession, type Product } from '@/lib/catalog';
import { fetchUserOrders, fetchProductsByIds, type DbOrder } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import { getWishlist } from '@/lib/wishlist';
import { fetchLiveNow } from '@/lib/liveSessions';
import { useI18n, LANGS } from '@/lib/i18n';
import ProductCard from '@/components/ui/ProductCard';
import { useCoupons, isUsable } from '@/lib/coupons';
import QPayPay from '@/components/ui/QPayPay';
import MyDetails from '@/components/account/MyDetails';
import { useT } from '@/lib/tx';
import { authedPost } from '@/lib/push';
import { InstallCard, PushCard } from '@/components/pwa/AppCards';
import TrackingLine from '@/components/ui/TrackingLine';
import ReturnButton from '@/components/account/ReturnButton';
import { useBackClose } from '@/lib/useBackClose';
import { optionText } from '@/lib/order';
import { thumbOf } from '@/lib/img';
import ReviewButton from '@/components/product/ReviewButton';

const STATUS_TONE: Record<string, string> = {
  pending: 'text-amber-600 bg-amber-50',
  confirmed: 'text-sky-700 bg-sky-50',
  shipping: 'text-violet-700 bg-violet-50',
  delivered: 'text-emerald-700 bg-emerald-50',
  cancelled: 'text-stone bg-sand',
};

type Tab = 'orders' | 'wishlist';

export default function AccountPage() {
  const { user, loading, signOut } = useAuth();
  const { lang, setLang } = useI18n();
  const x = useT();
  const A = x.account;
  const router = useRouter();
  const [orders, setOrders] = useState<DbOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [wishIds, setWishIds] = useState<string[]>([]);
  const [onAir, setOnAir] = useState<LiveSession[]>([]);
  const [tab, setTab] = useState<Tab>('orders');
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const { coupons } = useCoupons();
  const [payFor, setPayFor] = useState<string[] | null>(null);
  const closePay = useBackClose(!!payFor, () => setPayFor(null));
  const [cancelling, setCancelling] = useState('');

  useEffect(() => {
    if (!loading && !user) router.replace('/login?from=/account');
  }, [user, loading, router]);

  const [orderImgs, setOrderImgs] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!user) return;
    // a payment made just before the page was closed is picked up here
    authedPost('/api/orders/reconcile', {}).then((r) => r?.json()).then((j) => {
      if (j?.settled > 0) fetchUserOrders(user.id).then(setOrders);
    }).catch(() => {});
    fetchUserOrders(user.id).then(async (data) => {
      setOrders(data);
      setOrdersLoading(false);
      const ids = [...new Set(data.map((o) => o.product_id).filter(Boolean))] as string[];
      if (ids.length) {
        const prods = await fetchProductsByIds(ids);
        setOrderImgs(Object.fromEntries(prods.map((p) => [p.id, thumbOf(p.img_url ?? '')])));
      }
    });
  }, [user]);

  useEffect(() => {
    const sync = () => setWishIds(getWishlist());
    sync();
    window.addEventListener('wishlist-change', sync);
    return () => window.removeEventListener('wishlist-change', sync);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!wishIds.length) { setWishlist([]); return; }
    fetchProductsByIds(wishIds).then((rows) => setWishlist(rows.map((r) => dbToProduct(r)).sort((a, b) => wishIds.indexOf(b.id) - wishIds.indexOf(a.id))));
  }, [wishIds]);

  useEffect(() => { fetchLiveNow().then((l) => setOnAir(l.slice(0, 8))); }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    orders.forEach((o) => { c[o.status] = (c[o.status] ?? 0) + 1; });
    return c;
  }, [orders]);

  // ordered together (one transaction → same time) and still waiting for payment: pay with one QR
  const waiting = (o: DbOrder) => o.payment_status !== 'paid' && o.status !== 'cancelled';
  const together = (o: DbOrder) => orders.filter((y) => y.created_at === o.created_at && waiting(y));
  async function cancelUnpaid(o: DbOrder) {
    if (!supabase || !confirm(x.inbox.cancelAsk(o.product_name ?? ''))) return;
    setCancelling(o.id);
    const { data, error } = await supabase.rpc('cancel_unpaid', { p_orders: [o.id] });
    setCancelling('');
    if (error || !data) { alert(x.ret.fail); return; }
    setOrders((os) => os.map((y) => (y.id === o.id ? { ...y, status: 'cancelled' } : y)));
  }
  const shownOrders = statusFilter ? orders.filter((o) => o.status === statusFilter) : orders;

  if (loading || !user) {
    return (
      <main className="min-h-[70vh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-line border-t-ink rounded-full animate-spin" />
      </main>
    );
  }

  const isSeller = user.role === 'seller' || user.role === 'admin';
  const steps = [
    { key: 'pending', label: A.stepPending, icon: Clock },
    { key: 'confirmed', label: A.stepConfirmed, icon: CheckCircle2 },
    { key: 'shipping', label: A.stepShipping, icon: Truck },
    { key: 'delivered', label: A.stepDelivered, icon: HomeIcon },
  ];

  return (
    <main className="bg-sand/40 min-h-screen pb-10">
      <div className="max-w-3xl mx-auto px-4 pt-5 md:pt-12 space-y-3">

        {/* profile card */}
        <section className="bg-paper rounded-2xl p-5 flex items-center gap-4">
          {user.avatar ? (
            <img src={user.avatar} alt="" className="w-16 h-16 rounded-full object-cover shrink-0" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-ink text-ivory flex items-center justify-center text-2xl font-semibold shrink-0">
              {user.name[0]?.toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-[19px] font-bold truncate">{user.name}</h1>
              {user.role !== 'buyer' && (
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider bg-gold/20 text-ink px-1.5 py-0.5 rounded">
                  {user.role === 'admin' ? A.admin : A.seller}
                </span>
              )}
            </div>
            <p className="text-[13px] text-stone truncate">{user.email}</p>
          </div>
        </section>

        <MyDetails />

        {/* seller shortcut */}
        {isSeller && (
          <Link href="/dashboard" className="bg-ink text-ivory rounded-2xl p-4 flex items-center gap-3 active:scale-[0.99] transition-transform">
            <span className="w-10 h-10 rounded-full bg-live flex items-center justify-center shrink-0"><Store size={18} /></span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold">{user.role === 'admin' ? A.adminPanel : A.myStore}</span>
              <span className="block text-[12px] text-ivory/60">{user.role === 'admin' ? A.adminPanelSub : A.myStoreSub}</span>
            </span>
            <ChevronRight size={18} className="text-ivory/60" />
          </Link>
        )}
        {!isSeller && (
          <Link href="/seller/apply" className="bg-paper rounded-2xl p-4 flex items-center gap-3 border border-gold/40 active:scale-[0.99] transition-transform">
            <span className="w-10 h-10 rounded-full bg-gold/25 flex items-center justify-center shrink-0"><Store size={18} /></span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold">{x.apply.become}</span>
              <span className="block text-[12px] text-stone">{x.apply.becomeSub}</span>
            </span>
            <ChevronRight size={18} className="text-mute" />
          </Link>
        )}
        {isSeller && (
          <Link href="/seller/store" className="bg-paper rounded-2xl p-4 flex items-center gap-3 active:scale-[0.99] transition-transform">
            <span className="w-10 h-10 rounded-full bg-sand flex items-center justify-center shrink-0"><Store size={18} /></span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold">{x.store.settings}</span>
              <span className="block text-[12px] text-stone">{x.store.settingsSub}</span>
            </span>
            <ChevronRight size={18} className="text-mute" />
          </Link>
        )}

        <PushCard seller={isSeller} />
        <InstallCard />

        {/* order status summary */}
        <section className="bg-paper rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-bold">{A.orderStatus}</h2>
            <button onClick={() => { setTab('orders'); setStatusFilter(null); }} className="text-[12px] text-stone flex items-center">
              {A.allN(orders.length)} <ChevronRight size={14} />
            </button>
          </div>
          <div className="grid grid-cols-4">
            {steps.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => { setTab('orders'); setStatusFilter(statusFilter === key ? null : key); }}
                className={`flex flex-col items-center gap-1 py-2 rounded-xl transition-colors ${statusFilter === key ? 'bg-sand' : ''}`}
              >
                <span className="relative">
                  <Icon size={24} strokeWidth={1.5} />
                  {(counts[key] ?? 0) > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-live text-ivory text-[10px] font-bold flex items-center justify-center">
                      {counts[key]}
                    </span>
                  )}
                </span>
                <span className="text-[11px] text-stone">{label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* coupons */}
        <section className="bg-paper rounded-2xl p-4">
          <h2 className="text-[15px] font-bold mb-3 flex items-center gap-1.5">🎟 {x.coupon.myCoupons} <span className="text-[12px] font-normal text-stone">{coupons.filter((c) => isUsable(c)).length}</span></h2>
          {coupons.length === 0 ? (
            <p className="text-[13px] text-stone">{x.coupon.none}</p>
          ) : (
            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4">
              {coupons.map((c) => {
                const ok = isUsable(c);
                return (
                  <div key={c.id} className={`shrink-0 w-56 rounded-xl border-2 border-dashed p-3 ${ok ? 'border-live bg-live/[0.04]' : 'border-line opacity-60'}`}>
                    <p className={`text-[20px] font-bold tabular-nums ${ok ? 'text-live' : 'text-stone'}`}>{fmtPrice(c.amount)}</p>
                    <p className="text-[12.5px] font-semibold">{c.kind === 'welcome' ? x.coupon.welcome : c.title}</p>
                    <p className="text-[11.5px] text-stone mt-0.5">
                      {c.used_at ? x.coupon.used
                        : !ok ? x.coupon.expired
                        : c.expires_at ? x.coupon.until(new Date(c.expires_at).toLocaleDateString()) : ''}
                      {c.min_order > 0 && ` · ${x.coupon.minOrder(fmtPrice(c.min_order))}`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* live now */}
        {onAir.length > 0 && (
          <section className="bg-paper rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-bold flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-live animate-pulse" /> {A.liveNow}</h2>
              <Link href="/live" className="text-[12px] text-stone flex items-center">{x.common.all} <ChevronRight size={14} /></Link>
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4">
              {onAir.map((l) => (
                <Link key={l.id} href={`/live/${l.id}`} className="shrink-0 w-[72px] flex flex-col items-center gap-1.5">
                  <span className="relative">
                    <img src={l.hostAvatar} alt="" className="w-16 h-16 rounded-full object-cover ring-2 ring-live ring-offset-2" />
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-live text-ivory text-[8px] font-bold px-1 rounded-sm">LIVE</span>
                  </span>
                  <span className="text-[11px] truncate w-full text-center">{l.host}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* orders / wishlist tabs */}
        <section className="bg-paper rounded-2xl overflow-hidden">
          <div className="grid grid-cols-2 border-b border-line">
            {([['orders', A.orders, Package, orders.length], ['wishlist', A.saved, Heart, wishIds.length]] as const).map(([k, label, Icon, n]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`h-12 flex items-center justify-center gap-1.5 text-[14px] border-b-2 -mb-px transition-colors ${tab === k ? 'border-ink font-semibold' : 'border-transparent text-stone'}`}
              >
                <Icon size={16} strokeWidth={1.6} /> {label} <span className="text-[12px] text-stone">{n}</span>
              </button>
            ))}
          </div>

          {tab === 'orders' ? (
            ordersLoading ? (
              <div className="py-12 flex justify-center"><div className="w-6 h-6 border-2 border-line border-t-ink rounded-full animate-spin" /></div>
            ) : shownOrders.length === 0 ? (
              <div className="py-12 text-center px-6">
                <Package size={32} strokeWidth={1} className="mx-auto text-mute" />
                <p className="text-[14px] text-stone mt-3">{statusFilter ? A.noOrdersFilter : A.noOrders}</p>
                <Link href="/live" className="inline-flex items-center gap-1.5 mt-4 h-10 px-5 rounded-full bg-ink text-ivory text-[13px]">
                  <PlayCircle size={15} /> {A.watchLive}
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {shownOrders.map((o) => {
                  const st = { label: (x.status as Record<string, string>)[o.status] ?? o.status, tone: STATUS_TONE[o.status] ?? 'text-stone bg-sand' };
                  return (
                    <li key={o.id} className="flex items-center gap-3 p-4">
                      {o.product_id && orderImgs[o.product_id] ? (
                        <Link href={`/shop/${o.product_id}`} className="w-14 h-14 rounded-lg bg-sand shrink-0 overflow-hidden">
                          <img src={orderImgs[o.product_id]} alt="" className={`w-full h-full object-cover ${o.status === 'cancelled' ? 'opacity-40' : ''}`} />
                        </Link>
                      ) : (
                        <div className="w-14 h-14 rounded-lg bg-sand shrink-0 flex items-center justify-center">
                          {o.status === 'cancelled' ? <XCircle size={20} className="text-mute" strokeWidth={1.25} /> : <Package size={20} className="text-mute" strokeWidth={1.25} />}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-medium truncate">{o.product_name ?? x.common.product}</p>
                        {optionText(o) && <p className="text-[12px] text-stone">{optionText(o)}</p>}
                        <p className="text-[12px] text-stone mt-0.5">{x.common.pcs(o.quantity)} · {new Date(o.created_at).toLocaleDateString(lang === 'ko' ? 'ko-KR' : lang === 'en' ? 'en-US' : 'mn-MN')}</p>
                        <span className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className={`inline-block text-[11px] font-medium px-1.5 py-0.5 rounded ${st.tone}`}>{st.label}</span>
                          <TrackingLine carrier={o.carrier} tracking={o.tracking_number} />
                        </span>
                        {o.product_id && (o.payment_status === 'paid' || o.status === 'shipping' || o.status === 'delivered') && (
                          <ReviewButton order={o} className="mt-1.5" />
                        )}
                        <div className="mt-1"><ReturnButton order={o} onChanged={(n) => setOrders((os) => os.map((y) => (y.id === n.id ? n : y)))} /></div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[14px] font-semibold tabular-nums">{fmtPrice(o.total ?? o.unit_price)}</p>
                        {o.payment_status === 'paid' ? (
                          <span className="text-[11px] text-emerald-700">{x.pay.paidBadge}</span>
                        ) : o.status !== 'cancelled' ? (
                          <span className="flex flex-col items-end gap-1 mt-1">
                            <button onClick={() => setPayFor(together(o).map((y) => y.id))} className="h-8 px-3 rounded-full bg-live text-ivory text-[12px] font-semibold">{together(o).length > 1 ? x.inbox.payAll(together(o).length) : x.pay.payNow}</button>
                            {o.status === 'pending' && <button onClick={() => cancelUnpaid(o)} disabled={cancelling === o.id} className="text-[11.5px] text-stone underline underline-offset-2 py-1">{x.inbox.cancel}</button>}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )
          ) : wishIds.length === 0 ? (
            <div className="py-12 text-center px-6">
              <Heart size={32} strokeWidth={1} className="mx-auto text-mute" />
              <p className="text-[14px] text-stone mt-3">{A.savedEmpty}</p>
              <Link href="/shop" className="inline-flex mt-4 h-10 px-5 items-center rounded-full bg-ink text-ivory text-[13px]">{x.common.browse}</Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-6 p-4">
              {wishlist.map((p) => <ProductCard key={p.id} p={p} />)}
            </div>
          )}
        </section>

        {/* menu */}
        <section className="bg-paper rounded-2xl divide-y divide-line">
          {[
            { href: '/track', icon: MapPin, label: A.track },
            { href: '/shipping', icon: Truck, label: A.shipping },
            { href: '/contact', icon: HelpCircle, label: A.help },
            { href: '/privacy', icon: ShieldCheck, label: A.privacy },
          ].map(({ href, icon: Icon, label }) => (
            <Link key={href} href={href} className="flex items-center gap-3 px-4 h-14 active:bg-sand/60">
              <Icon size={19} strokeWidth={1.5} className="text-stone" />
              <span className="flex-1 text-[14.5px]">{label}</span>
              <ChevronRight size={17} className="text-mute" />
            </Link>
          ))}
          <div className="flex items-center gap-3 px-4 h-14">
            <Globe size={19} strokeWidth={1.5} className="text-stone" />
            <span className="flex-1 text-[14.5px]">{A.language}</span>
            <div className="flex bg-sand rounded-full p-0.5">
              {LANGS.map((l) => (
                <button
                  key={l.key}
                  onClick={() => setLang(l.key)}
                  className={`h-7 px-3 rounded-full text-[12px] transition-colors ${lang === l.key ? 'bg-ink text-ivory' : 'text-stone'}`}
                >
                  {l.short}
                </button>
              ))}
            </div>
          </div>
        </section>

        {payFor && (
          <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center">
            <div className="absolute inset-0 bg-ink/50" onClick={closePay} />
            <div className="relative bg-paper w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[15px] font-bold">{x.pay.title}</p>
                <button onClick={closePay} className="text-stone text-[13px]">{x.common.close}</button>
              </div>
              <QPayPay
                orderIds={payFor}
                onPaid={() => {
                  setOrders((os) => os.map((o) => (payFor.includes(o.id) ? { ...o, payment_status: 'paid', status: o.status === 'pending' ? 'confirmed' : o.status } : o)));
                  setTimeout(() => setPayFor(null), 1500);
                }}
              />
            </div>
          </div>
        )}

        <button
          onClick={signOut}
          className="w-full bg-paper rounded-2xl h-14 flex items-center justify-center gap-2 text-[14.5px] text-live active:bg-sand/60"
        >
          <LogOut size={17} strokeWidth={1.6} /> {A.logout}
        </button>
      </div>
    </main>
  );
}
