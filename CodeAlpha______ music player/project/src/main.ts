/* ====================================================================
   main.ts — Application controller.
   Wires the audio engine, queue, store, visualizer, and DOM together.
   Handles all user interactions, views, keyboard shortcuts, media session,
   sleep timer, and dynamic UI theming.
   ==================================================================== */

import './style.css';
import { SONGS, byId, type Song } from './songs.js';
import { AudioEngine, EQ_PRESETS } from './audio.js';
import { Queue } from './queue.js';
import { Visualizer } from './visualizer.js';
import { extractDominantColor } from './color.js';
import * as store from './store.js';

/* ---------- App state ---------- */
const engine = new AudioEngine();
const queue = new Queue();
let settings = store.getSettings();
let playlists = store.getPlaylists();
let favorites = store.getFavorites();
let history = store.getHistory();
let stats = store.getStats();
let currentView: string = 'library';
let currentPlaylistId: string | null = null;
let visualizer: Visualizer | null = null;
let sleepTimer: number | null = null;
let sleepEndsAt = 0;
let lastStatsFlush = 0;

/* ---------- DOM ---------- */
const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;
const $$ = <T extends HTMLElement = HTMLElement>(sel: string): T[] => Array.from(document.querySelectorAll<T>(sel));

const el = {
  app: $('#app')!,
  search: $('#search') as HTMLInputElement,
  btnTheme: $('#btn-theme'),
  btnFullscreen: $('#btn-fullscreen'),
  btnMini: $('#btn-mini'),
  sidebar: $('#sidebar'),
  viewTitle: $('#view-title'),
  viewBody: $('#view-body'),
  btnPlayAll: $('#btn-play-all'),
  btnShuffleAll: $('#btn-shuffle-all'),
  playlistList: $('#playlist-list'),
  btnNewPlaylist: $('#btn-new-playlist'),
  npArt: $('#np-art') as HTMLImageElement,
  npGlow: $('#np-glow'),
  npTitle: $('#np-title'),
  npArtist: $('#np-artist'),
  npAlbum: $('#np-album'),
  npSource: $('#np-source'),
  npControls: $('.np-controls')!,
  btnFav: $('#btn-fav'),
  btnShuffle: $('#btn-shuffle'),
  btnPrev: $('#btn-prev'),
  btnPlay: $('#btn-play'),
  btnNext: $('#btn-next'),
  btnRepeat: $('#btn-repeat'),
  btnQueue: $('#btn-queue'),
  timeCurrent: $('#time-current'),
  timeTotal: $('#time-total'),
  progressBar: $('#progress-bar'),
  progressFill: $('#progress-fill'),
  progressHandle: $('#progress-handle'),
  waveform: $('#waveform') as HTMLCanvasElement,
  visualizer: $('#visualizer') as HTMLCanvasElement,
  volume: $('#volume') as HTMLInputElement,
  btnMute: $('#btn-mute'),
  btnEq: $('#btn-eq'),
  queueDrawer: $('#queue-drawer'),
  queueList: $('#queue-list'),
  btnClearQueue: $('#btn-clear-queue'),
  btnCloseQueue: $('#btn-close-queue'),
  eqPanel: $('#eq-panel'),
  eqBands: $('#eq-bands'),
  eqPreset: $('#eq-preset') as HTMLSelectElement,
  eqNormalize: $('#eq-normalize') as HTMLInputElement,
  btnCloseEq: $('#btn-close-eq'),
  miniPlayer: $('#mini-player'),
  miniArt: $('#mini-art') as HTMLImageElement,
  miniTitle: $('#mini-title'),
  miniArtist: $('#mini-artist'),
  miniPrev: $('#mini-prev'),
  miniPlay: $('#mini-play'),
  miniNext: $('#mini-next'),
  miniExpand: $('#mini-expand'),
  sleepSelect: $('#sleep-select') as HTMLSelectElement,
  sleepRemaining: $('#sleep-remaining'),
  toast: $('#toast'),
  nowplaying: $('#nowplaying'),
};

/* ---------- Toast ---------- */
let toastTimer = 0;
function toast(msg: string): void {
  el.toast.textContent = msg;
  el.toast.hidden = false;
  requestAnimationFrame(() => el.toast.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.toast.classList.remove('show');
    setTimeout(() => (el.toast.hidden = true), 300);
  }, 2200);
}

