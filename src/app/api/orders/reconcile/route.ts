import { NextResponse } from 'next/server';
import { adminDb, currentUser, reconcile } from '@/lib/qpayServer';

export const dynamic = 'force-dynamic';

/** Settles payments that arrived without us noticing. Buyers: their own invoices; admins: everybody's. */
export async function POST(req: Request) {
  const me = await currentUser(req);
  if (!me) return NextResponse.json({ settled: 0 }, { status: 401 });
  const db = adminDb();
  const { data: prof } = await db.from('profiles').select('role').eq('id', me.id).maybeSingle();
  const settled = prof?.role === 'admin' ? await reconcile(db, { limit: 15 }) : await reconcile(db, { userId: me.id, limit: 5 });
  return NextResponse.json({ settled });
}
