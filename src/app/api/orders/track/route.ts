import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

/**
 * Public order tracking by phone or email. Runs with the service role so the `orders`
 * table itself can stay private, and returns ONLY non-sensitive fields
 * (no address, no phone, no other customers' data).
 */
export async function POST(req: Request) {
  const { query } = await req.json().catch(() => ({} as { query?: string }));
  const q = (query ?? '').trim();
  if (q.length < 6) return NextResponse.json({ orders: [] });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const isPhone = /^[+\d][\d\s-]*$/.test(q);
  const value = isPhone ? q.replace(/[\s-]/g, '') : q.toLowerCase();

  const { data, error } = await db
    .from('orders')
    .select('*')
    .eq(isPhone ? 'phone' : 'buyer_email', value)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) return NextResponse.json({ orders: [], error: error.message }, { status: 500 });

  const safe = (data ?? []).map((o: Record<string, unknown>) => ({
    id: o.id,
    product_name: o.product_name ?? null,
    product_id: o.product_id ?? null,
    quantity: o.quantity,
    total: o.total,
    unit_price: o.unit_price,
    status: o.status,
    payment_status: o.payment_status ?? null,
    size: o.size ?? null,
    color: o.color ?? null,
    carrier: o.carrier ?? null,
    tracking_number: o.tracking_number ?? null,
    shipped_at: o.shipped_at ?? null,
    created_at: o.created_at,
  }));
  return NextResponse.json({ orders: safe });
}