/* ---------- Formatting ---------- */
function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
function fmtDuration(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/* ---------- Persistence helpers ---------- */
function persistSettings(): void {
  settings.volume = Number(el.volume.value);
  settings.muted = el.btnMute.dataset.muted === '1';
  settings.theme = document.documentElement.dataset.theme as 'dark' | 'light';
  settings.shuffle = queue.isShuffle;
  settings.repeat = queue.repeatMode;
  settings.eqPreset = el.eqPreset.value;
  settings.normalize = el.eqNormalize.checked;
  store.saveSettings(settings);
}
function persistPlaylists(): void {
  store.savePlaylists(playlists);
}
function persistFavorites(): void {
  store.saveFavorites(favorites);
}

/* ====================================================================
   INIT
   ==================================================================== */
function init(): void {
  // Apply saved settings to UI
  document.documentElement.dataset.theme = settings.theme;
  updateThemeIcon();
  el.volume.value = String(settings.volume);
  el.btnMute.dataset.muted = settings.muted ? '1' : '0';
  el.btnMute.textContent = settings.muted ? '🔇' : '🔊';
  el.eqPreset.value = settings.eqPreset;
  el.eqNormalize.checked = settings.normalize;
  el.btnShuffle.classList.toggle('active', settings.shuffle);
  el.btnRepeat.classList.toggle('active', settings.repeat !== 'off');
  el.btnRepeat.textContent = settings.repeat === 'one' ? '🔂' : '🔁';
  updateRepeatTitle();

  // Build EQ band sliders
  buildEqBands();
  applyEqPreset(settings.eqPreset);

  // Build the library queue + sidebar
  queue.setLibrary(SONGS.map((s) => s.id));
  queue.setShuffle(settings.shuffle);
  queue.setRepeat(settings.repeat);
  renderPlaylists();

  // Wire events
  bindEvents();

  // Render initial view
  switchView('library');
}

/* ====================================================================
   AUDIO ENGINE WIRING
   ==================================================================== */
let engineReady = false;
async function ensureEngine(): Promise<void> {
  if (engineReady) return;
  await engine.init();
  engineReady = true;
  engine.setEvents({
    onTime: (t) => { updateProgress(t); updatePositionState(); },
    onEnded: () => onSongEnded(),
    onError: (msg) => { toast(msg); handleAudioError(); },
    onLoaded: (song) => { onSongLoaded(song); maybePreloadNext(); },
    onPlaying: () => setPlayingState(true),
    onPause: () => setPlayingState(false),
  });
  engine.setVolume(Number(el.volume.value) / 100);
  engine.setMuted(settings.muted);
  engine.setNormalize(settings.normalize);
  engine.setCrossfade(settings.crossfade);
  engine.applyPreset(settings.eqPreset);
  visualizer = new Visualizer(el.visualizer, el.waveform, engine.analyser);
  visualizer.setColors('#ff5a5f', '#ffb86b');
}

function updateProgress(time: number): void {
  const dur = engine.duration;
  const pct = dur > 0 ? (time / dur) * 100 : 0;
  el.progressFill.style.width = `${pct}%`;
  el.progressHandle.style.left = `${pct}%`;
  el.timeCurrent.textContent = fmtTime(time);
  el.timeTotal.textContent = fmtTime(dur);
  el.progressBar.setAttribute('aria-valuenow', String(Math.round(pct)));

  // Persist position every ~5s for resume
  const now = performance.now();
  if (now - lastStatsFlush > 5000) {
    lastStatsFlush = now;
    const song = engine.currentSong;
    if (song) {
      store.savePosition(song.id, time);
      const secs = engine.consumeListenedSeconds();
      if (secs > 0) store.recordPlay(song, secs);
    }
  }
}

function onSongLoaded(song: Song): void {
  errorRetryCount = 0;
  el.npTitle.textContent = song.title;
  el.npArtist.textContent = song.artist;
  el.npAlbum.textContent = song.album;
  el.npSource.textContent = `Source: ${song.source} · ${song.license}`;
  el.npArt.src = song.art;
  el.npArt.alt = `${song.title} — ${song.album}`;
  el.miniArt.src = song.art;
  el.miniTitle.textContent = song.title;
  el.miniArtist.textContent = song.artist;
  el.timeTotal.textContent = fmtTime(engine.duration);
  // Cache the real duration on the song so the library can display it.
  if (engine.duration > 0) {
    song.duration = engine.duration;
    // Refresh visible rows cheaply without a full re-render.
    const row = el.viewBody.querySelector<HTMLElement>(`.song-row[data-id="${song.id}"] .row-dur`);
    if (row) row.textContent = fmtTime(engine.duration);
  }
  updateFavIcon();
  applyDynamicTheme(song);
  updateMediaSession(song);
  renderQueue();
}

function onSongEnded(): void {
  const song = engine.currentSong;
  if (song) {
    store.clearPosition(song.id);
    queue.markPlayed(song.id);
    store.addHistory(song.id);
    const secs = engine.consumeListenedSeconds();
    if (secs > 0) store.recordPlay(song, secs);
  }
  const nextId = queue.next(true);
  if (!nextId) {
    setPlayingState(false);
    toast('Queue finished');
    return;
  }
  const nextSong = byId(nextId);
  if (nextSong) {
    if (queue.repeatMode === 'one') {
      engine.seek(0);
      engine.play();
    } else {
      engine.crossfadeToNext();
    }
  }
}

/* ---------- Dynamic theme from artwork ---------- */
async function applyDynamicTheme(song: Song): Promise<void> {
  const c = await extractDominantColor(song.art, song.color, song.color2);
  document.documentElement.style.setProperty('--accent-dyn', c.primary);
  document.documentElement.style.setProperty('--accent-dyn-2', c.secondary);
  el.npGlow.style.background = c.primary;
  if (visualizer) visualizer.setColors(c.primary, c.secondary);
}

/* ---------- Play / pause state ---------- */
function setPlayingState(playing: boolean): void {
  el.btnPlay.textContent = playing ? '⏸' : '▶';
  el.miniPlay.textContent = playing ? '⏸' : '▶';
  el.nowplaying.classList.toggle('playing', playing);
  if (playing) visualizer?.start();
  else visualizer?.stop();
  navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
}

/* ====================================================================
   PLAYBACK CONTROL
   ==================================================================== */
async function playSong(id: string, resumeAt = 0): Promise<void> {
  const song = byId(id);
  if (!song) return;
  await ensureEngine();
  queue.jumpTo(id);
  errorRetryCount = 0;
  await engine.switchTo(song, true, resumeAt);
  store.addHistory(id);
}

async function togglePlay(): Promise<void> {
  if (!engine.currentSong) {
    // start the library
    const id = queue.currentId || SONGS[0].id;
    await playSong(id, store.getPosition(id));
    return;
  }
  await ensureEngine();
  if (engine.isPlaying) engine.pause();
  else await engine.play();
}

async function next(): Promise<void> {
  await ensureEngine();
  const id = queue.next(false);
  if (!id) { toast('End of queue'); return; }
  const song = byId(id);
  if (song) await engine.switchTo(song, true);
  store.addHistory(id);
}

async function prev(): Promise<void> {
  await ensureEngine();
  // if more than 3s in, restart current
  if (engine.currentTime > 3) { engine.seek(0); return; }
  const id = queue.prev();
  if (!id) return;
  const song = byId(id);
  if (song) await engine.switchTo(song, true);
}

/* ---------- Auto-skip on audio error ---------- */
let errorRetryCount = 0;
const MAX_RETRIES = 5;
async function handleAudioError(): Promise<void> {
  errorRetryCount++;
  if (errorRetryCount > MAX_RETRIES) {
    toast('Multiple tracks failed. Stopping playback.');
    engine.pause();
    return;
  }
  const nextId = queue.next(false);
  if (!nextId) { toast('End of queue'); return; }
  const song = byId(nextId);
  if (song) {
    toast(`Skipping to: ${song.title}`);
    await engine.switchTo(song, true);
  }
}

/* ---------- Preload next for gapless ---------- */
async function maybePreloadNext(): Promise<void> {
  const cur = queue.currentId;
  if (!cur) return;
  const nextId = peekNextId();
  if (nextId) {
    const song = byId(nextId);
    if (song) engine.preloadNext(song).catch(() => {});
  }
}
function peekNextId(): string | null {
  // simulate next without mutating
  const idx = queue.currentIndex;
  if (queue.repeatMode === 'one') return queue.currentId;
  if (idx < queue.list.length - 1) return queue.list[idx + 1];
  if (queue.repeatMode === 'all') return queue.list[0];
  return null;
}

/* ====================================================================
   VIEWS
   ==================================================================== */
function switchView(view: string, playlistId?: string): void {
  currentView = view;
  currentPlaylistId = playlistId ?? null;
  $$('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.view === view));
  const titles: Record<string, string> = {
    library: 'Library',
    favorites: 'Favorites',
    history: 'Recently Played',
    stats: 'Listening Statistics',
    recommend: 'For You',
    playlist: 'Playlist',
  };
  el.viewTitle.textContent = playlistId
    ? playlists.find((p) => p.id === playlistId)?.name || 'Playlist'
    : titles[view] || view;
  renderView();
}

function getActiveSongs(): Song[] {
  switch (currentView) {
    case 'library':
      return SONGS;
    case 'favorites':
      return SONGS.filter((s) => favorites.includes(s.id));
    case 'history': {
      const seen = new Set<string>();
      const ordered: Song[] = [];
      for (const h of [...history].reverse()) {
        if (seen.has(h.songId)) continue;
        const s = byId(h.songId);
        if (s) { ordered.push(s); seen.add(h.songId); }
      }
      return ordered;
    }
    case 'playlist':
      return (playlists.find((p) => p.id === currentPlaylistId)?.songIds || [])
        .map((id) => byId(id))
        .filter((s): s is Song => !!s);
    case 'stats':
      return [];
    case 'recommend':
      return getRecommendations();
    default:
      return SONGS;
  }
}

function renderView(): void {
  const body = el.viewBody;
  body.innerHTML = '';
  const query = el.search.value.trim().toLowerCase();

  if (currentView === 'stats') { renderStats(); return; }

  let songs = getActiveSongs();
  if (query) {
    songs = songs.filter(
      (s) =>
        s.title.toLowerCase().includes(query) ||
        s.artist.toLowerCase().includes(query) ||
        s.album.toLowerCase().includes(query),
    );
  }

  if (songs.length === 0) {
    body.innerHTML = `<div class="empty-state"><h3>Nothing here yet</h3><p>${
      query ? 'No matches for your search.' : 'Play songs to fill this view.'
    }</p></div>`;
    return;
  }

  const frag = document.createDocumentFragment();
  songs.forEach((song, i) => {
    const row = document.createElement('div');
    row.className = 'song-row';
    row.dataset.id = song.id;
    if (engine.currentSong?.id === song.id) row.classList.add('playing');
    row.draggable = currentView === 'playlist';
    row.innerHTML = `
      <span class="row-index">${i + 1}</span>
      <img class="row-art" loading="lazy" alt="" src="${song.art}" />
      <div>
        <div class="row-title">${escapeHtml(song.title)}</div>
        <div class="row-artist">${escapeHtml(song.artist)}</div>
      </div>
      <div class="row-album">${escapeHtml(song.album)}</div>
      <div class="row-dur">${song.duration ? fmtTime(song.duration) : '—'}</div>
      <div class="row-actions">
        <button class="icon-btn sm row-fav ${favorites.includes(song.id) ? 'liked' : ''}" title="Favorite" aria-label="Toggle favorite">${favorites.includes(song.id) ? '❤️' : '🤍'}</button>
      </div>
      <button class="icon-btn sm row-add" title="Add to queue" aria-label="Add to queue">＋</button>
    `;
    row.title = `${song.title} — ${song.artist} · Source: ${song.source} (${song.license})`;
    frag.appendChild(row);
  });
  body.appendChild(frag);

  // bind row clicks
  body.querySelectorAll<HTMLElement>('.song-row').forEach((row) => {
    const id = row.dataset.id!;
    row.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.row-fav')) { toggleFavorite(id); e.stopPropagation(); return; }
      if (t.closest('.row-add')) { addToQueue(id); e.stopPropagation(); return; }
      playSong(id, store.getPosition(id));
    });
    if (currentView === 'playlist') {
      row.addEventListener('dragstart', onDragStart);
      row.addEventListener('dragover', onDragOver);
      row.addEventListener('drop', onDrop);
      row.addEventListener('dragend', onDragEnd);
    }
  });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

/* ---------- Drag & drop reordering ---------- */
let dragFromId: string | null = null;
function onDragStart(e: DragEvent): void {
  const row = (e.currentTarget as HTMLElement);
  dragFromId = row.dataset.id!;
  row.classList.add('dragging');
  e.dataTransfer?.setData('text/plain', dragFromId);
}
function onDragOver(e: DragEvent): void {
  e.preventDefault();
  (e.currentTarget as HTMLElement).classList.add('drag-over');
}
function onDrop(e: DragEvent): void {
  e.preventDefault();
  const row = e.currentTarget as HTMLElement;
  row.classList.remove('drag-over');
  const toId = row.dataset.id!;
  if (!dragFromId || dragFromId === toId) return;
  const pl = playlists.find((p) => p.id === currentPlaylistId);
  if (!pl) return;
  const from = pl.songIds.indexOf(dragFromId);
  const to = pl.songIds.indexOf(toId);
  if (from < 0 || to < 0) return;
  const [item] = pl.songIds.splice(from, 1);
  pl.songIds.splice(to, 0, item);
  persistPlaylists();
  renderView();
}
function onDragEnd(e: DragEvent): void {
  (e.currentTarget as HTMLElement).classList.remove('dragging');
  $$('.song-row').forEach((r) => r.classList.remove('drag-over'));
  dragFromId = null;
}

/* ====================================================================
   PLAYLISTS (sidebar)
   ==================================================================== */
function renderPlaylists(): void {
  el.playlistList.innerHTML = '';
  const frag = document.createDocumentFragment();
  playlists.forEach((pl) => {
    const li = document.createElement('li');
    li.className = 'playlist-item' + (currentPlaylistId === pl.id ? ' active' : '');
    li.dataset.id = pl.id;
    li.innerHTML = `<span>🎵 ${escapeHtml(pl.name)}</span><button class="pl-del icon-btn sm" aria-label="Delete playlist">🗑</button>`;
    li.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.pl-del')) { deletePlaylist(pl.id); e.stopPropagation(); return; }
      switchView('playlist', pl.id);
    });
    frag.appendChild(li);
  });
  el.playlistList.appendChild(frag);
}

