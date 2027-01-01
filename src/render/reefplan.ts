import { fbm, noise2, Rng } from '../core/rng';
import { clamp, hyp, lerp, smooth, TAU } from '../core/math';
import { ground, islands } from '../world/world';
import { DIVES } from '../world/layout';
import { deepGap } from '../world/deep';
import { DEEP_ROW } from './reefmat';
import type { RockKind, RockModel, Species, Spot } from './coral';

/**
 * Where everything on the sea floor is. Worked out from world coordinates and fixed seeds alone, so every player sees the
 * same reef, and any patch can be built at any time without knowing its neighbours.
 */
export const TILE = 24;
export interface Plant { k: Species; x: number; y: number; z: number; /** direction it grows in */ nx: number; ny: number; nz: number; yaw: number; s: number; /** palette row, slot shift, and a random number 0..1 */ row: number; shift: number; rnd: number; }
export interface Rock { k: RockKind; x: number; y: number; z: number; yaw: number; s: number; rnd: number; }
export interface Weed { x: number; y: number; z: number; yaw: number; s: number; rnd: number; /** height (kelp) */ h: number; }
export interface Plan { plants: Plant[]; rocks: Rock[]; grass: Weed[]; kelp: Weed[]; /** places that breathe out bubbles */ vents: { x: number; y: number; z: number }[]; }

const DOCKS = () => islands.filter((i) => i.type === 'haven').map((i) => i.dock);
let docks: ReturnType<typeof DOCKS> | null = null;
/** 0 in harbours, where keels pass and nothing tall may grow. */
function open(x: number, z: number) { docks ??= DOCKS(); let k = 1; for (const d of docks) k = Math.min(k, smooth(26, 44, hyp(x - d.x - d.dx * 24, z - d.z - d.dz * 24))); return k; }
/** Distance to the closest dive site, for clearings. */
function site(x: number, z: number) { let d = 1e9; for (const q of DIVES) d = Math.min(d, hyp(x - q.x, z - q.z)); return d; }

/** 0..1: how much living reef there is. Gardens with sand channels between them, denser on the slopes, rare in the open deep. */
export function garden(x: number, z: number, y: number) {
  if (y > -1.3) return 0; const deep = smooth(-17, -22, y), n = fbm(x * 0.046 + 3, z * 0.046 - 7, 3, 701);
  // channels run like cracks through the gardens
  const c = Math.abs(noise2(x * 0.062 + 40, z * 0.062, 733) - 0.5) * 2, cut = smooth(0.03, 0.15, c);
  return smooth(lerp(0.44, 0.555, deep), lerp(0.545, 0.64, deep), n) * smooth(-1.4, -2.9, y) * lerp(0.25, 1, cut) * open(x, z) * smooth(12, 17, site(x, z)) * smooth(0.5, 1.9, deepGap(x, z));
}
/** 0..1: seagrass, on shallow sand away from the coral. */
export function meadow(x: number, z: number, y: number) { if (y > -1.1 || y < -12) return 0; return smooth(0.5, 0.6, fbm(x * 0.031 + 9, z * 0.031 + 2, 2, 811) + 0.05 * (noise2(x * 0.3, z * 0.3, 812) - 0.5)) * smooth(-1.2, -2.2, y) * smooth(-11.5, -8, y); }
/** 0..1: kelp forest, in some bays. */
export function forest(x: number, z: number, y: number) { if (y > -4.5 || y < -19) return 0; return smooth(0.56, 0.62, fbm(x * 0.0105 + 1, z * 0.0105 + 5, 2, 907)) * smooth(-4.6, -6.5, y) * smooth(-19, -16, y) * open(x, z) * smooth(20, 30, site(x, z)) * smooth(1, 4, deepGap(x, z)); }

/** Height of the detailed sea floor above the plain ground: low drifts of sand, and the platform the reef has built. Always a little above it, except at the shore, where it slips underneath. */
export function rise(x: number, z: number, y: number, g: number) {
  const drift = 0.07 + 0.16 * noise2(x * 0.11, z * 0.11, 41) + 0.05 * noise2(x * 0.4, z * 0.4, 43), reef = g > 0.01 ? smooth(0.05, 0.75, g) * (0.2 + 0.28 * noise2(x * 0.33, z * 0.33, 47)) : 0;
  return lerp(-0.3, (drift + reef) * smooth(13, 20, site(x, z)) + 0.05, smooth(-0.7, -1.6, y));
}
/** What the diver sees as the sea floor. */
export const floorY = (x: number, z: number) => { const y = ground(x, z); return y + rise(x, z, y, garden(x, z, y)); };
const slopeAt = (x: number, z: number): [number, number, number] => { const e = 0.9, a = ground(x - e, z) - ground(x + e, z), b = ground(x, z - e) - ground(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, (2 * e) / l, b / l]; };

