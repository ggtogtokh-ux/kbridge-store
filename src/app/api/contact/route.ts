import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/qpayServer';
import { ADMIN_EMAIL, emailHtml, sendEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

/** Contact form → saved + emailed to info@ */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name ?? '').trim().slice(0, 80);
  const email = String(b.email ?? '').trim().slice(0, 120);
  const message = String(b.message ?? '').trim().slice(0, 3000);
  if (!name || !message) return NextResponse.json({ error: 'name / message' }, { status: 400 });

  const { error } = await adminDb().from('contact_messages').insert({ name, email: email || null, message });
  if (error) console.error('[contact]', error.message);
  const sent = await sendEmail(ADMIN_EMAIL, `✉️ Сайтаас мессеж: ${name}`, emailHtml('Холбоо барих маягтаас мессеж', [['Нэр', name], ['Имэйл', email], ['Мессеж', message]]), email || undefined);
  if (error && !sent) return NextResponse.json({ error: 'failed' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
