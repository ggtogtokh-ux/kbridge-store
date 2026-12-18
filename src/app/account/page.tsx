'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Package, Heart, Eye, LogOut, Store, ChevronRight } from 'lucide-react';
import { useAuth, supabase } from '@/lib/auth';
import { lives as catalogLives, fmtPrice, getProduct, products as allProducts } from '@/lib/catalog';
import { fetchUserOrders, type DbOrder } from '@/lib/db';
import { getWishlist, toggleWishlist } from '@/lib/wishlist';
import ProductCard from '@/components/ui/ProductCard';

const statusLabel: Record<string, string> = {
  pending: 'Хүлээгдэж байна',
  confirmed: 'Баталгаажсан',
  shipping: 'Хүргэгдэж байна',
  delivered: 'Хүлээн авсан',
  cancelled: 'Цуцлагдсан',
};

export default function AccountPage() {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<DbOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [liveNow, setLiveNow] = useState<{ id: string; title: string; host: string; img: string }[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  useEffect(() => {
    if (!loading && !user) router.replace('/login?from=/account');
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    fetchUserOrders(user.id).then(data => { setOrders(data); setOrdersLoading(false); });
  }, [user]);

  useEffect(() => {
    setWishlistIds(getWishlist());
    const handler = () => setWishlistIds(getWishlist());
    window.addEventListener('wishlist-change', handler);
    return () => window.removeEventListener('wishlist-change', handler);
  }, []);

  useEffect(() => {
    const catalogNow = catalogLives.filter(l => l.status === 'live').slice(0, 2).map(l => ({
      id: l.id, title: l.title.mn, host: l.host, img: l.img,
    }));
    setLiveNow(catalogNow);
    if (!supabase) return;
    supabase.from('live_sessions').select('id, title, host_name, stream_url').eq('status', 'live').limit(3)
      .then(({ data }) => {
        if (!data?.length) return;
        const dbNow = (data as Record<string, unknown>[]).map(r => ({
          id: r.id as string,
          title: (r.title as string) ?? 'Лайв',
          host: (r.host_name as string) ?? 'KBridge',
          img: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=400',
        }));
        const catalogIds = new Set(catalogNow.map(l => l.id));
        setLiveNow([...catalogNow, ...dbNow.filter(l => !catalogIds.has(l.id))].slice(0, 2));
      });
  }, []);

  if (loading || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center pt-[var(--nav-h)]">
        <div className="w-8 h-8 border-2 border-line border-t-ink rounded-full animate-spin" />
      </main>
    );
  }

  return (
    <main className="pt-[var(--nav-h)] pb-24 bg-ivory min-h-screen">
      <div className="container-lux pt-12">

        {/* Profile header */}
        <div className="flex items-center gap-6 pb-10 border-b border-line mb-10">
          {user.avatar ? (
            <img src={user.avatar} alt="" className="w-16 h-16 rounded-full object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-sand flex items-center justify-center display text-2xl">
              {user.name[0]}
            </div>
          )}
          <div>
            <h1 className="display text-[32px]">{user.name}</h1>
            <p className="text-sm text-stone mt-1">{user.email}</p>
          </div>
          <div className="ml-auto flex gap-3">
            {(user.role === 'seller' || user.role === 'admin') && (
              <Link href="/dashboard" className="btn btn-line h-10 px-5 text-xs flex items-center gap-2">
                <Store size={14} /> Dashboard
              </Link>
            )}
            <button onClick={signOut} className="flex items-center gap-2 text-sm text-stone hover:text-ink transition-colors">
              <LogOut size={15} strokeWidth={1.25} /> Гарах
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1fr_340px] gap-10">
          {/* Left */}
          <div className="space-y-12">
            {/* Orders */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <h2 className="display text-2xl flex items-center gap-2">
                  <Package size={18} strokeWidth={1.25} /> Захиалгууд
                </h2>
                <span className="text-xs text-stone">{orders.length} захиалга</span>
              </div>

              {ordersLoading ? (
                <div className="py-10 flex justify-center">
                  <div className="w-6 h-6 border-2 border-line border-t-ink rounded-full animate-spin" />
                </div>
              ) : orders.length === 0 ? (
                <div className="border border-dashed border-line py-12 text-center">
                  <p className="text-sm text-stone mb-4">Захиалга байхгүй байна</p>
                  <Link href="/shop" className="btn btn-ink h-9 px-5 text-xs">Дэлгүүр харах</Link>
                </div>
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {orders.map(o => (
                    <li key={o.id} className="flex items-center gap-5 py-5">
                      <div className="w-16 h-20 bg-sand shrink-0 flex items-center justify-center">
                        <Package size={20} className="text-mute" strokeWidth={1} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{o.product_name ?? 'Бараа'}</p>
                        <p className="text-xs text-stone mt-0.5">{o.quantity}ш · {new Date(o.created_at).toLocaleDateString('mn-MN')}</p>
                        {o.address && <p className="text-xs text-mute mt-0.5 truncate">{o.address}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm tabular-nums">{fmtPrice(o.total ?? o.unit_price)}</p>
                        <p className="text-xs text-stone mt-1">{statusLabel[o.status] ?? o.status}</p>
                      </div>
                      <ChevronRight size={16} strokeWidth={1.25} className="text-mute" />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Wishlist */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <h2 className="display text-2xl flex items-center gap-2">
                  <Heart size={18} strokeWidth={1.25} /> Хадгалсан
                </h2>
                <span className="text-xs text-stone">{wishlistIds.length} бараа</span>
              </div>
              {wishlistIds.length === 0 ? (
                <div className="border border-dashed border-line py-10 text-center">
                  <p className="text-sm text-stone mb-4">Дуртай бараагаа зүрхний тэмдэгтээр хадгалаарай</p>
                  <Link href="/shop" className="btn btn-ink h-9 px-5 text-xs">Дэлгүүр харах</Link>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-x-4 gap-y-8">
                  {wishlistIds.map(id => {
                    const p = getProduct(id) ?? allProducts.find(x => x.id === id);
                    if (!p) return null;
                    return <ProductCard key={id} p={p} />;
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right — live sidebar */}
          <aside className="space-y-6">
            <h2 className="display text-2xl flex items-center gap-2">
              <Eye size={18} strokeWidth={1.25} /> Одоо лайв
            </h2>
            {liveNow.length === 0 ? (
              <p className="text-sm text-stone">Одоо лайв явагдахгүй байна.</p>
            ) : liveNow.map(l => (
              <Link key={l.id} href={`/live/${l.id}`} className="group flex gap-4 border border-line hover:border-ink transition-colors p-3">
                <div className="relative w-16 h-20 shrink-0 overflow-hidden bg-sand">
                  <img src={l.img} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="live-dot w-1.5 h-1.5 rounded-full bg-live shrink-0" />
                    <span className="eyebrow">LIVE</span>
                  </div>
                  <p className="text-[13px] leading-snug line-clamp-2">{l.title}</p>
                  <p className="text-xs text-stone mt-1">@{l.host}</p>
                </div>
              </Link>
            ))}
          </aside>
        </div>
      </div>
    </main>
  );
}
