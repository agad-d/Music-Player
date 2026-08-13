/* ====================================================================
   songs.ts — Library of demo tracks loaded dynamically by the player.
   All audio sources are legal to embed and stream in a browser:

   - SoundHelix: T. Schürger's algorithmically-generated sample tracks,
     publicly provided at soundhelix.com for testing/demo purposes.
   - Wikimedia Commons: Kevin MacLeod (incompetech.com) tracks published
     under Creative Commons CC BY 4.0. Direct upload.wikimedia.org URLs.
   - MDN (Mozilla Developer Network): sample audio files from the
     webaudio-examples GitHub Pages repo, used in MDN documentation.

   Album artwork is from Pexels (license-free stock photography).
   Each track includes a `source` string shown in the UI so users know
   where the audio comes from and under what license.
   ==================================================================== */

export interface Song {
  id: string;
  title: string;
  artist: string;
  album: string;
  /** Legal audio URL playable by an HTML5 <audio> element */
  src: string;
  /** Legal artwork URL */
  art: string;
  /** Human-readable source attribution shown in the UI */
  source: string;
  /** License information */
  license: string;
  /** Dominant color used for dynamic UI theming */
  color: string;
  color2: string;
  duration?: number; // filled in once metadata loads
}

/** Helper to build a Wikimedia Commons direct upload URL. */
const wm = (path: string): string =>
  `https://upload.wikimedia.org/wikipedia/commons/${path}`;

