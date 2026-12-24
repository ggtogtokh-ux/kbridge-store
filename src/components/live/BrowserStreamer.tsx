'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, SwitchCamera, X, Eye, Share2, AlertCircle, RefreshCw, Send, Save, EyeOff, Trash2, Play, Globe } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/tx';
import ShareLive from './ShareLive';
import RelaySheet, { useRelay } from '@/components/multilive/RelaySheet';
import { LiveRecorder } from '@/lib/liveRecorder';
import { uploadRecording } from '@/lib/uploadRecording';
import { getIceServers } from '@/lib/iceServers';
import { supabase } from '@/lib/auth';

type Status = 'idle' | 'connecting' | 'live' | 'error';
type Facing = 'user' | 'environment';
type ChatMsg = { id: number; key?: string; user: string; text: string; kind?: string };

type Props = {
  whipUrl: string;
  sessionId?: string;
  title?: string;
  storeId?: string | null;
  /** Called when the broadcaster ends the live (after confirmation) */
  onEnd?: () => void;
};

function videoConstraints(facing: Facing): MediaTrackConstraints {
  // Constraints are in the camera sensor's (landscape) orientation. Asking for portrait
  // sizes makes iPhones pick a cropped/zoomed mode, so request the native 16:9 mode —
  // the browser rotates frames to match how the phone is held.
  return { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } };
}

/** Short "cha-ching" so the seller notices a purchase while talking on camera. */
export function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.start(t); o.stop(t + 0.3);
    });
    setTimeout(() => ctx.close(), 800);
    navigator.vibrate?.(120);
  } catch { /* audio not available */ }
}

