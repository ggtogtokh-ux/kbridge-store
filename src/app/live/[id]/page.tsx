export const dynamic = 'force-dynamic';
export const dynamicParams = true;

import type { Metadata } from 'next';
import LiveClient from './LiveClient';
import { publicDb, clip } from '@/lib/serverDb';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const db = publicDb();
  if (!db) return {};
  const { data: live } = await db.from('live_sessions').select('*').eq('id', id).maybeSingle();
  if (!live) return { title: 'Лайв — KBridge.Store' };
  let host = 'KBridge';
  let hostImg: string | undefined;
  if (live.store_id) {
    const { data: st } = await db.from('stores').select('name, logo_url, avatar_url, cover_url').eq('id', live.store_id).maybeSingle();
    if (st) { host = st.name; hostImg = st.cover_url || st.logo_url || st.avatar_url || undefined; }
  }
  const uid = live.recording_uid as string | undefined;
  const img = (live.cover_image as string) || (uid ? `https://videodelivery.net/${uid}/thumbnails/thumbnail.jpg?time=5s&height=630` : hostImg);
  const isLive = live.status === 'live';
  const title = `${isLive ? '🔴 LIVE · ' : ''}${live.title ?? 'Лайв'} — ${host}`;
  const desc = clip(isLive
    ? `${host} яг одоо лайв хийж байна. Үзээд лайв үнээр шууд захиалаарай.`
    : `${host}-ийн лайв бичлэгийг KBridge.Store дээр үзээрэй.`);
  return {
    title,
    description: desc,
    alternates: { canonical: `/live/${id}` },
    openGraph: { type: 'video.other', url: `/live/${id}`, title, description: desc, images: [{ url: img || '/opengraph-image' }] },
    twitter: { card: 'summary_large_image', title, description: desc, images: [img || '/opengraph-image'] },
  };
}

export default async function LiveRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LiveClient id={id} />;
}
