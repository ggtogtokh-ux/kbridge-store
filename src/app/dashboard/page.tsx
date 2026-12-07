'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart2, Package, Radio, TrendingUp, Store,
  Plus, Edit2, Trash2, Play, Square, Eye,
  ChevronDown, X, Check, Upload, AlertCircle, Users,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/auth';
import { products as mockProducts, lives as mockLives, fmtPrice } from '@/lib/catalog';

type Tab = 'overview' | 'stores' | 'products' | 'live' | 'orders';

/* ── Mock analytics data ── */
const mockStats = [
  { label: 'Энэ сарын орлого', value: '₮ 12,480,000', delta: '+18%', up: true, sub: '127 захиалга' },
  { label: 'Нийт дэлгүүр', value: '8', delta: '+2 энэ сард', up: true, sub: 'идэвхтэй' },
  { label: 'Одоогийн үзэгчид', value: '3.2K', delta: '4 лайв явагдаж байна', up: true, sub: 'шууд' },
  { label: 'Нийт бараа', value: mockProducts.length.toString(), delta: `${mockLives.length} лайвд`, up: true, sub: 'идэвхтэй' },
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

const statusLabel: Record<string, { text: string; cls: string }> = {
  pending:   { text: 'Хүлээгдэж байна', cls: 'bg-sand text-stone' },
  confirmed: { text: 'Баталгаажсан',    cls: 'bg-line text-stone' },
  shipping:  { text: 'Хүргэгдэж байна', cls: 'bg-ink text-ivory' },
  delivered: { text: 'Хүлээн авсан',    cls: 'bg-sand text-stone' },
  cancelled: { text: 'Цуцлагдсан',      cls: 'bg-live/10 text-live' },
};

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('overview');
  const [modal, setModal] = useState<'store' | 'product' | 'live' | null>(null);
  const [liveActive, setLiveActive] = useState(false);
  const [storeFilter, setStoreFilter] = useState('all');
  type DbSession = { id: string; title: string; created_at: string; stream_url: string; status: string; ended_at: string | null };
  const [dbSessions, setDbSessions] = useState<DbSession[]>([]);

  function fetchSessions() {
    if (!supabase) return;
    supabase
      .from('live_sessions')
      .select('id, title, created_at, stream_url, status, ended_at')
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => { if (data) setDbSessions(data as DbSession[]); });
  }

  useEffect(() => { fetchSessions(); }, [modal]);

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
    ['overview',  <BarChart2 size={14} />, 'Тойм'],
    ...(isAdmin ? [['stores', <Store size={14} />, 'Дэлгүүрүүд'] as [Tab, React.ReactNode, string]] : []),
    ['products', <Package size={14} />, 'Бараа'],
    ['live',     <Radio size={14} />,   'Лайв'],
    ['orders',   <TrendingUp size={14} />, 'Захиалга'],
  ];

  const filteredOrders = storeFilter === 'all' ? mockOrders : mockOrders.filter(o => o.store === storeFilter);

  return (
    <main className="pt-[var(--nav-h)] min-h-screen bg-ivory">
      <div className="container-lux pt-10 pb-24">

        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10 border-b border-line pb-8">
          <div>
            <p className="eyebrow mb-2">{isAdmin ? 'Admin · KBridge.Store' : 'Борлуулагчийн самбар'}</p>
            <h1 className="display text-[36px]">Dashboard</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            {isAdmin && (
              <button onClick={() => setModal('store')} className="btn btn-line h-10 px-5 text-xs flex items-center gap-2">
                <Store size={14} /> Дэлгүүр нэмэх
              </button>
            )}
            <button onClick={() => setModal('live')} className="btn btn-line h-10 px-5 text-xs flex items-center gap-2">
              <Radio size={14} /> Лайв эхлүүлэх
            </button>
            <button onClick={() => setModal('product')} className="btn btn-ink h-10 px-5 text-xs flex items-center gap-2">
              <Plus size={14} /> Бараа нэмэх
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
            {isAdmin && (
              <div>
                <h2 className="display text-xl mb-5">Дэлгүүрийн дүн</h2>
                <div className="border-y border-line divide-y divide-line">
                  {mockStores.map(s => (
                    <div key={s.id} className="flex items-center gap-5 py-4">
                      <div className="w-10 h-10 bg-sand flex items-center justify-center shrink-0">
                        <Store size={18} strokeWidth={1.25} className="text-stone" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{s.name}</p>
                        <p className="text-xs text-stone mt-0.5">{s.name_ko} · {s.products} бараа · {s.orders} захиалга</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm tabular-nums">{fmtPrice(s.revenue)}</p>
                        <p className="text-xs text-emerald-600 mt-0.5">орлого</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top products */}
            <div>
              <h2 className="display text-xl mb-5">Эрэлттэй бараанууд</h2>
              <div className="border-y border-line divide-y divide-line">
                {mockProducts.slice(0, 5).map((p, i) => (
                  <div key={p.id} className="flex items-center gap-5 py-4">
                    <span className="display text-2xl text-mute w-7 shrink-0">{i + 1}</span>
                    <img src={p.img} alt="" className="w-10 h-14 object-cover bg-sand shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{p.name}</p>
                      <p className="text-xs text-stone mt-0.5">{p.brand}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm tabular-nums">{fmtPrice(p.price)}</p>
                      <p className="text-xs text-stone mt-0.5">{Math.floor(Math.random() * 30 + 5)} зарагдсан</p>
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
              <p className="text-sm text-stone">{mockStores.length} дэлгүүр</p>
              <button onClick={() => setModal('store')} className="btn btn-ink h-9 px-4 text-xs flex items-center gap-2">
                <Plus size={13} /> Нэмэх
              </button>
            </div>
            <div className="grid md:grid-cols-2 gap-5">
              {mockStores.map(s => (
                <div key={s.id} className="border border-line p-6">
                  <div className="flex items-start justify-between mb-5">
                    <div>
                      <p className="display text-xl">{s.name}</p>
                      <p className="text-sm text-stone mt-0.5">{s.name_ko}</p>
                    </div>
                    <div className="flex gap-2">
                      <button className="p-1.5 text-stone hover:text-ink transition-colors"><Edit2 size={14} strokeWidth={1.5} /></button>
                      <button className="p-1.5 text-stone hover:text-live transition-colors"><Trash2 size={14} strokeWidth={1.5} /></button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 border-t border-line pt-4">
                    <div>
                      <p className="text-xs text-stone">Бараа</p>
                      <p className="display text-2xl mt-1">{s.products}</p>
                    </div>
                    <div>
                      <p className="text-xs text-stone">Захиалга</p>
                      <p className="display text-2xl mt-1">{s.orders}</p>
                    </div>
                    <div>
                      <p className="text-xs text-stone">Орлого</p>
                      <p className="text-sm tabular-nums mt-1">{(s.revenue / 1000000).toFixed(1)}M₮</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── PRODUCTS ── */}
        {tab === 'products' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-stone">{mockProducts.length} бараа</p>
              <button onClick={() => setModal('product')} className="btn btn-ink h-9 px-4 text-xs flex items-center gap-2">
                <Plus size={13} /> Нэмэх
              </button>
            </div>
            <div className="border-y border-line divide-y divide-line">
              {mockProducts.map(p => (
                <div key={p.id} className="flex items-center gap-5 py-4">
                  <img src={p.img} alt="" className="w-12 h-16 object-cover bg-sand shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-stone mb-0.5" style={{ fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase' }}>{p.brand}</p>
                    <p className="text-sm truncate">{p.name}</p>
                    <p className="text-xs text-stone mt-0.5">{p.cat} · үлдэгдэл {p.stock}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm tabular-nums">{fmtPrice(p.price)}</p>
                    {p.orig && <p className="text-xs text-mute line-through mt-0.5">{fmtPrice(p.orig)}</p>}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button className="p-2 text-stone hover:text-ink transition-colors"><Edit2 size={14} strokeWidth={1.5} /></button>
                    <button className="p-2 text-stone hover:text-live transition-colors"><Trash2 size={14} strokeWidth={1.5} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── LIVE ── */}
        {tab === 'live' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-stone">{mockLives.length} нэвтрүүлэг</p>
              <button onClick={() => setModal('live')} className="btn btn-ink h-9 px-4 text-xs flex items-center gap-2">
                <Plus size={13} /> Лайв нэмэх
              </button>
            </div>

            {/* Supabase sessions */}
            {dbSessions.length > 0 && (
              <div className="mb-8">
                <p className="eyebrow mb-3">Миний лайвууд</p>
                <div className="border-y border-line divide-y divide-line">
                  {dbSessions.map(s => {
                    const isLive = s.status === 'live';
                    return (
                      <div key={s.id} className="py-3">
                        <div className="flex items-center gap-4">
                          <div className={`w-2 h-2 rounded-full shrink-0 ${isLive ? 'bg-live' : 'bg-line'}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm truncate">{s.title || 'Гарчиггүй лайв'}</p>
                            <p className="text-xs text-stone mt-0.5">{new Date(s.created_at).toLocaleString('mn-MN')} · {isLive ? 'LIVE' : s.status}</p>
                            {s.stream_url ? (
                              <p className="text-xs text-emerald-600 mt-0.5 truncate">✓ {s.stream_url}</p>
                            ) : (
                              <p className="text-xs text-live mt-0.5">⚠ Stream URL байхгүй — /live хуудсанд харагдахгүй</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {isLive && (
                              <button
                                onClick={() => endSession(s.id)}
                                className="btn btn-ink h-8 px-3 text-xs flex items-center gap-1.5"
                              >
                                <Square size={11} /> Дуусгах
                              </button>
                            )}
                            <button
                              onClick={() => { if (confirm('Энэ лайвыг устгах уу?')) deleteSession(s.id); }}
                              className="p-2 text-stone hover:text-live transition-colors"
                              title="Устгах"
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
              <p className="text-sm text-stone">{filteredOrders.length} захиалга</p>
              {isAdmin && (
                <select
                  value={storeFilter}
                  onChange={e => setStoreFilter(e.target.value)}
                  className="border border-line bg-transparent text-sm px-3 h-9 outline-none"
                >
                  <option value="all">Бүх дэлгүүр</option>
                  {mockStores.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                </select>
              )}
            </div>
            <div className="border-y border-line divide-y divide-line">
              {filteredOrders.map(o => (
                <div key={o.id} className="flex items-center gap-4 py-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm">{o.customer}</p>
                      {isAdmin && <span className="text-xs text-stone bg-sand px-2 py-0.5">{o.store}</span>}
                    </div>
                    <p className="text-xs text-stone mt-0.5">{o.item} · {o.id} · {o.date}</p>
                  </div>
                  <p className="text-sm tabular-nums shrink-0">{fmtPrice(o.price)}</p>
                  <span className={`text-xs px-2.5 py-1 shrink-0 ${statusLabel[o.status].cls}`}>
                    {statusLabel[o.status].text}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {modal === 'store'   && <StoreModal   onClose={() => setModal(null)} />}
      {modal === 'product' && <ProductModal onClose={() => setModal(null)} stores={mockStores} />}
      {modal === 'live'    && <LiveModal    onClose={() => setModal(null)} stores={mockStores} onStart={(id) => { setLiveActive(true); }} />}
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
function StoreModal({ onClose }: { onClose: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <ModalShell title="Дэлгүүр нэмэх" onClose={onClose}>
      <form className="p-6 space-y-4" onSubmit={e => { e.preventDefault(); setSaved(true); setTimeout(onClose, 1200); }}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Дэлгүүрийн нэр (МН)"><input required placeholder="SneakersMN" className={inputCls} /></Field>
          <Field label="Дэлгүүрийн нэр (КО)"><input placeholder="스니커즈MN" className={inputCls} /></Field>
          <Field label="Ангилал">
            <select className={inputCls + ' appearance-none'}>
              <option>shoes</option><option>clothing</option><option>accessories</option><option>beauty</option><option>home</option>
            </select>
          </Field>
          <Field label="Эзэмшигчийн и-мэйл"><input type="email" required placeholder="seller@example.com" className={inputCls} /></Field>
        </div>
        <Field label="Тайлбар"><textarea rows={2} className={textareaCls} /></Field>
        <div className="border-2 border-dashed border-line h-24 flex items-center justify-center gap-2 cursor-pointer hover:border-ink transition-colors">
          <Upload size={16} strokeWidth={1.25} className="text-mute" />
          <span className="text-xs text-stone">Лого байршуулах</span>
        </div>
        <button type="submit" className={`btn w-full h-11 text-xs flex items-center justify-center gap-2 ${saved ? 'btn-line' : 'btn-ink'}`}>
          {saved ? <><Check size={14} /> Хадгалагдлаа</> : 'Дэлгүүр нэмэх'}
        </button>
      </form>
    </ModalShell>
  );
}

/* ── Product modal ── */
function ProductModal({ onClose, stores }: { onClose: () => void; stores: typeof mockStores }) {
  const [saved, setSaved] = useState(false);
  return (
    <ModalShell title="Бараа нэмэх" onClose={onClose}>
      <form className="p-6 space-y-4" onSubmit={e => { e.preventDefault(); setSaved(true); setTimeout(onClose, 1200); }}>
        <div className="border-2 border-dashed border-line h-28 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-ink transition-colors">
          <Upload size={18} strokeWidth={1.25} className="text-mute" />
          <span className="text-xs text-stone">Зураг байршуулах (JPG, PNG, WebP)</span>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Дэлгүүр">
            <select required className={inputCls + ' appearance-none'}>
              <option value="">— сонгох —</option>
              {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Ангилал">
            <select className={inputCls + ' appearance-none'}>
              <option>shoes</option><option>clothing</option><option>accessories</option><option>beauty</option><option>home</option>
            </select>
          </Field>
          <Field label="Нэр (МН)"><input required placeholder="Air Max 270" className={inputCls} /></Field>
          <Field label="Нэр (КО)"><input placeholder="에어맥스 270" className={inputCls} /></Field>
          <Field label="Брэнд"><input required placeholder="Nike" className={inputCls} /></Field>
          <Field label="Хэмжээнүүд"><input placeholder="38, 39, 40, 41, 42" className={inputCls} /></Field>
          <Field label="Үнэ (₮)"><input type="number" required placeholder="299000" className={inputCls} /></Field>
          <Field label="Лайв үнэ (₮)"><input type="number" placeholder="249000" className={inputCls} /></Field>
          <Field label="Нөөц (ширхэг)"><input type="number" placeholder="20" className={inputCls} /></Field>
        </div>
        <Field label="Тайлбар (МН)"><textarea rows={2} className={textareaCls} /></Field>
        <Field label="Тайлбар (КО)"><textarea rows={2} className={textareaCls} /></Field>
        <button type="submit" className={`btn w-full h-11 text-xs flex items-center justify-center gap-2 ${saved ? 'btn-line' : 'btn-ink'}`}>
          {saved ? <><Check size={14} /> Хадгалагдлаа</> : 'Бараа нэмэх'}
        </button>
      </form>
    </ModalShell>
  );
}

/* ── Live modal ── */
function LiveModal({ onClose, stores, onStart }: { onClose: () => void; stores: typeof mockStores; onStart: (id: string) => void }) {
  const [step, setStep] = useState<'setup' | 'streaming'>('setup');
  const [title, setTitle] = useState('');
  const [titleKo, setTitleKo] = useState('');
  const [storeId, setStoreId] = useState(stores[0]?.id ?? '');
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
        store_id: null,
        title,
        title_ko: titleKo || null,
        host_name: 'KBridge',
        status: 'live',
        stream_url: streamUrl || null,
        viewer_count: 0,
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
    onStart(data.id);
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
    <ModalShell title={step === 'setup' ? 'Лайв эхлүүлэх' : '🔴 Лайв явагдаж байна'} onClose={step === 'streaming' ? handleEnd : onClose}>
      {step === 'setup' ? (
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Дэлгүүр">
              <select value={storeId} onChange={e => setStoreId(e.target.value)} className={inputCls + ' appearance-none'}>
                {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Платформ">
              <select className={inputCls + ' appearance-none'} value={platform} onChange={e => setPlatform(e.target.value)}>
                <option value="restream">Restream Studio (браузер — OBS шаардлагагүй)</option>
                <option value="obs">OBS Studio</option>
                <option value="streamyard">StreamYard</option>
              </select>
            </Field>
            <Field label="Гарчиг (МН)">
              <input value={title} onChange={e => setTitle(e.target.value)} required placeholder="Снийкерс лайв" className={inputCls} />
            </Field>
            <Field label="Гарчиг (КО)">
              <input value={titleKo} onChange={e => setTitleKo(e.target.value)} placeholder="스니커즈 라이브" className={inputCls} />
            </Field>
          </div>
          <Field label="YouTube Live URL (эсвэл HLS .m3u8 URL)">
            <input
              value={streamUrl}
              onChange={e => setStreamUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=... эсвэл Amazon IVS URL"
              className={inputCls}
            />
            <p className="text-xs text-stone mt-1">YouTube-ийн live URL эсвэл Amazon IVS-ийн .m3u8 URL — вебсайтад автоматаар харагдана</p>
          </Field>
          <Field label="Лайвд оруулах бараанууд">
            <div className="border border-line p-3 max-h-40 overflow-y-auto space-y-2 mt-1.5">
              {mockProducts.slice(0, 8).map(p => (
                <label key={p.id} className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" className="w-3.5 h-3.5 shrink-0" />
                  <img src={p.img} alt="" className="w-8 h-10 object-cover bg-sand shrink-0" />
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
            {loading ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" /> : <><span className="live-dot w-1.5 h-1.5 rounded-full bg-live" /> Лайв эхлүүлэх</>}
          </button>
        </div>
      ) : (
        <div className="p-6 space-y-5">
          {/* Live status */}
          <div className="flex items-center gap-3 p-4 border border-live/30 bg-live/5">
            <span className="live-dot w-2.5 h-2.5 rounded-full bg-live shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">{title}</p>
              <p className="text-xs text-stone mt-0.5">KBridge дээр лайв бүртгэгдсэн</p>
            </div>
          </div>

          {/* Platform-specific instructions */}
          {platform === 'restream' ? (
            <div className="space-y-3">
              <div className="bg-sand p-4 space-y-1.5">
                <p className="text-xs font-medium mb-2">Браузерээс шууд лайв хийх (OBS шаардлагагүй):</p>
                {[
                  'Restream Studio нээнэ (доорх товч)',
                  'YouTube, Facebook, Instagram, TikTok холбоно',
                  'Камер/дэлгэцийг сонгоод "Go Live" дарна',
                  'Бүх платформд нэгэн зэрэг орно',
                ].map((s, i) => (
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
                Restream Studio нээх — лайв эхлүүлэх
              </a>
            </div>
          ) : (
            <div className="bg-sand p-4 space-y-1.5">
              <p className="text-xs font-medium mb-2">OBS Studio тохируулга:</p>
              {[
                'Settings → Stream → Service: YouTube - RTMPS → Connect Account',
                'Start Streaming дарна',
                'YouTube Studio-д "Live" харагдсаны дараа watch URL-ийг хуулна',
              ].map((s, i) => (
                <p key={i} className="text-xs text-stone flex gap-2">
                  <span className="shrink-0 text-mute">{i + 1}.</span> {s}
                </p>
              ))}
            </div>
          )}

          {/* Share link */}
          <div>
            <p className="eyebrow mb-2">Социал медиад хуваалцах линк</p>
            <div className="flex items-center gap-2 border border-line p-2.5 bg-sand">
              <code className="text-xs flex-1 truncate">{watchUrl}</code>
              <button onClick={() => copy(watchUrl, 'key')} className="text-xs px-2 py-1 border border-line bg-ivory hover:border-ink transition-colors shrink-0">
                {copied === 'key' ? <Check size={12} className="text-emerald-600" /> : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-stone mt-1.5">YouTube/Facebook/TikTok тайлбарт энэ линкийг тавь → үзэгчид дарахад бараагаа худалдаж авна</p>
          </div>

          <div className="flex gap-3">
            <a href={`/live/${liveId}`} target="_blank" className="btn btn-line flex-1 h-10 text-xs flex items-center justify-center gap-1.5">
              <Eye size={13} /> Лайв харах
            </a>
            <button onClick={handleEnd} className="btn btn-ink flex-1 h-10 text-xs flex items-center justify-center gap-1.5 bg-live border-live hover:bg-live/80">
              <Square size={13} /> Лайв дуусгах
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

function UpdateStreamUrl({ sessionId, onUpdated }: { sessionId: string; onUpdated: () => void }) {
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
        {saving ? '...' : saved ? <><Check size={11} /> Хадгалагдлаа</> : 'URL нэмэх'}
      </button>
      {err && <span className="text-xs text-live">{err}</span>}
    </div>
  );
}
