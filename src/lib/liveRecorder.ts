'use client';

/**
 * Records the broadcaster's camera + mic in the browser (Cloudflare does not record
 * WebRTC lives). Frames are drawn onto a canvas so switching cameras mid-live doesn't
 * break the recording. Chunks are kept in memory (~1 Mbps ≈ 450 MB per hour).
 */
export class LiveRecorder {
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  mime = '';

  static supported() {
    return typeof window !== 'undefined' && 'MediaRecorder' in window && !!HTMLCanvasElement.prototype.captureStream;
  }

  get active() { return !!this.rec && this.rec.state !== 'inactive'; }
  get bytes() { return this.chunks.reduce((s, c) => s + c.size, 0); }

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
      this.rec = new MediaRecorder(stream, { ...(this.mime ? { mimeType: this.mime } : {}), videoBitsPerSecond: 1_000_000, audioBitsPerSecond: 96_000 });
    } catch {
      this.stopDrawing();
      return false;
    }
    this.chunks = [];
    this.rec.ondataavailable = (e) => { if (e.data?.size) this.chunks.push(e.data); };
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

  /** Stop and return the full recording (null if nothing was recorded). */
  stop(): Promise<Blob | null> {
    this.stopDrawing();
    const rec = this.rec;
    this.rec = null;
    if (!rec) return Promise.resolve(this.chunks.length ? new Blob(this.chunks, { type: this.mime || 'video/webm' }) : null);
    return new Promise((resolve) => {
      rec.onstop = () => resolve(this.chunks.length ? new Blob(this.chunks, { type: rec.mimeType || this.mime || 'video/webm' }) : null);
      try { rec.stop(); } catch { resolve(null); }
    });
  }

  discard() {
    this.stopDrawing();
    try { this.rec?.stop(); } catch { /* ignore */ }
    this.rec = null;
    this.chunks = [];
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
