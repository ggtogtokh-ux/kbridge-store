import { pushToUsers } from '@/lib/pushServer';
import { NextResponse } from 'next/server';
import { adminClient, requireAdmin } from '@/lib/liveServer';
import { emailHtml, sendEmail, siteUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

/** GET → all applications (admin) */
export async function GET(req: Request) {
  const db = adminClient();
  if (!db) return NextResponse.json({ error: 'config' }, { status: 500 });
  const admin = await requireAdmin(req, db);
  if ('error' in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const { data, error } = await db.from('seller_applications').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ applications: data ?? [] });
}

/**
 * POST { id, action: 'approve' | 'reject', reason? }
 * approve → user becomes a seller + their store is created from the application.
 */
export async function POST(req: Request) {
  const db = adminClient();
  if (!db) return NextResponse.json({ error: 'config' }, { status: 500 });
  const admin = await requireAdmin(req, db);
  if ('error' in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });

  const { id, action, reason } = await req.json().catch(() => ({}));
  if (!id || (action !== 'approve' && action !== 'reject')) return NextResponse.json({ error: 'id / action' }, { status: 400 });
  const { data: app } = await db.from('seller_applications').select('*').eq('id', id).maybeSingle();
  if (!app) return NextResponse.json({ error: 'not found' }, { status: 404 });

  if (action === 'approve') {
    const { data: u } = await db.auth.admin.getUserById(app.user_id);
    const email = u?.user?.email ?? app.email;
    const { error: pe } = await db.from('profiles').upsert({ id: app.user_id, email, role: 'seller' }, { onConflict: 'id' });
    if (pe) return NextResponse.json({ error: pe.message }, { status: 500 });
    const { data: existing } = await db.from('stores').select('id').eq('owner_id', app.user_id).limit(1).maybeSingle();
    if (!existing) {
      const store: Record<string, unknown> = {
        owner_id: app.user_id, name: app.store_name, category: app.category || 'clothing',
        description: app.description, phone: app.phone,
      };
      if (app.social) store[/instagram|^@/i.test(app.social) ? 'instagram' : 'facebook'] = app.social;
      let { error: se } = await db.from('stores').insert(store);
      if (se && /column/.test(se.message)) ({ error: se } = await db.from('stores').insert({ owner_id: app.user_id, name: app.store_name, category: app.category || 'clothing', description: app.description }));
      if (se) return NextResponse.json({ error: se.message }, { status: 500 });
    }
  }

  await db.from('seller_applications').update({
    status: action === 'approve' ? 'approved' : 'rejected',
    reason: action === 'reject' ? String(reason ?? '').slice(0, 500) || null : null,
    reviewed_at: new Date().toISOString(),
  }).eq('id', id);

  await pushToUsers(db, [app.user_id], action === 'approve'
    ? { title: '🎉 Худалдагчийн өргөдөл зөвшөөрөгдлөө', body: `${app.store_name} — дэлгүүрээ тохируулаад бараагаа нэмээрэй`, url: '/seller/store' }
    : { title: 'Өргөдлийн хариу ирлээ', body: app.store_name, url: '/seller/apply' }).catch(() => 0);

  if (app.email) {
    await sendEmail(
      app.email,
      action === 'approve' ? '🎉 KBridge: Таны худалдагчийн өргөдөл зөвшөөрөгдлөө' : 'KBridge: Таны өргөдлийн хариу',
      action === 'approve'
        ? emailHtml('Өргөдөл зөвшөөрөгдлөө!', [['Дэлгүүр', app.store_name]], { label: 'Дэлгүүрээ тохируулах', url: `${siteUrl()}/seller/store` },
            'Одоо бараагаа нэмж, лайв хийх боломжтой. Сайт руу дахин нэвтэрнэ үү.')
        : emailHtml('Өргөдлийн хариу', [['Дэлгүүр', app.store_name], ['Шалтгаан', reason || '—']], undefined,
            'Харамсалтай нь энэ удаад өргөдлийг зөвшөөрөх боломжгүй байна. Асуулт байвал энэ имэйлд хариу бичнэ үү.'),
    );
  }
  return NextResponse.json({ ok: true });
}