const seedOf = (a: number, b: number, s: number) => Math.imul(a + 7919, 374761393) ^ Math.imul(b + 104729, 668265263) ^ Math.imul(s, 1274126177);
/** Colour story of a neighbourhood. */
const rowAt = (x: number, z: number, y: number, r: Rng) => { if (y < -17 && r.chance(0.6)) return DEEP_ROW; const n = noise2(x * 0.034, z * 0.034, 611) * 0.7 + noise2(x * 0.09, z * 0.09, 612) * 0.3; return clamp(Math.floor((n - 0.18) * 7.8 + (r.next() - 0.5) * 0.7), 0, 4); };
/** What grows together. Each patch of reef has a leading species and its company. */
const GROUPS: Species[][] = [
  ['stag', 'stag', 'stag', 'table', 'lettuce', 'anemone'], ['table', 'table', 'stag', 'brain', 'soft', 'lettuce'], ['brain', 'brain', 'lettuce', 'tube', 'plume', 'leather'],
  ['soft', 'soft', 'fan', 'tube', 'whip', 'plume'], ['leather', 'leather', 'anemone', 'brain', 'soft', 'stag'], ['tube', 'tube', 'fan', 'whip', 'lettuce', 'soft'], ['lettuce', 'lettuce', 'stag', 'table', 'plume', 'anemone'],
];
/** Patches are the cells of a jittered grid, so that their borders are crooked. */
function patch(x: number, z: number) { const C = 5.2, a = Math.floor(x / C), b = Math.floor(z / C); let d = 1e9, id = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = a + i, v = b + j, h = seedOf(u, v, 5) >>> 0, px = (u + 0.15 + 0.7 * ((h & 1023) / 1023)) * C, pz = (v + 0.15 + 0.7 * (((h >>> 10) & 1023) / 1023)) * C, q = (px - x) ** 2 + (pz - z) ** 2; if (q < d) { d = q; id = h >>> 20; } } return id; }
const SIZE: Record<Species, [number, number]> = { stag: [0.7, 1.5], table: [0.55, 1.3], brain: [0.45, 1.5], fan: [0.7, 1.35], tube: [0.6, 1.3], soft: [0.6, 1.3], anemone: [0.7, 1.35], leather: [0.55, 1.15], lettuce: [0.6, 1.5], clam: [0.6, 1.4], whip: [0.7, 1.2], plume: [0.6, 1.1], button: [0.7, 1.5], weed: [0.5, 1.1], starry: [0.8, 1.2], shelly: [0.8, 1.2] };
const size = (k: Species, r: Rng) => { const [a, b] = SIZE[k], t = r.next(); return a + (b - a) * t * t; };
/** Tops of rocks carry tables and thickets, walls carry fans and sponges, hollows soft corals. */
const TOPS: Species[] = ['table', 'stag', 'brain', 'lettuce', 'leather', 'anemone', 'weed', 'table'], WALLS: Species[] = ['fan', 'lettuce', 'tube', 'soft', 'fan', 'plume', 'whip', 'table'], HOLLOW: Species[] = ['soft', 'tube', 'plume', 'fan'];

/** Cover a rock with life. */
export function dress(out: Plan, rock: Rock, m: RockModel, r: Rng, dens = 1) {
  const c = Math.cos(rock.yaw), s = Math.sin(rock.yaw), row = rowAt(rock.x, rock.z, rock.y, r), row2 = r.chance(0.7) ? row : Math.min(4, Math.floor(r.next() * 5)), lead = r.int(0, 7), wall = r.int(0, 7);
  for (const q of m.spots) { if (r.next() > 0.86 * dens) continue; grow(out, q, rock, c, s, r, r.chance(0.72) ? row : row2, q.n[1] > 0.45 ? (r.chance(0.45) ? TOPS[lead] : r.pick(TOPS)) : q.n[1] > -0.1 ? (r.chance(0.4) ? WALLS[wall] : r.pick(WALLS)) : r.pick(HOLLOW)); }
}
function grow(out: Plan, q: Spot, k: Rock, c: number, s: number, r: Rng, row: number, sp: Species) {
  const [px, py, pz] = q.p, [nx, ny, nz] = q.n, up = sp === 'fan' ? 0.35 : sp === 'table' ? 1.6 : 0.5; let a = nx * c + nz * s, b = ny + up, d = -nx * s + nz * c; const l = Math.hypot(a, b, d) || 1; a /= l; b /= l; d /= l; if (b < 0.15 && sp !== 'soft') { b = 0.15; }
  out.plants.push({ k: sp, x: k.x + (px * c + pz * s) * k.s, y: k.y + py * k.s - 0.03, z: k.z + (-px * s + pz * c) * k.s, nx: a, ny: b, nz: d, yaw: r.range(0, TAU), s: size(sp, r) * 0.82 * (0.68 + 0.32 * k.s), row, shift: r.chance(0.75) ? 0 : r.int(1, 4), rnd: r.next() * 0.98 });
}

