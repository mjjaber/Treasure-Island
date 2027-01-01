/**
 * The rules of fishing: what bites where and when, what it weighs, what it is worth, where the fish gather today
 * and what the cooks want. Pure functions, shared by the player's own screen and by the host that checks every catch.
 */
import { Rng } from '../core/rng';
import { clamp, hyp, lerp, smooth, TAU } from '../core/math';
import { Habitat, SPECIES, Species } from './fish';
import { DIVES, INKWELL, MAWS, WORLD_R } from './layout';
import { ground, Island, islandAt, islands, solidsNear } from './world';

/** The bits of the world that fishing cares about. `almanac` is a number picked by the host, the same for the whole crew. */
export interface Waters { t: number; day: number; storm: number; sx: number; sz: number; almanac?: number; }
/** One fish in a creel: which kind, and how many grams. */
export interface Catch { s: number; g: number; }

export const CREEL = 12;
export const RODS = [
  { item: 'rod', name: 'Bamboo rod', cost: 0, reach: 14, calm: 1, note: 'Honest bamboo and a cork grip. Yours already.' },
  { item: 'rod2', name: 'Tidewater rod', cost: 450, reach: 19, calm: 0.8, note: 'Casts a third further, and forgives a heavy thumb.' },
  { item: 'rod3', name: "Lamplighter's rod", cost: 1600, reach: 25, calm: 0.62, note: 'Twice the cast, a calm line, and a lamp at the tip for the night shift.' },
];

// ───────────── where and when ─────────────
/** Seconds in one day of the game, and the time of day a voyage starts at (see Sim.step). */
const DAY_S = 960, DAY_0 = 0.36;
export const dayNumber = (t: number) => Math.floor(t / DAY_S + DAY_0);
/** Is this fish awake? Dusk counts twice: morning and evening. `slack` widens the window a little. */
export function awake(when: Species['when'], day: number, slack = 0) {
  const d = ((day % 1) + 1) % 1, in_ = (a: number, b: number) => d >= a - slack && d <= b + slack;
  if (when === 'any') return true;
  if (when === 'day') return in_(0.27, 0.72);
  if (when === 'dusk') return in_(0.2, 0.33) || in_(0.65, 0.81);
  return d >= 0.75 - slack || d <= 0.26 + slack;
}
export const WHEN_NAME: Record<Species['when'], string> = { any: 'any hour', day: 'by day', night: 'at night', dusk: 'at dawn and dusk' };
/** How strong the storm is at a point, 0..1. */
export const stormAt = (w: Waters, x: number, z: number) => w.storm * (1 - smooth(120, 240, hyp(x - w.sx, z - w.sz)));

const near = (x: number, z: number, p: { x: number; z: number }, r: number, fade: number) => 1 - smooth(r, r + fade, hyp(x - p.x, z - p.z));
/** Distance from a point to the planks of a haven's pier. */
function pierDist(i: Island, x: number, z: number) { const d = i.dock, a = clamp((x - d.x) * d.dx + (z - d.z) * d.dz, 0, d.len); return hyp(x - d.x - d.dx * a, z - d.z - d.dz * a); }

/** How much each kind of water there is at a point, 0..1 each. */
export function habitats(x: number, z: number, w: Waters): Record<Habitat, number> {
  const depth = -ground(x, z), i = islandAt(x, z, 60), H: Record<Habitat, number> = { shore: 0, reef: 0, open: 0, deep: 0, storm: 0, bloom: 0, ember: 0 };
  const off = i ? hyp(x - i.x, z - i.z) - i.r : 999;
  H.shore = smooth(7.5, 3, depth); if (i?.type === 'haven') H.shore = Math.max(H.shore, smooth(26, 14, pierDist(i, x, z)));
  H.reef = smooth(2, 4.5, depth) * smooth(19, 13, depth) * smooth(75, 45, off) * (i?.type === 'haven' ? 0.45 : 1);
  H.open = smooth(10, 18, depth); H.deep = smooth(22, 29, depth) * 0.85;
  for (const d of DIVES) H.deep = Math.max(H.deep, near(x, z, d, 30, 30) * 0.8);
  for (const d of [INKWELL, MAWS]) H.deep = Math.max(H.deep, near(x, z, d, d.r, 40));
  H.storm = smooth(0.25, 0.7, stormAt(w, x, z));
  for (const q of islands) { if (q.type === 'bloom') H.bloom = Math.max(H.bloom, near(x, z, q, q.r + 30, 40)); if (q.type === 'volcano') H.ember = Math.max(H.ember, near(x, z, q, q.r + 30, 40)); }
  return H;
}
/** Chance weights by rarity, common first. */
const ODDS = [100, 46, 16, 5, 1];
/** Can this fish be caught at this point? `slack` is for the host, whose clock and storm may be a moment ahead. */
export function possible(s: Species, H: Record<Habitat, number>, day: number, slack = 0) { return H[s.habitat] > 0.02 && awake(s.when, day, slack); }
export function odds(H: Record<Habitat, number>, day: number, luck = 0) {
  return SPECIES.map((s) => (possible(s, H, day) ? H[s.habitat] * ODDS[s.rarity] * (1 + luck * s.rarity * 0.22) : 0));
}
/** Pick what takes the bait. `rnd` gives numbers in 0..1. */
export function rollFish(rnd: () => number, x: number, z: number, w: Waters, luck = 0): Catch | null {
  const H = habitats(x, z, w), W = odds(H, w.day, luck), sum = W.reduce((a, b) => a + b, 0); if (sum <= 0) return null;
  let q = rnd() * sum, k = W.findIndex((v) => (q -= v) < 0); if (k < 0) k = W.findIndex((v) => v > 0);
  // two dice, leaning small: a big one should feel like a big one
  const u = Math.pow((rnd() + rnd()) / 2, 1.3 - Math.min(0.35, luck * 0.05)), [a, b] = SPECIES[k].kg; return { s: k, g: Math.round(lerp(a, b, u) * 1000) };
}

