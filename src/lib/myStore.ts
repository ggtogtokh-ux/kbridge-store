'use client';

import { useEffect, useState } from 'react';
import { supabase, useAuth } from '@/lib/auth';

const cache = new Map<string, string | null>();

/** The signed-in seller's store id (null if none). Cached per session. */
export function useMyStoreId(): string | null {
  const { user } = useAuth();
  const [id, setId] = useState<string | null>(user ? cache.get(user.id) ?? null : null);
  useEffect(() => {
    if (!user || !supabase || user.role === 'buyer') { setId(null); return; } // eslint-disable-line react-hooks/set-state-in-effect
    if (cache.has(user.id)) { setId(cache.get(user.id) ?? null); return; }
    supabase.from('stores').select('id').eq('owner_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle()
      .then(({ data }) => { cache.set(user.id, data?.id ?? null); setId(data?.id ?? null); });
  }, [user]);
  return id;
}
