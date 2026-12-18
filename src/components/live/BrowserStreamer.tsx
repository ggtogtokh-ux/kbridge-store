'use client';

import { useEffect, useRef, useState } from 'react';
import { getIceServers } from '@/lib/iceServers';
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

  const resourceRef = useRef<string | null>(null);

  useEffect(() => {
    initCamera();
    return () => cleanup();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function initCamera() {
    setError('');
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setError('Камер ашиглахын тулд сайтыг HTTPS (эсвэл localhost)-оор нээнэ үү.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Энэ браузер камераас лайв хийхийг дэмжихгүй байна. Chrome, Edge эсвэл Safari-н сүүлийн хувилбарыг ашиглана уу.');
      return;
    }
    if (streamRef.current) { setCamReady(true); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = s;
      if (videoRef.current) videoRef.current.srcObject = s;
      setCamReady(true);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      setError(
        name === 'NotAllowedError' ? 'Камер/микрофоны зөвшөөрөл олгогдоогүй байна. Хаягийн мөрний 🔒 дүрс дээр дарж зөвшөөрөөд дахин оролдоно уу.'
        : name === 'NotFoundError' ? 'Камер эсвэл микрофон олдсонгүй.'
        : name === 'NotReadableError' ? 'Камерыг өөр програм (Zoom, OBS, өөр таб) ашиглаж байна. Хаагаад дахин оролдоно уу.'
        : 'Камер/микрофонд нэвтрэх боломжгүй байна. Браузерт зөвшөөрөл олгоно уу.'
      );
    }
  }

  function closePeer() {
    pcRef.current?.close();
    pcRef.current = null;
    // Tell Cloudflare to end the WHIP session (frees the input immediately)
    const resource = resourceRef.current;
    resourceRef.current = null;
    if (resource) fetch(resource, { method: 'DELETE', keepalive: true }).catch(() => {});
  }

  function cleanup() {
    closePeer();
    streamRef.current?.getTracks().forEach(t => t.stop());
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

    // Diagnostics: which local ICE candidate types did the browser produce?
    const candTypes = new Set<string>();
    pc.addEventListener('icecandidate', ev => {
      const c = ev.candidate;
      if (c) candTypes.add(`${c.type ?? '?'}/${(c.protocol ?? '?').toLowerCase()}`);
    });
    const failMsg = () => {
      const hasUdp = [...candTypes].some(t => t.endsWith('/udp'));
      const diag = candTypes.size ? [...candTypes].join(', ') : 'candidate байхгүй';
      if (!hasUdp) {
        return `Браузер WebRTC UDP холболтыг хааж байна (${diag}). Brave ашиглаж байвал: brave://settings/privacy → "WebRTC IP handling policy" → "Default" болгоно, эсвэл Chrome/Edge-ээр оролдоно уу.`;
      }
      if (!ice.turn) {
        return `WebRTC холболт тогтоогдсонгүй (${diag}). Таны сүлжээ UDP-г хааж байна. Cloudflare TURN тохируулаагүй байна (CLOUDFLARE_TURN_KEY_ID) — тохируулбал ямар ч сүлжээнд ажиллана. Түр зуур Wi-Fi ↔ мобайл дата сольж туршина уу.`;
      }
      return `WebRTC холболт тогтоогдсонгүй (${diag}). TURN relay ч ажиллахгүй байна — сүлжээ эсвэл антивирус 443 портыг хааж байж магадгүй.`;
    };

    try {
      // WHIP is publish-only → sendonly transceivers
      streamRef.current.getTracks().forEach(track => {
        pc.addTransceiver(track, { direction: 'sendonly', streams: [streamRef.current!] });
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Wait for ICE gathering (max 2s — Cloudflare doesn't need every candidate)
      await new Promise<void>(resolve => {
        if (pc.iceGatheringState === 'complete') { resolve(); return; }
        const t = setTimeout(resolve, ice.turn ? 4000 : 2000);
        pc.addEventListener('icegatheringstatechange', () => {
          if (pc.iceGatheringState === 'complete') { clearTimeout(t); resolve(); }
        });
      });

      let res: Response;
      try {
        res = await fetch(whipUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/sdp' },
          body: pc.localDescription!.sdp,
        });
      } catch {
        throw new Error('Cloudflare WHIP сервер рүү хүсэлт илгээж чадсангүй. Интернэт холболт, ad-blocker эсвэл firewall-оо шалгана уу.');
      }

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        if (res.status === 409) throw new Error('Энэ лайв өөр төхөөрөмж/табаас аль хэдийн дамжуулагдаж байна. Тэр табыг хаагаад дахин оролдоно уу.');
        if (res.status === 401 || res.status === 403 || res.status === 404) throw new Error('Лайвын WHIP холбоос хүчингүй байна. Энэ цонхыг хаагаад шинэ лайв үүсгэнэ үү.');
        throw new Error(`Cloudflare алдаа (${res.status}) ${text.slice(0, 120)}`);
      }

      const location = res.headers.get('Location');
      if (location) resourceRef.current = new URL(location, whipUrl).toString();

      const answerSdp = await res.text();
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

      // Wait for ICE + DTLS handshake (20s)
      await new Promise<void>((resolve, reject) => {
        if (pc.connectionState === 'connected') { resolve(); return; }
        const timer = setTimeout(
          () => reject(new Error(failMsg())),
          20000
        );
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') {
            clearTimeout(timer);
            resolve();
          } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
            clearTimeout(timer);
            reject(new Error(failMsg()));
          }
        };
      });

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') {
          closePeer();
          setStatus('error');
          setError('Холболт тасарлаа. "Эхлүүлэх" дээр дарж дахин холбогдоно уу.');
          onDisconnected?.();
        }
      };

      setStatus('live');
      onConnected?.();
    } catch (e) {
      closePeer();
      const msg = e instanceof Error ? e.message : 'Тодорхойгүй алдаа';
      setError(msg);
      setStatus('error');
    }
  }

  function stopStreaming() {
    closePeer();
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

        {(status === 'error' || (!camReady && !!error)) && (
          <button
            onClick={camReady ? startStreaming : initCamera}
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
            title={!camReady ? 'Камер бэлэн болоогүй байна' : undefined}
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
