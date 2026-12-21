import * as webpush from 'web-push';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ADMIN_EMAIL } from '@/lib/email';

export type PushPayload = { title: string; body?: string; url?: string; icon?: string; image?: string; tag?: string };

let configured: boolean | null = null;
function configure() {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  configured = !!(pub && priv);
  if (configured) webpush.setVapidDetails(process.env.VAPID_SUBJECT || `mailto:${ADMIN_EMAIL}`, pub!, priv!);
  return configured;
}

/** Send a push to every device of the given users. Dead subscriptions are removed. Never throws. */
export async function pushToUsers(db: SupabaseClient, userIds: (string | null | undefined)[], payload: PushPayload): Promise<number> {
  const ids = [...new Set(userIds.filter(Boolean) as string[])];
  if (!ids.length || !configure()) return 0;
  const { data: subs, error } = await db.from('push_subscriptions').select('endpoint, p256dh, auth').in('user_id', ids);
  if (error || !subs?.length) return 0;
  const body = JSON.stringify(payload);
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 60 * 60 * 6, urgency: 'high' });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
      else console.error('[push]', code, (e as Error).message);
    }
  }));
  return sent;
}

export async function adminIds(db: SupabaseClient): Promise<string[]> {
  const { data } = await db.from('profiles').select('id').eq('role', 'admin');
  return (data ?? []).map((r: { id: string }) => r.id);
}

export const won = (n: number) => `${Math.round(Number(n) || 0).toLocaleString('en-US')}₮`;
