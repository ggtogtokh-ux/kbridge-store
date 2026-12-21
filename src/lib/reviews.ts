'use client';

import { supabase } from '@/lib/auth';

export type Review = {
  id: string; product_id: string; order_id: string | null; user_id: string; user_name: string | null;
  rating: number; body: string | null; photo_url: string | null; created_at: string;
};

export async function fetchReviews(productId: string): Promise<Review[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('product_reviews').select('*').eq('product_id', productId)
    .order('created_at', { ascending: false }).limit(100);
  if (error) return []; // table not migrated yet → just show nothing
  return (data ?? []) as Review[];
}

/** Order ids (of the given list) the signed-in user already reviewed. */
export async function fetchMyReviewedOrders(orderIds: string[]): Promise<Set<string>> {
  if (!supabase || !orderIds.length) return new Set();
  const { data } = await supabase.from('product_reviews').select('order_id').in('order_id', orderIds);
  return new Set((data ?? []).map((r) => r.order_id as string));
}

/** "Батболд" → "Ба***" — reviews are public, so only a hint of the name is stored. */
export const maskName = (name: string) => {
  const n = name.trim();
  if (!n) return '***';
  return `${[...n].slice(0, n.length > 3 ? 2 : 1).join('')}***`;
};

export async function submitReview(r: { productId: string; orderId: string; userId: string; userName: string; rating: number; body: string; photoUrl: string | null }) {
  if (!supabase) return 'no db';
  const { error } = await supabase.from('product_reviews').insert({
    product_id: r.productId, order_id: r.orderId, user_id: r.userId, user_name: maskName(r.userName),
    rating: r.rating, body: r.body.trim() || null, photo_url: r.photoUrl,
  });
  return error?.message ?? null;
}

export async function deleteReview(id: string) {
  if (!supabase) return;
  await supabase.from('product_reviews').delete().eq('id', id);
}

export const avgRating = (rs: Review[]) => (rs.length ? rs.reduce((t, r) => t + r.rating, 0) / rs.length : 0);
