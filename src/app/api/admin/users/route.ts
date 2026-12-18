import { NextResponse } from 'next/server';
import { adminClient, requireAdmin } from '@/lib/liveServer';

export const dynamic = 'force-dynamic';
const ROLES = ['buyer', 'seller', 'admin'] as const;
type Role = (typeof ROLES)[number];

type Row = { id: string; email: string; name: string | null; role: Role; created_at: string | null; store: string | null; registered: boolean };

/** GET /api/admin/users?q=&role= — list / search users (admin only). */
export async function GET(req: Request) {
  const db = adminClient();
  if (!db) return NextResponse.json({ error: 'Supabase config' }, { status: 500 });
  const admin = await requireAdmin(req, db);
  if ('error' in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });

  const url = new URL(req.url);
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
  const roleFilter = url.searchParams.get('role');

  // All sign-ins (auth.users) — includes people who never got a profile row
  const authUsers: { id: string; email: string; created_at: string; name: string | null }[] = [];
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    for (const u of data.users) {
      authUsers.push({
        id: u.id,
        email: u.email ?? '',
        created_at: u.created_at,
        name: (u.user_metadata?.full_name as string | undefined) ?? (u.user_metadata?.name as string | undefined) ?? null,
      });
    }
    if (data.users.length < 1000) break;
  }

  const [{ data: profiles }, { data: stores }] = await Promise.all([
    db.from('profiles').select('id, role'),
    db.from('stores').select('owner_id, name'),
  ]);
  const roleOf = new Map((profiles ?? []).map((p: { id: string; role: Role }) => [p.id, p.role]));
  const storeOf = new Map((stores ?? []).map((s: { owner_id: string; name: string }) => [s.owner_id, s.name]));

  let rows: Row[] = authUsers.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    role: roleOf.get(u.id) ?? 'buyer',
    created_at: u.created_at,
    store: storeOf.get(u.id) ?? null,
    registered: true,
  }));
  if (q) rows = rows.filter((r) => r.email.toLowerCase().includes(q) || (r.name ?? '').toLowerCase().includes(q) || (r.store ?? '').toLowerCase().includes(q));
  if (roleFilter && ROLES.includes(roleFilter as Role)) rows = rows.filter((r) => r.role === roleFilter);

  const rank: Record<Role, number> = { admin: 0, seller: 1, buyer: 2 };
  rows.sort((a, b) => rank[a.role] - rank[b.role] || (b.created_at ?? '').localeCompare(a.created_at ?? ''));
  const counts = { all: authUsers.length, seller: 0, admin: 0, buyer: 0 };
  authUsers.forEach((u) => { counts[(roleOf.get(u.id) ?? 'buyer') as Role]++; });

  return NextResponse.json({ users: rows.slice(0, 200), counts });
}

/** POST /api/admin/users { userId, role } — change a user's role (admin only). */
export async function POST(req: Request) {
  const db = adminClient();
  if (!db) return NextResponse.json({ error: 'Supabase config' }, { status: 500 });
  const admin = await requireAdmin(req, db);
  if ('error' in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });

  const { userId, role } = await req.json().catch(() => ({} as { userId?: string; role?: string }));
  if (!userId || !ROLES.includes(role as Role)) return NextResponse.json({ error: 'userId / role' }, { status: 400 });
  if (userId === admin.userId && role !== 'admin') {
    return NextResponse.json({ error: 'self-demote' }, { status: 400 });
  }

  const { data: u, error: ue } = await db.auth.admin.getUserById(userId);
  if (ue || !u?.user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const { error } = await db.from('profiles').upsert(
    { id: userId, email: u.user.email, role },
    { onConflict: 'id' },
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, role });
}
