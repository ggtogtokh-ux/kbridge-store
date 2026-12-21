import { adminIds, pushToUsers } from '@/lib/pushServer';
import { NextResponse } from 'next/server';
import { adminDb, currentUser } from '@/lib/qpayServer';
import { ADMIN_EMAIL, emailHtml, sendEmail, siteUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

/** GET → my latest application (or null) */
export async function GET(req: Request) {
  const user = await currentUser(req);
  if (!user) return NextResponse.json({ application: null });
  const { data } = await adminDb().from('seller_applications').select('*').eq('user_id', user.id)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  return NextResponse.json({ application: data ?? null });
}

/** POST { store_name, category, phone, social, description } → new application + email to admin */
export async function POST(req: Request) {
  const user = await currentUser(req);
  if (!user) return NextResponse.json({ error: 'login' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const store_name = String(b.store_name ?? '').trim().slice(0, 60);
  const phone = String(b.phone ?? '').trim().slice(0, 30);
  if (!store_name || !phone) return NextResponse.json({ error: 'store_name / phone' }, { status: 400 });

  const db = adminDb();
  const { data: open } = await db.from('seller_applications').select('id').eq('user_id', user.id).eq('status', 'pending').maybeSingle();
  if (open) return NextResponse.json({ error: 'pending' }, { status: 409 });

  const row = {
    user_id: user.id,
    email: user.email ?? null,
    store_name,
    category: String(b.category ?? '').slice(0, 40) || null,
    phone,
    social: String(b.social ?? '').trim().slice(0, 200) || null,
    description: String(b.description ?? '').trim().slice(0, 1000) || null,
  };
  const { data, error } = await db.from('seller_applications').insert(row).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await pushToUsers(db, await adminIds(db), {
    title: '🛍 Шинэ худалдагчийн өргөдөл', body: `${store_name} · ${phone}`, url: '/dashboard?tab=applications', tag: `apply-${data.id}`,
  }).catch(() => 0);
  await sendEmail(
    ADMIN_EMAIL,
    `🛍 Шинэ худалдагчийн өргөдөл: ${store_name}`,
    emailHtml('Шинэ худалдагчийн өргөдөл', [
      ['Дэлгүүр', store_name], ['Ангилал', row.category], ['Утас', phone], ['Имэйл', row.email],
      ['Сошиал', row.social], ['Тайлбар', row.description], ['Огноо', new Date().toLocaleString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' })],
    ], { label: 'Өргөдөл хянах', url: `${siteUrl()}/dashboard?tab=applications` }),
    row.email ?? undefined,
  );
  return NextResponse.json({ application: data });
}
