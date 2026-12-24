'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/auth';

const KEY = 'kbridge_wishlist', OWNER = 'kbridge_wishlist_uid';
const isId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export function getWishlist(): string[] {
  if (typeof window === 'undefined') return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}
function save(list: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode */ }
  window.dispatchEvent(new Event('wishlist-change'));
}

/** Kept on the device, and in the account when signed in (so it follows the person to another phone). */
export function toggleWishlist(id: string): boolean {
  const list = getWishlist();
  const added = !list.includes(id);
  save(added ? [...list, id] : list.filter((x) => x !== id));
  if (added) window.dispatchEvent(new Event('kb-saved'));
  void (async () => {
    if (!supabase || !isId(id)) return;
    const uid = (await supabase.auth.getSession()).data.session?.user.id;
    if (!uid) return;
    const { error } = added
      ? await supabase.from('wishlist').upsert({ user_id: uid, product_id: id })
      : await supabase.from('wishlist').delete().eq('user_id', uid).eq('product_id', id);
    if (error) console.warn('[wishlist]', error.message);
  })();
  return added;
}

export function isWishlisted(id: string): boolean {
  return getWishlist().includes(id);
}

/** The saved ids, kept up to date everywhere on the page (null until read from the device). */
export function useWishlist(): string[] | null {
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => {
    const read = () => setIds(getWishlist());
    read();
    window.addEventListener('wishlist-change', read);
    window.addEventListener('storage', read);
    return () => { window.removeEventListener('wishlist-change', read); window.removeEventListener('storage', read); };
  }, []);
  return ids;
}

/** After sign-in: the account's list wins; hearts given before the first sign-in on this device are added to it. */
export async function syncWishlist(uid: string) {
  if (!supabase) return;
  const { data, error } = await supabase.from('wishlist').select('product_id').eq('user_id', uid).order('created_at', { ascending: true });
  if (error) return; // table not installed yet → device only
  const mine = (data ?? []).map((r) => r.product_id as string);
  let owner: string | null = null;
  try { owner = localStorage.getItem(OWNER); } catch { return; }
  if (owner !== uid) {
    for (const id of getWishlist().filter((x) => isId(x) && !mine.includes(x))) {
      const { error: e } = await supabase.from('wishlist').upsert({ user_id: uid, product_id: id }); // a deleted product is refused: skip it
      if (!e) mine.push(id);
    }
    try { localStorage.setItem(OWNER, uid); } catch { /* ignore */ }
  }
  save(mine);
}

/** Sign-out: don't leave one person's list for the next user of this device. */
export function forgetWishlist() {
  try { if (localStorage.getItem(OWNER)) { localStorage.removeItem(OWNER); save([]); } } catch { /* ignore */ }
}
