'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart2, Package, Radio, TrendingUp, Store as StoreIcon,
  Plus, Edit2, Trash2, Play, Square, Eye,
  ChevronDown, X, Check, Upload, AlertCircle, Users,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/auth';
import { lives as mockLives, fmtPrice } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import {
  fetchMyStore, fetchAllStores, fetchStoreProducts, fetchStoreOrders,
  insertProduct, deleteProduct, updateOrderStatus,
  type Store, type DbProduct, type DbOrder,
} from '@/lib/db';

type Tab = 'overview' | 'stores' | 'products' | 'live' | 'orders';

/* ── Mock analytics data ── */
const mockStats = [
  { label: 'Энэ сарын орлого', value: '₮ 12,480,000', delta: '+18%', up: true, sub: '127 захиалга' },
  { label: 'Нийт дэлгүүр', value: '8', delta: '+2 энэ сард', up: true, sub: 'идэвхтэй' },
  { label: 'Одоогийн үзэгчид', value: '3.2K', delta: '4 лайв явагдаж байна', up: true, sub: 'шууд' },
  { label: 'Нийт бараа', value: '—', delta: `${mockLives.length} лайвд`, up: true, sub: 'идэвхтэй' },
];

const mockStores = [
  { id: '1', name: 'SneakersMN', name_ko: '스니커즈MN', category: 'shoes', products: 12, orders: 48, revenue: 4200000, status: 'active' },
  { id: '2', name: 'FashionHouse', name_ko: '패션하우스', category: 'clothing', products: 24, orders: 35, revenue: 3800000, status: 'active' },
  { id: '3', name: 'BeautyMN', name_ko: '뷰티MN', category: 'beauty', products: 18, orders: 29, revenue: 2100000, status: 'active' },
  { id: '4', name: 'LuxuryMN', name_ko: '럭셔리MN', category: 'accessories', products: 9, orders: 15, revenue: 2380000, status: 'active' },
];