// ───────────── the fish itself ─────────────
/** 0 for the smallest of its kind, 1 for the largest. */
export const heft = (c: Catch) => { const [a, b] = SPECIES[c.s].kg; return clamp((c.g / 1000 - a) / (b - a), 0, 1); };
export const worth = (c: Catch) => { const t = heft(c); return Math.max(1, Math.round(SPECIES[c.s].gold * (0.55 + 1.1 * t + 0.5 * t * t))); };
/** Length follows weight, as it does. */
export const cmOf = (c: Catch) => { const s = SPECIES[c.s], mid = s.kg[0] * 0.58 + s.kg[1] * 0.42; return Math.max(5, Math.round(s.len * 100 * Math.cbrt(c.g / 1000 / mid))); };
export const kgText = (g: number) => (g < 1000 ? `${Math.round(g / 10) * 10} g` : g < 10000 ? `${(g / 1000).toFixed(1)} kg` : `${Math.round(g / 1000)} kg`);
export const cmText = (cm: number) => (cm < 100 ? `${cm} cm` : `${(cm / 100).toFixed(2)} m`);
/** How hard it pulls, 0..1: mostly its nature, partly its size. */
export const pull = (c: Catch) => clamp(SPECIES[c.s].fight * (0.84 + 0.28 * heft(c)), 0.05, 1);
/** Cooks pay best for honest supper fish, tidekeepers for curiosities. */
export const priceAt = (c: Catch, who: 'keeper' | 'tidekeeper') => Math.round(worth(c) * ((SPECIES[c.s].rarity <= 1) === (who === 'keeper') ? 1.15 : 1));
/** Is this a fish that could exist? The host asks before it believes anyone. */
export const real = (c: Catch) => { const s = SPECIES[c.s]; return !!s && Number.isInteger(c.s) && Number.isFinite(c.g) && c.g >= s.kg[0] * 990 && c.g <= s.kg[1] * 1010; };
export const packCreel = (L: Catch[]) => L.flatMap((c) => [c.s, c.g]);
export const unpackCreel = (a: readonly unknown[]): Catch[] => { const L: Catch[] = []; for (let i = 0; i + 1 < a.length && L.length < CREEL; i += 2) { const c = { s: Number(a[i]), g: Math.round(Number(a[i + 1])) }; if (real(c)) L.push(c); } return L; };

// ───────────── water you can cast into ─────────────
/** Deep enough to float in, and not under a pier or on a rock. `room` is how far it stays away from those. */
export function castable(x: number, z: number, min = 0.85, room = 0.4) {
  if (ground(x, z) > -min) return false;
  for (const o of solidsNear(x, z)) { if (o.y1 < -0.5 || o.y0 > 3) continue; const dx = x - o.x, dz = z - o.z; if (o.hw === 0 ? hyp(dx, dz) < o.hd + room : Math.abs(dx * o.c - dz * o.s) < o.hw + room && Math.abs(dx * o.s + dz * o.c) < o.hd + room) return false; }
  return true;
}

/** Can you see the float from here? False if a pier or a rock is in the way, which is also where a fish would get stuck on its way in. */
export function clearWay(x0: number, y0: number, z0: number, x: number, z: number) {
  for (let k = 0.3; k < 0.97; k += 0.07) {
    const px = x0 + (x - x0) * k, pz = z0 + (z - z0) * k, y = y0 * (1 - k); if (ground(px, pz) > y - 0.1) return false;
    for (const o of solidsNear(px, pz)) { if (o.y1 < y - 0.05 || o.y0 > y + 1) continue; const dx = px - o.x, dz = pz - o.z; if (o.hw === 0 ? hyp(dx, dz) < o.hd : Math.abs(dx * o.c - dz * o.s) < o.hw && Math.abs(dx * o.s + dz * o.c) < o.hd) return false; }
  }
  return true;
}

