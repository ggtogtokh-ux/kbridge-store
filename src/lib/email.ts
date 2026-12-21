/**
 * Transactional email (server only) via Resend — https://resend.com
 * Env:
 *   RESEND_API_KEY  — API key (required to send)
 *   EMAIL_FROM      — e.g. "KBridge <noreply@k-bridge.app>" (domain must be verified in Resend)
 *   ADMIN_EMAIL     — where admin notifications go (default info@k-bridge.app)
 * Without RESEND_API_KEY nothing is sent (the site keeps working; a warning is logged).
 */
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'info@k-bridge.app';
const FROM = process.env.EMAIL_FROM || 'KBridge <noreply@k-bridge.app>';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Simple branded HTML: a title, key/value rows and an optional button. */
export function emailHtml(title: string, rows: [string, unknown][], button?: { label: string; url: string }, note?: string) {
  return `<!doctype html><html><body style="margin:0;background:#f5f1ea;font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#111">
  <div style="max-width:520px;margin:0 auto;padding:28px 18px">
    <p style="letter-spacing:.3em;font-size:12px;margin:0 0 18px">KBRIDGE<span style="color:#c0392b">.</span> STORE</p>
    <div style="background:#fff;border-radius:14px;padding:22px">
      <h1 style="font-size:19px;margin:0 0 14px">${esc(title)}</h1>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${rows.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) =>
          `<tr><td style="padding:7px 0;color:#777;width:38%;vertical-align:top">${esc(k)}</td><td style="padding:7px 0;white-space:pre-wrap">${esc(v)}</td></tr>`).join('')}
      </table>
      ${note ? `<p style="font-size:13px;color:#555;margin:16px 0 0">${esc(note)}</p>` : ''}
      ${button ? `<a href="${esc(button.url)}" style="display:inline-block;margin-top:18px;background:#111;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-size:14px">${esc(button.label)}</a>` : ''}
    </div>
    <p style="font-size:11px;color:#999;margin-top:16px">© KBridge.Store · ${esc(ADMIN_EMAIL)}</p>
  </div></body></html>`;
}

export async function sendEmail(to: string | string[], subject: string, html: string, replyTo?: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const list = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (!key) { console.warn('[email] RESEND_API_KEY not set — skipped:', subject); return false; }
  if (!list.length) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: list, subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (!res.ok) { console.error('[email]', res.status, await res.text().catch(() => '')); return false; }
    return true;
  } catch (e) {
    console.error('[email]', e);
    return false;
  }
}

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://kbridge-store.vercel.app';
