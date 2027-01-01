import type { Rng } from '../core/rng';
import type { Island, Palette, PropType, Solid } from './world';
import { BLOSSOM } from './isles/blossom';
import { FIRE } from './isles/fire';
import { GREEN } from './isles/green';
import { NINTH } from './isles/ninth';
import { SHALLOWS } from './isles/shallows';
import { STONE } from './isles/stone';

/**
 * What makes one island different from every other: its own shape, plants, colours, air, sounds, places and secrets.
 * The same code runs for everyone in a crew, so it must be deterministic: use `t.rng`, never Math.random or the clock.
 *   world side    src/world/isles/<group>.ts      this file's types; no graphics
 *   picture       src/render/isles/<group>.ts     how each Site looks, near and far, and what moves
 *   actions       src/player/deeds/<group>.ts     what happens when somebody uses a Spot
 */
export interface Isle {
  /** One line under the name when you arrive. */ line: string;
  /** Change the ground: `x`, `z` are metres from the middle of the island, `h` the height so far; return the new height. Runs for every corner, before anything is placed. */
  shape?(x: number, z: number, h: number, i: Island): number;
  pal?: Partial<Palette>; woods?: Partial<Woods>; mood?: Mood; /** no palms, bushes or shells: only stones (sandbars) */ bare?: boolean; /** grass begins at this height (metres); 99 = bare sand, not one blade */ grassy?: number; /** is there a floor here, so that nothing grows? metres from the middle */ floor?: (x: number, z: number) => boolean; /** colour of its trees and bushes: factors for red, green and blue */ leaf?: [number, number, number];
  /** The smoke of a volcano starts this high (metres); at the ground in its middle if left out. */ plume?: number;
  /** Place sites, sights, spots and secrets, before plants and rocks grow around them. */
  build?(i: Island, t: Tools): void;
}
/** Palms, trees and giant trees per hectare-and-a-bit, which trees, how lush and how tropical; above `high` metres only pines. */
export interface Woods { palms: number; trees: number; giants: number; kinds: [PropType, number][]; lush: number; tropic: number; high: number; }
/** The air of a place. Blends in as you come near. Colours are 0xrrggbb; the strengths go from 0 to 1. */
export interface Mood {
  /** haze, times the usual amount */ haze?: number; /** colour of the haze and how much of it, by day and by night */ fog?: [number, number]; fogNight?: [number, number];
  /** sunlight and light from the sky are multiplied with these */ sun?: number; sky?: number; /** how much the sky overhead and the shallows take the colour of the haze, 0..1 */ pale?: number;
  /** a lagoon without surf: how far it reaches from the middle (metres), and how still it is, 0..1 */ still?: [number, number];
  /** sounds of the place, by name (see core/audio.ts and `voices`) and how many times a minute each, by day and by night; they replace the usual birds */ calls?: [string, number][]; callsNight?: [string, number][];
}
/** A thing that stands on the island. `k` picks the drawing, `s` its size, `n` is a number of its own for variety. */
export interface Site { k: string; x: number; y: number; z: number; yaw: number; s: number; n: number; }
/** A place worth finding: counted in the Atlas, told once, and worth a little gold. `r`: how near you must come. */
export interface Sight { id: string; name: string; text: string; x: number; y: number; z: number; r: number; }
/** Something to use. `deed` names the action in src/player/deeds. */
export interface Spot { x: number; y: number; z: number; r: number; label: string; icon: string; deed: string; /** hold the button this long (seconds) */ hold?: number; /** free number for the action */ n: number; }
/** Air or ground that acts on whoever is in it. bounce: throws you up at `p` m/s. lift: air that carries you up at `p` m/s; below 5 it is a ladder, climbed by walking at it. push: blows along `yaw` at `p` m/s. heal: `p` health per second. heat: lava; costs `p` health and throws you up and out, away from its middle. */
export interface Zone { k: 'bounce' | 'lift' | 'push' | 'heal' | 'heat'; x: number; z: number; r: number; y0: number; y1: number; p: number; yaw?: number; }
/** A sound that never stops: fall = falling water, lava = a deep rumble, wind = a whistle in stone, hiss = steam, hum = a low note, fire = a crackle. Heard within `r` metres; v is how loud (1). */
export interface Noise { /** only after dark */ night?: boolean; k: 'crowd' | 'vent' | 'fall' | 'lava' | 'wind' | 'hiss' | 'hum' | 'fire'; x: number; y: number; z: number; r: number; v: number; }
/** Treasure that a solved riddle brings to light, see `secret` in the deeds. */
export interface Secret { x: number; y: number; z: number; loot: string; }

