'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/auth';
import { isWhepUrl, useWhep } from '@/lib/whep';

type Recorder = { init: (m: unknown) => Promise<void>; stopRecording: () => void };
type Kit = {
  RealtimeKitClient?: { init: (o: { authToken: string; defaults: { audio: boolean; video: boolean } }) => Promise<unknown> };
  RecordingSDK?: { RealtimeKitRecording: new (o: { autoStart: boolean; autoStop: boolean }) => Recorder };
};

const script = (src: string) => new Promise<void>((ok, bad) => {
  const s = document.createElement('script');
  s.src = src; s.onload = () => ok(); s.onerror = () => bad(new Error(src));
  document.head.appendChild(s);
});

/** The studio reports every 20 seconds; silent this long = the phone is gone, stop paying for the relay. */
const GONE_MS = 4 * 60e3;

export default function RelayClient({ id }: { id: string }) {
  const [src, setSrc] = useState<string>();
  const { videoRef, connected } = useWhep(src);
  const [fit, setFit] = useState<'cover' | 'contain'>('cover');
  const rec = useRef<Recorder | null>(null);
  const over = useRef(false);

  // nothing for the browser to translate
  useEffect(() => { document.documentElement.lang = 'en'; document.documentElement.translate = false; }, []);

  // the live's picture, with sound
  useEffect(() => { if (videoRef.current) videoRef.current.muted = false; }, [videoRef]);

  // follow the live; when it is over, so are we
  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    const look = async () => {
      const { data, error } = await sb.from('live_sessions').select('*').eq('id', id).maybeSingle();
      if (error) return; // a network hiccup must not end the broadcast
      const gone = !data || data.status !== 'live' || Date.now() - Date.parse(data.last_seen_at ?? data.created_at) > GONE_MS;
      if (!gone) { if (isWhepUrl(data.stream_url)) setSrc(data.stream_url); return; }
      over.current = true;
      setSrc(undefined);
      try { rec.current?.stopRecording(); } catch { /* already stopped */ }
    };
    look();
    const t = setInterval(look, 10_000);
    return () => clearInterval(t);
  }, [id]);

  // tell RealtimeKit's recorder to start (only it adds authToken to the address)
  const begun = useRef(false);
  useEffect(() => {
    const authToken = new URLSearchParams(window.location.search).get('authToken');
    if (!authToken || begun.current) return;
    begun.current = true;
    (async () => {
      await script('/relay/realtimekit-2.2.0.js');
      await script('/relay/recording-0.0.4.js');
      const w = window as unknown as Kit;
      const meeting = await w.RealtimeKitClient!.init({ authToken, defaults: { audio: false, video: false } });
      const r = new w.RecordingSDK!.RealtimeKitRecording({ autoStart: true, autoStop: false });
      await r.init(meeting);
      rec.current = r;
      if (over.current) r.stopRecording();
    })().catch((e) => console.error('[relay]', e));
  }, []);

  return (
    <div translate="no" className="notranslate fixed inset-0 z-[9999] bg-black">
      <video
        ref={videoRef} autoPlay playsInline
        onResize={(e) => { const v = e.currentTarget; if (v.videoWidth) setFit(v.videoHeight >= v.videoWidth ? 'cover' : 'contain'); }}
        className={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
      />
      {!connected && <img src="/icons/icon-512.png" alt="" className="absolute inset-0 m-auto w-32 h-32 opacity-80" />}
    </div>
  );
}
