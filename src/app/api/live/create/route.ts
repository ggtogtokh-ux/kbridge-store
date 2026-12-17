import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  const { title, titleKo, productIds } = await req.json();

  const CF_ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
  const CF_TOKEN = process.env.CLOUDFLARE_API_TOKEN;

  if (!CF_ACCOUNT || !CF_TOKEN) {
    return NextResponse.json({ error: 'Cloudflare тохиргоо байхгүй байна' }, { status: 500 });
  }

  // Create Cloudflare Stream live input
  const cfRes = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/stream/live_inputs`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${CF_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        meta: { name: title },
        recording: { mode: 'automatic', requireSignedURLs: false },
        deleteRecordingAfterDays: 30,
      }),
    }
  );

  if (!cfRes.ok) {
    const err = await cfRes.text();
    console.error('[live/create] Cloudflare error:', err);
    return NextResponse.json({ error: 'Cloudflare лайв үүсгэхэд алдаа гарлаа' }, { status: 500 });
  }

  const { result } = await cfRes.json();

  // Save to Supabase using service role (bypass RLS)
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data, error } = await supabase
    .from('live_sessions')
    .insert({
      title,
      title_ko: titleKo || null,
      status: 'live',
      stream_url: result.playback.hls,
      cf_input_id: result.uid,
      product_ids: productIds ?? [],
    })
    .select('id')
    .single();

  if (error) {
    console.error('[live/create] Supabase error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    sessionId: data.id,
    // WHIP endpoint — stream key embedded in URL, no extra auth needed
    whipUrl: result.webRTC.url,
    playbackUrl: result.playback.hls,
    // For OBS fallback
    rtmpsUrl: result.rtmps.url,
    rtmpsKey: result.rtmps.streamKey,
  });
}
