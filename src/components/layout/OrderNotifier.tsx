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
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nRef = useRef(N);
  useEffect(() => { nRef.current = N; aRef.current = tx.apply; });
  const isSeller = user?.role === 'seller' || user?.role === 'admin';

  useEffect(() => {
    if (!supabase || !user || !isSeller) return;
    const sb = supabase;
    const ch = sb
      .channel(`orders-notify-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, ({ new: o }) => {
        const order = o as { id: string; product_name?: string | null; total?: number; unit_price?: number; customer_name?: string | null; quantity?: number };
        const t = nRef.current;
        const title = t.newOrder;
        const body = t.body(
          `${order.product_name ?? ''}${order.quantity && order.quantity > 1 ? ` ×${order.quantity}` : ''}`,
          fmtPrice(order.total ?? order.unit_price ?? 0),
          order.customer_name ?? t.customer,
        );
        setToasts((a) => [...a.slice(-2), { id: order.id, title, body }]);
        setTimeout(() => setToasts((a) => a.filter((x) => x.id !== order.id)), 9000);
        beep();
        window.dispatchEvent(new CustomEvent('kb-new-order', { detail: order }));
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

/** Button that asks the browser for notification permission (shown on the dashboard). */
export function EnableOrderAlerts() {
  const N = useT().notify;
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>('default');
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPerm('Notification' in window ? Notification.permission : 'unsupported');
  }, []);
  if (perm === 'unsupported' || perm === 'granted') return null;
  if (perm === 'denied') return <p className="text-[12px] text-stone">{N.blocked}</p>;
  return (
    <button
      onClick={async () => { const p = await Notification.requestPermission(); setPerm(p); if (p === 'granted') beep(); }}
      className="w-full sm:w-auto flex items-center gap-3 rounded-xl bg-gold/15 border border-gold/40 px-4 py-3 text-left"
    >
      <span className="text-xl">🔔</span>
      <span>
        <span className="block text-[14px] font-semibold">{N.enable}</span>
        <span className="block text-[12px] text-stone">{N.enableSub}</span>
      </span>
    </button>
  );
}
