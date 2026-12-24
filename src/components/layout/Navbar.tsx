'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Heart, Search, User, X, LayoutDashboard } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { useI18n, LANGS } from '@/lib/i18n';
import { useAuth, supabase } from '@/lib/auth';
import LoginModal from './LoginModal';
import Logo from '@/components/ui/Logo';
import { useT } from '@/lib/tx';
import { useWishlist } from '@/lib/wishlist';


function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang, d } = useI18n();
  return (
    <div className={`flex items-center gap-1 tracking-[0.15em] ${className}`} style={{ fontSize: 11 }} role="group" aria-label={d.nav.language}>
      {LANGS.map((l, i) => (
        <span key={l.key} className="flex items-center">
          {i > 0 && <span className="text-line mx-1">/</span>}
          <button
            onClick={() => setLang(l.key)}
            aria-pressed={lang === l.key}
            title={l.label}
            className={`py-1 transition-colors ${lang === l.key ? 'text-ink' : 'text-mute hover:text-ink'}`}
          >
            {l.short}
          </button>
        </span>
      ))}
    </div>
  );
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [pendingOrders, setPendingOrders] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const { count, setOpen: openCart, openSaved } = useCart();
  const { d, lang } = useI18n();
  const x = useT();
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isKo = lang === 'ko';

  useEffect(() => { if (searchOpen) searchRef.current?.focus(); }, [searchOpen]);
  useEffect(() => { setSearchOpen(false); setSearchQ(''); }, [pathname]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQ.trim()) return;
    setSearchOpen(false);
    router.push(`/shop?q=${encodeURIComponent(searchQ.trim())}`);
    setSearchQ('');
  }

  useEffect(() => {
    if (!user || (user.role !== 'admin' && user.role !== 'seller') || !supabase) return;
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      .then(({ count: c }) => { if (c) setPendingOrders(c); });
  }, [user]);

  const saved = useWishlist()?.length ?? 0;

  const navLinks = [
    { label: d.nav.shop, href: '/', live: false },
    { label: d.nav.live, href: '/live', live: true },
    { label: d.nav.brands, href: '/brands', live: false },
  ];

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 8);
    fn();
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);


  return (
    <>
      {/* announcement bar */}
      <div
        className="hidden lg:flex bg-ink text-ivory/80 h-[var(--bar-h)] items-center justify-center tracking-[0.15em]"
        style={{ fontSize: isKo ? 13 : 10.5, textTransform: isKo ? 'none' : 'uppercase' }}
      >
        <span className="hidden sm:inline">{d.bar.shipping}</span>
        <span className="hidden sm:inline mx-4 text-ivory/30">·</span>
        <span>{d.bar.live}</span>
      </div>

      <header
        className={`sticky top-0 z-40 transition-colors duration-500 ${
          scrolled ? 'bg-ivory/90 backdrop-blur-md border-b border-line' : 'bg-ivory border-b border-transparent'
        }`}
      >
        <div className="container-lux h-[var(--nav-h)] grid grid-cols-[auto_1fr_auto] items-center gap-6">
          {/* left: logo */}
          <Link href="/" className="flex items-center text-ink justify-self-start" aria-label={d.nav.home}>
            <span className="flex md:hidden"><Logo size={20} /></span>
            <span className="hidden md:flex"><Logo size={26} /></span>
          </Link>

          {/* center: nav */}
          <nav className="hidden lg:flex items-center justify-self-center gap-6 xl:gap-9">
            {navLinks.map((l) => {
              const active = l.href === '/' ? (pathname === '/' || pathname.startsWith('/shop')) : (pathname === l.href || pathname.startsWith(l.href + '/'));
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`link-u flex items-center gap-2 ${active ? 'text-ink' : 'text-stone hover:text-ink'} transition-colors`}
                  style={{ fontSize: isKo ? 14 : 11, letterSpacing: isKo ? '0.08em' : '0.2em', textTransform: isKo ? 'none' : 'uppercase' }}
                >
                  {l.live && <span className="live-dot w-1.5 h-1.5 rounded-full bg-live" />}
                  {l.label}
                </Link>
              );
            })}
          </nav>

          {/* right: actions */}
          <div className="flex items-center justify-self-end gap-1 md:gap-3">
            <LangSwitch className="flex lg:hidden text-[11px]" />
            <LangSwitch className="hidden lg:flex mr-2" />
            <button
              aria-label={d.nav.search}
              onClick={() => setSearchOpen(s => !s)}
              className="hidden lg:flex p-2 text-stone hover:text-ink transition-colors"
            >
              {searchOpen ? <X size={18} strokeWidth={1.25} /> : <Search size={18} strokeWidth={1.25} />}
            </button>
            {user && (user.role === 'admin' || user.role === 'seller') && (
              <Link
                href="/dashboard"
                className="hidden lg:flex items-center gap-1.5 h-8 px-3 border border-ink text-ink hover:bg-ink hover:text-ivory transition-colors relative"
                style={{ fontSize: isKo ? 12 : 10, letterSpacing: isKo ? '0.04em' : '0.15em', textTransform: isKo ? 'none' : 'uppercase' }}
              >
                <LayoutDashboard size={13} strokeWidth={1.5} />
                {user.role === 'admin' ? x.users.admin : x.users.seller}
                {pendingOrders > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-live text-ivory flex items-center justify-center" style={{ fontSize: 9, fontWeight: 600 }}>
                    {pendingOrders > 9 ? '9+' : pendingOrders}
                  </span>
                )}
              </Link>
            )}
            <button type="button" onClick={openSaved} aria-label={x.wish.title} title={x.wish.title} className="hidden lg:flex items-center gap-1 p-2 text-stone hover:text-ink transition-colors">
              <Heart size={18} strokeWidth={1.25} className={saved > 0 ? 'fill-live text-live' : ''} />{saved > 0 && <span className="text-[12px] tabular-nums">{saved}</span>}
            </button>
            {user ? (
              <Link href="/account" aria-label={d.nav.account} className="hidden lg:flex p-2 text-stone hover:text-ink transition-colors">
                {user.avatar
                  ? <img src={user.avatar} alt="" className="w-5 h-5 rounded-full object-cover" />
                  : <User size={18} strokeWidth={1.25} />}
              </Link>
            ) : (
              <button
                aria-label={d.nav.account}
                onClick={() => setLoginOpen(true)}
                className="hidden lg:flex p-2 text-stone hover:text-ink transition-colors"
              >
                <User size={18} strokeWidth={1.25} />
              </button>
            )}
            <button
              onClick={() => openCart(true)}
              className="hidden lg:flex items-center gap-2 p-2 hover:text-ink"
              style={{ fontSize: isKo ? 14 : 11, letterSpacing: isKo ? '0.08em' : '0.2em', textTransform: isKo ? 'none' : 'uppercase' }}
            >
              {d.nav.cart} <span className="tabular-nums text-stone">({count})</span>
            </button>

          </div>
        </div>

        {searchOpen && (
          <div className="hidden lg:block border-t border-line bg-ivory fade-up">
            <form onSubmit={handleSearch} className="container-lux flex items-center gap-4 h-14">
              <Search size={16} className="text-mute shrink-0" />
              <input
                ref={searchRef}
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                placeholder={d.shop.search}
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-mute"
              />
              {searchQ && (
                <button type="submit" className="text-[11px] tracking-[0.2em] uppercase text-stone hover:text-ink transition-colors shrink-0">
                  {x.common.search} →
                </button>
              )}
            </form>
          </div>
        )}

      </header>

      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
    </>
  );
}
