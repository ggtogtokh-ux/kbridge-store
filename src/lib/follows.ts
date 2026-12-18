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
    }
    setBusy(false);
  }, [storeId, user, following, busy, router]);

  return { following, count, toggle, canFollow: !!storeId };
}
