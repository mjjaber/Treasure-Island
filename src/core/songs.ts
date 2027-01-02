/** Recorded music by other people, all under licences that allow it here (public/music/CREDITS.txt). The files are streamed when they are wanted and are not stored for playing offline: then the game plays its own score. */
import type { Mood } from './music';
export interface Song { name: string; by: string; file: string; moods: Mood[]; lic: 'CC0' | 'CC BY 3.0' | 'CC BY 4.0'; /** where it comes from */ url: string; /** times to play a short one */ times?: number; }
const OGA = 'https://opengameart.org/content/', KM = { by: 'Kevin MacLeod (incompetech.com)', lic: 'CC BY 4.0', url: 'https://incompetech.com' } as const;
export const SONGS: Song[] = [
  { name: "Pirate's Orchestra", by: 'Dizzy Crow', file: 'pirates-orchestra', moods: ['title', 'sail'], lic: 'CC0', url: OGA + 'pirates-orchestra-208' },
  { name: 'Fiddles McGinty', file: 'fiddles-mcginty', moods: ['sail', 'tavern'], ...KM },
  { name: 'Pirates!', by: 'Eric Matyas (soundimage.org)', file: 'pirates', moods: ['sail', 'day'], lic: 'CC BY 4.0', url: OGA + 'pirates-looping' },
  { name: 'Trials of the Sea', by: 'Crocdent', file: 'trials-of-the-sea', moods: ['sail', 'dusk'], lic: 'CC0', url: OGA + 'trials-of-the-sea' },
  { name: 'Blackmoor Tides', by: 'Matthew Pablo (matthewpablo.com)', file: 'blackmoor-tides', moods: ['fight', 'boss'], lic: 'CC BY 3.0', url: OGA + 'blackmoor-tides-epic-pirate-battle-theme' },
  { name: 'Mutiny', by: 'migfus20', file: 'mutiny', moods: ['fight'], lic: 'CC BY 4.0', url: OGA + 'pirate-music' },
  { name: 'Five Armies', file: 'five-armies', moods: ['boss'], ...KM },
  { name: 'Achaidh Cheide', file: 'achaidh-cheide', moods: ['storm'], ...KM },
  { name: 'Chest of Adventure', by: 'Eldritch Grim', file: 'chest-of-adventure', moods: ['whale'], lic: 'CC0', url: OGA + 'chest-of-adventure' },
  { name: 'The Rowdy Tavern', by: 'Snabisch', file: 'rowdy-tavern', moods: ['tavern'], lic: 'CC BY 3.0', url: OGA + 'the-rowdy-tavern', times: 2 },
  { name: 'The Old Tower Inn', by: 'RandomMind', file: 'old-tower-inn', moods: ['tavern', 'haven'], lic: 'CC0', url: OGA + 'medieval-the-old-tower-inn' },
  { name: 'Pirate tavern loop', by: 'Emma Andersson (Emma_MA)', file: 'pirate-tavern', moods: ['tavern'], lic: 'CC BY 4.0', url: OGA + 'pirate-tavern-loop', times: 4 },
  { name: 'Merchants and Sea Salt', by: 'NBJDLukasAbsolute', file: 'merchants-and-sea-salt', moods: ['haven'], lic: 'CC0', url: OGA + 'merchants-and-sea-salt' },
  { name: 'Seaside Village', by: 'KarateStudios', file: 'seaside-village', moods: ['haven', 'day'], lic: 'CC0', url: OGA + 'seaside-village' },
  { name: 'Island Cove', by: 'Bobjt', file: 'island-cove', moods: ['isle'], lic: 'CC BY 3.0', url: OGA + 'island-cove', times: 2 },
  { name: 'Exploration', by: 'RandomMind', file: 'exploration', moods: ['isle', 'dawn'], lic: 'CC0', url: OGA + 'medieval-exploration' },
  { name: 'Skye Cuillin', file: 'skye-cuillin', moods: ['dawn', 'dusk', 'north'], ...KM },
  { name: 'Midnight Tale', file: 'midnight-tale', moods: ['night'], ...KM },
  { name: 'Underwater World', by: 'Indieteur', file: 'underwater-world', moods: ['below'], lic: 'CC0', url: OGA + 'underwater-world' },
];
/** A second of nothing. Phones let a player start by itself only after a tap has started it once. */
const hush = () => { const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (at: number, s: string) => [...s].forEach((c, i) => (b[at + i] = c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); };
interface Deck { el: HTMLAudioElement; g: GainNode; song: Song | null; left: number; off: number; }
/** Two decks, so that one song can fade while the next begins. */
export class Jukebox {
  private decks: Deck[] = []; private on: Deck | null = null; private asleep = false; private since = 0; /** songs that would not load, and when to try again */ private bad = new Map<string, number>();
  constructor(private c: AudioContext, out: AudioNode) { const src = hush(); for (let i = 0; i < 2; i++) { const el = new Audio(src), g = c.createGain(), d: Deck = { el, g, song: null, left: 0, off: 0 }; el.preload = 'auto'; g.gain.value = 0; c.createMediaElementSource(el).connect(g).connect(out); el.addEventListener('ended', () => { if (!d.song) return; if (--d.left > 0) { el.currentTime = 0; void el.play().catch(() => this.fail(d)); } else { d.song = null; if (this.on === d) this.on = null; } }); el.addEventListener('error', () => this.fail(d)); void el.play().catch(() => {}); this.decks.push(d); } }
  private fail(d: Deck) { if (!d.song) return; this.bad.set(d.song.file, performance.now() + 60000); d.song = null; if (this.on === d) this.on = null; }
  get playing() { return this.on?.song?.name ?? ''; }
  /** Songs for a moment that can be had right now. */
  list(mood: Mood) { const now = performance.now(); return navigator.onLine === false ? [] : SONGS.filter((s) => s.moods.includes(mood) && !((this.bad.get(s.file) ?? 0) > now)); }
  play(s: Song, fade = 0.4) {
    const d = this.decks.find((q) => q !== this.on && q.el.paused) ?? this.decks.find((q) => q !== this.on)!, t = this.c.currentTime; if (this.on) this.stop(0.5); clearTimeout(d.off); d.song = s; d.left = s.times ?? 1; this.on = d; this.since = performance.now(); d.el.src = `./music/${s.file}.mp3`;
    d.g.gain.cancelScheduledValues(t); d.g.gain.setValueAtTime(0, t); d.g.gain.linearRampToValueAtTime(1, t + fade); if (!this.asleep) void d.el.play().catch((e) => { if ((e as Error).name !== 'AbortError' && d.song === s && !this.asleep) this.fail(d); });
  }
  stop(fade: number) { const d = this.on; if (!d) return; this.on = null; const t = this.c.currentTime; d.g.gain.cancelScheduledValues(t); d.g.gain.setTargetAtTime(0, t, fade / 3); d.song = null; d.off = window.setTimeout(() => d.el.pause(), fade * 1000 + 300); }
  /** A song that has not made a sound after a few seconds is not coming: the line is too slow for it. */
  watch() { const d = this.on; if (d && !this.asleep && d.el.currentTime === 0 && d.el.readyState < 3 && d.left === (d.song?.times ?? 1) && performance.now() - this.since > 6000) { d.el.pause(); this.fail(d); } }
  sleep(on: boolean) { this.asleep = on; if (on) { for (const d of this.decks) d.el.pause(); } else { this.since = performance.now(); const d = this.on; if (d) void d.el.play().catch(() => this.fail(d)); } }
}
