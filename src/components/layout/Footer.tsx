'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/auth';
import Logo from '@/components/ui/Logo';
import { Check } from 'lucide-react';

export default function Footer() {
  const { d } = useI18n();
  const f = d.footer;
  const [email, setEmail] = useState('');
  const [subState, setSubState] = useState<'idle' | 'loading' | 'done'>('idle');

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubState('loading');
    if (supabase) {
      await supabase.from('newsletter_subscribers').upsert({ email: email.trim() }, { onConflict: 'email' });
    }
    setSubState('done');
    setEmail('');
  }

  const cols = [
    { title: f.shop, links: [[f.newArrivals, '/new'], [f.allProducts, '/shop'], [f.brands, '/brands']] },
    { title: f.live, links: [[f.liveNow, '/live'], [f.schedule, '/live#schedule'], [f.replay, '/live#replay']] },
    { title: f.help, links: [[f.orderStatus, '/track'], [f.shippingReturns, '/shipping'], [f.contact, '/contact'], [f.becomeSeller, '/brands#seller']] },
  ];

  return (
    <footer className="bg-ink text-ivory mt-0">
      <div className="container-lux pt-24 pb-10">
        <div className="grid gap-16 lg:grid-cols-[1.4fr_1fr_1fr_1fr] pb-20 border-b border-ivory/10">
          <div className="max-w-sm">
            <Logo size={30} className="text-ivory" />
            <p className="display italic text-2xl text-ivory/60 mt-6 leading-snug">{f.tagline}</p>
            {subState === 'done' ? (
              <div className="mt-10 flex items-center gap-2 text-sm text-ivory/70">
                <Check size={14} className="text-emerald-400" /> {f.subscribeNote}
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="mt-10 flex border-b border-ivory/30 focus-within:border-ivory transition-colors">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder={f.email}
                  className="flex-1 bg-transparent py-3 text-sm placeholder:text-ivory/35 outline-none"
                />
                <button type="submit" disabled={subState === 'loading'} className="text-[11px] tracking-[0.2em] uppercase text-ivory/70 hover:text-ivory disabled:opacity-50">
                  {subState === 'loading' ? '...' : f.subscribe}
                </button>
              </form>
            )}
            <p className="text-[11px] text-ivory/35 mt-3">{f.subscribeNote}</p>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <span className="eyebrow text-ivory/40">{c.title}</span>
              <ul className="mt-6 space-y-4">
                {c.links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="link-u text-sm text-ivory/70 hover:text-ivory transition-colors">{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="pt-8 flex flex-col md:flex-row gap-4 justify-between text-[11px] tracking-[0.12em] text-ivory/35">
          <span>© 2026 KBRIDGE.STORE</span>
          <div className="flex gap-8">
            <Link href="/privacy" className="hover:text-ivory/70">{f.privacy}</Link>
            <Link href="/terms" className="hover:text-ivory/70">{f.terms}</Link>
            <a href="https://instagram.com/kbridge.store" target="_blank" rel="noopener noreferrer" className="hover:text-ivory/70">Instagram</a>
            <a href="https://facebook.com/kbridge.store" target="_blank" rel="noopener noreferrer" className="hover:text-ivory/70">Facebook</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
