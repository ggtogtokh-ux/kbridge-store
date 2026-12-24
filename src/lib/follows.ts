'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, useAuth } from '@/lib/auth';

/** Follow / unfollow a store (live host). Needs the `store_follows` table (supabase_follows.sql). */
export function useFollow(storeId?: string | null) {
  const { user } = useAuth();
  const router = useRouter();
  const [following, setFollowing] = useState(false);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase || !storeId) return;
    let alive = true;
    supabase.from('store_follows').select('user_id', { count: 'exact', head: true }).eq('store_id', storeId)
      .then(({ count: c }) => { if (alive) setCount(c ?? 0); });
    if (user) {
      supabase.from('store_follows').select('store_id').eq('store_id', storeId).eq('user_id', user.id).maybeSingle()
        .then(({ data }) => { if (alive) setFollowing(!!data); });
    }
    return () => { alive = false; };
  }, [storeId, user]);

  const toggle = useCallback(async () => {
    if (!storeId || !supabase || busy) return;
    if (!user) {
      router.push(`/login?from=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setBusy(true);
    const next = !following;
    setFollowing(next);
    setCount((c) => Math.max(0, c + (next ? 1 : -1)));
    const { error } = next
      ? await supabase.from('store_follows').insert({ user_id: user.id, store_id: storeId })
      : await supabase.from('store_follows').delete().eq('user_id', user.id).eq('store_id', storeId);
    if (error) {
      console.error('[follow]', error.message);
      setFollowing(!next);
      setCount((c) => Math.max(0, c + (next ? -1 : 1)));
    } else {
      cache = null;
      window.dispatchEvent(new Event(FOLLOW_EVENT));
    }
    setBusy(false);
  }, [storeId, user, following, busy, router]);

  return { following, count, toggle, canFollow: !!storeId };
}

/* ── all stores the signed-in user follows ── */
const FOLLOW_EVENT = 'kb-follow-change';
const NONE: ReadonlySet<string> = new Set();
let cache: { userId: string; at: number; ids: Promise<ReadonlySet<string>> } | null = null;

/** Ids of followed stores (empty when signed out). Shared by every component for a minute. */
export async function loadFollowedIds(): Promise<ReadonlySet<string>> {
  if (!supabase) return NONE;
  const userId = (await supabase.auth.getSession()).data.session?.user.id;
  if (!userId) return NONE;
  if (!cache || cache.userId !== userId || Date.now() - cache.at > 60_000) {
    const db = supabase;
    cache = {
      userId, at: Date.now(),
      ids: (async () => {
        const { data, error } = await db.from('store_follows').select('store_id').eq('user_id', userId);
        if (error) { console.error('[followed]', error.message); return NONE; }
        return new Set((data ?? []).map((r) => r.store_id as string));
      })(),
    };
  }
  return cache.ids;
}

export function useFollowedIds(): ReadonlySet<string> {
  const { user } = useAuth();
  const [ids, setIds] = useState<ReadonlySet<string>>(NONE);
  const uid = user?.id;
  useEffect(() => {
    let alive = true;
    const load = () => loadFollowedIds().then((s) => { if (alive) setIds(uid ? s : NONE); });
    load();
    window.addEventListener(FOLLOW_EVENT, load);
    return () => { alive = false; window.removeEventListener(FOLLOW_EVENT, load); };
  }, [uid]);
  return ids;
}

/** Followed stores' entries first; the order inside each group is kept. */
export function followedFirst<T>(list: T[], ids: ReadonlySet<string>, storeId: (t: T) => string | null | undefined): T[] {
  if (!ids.size) return list;
  const mine = (t: T) => { const s = storeId(t); return !!s && ids.has(s); };
  return [...list.filter(mine), ...list.filter((t) => !mine(t))];
}