// ───────────── places where they gather ─────────────
export interface Spot { id: string; x: number; z: number; r: number; /** species that jumps here */ fish: number; isl: number; }
let spotKey = '', spotList: Spot[] = [];
/** Every place where fish gather today. They move at midnight. Same answer for everyone in the crew. */
export function spots(w: Waters): Spot[] {
  const day = dayNumber(w.t), key = `${w.almanac ?? 0}.${day}`; if (key === spotKey) return spotList; spotKey = key; spotList = [];
  const r = new Rng(((w.almanac ?? 0) * 7919 + day * 104729 + 17) | 0); let n = 0;
  const jumper = (x: number, z: number) => { const H = habitats(x, z, { ...w, storm: 0 }), c = SPECIES.filter((s) => s.rarity < 3 && s.body !== 'squid' && s.body !== 'puff' && H[s.habitat] > 0.3); return c.length ? r.pick(c).id : 10; };
  const add = (x: number, z: number, rad: number, isl: number) => spotList.push({ id: `${key}.${n++}`, x, z, r: rad, fish: jumper(x, z), isl });
  for (const i of islands) {
    if (i.type === 'haven') { // one that reaches the end of the pier, on the side where the ship is not
      const d = i.dock, a = d.len + r.range(6, 9), b = -r.range(-3, 7), x = d.x + d.dx * a - d.dz * b, z = d.z + d.dz * a + d.dx * b; if (castable(x, z, 2)) add(x, z, 5, i.id);
    }
    for (let k = 0, want = i.type === 'bar' ? 1 : 2; k < want; k++) for (let t = 0; t < 30; t++) {
      const a = r.range(0, TAU), c = Math.cos(a), s = Math.sin(a); let q = i.r * 0.4; while (q < i.r * 1.8 && i.height(i.x + c * q, i.z + s * q) > -0.9) q += 1.5;
      // the first can be reached from the beach, the second wants a boat
      q += k ? r.range(22, 48) : r.range(5, 8); const x = i.x + c * q, z = i.z + s * q, dep = -ground(x, z);
      if (k ? dep < 6 || dep > 24 : dep < 1.4 || dep > 9) continue; if (!castable(x, z, 1.2) || (i.type === 'haven' && pierDist(i, x, z) < 30)) continue; add(x, z, k ? 8 : 5, i.id); break;
    }
  }
  for (let k = 0, t = 0; k < 16 && t < 400; t++) { const a = r.range(0, TAU), q = Math.sqrt(r.range(0.01, 0.9)) * (WORLD_R - 60), x = Math.cos(a) * q, z = Math.sin(a) * q; if (ground(x, z) > -17 || spotList.some((p) => hyp(p.x - x, p.z - z) < 150)) continue; add(x, z, 11, -1); k++; }
  return spotList;
}
export function spotAt(w: Waters, x: number, z: number): Spot | null { let b: Spot | null = null, bd = 1e9; for (const s of spots(w)) { const d = hyp(s.x - x, s.z - z); if (d < s.r + 1 && d < bd) { b = s; bd = d; } } return b; }

// ───────────── the cook's board ─────────────
export interface Order { key: string; s: number; n: number; pay: number; text: string; }
const NUM = ['', 'One', 'Two', 'Three', 'Four'];
const WHY = ['for the stew', 'for the pie', 'for a wedding, both sides of which are hungry', 'for the window, as a warning', 'for the chowder, and no questions', 'for breakfast', 'for the harbourmaster, who will not pay', 'for the cat, who pays in mice'];
/** Most fish are their own plural. These are not. */
const many = (s: Species, n: number) => (n > 1 && /(Gudgeon|Lantern|Angel|Tang|Snapper|Runner)$/.test(s.name) ? `${s.name}s` : s.name);
/** What each tavern wants today. */
export function orders(haven: number, w: Waters): Order[] {
  const day = dayNumber(w.t), r = new Rng(((w.almanac ?? 0) * 433 + day * 7127 + haven * 991 + 5) | 0), out: Order[] = [], why = [...WHY];
  const local = (f: (s: Species) => boolean) => r.pick(SPECIES.filter((s) => f(s) && !out.some((o) => o.s === s.id)));
  const put = (s: Species, n: number, k: number) => out.push({ key: `${w.almanac ?? 0}.${day}.${haven}.${out.length}`, s: s.id, n, pay: Math.round((s.gold * n * k + 20) / 5) * 5, text: `${NUM[n]} ${many(s, n)} ${why.splice(Math.floor(r.next() * why.length), 1)[0]}.` });
  put(local((s) => s.habitat === 'shore' && s.rarity === 0), r.int(2, 3), 2.3);
  put(local((s) => (s.habitat === 'reef' || s.habitat === 'open') && s.rarity <= 1), r.int(2, 3), 2);
  put(local((s) => s.rarity >= 1 && s.rarity <= 2 && s.habitat !== 'storm'), 1, 2.2); return out;
}

// ───────────── the logbook ─────────────
/** Gold for filling a page of the logbook. */
export const PAGE_GOLD: Record<Habitat, number> = { shore: 200, reef: 450, open: 700, deep: 800, storm: 500, bloom: 400, ember: 450 };
