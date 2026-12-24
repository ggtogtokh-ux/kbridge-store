'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type HlsType from 'hls.js';
import { Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, Volume1, Volume2, VolumeX } from 'lucide-react';
import { useT } from '@/lib/tx';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SKIP = 10;

const clock = (s: number) => {
  const t = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), r = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
};
/** Cloudflare Stream can render a frame at any second: used for the seek preview. */
const thumbBase = (src: string) => src.match(/^(https:\/\/[^/]+\/[a-f0-9]{30,})\//i)?.[1] ?? null;

/**
 * YouTube-style player for saved lives (HLS): seek bar, ±10 s, volume, speed, fullscreen, keyboard,
 * resume where you left off. Never starts muted: if the browser blocks autoplay, the play button waits for a tap.
 */
export default function ReplayPlayer({ src, poster, id, top, onSize }: {
  src: string; poster?: string; id: string;
  /** shown over the top edge together with the controls */
  top?: React.ReactNode;
  onSize?: (width: number, height: number) => void;
}) {
  const L = useT().player;
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTap = useRef({ t: 0, x: 0 });
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedAt = useRef(0);

  const [state, setState] = useState<'loading' | 'ready' | 'processing'>('loading');
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [menu, setMenu] = useState(false);
  const [show, setShow] = useState(true);
  const [full, setFull] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null);
  const [flash, setFlash] = useState<'back' | 'fwd' | null>(null);

  const posKey = `kb-replay-${id}`;

  /* ── source ── */
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let hls: HlsType | null = null;
    let dead = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let mediaFixes = 0;

    const ready = () => {
      if (dead) return;
      setState('ready');
      const pos = Number(store.get(posKey));
      if (pos > 5 && v.duration && pos < v.duration - 15 && v.currentTime < 1) v.currentTime = pos;
      v.play().catch(() => { /* autoplay with sound blocked → big play button stays */ });
    };
    // a just-saved live needs a few minutes on Cloudflare before it can be played
    const later = () => {
      if (dead || retry) return;
      setState('processing');
      hls?.destroy(); hls = null;
      retry = setTimeout(() => { retry = null; load(); }, 10_000);
    };
    async function load() {
      const Hls = (await import('hls.js')).default;
      if (dead || !v) return;
      if (Hls.isSupported()) {
        hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 30, backBufferLength: 60 });
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaFixes++ < 3) hls?.recoverMediaError();
          else if (v.duration) setTimeout(() => { if (!dead) hls?.startLoad(); }, 2000); // connection dropped mid-video
          else later();
        });
        hls.loadSource(src);
        hls.attachMedia(v);
      } else {
        v.src = src; // iPhone Safari plays HLS natively
        v.load();
      }
    }
    const onErr = () => { if (!hls && !v.duration) later(); };
    v.addEventListener('loadedmetadata', ready);
    v.addEventListener('error', onErr);
    load();
    return () => {
      dead = true;
      if (retry) clearTimeout(retry);
      v.removeEventListener('loadedmetadata', ready);
      v.removeEventListener('error', onErr);
      hls?.destroy();
    };
  }, [src, posKey]);

  // remembered volume
  useEffect(() => {
    const s = store.get('kb-volume');
    const n = s === null ? 1 : Number(s);
    if (video.current && n > 0 && n <= 1) video.current.volume = n;
  }, []);

  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement && document.fullscreenElement === box.current);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  useEffect(() => () => {
    [hideTimer, flashTimer, tapTimer].forEach((r) => { if (r.current) clearTimeout(r.current); });
  }, []);

  /* ── actions ── */
  const wake = useCallback(() => {
    setShow(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => { setShow(false); setMenu(false); }, 3000);
  }, []);

  const toggle = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
    wake();
  }, [wake]);

  const seek = useCallback((t: number) => {
    const v = video.current;
    if (!v?.duration) return;
    v.currentTime = Math.min(Math.max(0, t), v.duration - 0.1);
    setTime(v.currentTime);
  }, []);

  const skip = useCallback((s: number) => {
    const v = video.current;
    if (!v) return;
    seek(v.currentTime + s);
    setFlash(s < 0 ? 'back' : 'fwd');
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 500);
    wake();
  }, [seek, wake]);

  const toggleMute = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (v.muted || v.volume === 0) { v.muted = false; if (v.volume === 0) v.volume = 1; } else v.muted = true;
    wake();
  }, [wake]);

  const setVol = useCallback((n: number) => {
    const v = video.current;
    if (!v) return;
    v.volume = Math.min(1, Math.max(0, n));
    v.muted = v.volume === 0;
    if (v.volume > 0) store.set('kb-volume', v.volume.toFixed(2));
    wake();
  }, [wake]);

  const fullscreen = useCallback(() => {
    const el = box.current;
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el?.requestFullscreen) {
      el.requestFullscreen().then(() => {
        // phones: turn a wide video sideways by itself (Android; other browsers ignore it)
        const o = screen.orientation as ScreenOrientation & { lock?: (t: string) => Promise<void> };
        if (v && v.videoWidth > v.videoHeight) o?.lock?.('landscape').catch(() => {});
      }).catch(() => {});
    }
    else v?.webkitEnterFullscreen?.(); // iPhone
  }, []);

  /* ── keyboard (same keys as YouTube) ── */
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || el.closest('input, textarea, select, [contenteditable]')) return;
      if ((e.key === ' ' || e.key === 'Enter') && el.closest('button, a')) return;
      const v = video.current;
      if (!v) return;
      const act: Record<string, () => void> = {
        ' ': toggle, k: toggle, j: () => skip(-SKIP), l: () => skip(SKIP),
        ArrowLeft: () => skip(-5), ArrowRight: () => skip(5),
        m: toggleMute, f: fullscreen,
      };
      const run = act[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (run) { e.preventDefault(); run(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [toggle, skip, toggleMute, fullscreen]);

  /* ── tap / click on the picture ── */
  const onPicture = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') { if (e.button === 0) toggle(); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const now = Date.now();
    const dbl = now - lastTap.current.t < 300 && Math.abs(x - lastTap.current.x) < 0.3;
    lastTap.current = { t: now, x };
    if (tapTimer.current) clearTimeout(tapTimer.current);
    if (dbl && (x < 0.4 || x > 0.6)) { skip(x < 0.5 ? -SKIP : SKIP); return; }
    // single tap: show / hide the controls
    tapTimer.current = setTimeout(() => { if (show && playing) { setShow(false); setMenu(false); } else wake(); }, 220);
  };

  /* ── seek bar ── */
  const at = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  };
  const barMove = (e: React.PointerEvent) => {
    if (!dur) return;
    const f = at(e.clientX);
    setHover({ x: f, t: f * dur });
    if (drag !== null) { setDrag(f * dur); wake(); }
  };

  const visible = show || !playing || drag !== null || menu;
  const shown = drag ?? time;
  const pct = dur ? (shown / dur) * 100 : 0;
  const tip = drag !== null ? { x: dur ? drag / dur : 0, t: drag } : hover;
  const base = thumbBase(src);
  const VolIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const ctl = 'h-10 min-w-10 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors';

  return (
    <div
      ref={box}
      className={`relative w-full h-full bg-black text-white overflow-hidden select-none ${visible ? '' : 'cursor-none'}`}
      onPointerMove={(e) => { if (e.pointerType === 'mouse') wake(); }}
    >
      <video
        ref={video}
        poster={poster}
        playsInline
        preload="metadata"
        className="absolute inset-0 w-full h-full object-contain"
        onLoadedMetadata={(e) => onSize?.(e.currentTarget.videoWidth, e.currentTarget.videoHeight)}
        onPlay={() => { setPlaying(true); setStarted(true); setEnded(false); wake(); }}
        onPause={() => setPlaying(false)}
        onEnded={() => { setEnded(true); store.set(posKey, '0'); }}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onDurationChange={(e) => setDur(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        onVolumeChange={(e) => { setVolume(e.currentTarget.volume); setMuted(e.currentTarget.muted); }}
        onProgress={(e) => { const b = e.currentTarget.buffered; if (b.length) setBuffered(b.end(b.length - 1)); }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setTime(t);
          if (Math.abs(t - savedAt.current) > 5) { savedAt.current = t; store.set(posKey, String(Math.floor(t))); }
        }}
      />

      {/* picture area: click = play/pause, tap = controls, double tap = ±10 s */}
      <div className="absolute inset-0 touch-manipulation" onPointerUp={onPicture} onDoubleClick={(e) => { if ((e.nativeEvent as PointerEvent).pointerType !== 'touch') fullscreen(); }} />

      {flash && (
        <div className={`absolute inset-y-0 w-1/3 flex flex-col items-center justify-center gap-1 bg-white/10 pointer-events-none ${flash === 'back' ? 'left-0 rounded-r-full' : 'right-0 rounded-l-full'}`}>
          {flash === 'back' ? <RotateCcw size={26} /> : <RotateCw size={26} />}
        </div>
      )}

      {state === 'processing' ? (
        <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center gap-3 px-8">
          <span className="w-8 h-8 border-2 border-white/25 border-t-white rounded-full animate-spin" />
          <p className="text-[14px] font-semibold">{L.processing}</p>
          <p className="text-[12.5px] text-white/70">{L.processingSub}</p>
        </div>
      ) : (state === 'loading' || (waiting && playing)) ? (
        <span className="absolute left-1/2 top-1/2 -ml-6 -mt-6 w-12 h-12 border-[3px] border-white/25 border-t-white rounded-full animate-spin pointer-events-none" />
      ) : visible && (
        <div className="absolute inset-0 flex items-center justify-center gap-8 pointer-events-none">
          {started && <button onClick={() => skip(-SKIP)} aria-label={L.back} className="pointer-events-auto pointer-fine:hidden w-12 h-12 rounded-full bg-black/45 flex items-center justify-center"><RotateCcw size={22} /></button>}
          <button onClick={toggle} aria-label={playing ? L.pause : L.play}
            className={`pointer-events-auto w-[68px] h-[68px] rounded-full bg-black/55 flex items-center justify-center ${playing ? 'pointer-fine:hidden' : ''}`}>
            {playing ? <Pause size={30} className="fill-white" /> : ended ? <RotateCcw size={30} /> : <Play size={32} className="fill-white ml-1" />}
          </button>
          {started && <button onClick={() => skip(SKIP)} aria-label={L.fwd} className="pointer-events-auto pointer-fine:hidden w-12 h-12 rounded-full bg-black/45 flex items-center justify-center"><RotateCw size={22} /></button>}
        </div>
      )}

      {top && (
        <div className={`absolute inset-x-0 top-0 bg-gradient-to-b from-black/50 to-transparent transition-opacity ${visible || state !== 'ready' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>{top}</div>
      )}

      {/* controls */}
      {state === 'ready' && (
        <div className={`absolute inset-x-0 bottom-0 px-3 pb-1.5 pt-14 bg-gradient-to-t from-black/80 to-transparent transition-opacity pointer-events-none ${visible ? 'opacity-100' : 'opacity-0'}`}>
          <div className={visible ? 'pointer-events-auto' : ''}>
            <div
              ref={bar}
              role="slider" tabIndex={0} aria-label={L.seek} aria-valuemin={0} aria-valuemax={Math.floor(dur)} aria-valuenow={Math.floor(shown)} aria-valuetext={clock(shown)}
              className="group relative h-6 pointer-coarse:h-9 flex items-center cursor-pointer touch-none outline-none"
              onPointerDown={(e) => { if (!dur) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag(at(e.clientX) * dur); }}
              onPointerMove={barMove}
              onPointerUp={(e) => { if (drag !== null) { seek(at(e.clientX) * dur); setDrag(null); } if (e.pointerType !== 'mouse') setHover(null); wake(); }}
              onPointerCancel={() => { setDrag(null); setHover(null); }}
              onPointerLeave={() => { if (drag === null) setHover(null); }}
            >
              <div className="relative w-full h-1 group-hover:h-1.5 bg-white/30 rounded-full transition-[height]">
                <div className="absolute inset-y-0 left-0 bg-white/40 rounded-full" style={{ width: `${dur ? Math.min(100, (buffered / dur) * 100) : 0}%` }} />
                <div className="absolute inset-y-0 left-0 bg-live rounded-full" style={{ width: `${pct}%` }} />
                <span className="absolute top-1/2 -mt-[7px] -ml-[7px] w-3.5 h-3.5 rounded-full bg-live pointer-coarse:scale-125 group-focus-visible:ring-2 ring-white" style={{ left: `${pct}%` }} />
              </div>
              {tip && dur > 0 && (
                <div className="absolute bottom-6 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none" style={{ left: `clamp(70px, ${tip.x * 100}%, calc(100% - 70px))` }}>
                  {base && <img src={`${base}/thumbnails/thumbnail.jpg?time=${Math.floor(tip.t / 10) * 10}s&height=80`} alt="" className="h-20 min-w-[80px] bg-black/60 rounded border border-white/70 object-cover" />}
                  <span className="text-[12px] tabular-nums font-semibold bg-black/70 rounded px-1.5">{clock(tip.t)}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-0.5">
              <button onClick={toggle} aria-label={playing ? L.pause : L.play} className={`${ctl} pointer-coarse:hidden`}>
                {playing ? <Pause size={20} className="fill-white" /> : ended ? <RotateCcw size={20} /> : <Play size={20} className="fill-white" />}
              </button>
              <button onClick={() => skip(-SKIP)} aria-label={L.back} className={`${ctl} !hidden pointer-fine:!flex`}><RotateCcw size={18} /></button>
              <button onClick={() => skip(SKIP)} aria-label={L.fwd} className={`${ctl} !hidden pointer-fine:!flex`}><RotateCw size={18} /></button>
              <button onClick={toggleMute} aria-label={L.mute} className={ctl}><VolIcon size={20} /></button>
              <input
                type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} aria-label={L.volume}
                onChange={(e) => setVol(Number(e.target.value))}
                className="hidden pointer-fine:block w-20 h-1 accent-white cursor-pointer"
              />
              <span className="ml-2 text-[12.5px] tabular-nums whitespace-nowrap">{clock(shown)} / {clock(dur)}</span>
              <span className="flex-1" />
              <div className="relative">
                <button onClick={() => { setMenu((m) => !m); wake(); }} aria-label={L.speed} aria-expanded={menu} className={`${ctl} px-2 text-[13px] font-semibold tabular-nums`}>{speed}×</button>
                {menu && (
                  <div className="absolute bottom-11 right-0 bg-black/90 rounded-xl py-1 min-w-[84px]">
                    {SPEEDS.map((s) => (
                      <button key={s} onClick={() => { if (video.current) video.current.playbackRate = s; setSpeed(s); setMenu(false); }}
                        className={`block w-full h-8 px-4 text-left text-[13px] tabular-nums hover:bg-white/15 ${s === speed ? 'font-bold text-live' : ''}`}>{s}×</button>
                    ))}
                  </div>
                )}
              </div>
              <button onClick={fullscreen} aria-label={L.full} className={ctl}>{full ? <Minimize size={20} /> : <Maximize size={20} />}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
