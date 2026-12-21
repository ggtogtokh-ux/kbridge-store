import { NextResponse } from 'next/server';
import { adminDb, currentUser } from '@/lib/qpayServer';
import { pushToUsers } from '@/lib/pushServer';

/** Sends a test notification to the caller's own devices. */
export async function POST(req: Request) {
  const me = await currentUser(req);
  if (!me) return NextResponse.json({ error: 'login' }, { status: 401 });
  const sent = await pushToUsers(adminDb(), [me.id], { title: 'KBridge 🔔', body: 'Мэдэгдэл ажиллаж байна ✓  알림이 켜졌어요 ✓', url: '/account', tag: 'test' });
  return NextResponse.json({ sent });
}
