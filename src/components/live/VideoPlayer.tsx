'use client';

import { useEffect, useRef, useState } from 'react';
import { useT } from '@/lib/tx';
import { isWhepUrl, useWhep } from '@/lib/whep';
import { playWithSound } from '@/lib/sound';
import { Volume2, VolumeX, Maximize2, Wifi, WifiOff } from 'lucide-react';

type Props = {
  src?: string;
  poster?: string;
  isLive?: boolean;
  externalMuted?: boolean;
  /** the browser refused to start with sound */
  onBlocked?: () => void;
};

function isYouTube(url: string) {
  return url.includes('youtube.com') || url.includes('youtu.be') || url.startsWith('channel:') || url.startsWith('@');
}

function isFacebook(url: string) {
  return url.includes('facebook.com') || url.includes('fb.watch');
}

function isCloudflare(url: string) {
  return url.includes('cloudflarestream.com') || url.includes('videodelivery.net');
}

/** A live that is running as HLS (phone app / OBS): our own player, because Cloudflare's frame would wait for a tap. */
const isLiveHls = (url: string, live?: boolean) => !!live && /\.m3u8/i.test(url);

function cfEmbedUrl(url: string): string | null {
  const match = url.match(/(?:cloudflarestream\.com|videodelivery\.net)\/([a-f0-9]{30,})\//i);
  const uid = match?.[1];
  if (!uid) return null;
  return `https://iframe.cloudflarestream.com/${uid}?autoplay=false&controls=true&loop=false`;
}

function fbEmbedUrl(url: string) {
  const encoded = encodeURIComponent(url);
  return `https://www.facebook.com/plugins/video.php?href=${encoded}&show_text=false&autoplay=true&allowfullscreen=true`;
}

function ytEmbedUrl(url: string) {
  if (url.startsWith('channel:')) {
    const channelId = url.replace('channel:', '').trim();
    return `https://www.youtube.com/embed/live_stream?channel=${channelId}&autoplay=1&mute=1&controls=1&enablejsapi=1`;
  }
  if (url.startsWith('@')) {
    return `https://www.youtube.com/embed/live_stream?channel=${url}&autoplay=1&mute=1&controls=1&enablejsapi=1`;
  }
  const match = url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/);
  const id = match?.[1];
  if (!id) return null;
  return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&controls=1&rel=0&playsinline=1&enablejsapi=1`;
}

export default function VideoPlayer({ src, poster, isLive, externalMuted, onBlocked }: Props) {
  const x = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [muted, setMuted] = useState(externalMuted ?? true);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  // YouTube starts silent; turn the sound on once its player is up, if this page may already make sound
  const ytLoaded = () => {
    if (externalMuted !== false) return;
    if (!navigator.userActivation?.hasBeenActive || /iPhone|iPad/.test(navigator.userAgent)) { onBlocked?.(); return; }
    const frame = iframeRef.current;
    [300, 1500].forEach((ms) => setTimeout(() => frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'unMute', args: [] }), '*'), ms));
  };

  // Sync externalMuted → YouTube iframe via postMessage
  useEffect(() => {
    if (!iframeRef.current?.contentWindow) return;
    const cmd = externalMuted ? 'mute' : 'unMute';
    iframeRef.current.contentWindow.postMessage(
      JSON.stringify({ event: 'command', func: cmd, args: [] }),
      '*'
    );
  }, [externalMuted]);

  // Sync externalMuted → HLS native video element
  useEffect(() => {
    if (externalMuted === undefined) return;
    const shouldMute = externalMuted !== false;
    setMuted(shouldMute);
    if (videoRef.current) {
      if (shouldMute) videoRef.current.muted = true;
      else playWithSound(videoRef.current, false, onBlocked);
    }
  }, [externalMuted, onBlocked]);

  useEffect(() => {
    if (!src || isWhepUrl(src) || isYouTube(src) || isFacebook(src) || (isCloudflare(src) && !isLiveHls(src, isLive))) return;
    let hls: import('hls.js').default | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let destroyed = false;

    async function init() {
      if (destroyed) return;
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
      const Hls = (await import('hls.js')).default;
      if (!videoRef.current || destroyed) return;

      if (Hls.isSupported()) {
        hls?.destroy();
        hls = new Hls({
          lowLatencyMode: true,
          manifestLoadingMaxRetry: 0,
          levelLoadingMaxRetry: 3,
          fragLoadingMaxRetry: 4,
        });
        hls.loadSource(src!);
        hls.attachMedia(videoRef.current);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setConnected(true);
          setLoading(false);
          if (videoRef.current) playWithSound(videoRef.current, videoRef.current.muted, onBlocked);
        });
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal && !retryTimer) { // hls.js repairs the small ones itself
            setConnected(false);
            hls?.destroy();
            hls = null;
            retryTimer = setTimeout(() => { retryTimer = null; init(); }, 5000);
          }
        });
      } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
        videoRef.current.src = src!;
        videoRef.current.onerror = () => { if (!destroyed && !retryTimer) retryTimer = setTimeout(() => { retryTimer = null; init(); }, 5000); };
        videoRef.current.addEventListener('loadedmetadata', () => {
          setConnected(true);
          setLoading(false);
          if (videoRef.current) playWithSound(videoRef.current, videoRef.current.muted, onBlocked);
        });
      }
    }

    init();
    return () => {
      destroyed = true;
      if (retryTimer) clearTimeout(retryTimer);
      hls?.destroy();
    };
  }, [src, isLive, onBlocked]);

  // Cloudflare WebRTC (WHEP) — browser broadcasts
  if (src && isWhepUrl(src)) {
    return <WhepPlayer src={src} poster={poster} isLive={isLive} externalMuted={externalMuted} onBlocked={onBlocked} />;
  }

  // Cloudflare Stream — autoplay=false so Cloudflare shows its own play button.
  // Clicking that button is a user gesture INSIDE the iframe → browser allows audio.
  if (src && isCloudflare(src) && !isLiveHls(src, isLive)) {
    const embedUrl = cfEmbedUrl(src);
    if (embedUrl) {
      return (
        <div className="relative w-full h-full bg-ink">
          <iframe
            src={`${embedUrl}&muted=false`}
            className="absolute inset-0 w-full h-full"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }
  }

  // YouTube embed
  if (src && isYouTube(src)) {
    const embedUrl = ytEmbedUrl(src);
    if (embedUrl) {
      return (
        <div className="relative w-full h-full bg-ink">
          <iframe
            ref={iframeRef}
            onLoad={ytLoaded}
            src={embedUrl}
            className="absolute inset-0 w-full h-full"
            allow="autoplay; fullscreen; encrypted-media"
            allowFullScreen
          />
        </div>
      );
    }
  }

  // Facebook embed
  if (src && isFacebook(src)) {
    return (
      <div className="relative w-full h-full bg-ink">
        <iframe
          src={fbEmbedUrl(src)}
          className="absolute inset-0 w-full h-full"
          allow="autoplay; fullscreen; encrypted-media"
          allowFullScreen
        />
      </div>
    );
  }

  // HLS / placeholder
  return (
    <div className="relative w-full h-full bg-ink group">
      {(!connected || loading) && poster && (
        <img src={poster} alt="" className="absolute inset-0 w-full h-full object-cover kenburns" />
      )}
      {loading && src && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/60">
          <div className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
          <p className="text-ivory/60 text-xs tracking-widest uppercase">{x.live.connecting}</p>
        </div>
      )}
      {!src && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <WifiOff size={32} strokeWidth={1} className="text-ivory/30" />
          <p className="text-ivory/40 text-xs tracking-widest uppercase">{x.live.notStarted}</p>
        </div>
      )}
      {src && !isYouTube(src) && (
        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" muted={muted} playsInline autoPlay />
      )}
      {connected && (
        <div className="absolute bottom-0 inset-x-0 p-4 flex items-center justify-between opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity bg-gradient-to-t from-ink/60 to-transparent">
          <div className="flex items-center gap-2">
            <Wifi size={14} className="text-live" />
            {isLive && <span className="text-[10px] text-ivory/70 tracking-widest uppercase">Live</span>}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setMuted(!muted); if (videoRef.current) videoRef.current.muted = !muted; }}
              className="text-ivory/80 hover:text-ivory transition-colors"
            >
              {muted ? <VolumeX size={18} strokeWidth={1.5} /> : <Volume2 size={18} strokeWidth={1.5} />}
            </button>
            <button onClick={() => videoRef.current?.requestFullscreen()} className="text-ivory/80 hover:text-ivory transition-colors">
              <Maximize2 size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── WHEP (WebRTC) player for Cloudflare browser broadcasts ── */
function WhepPlayer({ src, poster, isLive, externalMuted, onBlocked }: { src: string; poster?: string; isLive?: boolean; externalMuted?: boolean; onBlocked?: () => void }) {
  const x = useT();
  const { videoRef, connected } = useWhep(src, true, onBlocked);
  const [localMuted, setLocalMuted] = useState(true);
  const [fit, setFit] = useState<'cover' | 'contain'>('cover');
  // Fill the screen only for portrait frames; show landscape video whole (no zoom/crop)
  const updateFit = () => {
    const v = videoRef.current;
    if (v?.videoWidth) setFit(v.videoHeight >= v.videoWidth ? 'cover' : 'contain');
  };
  const muted = externalMuted === undefined ? localMuted : externalMuted !== false;

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (muted) v.muted = true;
    else playWithSound(v, false, onBlocked);
  }, [muted, videoRef, onBlocked]);

  return (
    <div className="relative w-full h-full bg-ink group">
      {!connected && poster && (
        <img src={poster} alt="" className="absolute inset-0 w-full h-full object-cover opacity-60" />
      )}
      <video
        ref={videoRef}
        onLoadedMetadata={updateFit}
        onResize={updateFit}
        className={`absolute inset-0 w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
        muted
        playsInline
        autoPlay
      />
      {!connected && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/50">
          <div className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
          <p className="text-ivory/70 text-xs tracking-widest uppercase">{isLive ? x.live.connecting : x.live.notStarted}</p>
        </div>
      )}
      {connected && externalMuted === undefined && (
        <button
          onClick={() => setLocalMuted(m => !m)}
          className="absolute bottom-4 right-4 w-10 h-10 rounded-full bg-ink/50 backdrop-blur flex items-center justify-center text-ivory"
          aria-label={x.live.sound}
        >
          {muted ? <VolumeX size={18} strokeWidth={1.5} /> : <Volume2 size={18} strokeWidth={1.5} />}
        </button>
      )}
    </div>
  );
}
