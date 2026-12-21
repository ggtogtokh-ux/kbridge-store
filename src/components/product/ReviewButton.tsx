'use client';

import { useEffect, useState } from 'react';
import { Camera, Star, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/tx';
import { uploadImage } from '@/lib/upload';
import { fetchMyReviewedOrders, submitReview } from '@/lib/reviews';
import type { DbOrder } from '@/lib/db';

/** "Write a review" for one purchased order (buyer's profile). One review per order. */
export default function ReviewButton({ order, className = '' }: { order: DbOrder; className?: string }) {
  const R = useT().rev;
  const { user } = useAuth();
  const [done, setDone] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { fetchMyReviewedOrders([order.id]).then((s) => setDone(s.has(order.id))); }, [order.id]);

  if (!user || !order.product_id || done === null) return null;
  if (done) return <span className={`inline-block text-[11.5px] text-stone ${className}`}>★ {R.done}</span>;

  const send = async () => {
    if (!rating) return setErr(R.pick);
    setBusy(true); setErr('');
    const e = await submitReview({ productId: order.product_id!, orderId: order.id, userId: user.id, userName: user.name, rating, body, photoUrl: photo });
    setBusy(false);
    if (e) return setErr(R.err);
    setDone(true); setOpen(false);
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full border border-line text-[11.5px] font-medium ${className}`}>
        <Star size={12} /> {R.write}
      </button>
      {open && (
        <div className="fixed inset-0 z-[120] bg-ink/50 flex items-end sm:items-center justify-center" onClick={() => setOpen(false)}>
          <div className="bg-ivory w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 pb-[calc(20px+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[15px] font-bold truncate">{order.product_name ?? R.write}</p>
              <button onClick={() => setOpen(false)} aria-label="close"><X size={20} /></button>
            </div>
            <div className="flex justify-center gap-2 my-5">
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} onClick={() => setRating(i)} aria-label={`${i}`}>
                  <Star size={34} strokeWidth={1.3} className={i <= rating ? 'fill-amber-400 text-amber-400' : 'text-line'} />
                </button>
              ))}
            </div>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={4} placeholder={R.placeholder}
              className="w-full p-3 rounded-xl border border-line bg-paper text-[14px] outline-none focus:border-ink resize-none" />
            <div className="flex items-center gap-3 mt-3">
              {photo ? (
                <span className="relative w-16 h-16 rounded-lg overflow-hidden bg-sand">
                  <img src={photo} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => setPhoto(null)} className="absolute top-0.5 right-0.5 bg-ink/70 text-ivory rounded-full p-0.5" aria-label="remove"><X size={12} /></button>
                </span>
              ) : (
                <label className="h-10 px-3 rounded-full border border-line text-[13px] flex items-center gap-1.5 cursor-pointer">
                  <Camera size={15} /> {R.photo}
                  <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                    const f = e.target.files?.[0]; if (!f) return;
                    setBusy(true); setPhoto(await uploadImage(f, 'reviews')); setBusy(false);
                  }} />
                </label>
              )}
              <button onClick={send} disabled={busy} className="ml-auto h-10 px-6 rounded-full bg-ink text-ivory text-[13.5px] font-semibold disabled:opacity-50">
                {busy ? '…' : R.submit}
              </button>
            </div>
            {err && <p className="text-[12px] text-red-600 mt-2">{err}</p>}
          </div>
        </div>
      )}
    </>
  );
}