const mockOrders = [
  { id: 'ORD-0041', customer: 'Б. Нандин', store: 'SneakersMN', item: 'Air Max 270 React', price: 299000, date: '2026-11-30', status: 'shipping' },
  { id: 'ORD-0040', customer: 'О. Мөнхзул', store: 'LuxuryMN', item: 'Gold Chain Necklace', price: 95000, date: '2026-11-30', status: 'confirmed' },
  { id: 'ORD-0039', customer: 'Т. Болд', store: 'FashionHouse', item: 'Leather Tote Bag', price: 420000, date: '2026-11-29', status: 'delivered' },
  { id: 'ORD-0038', customer: 'Э. Цэцэг', store: 'BeautyMN', item: 'Bobbi Brown Foundation', price: 72000, date: '2026-11-28', status: 'delivered' },
  { id: 'ORD-0037', customer: 'Д. Мөнхбат', store: 'LuxuryMN', item: 'Gucci Shoulder Bag', price: 890000, date: '2026-11-28', status: 'delivered' },
  { id: 'ORD-0036', customer: 'Н. Оюунтуяа', store: 'FashionHouse', item: 'Zara Wool Coat', price: 185000, date: '2026-11-27', status: 'delivered' },
];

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
  const [tab, setTab] = useState<Tab>('overview');
  const [modal, setModal] = useState<'store' | 'product' | 'live' | null>(null);
  const [liveActive, setLiveActive] = useState(false);
  const [storeFilter, setStoreFilter] = useState('all');
  type DbSession = { id: string; title: string; created_at: string; stream_url: string; status: string; ended_at: string | null };
  const [dbSessions, setDbSessions] = useState<DbSession[]>([]);
  const [myStore, setMyStore] = useState<Store | null>(null);
  const [myProducts, setMyProducts] = useState<DbProduct[]>([]);
  const [myOrders, setMyOrders] = useState<DbOrder[]>([]);
  const [allStores, setAllStores] = useState<Store[]>([]);

  function fetchSessions() {
    if (!supabase) return;
    supabase
      .from('live_sessions')
      .select('id, title, created_at, stream_url, status, ended_at')
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => { if (data) setDbSessions(data as DbSession[]); });
  }

  async function loadStoreData() {
    if (!user) return;
    const store = await fetchMyStore(user.id);
    setMyStore(store);
    if (store) {
      const [prods, orders] = await Promise.all([fetchStoreProducts(store.id), fetchStoreOrders(store.id)]);
      setMyProducts(prods);
      setMyOrders(orders);
    }
    if (user.role === 'admin') {
      const stores = await fetchAllStores();
      setAllStores(stores);
    }
  }

  useEffect(() => { fetchSessions(); }, [modal]);
  useEffect(() => { if (!loading && user) loadStoreData(); }, [user, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  async function endSession(id: string) {
    if (!supabase) return;
    await supabase.from('live_sessions').update({ status: 'replay', ended_at: new Date().toISOString() }).eq('id', id);
    fetchSessions();
  }

  async function deleteSession(id: string) {
    if (!supabase) return;
    await supabase.from('live_sessions').delete().eq('id', id);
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

  const tabs: [Tab, React.ReactNode, string][] = [
    ['overview',  <BarChart2 size={14} />, t.tabs.overview],
    ...(isAdmin ? [['stores', <StoreIcon size={14} />, t.tabs.stores] as [Tab, React.ReactNode, string]] : []),
    ['products', <Package size={14} />, t.tabs.products],
    ['live',     <Radio size={14} />,   t.tabs.live],
    ['orders',   <TrendingUp size={14} />, t.tabs.orders],
  ];

  const filteredOrders = storeFilter === 'all' ? mockOrders : mockOrders.filter(o => o.store === storeFilter);

  return (
    <main className="pt-[var(--nav-h)] min-h-screen bg-ivory">
      <div className="container-lux pt-10 pb-24">

        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10 border-b border-line pb-8">
          <div>
            <p className="eyebrow mb-2">{isAdmin ? 'Admin · KBridge.Store' : t.sellerLabel}</p>
            <h1 className="display text-[36px]">Dashboard</h1>
          </div>
          <div className="flex flex-wrap gap-3">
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
              {mockStats.map((s, i) => (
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
                {myProducts.slice(0, 5).map((p: DbProduct, i: number) => (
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
                      <p className="text-xs text-stone mt-0.5">{t.stock(p.stock)}</p>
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
                Дэлгүүр байхгүй байна. Дээрх товчоор нэмнэ үү.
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
                      <p className="text-xs text-stone">{new Date(s.created_at).toLocaleDateString('mn-MN')}-д үүсгэсэн</p>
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
                Бараа байхгүй байна. Дээрх товчоор нэмнэ үү.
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
                      <p className="text-xs text-stone mt-0.5">{t.stock(p.stock)} {p.free_shipping && '· 무료배송'}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm tabular-nums">{fmtPrice(p.price)}</p>
                      {p.original_price && <p className="text-xs text-mute line-through mt-0.5">{fmtPrice(p.original_price)}</p>}
                    </div>
                    <div className="flex gap-1 shrink-0">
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
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-stone">{t.liveCount(mockLives.length)}</p>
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
                            {s.stream_url ? (
                              <p className="text-xs text-emerald-600 mt-0.5 truncate">✓ {s.stream_url}</p>
                            ) : (
                              <p className="text-xs text-live mt-0.5">⚠ {t.noStreamUrl}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {isLive && (
                              <button
                                onClick={() => endSession(s.id)}
                                className="btn btn-ink h-8 px-3 text-xs flex items-center gap-1.5"
                              >
                                <Square size={11} /> {t.endLive}
                              </button>
                            )}
                            <button
                              onClick={() => { if (confirm(t.deleteConfirm)) deleteSession(s.id); }}
                              className="p-2 text-stone hover:text-live transition-colors"
                              title={t.endLive}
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

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {mockLives.map(l => (
                <div key={l.id} className="border border-line">
                  <div className="relative h-40 bg-sand overflow-hidden">
                    <img src={l.img} alt="" className="w-full h-full object-cover" />
                    <div className={`absolute top-3 left-3 px-2 py-1 text-xs font-medium text-ivory ${
                      l.status === 'live' ? 'bg-live' : l.status === 'upcoming' ? 'bg-ink' : 'bg-stone'
                    }`}>
                      {l.status === 'live' ? '● LIVE' : l.status === 'upcoming' ? 'УДАХГҮЙ' : 'ДУУССАН'}
                    </div>
                    {l.status === 'live' && (
                      <div className="absolute top-3 right-3 flex items-center gap-1 text-xs text-ivory bg-ink/60 px-2 py-1">
                        <Users size={10} /> {l.viewers.toLocaleString()}
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-stone mb-0.5">@{l.host}</p>
                    <p className="text-sm mb-3 leading-snug">{l.title.mn}</p>
                    <div className="flex gap-2">
                      {l.status === 'live' ? (
                        <button className="btn btn-ink h-8 px-3 text-xs flex items-center gap-1.5 flex-1">
                          <Square size={11} /> Дуусгах
                        </button>
                      ) : l.status === 'upcoming' ? (
                        <button onClick={() => setLiveActive(true)} className="btn btn-ink h-8 px-3 text-xs flex items-center gap-1.5 flex-1">
                          <Play size={11} /> Эхлүүлэх
                        </button>
                      ) : (
                        <button className="btn btn-line h-8 px-3 text-xs flex items-center gap-1.5 flex-1">
                          <Eye size={11} /> Replay
                        </button>
                      )}
                      <button className="p-2 text-stone hover:text-live transition-colors">
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── ORDERS ── */}
        {tab === 'orders' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <p className="text-sm text-stone">{t.ordersCount(myOrders.length)}</p>
            </div>
            {myOrders.length === 0 ? (
              <div className="border border-dashed border-line py-16 text-center text-stone text-sm">
                Захиалга байхгүй байна.
              </div>
            ) : (
              <div className="border-y border-line divide-y divide-line">
                {myOrders.map(o => (
                  <div key={o.id} className="flex items-center gap-4 py-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{o.customer_name ?? 'Зочин'}</p>
                      <p className="text-xs text-stone mt-0.5">
                        {(o.product as unknown as { name?: string })?.name ?? '—'} · {o.phone ?? ''} · {new Date(o.created_at).toLocaleDateString('mn-MN')}
                      </p>
                      {o.address && <p className="text-xs text-mute mt-0.5 truncate">{o.address}</p>}
                    </div>
                    <p className="text-sm tabular-nums shrink-0">{fmtPrice(o.total ?? o.unit_price)}</p>
                    <select
                      value={o.status}
                      onChange={async e => {
                        await updateOrderStatus(o.id, e.target.value as DbOrder['status']);
                        loadStoreData();
                      }}
                      className={`text-xs px-2 py-1 shrink-0 border-0 outline-none cursor-pointer ${statusCls[o.status] ?? 'bg-sand text-stone'}`}
                    >
                      {(['pending','confirmed','shipping','delivered','cancelled'] as const).map(s => (
                        <option key={s} value={s}>{t.orderStatus[s]}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {modal === 'store'   && <StoreModal   onClose={() => setModal(null)} userId={user.id} onSaved={() => { loadStoreData(); setModal(null); }} />}
      {modal === 'product' && <ProductModal onClose={() => setModal(null)} storeId={myStore?.id ?? null} onSaved={loadStoreData} />}
      {modal === 'live'    && <LiveModal    onClose={() => setModal(null)} products={myProducts} onStart={() => setLiveActive(true)} />}
    </main>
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
function StoreModal({ onClose, userId, onSaved }: { onClose: () => void; userId: string; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [nameKo, setNameKo] = useState('');
  const [category, setCategory] = useState('clothing');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !name) return;
    setSaving(true); setErr('');
    const { error } = await supabase.from('stores').insert({ owner_id: userId, name, name_ko: nameKo || null, category });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    onSaved();
    onClose();
  }

  return (
    <ModalShell title="Дэлгүүр нэмэх" onClose={onClose}>
      <form className="p-6 space-y-4" onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Дэлгүүрийн нэр (МН)"><input required value={name} onChange={e => setName(e.target.value)} placeholder="SneakersMN" className={inputCls} /></Field>
          <Field label="Дэлгүүрийн нэр (КО)"><input value={nameKo} onChange={e => setNameKo(e.target.value)} placeholder="스니커즈MN" className={inputCls} /></Field>
          <Field label="Ангилал">
            <input
              value={category}
              onChange={e => setCategory(e.target.value)}
              list="category-options"
              placeholder="Хувцас, Гутал..."
              className={inputCls}
            />
            <datalist id="category-options">
              <option value="Хувцас" />
              <option value="Гутал" />
              <option value="Аксессуар" />
              <option value="Гоо сайхан" />
              <option value="Гэр ахуй" />
              <option value="Цүнх" />
              <option value="Спорт" />
              <option value="Хүүхдийн хувцас" />
            </datalist>
          </Field>
        </div>
        {err && <p className="text-xs text-live">{err}</p>}
        <button type="submit" disabled={saving || !name} className="btn btn-ink w-full h-11 text-xs flex items-center justify-center gap-2 disabled:opacity-50">
          {saving ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" /> : 'Дэлгүүр нэмэх'}
        </button>
      </form>
    </ModalShell>
  );
}

/* ── Product modal ── */
function ProductModal({ onClose, storeId, onSaved }: { onClose: () => void; storeId: string | null; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [nameKo, setNameKo] = useState('');
  const [price, setPrice] = useState('');
  const [origPrice, setOrigPrice] = useState('');
  const [stock, setStock] = useState('');
  const [imgFiles, setImgFiles] = useState<{ file: File; preview: string }[]>([]);
  const [description, setDescription] = useState('');
  const [freeShipping, setFreeShipping] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [err, setErr] = useState('');

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const newItems = files.map(file => ({ file, preview: URL.createObjectURL(file) }));
    setImgFiles(prev => [...prev, ...newItems]);
    e.target.value = '';
  }

  function removeImg(i: number) {
    setImgFiles(prev => prev.filter((_, idx) => idx !== i));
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
    if (!storeId) { setErr('Эхлээд дэлгүүр үүсгэнэ үү.'); return; }
    if (!name || !price) return;
    setSaving(true); setErr('');

    const urls: string[] = [];
    for (let i = 0; i < imgFiles.length; i++) {
      setUploadProgress(`Зураг ${i + 1}/${imgFiles.length} оруулж байна...`);
      const url = await uploadImage(imgFiles[i].file);
      if (!url) { setErr(`${i + 1}-р зураг оруулахад алдаа гарлаа.`); setSaving(false); return; }
      urls.push(url);
    }
    setUploadProgress('');

    const result = await insertProduct({
      store_id: storeId,
      name,
      name_ko: nameKo || null,
      price: parseInt(price),
      original_price: origPrice ? parseInt(origPrice) : null,
      stock: stock ? parseInt(stock) : 0,
      img_url: urls[0] ?? null,
      gallery_urls: urls.length > 0 ? urls : null,
      description: description || null,
      free_shipping: freeShipping,
    });
    setSaving(false);
    if (!result) { setErr('Хадгалахад алдаа гарлаа.'); return; }
    onSaved();
    onClose();
  }

  return (
    <ModalShell title="Бараа нэмэх" onClose={onClose}>
      <form className="p-6 space-y-4" onSubmit={handleSubmit}>
        <Field label={`Зургууд (${imgFiles.length})`}>
          <div className="grid grid-cols-3 gap-2">
            {imgFiles.map((item, i) => (
              <div key={i} className="relative aspect-square bg-sand overflow-hidden group">
                <img src={item.preview} alt="" className="w-full h-full object-cover" />
                {i === 0 && (
                  <span className="absolute top-1 left-1 bg-gold text-ink text-[9px] px-1.5 py-0.5 font-semibold">ҮНДСЭН</span>
                )}
                <button
                  type="button"
                  onClick={() => removeImg(i)}
                  className="absolute top-1 right-1 w-5 h-5 bg-ink/70 text-ivory flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X size={10} />
                </button>
              </div>
            ))}
            <label className="aspect-square border-2 border-dashed border-line hover:border-ink cursor-pointer flex flex-col items-center justify-center gap-1 text-stone transition-colors">
              <Upload size={18} strokeWidth={1.25} />
              <span className="text-[10px]">Нэмэх</span>
              <input type="file" accept="image/*" multiple onChange={handleFileChange} className="sr-only" />
            </label>
          </div>
          <p className="text-[10px] text-mute mt-1">Эхний зураг үндсэн зураг болно. Олон зураг нэгэн зэрэг сонгож болно.</p>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Нэр (МН)"><input required value={name} onChange={e => setName(e.target.value)} placeholder="20번 백조패딩" className={inputCls} /></Field>
          <Field label="Нэр (КО)"><input value={nameKo} onChange={e => setNameKo(e.target.value)} placeholder="백조패딩" className={inputCls} /></Field>
          <Field label="Үнэ (₮)"><input type="number" required value={price} onChange={e => setPrice(e.target.value)} placeholder="224000" className={inputCls} /></Field>
          <Field label="Хуучин үнэ (₮)"><input type="number" value={origPrice} onChange={e => setOrigPrice(e.target.value)} placeholder="280000" className={inputCls} /></Field>
          <Field label="Нөөц (ширхэг)"><input type="number" value={stock} onChange={e => setStock(e.target.value)} placeholder="20" className={inputCls} /></Field>
          <Field label="Хүргэлт">
            <label className="flex items-center gap-2 h-10 cursor-pointer">
              <input type="checkbox" checked={freeShipping} onChange={e => setFreeShipping(e.target.checked)} className="w-4 h-4" />
              <span className="text-sm">Үнэгүй хүргэлт</span>
            </label>
          </Field>
        </div>
        <Field label="Тайлбар"><textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Бараагийн тайлбар..." className={textareaCls} /></Field>
        {!storeId && <p className="text-xs text-live">Дэлгүүр байхгүй байна. Эхлээд дэлгүүр нэмнэ үү.</p>}
        {err && <p className="text-xs text-live">{err}</p>}
        <button type="submit" disabled={saving || !name || !price || !storeId} className="btn btn-ink w-full h-11 text-xs flex items-center justify-center gap-2 disabled:opacity-50">
          {saving
            ? <><span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" /> {uploadProgress || 'Хадгалж байна...'}</>
            : 'Бараа нэмэх'
          }
        </button>
      </form>
    </ModalShell>
  );
}

/* ── Live modal ── */
function LiveModal({ onClose, products, onStart }: { onClose: () => void; products: DbProduct[]; onStart: () => void }) {
  const { d } = useI18n();
  const lm = d.dashboard.liveModal;
  const [step, setStep] = useState<'setup' | 'streaming'>('setup');
  const [title, setTitle] = useState('');
  const [titleKo, setTitleKo] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [streamUrl, setStreamUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [liveId, setLiveId] = useState('');
  const [copied, setCopied] = useState<'rtmp'|'key'|null>(null);
  const [insertError, setInsertError] = useState<string>('');
  const [platform, setPlatform] = useState('restream');

  const RTMP_URL = 'rtmp://a.rtmp.youtube.com/live2';  // YouTube RTMP (Restream эсвэл IVS-ээр сольж болно)
  const streamKey = liveId ? `kbridge_${liveId.slice(0, 8)}` : '';
  const watchUrl = typeof window !== 'undefined' ? `${window.location.origin}/live/${liveId}` : '';

  async function handleStart() {
    if (!supabase || !title) return;
    setLoading(true);
    setInsertError('');
    const { data, error } = await supabase
      .from('live_sessions')
      .insert({
        title,
        title_ko: titleKo || null,
        status: 'live',
        stream_url: streamUrl || null,
        product_ids: selectedProductIds,
      })
      .select('id')
      .single();
    setLoading(false);
    if (error) {
      setInsertError(error.message);
      return;
    }
    setLiveId(data.id);
    setStep('streaming');
    onStart();
  }

  async function handleEnd() {
    if (liveId && supabase) {
      await supabase.from('live_sessions').update({ status: 'replay', ended_at: new Date().toISOString() }).eq('id', liveId);
    }
    onClose();
  }

  function copy(text: string, type: 'rtmp'|'key') {
    navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <ModalShell title={step === 'setup' ? lm.setup : `🔴 ${lm.streaming}`} onClose={step === 'streaming' ? handleEnd : onClose}>
      {step === 'setup' ? (
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label={lm.platformLabel}>
              <select className={inputCls + ' appearance-none'} value={platform} onChange={e => setPlatform(e.target.value)}>
                <option value="restream">{lm.platforms.restream}</option>
                <option value="obs">{lm.platforms.obs}</option>
                <option value="streamyard">{lm.platforms.streamyard}</option>
              </select>
            </Field>
            <Field label={lm.platformLabel}>
              <select className={inputCls + ' appearance-none'} value={platform} onChange={e => setPlatform(e.target.value)}>
                <option value="restream">{lm.platforms.restream}</option>
                <option value="obs">{lm.platforms.obs}</option>
                <option value="streamyard">{lm.platforms.streamyard}</option>
              </select>
            </Field>
            <Field label={lm.titleMn}>
              <input value={title} onChange={e => setTitle(e.target.value)} required placeholder="Снийкерс лайв" className={inputCls} />
            </Field>
            <Field label={lm.titleKo}>
              <input value={titleKo} onChange={e => setTitleKo(e.target.value)} placeholder="스니커즈 라이브" className={inputCls} />
            </Field>
          </div>
          <Field label={lm.urlLabel}>
            <input
              value={streamUrl}
              onChange={e => setStreamUrl(e.target.value)}
              placeholder={lm.urlPlaceholder}
              className={inputCls}
            />
            <p className="text-xs text-stone mt-1">{lm.urlHint}</p>
          </Field>
          <Field label={lm.productsLabel}>
            <div className="border border-line p-3 max-h-44 overflow-y-auto space-y-2 mt-1.5">
              {products.length === 0 && <p className="text-xs text-stone py-2">Бараа байхгүй. Эхлээд бараа нэмнэ үү.</p>}
              {products.map(p => (
                <label key={p.id} className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedProductIds.includes(p.id)}
                    onChange={e => setSelectedProductIds(prev =>
                      e.target.checked ? [...prev, p.id] : prev.filter(id => id !== p.id)
                    )}
                    className="w-3.5 h-3.5 shrink-0"
                  />
                  {p.img_url
                    ? <img src={p.img_url} alt="" className="w-8 h-10 object-cover bg-sand shrink-0" />
                    : <div className="w-8 h-10 bg-sand shrink-0" />
                  }
                  <span className="text-xs truncate flex-1">{p.name}</span>
                  <span className="text-xs text-stone shrink-0">{fmtPrice(p.price)}</span>
                </label>
              ))}
            </div>
          </Field>
          {insertError && (
            <div className="p-3 bg-live/10 border border-live/30 text-xs text-live font-mono break-all">
              Алдаа: {insertError}
            </div>
          )}
          <button
            onClick={handleStart}
            disabled={!title || loading}
            className="btn btn-ink w-full h-11 text-xs flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" /> : <><span className="live-dot w-1.5 h-1.5 rounded-full bg-live" /> {lm.startBtn}</>}
          </button>
        </div>
      ) : (
        <div className="p-6 space-y-5">
          {/* Live status */}
          <div className="flex items-center gap-3 p-4 border border-live/30 bg-live/5">
            <span className="live-dot w-2.5 h-2.5 rounded-full bg-live shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">{title}</p>
              <p className="text-xs text-stone mt-0.5">{lm.registered}</p>
            </div>
          </div>

          {/* Platform-specific instructions */}
          {platform === 'restream' ? (
            <div className="space-y-3">
              <div className="bg-sand p-4 space-y-1.5">
                <p className="text-xs font-medium mb-2">{lm.restream[0]}</p>
                {lm.restream.slice(1).map((s, i) => (
                  <p key={i} className="text-xs text-stone flex gap-2">
                    <span className="shrink-0 text-mute">{i + 1}.</span> {s}
                  </p>
                ))}
              </div>
              <a
                href="https://studio.restream.io"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ink w-full h-11 text-xs flex items-center justify-center gap-2"
              >
                <span className="live-dot w-1.5 h-1.5 rounded-full bg-live" />
                {lm.restreamBtn}
              </a>
            </div>
          ) : (
            <div className="bg-sand p-4 space-y-1.5">
              <p className="text-xs font-medium mb-2">{lm.obsSteps[0]}</p>
              {lm.obsSteps.slice(1).map((s, i) => (
                <p key={i} className="text-xs text-stone flex gap-2">
                  <span className="shrink-0 text-mute">{i + 1}.</span> {s}
                </p>
              ))}
            </div>
          )}

          {/* Share link */}
          <div>
            <p className="eyebrow mb-2">{lm.shareLabel}</p>
            <div className="flex items-center gap-2 border border-line p-2.5 bg-sand">
              <code className="text-xs flex-1 truncate">{watchUrl}</code>
              <button onClick={() => copy(watchUrl, 'key')} className="text-xs px-2 py-1 border border-line bg-ivory hover:border-ink transition-colors shrink-0">
                {copied === 'key' ? <Check size={12} className="text-emerald-600" /> : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-stone mt-1.5">{lm.shareHint}</p>
          </div>

          <div className="flex gap-3">
            <a href={`/live/${liveId}`} target="_blank" className="btn btn-line flex-1 h-10 text-xs flex items-center justify-center gap-1.5">
              <Eye size={13} /> {lm.viewBtn}
            </a>
            <button onClick={handleEnd} className="btn btn-ink flex-1 h-10 text-xs flex items-center justify-center gap-1.5 bg-live border-live hover:bg-live/80">
              <Square size={13} /> {lm.endBtn}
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
