import type { SupabaseClient } from '@supabase/supabase-js';
import { pushToUsers } from '@/lib/pushServer';

/** "Store X went live" → followers of the store + people who tapped "Remind me" on its upcoming lives. */
export async function notifyLiveStarted(db: SupabaseClient, storeId: string, sessionId: string, title: string) {
  const { data: store } = await db.from('stores').select('name, owner_id, logo_url, avatar_url').eq('id', storeId).maybeSingle();
  const since = new Date(Date.now() - 6 * 3600e3).toISOString();
  const until = new Date(Date.now() + 6 * 3600e3).toISOString();
  const [{ data: followers }, { data: scheds }] = await Promise.all([
    db.from('store_follows').select('user_id').eq('store_id', storeId),
    db.from('live_schedules').select('id').eq('store_id', storeId).gte('starts_at', since).lte('starts_at', until),
  ]);
  let reminded: { user_id: string }[] = [];
  if (scheds?.length) {
    const { data } = await db.from('live_reminders').select('user_id').in('schedule_id', scheds.map((s) => s.id));
    reminded = data ?? [];
  }
  const ids = [...(followers ?? []), ...reminded].map((r) => r.user_id).filter((u) => u !== store?.owner_id);
  return pushToUsers(db, ids, {
    title: `🔴 ${store?.name ?? 'KBridge'} лайв эхэллээ`,
    body: title,
    url: `/live/${sessionId}`,
    icon: store?.logo_url || store?.avatar_url || undefined,
    tag: `live-${storeId}`,
  });
}
