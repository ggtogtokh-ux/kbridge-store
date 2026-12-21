import type { MetadataRoute } from 'next';
import { publicDb, SITE_URL as BASE } from '@/lib/serverDb';

export const revalidate = 3600; // refresh hourly

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${BASE}/live`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${BASE}/shop`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${BASE}/brands`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE}/contact`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${BASE}/shipping`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${BASE}/track`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${BASE}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${BASE}/terms`, changeFrequency: 'yearly', priority: 0.2 },
  ];

  const db = publicDb();
  if (!db) return staticPages;
  const [{ data: products }, { data: stores }] = await Promise.all([
    db.from('products').select('id, created_at').order('created_at', { ascending: false }).limit(2000),
    db.from('stores').select('id, created_at, is_active').limit(500),
  ]);

  return [
    ...staticPages,
    ...(stores ?? []).filter((s) => s.is_active !== false).map((s) => ({
      url: `${BASE}/stores/${s.id}`, lastModified: s.created_at ? new Date(s.created_at) : now,
      changeFrequency: 'weekly' as const, priority: 0.7,
    })),
    ...(products ?? []).map((p) => ({
      url: `${BASE}/shop/${p.id}`, lastModified: p.created_at ? new Date(p.created_at) : now,
      changeFrequency: 'weekly' as const, priority: 0.6,
    })),
  ];
}
