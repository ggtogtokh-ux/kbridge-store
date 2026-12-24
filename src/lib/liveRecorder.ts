'use client';

import { recStore, type RecMeta } from '@/lib/recStore';

/**
 * Records the broadcaster's camera + mic in the browser (Cloudflare does not record
 * WebRTC lives). Frames are drawn onto a canvas so switching cameras mid-live doesn't
 * break the recording. Pieces go to the browser's disk (recStore, ~450 MB per hour); a piece that
 * can't be written stays in memory, so nothing is lost when storage is full or blocked.
 */
export class LiveRecorder {
  private meta: RecMeta;
  private pending: Promise<unknown> = Promise.resolve();

  constructor(sessionId: string, title = '') {
    this.meta = { id: sessionId, title, mime: '', bytes: 0, chunks: 0, touched: 0 };
  }

  private rec: MediaRecorder | null = null;
  /** in order; null = safely on disk */
  private chunks: (Blob | null)[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  mime = '';

  static supported() {
    return typeof window !== 'undefined' && 'MediaRecorder' in window && !!HTMLCanvasElement.prototype.captureStream;
  }

  get active() { return !!this.rec && this.rec.state !== 'inactive'; }
  get bytes() { return this.meta.bytes; }

  start(video: HTMLVideoElement, audio?: MediaStreamTrack | null, mirror = false) {
    if (this.active || !LiveRecorder.supported()) return false;
    const w = video.videoWidth || 720;
    const h = video.videoHeight || 1280;
    const scale = Math.min(1, 1280 / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    this.canvas = canvas;
    const draw = () => {
      if (video.readyState < 2) return;
      // follow the source size (camera flip / rotation)
      const vw = video.videoWidth, vh = video.videoHeight;
      if (vw && vh) {
        const s = Math.min(1, 1280 / Math.max(vw, vh));
        const cw = Math.round(vw * s), ch = Math.round(vh * s);
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      }
      ctx.save();
      if (mirror) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    };
    draw();
    this.timer = setInterval(draw, 1000 / 25);

    const stream = canvas.captureStream(25);
    if (audio) stream.addTrack(audio);
    const candidates = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
    this.mime = candidates.find((m) => MediaRecorder.isTypeSupported?.(m)) ?? '';
    try {
      this.rec = new MediaRecorder(stream, { ...(this.mime ? { mimeType: this.mime } : {}), videoBitsPerSecond: 1_000_000, audioBitsPerSecond: 96_000,
        // Chrome cuts mp4 pieces only at key frames: without this nothing reaches the disk until the live ends
        videoKeyFrameIntervalDuration: 2000 } as MediaRecorderOptions);
    } catch {
      this.stopDrawing();
      return false;
    }
    this.chunks = [];
    this.meta = { ...this.meta, mime: this.rec.mimeType || this.mime, bytes: 0, chunks: 0 };
    this.rec.ondataavailable = (e) => { if (e.data?.size) this.keep(e.data); };
    this.rec.start(5000);
    return true;
  }

  setMirror(mirror: boolean, video: HTMLVideoElement) {
    // restart the draw loop with the new orientation without touching the recorder
    if (!this.canvas || !this.timer) return;
    clearInterval(this.timer);
    const canvas = this.canvas;
    const ctx = canvas.getContext('2d')!;
    this.timer = setInterval(() => {
      if (video.readyState < 2) return;
      ctx.save();
      if (mirror) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    }, 1000 / 25);
  }

  private stopDrawing() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private keep(b: Blob) {
    const n = this.chunks.push(b) - 1;
    this.meta = { ...this.meta, bytes: this.meta.bytes + b.size, chunks: n + 1, touched: Date.now() };
    const meta = this.meta, list = this.chunks;
    this.pending = this.pending.then(() => recStore.add(meta, n, b)).then(() => { list[n] = null; }, (e) => { console.warn('[rec] kept in memory', e); });
  }

  private async assemble(): Promise<Blob | null> {
    await this.pending;
    const parts: Blob[] = [];
    for (let n = 0; n < this.chunks.length; n++) {
      const c = this.chunks[n] ?? (await recStore.chunk(this.meta.id, n));
      if (c) parts.push(c);
    }
    return parts.length ? new Blob(parts, { type: this.meta.mime || 'video/webm' }) : null;
  }

  /** Forget the copy on disk (after it was uploaded, or thrown away on purpose). */
  async clear() {
    await this.pending;
    this.chunks = [];
    await recStore.remove(this.meta.id).catch(() => {});
  }

  /** Stop and return the full recording (null if nothing was recorded). */
  stop(): Promise<Blob | null> {
    this.stopDrawing();
    const rec = this.rec;
    this.rec = null;
    if (!rec || rec.state === 'inactive') return this.assemble();
    return new Promise((resolve) => {
      rec.onstop = () => resolve(this.assemble());
      try { rec.stop(); } catch { resolve(this.assemble()); }
    });
  }

  discard() {
    this.stopDrawing();
    if (this.rec) { this.rec.ondataavailable = null; try { this.rec.stop(); } catch { /* ignore */ } }
    this.rec = null;
    void this.clear();
  }
}

/** Resumable (tus) upload straight to Cloudflare Stream, 10 MiB chunks with retries. */
export async function tusUpload(url: string, blob: Blob, onProgress: (p: number) => void) {
  const CHUNK = 10 * 1024 * 1024; // multiple of 256 KiB, as Cloudflare requires
  let offset = 0;
  while (offset < blob.size) {
    const part = blob.slice(offset, Math.min(offset + CHUNK, blob.size));
    let ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      try {
        const r = await fetch(url, {
          method: 'PATCH',
          headers: { 'Tus-Resumable': '1.0.0', 'Upload-Offset': String(offset), 'Content-Type': 'application/offset+octet-stream' },
          body: part,
        });
        if (r.ok) {
          const next = Number(r.headers.get('Upload-Offset'));
          offset = Number.isFinite(next) && next > offset ? next : offset + part.size;
          ok = true;
        } else if (attempt === 2) {
          throw new Error(`upload ${r.status}`);
        }
      } catch (e) {
        if (attempt === 2) throw e;
        await new Promise((res) => setTimeout(res, 1500 * (attempt + 1)));
      }
    }
    onProgress(Math.min(1, offset / blob.size));
  }
}
