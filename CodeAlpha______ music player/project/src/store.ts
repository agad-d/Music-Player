/* ====================================================================
   store.ts — localStorage persistence layer.
   Saves: settings (volume, theme, shuffle, repeat, EQ), custom playlists,
   favorites, recently-played history, per-song playback positions, and
   listening statistics. Everything is namespaced under "resonance:".
   ==================================================================== */

import type { Song } from './songs.js';

const PREFIX = 'resonance:';

export type RepeatMode = 'off' | 'all' | 'one';

export interface Playlist {
  id: string;
  name: string;
  songIds: string[];
  createdAt: number;
}

export interface HistoryEntry {
  songId: string;
  playedAt: number;
}

export interface Stats {
  totalSeconds: number;
  playCounts: Record<string, number>; // songId -> count
  artistSeconds: Record<string, number>; // artist -> seconds
  artistCounts: Record<string, number>;
}

export interface Settings {
  volume: number;
  muted: boolean;
  theme: 'dark' | 'light';
  shuffle: boolean;
  repeat: RepeatMode;
  eq: Record<string, number>; // band -> gain dB
  eqPreset: string;
  normalize: boolean;
  crossfade: number; // seconds
  positions: Record<string, number>; // songId -> seconds (resume)
}

const DEFAULT_EQ: Record<string, number> = {
  bass: 0,
  mid: 0,
  treble: 0,
};

const DEFAULT_SETTINGS: Settings = {
  volume: 80,
  muted: false,
  theme: 'dark',
  shuffle: false,
  repeat: 'off',
  eq: { ...DEFAULT_EQ },
  eqPreset: 'flat',
  normalize: false,
  crossfade: 4,
  positions: {},
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(fallback)) return (Array.isArray(parsed) ? parsed : fallback) as T;
    if (typeof fallback === 'object' && fallback !== null)
      return { ...fallback, ...parsed } as T;
    return (parsed as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable — ignore */
  }
}

/* ---------- Settings ---------- */
export function getSettings(): Settings {
  const s = read<Settings>('settings', DEFAULT_SETTINGS);
  s.eq = { ...DEFAULT_EQ, ...s.eq };
  s.positions = s.positions || {};
  return s;
}
export function saveSettings(s: Settings): void {
  write('settings', s);
}

/* ---------- Playlists ---------- */
export function getPlaylists(): Playlist[] {
  return read<Playlist[]>('playlists', []);
}
export function savePlaylists(list: Playlist[]): void {
  write('playlists', list);
}

/* ---------- Favorites ---------- */
export function getFavorites(): string[] {
  return read<string[]>('favorites', []);
}
export function saveFavorites(ids: string[]): void {
  write('favorites', ids);
}

/* ---------- History ---------- */
export function getHistory(): HistoryEntry[] {
  return read<HistoryEntry[]>('history', []);
}
export function saveHistory(h: HistoryEntry[]): void {
  // cap at 200 entries
  write('history', h.slice(-200));
}

/* ---------- Stats ---------- */
export function getStats(): Stats {
  return read<Stats>('stats', {
    totalSeconds: 0,
    playCounts: {},
    artistSeconds: {},
    artistCounts: {},
  });
}
export function saveStats(s: Stats): void {
  write('stats', s);
}

/* ---------- Position resume ---------- */
export function getPosition(songId: string): number {
  const s = getSettings();
  return s.positions[songId] || 0;
}
export function savePosition(songId: string, seconds: number): void {
  const s = getSettings();
  s.positions[songId] = seconds;
  write('settings', s);
}
export function clearPosition(songId: string): void {
  const s = getSettings();
  delete s.positions[songId];
  write('settings', s);
}

/* ---------- Helpers for stats ---------- */
export function recordPlay(song: Song, secondsPlayed: number): void {
  const stats = getStats();
  stats.totalSeconds += secondsPlayed;
  stats.playCounts[song.id] = (stats.playCounts[song.id] || 0) + 1;
  stats.artistSeconds[song.artist] = (stats.artistSeconds[song.artist] || 0) + secondsPlayed;
  stats.artistCounts[song.artist] = (stats.artistCounts[song.artist] || 0) + 1;
  saveStats(stats);
}

export function addHistory(songId: string): void {
  const h = getHistory();
  h.push({ songId, playedAt: Date.now() });
  saveHistory(h);
}