function createPlaylist(): void {
  const name = prompt('Playlist name:', `My Playlist ${playlists.length + 1}`);
  if (!name) return;
  const pl = { id: 'pl' + Date.now(), name, songIds: [] as string[], createdAt: Date.now() };
  playlists.push(pl);
  persistPlaylists();
  renderPlaylists();
  switchView('playlist', pl.id);
}

function deletePlaylist(id: string): void {
  if (!confirm('Delete this playlist?')) return;
  playlists = playlists.filter((p) => p.id !== id);
  persistPlaylists();
  if (currentPlaylistId === id) switchView('library');
  renderPlaylists();
}

/* ====================================================================
   QUEUE DRAWER
   ==================================================================== */
function renderQueue(): void {
  el.queueList.innerHTML = '';
  const frag = document.createDocumentFragment();
  queue.list.forEach((id, i) => {
    const song = byId(id);
    if (!song) return;
    const li = document.createElement('li');
    li.className = 'queue-item' + (i === queue.currentIndex ? ' current' : '');
    li.innerHTML = `
      <img src="${song.art}" alt="" />
      <div><div class="qi-title">${escapeHtml(song.title)}</div><div class="qi-artist">${escapeHtml(song.artist)}</div></div>
      <button class="qi-rm icon-btn sm" aria-label="Remove from queue">✕</button>
    `;
    li.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.qi-rm')) { queue.removeAt(i); renderQueue(); e.stopPropagation(); return; }
      playSong(id);
    });
    frag.appendChild(li);
  });
  el.queueList.appendChild(frag);
}

