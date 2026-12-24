/**
 * QPay merchant API v2 (server only).
 * Env: QPAY_USERNAME, QPAY_PASSWORD, QPAY_INVOICE_CODE, NEXT_PUBLIC_SITE_URL
 */
const QPAY_BASE = process.env.QPAY_BASE_URL || 'https://merchant.qpay.mn/v2';

type Token = { access_token: string; refresh_token?: string; expiresAt: number; refreshExpiresAt: number };
let _token: Token | null = null;

/** QPay returns `expires_in` as a UNIX timestamp (seconds); some gateways return a duration. Handle both. */
function toExpiry(v: unknown, fallbackSec: number): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return Date.now() + fallbackSec * 1000;
  return n > 1e9 ? n * 1000 : Date.now() + n * 1000;
}

function store(data: Record<string, unknown>): string {
  _token = {
    access_token: String(data.access_token),
    refresh_token: data.refresh_token ? String(data.refresh_token) : undefined,
    expiresAt: toExpiry(data.expires_in, 3600),
    refreshExpiresAt: toExpiry(data.refresh_expires_in, 86400),
  };
  return _token.access_token;
}

export async function getQPayToken(): Promise<string> {
  if (_token && _token.expiresAt > Date.now() + 60_000) return _token.access_token;

  if (_token?.refresh_token && _token.refreshExpiresAt > Date.now() + 60_000) {
    try {
      const res = await fetch(`${QPAY_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${_token.refresh_token}` },
        cache: 'no-store',
      });
      if (res.ok) return store(await res.json());
    } catch { /* fall through to a fresh login */ }
  }

  const user = process.env.QPAY_USERNAME;
  const pass = process.env.QPAY_PASSWORD;
  if (!user || !pass) throw new Error('QPAY_USERNAME / QPAY_PASSWORD env байхгүй байна');
  const res = await fetch(`${QPAY_BASE}/auth/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`QPay нэвтрэлт амжилтгүй (HTTP ${res.status}) ${body.slice(0, 150)}`);
  }
  return store(await res.json());
}

async function qpayFetch(path: string, body: unknown): Promise<Response> {
  let token = await getQPayToken();
  let res = await fetch(`${QPAY_BASE}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (res.status === 401) { // token revoked/expired early → log in again once
    _token = null;
    token = await getQPayToken();
    res = await fetch(`${QPAY_BASE}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
  }
  return res;
}

export type QPayInvoiceResult = {
  invoice_id: string;
  qr_text: string;
  qr_image: string;
  qPay_shortUrl?: string;
  urls: { name: string; description: string; logo: string; link: string }[];
};

export async function createQPayInvoice(p: {
  amount: number; description: string; senderNo: string; callbackUrl: string; receiver?: string;
}): Promise<QPayInvoiceResult> {
  const invoiceCode = process.env.QPAY_INVOICE_CODE;
  if (!invoiceCode) throw new Error('QPAY_INVOICE_CODE env байхгүй байна');
  const res = await qpayFetch('/invoice', {
    invoice_code: invoiceCode,
    sender_invoice_no: p.senderNo,
    invoice_receiver_code: p.receiver || 'terminal',
    sender_branch_code: 'STORE',
    invoice_description: p.description.slice(0, 250),
    amount: Math.round(p.amount),
    callback_url: p.callbackUrl,
  });
  if (!res.ok) {
    const err = await res.text().catch(() => '');
    throw new Error(`QPay нэхэмжлэх үүсгэж чадсангүй (${res.status}): ${err.slice(0, 200)}`);
  }
  return res.json();
}

/** Asks QPay how much has actually been PAID on an invoice. */
export async function checkQPayPayment(invoiceId: string): Promise<{ paidAmount: number; count: number }> {
  const res = await qpayFetch('/payment/check', {
    object_type: 'INVOICE',
    object_id: invoiceId,
    offset: { page_number: 1, page_limit: 100 },
  });
  // "could not ask" is not the same as "not paid": callers must not act on it
  if (!res.ok) throw new Error(`QPay төлбөр шалгаж чадсангүй (${res.status})`);
  const data = await res.json();
  const rows: { payment_status?: string; payment_amount?: number | string }[] = data?.rows ?? [];
  const fromRows = rows
    .filter((r) => (r.payment_status ?? 'PAID').toUpperCase() === 'PAID')
    .reduce((s, r) => s + Number(r.payment_amount ?? 0), 0);
  return { paidAmount: Number(data?.paid_amount ?? fromRows ?? 0) || fromRows, count: Number(data?.count ?? rows.length) };
}

/** Cancel an unpaid invoice so an old QR can't be paid as well (best effort). */
export async function cancelQPayInvoice(invoiceId: string): Promise<void> {
  try {
    const token = await getQPayToken();
    await fetch(`${QPAY_BASE}/invoice/${encodeURIComponent(invoiceId)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  } catch { /* the old invoice simply stays open */ }
}
