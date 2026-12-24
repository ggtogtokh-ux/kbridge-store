'use client';

import { shrinkImage, mapLimit } from '@/lib/imageResize';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  BarChart2, Package, Radio, TrendingUp, Table2, Store as StoreIcon,
  Plus, Trash2, Play, Square, Eye,
  X, Check, Upload, Edit2, ShieldCheck, ClipboardList,
} from 'lucide-react';
import BrowserStreamer from '@/components/live/BrowserStreamer';
import { EnableOrderAlerts } from '@/components/layout/OrderNotifier';
import { authedPost } from '@/lib/push';
import { PushCard } from '@/components/pwa/AppCards';
import ScheduleManager from '@/components/dashboard/ScheduleManager';
import TrackingEditor from '@/components/dashboard/TrackingEditor';
import ReturnPanel from '@/components/dashboard/ReturnPanel';
import PendingRecordings from '@/components/dashboard/PendingRecordings';
import TagInput from '@/components/dashboard/TagInput';
import { optionText } from '@/lib/order';
import SalesTab from '@/components/dashboard/SalesTab';
import UsersTab from '@/components/admin/UsersTab';
import ApplicationsTab from '@/components/admin/ApplicationsTab';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/auth';
import { fmtPrice } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import {
  fetchMyStore, fetchAllStores, fetchStoreProducts, fetchStoreOrders, fetchAllOrders,
  insertProduct, deleteProduct, updateProduct, updateOrderStatus,
  type Store, type DbProduct, type DbOrder,
} from '@/lib/db';

type Tab = 'overview' | 'stores' | 'products' | 'live' | 'orders' | 'sales' | 'users' | 'applications';

/* stats computed from real data inside component */


