import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { checkQPayPayment } from '@/lib/qpay';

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

    const { invoiceId, senderNo, orderId } = await req.json();
    if (!invoiceId) return NextResponse.json({ error: 'invoiceId шаардлагатай' }, { status: 400 });

    const result = await checkQPayPayment(invoiceId);

    if (result.count > 0) {
      // Захиалгыг paid болгох
      await supabase.from('orders').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', orderId);
      await supabase.from('qpay_invoices').update({ status: 'paid' }).eq('sender_no', senderNo);
    }

    return NextResponse.json({ paid: result.count > 0 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Тодорхойгүй алдаа';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
