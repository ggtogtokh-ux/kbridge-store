import { NextResponse } from 'next/server';
import { createQPayInvoice } from '@/lib/qpay';
import { adminDb, currentUser, markPaid } from '@/lib/qpayServer';

export const dynamic = 'force-dynamic';

/**
 * POST { orderIds: string[] } → QPay invoice for those orders.
 * The amount is computed HERE from the orders in the database — never taken from the browser.
 */
export async function POST(req: Request) {
  try {
    const user = await currentUser(req);
    if (!user) return NextResponse.json({ error: 'login' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const orderIds: string[] = Array.isArray(body.orderIds) ? body.orderIds : body.orderId ? [body.orderId] : [];
    if (!orderIds.length) return NextResponse.json({ error: 'orderIds шаардлагатай' }, { status: 400 });

    const db = adminDb();
    const { data: orders, error } = await db
      .from('orders')
      .select('id, buyer_id, total, unit_price, quantity, product_name, payment_status')
      .in('id', orderIds);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!orders?.length || orders.some((o) => o.buyer_id !== user.id)) {
      return NextResponse.json({ error: 'Захиалга олдсонгүй' }, { status: 404 });
    }
    const unpaid = orders.filter((o) => o.payment_status !== 'paid');
    const amount = unpaid.reduce((s, o) => s + Number(o.total ?? (o.unit_price ?? 0) * (o.quantity ?? 1)), 0);
    const description = `KBridge: ${unpaid.map((o) => o.product_name).filter(Boolean).join(', ')}`.slice(0, 250);
    const senderNo = `KB${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    // fully covered by a coupon → nothing to pay
    if (amount <= 0) {
      await db.from('qpay_invoices').insert({ sender_no: senderNo, invoice_id: 'FREE', order_id: unpaid[0]?.id ?? orderIds[0], order_ids: orderIds, user_id: user.id, amount: 0, status: 'pending' });
      await markPaid(db, { sender_no: senderNo, invoice_id: 'FREE', order_id: orderIds[0], order_ids: orderIds, user_id: user.id, amount: 0, status: 'pending' });
      return NextResponse.json({ paid: true, amount: 0 });
    }

    const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
    const invoice = await createQPayInvoice({
      amount,
      description,
      senderNo,
      callbackUrl: `${site}/api/checkout/qpay/callback?senderNo=${senderNo}`,
    });

    const { error: insErr } = await db.from('qpay_invoices').insert({
      sender_no: senderNo,
      invoice_id: invoice.invoice_id,
      order_id: orderIds[0],
      order_ids: orderIds,
      user_id: user.id,
      amount,
      status: 'pending',
    });
    if (insErr) console.error('[qpay] invoice save failed:', insErr.message);

    return NextResponse.json({
      senderNo,
      amount,
      invoice_id: invoice.invoice_id,
      qr_image: invoice.qr_image,
      qr_text: invoice.qr_text,
      shortUrl: invoice.qPay_shortUrl ?? null,
      urls: invoice.urls ?? [],
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'QPay алдаа';
    console.error('[qpay create]', msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