function addToQueue(id: string): void {
  queue.enqueue(id);
  renderQueue();
  toast('Added to queue');
}

/* ====================================================================
   FAVORITES
   ==================================================================== */
function toggleFavorite(id: string): void {
  const idx = favorites.indexOf(id);
  if (idx >= 0) { favorites.splice(idx, 1); toast('Removed from Favorites'); }
  else { favorites.push(id); toast('Added to Favorites'); }
  persistFavorites();
  updateFavIcon();
  renderView();
  if (currentView === 'favorites') renderView();
}
function updateFavIcon(): void {
  const cur = engine.currentSong;
  const liked = cur ? favorites.includes(cur.id) : false;
  el.btnFav.textContent = liked ? '❤️' : '🤍';
  el.btnFav.classList.toggle('active', liked);
}

/* ====================================================================
   STATISTICS
   ==================================================================== */
function renderStats(): void {
  const body = el.viewBody;
  body.innerHTML = '';
  const top = Object.entries(stats.playCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const topArtists = Object.entries(stats.artistCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxPlay = top[0]?.[1] || 1;
  const maxArtist = topArtists[0]?.[1] || 1;

  const cards = document.createElement('div');
  cards.className = 'stat-grid';
  cards.innerHTML = `
    <div class="stat-card"><div class="stat-val">${fmtDuration(stats.totalSeconds)}</div><div class="stat-label">Total Listening</div></div>
    <div class="stat-card"><div class="stat-val">${Object.keys(stats.playCounts).length}</div><div class="stat-label">Unique Songs</div></div>
    <div class="stat-card"><div class="stat-val">${Object.keys(stats.artistCounts).length}</div><div class="stat-label">Artists</div></div>
    <div class="stat-card"><div class="stat-val">${favorites.length}</div><div class="stat-label">Favorites</div></div>
  `;
  body.appendChild(cards);

  const songsHead = document.createElement('div');
  songsHead.className = 'group-head';
  songsHead.textContent = 'Most Played Songs';
  body.appendChild(songsHead);
  top.forEach(([id, count]) => {
    const s = byId(id);
    if (!s) return;
    const row = document.createElement('div');
    row.className = 'bar-row';
    row.innerHTML = `<div class="bar-name">${escapeHtml(s.title)}</div><div class="bar-track"><div class="bar-fill" style="width:${(count / maxPlay) * 100}%"></div></div><div class="bar-count">${count}</div>`;
    body.appendChild(row);
  });

  const artHead = document.createElement('div');
  artHead.className = 'group-head';
  artHead.textContent = 'Top Artists';
  body.appendChild(artHead);
  topArtists.forEach(([name, count]) => {
    const row = document.createElement('div');
    row.className = 'bar-row';
    row.innerHTML = `<div class="bar-name">${escapeHtml(name)}</div><div class="bar-track"><div class="bar-fill" style="width:${(count / maxArtist) * 100}%"></div></div><div class="bar-count">${count}</div>`;
    body.appendChild(row);
  });
}

/* ====================================================================
   RECOMMENDATIONS (local, based on listening history)
   ==================================================================== */
function getRecommendations(): Song[] {
  // Score songs by similarity to favorite artists / most-played artists.
  const artistScore: Record<string, number> = {};
  for (const [artist, count] of Object.entries(stats.artistCounts)) {
    artistScore[artist] = (artistScore[artist] || 0) + count;
  }
  favorites.forEach((id) => {
    const s = byId(id);
    if (s) artistScore[s.artist] = (artistScore[s.artist] || 0) + 2;
  });
  const played = new Set(Object.keys(stats.playCounts));
  const scored = SONGS.map((s) => {
    const base = artistScore[s.artist] || 0;
    const novelty = played.has(s.id) ? 0 : 1.5; // prefer unheard
    return { s, score: base * novelty + novelty };
  }).sort((a, b) => b.score - a.score);
  return scored.slice(0, 8).map((x) => x.s);
}

/* ====================================================================
   EQUALIZER
   ==================================================================== */
function buildEqBands(): void {
  el.eqBands.innerHTML = '';
  ['bass', 'mid', 'treble'].forEach((key) => {
    const wrap = document.createElement('div');
    wrap.className = 'eq-band';
    wrap.innerHTML = `<input type="range" min="-12" max="12" step="1" value="${settings.eq[key] ?? 0}" data-band="${key}" aria-label="${key} gain"/><label>${key}</label>`;
    el.eqBands.appendChild(wrap);
    const input = wrap.querySelector<HTMLInputElement>('input')!;
    input.addEventListener('input', () => {
      const db = Number(input.value);
      settings.eq[key] = db;
      engine.setBand(key, db);
      persistSettings();
    });
  });
}
function applyEqPreset(name: string): void {
  const p = EQ_PRESETS[name] || EQ_PRESETS.flat;
  settings.eq = { ...p };
  el.eqBands.querySelectorAll<HTMLInputElement>('input[data-band]').forEach((input) => {
    input.value = String(p[input.dataset.band!] ?? 0);
  });
  engine.applyPreset(name);
  persistSettings();
}

/* ====================================================================
   PROGRESS BAR (seek)
   ==================================================================== */
function bindProgressBar(): void {
  let seeking = false;
  const seekTo = (clientX: number) => {
    const rect = el.progressBar.getBoundingClientRect();
    const pct = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const dur = engine.duration || 0;
    engine.seek(pct * dur);
    el.progressFill.style.width = `${pct * 100}%`;
    el.progressHandle.style.left = `${pct * 100}%`;
  };
  el.progressBar.addEventListener('pointerdown', (e) => {
    seeking = true;
    el.progressBar.setPointerCapture(e.pointerId);
    seekTo(e.clientX);
  });
  el.progressBar.addEventListener('pointermove', (e) => {
    if (seeking) seekTo(e.clientX);
  });
  el.progressBar.addEventListener('pointerup', () => (seeking = false));
  el.progressBar.addEventListener('keydown', (e) => {
    const dur = engine.duration || 0;
    if (e.key === 'ArrowLeft') { engine.seek(Math.max(0, engine.currentTime - 5)); e.preventDefault(); }
    if (e.key === 'ArrowRight') { engine.seek(Math.min(dur, engine.currentTime + 5)); e.preventDefault(); }
  });
}

/* ====================================================================
   VOLUME
   ==================================================================== */
function bindVolume(): void {
  el.volume.addEventListener('input', () => {
    const v = Number(el.volume.value) / 100;
    engine.setVolume(v);
    el.btnMute.dataset.muted = '0';
    el.btnMute.textContent = v === 0 ? '🔇' : '🔊';
    settings.muted = false;
    persistSettings();
  });
  el.btnMute.addEventListener('click', () => {
    const muted = el.btnMute.dataset.muted === '1';
    el.btnMute.dataset.muted = muted ? '0' : '1';
    el.btnMute.textContent = muted ? '🔊' : '🔇';
    engine.setMuted(!muted);
    settings.muted = !muted;
    persistSettings();
  });
}

/* ====================================================================
   THEME
   ==================================================================== */
function toggleTheme(): void {
  const cur = document.documentElement.dataset.theme;
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  updateThemeIcon();
  persistSettings();
}
function updateThemeIcon(): void {
  el.btnTheme.textContent = document.documentElement.dataset.theme === 'dark' ? '🌙' : '☀️';
}

/* ====================================================================
   FULLSCREEN
   ==================================================================== */
function toggleFullscreen(): void {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.();
}

/* ====================================================================
   MINI PLAYER
   ==================================================================== */
function toggleMini(): void {
  const hidden = !el.miniPlayer.hidden;
  el.miniPlayer.hidden = hidden;
  el.app.style.opacity = hidden ? '1' : '0.4';
  el.app.style.pointerEvents = hidden ? 'auto' : 'none';
}

/* ====================================================================
   SLEEP TIMER
   ==================================================================== */
function setSleepTimer(minutes: number): void {
  if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = null; }
  if (minutes <= 0) { el.sleepRemaining.hidden = true; return; }
  sleepEndsAt = Date.now() + minutes * 60000;
  el.sleepRemaining.hidden = false;
  sleepTimer = window.setInterval(() => {
    const remaining = Math.max(0, sleepEndsAt - Date.now());
    if (remaining <= 0) {
      engine.pause();
      const t = sleepTimer;
      if (t) clearInterval(t);
      sleepTimer = null;
      el.sleepRemaining.hidden = true;
      el.sleepSelect.value = '0';
      toast('Sleep timer: paused playback');
      return;
    }
    const m = Math.floor(remaining / 60000);
    const s = Math.floor((remaining % 60000) / 1000);
    el.sleepRemaining.textContent = `⏳ ${m}:${s.toString().padStart(2, '0')}`;
  }, 1000);
}

/* ====================================================================
   MEDIA SESSION
   ==================================================================== */
function updateMediaSession(song: Song): void {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: song.title,
    artist: song.artist,
    album: song.album,
    artwork: [{ src: song.art, sizes: '400x400', type: 'image/jpeg' }],
  });
  navigator.mediaSession.setActionHandler('play', () => togglePlay());
  navigator.mediaSession.setActionHandler('pause', () => togglePlay());
  navigator.mediaSession.setActionHandler('previoustrack', () => prev());
  navigator.mediaSession.setActionHandler('nexttrack', () => next());
}
function updatePositionState(): void {
  if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
    try {
      navigator.mediaSession.setPositionState({
        duration: engine.duration || 0,
        position: engine.currentTime || 0,
        playbackRate: 1,
      });
    } catch { /* ignore */ }
  }
}