export interface Tools {
  rng: Rng;
  /** Look for a free place. `y`: between these heights; `slope`: at most; `r`: room it needs; `near`: within R metres of (x, z). */
  find(o: { y?: [number, number]; slope?: number; r?: number; near?: [number, number, number]; tries?: number }): { x: number; y: number; z: number } | null;
  /** Is there room? */ free(x: number, z: number, r: number): boolean;
  /** Nothing else may be put within `r`. */ keep(x: number, z: number, r: number): void;
  /** Add a site. Keeps `room` metres around it clear. y defaults to the ground. */ site(k: string, x: number, z: number, o?: { yaw?: number; s?: number; n?: number; y?: number; room?: number }): Site;
  solid(...s: Solid[]): void;
  /** A worn path through these points, in metres from the middle. */ trail(...p: [number, number][]): void;
  prop(t: PropType, x: number, z: number, s: number): void;
  sight(id: string, name: string, text: string, x: number, z: number, r?: number, y?: number): void;
  spot(s: Omit<Spot, 'y' | 'n'> & { y?: number; n?: number }): void;
  zone(z: Zone): void;
  /** Make a place a landmark that treasure riddles can speak of: "from the stone arch, twelve paces north". Up to four on an island; `label` with its article. Draw it as a site. */ riddle(label: string, x: number, z: number, r?: number): void;
  /** Returns its number, for `secret(g, i, n)`. */ secret(loot: string, x: number, z: number, y?: number): number;
  /** No grass and no flowers within `r`: under a floor, in a cave. `k`: how bare, 0..1 (default 1). */ bald(x: number, z: number, r: number, k?: number): void;
  noise(k: Noise['k'], x: number, y: number, z: number, r: number, v?: number): void;
  /** A lamp that shines at night. */ lamp(x: number, y: number, z: number, o?: { c?: [number, number, number]; r?: number; size?: number; day?: number }): void;
}
export const ISLES: Record<string, Isle> = {};
/** Called once, before the islands are made. */
export function loadIsles() { Object.assign(ISLES, GREEN, BLOSSOM, FIRE, SHALLOWS, STONE, NINTH); }

// ── helpers for `shape` ──
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Level ground at height `y` around (cx, cz): flat within `r`, blending over `w` metres. */
export const level = (x: number, z: number, h: number, cx: number, cz: number, r: number, y: number, w = 8) => { const d = Math.hypot(x - cx, z - cz); return d > r + w ? h : h + (y - h) * (1 - sm(r, r + w, d)); };
/** Cut a gully along a line of points [x, z, height of its floor], `r` wide on each side with walls `w` wide. Only ever lowers the ground. Roof it over with rock and it is a cave. */
export const carve = (x: number, z: number, h: number, line: [number, number, number][], r: number, w = 2.5) => {
  let best = h; for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d > r + w) continue; const f = a[2] + (b[2] - a[2]) * t; if (f < h) best = Math.min(best, f + (h - f) * sm(r, r + w, d)); } return best;
};
/** A rounded hill added on top: `y` metres high, `r` across to its foot. */
export const mound = (x: number, z: number, h: number, cx: number, cz: number, r: number, y: number) => h + y * (1 - sm(0, r, Math.hypot(x - cx, z - cz)));
/** Steps cut into a slope within `r` of a place: flat beds `step` metres apart. */
export const terrace = (x: number, z: number, h: number, cx: number, cz: number, r: number, step: number, k = 0.9) => { const d = Math.hypot(x - cx, z - cz); if (d > r || h < 1) return h; const q = h / step, f = q - Math.floor(q); return h + (sm(0.35, 0.85, f) - f) * step * k * (1 - sm(r * 0.7, r, d)); };
