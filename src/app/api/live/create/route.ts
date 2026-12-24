import { NextResponse } from 'next/server';
import { closeEncoder, endedRow, type EncoderSession } from '@/lib/encoderServer';
import { stopRelay } from '@/lib/relayServer';
import { adminClient, cfConfig, cfErrorMessage, requireSeller } from '@/lib/liveServer';

export async function POST(req: Request) {
  let body: { title?: string; titleKo?: string; productIds?: string[] };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Буруу хүсэлт' }, { status: 400 }); }
  const title = body.title?.trim();
  if (!title) return NextResponse.json({ error: 'Гарчиг оруулна уу' }, { status: 400 });

  const cf = cfConfig();
  if (!cf) return NextResponse.json({ error: 'Cloudflare тохиргоо (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN) байхгүй байна' }, { status: 500 });

  const db = adminClient();
  if (!db) return NextResponse.json({ error: 'Supabase тохиргоо (SUPABASE_SERVICE_ROLE_KEY) байхгүй байна' }, { status: 500 });

  const seller = await requireSeller(req, db);
  if ('error' in seller) return NextResponse.json({ error: seller.error }, { status: seller.status });

  // 0. One live per store: end this store's previous lives that were never closed
  if (seller.storeId) {
    await stopRelay(db, cf, seller.storeId);
    const { data: all } = await db.from('live_sessions').select('*').eq('store_id', seller.storeId).in('status', ['live', 'upcoming']);
    for (const row of (all ?? []).filter((r) => r.source === 'encoder') as EncoderSession[]) {
      await closeEncoder(cf, row);
      if (row.signal_at) await db.from('live_sessions').update(endedRow(row)).eq('id', row.id);
      else await db.from('live_sessions').delete().eq('id', row.id);
    }
    const stale = (all ?? []).filter((r) => r.source !== 'encoder');
    for (const row of stale) {
      if (row.cf_input_id) {
        await fetch(`${cf.base}/${row.cf_input_id}`, {
          method: 'PUT', headers: cf.headers,
          body: JSON.stringify({ enabled: false, meta: { name: `${row.title ?? 'live'} (ended)` } }),
        }).catch(() => {});
      }
    }
    const never = stale.filter((r) => r.status === 'upcoming').map((r) => r.id); // prepared, never started
    if (never.length) await db.from('live_sessions').delete().in('id', never);
    if (stale.length > never.length) {
      await db.from('live_sessions').update({ status: 'replay', ended_at: new Date().toISOString() })
        .in('id', stale.filter((r) => r.status === 'live').map((r) => r.id));
    }
  }

  // 1. Create Cloudflare Stream live input
  let result: {
    uid: string;
    webRTC?: { url: string };
    webRTCPlayback?: { url: string };
    rtmps?: { url: string; streamKey: string };
  };
  try {
    const cfRes = await fetch(cf.base, {
      method: 'POST',
      headers: cf.headers,
      body: JSON.stringify({
        meta: { name: title },
        recording: { mode: 'automatic', requireSignedURLs: false },
        deleteRecordingAfterDays: 30,
      }),
    });
    const text = await cfRes.text();
    if (!cfRes.ok) {
      console.error('[live/create] Cloudflare error:', text);
      return NextResponse.json({ error: `Cloudflare лайв үүсгэхэд алдаа гарлаа (${cfRes.status}: ${cfErrorMessage(text)})` }, { status: 502 });
    }
    result = JSON.parse(text).result;
  } catch (e) {
    console.error('[live/create] Cloudflare fetch failed:', e);
    return NextResponse.json({ error: 'Cloudflare-тай холбогдож чадсангүй' }, { status: 502 });
  }

  if (!result?.webRTC?.url || !result?.webRTCPlayback?.url) {
    return NextResponse.json({ error: 'Cloudflare WebRTC (WHIP/WHEP) хаяг ирсэнгүй. Stream дээр WebRTC идэвхтэй эсэхийг шалгана уу' }, { status: 502 });
  }

  // Browser (WHIP) broadcasts can ONLY be watched over WebRTC (WHEP) — Cloudflare does not
  // produce HLS for WebRTC inputs. So the viewer URL is the WHEP playback URL.
  const row: Record<string, unknown> = {
    title,
    title_ko: body.titleKo?.trim() || null,
    // public only when the picture really starts (first heartbeat); until then the link says "starts soon"
    status: 'upcoming',
    stream_url: result.webRTCPlayback.url,
    cf_input_id: result.uid,
    product_ids: Array.isArray(body.productIds) ? body.productIds : [],
    store_id: seller.storeId,
  };

  // 2. Save session. If an older DB is missing optional columns, retry without them.
  let { data, error } = await db.from('live_sessions').insert(row).select('id').single();
  for (let i = 0; error && i < 3; i++) {
    const missing = error.message.match(/'([a-z_]+)' column/)?.[1];
    if (!missing || !(missing in row) || missing === 'title' || missing === 'stream_url') break;
    console.warn(`[live/create] column ${missing} missing — run supabase_live_fix.sql`);
    delete row[missing];
    ({ data, error } = await db.from('live_sessions').insert(row).select('id').single());
  }

  if (error || !data) {
    console.error('[live/create] Supabase error:', error);
    // Don't leave an orphan Cloudflare input behind
    await fetch(`${cf.base}/${result.uid}`, { method: 'DELETE', headers: cf.headers }).catch(() => {});
    return NextResponse.json({ error: `Лайв хадгалахад алдаа: ${error?.message ?? 'тодорхойгүй'}` }, { status: 500 });
  }

  return NextResponse.json({
    sessionId: data.id,
    cfInputId: result.uid,
    whipUrl: result.webRTC.url,
    playbackUrl: result.webRTCPlayback.url,
    // OBS fallback (RTMPS) — note: RTMPS input is played over HLS, not WHEP
    rtmpsUrl: result.rtmps?.url ?? '',
    rtmpsKey: result.rtmps?.streamKey ?? '',
  });
}
