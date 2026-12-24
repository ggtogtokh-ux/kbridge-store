'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchProductsByIds } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';
import type { Product } from '@/lib/catalog';
import { useWishlist } from '@/lib/wishlist';

const GROUP = 80; // long URLs fail, so ask for the products in groups

/** The products marked with ♥, newest first, with today's price and stock. */
export function useSavedProducts() {
  const ids = useWishlist();
  const [found, setFound] = useState<Map<string, Product> | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const missing = ids?.filter((id) => !found?.has(id)).join(',') ?? '';

  useEffect(() => {
    if (!missing) return;
    const want = missing.split(',');
    let alive = true;
    Promise.all(Array.from({ length: Math.ceil(want.length / GROUP) }, (_, i) => fetchProductsByIds(want.slice(i * GROUP, (i + 1) * GROUP)))).then((parts) => {
      if (!alive) return;
      const rows = parts.flat();
      setFailed(!rows.length);
      if (rows.length) setFound((m) => new Map([...(m ?? []), ...rows.map((r) => [r.id, dbToProduct(r)] as const)]));
    });
    return () => { alive = false; };
  }, [missing, tries]);

  const list = [...(ids ?? [])].reverse().map((id) => found?.get(id)).filter((p): p is Product => !!p);
  const retry = useCallback(() => { setFailed(false); setTries((n) => n + 1); }, []);
  return { ids, list, failed, retry };
}
