/* ====================================================================
   queue.ts — Queue + intelligent shuffle logic.
   - Maintains an ordered queue of song ids plus a "original" order for
     un-shuffling.
   - Intelligent shuffle: avoids repeating recently-played songs by keeping
     a recency window and picking from songs outside it first.
   - Repeat modes: off / all / one.
   ==================================================================== */

import type { RepeatMode } from './store.js';

export class Queue {
  private ids: string[] = [];
  private original: string[] = [];
  private cursor = 0; // index into `ids` of the current song
  private shuffle = false;
  private repeat: RepeatMode = 'off';
  private recent: string[] = []; // recently played, most-recent last
  private readonly RECENCY = 3; // how many recent ids to avoid in shuffle

  setLibrary(ids: string[]): void {
    this.ids = [...ids];
    this.original = [...ids];
  }

  get list(): string[] {
    return this.ids;
  }
  get currentIndex(): number {
    return this.cursor;
  }
  get currentId(): string | null {
    return this.ids[this.cursor] ?? null;
  }
  get isShuffle(): boolean {
    return this.shuffle;
  }
  get repeatMode(): RepeatMode {
    return this.repeat;
  }

  setShuffle(on: boolean): void {
    if (on === this.shuffle) return;
    this.shuffle = on;
    if (on) this.shuffleFrom(this.cursor);
    else this.unshuffle();
  }

  /** Fisher-Yates shuffle but keeps the current song at the cursor. */
  private shuffleFrom(_start: number): void {
    const current = this.ids[this.cursor];
    const rest = this.ids.filter((_, i) => i !== this.cursor);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    this.ids = [current, ...rest];
    this.cursor = 0;
  }

  private unshuffle(): void {
    const current = this.ids[this.cursor];
    this.ids = [...this.original];
    this.cursor = Math.max(0, this.ids.indexOf(current));
  }

  setRepeat(mode: RepeatMode): void {
    this.repeat = mode;
  }

  /** Jump to a specific song id (e.g. user clicked it). */
  jumpTo(id: string): void {
    const idx = this.ids.indexOf(id);
    if (idx >= 0) this.cursor = idx;
  }

  /** Add a song to the end of the queue. */
  enqueue(id: string): void {
    this.ids.push(id);
    this.original.push(id);
  }

  /** Insert a song right after the current position. */
  playNext(id: string): void {
    this.ids.splice(this.cursor + 1, 0, id);
    this.original.splice(this.original.indexOf(this.ids[this.cursor + 2] ?? '') + 1, 0, id);
  }

  removeAt(index: number): void {
    if (index < 0 || index >= this.ids.length) return;
    const removed = this.ids[index];
    this.ids.splice(index, 1);
    const oi = this.original.indexOf(removed);
    if (oi >= 0) this.original.splice(oi, 1);
    if (index < this.cursor) this.cursor--;
    if (index === this.cursor && this.cursor >= this.ids.length) this.cursor = 0;
  }

  clear(): void {
    this.ids = [];
    this.original = [];
    this.cursor = 0;
  }

  reorder(from: number, to: number): void {
    if (from < 0 || to < 0 || from === to) return;
    const [item] = this.ids.splice(from, 1);
    this.ids.splice(to, 0, item);
    this.cursor = this.ids.indexOf(this.currentId ?? item);
  }

  /** Record that a song was played (for intelligent shuffle recency). */
  markPlayed(id: string): void {
    this.recent = this.recent.filter((r) => r !== id);
    this.recent.push(id);
    if (this.recent.length > this.RECENCY * 2) this.recent.shift();
  }

  /** Returns the next song id honoring repeat + intelligent shuffle. */
  next(auto = true): string | null {
    if (this.repeat === 'one' && auto) {
      return this.currentId;
    }
    if (this.cursor < this.ids.length - 1) {
      this.cursor++;
    } else if (this.repeat === 'all') {
      this.cursor = 0;
    } else {
      return null; // end of queue
    }
    // Intelligent shuffle: if the next pick is in the recency window, try to
    // find a better candidate further ahead and swap it in.
    if (this.shuffle) {
      const upcoming = this.ids[this.cursor];
      if (this.recent.includes(upcoming)) {
        for (let i = this.cursor + 1; i < this.ids.length; i++) {
          if (!this.recent.includes(this.ids[i])) {
            [this.ids[this.cursor], this.ids[i]] = [this.ids[i], this.ids[this.cursor]];
            break;
          }
        }
      }
    }
    return this.currentId;
  }

  prev(): string | null {
    if (this.cursor > 0) {
      this.cursor--;
    } else if (this.repeat === 'all') {
      this.cursor = this.ids.length - 1;
    } else {
      return this.currentId; // stay at first
    }
    return this.currentId;
  }
}
