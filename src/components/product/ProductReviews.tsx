'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import { avgRating, deleteReview, fetchReviews, type Review } from '@/lib/reviews';
import Stars from './Stars';

/** Reviews block for the product page: average, distribution and the list. */
export default function ProductReviews({ productId }: { productId: string }) {
  const R = useT().rev;
  const { lang } = useI18n();
  const { user } = useAuth();
  const [list, setList] = useState<Review[] | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);

  useEffect(() => { fetchReviews(productId).then(setList); }, [productId]);
  if (list === null) return null;

  const avg = avgRating(list);
  const locale = lang === 'ko' ? 'ko-KR' : lang === 'en' ? 'en-US' : 'mn-MN';

  return (
    <section id="reviews" className="container-lux mt-20 scroll-mt-24">
      <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
        <h2 className="text-[20px] font-bold">{R.title} <span className="text-stone font-normal text-[15px]">{list.length}</span></h2>
        {list.length > 0 && (
          <span className="flex items-center gap-2">
            <Stars value={avg} size={16} />
            <span className="text-[18px] font-bold tabular-nums">{avg.toFixed(1)}</span>
          </span>
        )}
      </div>

      {list.length === 0 ? (
        <p className="text-sm text-stone py-10 text-center">{R.none}</p>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((r) => (
            <li key={r.id} className="py-5 flex gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Stars value={r.rating} size={13} />
                  <span className="text-[12.5px] font-semibold">{r.user_name ?? '***'}</span>
                  {r.order_id && <span className="text-[11px] text-emerald-700 flex items-center gap-0.5"><BadgeCheck size={12} /> {R.verified}</span>}
                  <span className="text-[11.5px] text-mute">{new Date(r.created_at).toLocaleDateString(locale)}</span>
                  {(user?.id === r.user_id || user?.role === 'admin') && (
                    <button onClick={async () => { await deleteReview(r.id); setList((l) => (l ?? []).filter((x) => x.id !== r.id)); }}
                      aria-label={R.del} className="text-mute hover:text-red-600 ml-auto"><Trash2 size={13} /></button>
                  )}
                </div>
                {r.body && <p className="text-[14px] leading-relaxed mt-2 whitespace-pre-line">{r.body}</p>}
              </div>
              {r.photo_url && (
                <button onClick={() => setZoom(r.photo_url)} className="w-20 h-20 shrink-0 rounded-lg overflow-hidden bg-sand">
                  <img src={r.photo_url} alt="" className="w-full h-full object-cover" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {zoom && (
        <button onClick={() => setZoom(null)} className="fixed inset-0 z-[120] bg-ink/85 flex items-center justify-center p-4">
          <img src={zoom} alt="" className="max-w-full max-h-full object-contain" />
        </button>
      )}
    </section>
  );
}