/* ====================================================================
   KEYBOARD SHORTCUTS
   ==================================================================== */
function bindKeyboard(): void {
  document.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
    switch (e.key) {
      case ' ': e.preventDefault(); togglePlay(); break;
      case 'ArrowRight': next(); break;
      case 'ArrowLeft': prev(); break;
      case 'ArrowUp': el.volume.value = String(Math.min(100, Number(el.volume.value) + 5)); el.volume.dispatchEvent(new Event('input')); break;
      case 'ArrowDown': el.volume.value = String(Math.max(0, Number(el.volume.value) - 5)); el.volume.dispatchEvent(new Event('input')); break;
      case 's': case 'S': toggleShuffle(); break;
      case 'r': case 'R': cycleRepeat(); break;
      case 'l': case 'L': if (engine.currentSong) toggleFavorite(engine.currentSong.id); break;
      case 'm': case 'M': toggleMini(); break;
      case 'f': case 'F': toggleFullscreen(); break;
      case 't': case 'T': toggleTheme(); break;
      case 'e': case 'E': toggleEq(); break;
      case 'q': case 'Q': toggleQueue(); break;
      case '/': el.search.focus(); e.preventDefault(); break;
    }
  });
}

/* ====================================================================
   SHUFFLE / REPEAT
   ==================================================================== */
