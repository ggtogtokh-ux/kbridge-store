'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/tx';
import Link from 'next/link';
import { X, Minus, Plus, Check, ChevronLeft } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { fmtPrice } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { createOrder } from '@/lib/db';
import { useCoupons, redeemCoupon } from '@/lib/coupons';
import CouponPicker from '@/components/ui/CouponPicker';
import QPayPay from '@/components/ui/QPayPay';
import { useMyProfile, rememberCheckout } from '@/lib/profile';

export default function CartDrawer() {
  const { open, setOpen, lines, total, setQty, remove, clear } = useCart();
  const { d } = useI18n();
  const { user } = useAuth();
  const c = d.cart;
  const x = useT();

  const [step, setStep] = useState<'cart' | 'form' | 'qpay' | 'done'>('cart');
  const [form, setForm] = useState({ name: user?.name ?? '', phone: '', address: '' });
  const { profile } = useMyProfile();
  const [remember, setRemember] = useState(true);
  // prefill from the saved profile (never overwrite what the buyer already typed)
  useEffect(() => {
    if (!profile) return;
    setForm((f) => ({ name: f.name || profile.name, phone: f.phone || profile.phone, address: f.address || profile.address })); // eslint-disable-line react-hooks/set-state-in-effect
  }, [profile]);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');
  const { coupons, reload: reloadCoupons } = useCoupons();
  const [couponId, setCouponId] = useState<string | null>(null);
  const coupon = coupons.find((cp) => cp.id === couponId) ?? null;
  const discount = coupon ? Math.min(coupon.amount, total) : 0;
  const payTotal = Math.max(0, total - discount);
  const [orderIds, setOrderIds] = useState<string[]>([]);
  const [paidLater, setPaidLater] = useState(false);

  useEffect(() => {
    if (!open) { setStep('cart'); setErr(''); setOrderIds([]); setPaidLater(false); } // eslint-disable-line react-hooks/set-state-in-effect
  }, [open]);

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

  async function handleOrder() {
    if (!form.name || !form.phone) return;
    if (!user) { setErr(x.pay.login); return; } // QPay invoices are tied to the buyer's account
    setSubmitting(true); setErr('');
    const isUuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);
    let couponLeft = discount;
    const createdIds: string[] = [];

    for (const line of lines) {
      const lineTotal = line.price * line.qty;
      const lineDiscount = Math.min(couponLeft, lineTotal);
      couponLeft -= lineDiscount;
      const result = await createOrder({
        buyer_id: user?.id ?? null,
        buyer_email: user?.email ?? null,
        product_id: isUuid(line.productId) ? line.productId : null,
        product_name: line.name,
        store_id: null,
        live_id: line.liveId ?? null,
        quantity: line.qty,
        unit_price: line.price,
        total: lineTotal - lineDiscount,
        ...(lineDiscount > 0 ? { discount: lineDiscount } : {}),
        status: 'pending',
        customer_name: form.name || null,
        phone: form.phone || null,
        address: form.address || null,
      });
      if (!result) { setErr(c.orderError); setSubmitting(false); return; }
      createdIds.push(result.id);
      if (lineDiscount > 0 && coupon) await redeemCoupon(coupon.id, result.id);
    }
    if (coupon) { setCouponId(null); reloadCoupons(); }

    // Pay with QPay — the invoice amount is computed on the server from these orders
    if (remember && user) rememberCheckout(user.id, profile, form);
    setOrderIds(createdIds);
    setSubmitting(false);
    setStep('qpay');
  }

  if (!open) return null;

  const inputCls = 'w-full border border-line focus:border-ink outline-none px-3 h-10 text-sm bg-transparent transition-colors';

  return (
    <div className="fixed inset-0 z-[95]" role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="absolute inset-0 bg-ink/30 fade-up" onClick={() => setOpen(false)} />
      <aside className="slide-in absolute right-0 top-0 h-full w-full max-w-[440px] bg-paper flex flex-col">
        <div className="flex items-center justify-between px-8 h-[var(--nav-h)] border-b border-line">
          <div className="flex items-center gap-3">
            {(step === 'form' || step === 'qpay') && (
              <button onClick={() => setStep('cart')} className="text-stone hover:text-ink">
                <ChevronLeft size={18} />
              </button>
            )}
            <span className="eyebrow text-ink">
              {step === 'done' ? c.orderConfirmed : step === 'form' ? c.formTitle : step === 'qpay' ? x.pay.title : c.title}
            </span>
          </div>
          <button onClick={() => setOpen(false)} aria-label={c.close} className="p-2 -mr-2">
            <X size={18} strokeWidth={1.25} />
          </button>
        </div>

        {/* DONE */}
        {step === 'done' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-10 gap-4">
            <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center">
              <Check size={32} className="text-emerald-500" />
            </div>
            <p className="display text-2xl">{c.orderSent}</p>
            <p className="text-sm text-stone">{paidLater ? x.pay.laterSub : c.orderSentSub}</p>
            <button onClick={() => setOpen(false)} className="btn btn-ink mt-4 px-8">{c.close}</button>
          </div>
        )}

        {/* QPAY */}
        {step === 'qpay' && orderIds.length > 0 && (
          <div className="flex-1 overflow-y-auto px-6 py-6">
            <QPayPay
              orderIds={orderIds}
              onPaid={() => { clear?.(); setTimeout(() => setStep('done'), 1200); }}
              onLater={() => { clear?.(); setPaidLater(true); setStep('done'); }}
            />
          </div>
        )}

        {/* ORDER FORM */}
        {step === 'form' && (
          <div className="flex-1 overflow-y-auto px-8 py-6 space-y-4">
            <div className="border border-line divide-y divide-line mb-2">
              {lines.map(l => (
                <div key={l.key} className="flex items-center gap-3 py-3">
                  <img src={l.img} alt="" className="w-10 h-14 object-cover bg-sand shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs truncate">{l.name}</p>
                    <p className="text-xs text-stone">{x.common.pcs(l.qty)}</p>
                  </div>
                  <p className="text-sm tabular-nums shrink-0">{fmtPrice(l.price * l.qty)}</p>
                </div>
              ))}
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] tracking-[0.2em] uppercase block mb-1.5">{c.formName} *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder={c.namePlaceholder} className={inputCls} />
              </div>
              <div>
                <label className="text-[10px] tracking-[0.2em] uppercase block mb-1.5">{c.formPhone} *</label>
                <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder={c.phonePlaceholder} className={inputCls} />
              </div>
              <div>
                <label className="text-[10px] tracking-[0.2em] uppercase block mb-1.5">{c.formAddress}</label>
                <input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder={c.addressPlaceholder} className={inputCls} />
              </div>
              <label className="flex items-center gap-2 text-[12.5px] text-stone cursor-pointer">
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="w-4 h-4" />
                {x.me.remember}
              </label>
            </div>
            <CouponPicker coupons={coupons} total={total} value={couponId} onChange={setCouponId} />
            {err && <p className="text-xs text-live">{err}</p>}
          </div>
        )}

        {/* CART */}
        {step === 'cart' && (
          lines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-10">
              <p className="display text-3xl mb-3">{c.empty}</p>
              <p className="text-sm text-stone mb-8">{c.emptySub}</p>
              <Link href="/live" onClick={() => setOpen(false)} className="btn btn-ink">{c.watchLive}</Link>
            </div>
          ) : (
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
          )
        )}

        {/* FOOTER */}
        {step !== 'done' && step !== 'qpay' && lines.length > 0 && (
          <div className="border-t border-line px-8 py-7 space-y-4">
            <div className="flex justify-between items-baseline">
              <span className="eyebrow text-ink">{c.total}</span>
              <span className="display text-3xl tabular-nums">{fmtPrice(step === 'form' ? payTotal : total)}</span>
            </div>
            {step === 'form' && discount > 0 && (
              <div className="flex justify-between text-[13px] text-live -mt-2">
                <span>{x.coupon.discount}</span>
                <span className="tabular-nums">−{fmtPrice(discount)} <span className="text-mute line-through ml-1">{fmtPrice(total)}</span></span>
              </div>
            )}
            <p className="text-xs text-stone">{c.shippingNote}</p>
            {step === 'cart' && (user ? (
              <button onClick={() => setStep('form')} className="btn btn-ink w-full">{c.checkout}</button>
            ) : (
              <Link
                href={`/login?from=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname : '/')}`}
                onClick={() => setOpen(false)}
                className="btn btn-ink w-full"
              >
                {x.pay.login}
              </Link>
            ))}
            {step === 'form' && (
              <button
                onClick={handleOrder}
                disabled={submitting || !form.name || !form.phone}
                className="btn btn-ink w-full flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting
                  ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" />
                  : c.confirmOrder
                }
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
