import { SITE_URL } from '@/lib/serverDb';
import { NextResponse } from 'next/server';
import { cancelQPayInvoice, createQPayInvoice } from '@/lib/qpay';
import { adminDb, currentUser, markPaid, verifyAndSettle, type Invoice } from '@/lib/qpayServer';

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
      .select('id, buyer_id, total, unit_price, quantity, product_name, payment_status, status')
      .in('id', orderIds);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!orders?.length || orders.some((o) => o.buyer_id !== user.id)) {
      return NextResponse.json({ error: 'Захиалга олдсонгүй' }, { status: 404 });
    }
    // An older QR for one of these orders may already have been paid: settle it instead of charging twice
    const { data: openInv } = await db.from('qpay_invoices').select('*').eq('user_id', user.id).eq('status', 'pending')
      .order('created_at', { ascending: false }).limit(20);
    const related = ((openInv ?? []) as Invoice[]).filter((i) => (i.order_ids?.length ? i.order_ids : [i.order_id]).some((id) => id && orderIds.includes(id)));
    let settledNow = false;
    for (const i of related) {
      const settle = () => verifyAndSettle(db, i).catch((e) => { console.error('[qpay old invoice]', e); return false; });
      if (await settle()) { settledNow = true; continue; }
      await cancelQPayInvoice(i.invoice_id);
      if (await settle()) { settledNow = true; continue; } // paid between the check and the cancel
      await db.from('qpay_invoices').update({ status: 'cancelled' }).eq('sender_no', i.sender_no).eq('status', 'pending');
    }
    if (settledNow) {
      const { data: again } = await db.from('orders').select('id, payment_status').in('id', orderIds);
      again?.forEach((a) => { const o = orders.find((x) => x.id === a.id); if (o) o.payment_status = a.payment_status; });
    }
    const unpaid = orders.filter((o) => o.payment_status !== 'paid');
    if (!unpaid.length) return NextResponse.json({ paid: true, amount: 0 });
    if (unpaid.some((o) => o.status === 'cancelled')) {
      return NextResponse.json({ error: 'Захиалга цуцлагдсан байна. Дахин захиална уу.' }, { status: 409 });
    }
    const payIds = unpaid.map((o) => o.id as string);
    const amount = unpaid.reduce((s, o) => s + Number(o.total ?? (o.unit_price ?? 0) * (o.quantity ?? 1)), 0);
    const description = `KBridge: ${unpaid.map((o) => o.product_name).filter(Boolean).join(', ')}`.slice(0, 250);
    const senderNo = `KB${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    // fully covered by a coupon → nothing to pay
    if (amount <= 0) {
      await db.from('qpay_invoices').insert({ sender_no: senderNo, invoice_id: 'FREE', order_id: payIds[0], order_ids: payIds, user_id: user.id, amount: 0, status: 'pending' });
      await markPaid(db, { sender_no: senderNo, invoice_id: 'FREE', order_id: payIds[0], order_ids: payIds, user_id: user.id, amount: 0, status: 'pending' });
      return NextResponse.json({ paid: true, amount: 0 });
    }

    const site = SITE_URL;
    const invoice = await createQPayInvoice({
      amount,
      description,
      senderNo,
      callbackUrl: `${site}/api/checkout/qpay/callback?senderNo=${senderNo}`,
    });

    const { error: insErr } = await db.from('qpay_invoices').insert({
      sender_no: senderNo,
      invoice_id: invoice.invoice_id,
      order_id: payIds[0],
      order_ids: payIds,
      user_id: user.id,
      amount,
      status: 'pending',
    });
    if (insErr) {
      // without this row a payment could never be matched to the order → don't show the QR at all
      console.error('[qpay] invoice save failed:', insErr.message);
      await cancelQPayInvoice(invoice.invoice_id);
      return NextResponse.json({ error: 'Нэхэмжлэх хадгалж чадсангүй. Дахин оролдоно уу.' }, { status: 500 });
    }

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
