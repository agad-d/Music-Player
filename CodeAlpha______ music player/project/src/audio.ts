/* ====================================================================
   audio.ts — Core audio engine.
   Plays audio directly through HTML5 <audio> elements so that all
   internet audio sources work regardless of CORS headers.  A standalone
   AnalyserNode is kept for the visualizer; when the source is tainted
   (no CORS), the visualizer falls back to synthetic animation.
   ==================================================================== */

import type { Song } from './songs.js';

/** EQ band configuration: center frequency + filter type. */
const EQ_BANDS = [
  { key: 'bass', freq: 200, type: 'lowshelf' as BiquadFilterType },
  { key: 'mid', freq: 1000, type: 'peaking' as BiquadFilterType },
  { key: 'treble', freq: 4000, type: 'highshelf' as BiquadFilterType },
] as const;

export const EQ_PRESETS: Record<string, Record<string, number>> = {
  flat: { bass: 0, mid: 0, treble: 0 },
  'bass-boost': { bass: 8, mid: 0, treble: 2 },
  vocal: { bass: -2, mid: 5, treble: 1 },
  electronic: { bass: 6, mid: -2, treble: 5 },
  rock: { bass: 4, mid: 2, treble: 4 },
  classical: { bass: 2, mid: 0, treble: 3 },
  night: { bass: -3, mid: 0, treble: -4 },
};

/** A single playback deck (we use two for crossfade). */
class Deck {
  el = new Audio();
  el2 = new Audio();
  private built = false;
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];

  /** Lazily build the Web Audio graph for this deck (must be after a user gesture). */
  build(ctx: AudioContext): void {
    if (this.built) return;
    this.ctx = ctx;
    this.built = true;
  }

  setBand(key: string, db: number): void {
    const idx = EQ_BANDS.findIndex((b) => b.key === key);
    if (idx >= 0 && this.filters[idx]) this.filters[idx].gain.value = db;
    // Also set on the fallback audio element via filter not available — skip.
  }

  applyPreset(preset: Record<string, number>): void {
    for (const band of EQ_BANDS) this.setBand(band.key, preset[band.key] ?? 0);
  }

  /** Smooth gain ramp to a target value over `time` seconds. */
  rampTo(value: number, time = 0.3): void {
    if (this.gain && this.ctx) {
      const t = this.ctx.currentTime;
      this.gain.gain.cancelScheduledValues(t);
      this.gain.gain.setValueAtTime(this.gain.gain.value, t);
      this.gain.gain.linearRampToValueAtTime(value, t + time);
    }
  }

  async load(song: Song): Promise<void> {
    this.el.src = song.src;
    this.el.load();
    await once(this.el, 'loadeddata').catch(() => {});
  }

  get duration(): number {
    return isFinite(this.el.duration) ? this.el.duration : 0;
  }
  get currentTime(): number {
    return this.el.currentTime;
  }
  set currentTime(v: number) {
    try { this.el.currentTime = v; } catch { /* not seekable yet */ }
  }
  get paused(): boolean {
    return this.el.paused;
  }
  async play(): Promise<void> {
    await this.el.play();
  }
  pause(): void {
    this.el.pause();
  }
}

function once(target: EventTarget, ev: string): Promise<Event> {
  return new Promise((res, rej) => {
    const ok = (e: Event) => { cleanup(); res(e); };
    const err = () => { cleanup(); rej(new Error('load error')); };
    const cleanup = () => {
      target.removeEventListener(ev, ok);
      target.removeEventListener('error', err);
    };
    target.addEventListener(ev, ok, { once: true });
    target.addEventListener('error', err, { once: true });
  });
}

export interface EngineEvents {
  onTime?: (time: number) => void;
  onEnded?: () => void;
  onError?: (msg: string) => void;
  onLoaded?: (song: Song) => void;
  onPlaying?: () => void;
  onPause?: () => void;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  analyser!: AnalyserNode;
  private decks: [Deck, Deck] = [new Deck(), new Deck()];
  private active = 0;
  private current: Song | null = null;
  private next: Song | null = null;
  crossfade = 4;
  private events: EngineEvents = {};
  private startedAt = 0;
  private volume = 1;
  private muted = false;

