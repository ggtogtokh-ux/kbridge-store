import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// POST — add simulcast output (YouTube/Facebook/TikTok)
export async function POST(req: Request) {
  const { cfInputId, platform, rtmpUrl, streamKey } = await req.json();

  const CF_ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
  const CF_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
  if (!CF_ACCOUNT || !CF_TOKEN || !cfInputId) {
    return NextResponse.json({ error: 'Тохиргоо байхгүй' }, { status: 400 });
  }

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/stream/live_inputs/${cfInputId}/outputs`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${CF_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: rtmpUrl, streamKey, enabled: true }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    console.error('[simulcast] CF error:', err);
    return NextResponse.json({ error: 'Simulcast нэмэхэд алдаа гарлаа' }, { status: 500 });
  }

  const { result } = await res.json();
  return NextResponse.json({ outputId: result.uid, platform });
}

// DELETE — remove simulcast output
export async function DELETE(req: Request) {
  const { cfInputId, outputId } = await req.json();

  const CF_ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
  const CF_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
  if (!CF_ACCOUNT || !CF_TOKEN) return NextResponse.json({ error: 'Тохиргоо байхгүй' }, { status: 400 });

  await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/stream/live_inputs/${cfInputId}/outputs/${outputId}`,
    { method: 'DELETE', headers: { Authorization: `Bearer ${CF_TOKEN}` } }
  );

  return NextResponse.json({ ok: true });
}

// GET — list outputs for a live input (from Supabase cf_input_id)
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const cfInputId = searchParams.get('cfInputId');

  const CF_ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
  const CF_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
  if (!CF_ACCOUNT || !CF_TOKEN || !cfInputId) return NextResponse.json({ outputs: [] });

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/stream/live_inputs/${cfInputId}/outputs`,
    { headers: { Authorization: `Bearer ${CF_TOKEN}` } }
  );

  if (!res.ok) return NextResponse.json({ outputs: [] });
  const { result } = await res.json();
  return NextResponse.json({ outputs: result ?? [] });
}
