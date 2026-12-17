'use client';

import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Maximize2, Wifi, WifiOff } from 'lucide-react';

type Props = {
  src?: string;
  poster?: string;
  isLive?: boolean;
  externalMuted?: boolean;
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

function cfEmbedUrl(url: string): string | null {
  // Extract UID from cloudflare stream HLS URL:
  // https://customer-xxx.cloudflarestream.com/{uid}/manifest/video.m3u8
  // https://videodelivery.net/{uid}/manifest/video.m3u8
  const match = url.match(/(?:cloudflarestream\.com|videodelivery\.net)\/([a-f0-9]{30,})\//i);
  const uid = match?.[1];
  if (!uid) return null;
  return `https://iframe.cloudflarestream.com/${uid}?autoplay=true&controls=true&loop=false`;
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

export default function VideoPlayer({ src, poster, isLive, externalMuted }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [muted, setMuted] = useState(true);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cfUnmuted, setCfUnmuted] = useState(false);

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
      videoRef.current.muted = shouldMute;
      if (!shouldMute) videoRef.current.play().catch(() => {});
    }
  }, [externalMuted]);

  useEffect(() => {
    if (!src || isYouTube(src) || isFacebook(src)) return;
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
          // Disable internal retries — we handle them ourselves so errors fire immediately
          manifestLoadingMaxRetry: 0,
          levelLoadingMaxRetry: 0,
          fragLoadingMaxRetry: 2,
        });
        hls.loadSource(src!);
        hls.attachMedia(videoRef.current);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setConnected(true);
          setLoading(false);
          videoRef.current?.play().catch(() => {});
        });
        hls.on(Hls.Events.ERROR, (_e, data) => {
          // Retry on any network error (404 manifest = stream not ready yet) or fatal error
          const shouldRetry = data.fatal || data.type === Hls.ErrorTypes.NETWORK_ERROR;
          if (shouldRetry && !retryTimer) {
            setConnected(false);
            hls?.destroy();
            hls = null;
            retryTimer = setTimeout(() => { retryTimer = null; init(); }, 5000);
          }
        });
      } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
        videoRef.current.src = src!;
        videoRef.current.addEventListener('loadedmetadata', () => {
          setConnected(true);
          setLoading(false);
          videoRef.current?.play().catch(() => {});
        });
      }
    }

    init();
    return () => {
      destroyed = true;
      if (retryTimer) clearTimeout(retryTimer);
      hls?.destroy();
    };
  }, [src]);

  // Cloudflare Stream embed
  // Start muted (browser autoplay policy blocks audio without user gesture).
  // Show overlay button — clicking it is the user gesture that lets the remounted
  // iframe autoplay with audio (key changes from 'cf-m' to 'cf-u').
  if (src && isCloudflare(src)) {
    const embedUrl = cfEmbedUrl(src);
    if (embedUrl) {
      return (
        <div className="relative w-full h-full bg-ink">
          <iframe
            key={cfUnmuted ? 'cf-u' : 'cf-m'}
            src={`${embedUrl}&muted=${cfUnmuted ? 'false' : 'true'}`}
            className="absolute inset-0 w-full h-full"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
          {!cfUnmuted && (
            <button
              onClick={() => setCfUnmuted(true)}
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/50 hover:bg-ink/60 transition-colors cursor-pointer"
            >
              <VolumeX size={32} strokeWidth={1} className="text-ivory/70" />
              <span className="text-ivory text-sm tracking-widest uppercase">Дуу асаах</span>
            </button>
          )}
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
          <p className="text-ivory/60 text-xs tracking-widest uppercase">Stream холбож байна…</p>
        </div>
      )}
      {!src && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <WifiOff size={32} strokeWidth={1} className="text-ivory/30" />
          <p className="text-ivory/40 text-xs tracking-widest uppercase">Stream эхлэагүй байна</p>
        </div>
      )}
      {src && !isYouTube(src) && (
        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" muted={muted} playsInline autoPlay />
      )}
      {connected && (
        <div className="absolute bottom-0 inset-x-0 p-4 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-t from-ink/60 to-transparent">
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
