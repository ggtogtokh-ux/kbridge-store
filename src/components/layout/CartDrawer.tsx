'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/tx';
import Link from 'next/link';
import { X, Minus, Plus, Check, ChevronLeft, Heart, ShoppingCart } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { useBackClose } from '@/lib/useBackClose';
import { thumbOf } from '@/lib/img';
import { fmtPrice } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { optionText, placeOrder, useQuote } from '@/lib/order';
import { useCoupons } from '@/lib/coupons';
import CouponPicker from '@/components/ui/CouponPicker';
import QPayPay from '@/components/ui/QPayPay';
import { useMyProfile, rememberCheckout } from '@/lib/profile';
import { isWishlisted, toggleWishlist, useWishlist } from '@/lib/wishlist';
import SavedRows from '@/components/product/SavedRows';

export default function CartDrawer() {
  const { open, setOpen, tab, setTab, lines, count, total, setQty, remove, clear } = useCart();
  const saved = useWishlist()?.length ?? 0;
  const { d } = useI18n();
  const { user } = useAuth();
  const c = d.cart;
  const dismiss = useBackClose(open, () => setOpen(false));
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
  const items = lines.map((l) => ({ productId: l.productId, qty: l.qty, size: l.size, color: l.color, liveId: l.liveId }));
  const { quote, loading: quoting, failed, reload: requote } = useQuote(items, step === 'form' ? couponId : null, open && (step === 'cart' || step === 'form'));
  const problems = quote?.lines.filter((l) => l.error) ?? [];
  const priceOf = (i: number) => quote?.lines[i]?.price ?? lines[i].price;
  const goods = quote?.goods ?? total;
  const [orderIds, setOrderIds] = useState<string[]>([]);
  const [paidLater, setPaidLater] = useState(false);

  useEffect(() => {
    if (!open) { setStep('cart'); setErr(''); setOrderIds([]); setPaidLater(false); } // eslint-disable-line react-hooks/set-state-in-effect
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dismiss();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, dismiss]);

  // came back from signing in to finish an order → continue where they left off
  useEffect(() => {
    if (!user || !lines.length) return;
    try {
      const at = Number(localStorage.getItem('kb-checkout') ?? 0);
      if (!at) return;
      localStorage.removeItem('kb-checkout');
      if (Date.now() - at < 30 * 60e3) setOpen(true);
    } catch { /* ignore */ }
  }, [user, lines.length, setOpen]);

  async function handleOrder() {
    if (!form.name || !form.address.trim()) return;
    if (form.phone.replace(/\D/g, '').length < 8) { setErr(x.ease.phoneBad); return; }
    if (!user) { setErr(x.pay.login); return; } // QPay invoices are tied to the buyer's account
    if (!quote || problems.length) return;
    setSubmitting(true); setErr('');
    const r = await placeOrder(items, form, quote.discount > 0 ? couponId : null, quote.total);
    if (r.error) {
      const { code, name } = r.error;
      setErr(`${name && code !== 'PRICE' ? `${name}: ` : ''}${(x.order.err as Record<string, string>)[code] ?? c.orderError}`);
      setSubmitting(false);
      requote(); // show the new price / stock
      return;
    }
    if (couponId) { setCouponId(null); reloadCoupons(); }

    // Pay with QPay — the invoice amount is computed on the server from these orders
    if (remember && user) rememberCheckout(user.id, profile, form);
    setOrderIds(r.ids);
    setSubmitting(false);
    setStep('qpay');
    clear(); // the orders exist now; closing the QR must not leave the same goods in the cart
  }

  if (!open) return null;

  const inputCls = 'w-full border border-line focus:border-ink outline-none px-3 h-10 text-sm bg-transparent transition-colors';

  return (
    <div className="fixed inset-0 z-[95]" role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="absolute inset-0 bg-ink/30 fade-up" onClick={dismiss} />
      <aside className="slide-in absolute right-0 top-0 h-full w-full max-w-[440px] bg-paper flex flex-col">
        <div className="flex items-center justify-between px-5 sm:px-8 h-[var(--nav-h)] border-b border-line">
          <div className="flex items-center gap-3">
            {step === 'form' && (
              <button onClick={() => setStep('cart')} className="text-stone hover:text-ink">
                <ChevronLeft size={18} />
              </button>
            )}
            <span className="eyebrow text-ink">
              {step === 'done' ? c.orderConfirmed : step === 'form' ? c.formTitle : step === 'qpay' ? x.pay.title : c.title}
            </span>
          </div>
          <button onClick={dismiss} aria-label={c.close} className="p-2 -mr-2">
            <X size={18} strokeWidth={1.25} />
          </button>
        </div>

        {/* in the cart | saved */}
        {step === 'cart' && (
          <div role="tablist" className="flex border-b border-line shrink-0">
            {([['cart', x.wish.tabCart, count, ShoppingCart], ['saved', x.wish.tabSaved, saved, Heart]] as const).map(([k, label, n, Icon]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`flex-1 h-12 flex items-center justify-center gap-1.5 text-[14px] border-b-2 -mb-px transition-colors ${tab === k ? 'border-ink font-semibold' : 'border-transparent text-stone'}`}>
                <Icon size={16} className={k === 'saved' && n > 0 ? 'fill-live text-live' : ''} /> {label} {n > 0 && <span className="text-[12.5px] font-normal tabular-nums">{n}</span>}
              </button>
            ))}
          </div>
        )}
        {step === 'cart' && tab === 'saved' && <SavedRows onLeave={() => setOpen(false)} />}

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
              onPaid={() => { setTimeout(() => setStep('done'), 1200); }}
              onLater={() => { setPaidLater(true); setStep('done'); }}
            />
          </div>
        )}

        {/* ORDER FORM */}
        {step === 'form' && (
          <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-5 space-y-4">
            <div className="border border-line divide-y divide-line mb-2">
              {lines.map((l, i) => (
                <div key={l.key} className="flex items-center gap-3 p-3">
                  <img src={thumbOf(l.img)} alt="" className="w-10 h-14 object-cover bg-sand shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs truncate">{l.name}</p>
                    <p className="text-xs text-stone">{[optionText(l), x.common.pcs(l.qty)].filter(Boolean).join(' · ')}</p>
                  </div>
                  <p className="text-sm tabular-nums shrink-0">{fmtPrice(priceOf(i) * l.qty)}</p>
                </div>
              ))}
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] tracking-[0.2em] uppercase block mb-1.5">{c.formName} *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoComplete="name" placeholder={c.namePlaceholder} className={inputCls} />
              </div>
              <div>
                <label className="text-[10px] tracking-[0.2em] uppercase block mb-1.5">{c.formPhone} *</label>
                <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} type="tel" inputMode="tel" autoComplete="tel" placeholder={c.phonePlaceholder} className={inputCls} />
              </div>
              <div>
                <label className="text-[10px] tracking-[0.2em] uppercase block mb-1.5">{c.formAddress} *</label>
                <textarea rows={2} autoComplete="street-address" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder={x.me.addressPh} className={`${inputCls} h-auto! py-2.5 resize-none`} />
              </div>
              <label className="flex items-center gap-2 text-[12.5px] text-stone cursor-pointer">
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="w-4 h-4" />
                {x.me.remember}
              </label>
            </div>
            <CouponPicker coupons={coupons} total={goods} value={couponId} onChange={setCouponId} />
          </div>
        )}

        {/* CART */}
        {step === 'cart' && tab === 'cart' && (
          lines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-10">
              <p className="display text-3xl mb-3">{c.empty}</p>
              <p className="text-sm text-stone mb-8">{c.emptySub}</p>
              <Link href="/live" onClick={() => setOpen(false)} className="btn btn-ink">{c.watchLive}</Link>
              {saved > 0 && <button type="button" onClick={() => setTab('saved')} className="mt-5 text-[14px] underline underline-offset-4">{x.wish.seeSaved(saved)}</button>}
            </div>
          ) : (
            <ul className="flex-1 overflow-y-auto px-5 sm:px-8 divide-y divide-line">
              {lines.map((l, i) => (
                <li key={l.key} className="py-6 flex gap-5">
                  <div className="w-24 aspect-[3/4] bg-sand shrink-0 overflow-hidden">
                    <img src={thumbOf(l.img)} alt={l.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 flex flex-col">
                    <span className="eyebrow">{l.brand}</span>
                    <span className="text-[14px] mt-1">{l.name}</span>
                    {optionText(l) && <span className="text-xs text-stone mt-1">{optionText(l)}</span>}
                    {quote?.lines[i]?.error && (
                      <span className="text-[12px] text-live mt-1">{x.order.err[quote.lines[i].error!]}{quote.lines[i].error === 'STOCK' ? ` (${quote.lines[i].stock})` : ''}</span>
                    )}
                    {l.liveId && <span className="text-[10px] tracking-[0.15em] uppercase text-live mt-1">{c.livePrice}</span>}
                    <div className="mt-auto flex items-center justify-between">
                      <div className="flex items-center border border-line">
                        <button className="w-10 h-10 flex items-center justify-center" aria-label={c.minus} onClick={() => setQty(l.key, l.qty - 1)}><Minus size={12} /></button>
                        <span className="w-8 text-center text-sm tabular-nums">{l.qty}</span>
                        <button className="w-10 h-10 flex items-center justify-center" aria-label={c.plus} onClick={() => setQty(l.key, l.qty + 1)}><Plus size={12} /></button>
                      </div>
                      <span className="text-sm tabular-nums">{fmtPrice(priceOf(i) * l.qty)}</span>
                    </div>
                    <div className="flex gap-5 mt-1.5 text-[12px] text-stone">
                      <button type="button" onClick={() => { if (!isWishlisted(l.productId)) toggleWishlist(l.productId); remove(l.key); }} className="py-1.5 underline underline-offset-4">{x.wish.later}</button>
                      <button type="button" onClick={() => remove(l.key)} className="py-1.5 underline underline-offset-4">{c.remove}</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}

        {/* FOOTER */}
        {step !== 'done' && step !== 'qpay' && lines.length > 0 && (step === 'form' || tab === 'cart') && (
          <div className="border-t border-line px-5 sm:px-8 pt-5 pb-[calc(20px+env(safe-area-inset-bottom))] space-y-4">
            <div className="flex justify-between items-baseline">
              <span className="eyebrow text-ink">{c.total}</span>
              <span className={`display text-3xl tabular-nums ${quoting ? 'opacity-40' : ''}`}>{fmtPrice(quote?.total ?? total)}</span>
            </div>
            {quote && (
              <div className="space-y-1 text-[13px] text-stone -mt-1">
                <Row l={x.order.goods} v={fmtPrice(quote.goods)} />
                {quote.discount > 0 && <Row l={x.coupon.discount} v={`−${fmtPrice(quote.discount)}`} red />}
                <Row l={x.order.shipping} v={quote.shipping > 0 ? fmtPrice(quote.shipping) : x.order.free} />
              </div>
            )}
            {failed && <button onClick={requote} className="text-[12.5px] text-live underline underline-offset-4">{x.order.quoteFail}</button>}
            {step === 'cart' && problems.length > 0 && <p className="text-[12.5px] text-live">{x.order.fixFirst}</p>}
            {step === 'cart' && (user ? (
              <button onClick={() => setStep('form')} disabled={problems.length > 0} className="btn btn-ink w-full disabled:opacity-40">{c.checkout}</button>
            ) : (
              <Link
                href={`/login?from=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname : '/')}`}
                onClick={() => { try { localStorage.setItem('kb-checkout', String(Date.now())); } catch { /* ignore */ } setOpen(false); }}
                className="btn btn-ink w-full"
              >
                {x.pay.login}
              </Link>
            ))}
            {step === 'form' && err && <p role="alert" className="text-[13px] text-live">{err}</p>}
            {step === 'form' && (
              <button
                onClick={handleOrder}
                disabled={submitting || !quote || problems.length > 0 || !form.name || !form.phone || !form.address.trim()}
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

function Row({ l, v, red }: { l: string; v: string; red?: boolean }) {
  return <p className={`flex justify-between ${red ? 'text-live' : ''}`}><span>{l}</span><span className="tabular-nums">{v}</span></p>;
}