const statusCls: Record<string, string> = {
  pending:   'bg-sand text-stone',
  confirmed: 'bg-line text-stone',
  shipping:  'bg-ink text-ivory',
  delivered: 'bg-sand text-stone',
  cancelled: 'bg-live/10 text-live',
};

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { d } = useI18n();
  const t = d.dashboard;
  const x = useT();
  const D = x.dash;
  const [tab, setTab] = useState<Tab>('overview');
  const [modal, setModal] = useState<'store' | 'product' | 'live' | null>(null);
  const [editingProduct, setEditingProduct] = useState<DbProduct | null>(null);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  type DbSession = { id: string; title: string; created_at: string; stream_url: string; status: string; ended_at: string | null; recording_uid?: string | null; replay_visible?: boolean | null };
  const [dbSessions, setDbSessions] = useState<DbSession[]>([]);
  const [myStore, setMyStore] = useState<Store | null>(null);
  const [myProducts, setMyProducts] = useState<DbProduct[]>([]);
  const [myOrders, setMyOrders] = useState<DbOrder[]>([]);
  const [allStores, setAllStores] = useState<Store[]>([]);

  const [followers, setFollowers] = useState(0);

  // Sellers only ever see THEIR store's lives; admins see all
  async function fetchSessions(storeIdArg?: string | null) {
    if (!supabase || !user) return;
    let q = supabase
      .from('live_sessions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30);
    if (user.role !== 'admin') {
      const sid = storeIdArg !== undefined ? storeIdArg : myStore?.id ?? (await fetchMyStore(user.id))?.id;
      if (!sid) { setDbSessions([]); return; }
      q = q.eq('store_id', sid);
    }
    const { data } = await q;
    if (data) setDbSessions(data as DbSession[]);
  }

  async function loadStoreData() {
    if (!user) return;
    const store = await fetchMyStore(user.id);
    setMyStore(store);
    fetchSessions(store?.id ?? null);
    if (store && supabase) {
      supabase.from('store_follows').select('user_id', { count: 'exact', head: true }).eq('store_id', store.id)
        .then(({ count }) => setFollowers(count ?? 0));
    }
    if (user.role === 'admin') {
      const [stores, orders] = await Promise.all([fetchAllStores(), fetchAllOrders()]);
      setAllStores(stores);
      setMyOrders(orders);
      if (store) {
        const prods = await fetchStoreProducts(store.id);
        setMyProducts(prods);
      }
    } else if (store) {
      const [prods, orders] = await Promise.all([fetchStoreProducts(store.id), fetchStoreOrders(store.id)]);
      setMyProducts(prods);
      setMyOrders(orders);
    }
  }

  useEffect(() => { if (user) fetchSessions(); }, [modal]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!loading && user) loadStoreData(); }, [user, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (user?.role !== 'admin') return;
    authedPost('/api/orders/reconcile', {}).then((r) => r?.json()).then((j) => { if (j?.settled > 0) loadStoreData(); }).catch(() => {});
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // open a tab from the URL (e.g. order notification → /dashboard?tab=orders)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('tab') as Tab | null;
    if (q && ['overview', 'stores', 'products', 'live', 'orders', 'sales', 'users', 'applications'].includes(q)) setTab(q); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  // Realtime: auto-refresh orders on new insert
  useEffect(() => {
    if (!supabase || !user) return;
    const ch = supabase
      .channel('dashboard-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        loadStoreData();
      })
      .subscribe();
    return () => { ch.unsubscribe(); };
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  async function endSession(id: string) {
    const res = await fetch('/api/live/end', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ sessionId: id }) });
    if (!res.ok && supabase) {
      await supabase.from('live_sessions').update({ status: 'replay', ended_at: new Date().toISOString() }).eq('id', id);
    }
    fetchSessions();
  }

  async function deleteSession(id: string) {
    if (!supabase) return;
    if (!dbSessions.some((x) => x.id === id)) return; // never touch lives outside this dashboard's scope
    const res = await fetch('/api/live/end', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ sessionId: id, action: 'delete' }) }).catch(() => null);
    if (!res?.ok) await supabase.from('live_sessions').delete().eq('id', id);
    setDbSessions((prev) => prev.filter((s) => s.id !== id));
  }

  useEffect(() => {
    if (!loading && !user) router.replace('/');
    if (!loading && user && user.role !== 'admin' && user.role !== 'seller') router.replace('/');
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center pt-[var(--nav-h)]">
        <div className="w-8 h-8 border-2 border-line border-t-ink rounded-full animate-spin" />
      </main>
    );
  }

  const isAdmin = user.role === 'admin';

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  // revenue = orders actually paid via QPay (older orders before payments existed count if not cancelled)
  const paidOrders = myOrders.filter(o => o.status !== 'cancelled' && (o.payment_status === 'paid' || o.payment_status == null));
  const monthOrders = paidOrders.filter(o => o.created_at >= monthStart);
  const monthRevenue = monthOrders.reduce((s, o) => s + (o.total ?? o.unit_price), 0);
  const totalRevenue = paidOrders.reduce((s, o) => s + (o.total ?? o.unit_price), 0);
  const unitsSold = paidOrders.reduce((s, o) => s + (o.quantity ?? 1), 0);
  const soldBy = new Map<string, number>();
  paidOrders.forEach(o => { if (o.product_id) soldBy.set(o.product_id, (soldBy.get(o.product_id) ?? 0) + (o.quantity ?? 1)); });
  const topProducts = [...myProducts].sort((a, b) => (soldBy.get(b.id) ?? 0) - (soldBy.get(a.id) ?? 0));
  const liveLive = dbSessions.filter(s => s.status === 'live').length;

  const SC = x.scope;
  const realStats = isAdmin ? [
    { label: D.revMonth, value: fmtPrice(monthRevenue), delta: D.ordersN(monthOrders.length), up: true, sub: D.thisMonth },
    { label: D.totalStores, value: String(allStores.length), delta: D.registered, up: true, sub: D.active },
    { label: D.liveNow, value: String(liveLive), delta: D.totalN(dbSessions.length), up: liveLive > 0, sub: D.live },
    { label: D.totalProducts, value: String(myProducts.length), delta: D.ordersN(myOrders.length), up: true, sub: D.total },
  ] : [
    { label: D.revMonth, value: fmtPrice(monthRevenue), delta: D.ordersN(monthOrders.length), up: true, sub: D.thisMonth },
    { label: SC.totalRevenue, value: fmtPrice(totalRevenue), delta: D.ordersN(paidOrders.length), up: true, sub: SC.allTime },
    { label: SC.sold, value: SC.pcs(unitsSold), delta: SC.products(myProducts.length), up: true, sub: SC.lives(dbSessions.length) },
    { label: SC.followers, value: String(followers), delta: liveLive > 0 ? `● ${D.liveNow}` : SC.lives(dbSessions.length), up: liveLive > 0, sub: myStore?.name ?? '' },
  ];

  const tabs: [Tab, React.ReactNode, string][] = [
    ['overview',  <BarChart2 key="overview" size={14} />, t.tabs.overview],
    ...(isAdmin ? [['stores', <StoreIcon key="stores" size={14} />, t.tabs.stores] as [Tab, React.ReactNode, string]] : []),
    ['products', <Package key="products" size={14} />, t.tabs.products],
    ['live',     <Radio key="live" size={14} />,   t.tabs.live],
    ['orders',   <TrendingUp key="orders" size={14} />, t.tabs.orders],
    ['sales',    <Table2 key="sales" size={14} />, x.sales.cols.title],
    ...(isAdmin ? [['users', <ShieldCheck key="users" size={14} />, x.users.tab] as [Tab, React.ReactNode, string]] : []),
    ...(isAdmin ? [['applications', <ClipboardList key="applications" size={14} />, x.apply.tab] as [Tab, React.ReactNode, string]] : []),
  ];


  return (
    <main className="pt-[var(--nav-h)] min-h-screen bg-ivory">
      <div className="container-lux pt-10 pb-24">

        {/* Header */}
        {!isAdmin && !myStore && (
          <Link href="/seller/store" className="mb-4 flex items-center gap-4 rounded-xl bg-ink text-ivory p-5">
            <StoreIcon size={26} className="shrink-0 text-gold" />
            <span className="flex-1">
              <span className="block text-[16px] font-semibold">{x.scope.noStoreTitle}</span>
              <span className="block text-[13px] text-ivory/70">{x.scope.noStoreSub}</span>
            </span>
            <span className="shrink-0 h-10 px-4 rounded-full bg-live text-[13px] font-semibold flex items-center">{x.scope.createStore}</span>
          </Link>
        )}
        <div className="mb-4 space-y-3"><PushCard seller className="border border-line" /><EnableOrderAlerts /></div>
        {isAdmin && (
          <button
            onClick={async () => {
              const w = window.open('', '_blank'); // open first so the popup isn't blocked
              const tok = supabase ? (await supabase.auth.getSession()).data.session?.access_token : '';
              const res = await fetch('/api/admin/qpay-test', { headers: tok ? { Authorization: `Bearer ${tok}` } : {} });
              const text = JSON.stringify(await res.json().catch(() => ({ ok: false, status: res.status })), null, 2);
              if (w) {
                w.document.title = 'QPay test';
                const pre = w.document.createElement('pre');
                pre.style.cssText = 'font:14px/1.5 monospace;padding:16px;white-space:pre-wrap';
                pre.textContent = text;
                w.document.body.appendChild(pre);
              } else {
                alert(text);
              }
            }}
            className="mb-4 h-9 px-4 rounded-full border border-line text-[12.5px] hover:border-ink"
          >
            🧪 QPay test
          </button>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10 border-b border-line pb-8">
          <div>
            <p className="eyebrow mb-2">{isAdmin ? 'Admin · KBridge.Store' : t.sellerLabel}</p>
            <h1 className="display text-[36px]">Dashboard</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/seller/store" className="btn btn-line h-10 px-5 text-xs flex items-center gap-2">
              <StoreIcon size={14} /> {x.store.settings}
            </Link>
            {isAdmin && (
              <button onClick={() => setModal('store')} className="btn btn-line h-10 px-5 text-xs flex items-center gap-2">
                <StoreIcon size={14} /> {t.addStore}
              </button>
            )}
            <button onClick={() => setModal('live')} className="btn btn-line h-10 px-5 text-xs flex items-center gap-2">
              <Radio size={14} /> {t.startLive}
            </button>
            <button onClick={() => setModal('product')} className="btn btn-ink h-10 px-5 text-xs flex items-center gap-2">
              <Plus size={14} /> {t.addProduct}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-8 border-b border-line mb-10 overflow-x-auto no-scrollbar">
          {tabs.map(([key, icon, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-2 pb-3 text-sm border-b-2 whitespace-nowrap transition-colors ${
                tab === key ? 'border-ink text-ink' : 'border-transparent text-stone hover:text-ink'
              }`}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        {/* ── OVERVIEW ── */}
        {tab === 'overview' && (
          <div className="space-y-10">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {realStats.map((s, i) => (
                <div key={i} className="border border-line p-6">
                  <p className="text-xs text-stone mb-3">{s.label}</p>
                  <p className="display text-3xl">{s.value}</p>
                  <p className="text-xs text-emerald-600 mt-1">{s.delta}</p>
                  <p className="text-xs text-mute mt-0.5">{s.sub}</p>
                </div>
              ))}
            </div>

            {/* Top stores */}
            {isAdmin && allStores.length > 0 && (
              <div>
                <h2 className="display text-xl mb-5">{t.storesTitle}</h2>
                <div className="border-y border-line divide-y divide-line">
                  {allStores.map(s => (
                    <div key={s.id} className="flex items-center gap-5 py-4">
                      <div className="w-10 h-10 bg-sand flex items-center justify-center shrink-0">
                        <StoreIcon size={18} strokeWidth={1.25} className="text-stone" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{s.name}</p>
                        <p className="text-xs text-stone mt-0.5">{s.name_ko ?? ''}{s.category ? ` · ${s.category}` : ''}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs text-stone mt-0.5">{new Date(s.created_at).toLocaleDateString('mn-MN')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top products */}
            <div>
              <h2 className="display text-xl mb-5">{t.productsTitle}</h2>
              <div className="border-y border-line divide-y divide-line">
                {topProducts.slice(0, 5).map((p: DbProduct, i: number) => (
                  <div key={p.id} className="flex items-center gap-5 py-4">
                    <span className="display text-2xl text-mute w-7 shrink-0">{i + 1}</span>
                    {p.img_url
                      ? <img src={p.img_url} alt="" className="w-10 h-14 object-cover bg-sand shrink-0" />
                      : <div className="w-10 h-14 bg-sand shrink-0" />
                    }
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{p.name}</p>
                      {p.name_ko && <p className="text-xs text-stone mt-0.5">{p.name_ko}</p>}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm tabular-nums">{fmtPrice(p.price)}</p>
                      <p className="text-xs text-stone mt-0.5">{(soldBy.get(p.id) ?? 0) > 0 ? SC.soldN(soldBy.get(p.id) ?? 0) : t.stock(p.stock)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── STORES (admin only) ── */}
        {tab === 'stores' && isAdmin && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-stone">{t.storeCount(allStores.length)}</p>
              <button onClick={() => setModal('store')} className="btn btn-ink h-9 px-4 text-xs flex items-center gap-2">
                <Plus size={13} /> {t.add}
              </button>
            </div>
            {allStores.length === 0 ? (
              <div className="border border-dashed border-line py-16 text-center text-stone text-sm">
                {D.noStores}
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5">
                {allStores.map(s => (
                  <div key={s.id} className="border border-line p-6">
                    <div className="flex items-start justify-between mb-5">
                      <div>
                        <p className="display text-xl">{s.name}</p>
                        {s.name_ko && <p className="text-sm text-stone mt-0.5">{s.name_ko}</p>}
                        {s.category && <p className="text-xs text-mute mt-0.5">{s.category}</p>}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setEditingStore(s); setModal('store'); }}
                          className="p-1.5 text-stone hover:text-ink transition-colors"
                        >
                          <Edit2 size={14} strokeWidth={1.5} />
                        </button>
                        <button
                          onClick={async () => {
                            if (!supabase || !confirm(t.deleteConfirm)) return;
                            await supabase.from('stores').delete().eq('id', s.id);
                            setAllStores(prev => prev.filter(x => x.id !== s.id));
                          }}
                          className="p-1.5 text-stone hover:text-live transition-colors"
                        >
                          <Trash2 size={14} strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                    <div className="border-t border-line pt-4">
                      <p className="text-xs text-stone">{D.createdAt(new Date(s.created_at).toLocaleDateString())}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── PRODUCTS ── */}
        {tab === 'products' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-stone">{t.productCount(myProducts.length)}</p>
              <button onClick={() => setModal('product')} className="btn btn-ink h-9 px-4 text-xs flex items-center gap-2">
                <Plus size={13} /> {t.add}
              </button>
            </div>
            {myProducts.length === 0 ? (
              <div className="border border-dashed border-line py-16 text-center text-stone text-sm">
                {D.noProducts}
              </div>
            ) : (
              <div className="border-y border-line divide-y divide-line">
                {myProducts.map(p => (
                  <div key={p.id} className="flex items-center gap-5 py-4">
                    {p.img_url
                      ? <img src={p.img_url} alt="" className="w-12 h-16 object-cover bg-sand shrink-0" />
                      : <div className="w-12 h-16 bg-sand shrink-0 flex items-center justify-center"><Package size={18} className="text-stone" /></div>
                    }
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate">{p.name}</p>
                      {p.name_ko && <p className="text-xs text-stone mt-0.5">{p.name_ko}</p>}
                      <p className="text-xs text-stone mt-0.5">{t.stock(p.stock)} {p.free_shipping && `· ${D.freeShip}`}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm tabular-nums">{fmtPrice(p.price)}</p>
                      {p.original_price && <p className="text-xs text-mute line-through mt-0.5">{fmtPrice(p.original_price)}</p>}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() => { setEditingProduct(p); setModal('product'); }}
                        className="p-2 text-stone hover:text-ink transition-colors"
                      >
                        <Edit2 size={14} strokeWidth={1.5} />
                      </button>
                      <button
                        onClick={async () => { if (confirm(t.deleteConfirm)) { await deleteProduct(p.id); loadStoreData(); } }}
                        className="p-2 text-stone hover:text-live transition-colors"
                      >
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── LIVE ── */}
        {tab === 'live' && (
          <div>
            <PendingRecordings onSaved={() => fetchSessions()} />
            {myStore && <ScheduleManager storeId={myStore.id} />}
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-stone">{t.liveCount(dbSessions.length)}</p>
              <button onClick={() => setModal('live')} className="btn btn-ink h-9 px-4 text-xs flex items-center gap-2">
                <Plus size={13} /> {t.addLive}
              </button>
            </div>

            {/* Supabase sessions */}
            {dbSessions.length > 0 && (
              <div className="mb-8">
                <p className="eyebrow mb-3">{t.myLives}</p>
                <div className="border-y border-line divide-y divide-line">
                  {dbSessions.map(s => {
                    const isLive = s.status === 'live';
                    return (
                      <div key={s.id} className="py-3">
                        <div className="flex items-center gap-4">
                          <div className={`w-2 h-2 rounded-full shrink-0 ${isLive ? 'bg-live' : 'bg-line'}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm truncate">{s.title || t.noTitle}</p>
                            <p className="text-xs text-stone mt-0.5">{new Date(s.created_at).toLocaleString('mn-MN')} · {isLive ? 'LIVE' : s.status}</p>
                            {isLive ? (
                              s.stream_url
                                ? <p className="text-xs text-emerald-600 mt-0.5 truncate">✓ {s.stream_url}</p>
                                : <p className="text-xs text-live mt-0.5">⚠ {t.noStreamUrl}</p>
                            ) : (
                              <p className="text-xs mt-0.5 flex items-center gap-2">
                                <span className={s.recording_uid || (s.stream_url && !/webRTC/i.test(s.stream_url)) ? 'text-emerald-700' : 'text-stone'}>
                                  {s.recording_uid || (s.stream_url && !/webRTC/i.test(s.stream_url)) ? `● ${x.rec.replayOk}` : x.rec.noReplay}
                                </span>
                                <span className="text-stone">· {s.replay_visible === false ? x.rec.hidden : x.rec.visible}</span>
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <a href={`/live/${s.id}`} target="_blank" rel="noopener noreferrer" className="p-2 text-stone hover:text-ink transition-colors" title={D.view}>
                              <Eye size={15} strokeWidth={1.5} />
                            </a>
                            {isLive && (
                              <button
                                onClick={() => endSession(s.id)}
                                className="btn btn-ink h-8 px-3 text-xs flex items-center gap-1.5"
                              >
                                <Square size={11} /> {t.endLive}
                              </button>
                            )}
                            {!isLive && (
                              <button
                                onClick={async () => {
                                  if (!supabase) return;
                                  const next = s.replay_visible === false;
                                  await supabase.from('live_sessions').update({ replay_visible: next }).eq('id', s.id);
                                  setDbSessions((prev) => prev.map((v) => (v.id === s.id ? { ...v, replay_visible: next } : v)));
                                }}
                                className="h-8 px-3 rounded-full border border-line text-[11.5px]"
                              >
                                {s.replay_visible === false ? x.rec.show : x.rec.hide}
                              </button>
                            )}
                            <button
                              onClick={() => { if (confirm(t.deleteConfirm)) deleteSession(s.id); }}
                              className="p-2 text-stone hover:text-live transition-colors"
                            >
                              <Trash2 size={15} strokeWidth={1.5} />
                            </button>
                          </div>
                        </div>
                        {isLive && !s.stream_url && (
                          <UpdateStreamUrl sessionId={s.id} onUpdated={fetchSessions} />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {dbSessions.length === 0 && (
              <div className="border border-dashed border-line py-20 text-center">
                <Radio size={32} strokeWidth={1} className="mx-auto mb-4 text-mute" />
                <p className="text-sm text-stone mb-2">{D.noLives}</p>
                <p className="text-xs text-mute mb-6">{D.noLivesSub}</p>
                <button onClick={() => setModal('live')} className="btn btn-ink h-10 px-6 text-xs flex items-center gap-2 mx-auto">
                  <Play size={13} /> {D.startLive}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── ORDERS ── */}
        {tab === 'users' && isAdmin && <UsersTab />}
        {tab === 'applications' && isAdmin && <ApplicationsTab />}

        {tab === 'sales' && <SalesTab isAdmin={isAdmin} storeId={myStore?.id} stores={isAdmin ? allStores : myStore ? [myStore] : []} />}

        {tab === 'orders' && (
          <div>
            <OrdersTab isAdmin={isAdmin} myOrders={myOrders} statusCls={statusCls} t={t} updateOrderStatus={updateOrderStatus} loadStoreData={loadStoreData} />
          </div>
        )}
      </div>

      {/* Modals */}
      {modal === 'store'   && <StoreModal   onClose={() => { setModal(null); setEditingStore(null); }} userId={user.id} onSaved={() => { loadStoreData(); setModal(null); setEditingStore(null); }} editStore={editingStore ?? undefined} />}
      {modal === 'product' && <ProductModal onClose={() => { setModal(null); setEditingProduct(null); }} storeId={myStore?.id ?? null} onSaved={loadStoreData} editProduct={editingProduct ?? undefined} />}
      {modal === 'live'    && <LiveModal    onClose={() => setModal(null)} products={myProducts} onStart={() => fetchSessions()} />}
    </main>
  );
}

function OrdersTab({ isAdmin, myOrders, statusCls, t, updateOrderStatus, loadStoreData }: {
  isAdmin: boolean; myOrders: DbOrder[]; statusCls: Record<string, string>;
  t: { ordersCount: (n: number) => string; orderStatus: Record<string, string>; deleteConfirm: string };
  updateOrderStatus: (id: string, status: DbOrder['status']) => Promise<void>;
  loadStoreData: () => void;
}) {
  const [filter, setFilter] = useState<DbOrder['status'] | 'all'>('all');
  const statusKeys: (DbOrder['status'] | 'all')[] = ['all', 'pending', 'confirmed', 'shipping', 'delivered', 'cancelled'];
  const x = useT();
  const D = x.dash;
  const P = x.pay;
  const statusMnMap: Record<string, string> = D.status;

  const filtered = filter === 'all' ? myOrders : myOrders.filter(o => o.status === filter);
  const counts: Record<string, number> = { all: myOrders.length };
  for (const o of myOrders) counts[o.status] = (counts[o.status] ?? 0) + 1;

  return (
    <>
      <div className="flex gap-1 flex-wrap mb-6">
        {statusKeys.map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 h-7 text-xs transition-colors ${filter === s ? 'bg-ink text-ivory' : 'bg-sand text-stone hover:text-ink'}`}
          >
            {statusMnMap[s]} {counts[s] ? `(${counts[s]})` : ''}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <div className="border border-dashed border-line py-16 text-center text-stone text-sm">
          {D.noOrders}
        </div>
      ) : (
        <div className="border-t border-line">
          {filtered.map(o => (
                  <div key={o.id} className="py-5 border-b border-line">
                    <div className="flex items-start gap-4">
                      <div className="flex-1 min-w-0 space-y-1">
                        {o.product_name ? (
                          <p className="text-sm font-medium">{o.product_name} {optionText(o) && <span className="font-semibold">({optionText(o)}) </span>}<span className="text-stone font-normal">· ×{o.quantity}</span></p>
                        ) : (
                          <p className="text-sm text-mute italic">{D.noProductInfo}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-stone">
                          <span>{o.customer_name ?? D.noName}</span>
                          <span className={`px-1.5 rounded text-[10px] font-semibold ${o.payment_status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                            {o.payment_status === 'paid' ? P.paidBadge : P.unpaid}
                          </span>
                          {o.buyer_email && <span className="text-mute">{o.buyer_email}</span>}
                          {o.phone && <span>{o.phone}</span>}
                          <span className="text-mute">{new Date(o.created_at).toLocaleDateString('mn-MN')}</span>
                        </div>
                        {o.address && <p className="text-xs text-mute truncate">{o.address}</p>}
                        {(o.shipping_fee ?? 0) > 0 && <p className="text-xs text-mute">{x.order.shipping}: {fmtPrice(o.shipping_fee!)}</p>}
                        <TrackingEditor order={o} onSaved={loadStoreData} />
                        <ReturnPanel order={o} isAdmin={isAdmin} onDone={loadStoreData} />
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <p className="text-sm tabular-nums">{fmtPrice(o.total ?? o.unit_price)}</p>
                        <select
                          value={o.status}
                          onChange={async e => {
                            await updateOrderStatus(o.id, e.target.value as DbOrder['status']);
                            loadStoreData();
                          }}
                          className={`text-xs px-2 py-1 border-0 outline-none cursor-pointer ${statusCls[o.status] ?? 'bg-sand text-stone'}`}
                        >
                          {(['pending','confirmed','shipping','delivered','cancelled'] as const).map(s => (
                            <option key={s} value={s}>{t.orderStatus[s]}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
        </div>
      )}
    </>
  );
}

/* ── Shared modal shell ── */
function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4">
      <div className="bg-ivory w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-line">
          <h2 className="display text-xl">{title}</h2>
          <button onClick={onClose} className="text-stone hover:text-ink transition-colors"><X size={18} strokeWidth={1.25} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="eyebrow block mb-1.5">{label}</label>
      {children}
    </div>
  );
}

const inputCls = 'w-full border border-line focus:border-ink outline-none px-3 h-10 text-sm bg-transparent transition-colors';
const textareaCls = 'w-full border border-line focus:border-ink outline-none px-3 py-2.5 text-sm bg-transparent resize-none transition-colors';

/* ── Store modal ── */
function StoreModal({ onClose, userId, onSaved, editStore }: { onClose: () => void; userId: string; onSaved: () => void; editStore?: Store }) {
  const D = useT().dash;
  const isEdit = Boolean(editStore);
  const [name, setName] = useState(editStore?.name ?? '');
  const [nameKo, setNameKo] = useState(editStore?.name_ko ?? '');
  const [category, setCategory] = useState(editStore?.category ?? 'clothing');
  const [description, setDescription] = useState(editStore?.description ?? '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !name) return;
    setSaving(true); setErr('');
    let error;
    if (isEdit && editStore) {
      ({ error } = await supabase.from('stores').update({ name, name_ko: nameKo || null, category, description: description || null }).eq('id', editStore.id));
    } else {
      ({ error } = await supabase.from('stores').insert({ owner_id: userId, name, name_ko: nameKo || null, category, description: description || null }));
    }
    setSaving(false);
    if (error) { setErr(error.message); return; }
    onSaved();
    onClose();
  }

  return (
    <ModalShell title={isEdit ? D.editStore : D.addStore} onClose={onClose}>
      <form className="p-6 space-y-4" onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-4">
          <Field label={D.storeNameMn}><input required value={name} onChange={e => setName(e.target.value)} placeholder="SneakersMN" className={inputCls} /></Field>
          <Field label={D.storeNameKo}><input value={nameKo} onChange={e => setNameKo(e.target.value)} placeholder="스니커즈MN" className={inputCls} /></Field>
          <Field label={D.category}>
            <input
              value={category}
              onChange={e => setCategory(e.target.value)}
              list="category-options"
              placeholder={D.categoryPh}
              className={inputCls}
            />
            <datalist id="category-options">
              {D.cats.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </datalist>
          </Field>
        </div>
        <Field label={D.descOpt}>
          <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder={D.storeDescPh} className={textareaCls} />
        </Field>
        {err && <p className="text-xs text-live">{err}</p>}
        <button type="submit" disabled={saving || !name} className="btn btn-ink w-full h-11 text-xs flex items-center justify-center gap-2 disabled:opacity-50">
          {saving ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" /> : isEdit ? D.save : D.addStore}
        </button>
      </form>
    </ModalShell>
  );
}

/* ── Product modal ── */
const MAX_PRODUCT_IMAGES = 15;

function ProductModal({ onClose, storeId, onSaved, editProduct }: { onClose: () => void; storeId: string | null; onSaved: () => void; editProduct?: DbProduct }) {
  const D = useT().dash;
  const isEdit = Boolean(editProduct);
  const [name, setName] = useState(editProduct?.name ?? '');
  const [nameKo, setNameKo] = useState(editProduct?.name_ko ?? '');
  const [category, setCategory] = useState(editProduct?.category ?? 'Хувцас');
  const [price, setPrice] = useState(editProduct ? String(editProduct.price) : '');
  const [origPrice, setOrigPrice] = useState(editProduct?.original_price ? String(editProduct.original_price) : '');
  const [stock, setStock] = useState(editProduct ? String(editProduct.stock) : '');
  // existing images (url) + newly picked files (file); order = display order, first = main
  const [imgFiles, setImgFiles] = useState<{ url?: string; file?: File; preview: string }[]>(() => {
    const g = editProduct?.gallery_urls?.length ? editProduct.gallery_urls : editProduct?.img_url ? [editProduct.img_url] : [];
    return g.map((url) => ({ url, preview: url }));
  });
  const [limitMsg, setLimitMsg] = useState(false);
  const [description, setDescription] = useState(editProduct?.description ?? '');
  const [freeShipping, setFreeShipping] = useState(editProduct?.free_shipping ?? false);
  const O = useT().opt;
  const [sizes, setSizes] = useState<string[]>(editProduct?.sizes ?? []);
  const [colors, setColors] = useState<string[]>(editProduct?.colors ?? []);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [err, setErr] = useState('');

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setImgFiles(prev => {
      const room = MAX_PRODUCT_IMAGES - prev.length;
      setLimitMsg(files.length > room);
      return [...prev, ...files.slice(0, Math.max(0, room)).map(file => ({ file, preview: URL.createObjectURL(file) }))];
    });
    e.target.value = '';
  }

  function removeImg(i: number) {
    setImgFiles(prev => prev.filter((_, idx) => idx !== i));
    setLimitMsg(false);
  }

  function makeMain(i: number) {
    setImgFiles(prev => [prev[i], ...prev.filter((_, idx) => idx !== i)]);
  }

  function moveImg(i: number, dir: -1 | 1) {
    setImgFiles(prev => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  async function uploadImage(file: File): Promise<string | null> {
    if (!supabase) return null;
    const ext = file.name.split('.').pop() ?? 'jpg';
    const path = `products/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from('product-images').upload(path, file, { cacheControl: '3600', upsert: false });
    if (error) { console.error('[upload]', error); return null; }
    const { data } = supabase.storage.from('product-images').getPublicUrl(path);
    return data.publicUrl;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isEdit && !storeId) { setErr(D.createStoreFirst); return; }
    if (!name || !price) return;
    setSaving(true); setErr('');

    // upload only the new files (3 at a time, shrunk first); keep existing urls in place
    const newCount = imgFiles.filter(f => f.file).length;
    let done = 0, failed = -1;
    if (newCount) setUploadProgress(D.uploadingImg(0, newCount));
    const urls = await mapLimit(imgFiles, 3, async (item, i) => {
      if (item.url) return item.url;
      const url = await uploadImage(await shrinkImage(item.file!));
      if (!url && failed < 0) failed = i;
      setUploadProgress(D.uploadingImg(++done, newCount));
      return url;
    });
    setUploadProgress('');
    if (failed >= 0) { setErr(D.imgFail(failed + 1)); setSaving(false); return; }
    const gallery = urls.filter(Boolean) as string[];

    if (isEdit && editProduct) {
      const ok = await updateProduct(editProduct.id, {
        name, name_ko: nameKo || null, category: category || null,
        price: parseInt(price), original_price: origPrice ? parseInt(origPrice) : null,
        stock: stock ? parseInt(stock) : 0,
        img_url: gallery[0] ?? null, gallery_urls: gallery.length > 0 ? gallery : null,
        description: description || null, free_shipping: freeShipping,
        sizes: sizes.length ? sizes : null, colors: colors.length ? colors : null,
      });
      setSaving(false);
      if (!ok) { setErr(D.saveFail); return; }
    } else {
      const result = await insertProduct({
        store_id: storeId!,
        name, name_ko: nameKo || null, category: category || null,
        price: parseInt(price), original_price: origPrice ? parseInt(origPrice) : null,
        stock: stock ? parseInt(stock) : 0,
        img_url: gallery[0] ?? null, gallery_urls: gallery.length > 0 ? gallery : null,
        description: description || null, free_shipping: freeShipping,
        sizes: sizes.length ? sizes : null, colors: colors.length ? colors : null,
      });
      setSaving(false);
      if (!result) { setErr(D.saveFail); return; }
    }
    onSaved();
    onClose();
  }

  return (
    <ModalShell title={isEdit ? D.editProduct : D.addProduct} onClose={onClose}>
      <form className="p-6 space-y-4" onSubmit={handleSubmit}>
        <Field label={`${D.images(imgFiles.length).replace(/\s*\(\d+\)/, '')} (${imgFiles.length}/${MAX_PRODUCT_IMAGES})`}>
          <div className="grid grid-cols-3 gap-2">
            {imgFiles.map((item, i) => (
              <div key={item.preview} className="relative aspect-square bg-sand overflow-hidden">
                <img src={item.preview} alt="" className="w-full h-full object-cover" />
                {i === 0 ? (
                  <span className="absolute top-1 left-1 bg-gold text-ink text-[9px] px-1.5 py-0.5 font-semibold">{D.main}</span>
                ) : (
                  <button type="button" onClick={() => makeMain(i)} className="absolute top-1 left-1 bg-ink/70 text-ivory text-[9px] px-1.5 py-0.5">★ {D.main}</button>
                )}
                <button type="button" onClick={() => removeImg(i)} aria-label="remove"
                  className="absolute top-1 right-1 w-6 h-6 bg-ink/70 text-ivory flex items-center justify-center">
                  <X size={12} />
                </button>
                <div className="absolute bottom-1 inset-x-1 flex justify-between">
                  <button type="button" onClick={() => moveImg(i, -1)} disabled={i === 0} aria-label="left"
                    className="w-6 h-6 bg-ink/60 text-ivory text-[12px] disabled:opacity-0">‹</button>
                  <span className="text-[10px] text-ivory bg-ink/60 px-1 self-center">{i + 1}</span>
                  <button type="button" onClick={() => moveImg(i, 1)} disabled={i === imgFiles.length - 1} aria-label="right"
                    className="w-6 h-6 bg-ink/60 text-ivory text-[12px] disabled:opacity-0">›</button>
                </div>
              </div>
            ))}
            {imgFiles.length < MAX_PRODUCT_IMAGES && (
              <label className="aspect-square border-2 border-dashed border-line hover:border-ink cursor-pointer flex flex-col items-center justify-center gap-1 text-stone transition-colors">
                <Upload size={18} strokeWidth={1.25} />
                <span className="text-[10px]">{D.add}</span>
                <input type="file" accept="image/*" multiple onChange={handleFileChange} className="sr-only" />
              </label>
            )}
          </div>
          <p className="text-[10px] text-mute mt-1">{D.imgHint}</p>
          {limitMsg && <p className="text-[11px] text-live mt-1">{D.imgMax(MAX_PRODUCT_IMAGES)}</p>}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={D.nameMn}><input required value={name} onChange={e => setName(e.target.value)} placeholder="20번 백조패딩" className={inputCls} /></Field>
          <Field label={D.nameKo}><input value={nameKo} onChange={e => setNameKo(e.target.value)} placeholder="백조패딩" className={inputCls} /></Field>
          <Field label={D.category}>
            <select value={category} onChange={e => setCategory(e.target.value)} className={inputCls + ' appearance-none cursor-pointer'}>
              {D.cats.filter(([v]) => v !== 'Хүүхдийн хувцас').map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label={D.price}><input type="number" required value={price} onChange={e => setPrice(e.target.value)} placeholder="224000" className={inputCls} /></Field>
          <Field label={D.origPrice}><input type="number" value={origPrice} onChange={e => setOrigPrice(e.target.value)} placeholder="280000" className={inputCls} /></Field>
          <Field label={D.stock}><input type="number" value={stock} onChange={e => setStock(e.target.value)} placeholder="20" className={inputCls} /></Field>
          <Field label={D.shipping}>
            <label className="flex items-center gap-2 h-10 cursor-pointer">
              <input type="checkbox" checked={freeShipping} onChange={e => setFreeShipping(e.target.checked)} className="w-4 h-4" />
              <span className="text-sm">{D.freeShip}</span>
            </label>
          </Field>
        </div>
        <Field label={O.size}>
          <TagInput label={O.size} value={sizes} onChange={setSizes} placeholder={O.sizePh}
            presets={category === 'Гутал' ? ['230', '235', '240', '245', '250', '255', '260', '265', '270', '275', '280'] : category === 'Хувцас' ? ['S', 'M', 'L', 'XL', '2XL', 'FREE'] : []} />
        </Field>
        <Field label={O.color}>
          <TagInput label={O.color} value={colors} onChange={setColors} placeholder={O.colorPh} presets={O.colors} />
          <p className="text-[10px] text-mute mt-1">{O.hint}</p>
        </Field>
        <Field label={D.desc}><textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder={D.productDescPh} className={textareaCls} /></Field>
        {!storeId && <p className="text-xs text-live">{D.needStore}</p>}
        {err && <p className="text-xs text-live">{err}</p>}
        <button type="submit" disabled={saving || !name || !price || (!isEdit && !storeId)} className="btn btn-ink w-full h-11 text-xs flex items-center justify-center gap-2 disabled:opacity-50">
          {saving
            ? <><span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" /> {uploadProgress || D.saving}</>
            : isEdit ? D.save : D.addProduct
          }
        </button>
      </form>
    </ModalShell>
  );
}

/** JSON headers + the logged-in user's Supabase token (required by /api/live/*). */
async function authHeaders(): Promise<Record<string, string>> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

/* ── Live modal ── */
function LiveModal({ onClose, products, onStart }: { onClose: () => void; products: DbProduct[]; onStart: () => void }) {
  const D = useT().dash;
  const { d } = useI18n();
  const lm = d.dashboard.liveModal;

  type Source = 'browser' | 'external';
  type SimEntry = { id: string; platform: string; rtmpUrl: string; streamKey: string };

  const [step, setStep] = useState<'setup' | 'streaming'>('setup');
  const [source, setSource] = useState<Source>('browser');
  const [title, setTitle] = useState('');
  const [titleKo, setTitleKo] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [externalUrl, setExternalUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [liveId, setLiveId] = useState('');
  const [cfInputId, setCfInputId] = useState('');
  const [whipUrl, setWhipUrl] = useState('');
  const [rtmpsUrl, setRtmpsUrl] = useState('');
  const [rtmpsKey, setRtmpsKey] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [simEntries, setSimEntries] = useState<SimEntry[]>([]);
  const [simPlatform, setSimPlatform] = useState('youtube');
  const [simKey, setSimKey] = useState('');

  const watchUrl = typeof window !== 'undefined' && liveId ? `${window.location.origin}/live/${liveId}` : '';

  const RTMP_BASES: Record<string, string> = {
    youtube: 'rtmps://a.rtmps.youtube.com/live2',
    facebook: 'rtmps://live-api-s.facebook.com:443/rtmp/',
    tiktok: 'rtmp://push.rtmp.tiktok.com/live/',
  };
  const PLATFORM_LABELS: Record<string, string> = { youtube: 'YouTube', facebook: 'Facebook', tiktok: 'TikTok' };

  function addSimEntry() {
    if (!simKey.trim()) return;
    setSimEntries(prev => [...prev, {
      id: Math.random().toString(36).slice(2),
      platform: simPlatform,
      rtmpUrl: RTMP_BASES[simPlatform] ?? '',
      streamKey: simKey.trim(),
    }]);
    setSimKey('');
  }

  async function handleStart() {
    if (!title) return;
    setLoading(true); setError('');

    if (source === 'browser') {
      try {
        const res = await fetch('/api/live/create', {
          method: 'POST',
          headers: await authHeaders(),
          body: JSON.stringify({ title, titleKo, productIds: selectedProductIds }),
        });
        if (!res.ok) { const { error: e } = await res.json(); throw new Error(e ?? D.err); }
        const data = await res.json();
        setLiveId(data.sessionId);
        setCfInputId(data.cfInputId ?? '');
        setWhipUrl(data.whipUrl);
        setRtmpsUrl(data.rtmpsUrl ?? '');
        setRtmpsKey(data.rtmpsKey ?? '');
        // Simulcast only works for OBS/RTMPS broadcasts (Cloudflare limitation)
        for (const entry of simEntries) {
          await fetch('/api/live/simulcast', {
            method: 'POST',
            headers: await authHeaders(),
            body: JSON.stringify({ cfInputId: data.cfInputId, platform: entry.platform, rtmpUrl: entry.rtmpUrl, streamKey: entry.streamKey }),
          });
        }
        setStep('streaming');
        onStart();
      } catch (e) {
        setError(e instanceof Error ? e.message : D.err);
      }
    } else {
      if (!supabase) { setError(D.noSupabase); setLoading(false); return; }
      const { data, error: dbErr } = await supabase
        .from('live_sessions')
        .insert({ title, title_ko: titleKo || null, status: 'live', stream_url: externalUrl || null, product_ids: selectedProductIds })
        .select('id').single();
      if (dbErr) { setError(dbErr.message); setLoading(false); return; }
      setLiveId(data.id);
      setStep('streaming');
      onStart();
    }
    setLoading(false);
  }

  async function handleEnd() {
    if (source === 'browser' && liveId) {
      await fetch('/api/live/end', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ sessionId: liveId }),
      });
    } else if (liveId && supabase) {
      await supabase.from('live_sessions').update({ status: 'replay', ended_at: new Date().toISOString() }).eq('id', liveId);
    }
    onClose();
  }

  // Browser broadcast → full-screen studio (Instagram/TikTok style)
  if (step === 'streaming' && source === 'browser' && whipUrl) {
    return (
      <BrowserStreamer
        whipUrl={whipUrl}
        sessionId={liveId}
        title={title}
        watchUrl={watchUrl}
        rtmpsUrl={rtmpsUrl}
        rtmpsKey={rtmpsKey}
        onEnd={() => { onStart(); onClose(); }} // the studio already ended/saved/deleted the live on the server
      />
    );
  }

  return (
    <ModalShell title={step === 'setup' ? D.liveSetup : D.liveRunning} onClose={step === 'streaming' ? handleEnd : onClose}>
      {step === 'setup' ? (
        <div className="p-6 space-y-5">
          {/* Source toggle */}
          <div>
            <p className="eyebrow mb-2">{D.source}</p>
            <div className="grid grid-cols-2 gap-2">
              {(['browser', 'external'] as Source[]).map(s => (
                <button key={s} onClick={() => setSource(s)}
                  className={`py-3 px-4 border text-xs tracking-widest uppercase transition-colors ${source === s ? 'border-ink bg-ink text-ivory' : 'border-line text-stone hover:border-ink hover:text-ink'}`}
                >
                  {s === 'browser' ? D.fromWeb : D.external}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-stone mt-2">
              {source === 'browser'
                ? D.fromWebSub
                : D.externalSub}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label={D.titleMn}>
              <input required value={title} onChange={e => setTitle(e.target.value)} placeholder={D.titlePh} className={inputCls} />
            </Field>
            <Field label={D.titleKo}>
              <input value={titleKo} onChange={e => setTitleKo(e.target.value)} placeholder="스니커즈 라이브" className={inputCls} />
            </Field>
          </div>

          {source === 'external' && (
            <Field label={D.streamUrl}>
              <input value={externalUrl} onChange={e => setExternalUrl(e.target.value)}
                placeholder={D.streamUrlPh} className={inputCls} />
              <p className="text-[11px] text-stone mt-1">{D.streamUrlHint}</p>
            </Field>
          )}

          {source === 'browser' && (
            <div>
              <p className="eyebrow mb-2">{D.simulcast}</p>
              <div className="flex gap-2">
                <select value={simPlatform} onChange={e => setSimPlatform(e.target.value)}
                  className="border border-line outline-none px-2 h-9 text-xs bg-transparent appearance-none">
                  <option value="youtube">YouTube</option>
                  <option value="facebook">Facebook</option>
                  <option value="tiktok">TikTok</option>
                </select>
                <input value={simKey} onChange={e => setSimKey(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addSimEntry()}
                  placeholder="Stream key..." className="flex-1 border border-line focus:border-ink outline-none px-3 h-9 text-xs bg-transparent" />
                <button type="button" onClick={addSimEntry} disabled={!simKey.trim()}
                  className="border border-line h-9 px-3 text-xs hover:border-ink transition-colors disabled:opacity-40">
                  + {D.add}
                </button>
              </div>
              {simEntries.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {simEntries.map(e => (
                    <div key={e.id} className="flex items-center gap-2 text-xs bg-sand px-3 py-2">
                      <span className="text-stone w-16 shrink-0">{PLATFORM_LABELS[e.platform]}</span>
                      <span className="text-mute flex-1 truncate font-mono">{e.streamKey.slice(0, 14)}••••</span>
                      <button onClick={() => setSimEntries(prev => prev.filter(x => x.id !== e.id))} className="text-mute hover:text-live">✕</button>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-mute mt-1.5">{D.simHint}</p>
              <p className="text-[11px] text-live/80 mt-1">{D.simWarn}</p>
            </div>
          )}

          <Field label={lm.productsLabel}>
            <div className="border border-line p-3 max-h-44 overflow-y-auto space-y-2 mt-1.5">
              {products.length === 0 && <p className="text-xs text-stone py-2">{D.noProductsFirst}</p>}
              {products.map(p => (
                <label key={p.id} className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={selectedProductIds.includes(p.id)}
                    onChange={e => setSelectedProductIds(prev => e.target.checked ? [...prev, p.id] : prev.filter(id => id !== p.id))}
                    className="w-3.5 h-3.5 shrink-0" />
                  {p.img_url ? <img src={p.img_url} alt="" className="w-8 h-10 object-cover bg-sand shrink-0" /> : <div className="w-8 h-10 bg-sand shrink-0" />}
                  <span className="text-xs truncate flex-1">{p.name}</span>
                  <span className="text-xs text-stone shrink-0">{fmtPrice(p.price)}</span>
                </label>
              ))}
            </div>
          </Field>

          {error && <p className="text-xs text-live bg-live/10 px-3 py-2">{error}</p>}

          <button onClick={handleStart} disabled={!title || loading}
            className="btn btn-ink w-full h-11 text-xs flex items-center justify-center gap-2 disabled:opacity-50">
            {loading
              ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" />
              : <><span className="w-1.5 h-1.5 rounded-full bg-live" /> {D.startLive}</>}
          </button>
        </div>
      ) : (
        <div className="p-6 space-y-5">
          <div className="flex items-center gap-3 p-4 border border-live/30 bg-live/5">
            <span className="w-2.5 h-2.5 rounded-full bg-live shrink-0 animate-pulse" />
            <div className="flex-1">
              <p className="text-sm font-medium">{title}</p>
              <p className="text-xs text-stone mt-0.5">
                {source === 'browser' ? D.cfStreaming : D.registeredLive}
              </p>
            </div>
            {simEntries.length > 0 && (
              <div className="flex gap-1 shrink-0">
                {simEntries.map(e => (
                  <span key={e.id} className="text-[9px] bg-gold/20 text-ink px-1.5 py-0.5">{PLATFORM_LABELS[e.platform]}</span>
                ))}
              </div>
            )}
          </div>

          {source === 'browser' && whipUrl && (
            <div>
              <p className="eyebrow mb-2">{D.camLive}</p>
              <BrowserStreamer whipUrl={whipUrl} />
              {rtmpsKey && (
                <details className="mt-3">
                  <summary className="text-xs text-stone cursor-pointer hover:text-ink">{D.obsOpt}</summary>
                  <div className="mt-2 p-3 bg-sand space-y-2 text-xs">
                    <div><p className="text-mute mb-0.5">RTMP URL</p><code className="text-ink break-all">{rtmpsUrl}</code></div>
                    <div><p className="text-mute mb-0.5">Stream Key</p><code className="text-ink break-all">{rtmpsKey}</code></div>
                  </div>
                </details>
              )}
            </div>
          )}

          {source === 'external' && (
            <div className="bg-sand p-4 text-xs space-y-1.5">
              <p className="font-medium">{D.after}</p>
              <p className="text-stone">{D.step1}</p>
              <p className="text-stone">{D.step2}</p>
              <p className="text-stone">{D.step3}</p>
            </div>
          )}

          <div>
            <p className="eyebrow mb-2">{D.link}</p>
            <div className="flex items-center gap-2 border border-line p-2.5 bg-sand">
              <code className="text-xs flex-1 truncate">{watchUrl}</code>
              <button onClick={() => { navigator.clipboard.writeText(watchUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                className="text-xs px-2 py-1 border border-line bg-ivory hover:border-ink transition-colors shrink-0">
                {copied ? <Check size={12} className="text-emerald-600" /> : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-stone mt-1.5">{D.linkHint}</p>
          </div>

          <div className="flex gap-3">
            <a href={`/live/${liveId}`} target="_blank" rel="noopener noreferrer"
              className="btn btn-line flex-1 h-10 text-xs flex items-center justify-center gap-1.5">
              <Eye size={13} /> {D.view}
            </a>
            <button onClick={handleEnd}
              className="btn btn-ink flex-1 h-10 text-xs flex items-center justify-center gap-1.5 bg-live border-live hover:bg-live/80">
              <Square size={13} /> {D.end}
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

function UpdateStreamUrl({ sessionId, onUpdated }: { sessionId: string; onUpdated: () => void }) {
  const { d } = useI18n();
  const t = d.dashboard;
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');

  async function save() {
    if (!supabase || !url.trim()) return;
    setSaving(true); setErr('');
    const { error } = await supabase.from('live_sessions').update({ stream_url: url.trim() }).eq('id', sessionId);
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setSaved(true);
    onUpdated();
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="mt-2 ml-6 flex items-center gap-2">
      <input
        value={url}
        onChange={e => setUrl(e.target.value)}
        placeholder="https://youtube.com/watch?v=..."
        className="flex-1 border border-line focus:border-ink outline-none px-3 h-8 text-xs bg-transparent"
      />
      <button
        onClick={save}
        disabled={!url.trim() || saving}
        className="btn btn-ink h-8 px-3 text-xs flex items-center gap-1.5 disabled:opacity-50"
      >
        {saving ? '...' : saved ? <><Check size={11} /> {t.urlSaved}</> : t.addUrl}
      </button>
      {err && <span className="text-xs text-live">{err}</span>}
    </div>
  );
}
