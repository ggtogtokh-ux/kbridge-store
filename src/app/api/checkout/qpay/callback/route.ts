import { NextRequest, NextResponse } from 'next/server';
import { adminDb, verifyAndSettle, type Invoice } from '@/lib/qpayServer';

export const dynamic = 'force-dynamic';

/**
 * QPay calls this after a payment. Anyone could call this URL, so we NEVER trust it:
 * the payment is always re-checked with QPay before an order is marked paid.
 */
async function handle(req: NextRequest) {
  try {
    const senderNo = req.nextUrl.searchParams.get('senderNo');
    if (!senderNo) return NextResponse.json({ ok: false }, { status: 400 });
    const db = adminDb();
    const { data: inv } = await db.from('qpay_invoices').select('*').eq('sender_no', senderNo).maybeSingle();
    if (!inv) return NextResponse.json({ ok: false }, { status: 404 });
    const paid = await verifyAndSettle(db, inv as Invoice);
    return NextResponse.json({ ok: true, paid });
  } catch (e) {
    console.error('[qpay callback]', e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