/** Height for a rock on a slope: its foot reaches about 0.9 m below its origin, and must touch the ground on the low side too. */
function bed(x: number, z: number, y: number, r: number, s: number) { let low = y; for (let i = 0; i < 6; i++) low = Math.min(low, ground(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r)); return Math.min(y - 0.1, low + 0.55 * s); }

/** Everything in one 24 m square. Written as a generator: it pauses often, so that the work can be spread over many frames. */
export function* plan(tx: number, tz: number, models: (k: RockKind) => RockModel, density: number): Generator<void, Plan> {
  const X = tx * TILE, Z = tz * TILE, out: Plan = { plants: [], rocks: [], grass: [], kelp: [], vents: [] };
  // rocks first: one try per 8 m square
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const r = new Rng(seedOf(tx * 3 + i, tz * 3 + j, 1)), x = X + (i + r.range(0.1, 0.9)) * 8, z = Z + (j + r.range(0.1, 0.9)) * 8, y = ground(x, z), g = garden(x, z, y); if (g < 0.35 || !r.chance(0.5 + 0.35 * g)) continue;
    const room = -y - 1.5, pick = r.next(), k: RockKind = room < 2.1 ? (pick < 0.5 ? 'boulders' : 'mound') : pick < 0.2 ? 'arch' : pick < 0.47 ? 'head' : pick < 0.66 ? 'mound' : pick < 0.84 ? 'spire' : 'boulders', m = models(k), /* the deeper, the greater: lonely towers in the blue */ s = Math.min(r.range(0.72, 1.18) * lerp(1, 1.9, smooth(-10, -20, y)), (room + 0.2) / m.h); if (s < 0.45) continue;
    const rock: Rock = { k, x, y: bed(x, z, y, m.r * s * 0.8, s), z, yaw: r.range(0, TAU), s, rnd: r.next() }; out.rocks.push(rock); dress(out, rock, m, r, density < 0.6 ? 0.7 : 1); if (r.chance(0.35)) out.vents.push({ x: x + Math.cos(rock.yaw) * m.r * s, y: y + 0.3, z: z + Math.sin(rock.yaw) * m.r * s }); yield;
  }
  const clear = (x: number, z: number) => { for (const q of out.rocks) { const d = hyp(q.x - x, q.z - z); if (d < models(q.k).r * q.s * (q.k === 'arch' ? 0.35 : 0.62)) return false; } return true; };
  // the garden itself
  { const N = 21, c = TILE / N, r = new Rng(seedOf(tx, tz, 2)); for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) {
    const x = X + (i + r.range(0.05, 0.95)) * c, z = Z + (j + r.range(0.05, 0.95)) * c, a = r.next(), b = r.next(), y0 = ground(x, z); if (y0 > -1.5) continue; const g = garden(x, z, y0); if (g < 0.3) { if (g > 0.02 && a < 0.1 && y0 < -2) { const k: Species = b < 0.4 ? 'clam' : b < 0.7 ? 'brain' : 'whip'; out.plants.push(one(k, x, y0 + rise(x, z, y0, g), z, r, y0)); } continue; }
    if (a > 0.42 + 0.5 * g || !clear(x, z)) continue; const id = patch(x, z); if (b > 0.74) { out.plants.push(one('button', x, y0 + rise(x, z, y0, g), z, r, y0)); continue; } const G = GROUPS[id % GROUPS.length]; let k = G[Math.floor((b / 0.74) ** 1.7 * G.length * 0.999)]; if (y0 > -2.4 && (k === 'fan' || k === 'whip')) k = 'lettuce'; const p = one(k, x, y0 + rise(x, z, y0, g), z, r, y0); p.s = Math.min(p.s, (-y0 - 0.9) / 1.2); if (k === 'stag' || k === 'lettuce') p.shift = id % 5 === 0 ? 3 : p.shift; out.plants.push(p); } yield; } }
  // shells, stars and stones on the open sand
  { const r = new Rng(seedOf(tx, tz, 3)); for (let i = 0; i < 30; i++) { const x = X + r.next() * TILE, z = Z + r.next() * TILE, y = ground(x, z), k: Species = r.chance(0.5) ? 'starry' : 'shelly', p = one(k, x, 0, z, r, y); if (y > -1.2 || (y < -14 && i % 2)) continue; p.y = y + rise(x, z, y, garden(x, z, y)) - 0.01; out.plants.push(p); } yield; }
  // small oases on the open floor: a stone or two with company
  { const r = new Rng(seedOf(tx, tz, 8)); for (let i = 0; i < 3; i++) { const x = X + r.range(0.1, 0.9) * TILE, z = Z + r.range(0.1, 0.9) * TILE, y = ground(x, z), g = garden(x, z, y), q = r.next(), yaw = r.range(0, TAU), rnd = r.next(); if (g > 0.05 || y > -3 || q > (y < -12 ? 0.62 : 0.34) || site(x, z) < 17 || open(x, z) < 1) continue;
      // in the deep some of them are towers and gates, landmarks in the blue
      const tower = y < -13 && q < 0.15, k: RockKind = tower ? (q < 0.06 ? 'arch' : q < 0.11 ? 'spire' : 'head') : q < 0.22 ? 'mound' : q < 0.3 ? 'head' : 'boulders', m = models(k), rock: Rock = { k, x, y: y - 0.25, z, yaw, s: tower ? Math.min(r.range(1.7, 2.7), (-y - 4) / m.h) : k === 'head' ? r.range(0.5, 0.8) : r.range(0.55, 1.1), rnd }; rock.y = bed(x, z, y - 0.15, m.r * rock.s * 0.8, rock.s); out.rocks.push(rock); dress(out, rock, m, r, 0.9); const lead = r.pick<Species>(['whip', 'tube', 'fan', 'stag', 'soft', 'plume']); for (let j = 0; j < 9; j++) { const a = j * 2.4 + yaw, d = m.r * rock.s * (0.8 + 0.16 * j), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = ground(px, pz); out.plants.push(one(j < 5 ? lead : r.pick<Species>(['brain', 'button', 'anemone', 'lettuce', 'weed', 'whip']), px, py + rise(px, pz, py, 0), pz, r, py)); } yield; } }
  // seagrass
  { const N = 24, c = TILE / N, r = new Rng(seedOf(tx, tz, 4)); for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const x = X + (i + r.next()) * c, z = Z + (j + r.next()) * c, a = r.next(), b = r.next(), yaw = r.range(0, TAU), y = ground(x, z), m = meadow(x, z, y); if (m < 0.05) { if (b < 0.985 || y > -2 || y < -15) continue; } const g = garden(x, z, y); if (g > 0.3 || (m >= 0.05 && a > m * 1.05) || b > density * 1.25) continue; out.grass.push({ x, y: y + rise(x, z, y, g) - 0.02, z, yaw, s: (0.7 + 0.75 * m) * (0.8 + 0.4 * b), rnd: a, h: 0 }); } if (j % 4 === 3) yield; } }
  // kelp
  { const N = 11, c = TILE / N, r = new Rng(seedOf(tx, tz, 6)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X + (i + r.next()) * c, z = Z + (j + r.next()) * c, a = r.next(), b = r.next(), yaw = r.range(0, TAU), y = ground(x, z), f = forest(x, z, y); if (a > f * 0.8 || !clear(x, z)) continue; out.kelp.push({ x, y: y - 0.05, z, yaw, s: 0.9 + 0.4 * b, rnd: a / Math.max(f, 0.01) * 0.98, h: Math.min(15, (-y - 0.35) * (0.72 + 0.3 * b)) }); } yield; }
  return out;
}
function one(k: Species, x: number, y: number, z: number, r: Rng, depth: number): Plant { const [a, b, c] = slopeAt(x, z), up = k === 'table' ? 2 : 0.8, l = Math.hypot(a, b + up, c); return { k, x, y: y - 0.02, z, nx: a / l, ny: (b + up) / l, nz: c / l, yaw: r.range(0, TAU), s: size(k, r), row: rowAt(x, z, depth, r), shift: r.chance(0.8) ? 0 : r.int(1, 4), rnd: r.next() * 0.98 }; }
