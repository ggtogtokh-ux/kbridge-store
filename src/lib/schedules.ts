'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, useAuth } from '@/lib/auth';
import { letterAvatar } from '@/lib/liveSessions';
import { enablePush, getPushState } from '@/lib/push';

export type Schedule = {
  id: string; store_id: string; title: string; starts_at: string;
  storeName: string; storeImg: string; waiting: number;
};

/** Upcoming announced lives (from 2h ago so a slightly late live still shows), soonest first. */
export async function fetchUpcoming(storeId?: string, limit = 20): Promise<Schedule[]> {
  if (!supabase) return [];
  let q = supabase.from('live_schedules').select('*')
    .gte('starts_at', new Date(Date.now() - 2 * 3600e3).toISOString())
    .order('starts_at', { ascending: true }).limit(limit);
  if (storeId) q = q.eq('store_id', storeId);
  const { data, error } = await q;
  if (error || !data?.length) return [];
  const storeIds = [...new Set(data.map((r) => r.store_id))];
  const [{ data: stores }, { data: counts }] = await Promise.all([
    supabase.from('stores').select('*').in('id', storeIds),
    supabase.rpc('reminder_counts', { ids: data.map((r) => r.id) }),
  ]);
  return data
    .map((r) => {
      const st = (stores ?? []).find((s) => s.id === r.store_id) as Record<string, string | boolean | null> | undefined;
      if (st && st.is_active === false) return null;
      const name = (st?.name as string) ?? 'KBridge';
      return {
        id: r.id, store_id: r.store_id, title: r.title, starts_at: r.starts_at,
        storeName: name,
        storeImg: (st?.logo_url as string) || (st?.avatar_url as string) || letterAvatar(name),
        waiting: Number(((counts ?? []) as { schedule_id: string; n: number }[]).find((c) => c.schedule_id === r.id)?.n ?? 0),
      };
    })
    .filter(Boolean) as Schedule[];
}

/** Which schedules the signed-in user asked to be reminded about, with a toggle. */
export function useReminders() {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!user || !supabase) return;
    supabase.from('live_reminders').select('schedule_id').eq('user_id', user.id)
      .then(({ data }) => setIds(new Set((data ?? []).map((r) => r.schedule_id))));
  }, [user]);

  /** Returns 'login' when signed out so the caller can redirect. */
  const toggle = useCallback(async (scheduleId: string): Promise<'login' | 'on' | 'off' | 'error'> => {
    if (!user || !supabase) return 'login';
    const on = ids.has(scheduleId);
    const next = new Set(ids);
    if (on) next.delete(scheduleId); else next.add(scheduleId);
    setIds(next);
    const { error } = on
      ? await supabase.from('live_reminders').delete().eq('schedule_id', scheduleId).eq('user_id', user.id)
      : await supabase.from('live_reminders').insert({ schedule_id: scheduleId, user_id: user.id });
    if (error) { setIds(ids); console.error('[reminder]', error.message); return 'error'; }
    // a reminder is only useful with notifications: ask right away (we're inside the tap)
    if (!on && (await getPushState()) === 'default') await enablePush().catch(() => null);
    return on ? 'off' : 'on';
  }, [ids, user]);

  return { ids, toggle };
}

export async function createSchedule(storeId: string, title: string, startsAt: Date) {
  if (!supabase) return 'no db';
  const { error } = await supabase.from('live_schedules').insert({ store_id: storeId, title: title.trim(), starts_at: startsAt.toISOString() });
  return error?.message ?? null;
}

export async function deleteSchedule(id: string) {
  if (!supabase) return;
  await supabase.from('live_schedules').delete().eq('id', id);
}

/** "Өнөөдөр 20:00" / "12/24 (Пү) 19:30" style label. */
export function whenLabel(iso: string, lang: string, words: { today: string; tomorrow: string; startsSoon: string }) {
  const d = new Date(iso);
  const now = new Date();
  if (d.getTime() - now.getTime() < 10 * 60e3) return words.startsSoon;
  const locale = lang === 'ko' ? 'ko-KR' : lang === 'en' ? 'en-US' : 'mn-MN';
  const time = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false });
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayD = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((dayD - day0) / 86400e3);
  if (diff === 0) return `${words.today} ${time}`;
  if (diff === 1) return `${words.tomorrow} ${time}`;
  return `${d.toLocaleDateString(locale, { month: 'numeric', day: 'numeric', weekday: 'short' })} ${time}`;
}
