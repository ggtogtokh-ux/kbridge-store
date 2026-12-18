'use client';

const FALLBACK: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }];
let cache: { at: number; servers: RTCIceServer[]; turn: boolean } | null = null;

/** ICE servers (STUN + Cloudflare TURN when configured). Cached for 1 hour. */
export async function getIceServers(): Promise<{ servers: RTCIceServer[]; turn: boolean }> {
  if (cache && Date.now() - cache.at < 3600_000) return cache;
  try {
    const res = await fetch('/api/live/ice', { cache: 'no-store' });
    const j = await res.json();
    cache = { at: Date.now(), servers: j.iceServers?.length ? j.iceServers : FALLBACK, turn: !!j.turn };
  } catch {
    cache = { at: Date.now(), servers: FALLBACK, turn: false };
  }
  return cache;
}
