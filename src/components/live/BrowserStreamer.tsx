'use client';

import { useEffect, useRef, useState } from 'react';
import { Video, VideoOff, Mic, MicOff, Circle, Square, AlertCircle, RefreshCw } from 'lucide-react';

type Status = 'idle' | 'connecting' | 'live' | 'error';

type Props = {
  whipUrl: string;
  onConnected?: () => void;
  onDisconnected?: () => void;
};

export default function BrowserStreamer({ whipUrl, onConnected, onDisconnected }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [videoOn, setVideoOn] = useState(true);
  const [audioOn, setAudioOn] = useState(true);
  const [error, setError] = useState('');
  const [camReady, setCamReady] = useState(false);

  useEffect(() => {
    initCamera();
    return () => cleanup();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function initCamera() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = s;
      if (videoRef.current) videoRef.current.srcObject = s;
      setCamReady(true);
    } catch {
      setError('Камер/микрофонд нэвтрэх боломжгүй байна. Браузерт зөвшөөрөл олгоно уу.');
    }
  }

  function cleanup() {
    pcRef.current?.close();
    streamRef.current?.getTracks().forEach(t => t.stop());
  }

  async function startStreaming() {
    if (!streamRef.current) return;
    setStatus('connecting');
    setError('');

    try {
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.cloudflare.com:3478' },
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      });

      streamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, streamRef.current!);
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Wait for ICE gathering (5s timeout)
      await new Promise<void>(resolve => {
        if (pc.iceGatheringState === 'complete') { resolve(); return; }
        pc.addEventListener('icegatheringstatechange', () => {
          if (pc.iceGatheringState === 'complete') resolve();
        });
        setTimeout(resolve, 5000);
      });

      const res = await fetch(whipUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/sdp' },
        body: pc.localDescription!.sdp,
      });

      if (!res.ok) throw new Error(`WHIP ${res.status}: ${await res.text()}`);

      // Parse Cloudflare TURN servers from Link header and restart ICE with them
      const linkHeader = res.headers.get('Link') ?? '';
      const turnServers = parseLinkIceServers(linkHeader);
      if (turnServers.length > 0) {
        const cfg = pc.getConfiguration();
        pc.setConfiguration({ ...cfg, iceServers: [...(cfg.iceServers ?? []), ...turnServers] });
        pc.restartIce();
      }

      const answerSdp = await res.text();
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

      // Wait for ICE + DTLS handshake (30s)
      await new Promise<void>((resolve, reject) => {
        if (pc.connectionState === 'connected') { resolve(); return; }
        const timer = setTimeout(
          () => reject(new Error('Cloudflare-тай холбогдох боломжгүй байна. Сүлжээний тохиргоог шалгаад дахин оролдоно уу.')),
          30000
        );
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') {
            clearTimeout(timer);
            resolve();
          } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
            clearTimeout(timer);
            reject(new Error('WebRTC холболт тогтоогдсонгүй. VPN эсвэл корпорацийн сүлжээ ашиглаж байвал унтраагаад дахин оролдоно уу.'));
          }
        };
      });

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setStatus('error');
          setError('Холболт тасарлаа. Дахин оролдоно уу.');
          onDisconnected?.();
        }
      };

      pcRef.current = pc;
      setStatus('live');
      onConnected?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Тодорхойгүй алдаа';
      setError(msg);
      setStatus('error');
    }
  }

  function parseLinkIceServers(link: string): RTCIceServer[] {
    if (!link) return [];
    const servers: RTCIceServer[] = [];
    for (const part of link.split(/,\s*(?=<)/)) {
      const urlMatch = part.match(/^<([^>]+)>/);
      if (!urlMatch || !/^(stun|turn|turns):/.test(urlMatch[1])) continue;
      const server: RTCIceServer = { urls: urlMatch[1] };
      const user = part.match(/username="([^"]+)"/);
      const cred = part.match(/credential="([^"]+)"/);
      if (user) server.username = user[1];
      if (cred) server.credential = cred[1];
      servers.push(server);
    }
    return servers;
  }

  function stopStreaming() {
    pcRef.current?.close();
    pcRef.current = null;
    setStatus('idle');
    onDisconnected?.();
  }

  function toggleVideo() {
    streamRef.current?.getVideoTracks().forEach(t => { t.enabled = !videoOn; });
    setVideoOn(v => !v);
  }

  function toggleAudio() {
    streamRef.current?.getAudioTracks().forEach(t => { t.enabled = !audioOn; });
    setAudioOn(a => !a);
  }

  return (
    <div className="space-y-3">
      {/* Camera preview */}
      <div className="relative aspect-video bg-ink rounded overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }}
        />

        {!videoOn && (
          <div className="absolute inset-0 bg-ink flex items-center justify-center">
            <VideoOff size={28} className="text-ivory/30" />
          </div>
        )}

        {!camReady && !error && (
          <div className="absolute inset-0 bg-ink flex flex-col items-center justify-center gap-2">
            <div className="w-6 h-6 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
            <p className="text-ivory/50 text-xs">Камер асааж байна...</p>
          </div>
        )}

        {status === 'connecting' && (
          <div className="absolute inset-0 bg-ink/70 flex flex-col items-center justify-center gap-2">
            <div className="w-6 h-6 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
            <p className="text-ivory/70 text-xs tracking-widest">ХОЛБОГДОЖ БАЙНА...</p>
          </div>
        )}

        {status === 'live' && (
          <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-live px-2.5 py-1">
            <span className="w-1.5 h-1.5 rounded-full bg-ivory animate-pulse" />
            <span className="text-[10px] text-ivory font-bold tracking-[0.2em]">LIVE</span>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <button
          onClick={toggleVideo}
          title={videoOn ? 'Камер унтраах' : 'Камер асаах'}
          className={`w-9 h-9 flex items-center justify-center border transition-colors ${
            !videoOn ? 'border-live text-live bg-live/10' : 'border-line text-stone hover:text-ink'
          }`}
        >
          {videoOn ? <Video size={15} strokeWidth={1.5} /> : <VideoOff size={15} strokeWidth={1.5} />}
        </button>

        <button
          onClick={toggleAudio}
          title={audioOn ? 'Микрофон унтраах' : 'Микрофон асаах'}
          className={`w-9 h-9 flex items-center justify-center border transition-colors ${
            !audioOn ? 'border-live text-live bg-live/10' : 'border-line text-stone hover:text-ink'
          }`}
        >
          {audioOn ? <Mic size={15} strokeWidth={1.5} /> : <MicOff size={15} strokeWidth={1.5} />}
        </button>

        {status === 'error' && (
          <button
            onClick={initCamera}
            title="Дахин оролдох"
            className="w-9 h-9 flex items-center justify-center border border-line text-stone hover:text-ink transition-colors"
          >
            <RefreshCw size={14} strokeWidth={1.5} />
          </button>
        )}

        <div className="flex-1" />

        {status === 'live' ? (
          <button
            onClick={stopStreaming}
            className="flex items-center gap-1.5 h-9 px-4 bg-live text-ivory text-[10px] tracking-[0.2em] uppercase hover:bg-live/80 transition-colors"
          >
            <Square size={11} /> Зогсоох
          </button>
        ) : (
          <button
            onClick={startStreaming}
            disabled={!camReady || status === 'connecting'}
            className="flex items-center gap-1.5 h-9 px-4 bg-ink text-ivory text-[10px] tracking-[0.2em] uppercase hover:bg-ink/80 transition-colors disabled:opacity-40"
          >
            <Circle size={11} className="fill-live text-live" /> Эхлүүлэх
          </button>
        )}
      </div>

      {error && (
        <p className="text-xs text-live flex items-start gap-1.5 leading-relaxed">
          <AlertCircle size={12} className="shrink-0 mt-0.5" /> {error}
        </p>
      )}
    </div>
  );
}
