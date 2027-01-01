import { Rng } from '../core/rng';
import { hyp, TAU } from '../core/math';
import { DIVES, INKWELL, MAWS } from './layout';
import { cyl, ground, islands, Solid, solidsNear } from './world';

/**
 * Treasure on the sea floor: giant clams that hold a pearl and close now and then, chests half buried in the sand, and
 * three great hoards out in the deep. The places are the same for everyone; the host remembers which are empty.
 */
export interface Deep { id: number; k: 'clam' | 'chest' | 'hoard'; x: number; y: number; z: number; yaw: number; s: number; /** what you get */ loot: string; /** the hoard it belongs to, or -1 */ of: number; /** 0..1, for variety and timing */ r: number; }
export const HOARDS = [
  { name: "The Ferryman's Savings", x: INKWELL.x - 60, z: INKWELL.z - 150 }, { name: 'The Long Table', x: MAWS.x + 170, z: MAWS.z + 90 }, { name: 'The Drowned Dowry', x: -640, z: -330 },
];
let all: Deep[] | null = null; const cells = new Map<number, Deep[]>(), C = 64, key = (a: number, b: number) => (a + 512) * 4096 + b + 512;
const flat = (x: number, z: number) => hyp(ground(x + 1.2, z) - ground(x - 1.2, z), ground(x, z + 1.2) - ground(x, z - 1.2)) / 2.4;
/** Needs the finished world. */
export function deeps(): Deep[] {
  if (all) return all; const L: Deep[] = (all = []), r = new Rng(90210), put = (k: Deep['k'], x: number, z: number, loot: string, of = -1) => { L.push({ id: L.length, k, x, y: ground(x, z), z, yaw: r.range(0, TAU), s: k === 'clam' ? r.range(0.85, 1.25) : 1, loot, of, r: r.next() }); return L.length - 1; };
  const find = (cx: number, cz: number, r0: number, r1: number, lo: number, hi: number, room = 9) => { for (let t = 0; t < 90; t++) { const a = r.range(0, TAU), d = r.range(r0, r1), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = ground(x, z); if (y < lo || y > hi || flat(x, z) > 0.45 || L.some((q) => hyp(q.x - x, q.z - z) < room) || DIVES.some((q) => hyp(q.x - x, q.z - z) < 13.5) || solidsNear(x, z).some((s) => hyp(s.x - x, s.z - z) < s.r + 2)) continue; if (islands.some((i) => i.type === 'haven' && hyp(x - i.dock.x - i.dock.dx * 24, z - i.dock.z - i.dock.dz * 24) < 30)) continue; return [x, z] as const; } return null; };
  const chest = () => r.pick(['chest0', 'chest0', 'chest1', 'chest1', 'chest2', 'crate', 'relic']);
  for (const i of islands) { const bar = i.type === 'bar'; for (let n = 0; n < (bar ? 1 : 2); n++) { const p = find(i.x, i.z, i.r * 0.7, i.r + 75, -9.5, -3.6); if (p) put('clam', p[0], p[1], r.chance(0.16) ? 'nightpearl' : 'moonpearl'); } for (let n = 0; n < (bar ? 1 : 2); n++) { const p = find(i.x, i.z, i.r * 0.8, i.r + 95, -14, -5); if (p) put('chest', p[0], p[1], chest()); } }
  for (const d of DIVES) { for (let n = 0; n < 2; n++) { const p = find(d.x, d.z, 14, 27, d.floor - 4, d.floor + 4); if (p) put('chest', p[0], p[1], n ? 'chest2' : 'chest1'); } const p = find(d.x, d.z, 14, 30, d.floor - 4, d.floor + 5); if (p) put('clam', p[0], p[1], r.chance(0.4) ? 'nightpearl' : 'moonpearl'); }
  for (const h of HOARDS) { const p = find(h.x, h.z, 0, 70, -19, -9, 14) ?? find(h.x, h.z, 0, 160, -24, -7, 14); if (!p) continue; const o = put('hoard', p[0], p[1], ''), a0 = r.range(0, TAU); for (let n = 0; n < 3; n++) { const a = a0 + n * 2.1, x = p[0] + Math.cos(a) * 3.9, z = p[1] + Math.sin(a) * 3.9; put('chest', x, z, ['chest2', 'chest3', 'idol'][n], o); } }
  for (const q of L) { const k = key(Math.floor(q.x / C), Math.floor(q.z / C)); cells.set(k, [...(cells.get(k) ?? []), q]); } return L;
}
/** Everything within `R` (up to 64 m). */
export function deepsNear(x: number, z: number, R: number): Deep[] { deeps(); const a = Math.floor(x / C), b = Math.floor(z / C), out: Deep[] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of cells.get(key(a + i, b + j)) ?? []) if (hyp(q.x - x, q.z - z) < R) out.push(q); return out; }
const close = new Map<number, Deep[]>(), F = 16;
/** How far the nearest one is, for clearing away plants and rocks. Asked very often, so it looks in one cell only. */
export function deepGap(x: number, z: number) { if (!close.size) for (const q of deeps()) for (let i = Math.floor((q.x - 9) / F); i <= Math.floor((q.x + 9) / F); i++) for (let j = Math.floor((q.z - 9) / F); j <= Math.floor((q.z + 9) / F); j++) { const k = key(i, j), c = close.get(k); c ? c.push(q) : close.set(k, [q]); } const L = close.get(key(Math.floor(x / F), Math.floor(z / F))); let d = 9; if (L) for (const q of L) d = Math.min(d, hyp(q.x - x, q.z - z) - (q.k === 'hoard' ? 5.4 : q.k === 'clam' ? 1.1 * q.s : 0.6)); return d; }
/** What a diver bumps into. */
export function deepSolids(x: number, z: number, out: Solid[]) { for (const q of deepsNear(x, z, 20)) { if (q.k === 'clam') out.push(cyl(q.x, q.z, q.y - 1, q.y + 0.75, 1.05 * q.s)); else if (q.k === 'hoard') out.push(cyl(q.x, q.z, q.y - 1, q.y + 0.75, 1.9), cyl(q.x, q.z, q.y - 1, q.y + 1.2, 1)); } }

const OPEN = 6.5, SHUT = 4, MOVE = 0.45, CYCLE = OPEN + SHUT;
/** How wide a clam gapes at this moment, 0..1. It opens slowly and closes fast, and everyone in the crew sees the same. */
export function gape(q: Deep, t: number) { const a = (((t + q.r * CYCLE) % CYCLE) + CYCLE) % CYCLE; if (a < 1.5) { const k = a / 1.5; return k * k * (3 - 2 * k); } if (a < OPEN) return 1 - 0.06 * Math.sin((a - 1.5) * 1.3) ** 2; const k = (a - OPEN) / MOVE; return k < 1 ? 1 - k * k : 0; }
/** Seconds until it closes, or 0 when it is closed. */
export const closesIn = (q: Deep, t: number) => { const a = (((t + q.r * CYCLE) % CYCLE) + CYCLE) % CYCLE; return a < OPEN ? OPEN - a : 0; };
