export const dynamic = 'force-dynamic';
export const dynamicParams = true;

import LiveClient from './LiveClient';

export default async function LiveRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LiveClient id={id} />;
}
