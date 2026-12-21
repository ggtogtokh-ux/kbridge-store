const QPAY_BASE = 'https://merchant.qpay.mn/v2';

let _tokenCache: { access_token: string; refresh_token: string; expiresAt: number } | null = null;

export async function getQPayToken(): Promise<string> {
  if (_tokenCache && _tokenCache.expiresAt > Date.now() + 60_000) {
    return _tokenCache.access_token;
  }

  if (_tokenCache?.refresh_token) {
    try {
      const res = await fetch(`${QPAY_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${_tokenCache.refresh_token}` },
      });
      if (res.ok) {
        const data = await res.json();
        _tokenCache = { ...data, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
        return _tokenCache.access_token;
      }
    } catch {}
  }

  const user = process.env.QPAY_USERNAME;
  const pass = process.env.QPAY_PASSWORD;
  if (!user || !pass) throw new Error('QPAY_USERNAME / QPAY_PASSWORD env байхгүй байна');
  const creds = Buffer.from(`${user}:${pass}`).toString('base64');
  const res = await fetch(`${QPAY_BASE}/auth/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${creds}` },
  });
  if (!res.ok) throw new Error(`QPay token алдаа: HTTP ${res.status}`);
  const data = await res.json();
  _tokenCache = { ...data, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return _tokenCache.access_token;
}

export type QPayInvoiceResult = {
  invoice_id: string;
  qr_text: string;
  qr_image: string;
  urls: { name: string; description: string; logo: string; link: string }[];
  senderNo: string;
};

export async function createQPayInvoice({
  amount,
  description,
  senderNo,
  callbackUrl,
}: {
  amount: number;
  description: string;
  senderNo: string;
  callbackUrl: string;
}): Promise<QPayInvoiceResult> {
  const token = await getQPayToken();
  const invoiceCode = process.env.QPAY_INVOICE_CODE;
  if (!invoiceCode) throw new Error('QPAY_INVOICE_CODE env байхгүй байна');

  const res = await fetch(`${QPAY_BASE}/invoice`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      invoice_code: invoiceCode,
      sender_invoice_no: senderNo,
      invoice_receiver_code: 'terminal',
      sender_branch_code: 'STORE',
      invoice_description: description,
      amount,
      callback_url: callbackUrl,
    }),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => '');
    throw new Error(`QPay invoice алдаа (${res.status}): ${err.slice(0, 200)}`);
  }
  const data = await res.json();
  return { ...data, senderNo };
}

export async function checkQPayPayment(invoiceId: string): Promise<{ count: number }> {
  const token = await getQPayToken();
  const res = await fetch(`${QPAY_BASE}/payment/check`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      object_type: 'INVOICE',
      object_id: invoiceId,
      offset: { page_number: 1, page_limit: 100 },
    }),
  });
  if (!res.ok) return { count: 0 };
  const data = await res.json();
  return { count: data?.count ?? 0 };
}
