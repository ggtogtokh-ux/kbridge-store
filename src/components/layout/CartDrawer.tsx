'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { X, Minus, Plus } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { fmtPrice } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';

export default function CartDrawer() {
  const { open, setOpen, lines, total, setQty, remove } = useCart();
  const { d } = useI18n();
  const c = d.cart;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="absolute inset-0 bg-ink/30 fade-up" onClick={() => setOpen(false)} />
      <aside className="slide-in absolute right-0 top-0 h-full w-full max-w-[440px] bg-paper flex flex-col">
        <div className="flex items-center justify-between px-8 h-[var(--nav-h)] border-b border-line">
          <span className="eyebrow text-ink">{c.title}</span>
          <button onClick={() => setOpen(false)} aria-label={c.close} className="p-2 -mr-2">
            <X size={18} strokeWidth={1.25} />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-10">
            <p className="display text-3xl mb-3">{c.empty}</p>
            <p className="text-sm text-stone mb-8">{c.emptySub}</p>
            <Link href="/live" onClick={() => setOpen(false)} className="btn btn-ink">{c.watchLive}</Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-8 divide-y divide-line">
              {lines.map((l) => (
                <li key={l.key} className="py-6 flex gap-5">
                  <div className="w-24 aspect-[3/4] bg-sand shrink-0 overflow-hidden">
                    <img src={l.img} alt={l.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 flex flex-col">
                    <span className="eyebrow">{l.brand}</span>
                    <span className="text-[14px] mt-1">{l.name}</span>
                    {l.size && <span className="text-xs text-stone mt-1">{c.size}: {l.size}</span>}
                    {l.liveId && <span className="text-[10px] tracking-[0.15em] uppercase text-live mt-1">{c.livePrice}</span>}
                    <div className="mt-auto flex items-center justify-between">
                      <div className="flex items-center border border-line">
                        <button className="p-2" aria-label={c.minus} onClick={() => setQty(l.key, l.qty - 1)}><Minus size={12} /></button>
                        <span className="w-8 text-center text-sm tabular-nums">{l.qty}</span>
                        <button className="p-2" aria-label={c.plus} onClick={() => setQty(l.key, l.qty + 1)}><Plus size={12} /></button>
                      </div>
                      <span className="text-sm tabular-nums">{fmtPrice(l.price * l.qty)}</span>
                    </div>
                    <button onClick={() => remove(l.key)} className="self-start text-[11px] text-stone underline underline-offset-4 mt-3">{c.remove}</button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-8 py-7 space-y-5">
              <div className="flex justify-between items-baseline">
                <span className="eyebrow text-ink">{c.total}</span>
                <span className="display text-3xl tabular-nums">{fmtPrice(total)}</span>
              </div>
              <p className="text-xs text-stone">{c.shippingNote}</p>
              <button className="btn btn-ink w-full">{c.checkout}</button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
