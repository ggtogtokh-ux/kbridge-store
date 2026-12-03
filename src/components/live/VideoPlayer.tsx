'use client';

import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Maximize2, Wifi, WifiOff } from 'lucide-react';

type Props = {
  src?: string;          // HLS URL (Amazon IVS .m3u8) эсвэл YouTube URL
  poster?: string;       // placeholder зураг
  isLive?: boolean;
};

function isYouTube(url: string) {
  return url.includes('youtube.com') || url.includes('youtu.be') || url.startsWith('channel:') || url.startsWith('@');
}

function ytEmbedUrl(url: string) {
  // channel:CHANNEL_ID эсвэл @username → channel live embed (автомат)
  if (url.startsWith('channel:')) {
    const channelId = url.replace('channel:', '').trim();
    return `https://www.youtube.com/embed/live_stream?channel=${channelId}&autoplay=1&mute=1&controls=1`;
  }
  if (url.startsWith('@')) {
    // @username хэлбэр — YouTube-ийн channel live embed
    return `https://www.youtube.com/embed/live_stream?channel=${url}&autoplay=1&mute=1&controls=1`;
  }
  const match = url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/);
  const id = match?.[1];
  if (!id) return null;
  return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&controls=1&rel=0&playsinline=1`;
}

export default function VideoPlayer({ src, poster, isLive }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!src || isYouTube(src)) return;
    let hls: import('hls.js').default | null = null;

    async function init() {
      const Hls = (await import('hls.js')).default;
      if (!videoRef.current) return;

      if (Hls.isSupported()) {
        hls = new Hls({ lowLatencyMode: true });
        hls.loadSource(src!);
        hls.attachMedia(videoRef.current);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setConnected(true);
          setLoading(false);
          videoRef.current?.play().catch(() => {});
        });
        hls.on(Hls.Events.ERROR, () => { setConnected(false); });
      } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
        // Safari native HLS
        videoRef.current.src = src!;
        videoRef.current.addEventListener('loadedmetadata', () => {
          setConnected(true);
          setLoading(false);
          videoRef.current?.play().catch(() => {});
        });
      }
    }

    init();
    return () => hls?.destroy();
  }, [src]);

  // YouTube embed
  if (src && isYouTube(src)) {
    const embedUrl = ytEmbedUrl(src);
    if (embedUrl) {
      return (
        <div className="relative w-full h-full bg-ink">
          <iframe
            src={embedUrl}
            className="absolute inset-0 w-full h-full"
            allow="autoplay; fullscreen"
            allowFullScreen
          />
        </div>
      );
    }
  }

  // HLS / placeholder
  return (
    <div className="relative w-full h-full bg-ink group">
      {/* Poster / loading */}
      {(!connected || loading) && poster && (
        <img
          src={poster}
          alt=""
          className="absolute inset-0 w-full h-full object-cover kenburns"
        />
      )}

      {/* Loading overlay */}
      {loading && src && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/60">
          <div className="w-8 h-8 border-2 border-ivory/20 border-t-ivory rounded-full animate-spin" />
          <p className="text-ivory/60 text-xs tracking-widest uppercase">Stream холбож байна…</p>
        </div>
      )}

      {/* No source — placeholder */}
      {!src && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <WifiOff size={32} strokeWidth={1} className="text-ivory/30" />
          <p className="text-ivory/40 text-xs tracking-widest uppercase">Stream эхлэагүй байна</p>
        </div>
      )}

      {/* Video element */}
      {src && !isYouTube(src) && (
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          muted={muted}
          playsInline
          autoPlay
        />
      )}

      {/* Controls */}
      {connected && (
        <div className="absolute bottom-0 inset-x-0 p-4 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-t from-ink/60 to-transparent">
          <div className="flex items-center gap-2">
            <Wifi size={14} className="text-live" />
            {isLive && <span className="text-[10px] text-ivory/70 tracking-widest uppercase">Live</span>}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setMuted(!muted);
                if (videoRef.current) videoRef.current.muted = !muted;
              }}
              className="text-ivory/80 hover:text-ivory transition-colors"
            >
              {muted ? <VolumeX size={18} strokeWidth={1.5} /> : <Volume2 size={18} strokeWidth={1.5} />}
            </button>
            <button
              onClick={() => videoRef.current?.requestFullscreen()}
              className="text-ivory/80 hover:text-ivory transition-colors"
            >
              <Maximize2 size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
