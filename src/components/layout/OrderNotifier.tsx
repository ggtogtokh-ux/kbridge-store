'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { X, ShoppingBag } from 'lucide-react';
import { supabase, useAuth } from '@/lib/auth';
import { fmtPrice } from '@/lib/catalog';
import { beep } from '@/components/live/BrowserStreamer';
import { useT } from '@/lib/tx';

type Toast = { id: string; title: string; body: string; href?: string };

/**
 * Sellers/admins: realtime alert for every new order (toast + sound + vibration +
 * system notification when the tab is in the background). Needs `orders` in the
 * supabase_realtime publication (supabase_seller_notify.sql). RLS makes sure a seller
 * only receives their own store's orders.
 */
export default function OrderNotifier() {
  const { user } = useAuth();
  const tx = useT();
  const N = tx.notify;
  const aRef = useRef(tx.apply);
  const mRef = useRef(tx.more);
  const seen = useRef(new Set<string>());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nRef = useRef(N);
  useEffect(() => { nRef.current = N; aRef.current = tx.apply; mRef.current = tx.more; });
  const isSeller = user?.role === 'seller' || user?.role === 'admin';

  useEffect(() => {
    if (!supabase || !user || !isSeller) return;
    const sb = supabase;
    type Ev = { id: string; product_name?: string | null; total?: number; unit_price?: number; customer_name?: string | null; quantity?: number; payment_status?: string | null; paid_at?: string | null };
    /** Quiet note when an order is placed; sound + system alert once the money has arrived. */
    const onOrder = (order: Ev, paid: boolean) => {
        const t = nRef.current;
        const title = paid ? mRef.current.paid : mRef.current.waiting;
        const key = `${order.id}${paid ? ':paid' : ''}`;
        const body = t.body(
          `${order.product_name ?? ''}${order.quantity && order.quantity > 1 ? ` ×${order.quantity}` : ''}`,
          fmtPrice(order.total ?? order.unit_price ?? 0),
          order.customer_name ?? t.customer,
        );
        setToasts((a) => [...a.filter((x) => x.id !== order.id).slice(-2), { id: key, title, body }]);
        setTimeout(() => setToasts((a) => a.filter((x) => x.id !== key)), 9000);
        window.dispatchEvent(new CustomEvent('kb-new-order', { detail: order }));
        if (!paid) return;
        beep();
        try {
          if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
            const n = new Notification(title, { body, icon: '/icon.svg', tag: `order-${order.id}` });
            n.onclick = () => { window.focus(); window.location.href = '/dashboard?tab=orders'; };
          }
        } catch { /* ignore */ }
        // tab title badge
        if (document.visibilityState !== 'visible') {
          const base = document.title.replace(/^\(\d+\) /, '');
          const m = document.title.match(/^\((\d+)\) /);
          document.title = `(${(m ? Number(m[1]) : 0) + 1}) ${base}`;
        }
    };
    const ch = sb
      .channel(`orders-notify-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, ({ new: o }) => onOrder(o as Ev, false))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, ({ new: n }) => {
        const o = n as Ev;
        if (o.payment_status !== 'paid' || !o.paid_at || Date.now() - Date.parse(o.paid_at) > 3 * 60e3 || seen.current.has(o.id)) return;
        seen.current.add(o.id); // later edits (tracking number …) of the same order stay silent
        onOrder(o, true);
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'seller_applications' }, ({ new: a }) => {
        if (user.role !== 'admin') return;
        const app = a as { id: string; store_name?: string; phone?: string };
        const title = aRef.current.newApp;
        const body = `${app.store_name ?? ''} · ${app.phone ?? ''}`;
        setToasts((t) => [...t.slice(-2), { id: app.id, title, body, href: '/dashboard?tab=applications' }]);
        setTimeout(() => setToasts((t) => t.filter((v) => v.id !== app.id)), 9000);
        beep();
        window.dispatchEvent(new CustomEvent('kb-new-application'));
        try {
          if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
            const n = new Notification(title, { body, icon: '/icon.svg', tag: `app-${app.id}` });
            n.onclick = () => { window.focus(); window.location.href = '/dashboard?tab=applications'; };
          }
        } catch { /* ignore */ }
      })
      .subscribe();
    const clearBadge = () => { if (document.visibilityState === 'visible') document.title = document.title.replace(/^\(\d+\) /, ''); };
    document.addEventListener('visibilitychange', clearBadge);
    return () => { ch.unsubscribe(); document.removeEventListener('visibilitychange', clearBadge); };
  }, [user, isSeller]);

  if (!toasts.length) return null;
  return (
    <div className="fixed top-[max(env(safe-area-inset-top),12px)] inset-x-3 sm:inset-x-auto sm:right-4 sm:w-80 z-[120] space-y-2">
      {toasts.map((t) => (
        <div key={t.id} className="fade-up flex items-start gap-3 bg-ink text-ivory rounded-xl p-3.5 shadow-2xl ring-1 ring-gold/40">
          <span className="w-9 h-9 rounded-full bg-gold text-ink flex items-center justify-center shrink-0"><ShoppingBag size={17} /></span>
          <Link href={t.href ?? '/dashboard?tab=orders'} className="flex-1 min-w-0" onClick={() => setToasts((a) => a.filter((x) => x.id !== t.id))}>
            <p className="text-[14px] font-bold">{t.title}</p>
            <p className="text-[12.5px] text-ivory/75 leading-snug line-clamp-2">{t.body}</p>
          </Link>
          <button onClick={() => setToasts((a) => a.filter((x) => x.id !== t.id))} className="text-ivory/50" aria-label="close"><X size={16} /></button>
        </div>
      ))}
    </div>
  );
}
