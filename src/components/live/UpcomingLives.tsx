'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, BellRing, CalendarClock } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import { followedFirst, useFollowedIds } from '@/lib/follows';
import { fetchUpcoming, useReminders, whenLabel, type Schedule } from '@/lib/schedules';

/** Horizontal list of announced lives with a "Remind me" bell. Renders nothing when there are none. */
export default function UpcomingLives({ dark = false, storeId, className = '' }: { dark?: boolean; storeId?: string; className?: string }) {
  const S = useT().sched;
  const { lang } = useI18n();
  const router = useRouter();
  const [items, setItems] = useState<Schedule[]>([]);
  const { ids, toggle } = useReminders();
  const followed = useFollowedIds();

  useEffect(() => {
    let alive = true;
    fetchUpcoming(storeId).then((r) => { if (alive) setItems(r); });
    return () => { alive = false; };
  }, [storeId]);

  if (!items.length) return null;

  const tap = async (s: Schedule) => {
    const r = await toggle(s.id);
    if (r === 'login') return router.push(`/login?from=${encodeURIComponent(window.location.pathname)}`);
    if (r === 'on' || r === 'off') setItems((list) => list.map((i) => (i.id === s.id ? { ...i, waiting: Math.max(0, i.waiting + (r === 'on' ? 1 : -1)) } : i)));
  };

  const card = dark ? 'bg-white/[0.07]' : 'bg-paper border border-line';
  const sub = dark ? 'text-ivory/55' : 'text-stone';

  return (
    <section className={className}>
      <h2 className="text-[15px] font-bold mb-2.5 flex items-center gap-1.5"><CalendarClock size={16} /> {S.upcoming}</h2>
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
        {followedFirst(items, followed, (s) => s.store_id).map((s) => {
          const on = ids.has(s.id);
          return (
            <div key={s.id} className={`shrink-0 w-[250px] rounded-2xl p-3 ${card}`}>
              <Link href={`/stores/${s.store_id}`} className="flex items-center gap-2 min-w-0">
                <img src={s.storeImg} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
                <span className="text-[12.5px] font-semibold truncate">{s.storeName}</span>
              </Link>
              <p className="text-[14px] font-semibold leading-snug line-clamp-2 mt-2 min-h-[2.5em]">{s.title}</p>
              <div className="flex items-center justify-between gap-2 mt-2.5">
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-bold text-live">{whenLabel(s.starts_at, lang, S)}</span>
                  {s.waiting > 0 && <span className={`block text-[11px] ${sub}`}>{S.waiting(s.waiting)}</span>}
                </span>
                <button
                  onClick={() => tap(s)}
                  className={`h-8 px-3 rounded-full text-[12px] font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                    on ? (dark ? 'bg-ivory/15 text-ivory' : 'bg-sand text-ink') : 'bg-live text-ivory'
                  }`}
                >
                  {on ? <BellRing size={13} /> : <Bell size={13} />} {on ? S.reminded : S.remind}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
