'use client';

import { useEffect, useRef, useState } from 'react';
import { getIceServers } from '@/lib/iceServers';
import { playWithSound } from '@/lib/sound';

/** Cloudflare WebRTC (WHEP) playback URL — used for browser (WHIP) broadcasts */
export function isWhepUrl(url?: string | null): url is string {
  return !!url && /\/webRTC\/play(\b|$|\?)/i.test(url);
}

/**
 * Plays a Cloudflare WHEP stream into a <video>. Connects only while `active` is true
 * (so off-screen cards / feed slides don't hold connections). Retries every 5s until the
 * broadcaster is online.
 */
export function useWhep(src: string | undefined, active = true, onBlocked?: () => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!src || !active) return;
    let pc: RTCPeerConnection | null = null;
    let resource: string | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let destroyed = false;

    function teardown() {
      pc?.close();
      pc = null;
      if (resource) fetch(resource, { method: 'DELETE', keepalive: true }).catch(() => {});
      resource = null;
    }

    function scheduleRetry() {
      if (destroyed || retry) return;
      setConnected(false);
      teardown();
      retry = setTimeout(() => { retry = null; connect(); }, 5000);
    }

    async function connect() {
      if (destroyed) return;
      try {
        const ice = await getIceServers();
        if (destroyed) return;
        const conn = new RTCPeerConnection({ iceServers: ice.servers, bundlePolicy: 'max-bundle' });
        pc = conn;
        conn.addTransceiver('video', { direction: 'recvonly' });
        conn.addTransceiver('audio', { direction: 'recvonly' });
        const ms = new MediaStream();
        conn.ontrack = ev => {
          ms.addTrack(ev.track);
          const v = videoRef.current;
          if (v && v.srcObject !== ms) {
            v.srcObject = ms;
            playWithSound(v, v.muted, onBlocked);
          }
        };
        conn.onconnectionstatechange = () => {
          if (conn.connectionState === 'connected') setConnected(true);
          if (conn.connectionState === 'failed' || conn.connectionState === 'disconnected') scheduleRetry();
        };

        await conn.setLocalDescription(await conn.createOffer());
        await new Promise<void>(resolve => {
          if (conn.iceGatheringState === 'complete') return resolve();
          const t = setTimeout(resolve, ice.turn ? 4000 : 2000);
          conn.addEventListener('icegatheringstatechange', () => {
            if (conn.iceGatheringState === 'complete') { clearTimeout(t); resolve(); }
          });
        });
        if (destroyed) return teardown();

        const res = await fetch(src!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/sdp' },
          body: conn.localDescription!.sdp,
        });
        if (!res.ok) return scheduleRetry(); // broadcaster not online yet
        const loc = res.headers.get('Location');
        if (loc) resource = new URL(loc, src).toString();
        await conn.setRemoteDescription({ type: 'answer', sdp: await res.text() });
      } catch {
        scheduleRetry();
      }
    }

    connect();
    return () => {
      destroyed = true;
      if (retry) clearTimeout(retry);
      teardown();
      setConnected(false);
    };
  }, [src, active, onBlocked]);

  return { videoRef, connected };
}