/** Full-screen, Instagram/TikTok-style broadcaster studio (WHIP → Cloudflare Stream). */
export default function BrowserStreamer({ whipUrl, sessionId, title, storeId, onEnd }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const resourceRef = useRef<string | null>(null);
  const chatBoxRef = useRef<HTMLDivElement>(null);
  const msgId = useRef(1);

  const [status, setStatus] = useState<Status>('idle');
  const [videoOn, setVideoOn] = useState(true);
  const [audioOn, setAudioOn] = useState(true);
  const [facing, setFacing] = useState<Facing>('user');
  const [error, setError] = useState('');
  const [camReady, setCamReady] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [viewers, setViewers] = useState(0);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [sharing, setSharing] = useState(false);
  const [channels, setChannels] = useState(false);
  const relay = useRelay(sessionId, storeId, status === 'live');
  const [fit, setFit] = useState<'cover' | 'contain'>('cover');
  const [zoom, setZoom] = useState<{ min: number; max: number; value: number } | null>(null);
  const [reply, setReply] = useState('');
  const replyRef = useRef<HTMLInputElement>(null);
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);
  const { user } = useAuth();
  const x = useT();
  const S = x.studio;
  const R = x.rec;
  const recRef = useRef<LiveRecorder | null>(null);
  const [recBytes, setRecBytes] = useState(0);
  const [endPhase, setEndPhase] = useState<null | 'ask' | 'uploading' | 'failed' | 'done'>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [endErr, setEndErr] = useState('');
  const [savedReplay, setSavedReplay] = useState(false);
  const blobRef = useRef<Blob | null>(null);
  const hostName = user?.name ?? 'Host';

  /* ── camera ── */
  useEffect(() => {
    initCamera('user');
    return () => cleanup();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function initCamera(face: Facing = facing) {
    setError('');
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setError(S.https);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(S.noSupport);
      return;
    }
    if (streamRef.current) { setCamReady(true); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints(face),
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = s;
      if (videoRef.current) videoRef.current.srcObject = s;
      readZoom(s.getVideoTracks()[0]);
      setCamReady(true);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      setError(
        name === 'NotAllowedError' ? S.denied
        : name === 'NotFoundError' ? S.notFound
        : name === 'NotReadableError' ? S.busy
        : S.camFail
      );
    }
  }

  async function flipCamera() {
    const next: Facing = facing === 'user' ? 'environment' : 'user';
    const s = streamRef.current;
    if (!s) return;
    try {
      const fresh = await navigator.mediaDevices.getUserMedia({ video: videoConstraints(next), audio: false });
      const newTrack = fresh.getVideoTracks()[0];
      newTrack.enabled = videoOn;
      const old = s.getVideoTracks()[0];
      // swap the track on the live connection without renegotiating
      const sender = pcRef.current?.getSenders().find((x) => x.track?.kind === 'video');
      if (sender) await sender.replaceTrack(newTrack);
      if (old) { s.removeTrack(old); old.stop(); }
      s.addTrack(newTrack);
      if (videoRef.current) videoRef.current.srcObject = s;
      readZoom(newTrack);
      setFacing(next);
    } catch {
      setError(S.flipFail);
    }
  }

  /** Show the camera's real framing: fill the screen only when the frame is portrait. */
  function updateFit() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setFit(v.videoHeight >= v.videoWidth ? 'cover' : 'contain');
  }

  function readZoom(track?: MediaStreamTrack) {
    const caps = (track?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { zoom?: { min: number; max: number } };
    const settings = (track?.getSettings?.() ?? {}) as MediaTrackSettings & { zoom?: number };
    if (caps.zoom && caps.zoom.max > caps.zoom.min) {
      setZoom({ min: caps.zoom.min, max: caps.zoom.max, value: settings.zoom ?? caps.zoom.min });
    } else {
      setZoom(null);
    }
  }

  async function setZoomLevel(value: number) {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !zoom) return;
    const v = Math.min(zoom.max, Math.max(zoom.min, value));
    try {
      await track.applyConstraints({ advanced: [{ zoom: v } as MediaTrackConstraintSet] });
      setZoom({ ...zoom, value: v });
    } catch { /* not supported */ }
  }

  /* ── WHIP ── */
  function closePeer() {
    pcRef.current?.close();
    pcRef.current = null;
    const resource = resourceRef.current;
    resourceRef.current = null;
    if (resource) fetch(resource, { method: 'DELETE', keepalive: true }).catch(() => {});
  }

  function cleanup() {
    closePeer();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  async function startStreaming() {
    if (!streamRef.current) { await initCamera(); if (!streamRef.current) return; }
    closePeer();
    setStatus('connecting');
    setError('');

    const ice = await getIceServers();
    const pc = new RTCPeerConnection({ iceServers: ice.servers, bundlePolicy: 'max-bundle' });
    pcRef.current = pc;

    const candTypes = new Set<string>();
    pc.addEventListener('icecandidate', (ev) => {
      const c = ev.candidate;
      if (c) candTypes.add(`${c.type ?? '?'}/${(c.protocol ?? '?').toLowerCase()}`);
    });
    const failMsg = () => {
      const hasUdp = [...candTypes].some((t) => t.endsWith('/udp'));
      const diag = candTypes.size ? [...candTypes].join(', ') : 'no candidates';
      if (!hasUdp) return S.udpBlocked(diag);
      if (!ice.turn) return S.noTurn(diag);
      return S.switchNet(diag);
    };

    try {
      streamRef.current.getTracks().forEach((track) => {
        pc.addTransceiver(track, { direction: 'sendonly', streams: [streamRef.current!] });
      });

      await pc.setLocalDescription(await pc.createOffer());
      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === 'complete') { resolve(); return; }
        const t = setTimeout(resolve, ice.turn ? 4000 : 2000);
        pc.addEventListener('icegatheringstatechange', () => {
          if (pc.iceGatheringState === 'complete') { clearTimeout(t); resolve(); }
        });
      });

      let res: Response;
      try {
        res = await fetch(whipUrl, { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: pc.localDescription!.sdp });
      } catch {
        throw new Error(S.netFail);
      }
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        if (res.status === 409) throw new Error(S.dup);
        if (res.status === 401 || res.status === 403 || res.status === 404) throw new Error(S.badLink);
        throw new Error(`Cloudflare (${res.status}) ${text.slice(0, 120)}`);
      }
      const location = res.headers.get('Location');
      if (location) resourceRef.current = new URL(location, whipUrl).toString();
      await pc.setRemoteDescription({ type: 'answer', sdp: await res.text() });

      await new Promise<void>((resolve, reject) => {
        if (pc.connectionState === 'connected') { resolve(); return; }
        const timer = setTimeout(() => reject(new Error(failMsg())), 20000);
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') { clearTimeout(timer); resolve(); }
          else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') { clearTimeout(timer); reject(new Error(failMsg())); }
        };
      });

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') {
          closePeer();
          setStatus('error');
          setError(S.dropped);
        }
      };

      setStatus('live');
      setStartedAt((t) => t ?? Date.now());
    } catch (e) {
      closePeer();
      setError(e instanceof Error ? e.message : 'Error');
      setStatus('error');
    }
  }

  const viewersRef = useRef(0);
  useEffect(() => { viewersRef.current = viewers; }, [viewers]);

  /* ── heartbeat: tells viewers this live is really on air ── */
  useEffect(() => {
    if (status !== 'live' || !sessionId || !supabase) return;
    const sb = supabase;
    const ping = async () => {
      const token = (await sb.auth.getSession()).data.session?.access_token;
      fetch('/api/live/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ sessionId, viewers: viewersRef.current }),
        keepalive: true,
      }).catch(() => {});
    };
    ping();
    const id = setInterval(ping, 20000);
    return () => clearInterval(id);
  }, [status, sessionId]);

  /* ── recording (browser side; Cloudflare doesn't record WebRTC lives) ── */
  useEffect(() => {
    if (status !== 'live' || !videoRef.current) return;
    if (!recRef.current) recRef.current = new LiveRecorder(sessionId ?? 'local', title);
    const rec = recRef.current;
    if (!rec.active) rec.start(videoRef.current, streamRef.current?.getAudioTracks()[0] ?? null, false);
    const id = setInterval(() => setRecBytes(rec.bytes), 5000);
    return () => clearInterval(id);
  }, [status]);

  // don't let the tab close while a recording is being saved
  useEffect(() => {
    if (endPhase !== 'uploading') return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [endPhase]);

  /* ── timer ── */
  useEffect(() => {
    if (status !== 'live') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [status]);

  /* ── viewers + chat (read only, broadcaster is not counted) ── */
  useEffect(() => {
    if (!supabase || !sessionId) return;
    const sb = supabase;
    sb.from('live_chat_messages')
      .select('id, user_name, text, kind')
      .eq('live_id', sessionId)
      .neq('kind', 'hidden')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data?.length) setMsgs(data.reverse().map((r) => ({ id: msgId.current++, key: r.id as string, user: r.user_name as string, text: r.text as string, kind: r.kind as string })));
      });
    const ch = sb
      .channel(`live-room-${sessionId}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        setMsgs((m) => [...m.slice(-60), { id: msgId.current++, user: payload.userName as string, key: payload.key as string | undefined, text: String(payload.text ?? '').slice(0, 300) }]);
      })
      .on('broadcast', { event: 'activity' }, ({ payload }) => {
        const kind = payload.kind === 'order' ? 'order' : 'cart';
        setMsgs((m) => [...m.slice(-60), { id: msgId.current++, user: String(payload.name ?? '**'), text: '', kind: kind === 'order' ? 'buy' : 'cart' }]);
        if (kind === 'order') beep();
      })
      .on('presence', { event: 'sync' }, () => setViewers(Object.keys(ch.presenceState()).length))
      .subscribe();
    channelRef.current = ch;
    return () => { ch.unsubscribe(); channelRef.current = null; };
  }, [sessionId]);

  useEffect(() => {
    chatBoxRef.current?.scrollTo({ top: chatBoxRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs]);

  /* ── host reply ── */
  function sendReply() {
    const text = reply.trim();
    if (!text || !sessionId) return;
    setReply('');
    const key = crypto.randomUUID();
    setMsgs((m) => [...m.slice(-60), { id: msgId.current++, key, user: hostName, text, kind: 'host' }]);
    // viewers get it from the database, which checks that this really is the store
    supabase?.from('live_chat_messages').insert({ id: key, live_id: sessionId, user_name: hostName, user_key: user?.id ?? 'host', text, kind: 'host' })
      .then(({ error }) => { if (error) { console.warn('[reply]', error.message); setMsgs((m) => m.filter((v) => v.key !== key)); setReply(text); } });
  }
  function hideMsg(m: ChatMsg) {
    if (!supabase || !m.key) return;
    supabase.rpc('hide_chat', { p_id: m.key }).then(({ error }) => { if (error) console.warn('[hide]', error.message); else setMsgs((l) => l.filter((v) => v.key !== m.key)); });
  }
  function replyTo(name: string) {
    setReply(`@${name} `);
    replyRef.current?.focus();
  }

  /* ── controls ── */
  function toggleVideo() {
    streamRef.current?.getVideoTracks().forEach((t) => { t.enabled = !videoOn; });
    setVideoOn((v) => !v);
  }
  function toggleAudio() {
    streamRef.current?.getAudioTracks().forEach((t) => { t.enabled = !audioOn; });
    setAudioOn((a) => !a);
  }
  async function authHeaders(): Promise<Record<string, string>> {
    const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
    return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  }

  async function endOnServer(action: 'save' | 'discard' | 'delete') {
    if (!sessionId) return;
    await fetch('/api/live/end', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ sessionId, action }) }).catch(() => {});
  }

  function close() {
    cleanup();
    setStatus('idle');
    onEnd?.();
  }

  function end() {
    // never went on air → just remove the empty session
    if (!startedAt && status !== 'live') {
      recRef.current?.discard();
      endOnServer('delete');
      close();
      return;
    }
    setEndErr('');
    setEndPhase('ask');
  }

  async function uploadAndSave() {
    const blob = blobRef.current;
    if (!blob || !sessionId) { await endOnServer('save'); setEndPhase('done'); return; }
    setEndPhase('uploading'); setUploadPct(0); setEndErr('');
    try {
      await uploadRecording(sessionId, blob, title, setUploadPct);
      await recRef.current?.clear();
      blobRef.current = null;
      setSavedReplay(true);
      setEndPhase('done');
    } catch (e) {
      setEndErr(e instanceof Error ? e.message : String(e));
      setEndPhase('failed');
    }
  }

  async function finish(action: 'save' | 'discard' | 'delete') {
    if (action === 'delete' && !confirm(R.delConfirm)) return;
    // stop broadcasting first so viewers see the end immediately
    closePeer();
    setStatus('idle');
    if (action === 'save') {
      blobRef.current = recRef.current ? await recRef.current.stop() : null;
      await uploadAndSave();
      return;
    }
    recRef.current?.discard();
    await endOnServer(action);
    close();
  }

  /* ── keep the screen on, and pick the camera up again after another app was open (sharing, a call) ── */
  const back = useRef(async () => {});
  useEffect(() => {
    back.current = async () => {
      const s = streamRef.current;
      if (!s || !startedAt || endPhase) return;
      if (s.getTracks().some((t) => t.readyState === 'ended')) {
        try {
          const fresh = await navigator.mediaDevices.getUserMedia({ video: videoConstraints(facing), audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
          for (const t of fresh.getTracks()) {
            t.enabled = t.kind === 'video' ? videoOn : audioOn;
            await pcRef.current?.getSenders().find((v) => v.track?.kind === t.kind)?.replaceTrack(t);
            s.getTracks().filter((o) => o.kind === t.kind).forEach((o) => { s.removeTrack(o); o.stop(); });
            s.addTrack(t);
          }
        } catch { setError(S.camFail); return; }
      }
      if (videoRef.current) { videoRef.current.srcObject = s; videoRef.current.play().catch(() => {}); }
      if (status === 'error' || pcRef.current?.connectionState === 'failed') startStreaming(); // the connection was lost meanwhile
    };
  });
  useEffect(() => {
    if (status !== 'live') return;
    let lock: { release: () => Promise<void> } | null = null, gone = false;
    const hold = async () => {
      try {
        const l = await navigator.wakeLock?.request('screen');
        if (gone) l?.release(); else lock = l ?? null;
      } catch { /* not supported / battery saver */ }
    };
    hold();
    const vis = () => { if (document.visibilityState === 'visible') hold(); };
    document.addEventListener('visibilitychange', vis);
    return () => { gone = true; document.removeEventListener('visibilitychange', vis); lock?.release().catch(() => {}); };
  }, [status]);
  useEffect(() => {
    const vis = () => { if (document.visibilityState === 'visible') back.current(); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []);

  // lock page scroll while the studio is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const elapsed = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  const hh = Math.floor(elapsed / 3600);
  const clock = `${hh ? `${hh}:` : ''}${String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const ctrl = 'w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md transition-colors active:scale-90';

  return (
    <div className="fixed inset-0 z-[100] bg-black text-ivory flex items-center justify-center" style={{ height: '100dvh' }}>
      {/* 9:16 stage — full screen on phones, centered column on desktop */}
      <div className="relative h-full w-full sm:w-auto sm:aspect-[9/16] overflow-hidden bg-ink">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          onLoadedMetadata={updateFit}
          onResize={updateFit}
          className={`absolute inset-0 w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
          style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }}
        />
        {!videoOn && (
          <div className="absolute inset-0 bg-ink flex flex-col items-center justify-center gap-2 text-ivory/50">
            <VideoOff size={34} /> <span className="text-xs">{S.camOff}</span>
          </div>
        )}
        {!camReady && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
            <p className="text-ivory/60 text-xs">{S.camOn}</p>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-[50%] bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />

        {/* top bar */}
        <div className="absolute top-0 inset-x-0 pt-[max(env(safe-area-inset-top),12px)] px-3 flex items-center gap-2">
          {status === 'live' ? (
            <>
              <span className="flex items-center gap-1.5 bg-live rounded px-2.5 py-1 text-[11px] font-bold tracking-[0.15em]">
                <span className="w-1.5 h-1.5 rounded-full bg-ivory animate-pulse" /> LIVE
              </span>
              <span className="bg-black/40 backdrop-blur-md rounded px-2 py-1 text-[12px] tabular-nums">{clock}</span>
              {recBytes > 0 && (
                <span className="flex items-center gap-1 bg-black/40 backdrop-blur-md rounded px-2 py-1 text-[11px] tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-live" /> {R.recording} {R.size((recBytes / 1048576).toFixed(0))}
                </span>
              )}
              <span className="flex items-center gap-1 bg-black/40 backdrop-blur-md rounded px-2 py-1 text-[12px] tabular-nums">
                <Eye size={13} /> {viewers}
              </span>
            </>
          ) : (
            <span className="bg-black/40 backdrop-blur-md rounded-full px-3 py-1.5 text-[12px] truncate max-w-[60%]">{title || 'Live'}</span>
          )}
          <div className="flex-1" />
          {sessionId && (
            <button onClick={() => setSharing(true)} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center" aria-label={x.share.title}>
              <Share2 size={17} />
            </button>
          )}
          <button onClick={end} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {/* status / errors */}
        {status === 'connecting' && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-3">
            <div className="w-10 h-10 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
            <p className="text-sm tracking-wide">{S.connecting}</p>
          </div>
        )}
        {error && (
          <div className="absolute top-[calc(max(env(safe-area-inset-top),12px)+56px)] inset-x-3 bg-black/70 backdrop-blur-md border border-live/40 rounded-xl p-3 text-[12.5px] leading-relaxed flex gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5 text-live" />
            <span className="flex-1">{error}</span>
          </div>
        )}

        {/* chat feed */}
        {status === 'live' && (
          <div
            ref={chatBoxRef}
            className="absolute left-3 right-16 bottom-[calc(env(safe-area-inset-bottom)+168px)] max-h-[30vh] overflow-y-auto no-scrollbar space-y-1.5 [mask-image:linear-gradient(to_bottom,transparent,black_25%)] pt-6"
          >
            {msgs.length === 0 && (
              <p className="inline-block bg-black/35 backdrop-blur-sm rounded-2xl px-3 py-1.5 text-[12.5px] text-ivory/70">{S.chatEmpty}</p>
            )}
            {msgs.map((m) => (
              <div key={m.id} className="fade-up">
                {m.kind === 'order' ? (
                  <p className="inline-block bg-gold/90 text-ink rounded-2xl px-3 py-1.5 text-[13px] font-medium">🛍 {S.ordered(m.user, m.text)}</p>
                ) : m.kind === 'buy' ? (
                  <p className="inline-block bg-gold text-ink rounded-2xl px-3 py-1.5 text-[13.5px] font-bold">🛍 {x.live.purchased(m.user)}</p>
                ) : m.kind === 'cart' ? (
                  <p className="inline-block bg-black/45 backdrop-blur-sm rounded-2xl px-3 py-1.5 text-[13px]">🛒 {x.live.addedCart(m.user)}</p>
                ) : (
                  <span className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => m.kind !== 'host' && replyTo(m.user)}
                    className={`inline-block text-left rounded-2xl px-3 py-1.5 text-[13.5px] leading-snug backdrop-blur-sm ${m.kind === 'host' ? 'bg-live/80' : 'bg-black/35 active:bg-black/55'}`}
                  >
                    <span className={`font-semibold mr-1.5 ${m.kind === 'host' ? 'text-ivory' : 'text-ivory/70'}`}>{m.kind === 'host' ? `${m.user} · Host` : m.user}</span>{m.text}
                  </button>
                  {m.key && <button type="button" onClick={() => hideMsg(m)} aria-label={x.inbox.hide} className="shrink-0 w-8 h-8 rounded-full bg-black/35 text-ivory/80 flex items-center justify-center"><X size={14} /></button>}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* bottom controls */}
        <div className="absolute inset-x-0 bottom-0 pb-[max(env(safe-area-inset-bottom),18px)] px-4">
          {zoom && (
            <div className="flex justify-center gap-2 mb-3">
              {[zoom.min, 1, 2].filter((z, i, a) => z >= zoom.min && z <= zoom.max && a.indexOf(z) === i).map((z) => (
                <button
                  key={z}
                  onClick={() => setZoomLevel(z)}
                  className={`h-8 min-w-8 px-2 rounded-full text-[11px] font-semibold backdrop-blur-md ${Math.abs(zoom.value - z) < 0.05 ? 'bg-ivory text-ink' : 'bg-black/40'}`}
                >
                  {Number(z.toFixed(1))}x
                </button>
              ))}
            </div>
          )}
          {sessionId && status === 'idle' && !startedAt && (
            <button onClick={() => setSharing(true)} className="mb-4 w-full h-12 rounded-full bg-ivory text-ink text-[14.5px] font-semibold flex items-center justify-center gap-2">
              <Share2 size={17} /> {x.share.studio}
            </button>
          )}
          {sessionId && storeId && status === 'idle' && !startedAt && (
            <button onClick={() => setChannels(true)} className="mb-4 -mt-1.5 w-full h-12 rounded-full bg-black/45 backdrop-blur-md border border-ivory/40 text-[14.5px] font-semibold flex items-center justify-center gap-2">
              <Globe size={17} /> {relay.ids.length ? x.multi.relay.chosen(relay.ids.length) : x.multi.relay.studio}
            </button>
          )}
          {status === 'live' && (
            <form onSubmit={(e) => { e.preventDefault(); sendReply(); }} className="mb-3 flex items-center bg-black/40 backdrop-blur-md border border-ivory/15 rounded-full pl-4 pr-1 h-11">
              <input
                ref={replyRef}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder={S.reply}
                enterKeyHint="send"
                className="flex-1 min-w-0 bg-transparent text-[14px] outline-none placeholder:text-ivory/55"
              />
              {reply.trim() && (
                <button type="submit" className="w-9 h-9 rounded-full bg-live flex items-center justify-center" aria-label="Send">
                  <Send size={15} />
                </button>
              )}
            </form>
          )}
          <div className="flex items-center justify-between">
            <button onClick={toggleAudio} className={`${ctrl} ${audioOn ? 'bg-black/40' : 'bg-live'}`} aria-label="Mic">
              {audioOn ? <Mic size={20} /> : <MicOff size={20} />}
            </button>
            <button onClick={toggleVideo} className={`${ctrl} ${videoOn ? 'bg-black/40' : 'bg-live'}`} aria-label="Camera">
              {videoOn ? <Video size={20} /> : <VideoOff size={20} />}
            </button>

            {status === 'live' ? (
              <button onClick={end} className="h-14 px-7 rounded-full bg-live text-[14px] font-semibold active:scale-95 transition-transform">
                {S.end}
              </button>
            ) : (
              <button
                onClick={camReady ? startStreaming : () => initCamera()}
                disabled={status === 'connecting'}
                className="w-[74px] h-[74px] rounded-full border-4 border-ivory flex items-center justify-center active:scale-95 transition-transform disabled:opacity-50"
                aria-label="Go live"
              >
                <span className="w-[58px] h-[58px] rounded-full bg-live flex items-center justify-center text-[11px] font-bold tracking-wider">
                  {status === 'error' ? <RefreshCw size={20} /> : 'LIVE'}
                </span>
              </button>
            )}

            <button onClick={flipCamera} className={`${ctrl} bg-black/40`} aria-label="Flip camera">
              <SwitchCamera size={20} />
            </button>
            {sessionId && storeId ? (
              <button onClick={() => setChannels(true)} className={`${ctrl} relative bg-black/40`} aria-label={x.multi.relay.title}>
                <Globe size={20} />
                {status === 'live' && relay.ids.length > 0 && (
                  <span className={`absolute top-0.5 right-0.5 w-3 h-3 rounded-full border-2 border-black ${relay.state === 'sending' ? 'bg-emerald-500' : relay.state === 'error' ? 'bg-live' : 'bg-gold animate-pulse'}`} />
                )}
              </button>
            ) : <span className="w-12" />}
          </div>
          {status !== 'live' && (
            <p className="text-center text-[11.5px] text-ivory/60 mt-3">
              {status === 'error' ? S.retry : S.start}
            </p>
          )}
        </div>

        {channels && <RelaySheet relay={relay} onAir={status === 'live'} onClose={() => setChannels(false)} />}
        {sharing && sessionId && <ShareLive sessionId={sessionId} title={title ?? 'Live'} storeId={storeId} onAir={status === 'live'} onClose={() => setSharing(false)} />}

        {endPhase && (
          <div className="absolute inset-0 z-20 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center">
            <div className="w-full sm:max-w-sm bg-ivory text-ink rounded-t-2xl sm:rounded-2xl p-5 pb-[max(env(safe-area-inset-bottom),20px)] fade-up">
              {endPhase === 'ask' && (
                <>
                  <p className="text-[18px] font-bold">{R.endTitle}</p>
                  <p className="text-[13px] text-stone mt-1 mb-4">{R.endSub}</p>
                  {!LiveRecorder.supported() && <p className="text-[12px] text-amber-700 mb-3">{R.noRec}</p>}
                  <div className="space-y-2">
                    <button onClick={() => finish('save')} className="w-full flex items-center gap-3 rounded-xl bg-ink text-ivory p-3.5 text-left">
                      <Save size={20} className="shrink-0" />
                      <span><span className="block text-[15px] font-semibold">{R.save}</span><span className="block text-[12px] text-ivory/65">{R.saveSub}</span></span>
                    </button>
                    <button onClick={() => finish('discard')} className="w-full flex items-center gap-3 rounded-xl border border-line p-3.5 text-left">
                      <EyeOff size={20} className="shrink-0 text-stone" />
                      <span><span className="block text-[15px] font-semibold">{R.discard}</span><span className="block text-[12px] text-stone">{R.discardSub}</span></span>
                    </button>
                    <button onClick={() => finish('delete')} className="w-full flex items-center gap-3 rounded-xl border border-live/40 p-3.5 text-left text-live">
                      <Trash2 size={20} className="shrink-0" />
                      <span><span className="block text-[15px] font-semibold">{R.del}</span><span className="block text-[12px] text-live/70">{R.delSub}</span></span>
                    </button>
                    <button onClick={() => setEndPhase(null)} className="w-full h-11 flex items-center justify-center gap-2 text-[14px] text-stone">
                      <Play size={15} /> {R.back}
                    </button>
                  </div>
                </>
              )}
              {endPhase === 'uploading' && (
                <div className="py-4 text-center">
                  <p className="text-[16px] font-semibold">{R.uploading(uploadPct)}</p>
                  <div className="mt-4 h-2 rounded-full bg-sand overflow-hidden"><div className="h-full bg-live transition-all" style={{ width: `${uploadPct}%` }} /></div>
                  <p className="text-[12px] text-stone mt-3">{R.uploadKeep}</p>
                </div>
              )}
              {endPhase === 'failed' && (
                <div className="py-2 text-center space-y-3">
                  <p className="text-[16px] font-semibold text-live">{R.uploadFail}</p>
                  {endErr && <p className="text-[12px] text-stone break-words">{endErr}</p>}
                  <button onClick={uploadAndSave} className="w-full h-12 rounded-xl bg-ink text-ivory text-[14px] font-semibold">{R.retry}</button>
                  <button onClick={async () => { blobRef.current = null; recRef.current?.discard(); await endOnServer('discard'); close(); }} className="w-full h-11 text-[13px] text-stone underline underline-offset-4">{R.skip}</button>
                </div>
              )}
              {endPhase === 'done' && (
                <div className="py-4 text-center space-y-3">
                  <p className="text-[18px] font-bold">{R.done}</p>
                  {savedReplay && <p className="text-[13px] text-stone">{R.doneSaved}</p>}
                  <button onClick={close} className="w-full h-12 rounded-xl bg-ink text-ivory text-[14px] font-semibold">OK</button>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
