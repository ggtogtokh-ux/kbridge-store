import { NextResponse } from 'next/server';
import { adminClient } from '@/lib/liveServer';
import { tick, type EncoderSession } from '@/lib/encoderServer';

export const dynamic = 'force-dynamic';

/**
 * Public: "is anybody's app / OBS live on air?" The phone that films can't tell us itself (its browser is asleep),
 * so visitors' pages trigger this check. Takes no input and looks at each live at most every 15 seconds.
 */
export async function POST() {
  const db = adminClient();
  if (!db) return NextResponse.json({ ok: false }, { status: 500 });
  const { data, error } = await db.from('live_sessions').select('*').eq('source', 'encoder').in('status', ['live', 'upcoming'])
    .gte('created_at', new Date(Date.now() - 12 * 3600e3).toISOString()).limit(20);
  if (error) return NextResponse.json({ ok: false });
  const due = ((data ?? []) as EncoderSession[]).filter((s) => !s.last_seen_at || Date.now() - Date.parse(s.last_seen_at) > 15e3);
  await Promise.all(due.map((s) => tick(db, s).catch((e) => console.error('[pulse]', e))));
  return NextResponse.json({ ok: true, checked: due.length });
}
