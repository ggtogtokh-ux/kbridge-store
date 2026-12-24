import { NextResponse } from 'next/server';
import { adminClient, requireSeller } from '@/lib/liveServer';
import { PLATFORM, PLATFORMS, type Platform } from '@/lib/channels';

export const dynamic = 'force-dynamic';

async function guard(req: Request) {
  const db = adminClient();
  if (!db) return { res: NextResponse.json({ error: 'config' }, { status: 500 }) };
  const seller = await requireSeller(req, db);
  if ('error' in seller) return { res: NextResponse.json({ error: seller.error }, { status: seller.status }) };
  if (!seller.storeId) return { res: NextResponse.json({ error: 'no store' }, { status: 403 }) };
  return { db, storeId: seller.storeId };
}
const hint = (k: string) => `••••${k.slice(-4)}`;

/** The store's channels. The stream key never leaves the server again after it is saved. */
export async function GET(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const { data, error } = await g.db.from('live_channels').select('*').eq('store_id', g.storeId).order('created_at');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ channels: (data ?? []).map(({ id, platform, name, server_url, stream_key, updated_at }) => ({ id, platform, name, server_url, key_hint: hint(stream_key), updated_at })) });
}

/** Add a channel, or give an existing one (id) a new key. */
export async function POST(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const b = await req.json().catch(() => ({}));
  const platform = b.platform as Platform;
  if (!PLATFORMS.includes(platform)) return NextResponse.json({ error: 'platform' }, { status: 400 });
  let server = String(b.server ?? '').trim() || PLATFORM[platform].server;
  let key = String(b.key ?? '').trim();
  // some tools show one long address: split it at the last "/"
  if (!key && /^rtmps?:\/\/[^/]+\/.+\/.+/.test(server)) { const i = server.lastIndexOf('/'); key = server.slice(i + 1); server = server.slice(0, i + 1); }
  if (!/^rtmps?:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(server) || server.length > 500) return NextResponse.json({ error: 'server' }, { status: 400 });
  if (key.length < 4 || key.length > 500 || /\s/.test(key)) return NextResponse.json({ error: 'key' }, { status: 400 });
  const row = { store_id: g.storeId, platform, name: String(b.name ?? '').trim().slice(0, 60) || null, server_url: server, stream_key: key, updated_at: new Date().toISOString() };
  if (typeof b.id === 'string') {
    const { data, error } = await g.db.from('live_channels').update(row).eq('id', b.id).eq('store_id', g.storeId).select('id');
    if (error || !data?.length) return NextResponse.json({ error: error?.message ?? 'not found' }, { status: error ? 500 : 404 });
    return NextResponse.json({ id: b.id });
  }
  const { count } = await g.db.from('live_channels').select('id', { count: 'exact', head: true }).eq('store_id', g.storeId);
  if ((count ?? 0) >= 10) return NextResponse.json({ error: 'limit' }, { status: 400 });
  const { data, error } = await g.db.from('live_channels').insert(row).select('id').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id });
}

export async function DELETE(req: Request) {
  const g = await guard(req);
  if ('res' in g) return g.res;
  const { id } = await req.json().catch(() => ({}));
  const { error } = await g.db.from('live_channels').delete().eq('id', String(id)).eq('store_id', g.storeId);
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true });
}
