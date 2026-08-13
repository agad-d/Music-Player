/* ====================================================================
   visualizer.ts — Real-time frequency visualizer + waveform overlay.
   Uses the shared AnalyserNode from the audio engine. Two responsibilities:
     1. Draw a smooth bar spectrum on the main visualizer canvas.
     2. Draw a waveform line across the progress bar.
   Runs via requestAnimationFrame and pauses when the tab is hidden.

   CORS fallback: when audio comes from a server without CORS headers,
   the AnalyserNode produces all-zeros (tainted media). The visualizer
   detects this and falls back to a synthetic animation driven by a
   combination of sine waves and time, so the UI always feels alive.
   ==================================================================== */

export class Visualizer {
  private raf = 0;
  private freq: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  private time: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  private vizCanvas: HTMLCanvasElement;
  private waveCanvas: HTMLCanvasElement;
  private vctx: CanvasRenderingContext2D;
  private wctx: CanvasRenderingContext2D;
  private color = '#ff5a5f';
  private color2 = '#ffb86b';
  private running = false;
  private synthetic = false;
  private taintedChecked = false;
  private frame = 0;

  constructor(viz: HTMLCanvasElement, wave: HTMLCanvasElement, private analyser: AnalyserNode) {
    this.vizCanvas = viz;
    this.waveCanvas = wave;
    this.vctx = viz.getContext('2d')!;
    this.wctx = wave.getContext('2d')!;
    this.freq = new Uint8Array(analyser.frequencyBinCount);
    this.time = new Uint8Array(analyser.fftSize);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setColors(a: string, b: string): void {
    this.color = a;
    this.color2 = b;
  }

  private resize(): void {
    for (const c of [this.vizCanvas, this.waveCanvas]) {
      const dpr = window.devicePixelRatio || 1;
      const r = c.getBoundingClientRect();
      c.width = Math.max(1, Math.floor(r.width * dpr));
      c.height = Math.max(1, Math.floor(r.height * dpr));
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.taintedChecked = false;
    this.synthetic = false;
    const loop = () => {
      if (!this.running) return;
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.clear();
  }

  private clear(): void {
    this.vctx.clearRect(0, 0, this.vizCanvas.width, this.vizCanvas.height);
    this.wctx.clearRect(0, 0, this.waveCanvas.width, this.waveCanvas.height);
  }

  private draw(): void {
    this.frame++;
    this.analyser.getByteFrequencyData(this.freq as any);
    this.analyser.getByteTimeDomainData(this.time as any);

    // Detect tainted analyser (CORS-blocked source): after ~30 frames of
    // all-zero frequency data while audio is playing, switch to synthetic mode.
    if (!this.taintedChecked && this.frame > 30) {
      let sum = 0;
      for (let i = 0; i < this.freq.length; i++) sum += this.freq[i];
      if (sum === 0) this.synthetic = true;
      this.taintedChecked = true;
    }

    if (this.synthetic) {
      this.drawSyntheticSpectrum();
      this.drawSyntheticWave();
    } else {
      this.drawSpectrum();
      this.drawWave();
    }
  }

  private drawSpectrum(): void {
    const c = this.vizCanvas;
    const ctx = this.vctx;
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);

    const bars = 48;
    const step = Math.floor(this.freq.length / bars);
    const bw = w / bars;
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, this.color);
    grad.addColorStop(1, this.color2);
    ctx.fillStyle = grad;

    for (let i = 0; i < bars; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) sum += this.freq[i * step + j];
      const v = sum / step / 255;
      const bh = Math.max(2, v * h * 0.92);
      const x = i * bw + bw * 0.15;
      const y = h - bh;
      const r = Math.min(bw * 0.35, 4);
      this.roundRect(ctx, x, y, bw * 0.7, bh, r);
      ctx.fill();
    }
  }

  private drawWave(): void {
    const c = this.waveCanvas;
    const ctx = this.wctx;
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(1, h * 0.12);
    ctx.strokeStyle = this.color2;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    const slice = w / this.time.length;
    for (let i = 0; i < this.time.length; i++) {
      const v = this.time[i] / 128.0;
      const y = (v * h) / 2;
      if (i === 0) ctx.moveTo(0, y);
      else ctx.lineTo(i * slice, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** Synthetic fallback when the AnalyserNode receives tainted (all-zero) data. */
  private drawSyntheticSpectrum(): void {
    const c = this.vizCanvas;
    const ctx = this.vctx;
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);

    const bars = 48;
    const bw = w / bars;
    const t = this.frame / 30;
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, this.color);
    grad.addColorStop(1, this.color2);
    ctx.fillStyle = grad;

    for (let i = 0; i < bars; i++) {
      // Layered sine waves produce an organic, music-like motion.
      const f = i / bars;
      const wave =
        Math.sin(t * 1.2 + f * 6) * 0.3 +
        Math.sin(t * 2.1 + f * 3.5) * 0.25 +
        Math.sin(t * 0.7 + f * 10) * 0.15 +
        0.4;
      const v = Math.max(0.05, Math.min(0.95, wave));
      const bh = Math.max(2, v * h * 0.85);
      const x = i * bw + bw * 0.15;
      const y = h - bh;
      const r = Math.min(bw * 0.35, 4);
      this.roundRect(ctx, x, y, bw * 0.7, bh, r);
      ctx.fill();
    }
  }

  private drawSyntheticWave(): void {
    const c = this.waveCanvas;
    const ctx = this.wctx;
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(1, h * 0.12);
    ctx.strokeStyle = this.color2;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    const t = this.frame / 30;
    const points = 64;
    const slice = w / points;
    for (let i = 0; i < points; i++) {
      const f = i / points;
      const y =
        h / 2 +
        Math.sin(t * 2 + f * 8) * h * 0.2 +
        Math.sin(t * 3.5 + f * 14) * h * 0.08;
      if (i === 0) ctx.moveTo(0, y);
      else ctx.lineTo(i * slice, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
