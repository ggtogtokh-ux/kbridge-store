'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Package, Heart, Eye, LogOut, ChevronRight, Store } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { products, lives } from '@/lib/catalog';
import { fmtPrice } from '@/lib/catalog';

const mockOrders = [
  { id: 'ORD-0041', date: '2026-11-30', name: 'Air Max 270 React', brand: 'Nike', price: 299000, img: products[0].img, status: 'Хүргэгдэж байна' },
  { id: 'ORD-0038', date: '2026-11-24', name: 'Gold Chain Necklace', brand: 'KBridge Jewelry', price: 95000, img: products[2].img, status: 'Хүлээн авсан' },
];

const liveNow = lives.filter(l => l.status === 'live').slice(0, 2);

export default function AccountPage() {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [user, loading, router]);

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
            {user.role === 'seller' && (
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
                <h2 className="display text-2xl flex items-center gap-2"><Package size={18} strokeWidth={1.25} /> Захиалгууд</h2>
                <Link href="#" className="text-xs text-stone underline underline-offset-4">Бүгдийг харах</Link>
              </div>
              <ul className="divide-y divide-line border-y border-line">
                {mockOrders.map(o => (
                  <li key={o.id} className="flex items-center gap-5 py-5">
                    <img src={o.img} alt="" className="w-16 h-20 object-cover bg-sand shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="eyebrow">{o.brand}</span>
                      <p className="text-sm mt-0.5 truncate">{o.name}</p>
                      <p className="text-xs text-stone mt-1">{o.id} · {o.date}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm tabular-nums">{fmtPrice(o.price)}</p>
                      <p className="text-xs text-stone mt-1">{o.status}</p>
                    </div>
                    <ChevronRight size={16} strokeWidth={1.25} className="text-mute" />
                  </li>
                ))}
              </ul>
            </section>

            {/* Wishlist placeholder */}
            <section>
              <h2 className="display text-2xl flex items-center gap-2 mb-6"><Heart size={18} strokeWidth={1.25} /> Хадгалсан</h2>
              <p className="text-sm text-stone">Таалагдсан бараагаа энд хадгалаарай.</p>
              <Link href="/shop" className="btn btn-line mt-4 inline-flex h-10 px-5 text-xs">Дэлгүүр харах</Link>
            </section>
          </div>

          {/* Right — live sidebar */}
          <aside className="space-y-6">
            <h2 className="display text-2xl flex items-center gap-2"><Eye size={18} strokeWidth={1.25} /> Одоо лайв</h2>
            {liveNow.map(l => (
              <Link key={l.id} href={`/live/${l.id}`} className="group flex gap-4 border border-line hover:border-ink transition-colors p-3">
                <div className="relative w-16 h-20 shrink-0 overflow-hidden bg-sand">
                  <img src={l.img} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="live-dot w-1.5 h-1.5 rounded-full bg-live shrink-0" />
                    <span className="eyebrow">LIVE</span>
                  </div>
                  <p className="text-[13px] leading-snug line-clamp-2">{l.title.mn}</p>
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
