import { NextResponse } from 'next/server';
import { getQPayToken } from '@/lib/qpay';
import { adminClient, requireAdmin } from '@/lib/liveServer';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/qpay-test — admin-only health check (no invoice, no money):
 * env vars present? can we log in to QPay? is the payments table ready?
 */
export async function GET(req: Request) {
  const db = adminClient();
  if (!db) return NextResponse.json({ ok: false, error: 'Supabase env' }, { status: 500 });
  const url = new URL(req.url);
  const admin = await requireAdmin(req, db);
  if ('error' in admin) return NextResponse.json({ ok: false, error: admin.error }, { status: admin.status });

  const env = {
    QPAY_USERNAME: !!process.env.QPAY_USERNAME,
    QPAY_PASSWORD: !!process.env.QPAY_PASSWORD,
    QPAY_INVOICE_CODE: !!process.env.QPAY_INVOICE_CODE,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL ?? null,
  };
  let login: string;
  try { await getQPayToken(); login = 'OK'; } catch (e) { login = e instanceof Error ? e.message : String(e); }

  const { error: tableErr } = await db.from('qpay_invoices').select('order_ids').limit(1);
  const { error: ordersErr } = await db.from('orders').select('payment_status').limit(1);

  const ok = login === 'OK' && env.QPAY_INVOICE_CODE && !tableErr && !ordersErr && !!env.NEXT_PUBLIC_SITE_URL;
  return NextResponse.json({
    ok,
    qpayLogin: login,
    env,
    callbackUrl: `${env.NEXT_PUBLIC_SITE_URL ?? url.origin}/api/checkout/qpay/callback`,
    database: {
      qpay_invoices: tableErr ? `❌ ${tableErr.message} → supabase_qpay_fix.sql ажиллуулна уу` : 'OK',
      orders_payment_status: ordersErr ? `❌ ${ordersErr.message} → supabase_qpay_fix.sql ажиллуулна уу` : 'OK',
    },
  });
}
