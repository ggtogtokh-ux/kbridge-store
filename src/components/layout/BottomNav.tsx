'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LayoutDashboard, PlayCircle, ShoppingBag, ShoppingCart, User } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { supabase, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { fetchLiveNow } from '@/lib/liveSessions';

const LABELS = {
  mn: { home: 'Нүүр', live: 'Лайв', shop: 'Бараа', cart: 'Сагс', admin: 'Админ', store: 'Дэлгүүр', me: 'Профайл', login: 'Нэвтрэх' },
  ko: { home: '홈', live: '라이브', shop: '쇼핑', cart: '장바구니', admin: '관리자', store: '스토어', me: '내 정보', login: '로그인' },
  en: { home: 'Home', live: 'Live', shop: 'Shop', cart: 'Cart', admin: 'Admin', store: 'My store', me: 'Profile', login: 'Log in' },
};

/** App-style bottom tab bar for phones/tablets (hidden on desktop). */
export default function BottomNav() {
  const pathname = usePathname() ?? '/';
  const { count, setOpen } = useCart();
  const { user } = useAuth();
  const { lang } = useI18n();
  const l = LABELS[lang as keyof typeof LABELS] ?? LABELS.mn;
  const [onAir, setOnAir] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () => fetchLiveNow().then((x) => { if (alive) setOnAir(x.length); });
    load();
    const id = setInterval(load, 60000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  // admins and sellers: their control panel, with the number of new orders
  const role = user?.role === 'admin' || user?.role === 'seller' ? user.role : null;
  const [todo, setTodo] = useState(0);
  useEffect(() => {
    if (!role || !supabase) return;
    let alive = true;
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending').then(({ count: n }) => { if (alive) setTodo(n ?? 0); });
    return () => { alive = false; };
  }, [role, pathname]);

  // full-screen live player has its own controls
  if (/^\/live\/[^/]+/.test(pathname)) return null;

  const is = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const shopActive = pathname === '/' || pathname.startsWith('/shop') || pathname.startsWith('/stores');
  const tab = (active: boolean) =>
    `flex-1 flex flex-col items-center justify-center gap-0.5 h-full text-[10.5px] transition-colors ${active ? 'text-ivory font-semibold' : 'text-ivory/55'}`;

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-ink/95 backdrop-blur-md border-t border-ivory/10"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Main"
    >
      <div className="flex items-stretch h-[58px]">
        <Link href="/" className={tab(shopActive)}>
          <ShoppingBag size={22} strokeWidth={shopActive ? 2.2 : 1.6} />
          {l.shop}
        </Link>
        <Link href="/live" className={tab(is('/live'))}>
          <span className="relative">
            <PlayCircle size={22} strokeWidth={is('/live') ? 2.2 : 1.6} />
            {onAir > 0 && <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-live ring-2 ring-ink animate-pulse" />}
          </span>
          {l.live}
        </Link>
        <button onClick={() => setOpen(true)} className={tab(false)} aria-label={l.cart}>
          <span className="relative">
            <ShoppingCart size={22} strokeWidth={1.6} />
            {count > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-live text-ivory text-[10px] font-bold flex items-center justify-center">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </span>
          {l.cart}
        </button>
        {role && (
          <Link href="/dashboard" className={tab(is('/dashboard') || is('/seller'))}>
            <span className="relative">
              <LayoutDashboard size={22} strokeWidth={is('/dashboard') ? 2.2 : 1.6} />
              {todo > 0 && <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-live text-ivory text-[10px] font-bold flex items-center justify-center">{todo > 99 ? '99+' : todo}</span>}
            </span>
            {role === 'admin' ? l.admin : l.store}
          </Link>
        )}
        <Link href={user ? '/account' : '/login'} className={tab(is('/account') || is('/login'))}>
          <User size={22} strokeWidth={is('/account') ? 2.2 : 1.6} />
          {user ? l.me : l.login}
        </Link>
      </div>
    </nav>
  );
}
