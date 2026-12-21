import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createQPayInvoice } from '@/lib/qpay';

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Нэвтэрч орно уу' }, { status: 401 });

    const body = await req.json();
    const { amount, description, orderId } = body;
    if (!amount || !description || !orderId) {
      return NextResponse.json({ error: 'amount, description, orderId шаардлагатай' }, { status: 400 });
    }

    const senderNo = `KB${user.id.slice(0, 6).toUpperCase()}${Date.now().toString(36).toUpperCase()}`;
    const callbackUrl = `${process.env.NEXT_PUBLIC_SITE_URL}/api/checkout/qpay/callback?senderNo=${senderNo}`;

    const invoice = await createQPayInvoice({ amount, description, senderNo, callbackUrl });

    // Supabase-д invoice хадгал
    await supabase.from('qpay_invoices').insert({
      sender_no: senderNo,
      invoice_id: invoice.invoice_id,
      order_id: orderId,
      user_id: user.id,
      amount,
      status: 'pending',
    });

    return NextResponse.json(invoice);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Тодорхойгүй алдаа';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
