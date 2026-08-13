# Resonance — Advanced Music Player

A feature-rich, browser-based music player built with **TypeScript + Vite**, using the **Web Audio API** for real-time equalization, crossfading, and audio visualization — no backend, no build-your-own-server, everything runs client-side.

## ✨ Features

**Playback**
- Custom dual-deck audio engine (`AudioEngine`) with crossfade between tracks
- Real-time 3-band equalizer (bass / mid / treble) with 7 presets — Flat, Bass Boost, Vocal, Electronic, Rock, Classical, Night Mode
- Audio normalization toggle
- Play / pause, next / previous, seek, volume, mute
- Shuffle with **intelligent recency avoidance** (won't replay recently-heard tracks) and 3 repeat modes (off / all / one)

**Visualizer**
- Real-time frequency spectrum + waveform rendered on `<canvas>` via an `AnalyserNode`
- Graceful **synthetic fallback animation** when a track's audio source doesn't support CORS (so the UI always feels alive)
- Dynamic dominant-color extraction from album art, used to theme the now-playing glow

**Library & Organization**
- Views: Library, Favorites, Recently Played, Statistics, and a "For You" recommendation view
- Create and manage custom playlists
- Search across songs, artists, and albums
- Persistent play queue with a slide-out drawer

**Personalization & Persistence**
- All settings, playlists, favorites, history, and listening stats saved to `localStorage` (namespaced under `resonance:`)
- Resumes playback position per song
- Listening statistics: total time listened, per-song play counts, per-artist time/counts

**Extras**
- Sleep timer (5 / 15 / 30 / 60 min) that auto-pauses playback
- Mini player mode
- Fullscreen mode
- Light/dark theme toggle
- Browser Media Session integration (lock-screen / hardware media key controls)
- Full keyboard shortcut set (see below)
- Responsive layout, accessible controls (ARIA labels/roles throughout)

## ⌨️ Keyboard Shortcuts

| Key | Action |
|---|---|
| `Space` | Play / Pause |
| `←` / `→` | Previous / Next track |
| `↑` / `↓` | Volume up / down |
| `S` | Toggle shuffle |
| `R` | Cycle repeat mode |
| `L` | Toggle favorite (like) |
| `M` | Toggle mini player |
| `F` | Toggle fullscreen |
| `T` | Toggle theme |
| `E` | Toggle equalizer panel |
| `Q` | Toggle queue drawer |
| `/` | Focus search |

## 🎵 Music Library

The demo library streams from sources that are legally embeddable in a browser — no local audio files are bundled:
- **SoundHelix** — algorithmically generated demo tracks (soundhelix.com)
- **Wikimedia Commons** — Kevin MacLeod (incompetech.com) tracks, CC BY 4.0
- **MDN** — sample audio files from the `webaudio-examples` repo

Album artwork comes from **Pexels** (license-free stock photography). Each track shows its source and license directly in the UI.

## 🛠️ Built With

- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/) — dev server & build tooling
- Web Audio API (`AudioContext`, `AnalyserNode`, `BiquadFilterNode`, `GainNode`)
- Canvas API (visualizer + waveform rendering)
- Media Session API
- `localStorage` for persistence

No UI frameworks, no external state libraries — vanilla TypeScript with direct DOM manipulation.

## 📁 Project Structure

```
project/
├── src/
│   ├── main.ts        # App controller — wires everything together, view rendering, event binding
│   ├── audio.ts        # AudioEngine: dual-deck playback, EQ, crossfade, normalization
│   ├── queue.ts         # Queue + intelligent shuffle + repeat modes
│   ├── visualizer.ts     # Canvas frequency/waveform renderer with synthetic fallback
│   ├── store.ts           # localStorage persistence (settings, playlists, favorites, stats)
│   ├── songs.ts             # Demo song library + metadata
│   ├── color.ts               # Dominant color extraction from album art
│   └── style.css                # All app styling
├── index.html
├── package.json
└── tsconfig.json
```

## 🚀 Getting Started

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev

# Type-check and build for production
npm run build

# Preview the production build
npm run preview
```

Requires [Node.js](https://nodejs.org/) and npm.

## 🌐 Deployment

The production build (`npm run build`) outputs static files to `dist/`, so it can be deployed to any static host:

- **Netlify** — drag and drop the `dist/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop), or connect the repo with build command `npm run build` and publish directory `dist`
- **Vercel** — import the repo; framework preset "Vite" is auto-detected
- **GitHub Pages** — build locally, then push the contents of `dist/` to a `gh-pages` branch (or use a GitHub Action)

## 📄 License

Built for learning/portfolio purposes. Audio and image assets remain the property of their original sources (see [Music Library](#-music-library) above for attribution).
