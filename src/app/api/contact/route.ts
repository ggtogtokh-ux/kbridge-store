import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/qpayServer';
import { ADMIN_EMAIL, emailHtml, sendEmail } from '@/lib/email';
import { adminIds, pushToUsers } from '@/lib/pushServer';

export const dynamic = 'force-dynamic';

/** Contact form → saved (Dashboard → Мессеж) + push to admins. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const cut = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
  const name = cut(b.name, 80), email = cut(b.email, 120), phone = cut(b.phone, 30), message = cut(b.message, 3000);
  if (cut(b.website, 10)) return NextResponse.json({ ok: true }); // hidden field: only robots fill it
  if (!name || !message || !(email || phone)) return NextResponse.json({ error: 'name / message / contact' }, { status: 400 });

  const db = adminDb();
  const { count } = await db.from('contact_messages').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 10 * 60e3).toISOString());
  if ((count ?? 0) >= 30) return NextResponse.json({ error: 'busy' }, { status: 429 });
  const { error } = await db.from('contact_messages').insert({ name, email: email || null, phone: phone || null, message });
  if (error) console.error('[contact]', error.message);
  if (!error) await pushToUsers(db, await adminIds(db), { title: `✉️ Шинэ мессеж: ${name}`, body: message.slice(0, 120), url: '/dashboard?tab=messages', tag: 'contact' }).catch(() => 0);
  const sent = await sendEmail(ADMIN_EMAIL, `✉️ Сайтаас мессеж: ${name}`, emailHtml('Холбоо барих маягтаас мессеж', [['Нэр', name], ['Имэйл', email], ['Утас', phone], ['Мессеж', message]]), email || undefined);
  if (error && !sent) return NextResponse.json({ error: 'failed' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
