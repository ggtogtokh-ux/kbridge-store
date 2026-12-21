'use client';

import { useEffect, useState } from 'react';
import { CalendarPlus, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import { createSchedule, deleteSchedule, fetchUpcoming, whenLabel, type Schedule } from '@/lib/schedules';

/** Seller: announce upcoming lives (followers + "remind me" people get a push when it starts). */
export default function ScheduleManager({ storeId }: { storeId: string }) {
  const S = useT().sched;
  const { lang } = useI18n();
  const [items, setItems] = useState<Schedule[]>([]);
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = () => fetchUpcoming(storeId, 30).then(setItems);
  useEffect(() => { load(); }, [storeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const d = new Date(when);
    if (!title.trim() || isNaN(d.getTime())) return;
    if (d.getTime() < Date.now()) return setErr(S.pastErr);
    setBusy(true);
    const e2 = await createSchedule(storeId, title, d);
    setBusy(false);
    if (e2) return setErr(e2);
    setTitle(''); setWhen('');
    load();
  };

  return (
    <div className="border border-line rounded-xl p-4 mb-8 bg-paper">
      <p className="text-[14px] font-semibold flex items-center gap-2"><CalendarPlus size={16} /> {S.announce}</p>
      <p className="text-[12px] text-stone mt-1">{S.hint}</p>
      <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-[1fr_200px_auto]">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required placeholder={S.titlePh}
          aria-label={S.titleLabel} className="h-10 px-3 border border-line bg-ivory text-[14px] outline-none focus:border-ink" />
        <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required aria-label={S.when}
          className="h-10 px-3 border border-line bg-ivory text-[14px] outline-none focus:border-ink" />
        <button disabled={busy} className="btn btn-ink h-10 px-5 text-xs disabled:opacity-50">{busy ? '…' : S.save}</button>
      </form>
      {err && <p className="text-[12px] text-red-600 mt-2">{err}</p>}
      {items.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {items.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2.5">
              <span className="text-[12.5px] font-bold text-live w-32 shrink-0">{whenLabel(s.starts_at, lang, S)}</span>
              <span className="flex-1 min-w-0 text-[13.5px] truncate">{s.title}</span>
              <span className="text-[11.5px] text-stone shrink-0">{S.waiting(s.waiting)}</span>
              <button onClick={async () => { await deleteSchedule(s.id); load(); }} aria-label={S.del} className="text-stone hover:text-red-600 shrink-0">
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