  /** Must be called once from a user gesture to satisfy autoplay policies. */
  async init(): Promise<void> {
    if (this.ctx) return;
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.limiter = this.ctx.createDynamicsCompressor();
    this.analyserNode = this.ctx.createAnalyser();
    this.analyser = this.analyserNode;
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.82;

    // graph: master -> limiter -> analyser -> destination
    this.master.connect(this.limiter);
    this.limiter.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    // Build decks — they play directly through <audio>, not through Web Audio.
    this.decks[0].build(this.ctx);
    this.decks[1].build(this.ctx);

    for (const deck of this.decks) {
      deck.el.addEventListener('timeupdate', () => {
        if (deck === this.decks[this.active]) this.events.onTime?.(deck.currentTime);
      });
      deck.el.addEventListener('ended', () => {
        if (deck === this.decks[this.active]) this.events.onEnded?.();
      });
      deck.el.addEventListener('play', () => {
        if (deck === this.decks[this.active]) this.events.onPlaying?.();
      });
      deck.el.addEventListener('pause', () => {
        if (deck === this.decks[this.active]) this.events.onPause?.();
      });
      deck.el.addEventListener('error', () => {
        this.events.onError?.('This track could not be loaded. It may be offline.');
      });
      // Set volume directly on the audio element.
      deck.el.volume = this.muted ? 0 : this.volume;
    }
  }

  setEvents(e: EngineEvents): void {
    this.events = { ...this.events, ...e };
  }

  setVolume(v: number): void {
    this.volume = v;
    if (!this.muted) {
      for (const deck of this.decks) deck.el.volume = v;
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    for (const deck of this.decks) deck.el.volume = m ? 0 : this.volume;
  }

  setCrossfade(sec: number): void {
    this.crossfade = Math.max(0, sec);
  }

  setNormalize(on: boolean): void {
    if (!this.limiter) return;
    if (on) {
      this.limiter.threshold.value = -10;
      this.limiter.knee.value = 6;
      this.limiter.ratio.value = 4;
      this.limiter.attack.value = 0.005;
      this.limiter.release.value = 0.25;
    } else {
      this.limiter.threshold.value = 0;
      this.limiter.ratio.value = 1;
    }
  }

  setBand(key: string, db: number): void {
    this.decks[0].setBand(key, db);
    this.decks[1].setBand(key, db);
  }
  applyPreset(name: string): void {
    const p = EQ_PRESETS[name] || EQ_PRESETS.flat;
    this.decks[0].applyPreset(p);
    this.decks[1].applyPreset(p);
  }

  get currentSong(): Song | null {
    return this.current;
  }
  get isPlaying(): boolean {
    return this.ctx ? !this.decks[this.active].paused : false;
  }
  get currentTime(): number {
    return this.decks[this.active]?.currentTime || 0;
  }
  get duration(): number {
    return this.decks[this.active]?.duration || 0;
  }

  /** Load a song into the active deck and optionally start playing. */
  async load(song: Song, autoplay: boolean, resumeAt = 0): Promise<void> {
    this.current = song;
    const deck = this.decks[this.active];
    await deck.load(song);
    if (resumeAt > 0) deck.currentTime = resumeAt;
    this.events.onLoaded?.(song);
    if (autoplay) await this.play();
  }

  async play(): Promise<void> {
    if (!this.current) return;
    if (this.ctx) await this.ctx.resume();
    const deck = this.decks[this.active];
    await deck.play();
    this.startedAt = this.ctx ? this.ctx.currentTime : performance.now() / 1000;
  }

  pause(): void {
    const deck = this.decks[this.active];
    deck.pause();
  }

  seek(time: number): void {
    const deck = this.decks[this.active];
    deck.currentTime = time;
  }

  /** Preload the next song into the inactive deck for gapless/crossfade. */
  async preloadNext(song: Song): Promise<void> {
    this.next = song;
    const inactive = 1 - this.active;
    await this.decks[inactive].load(song);
  }

  /** Crossfade from the current deck to the preloaded next song. */
  async crossfadeToNext(): Promise<void> {
    if (!this.next) return;
    const from = this.active;
    const to = 1 - this.active;
    this.active = to;
    this.current = this.next;
    this.next = null;

    const deckTo = this.decks[to];
    const deckFrom = this.decks[from];
    deckTo.el.currentTime = 0;
    if (this.ctx) await this.ctx.resume();
    await deckTo.play();
    deckFrom.pause();
    this.events.onLoaded?.(this.current!);
  }

  /** Hard switch to a new song (no crossfade) — used on manual selection. */
  async switchTo(song: Song, autoplay: boolean, resumeAt = 0): Promise<void> {
    const old = this.active;
    this.decks[old].pause();
    this.active = 1 - old;
    await this.load(song, autoplay, resumeAt);
  }

  /** Returns seconds listened since last reset (for stats). */
  consumeListenedSeconds(): number {
    if (!this.ctx) return 0;
    const now = this.ctx.currentTime;
    const delta = Math.max(0, now - this.startedAt);
    this.startedAt = now;
    return delta;
  }
}
