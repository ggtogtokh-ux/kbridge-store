import type { Metadata } from 'next';
import { publicDb, clip } from '@/lib/serverDb';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const db = publicDb();
  if (!db) return {};
  const { data: st } = await db.from('stores').select('*').eq('id', id).maybeSingle();
  if (!st) return { title: 'Дэлгүүр — KBridge.Store' };
  const img = st.cover_url || st.logo_url || st.avatar_url || undefined;
  const desc = clip(st.description || st.description_en || `${st.name} — KBridge.Store дээрх дэлгүүр. Бараа үзэж, лайвыг нь дагаарай.`);
  return {
    title: `${st.name} — KBridge.Store`,
    description: desc,
    alternates: { canonical: `/stores/${id}` },
    openGraph: { type: 'profile', url: `/stores/${id}`, title: st.name, description: desc, images: [{ url: img || '/opengraph-image' }] },
    twitter: { card: 'summary_large_image', title: st.name, description: desc, images: [img || '/opengraph-image'] },
  };
}

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return children;
}
