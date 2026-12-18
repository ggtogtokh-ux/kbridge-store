'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Search, User, Menu, X, LayoutDashboard } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { useI18n, LANGS } from '@/lib/i18n';
import { useAuth, supabase } from '@/lib/auth';
import { lives } from '@/lib/catalog';
import LoginModal from './LoginModal';
import Logo from '@/components/ui/Logo';

const liveCount = lives.filter((l) => l.status === 'live').length;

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
  const [open, setOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [pendingOrders, setPendingOrders] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const { count, setOpen: openCart } = useCart();
  const { d, lang } = useI18n();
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

  const navLinks = [
    { label: d.nav.live, href: '/live', live: true },
    { label: d.nav.new, href: '/new' },
    { label: d.nav.shop, href: '/shop' },
    { label: d.nav.brands, href: '/brands' },
  ];

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 8);
    fn();
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      {/* announcement bar */}
      <div
        className="bg-ink text-ivory/80 h-[var(--bar-h)] flex items-center justify-center tracking-[0.15em]"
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
              const active = pathname === l.href || pathname.startsWith(l.href + '/');
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`link-u flex items-center gap-2 ${active ? 'text-ink' : 'text-stone hover:text-ink'} transition-colors`}
                  style={{ fontSize: isKo ? 14 : 11, letterSpacing: isKo ? '0.08em' : '0.2em', textTransform: isKo ? 'none' : 'uppercase' }}
                >
                  {l.live && <span className="live-dot w-1.5 h-1.5 rounded-full bg-live" />}
                  {l.label}
                  {l.live && <span className="text-mute tabular-nums">({liveCount})</span>}
                </Link>
              );
            })}
          </nav>

          {/* right: actions */}
          <div className="flex items-center justify-self-end gap-1 md:gap-3">
            <LangSwitch className="hidden md:flex mr-2" />
            <button
              aria-label={d.nav.search}
              onClick={() => setSearchOpen(s => !s)}
              className="hidden md:flex p-2 text-stone hover:text-ink transition-colors"
            >
              {searchOpen ? <X size={18} strokeWidth={1.25} /> : <Search size={18} strokeWidth={1.25} />}
            </button>
            {user && (user.role === 'admin' || user.role === 'seller') && (
              <Link
                href="/dashboard"
                className="hidden md:flex items-center gap-1.5 h-8 px-3 border border-ink text-ink hover:bg-ink hover:text-ivory transition-colors relative"
                style={{ fontSize: isKo ? 12 : 10, letterSpacing: isKo ? '0.04em' : '0.15em', textTransform: isKo ? 'none' : 'uppercase' }}
              >
                <LayoutDashboard size={13} strokeWidth={1.5} />
                {isKo ? '관리자' : 'Admin'}
                {pendingOrders > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-live text-ivory flex items-center justify-center" style={{ fontSize: 9, fontWeight: 600 }}>
                    {pendingOrders > 9 ? '9+' : pendingOrders}
                  </span>
                )}
              </Link>
            )}
            {user ? (
              <Link href="/account" aria-label={d.nav.account} className="hidden md:flex p-2 text-stone hover:text-ink transition-colors">
                {user.avatar
                  ? <img src={user.avatar} alt="" className="w-5 h-5 rounded-full object-cover" />
                  : <User size={18} strokeWidth={1.25} />}
              </Link>
            ) : (
              <button
                aria-label={d.nav.account}
                onClick={() => setLoginOpen(true)}
                className="hidden md:flex p-2 text-stone hover:text-ink transition-colors"
              >
                <User size={18} strokeWidth={1.25} />
              </button>
            )}
            <button
              onClick={() => openCart(true)}
              className="flex items-center gap-2 p-2 hover:text-ink"
              style={{ fontSize: isKo ? 14 : 11, letterSpacing: isKo ? '0.08em' : '0.2em', textTransform: isKo ? 'none' : 'uppercase' }}
            >
              {d.nav.cart} <span className="tabular-nums text-stone">({count})</span>
            </button>
            <button className="lg:hidden p-2 -mr-2" aria-label={d.nav.menu} onClick={() => setOpen(!open)}>
              {open ? <X size={20} strokeWidth={1.25} /> : <Menu size={20} strokeWidth={1.25} />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="hidden md:block border-t border-line bg-ivory fade-up">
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
                  Хайх →
                </button>
              )}
            </form>
          </div>
        )}

        {open && (
          <div className="lg:hidden border-t border-line bg-ivory fade-up">
            <div className="container-lux py-4">
              {navLinks.map((l) => (
                <Link key={l.href} href={l.href} className="flex items-center gap-3 py-4 border-b border-line display text-2xl">
                  {l.live && <span className="live-dot w-2 h-2 rounded-full bg-live" />}
                  {l.label}
                </Link>
              ))}
              {user && (user.role === 'admin' || user.role === 'seller') && (
                <Link href="/dashboard" className="flex items-center gap-3 py-4 border-b border-line display text-2xl text-gold">
                  <LayoutDashboard size={20} strokeWidth={1.25} />
                  {isKo ? '관리자' : 'Admin'}
                </Link>
              )}
              {user ? (
                <Link href="/account" className="flex items-center gap-3 py-4 border-b border-line display text-2xl">
                  {user.avatar
                    ? <img src={user.avatar} alt="" className="w-7 h-7 rounded-full object-cover" />
                    : <User size={22} strokeWidth={1.25} />}
                  {d.nav.account}
                </Link>
              ) : (
                <button
                  onClick={() => { setOpen(false); setLoginOpen(true); }}
                  className="flex items-center gap-3 py-4 border-b border-line display text-2xl w-full text-left"
                >
                  <User size={22} strokeWidth={1.25} />
                  {d.nav.account}
                </button>
              )}
              <div className="flex items-center justify-between pt-6">
                <span className="eyebrow">{d.nav.language}</span>
                <LangSwitch className="text-[12px]" />
              </div>
            </div>
          </div>
        )}
      </header>

      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
    </>
  );
}
