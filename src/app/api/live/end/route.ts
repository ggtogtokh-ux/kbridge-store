import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  const { sessionId, cfInputId } = await req.json();

  const CF_ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
  const CF_TOKEN = process.env.CLOUDFLARE_API_TOKEN;

  // Close Cloudflare live input
  if (CF_ACCOUNT && CF_TOKEN && cfInputId) {
    await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/stream/live_inputs/${cfInputId}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${CF_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ meta: { name: 'ended' } }),
      }
    );
  }

  // Update Supabase session status
  if (sessionId) {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    await supabase
      .from('live_sessions')
      .update({ status: 'replay', ended_at: new Date().toISOString() })
      .eq('id', sessionId);
  }

  return NextResponse.json({ ok: true });
}
