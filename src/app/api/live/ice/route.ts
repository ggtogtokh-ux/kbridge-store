import { NextResponse } from 'next/server';

// Returns ICE servers for WebRTC (publisher + viewers).
// With Cloudflare TURN configured, media can flow over TCP/TLS :443 — needed on mobile
// networks and Wi-Fi that block UDP. Without it, only STUN is used.
//   CLOUDFLARE_TURN_KEY_ID        — TURN key ID   (Cloudflare dashboard → Realtime → TURN Server)
//   CLOUDFLARE_TURN_KEY_API_TOKEN — that key's API token
export const dynamic = 'force-dynamic';

const STUN: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }];

export async function GET() {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID;
  const keyToken = process.env.CLOUDFLARE_TURN_KEY_API_TOKEN;
  if (!keyId || !keyToken) return NextResponse.json({ iceServers: STUN, turn: false });

  try {
    const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${keyToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 86400 }),
      cache: 'no-store',
    });
    if (!res.ok) {
      console.error('[live/ice] TURN error:', res.status, await res.text());
      return NextResponse.json({ iceServers: STUN, turn: false });
    }
    const data = await res.json();
    const servers: RTCIceServer[] = Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers];
    return NextResponse.json({ iceServers: servers, turn: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[live/ice] TURN fetch failed:', e);
    return NextResponse.json({ iceServers: STUN, turn: false });
  }
}