function toggleShuffle(): void {
  queue.setShuffle(!queue.isShuffle);
  el.btnShuffle.classList.toggle('active', queue.isShuffle);
  persistSettings();
  toast(queue.isShuffle ? 'Shuffle on' : 'Shuffle off');
}
function cycleRepeat(): void {
  const order: store.RepeatMode[] = ['off', 'all', 'one'];
  const next = order[(order.indexOf(queue.repeatMode) + 1) % 3];
  queue.setRepeat(next);
  el.btnRepeat.classList.toggle('active', next !== 'off');
  el.btnRepeat.textContent = next === 'one' ? '🔂' : '🔁';
  updateRepeatTitle();
  persistSettings();
  toast(`Repeat: ${next}`);
}
function updateRepeatTitle(): void {
  el.btnRepeat.title = `Repeat: ${queue.repeatMode} (R)`;
}

/* ====================================================================
   PANEL TOGGLES
   ==================================================================== */
function toggleQueue(): void {
  const open = el.queueDrawer.hidden;
  el.queueDrawer.hidden = !open;
  if (open) renderQueue();
}
function toggleEq(): void {
  el.eqPanel.hidden = !el.eqPanel.hidden;
}

/* ====================================================================
   EVENT BINDING
   ==================================================================== */
function bindEvents(): void {
  // Top bar
  el.search.addEventListener('input', () => renderView());
  el.btnTheme.addEventListener('click', toggleTheme);
  el.btnFullscreen.addEventListener('click', toggleFullscreen);
  el.btnMini.addEventListener('click', toggleMini);

  // Nav
  $$('.nav-item').forEach((n) => n.addEventListener('click', () => switchView(n.dataset.view!)));

  // Content actions
  el.btnPlayAll.addEventListener('click', () => {
    const songs = getActiveSongs();
    if (!songs.length) return;
    queue.clear();
    queue.setLibrary(songs.map((s) => s.id));
    playSong(songs[0].id);
  });
  el.btnShuffleAll.addEventListener('click', () => {
    const songs = getActiveSongs();
    if (!songs.length) return;
    queue.clear();
    queue.setLibrary(songs.map((s) => s.id));
    queue.setShuffle(true);
    el.btnShuffle.classList.add('active');
    const firstId = queue.currentId;
    if (firstId) playSong(firstId);
  });

  // Playlists
  el.btnNewPlaylist.addEventListener('click', createPlaylist);

  // Playback controls
  el.btnPlay.addEventListener('click', togglePlay);
  el.btnNext.addEventListener('click', next);
  el.btnPrev.addEventListener('click', prev);
  el.btnShuffle.addEventListener('click', toggleShuffle);
  el.btnRepeat.addEventListener('click', cycleRepeat);
  el.btnFav.addEventListener('click', () => engine.currentSong && toggleFavorite(engine.currentSong.id));
  el.btnQueue.addEventListener('click', toggleQueue);
  el.btnClearQueue.addEventListener('click', () => { queue.clear(); renderQueue(); toast('Queue cleared'); });
  el.btnCloseQueue.addEventListener('click', () => (el.queueDrawer.hidden = true));

  // Mini player
  el.miniPlay.addEventListener('click', togglePlay);
  el.miniNext.addEventListener('click', next);
  el.miniPrev.addEventListener('click', prev);
  el.miniExpand.addEventListener('click', toggleMini);

  // EQ
  el.btnEq.addEventListener('click', toggleEq);
  el.btnCloseEq.addEventListener('click', () => (el.eqPanel.hidden = true));
  el.eqPreset.addEventListener('change', () => applyEqPreset(el.eqPreset.value));
  el.eqNormalize.addEventListener('change', () => {
    engine.setNormalize(el.eqNormalize.checked);
    persistSettings();
  });

  // Volume + progress
  bindVolume();
  bindProgressBar();

  // Sleep timer
  el.sleepSelect.addEventListener('change', () => setSleepTimer(Number(el.sleepSelect.value)));

  // Keyboard
  bindKeyboard();

  // Save position on unload
  window.addEventListener('beforeunload', () => {
    const song = engine.currentSong;
    if (song) {
      store.savePosition(song.id, engine.currentTime);
      const secs = engine.consumeListenedSeconds();
      if (secs > 0) store.recordPlay(song, secs);
    }
  });
}

/* ---------- Boot ---------- */
init();
