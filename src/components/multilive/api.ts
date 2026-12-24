'use client';

import { supabase } from '@/lib/auth';

/** Signed-in call to our live API. Throws the server's message. */
export async function liveApi<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : '';
  const res = await fetch(`/api/live/${path}`, {
    method, cache: 'no-store', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error ?? `HTTP ${res.status}`);
  return j as T;
}
