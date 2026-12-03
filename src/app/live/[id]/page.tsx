export const dynamic = 'force-dynamic';
export const dynamicParams = true;
export const fetchCache = 'force-no-store';
export const revalidate = 0;

import { headers } from 'next/headers';
import LiveClient from './LiveClient';

export default async function LiveRoomPage() {
  await headers(); // force dynamic rendering
  return <LiveClient />;
}
