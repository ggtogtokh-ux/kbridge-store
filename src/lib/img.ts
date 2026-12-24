'use client';

import { supabase } from '@/lib/auth';
import { shrinkImage } from '@/lib/imageResize';

const YEAR = '31536000'; // file names are unique, so browsers may keep them

/** Pictures saved as `…_s.jpg` have a small copy `…_t.jpg` next to them (lists load that one). */
export const thumbOf = (url: string) => (/_s\.\w+$/.test(url) ? url.replace(/_s\.\w+$/, '_t.jpg') : url);

/** Upload a picture (max 1600px) plus an 800px copy for lists. Returns the big one's URL. */
export async function uploadPicture(file: File, folder: string): Promise<string | null> {
  if (!supabase) return null;
  const bucket = supabase.storage.from('product-images');
  const base = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const [big, small] = await Promise.all([shrinkImage(file), shrinkImage(file, 800, 0.8, 0)]);
  let mark = '';
  if (small.type === 'image/jpeg') {
    const { error } = await bucket.upload(`${base}_t.jpg`, small, { cacheControl: YEAR });
    if (!error) mark = '_s';
  }
  const ext = big.type === 'image/jpeg' ? 'jpg' : (big.name.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${base}${mark}.${ext}`;
  const { error } = await bucket.upload(path, big, { cacheControl: YEAR });
  if (error) { console.error('[upload]', error.message); return null; }
  return bucket.getPublicUrl(path).data.publicUrl;
}

/** Older product pictures were stored at full size: make them light when the product is saved. Keeps the old one on any problem. */
export async function lightenPicture(url: string, folder: string): Promise<string> {
  if (/_s\.\w+$/.test(url) || !url.includes('/product-images/')) return url;
  try {
    const r = await fetch(url);
    if (!r.ok) return url;
    const b = await r.blob();
    return (await uploadPicture(new File([b], url.split('/').pop() || 'photo.jpg', { type: b.type }), folder)) ?? url;
  } catch { return url; }
}
