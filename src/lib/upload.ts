'use client';

import { supabase } from '@/lib/auth';

/** Upload an image to the public `product-images` bucket and return its URL. */
export async function uploadImage(file: File, folder = 'misc'): Promise<string | null> {
  if (!supabase) return null;
  const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase();
  const path = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from('product-images').upload(path, file, { cacheControl: '3600', upsert: false });
  if (error) { console.error('[upload]', error.message); return null; }
  return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}
