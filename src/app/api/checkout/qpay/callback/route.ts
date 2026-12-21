import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// QPay webhook — server-side only, service role key ашиглана
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const senderNo = req.nextUrl.searchParams.get('senderNo');
    if (!senderNo) return NextResponse.json({ ok: false }, { status: 400 });

    const { data: inv } = await supabaseAdmin
      .from('qpay_invoices')
      .select('order_id, status')
      .eq('sender_no', senderNo)
      .single();

    if (!inv || inv.status === 'paid') return NextResponse.json({ ok: true });

    await supabaseAdmin.from('orders').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', inv.order_id);
    await supabaseAdmin.from('qpay_invoices').update({ status: 'paid' }).eq('sender_no', senderNo);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ ok: true });
}
