import { NextResponse } from 'next/server';
import { adminDb, currentUser, verifyAndSettle, type Invoice } from '@/lib/qpayServer';

export const dynamic = 'force-dynamic';

/** POST { senderNo } — buyer polls this; payment is verified with QPay on the server. */
export async function POST(req: Request) {
  try {
    const user = await currentUser(req);
    if (!user) return NextResponse.json({ error: 'login' }, { status: 401 });
    const { senderNo } = await req.json().catch(() => ({}));
    if (!senderNo) return NextResponse.json({ error: 'senderNo' }, { status: 400 });

    const db = adminDb();
    const { data: inv } = await db.from('qpay_invoices').select('*').eq('sender_no', senderNo).maybeSingle();
    if (!inv || inv.user_id !== user.id) return NextResponse.json({ error: 'not found' }, { status: 404 });

    const paid = await verifyAndSettle(db, inv as Invoice);
    return NextResponse.json({ paid });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'error' }, { status: 500 });
  }
}