export const SONGS: Song[] = [
  // --- SoundHelix demo tracks (algorithmically generated, free for testing) ---
  {
    id: 's1',
    title: 'Midnight Drive',
    artist: 'Aurora Vance',
    album: 'Neon Horizons',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    art: 'https://images.pexels.com/photos/426976/pexels-photo-426976.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#ff5a5f',
    color2: '#ffb86b',
  },
  {
    id: 's2',
    title: 'Velvet Echoes',
    artist: 'The Paper Cranes',
    album: 'Soft Machines',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    art: 'https://images.pexels.com/photos/2247678/pexels-photo-2247678.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#f97316',
    color2: '#fbbf24',
  },
  {
    id: 's3',
    title: 'Glass Piano',
    artist: 'Hiro Lumen',
    album: 'Quiet Architecture',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    art: 'https://images.pexels.com/photos/2480397/pexels-photo-2480397.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#5fd1ff',
    color2: '#818cf8',
  },
  {
    id: 's4',
    title: 'Acoustic Sunrise',
    artist: 'Marlowe Reed',
    album: 'Golden Hour',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    art: 'https://images.pexels.com/photos/26770053/pexels-photo-26770053.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#fbbf24',
    color2: '#f97316',
  },
  {
    id: 's5',
    title: 'Synthwave Bloom',
    artist: 'Neon Cathedral',
    album: 'Afterglow',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
    art: 'https://images.pexels.com/photos/11300427/pexels-photo-11300427.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#a855f7',
    color2: '#ec4899',
  },
  {
    id: 's6',
    title: 'Blue Saxophone',
    artist: 'Cassia Moon',
    album: 'Late Night Sessions',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
    art: 'https://images.pexels.com/photos/11789976/pexels-photo-11789976.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#3b82f6',
    color2: '#06b6d4',
  },
  {
    id: 's7',
    title: 'Headphone Daydream',
    artist: 'Aurora Vance',
    album: 'Neon Horizons',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
    art: 'https://images.pexels.com/photos/3394650/pexels-photo-3394650.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#64748b',
    color2: '#94a3b8',
  },
  {
    id: 's8',
    title: 'Mountain Dusk',
    artist: 'Hiro Lumen',
    album: 'Quiet Architecture',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
    art: 'https://images.pexels.com/photos/16448010/pexels-photo-16448010.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#fb7185',
    color2: '#fbbf24',
  },
  {
    id: 's9',
    title: 'Vinyl Memories',
    artist: 'The Paper Cranes',
    album: 'Soft Machines',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3',
    art: 'https://images.pexels.com/photos/5764281/pexels-photo-5764281.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#e2e8f0',
    color2: '#94a3b8',
  },
  {
    id: 's10',
    title: 'Studio Pulse',
    artist: 'Neon Cathedral',
    album: 'Afterglow',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3',
    art: 'https://images.pexels.com/photos/18197122/pexels-photo-18197122.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#22d3ee',
    color2: '#3b82f6',
  },
  {
    id: 's11',
    title: 'Live Wire',
    artist: 'Cassia Moon',
    album: 'Late Night Sessions',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-11.mp3',
    art: 'https://images.pexels.com/photos/2247677/pexels-photo-2247677.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#ef4444',
    color2: '#f59e0b',
  },
  {
    id: 's12',
    title: 'Golden Keys',
    artist: 'Marlowe Reed',
    album: 'Golden Hour',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-12.mp3',
    art: 'https://images.pexels.com/photos/32098834/pexels-photo-32098834.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#f59e0b',
    color2: '#fde68a',
  },
  {
    id: 's13',
    title: 'Electric Mirage',
    artist: 'Neon Cathedral',
    album: 'Afterglow',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-13.mp3',
    art: 'https://images.pexels.com/photos/31805824/pexels-photo-31805824.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#8b5cf6',
    color2: '#06b6d4',
  },
  {
    id: 's14',
    title: 'Crimson Tide',
    artist: 'Cassia Moon',
    album: 'Late Night Sessions',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-14.mp3',
    art: 'https://images.pexels.com/photos/9851222/pexels-photo-9851222.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#dc2626',
    color2: '#7c3aed',
  },
  {
    id: 's15',
    title: 'Northern Lights',
    artist: 'Aurora Vance',
    album: 'Neon Horizons',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-15.mp3',
    art: 'https://images.pexels.com/photos/37624749/pexels-photo-37624749.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#10b981',
    color2: '#3b82f6',
  },
  {
    id: 's16',
    title: 'Desert Wind',
    artist: 'Marlowe Reed',
    album: 'Golden Hour',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-16.mp3',
    art: 'https://images.pexels.com/photos/4158641/pexels-photo-4158641.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'SoundHelix.com',
    license: 'Free demo audio',
    color: '#d97706',
    color2: '#fbbf24',
  },

  // --- Wikimedia Commons: Kevin MacLeod tracks, CC BY 4.0 ---
  {
    id: 's17',
    title: 'Thinking Music',
    artist: 'Kevin MacLeod',
    album: 'Wikimedia Commons Collection',
    src: wm('a/a2/Thinking_Music_%28ISRC_USUAN1600060%29.mp3'),
    art: 'https://images.pexels.com/photos/3394653/pexels-photo-3394653.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'Wikimedia Commons',
    license: 'CC BY 4.0',
    color: '#6366f1',
    color2: '#a855f7',
  },
  {
    id: 's18',
    title: 'Garden Music',
    artist: 'Kevin MacLeod',
    album: 'Wikimedia Commons Collection',
    src: wm('9/95/Garden_Music_%28ISRC_USUAN1500081%29.mp3'),
    art: 'https://images.pexels.com/photos/26770053/pexels-photo-26770053.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'Wikimedia Commons',
    license: 'CC BY 4.0',
    color: '#22c55e',
    color2: '#84cc16',
  },
  {
    id: 's19',
    title: 'Music for Manatees',
    artist: 'Kevin MacLeod',
    album: 'Wikimedia Commons Collection',
    src: wm('4/4b/Music_for_Manatees_%28ISRC_USUAN1400009%29.mp3'),
    art: 'https://images.pexels.com/photos/16448010/pexels-photo-16448010.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'Wikimedia Commons',
    license: 'CC BY 4.0',
    color: '#0ea5e9',
    color2: '#6366f1',
  },
  {
    id: 's20',
    title: 'Relaxing Piano',
    artist: 'Kevin MacLeod',
    album: 'Wikimedia Commons Collection',
    src: wm('2/21/Relaxing_Piano_Music_%28ISRC_USUAN1500075%29.mp3'),
    art: 'https://images.pexels.com/photos/2480397/pexels-photo-2480397.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'Wikimedia Commons',
    license: 'CC BY 4.0',
    color: '#94a3b8',
    color2: '#cbd5e1',
  },
  {
    id: 's21',
    title: 'Music to Delight',
    artist: 'Kevin MacLeod',
    album: 'Wikimedia Commons Collection',
    src: wm('0/03/Music_to_Delight_%28ISRC_USUAN1200023%29.mp3'),
    art: 'https://images.pexels.com/photos/32098834/pexels-photo-32098834.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'Wikimedia Commons',
    license: 'CC BY 4.0',
    color: '#f59e0b',
    color2: '#ec4899',
  },

  // --- MDN (Mozilla Developer Network) sample audio ---
  {
    id: 's22',
    title: 'Outfoxing',
    artist: 'MDN Sample',
    album: 'Web Audio Examples',
    src: 'https://mdn.github.io/webaudio-examples/audio-basics/outfoxing.mp3',
    art: 'https://images.pexels.com/photos/5764281/pexels-photo-5764281.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'MDN Web Docs',
    license: 'Mozilla sample audio',
    color: '#e2e8f0',
    color2: '#ff5a5f',
  },
  {
    id: 's23',
    title: 'Concert Crowd',
    artist: 'MDN Sample',
    album: 'Web Audio Examples',
    src: 'https://mdn.github.io/webaudio-examples/voice-change-o-matic/audio/concert-crowd.mp3',
    art: 'https://images.pexels.com/photos/2247677/pexels-photo-2247677.jpeg?auto=compress&cs=tinysrgb&h=400&w=400',
    source: 'MDN Web Docs',
    license: 'Mozilla sample audio',
    color: '#ef4444',
    color2: '#fbbf24',
  },
];

export const byId = (id: string): Song | undefined => SONGS.find((s) => s.id === id);
