'use client';

const KEY = 'kbridge_wishlist';

export function getWishlist(): string[] {
  if (typeof window === 'undefined') return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}

export function toggleWishlist(id: string): boolean {
  const list = getWishlist();
  const idx = list.indexOf(id);
  const added = idx === -1;
  if (added) list.push(id); else list.splice(idx, 1);
  localStorage.setItem(KEY, JSON.stringify(list));
  return added;
}

export function isWishlisted(id: string): boolean {
  return getWishlist().includes(id);
}
