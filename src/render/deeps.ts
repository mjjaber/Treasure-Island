import * as THREE from 'three';
import { Rng } from '../core/rng';
import { clamp, lerp, smooth, TAU } from '../core/math';
import { Deep, deepsNear, gape } from '../world/deep';
import { coinsNear } from '../world/coins';
import type { Ctx, Scenery } from './ctx';
import { itemGeo } from './items';
import { M } from './materials';
import { pearl } from './pearls';
import { floorY } from './reefplan';
import { bell, mixHex, Sculpt, tone, V3 } from './sculpt';

const GOLD = 0xe2a83a, R = 1.12, SPAN = 1.32, HINGE = 0.62;
/** Coats of giant clams: shell, lips, spots. */
const COATS = [[0x9c8a7c, 0x2f8fb0, 0x8ff0e0], [0xb09078, 0x7a3f9c, 0xf0b0f0], [0x8a8f86, 0x2c9a62, 0xe8f080], [0xa88478, 0xc0603a, 0xffe08a]];
const made = new Map<string, THREE.BufferGeometry>(); let low = false; const once = (k: string, f: (g: Sculpt) => void) => { k += low ? '-' : ''; let g = made.get(k); if (!g) { const s = new Sculpt(low ? 0.5 : 1); f(s); g = s.build(); g.userData.shared = true; made.set(k, g); } return g; };

/** One half of the shell, hinge at the back (+z), folds running out to a wavy lip. `up` 1 = lid, -1 = bowl. */
function half(g: Sculpt, up: number, coat: number[]) {
  const ribs = 9, at = (u: number, v: number, grow = 1): V3 => { const t = (u - 0.5) * 2, a = t * SPAN, w = Math.cos(t * Math.PI * ribs * 0.5), q = v * (R + 0.1 * w) * (1 - 0.1 * t * t) * grow; const lip = smooth(0.55, 1, v) * 0.13 * w; return [Math.sin(a) * q * 1.18, up * 0.62 * Math.sin(Math.PI * Math.pow(clamp(v, 0, 1), 0.62)) * (1 - 0.35 * t * t) * (1 + 0.16 * w * v) + lip + up * 0.03, HINGE - Math.cos(a) * q * 1.05]; };
  g.mat('coral', 1.2).patch((u, v) => at(u, v), 72, 14, { thick: 0.055, flip: up > 0, back: 0xf4e6e2, along: true, col: (u, v) => { const w = Math.cos((u - 0.5) * Math.PI * ribs), ring = 0.86 + 0.14 * Math.sin(v * 46); return mixHex(tone(coat[0], (0.62 + 0.38 * smooth(-1, 0.6, w)) * ring), v > 0.9 ? 0xe8d4c4 : 0x8a6f8a, v > 0.9 ? smooth(0.9, 1, v) * 0.7 : 0.35 * bell(v - 0.4, 0.2)); } });
  // soft lips that fill the edge
  g.mat('coral', 2.4, 'skin').patch((u, v) => { const p = at(0.03 + u * 0.94, 0.97 - v * 0.34, 0.97), f = Math.sin(u * 62) * 0.035 * (1 - v) + Math.sin(u * 23 + 1) * 0.03 * v; return [p[0], p[1] - up * (0.045 + 0.1 * Math.sin(v * Math.PI)) + f, p[2]]; }, 120, 6, { flip: up < 0, col: (u, v) => { const s = Math.sin(u * 150) * Math.sin(v * 21 + u * 40); return v < 0.14 ? mixHex(coat[1], 0xffffff, 0.35) : s > 0.45 ? coat[2] : tone(coat[1], 1.05 - v * 0.5); } });
}
function bowl(g: Sculpt, coat: number[]) {
  half(g, -1, coat); // what the pearl rests on
  g.mat('coral', 2, 'skin').ball(0, -0.3, -0.08, 0.62, 0.2, 0.44, 22, { paint: (p) => mixHex(coat[1], 0xf6c8c0, 0.45 + 0.35 * Math.sin(p[0] * 14) * Math.cos(p[2] * 12)) }); for (const s of [-1, 1]) g.color(mixHex(coat[1], 0xffe0d0, 0.5)).tube([[s * 0.26, -0.18, 0.1], [s * 0.3, -0.06, 0.06], [s * 0.3, 0, 0]], [0.1, 0.085, 0.05], 10);
  // it has been sitting here for a hundred years
  g.mat('sand', 1).patch((u, v) => { const a = u * TAU, r = 0.75 + v * 1.1, b = 0.06 * Math.sin(a * 3) + 0.04 * Math.sin(a * 7 + 1); return [Math.sin(a) * r * 1.15, -0.16 * (1 - v) - 0.02 + b * (1 - v) - 0.34 * v * v - 0.14, -Math.cos(a) * r + 0.06]; }, 36, 5, { flip: false, col: (_, v) => mixHex(0xe8d8b4, 0xd8c49c, v) });
  const r = new Rng(77); for (let i = 0; i < 9; i++) { const a = r.range(0.3, TAU - 0.3), d = r.range(1.05, 1.4); g.mat('rock', 2).color(tone(0x8d8794, r.range(0.8, 1.2))).ball(Math.sin(a) * d * 1.1, -0.24, Math.cos(a) * d, r.range(0.07, 0.17), r.range(0.05, 0.1), r.range(0.07, 0.17), 8); }
}
/** What is left of the ship that carried it: ribs, keel, a mast with a rag of sail, an anchor and an opened strongbox. */
function hulk(g: Sculpt) {
  const r = new Rng(606), W = 0x4a3a30, rib = (z: number, s: number, h: number, w: number) => { const P: V3[] = [], T: [number, number][] = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * h; P.push([s * (w * Math.sin(Math.min(1, t * 1.05) * 1.62) + 0.05 * Math.sin(t * 9 + z)), -0.25 + 4.3 * t * t * 0.62 + t * 1.6, z + 0.12 * Math.sin(t * 5 + z * 2)]); T.push([0.13 - 0.05 * t, 0.17 - 0.06 * t]); } g.mat('wood', 1.4).tube(P, T, 8, { col: (i) => mixHex(tone(W, r.range(0.7, 1.15)), i % 5 === 1 ? 0x9a4f7a : i % 4 === 2 ? 0x8f9a5a : 0x47624a, i % 3 === 1 ? 0.6 : 0.3) }); const e = P[P.length - 1]; g.color(tone(W, 1.15)).tube([e, [e[0] - s * 0.1, e[1] + 0.25, e[2] + 0.05]], [0.06, 0.01], 5); };
  for (let i = 0; i < 7; i++) { const z = -4.2 + i * 1.4, w = 3.5 * Math.cos((i - 3) * 0.27); rib(z, -1, r.range(0.62, 1), w); if (i !== 2 && i !== 3) rib(z + 0.15, 1, r.range(0.4, 0.95), w); }
  g.mat('wood', 1).color(tone(W, 0.8)).tube([[0.1, -0.28, 5.6], [0, -0.2, 2], [-0.05, -0.2, -3], [0, 0.3, -5.4], [0.05, 1.5, -6.3], [0.1, 2.5, -6.6]], [[0.2, 0.24]], 8); for (let k = 0; k < 5; k++) { const z0 = -4.3 + r.range(0, 1.2), L = r.range(3, 6), t = 0.3 + k * 0.13, y = -0.25 + 4.3 * t * t * 0.62 + t * 1.6, x = -3.5 * Math.sin(Math.min(1, t * 1.05) * 1.62) - 0.14; g.mat('wood', 1).color(mixHex(tone(W, r.range(0.8, 1.2)), 0x5a7a52, r.range(0.1, 0.5))).tube([[x + 0.25, y, z0], [x, y, z0 + L / 2], [x + 0.2, y - 0.05, z0 + L]], [[0.035, 0.15]], 6, { up: [0, 1, 0] }); }
  for (let k = 0; k < 46; k++) { const t = r.range(0.1, 0.95), z = -4.2 + r.int(0, 6) * 1.4, w = 3.5 * Math.cos(((z + 4.2) / 1.4 - 3) * 0.27), q = r.chance(0.6) ? -1 : 1, y = -0.25 + 4.3 * t * t * 0.62 * 0.6 + t, x = q * (w * Math.sin(Math.min(1, t * 0.85) * 1.62)), c = r.pick([0xd8608a, 0xe8a04a, 0x5fc0a8, 0x9a6ac0, 0xe8dcc0]); g.mat('coral', 2).color(tone(c, r.range(0.8, 1.15))).ball(x + r.range(-0.08, 0.08), y, z + r.range(-0.1, 0.12), r.range(0.05, 0.17), r.range(0.04, 0.1), r.range(0.05, 0.17), 7); }
  // the mast leans over it all, still dressed
  g.mat('wood', 1).color(tone(W, 1.1)).tube([[1.9, -0.3, 3.4], [1.2, 2.2, 2.4], [0.2, 5.6, 1]], [0.17, 0.15, 0.1], 10).tube([[-1.7, 4.2, 2.6], [0.55, 4.5, 1.3], [2.6, 4.5, 0.1]], [0.05, 0.08, 0.04], 7); // what is left of the sail: strips of different lengths that hang by a few threads, mouldy, with weed along their edges
  const N = low ? 5 : 9; let at = 0; for (let i = 0; i < N; i++) { const h1 = (i * 0.618 + 0.13) % 1, h2 = (i * 0.755 + 0.4) % 1, w = (0.7 + 0.6 * h1) / N, u0 = at, len = (i % 4 === 2 ? 0.55 : 1.2) + 1.5 * h2; at += w * 1.02; if (u0 > 0.96) break;
    g.mat('cloth', 0.5).patch((u, v) => { const k = u - 0.5, q = u0 + w * (0.5 + k * (1 - 0.55 * v * v - 0.25 * v) + 0.07 * Math.sin(v * 9 + i * 2)), edge = 1 - 0.28 * Math.abs(k) * 2 * h1 - 0.07 * Math.sin(u * 17 + i), y = len * v * edge; return [-1.5 + q * 3.7 + Math.sin(v * 2.4 + i) * 0.13 * v, 4.17 + q * 0.3 - y, 2.5 - q * 2.25 + Math.sin(v * 3.2 + i * 1.7) * 0.24 * v + (i % 2) * 0.03]; }, low ? 2 : 5, low ? 4 : 11, { thick: 0.012, col: (u, v) => { const e = Math.abs(u - 0.5) * 2, m = Math.sin(u * 5 + v * 7 + i * 2.1) * Math.sin(v * 11 - u * 3 + i); return mixHex(mixHex(0xb5ab8c, 0x7d7a5e, smooth(0.1, 0.7, m)), 0x3f6a4c, clamp(0.12 + 0.5 * v * v + 0.3 * smooth(0.6, 1, e), 0, 0.85)); } });
    if (!low && h2 > 0.35) g.mat('leaf', 1).color(tone(0x4f8a4a, 0.8 + 0.4 * h1)).tube([[-1.5 + (u0 + w * 0.5) * 3.7, 4.2 - len * 0.8, 2.5 - (u0 + w * 0.5) * 2.25], [-1.45 + (u0 + w * 0.5) * 3.7, 3.8 - len, 2.6 - u0 * 2.25], [-1.55 + (u0 + w * 0.5) * 3.7, 3.4 - len, 2.5 - u0 * 2.25]], [0.03, 0.022, 0.006], 5); }
  for (const q of [-1.2, 1.9]) g.mat('thatch', 4).color(0x6a6a4a).tube([[q, 4.3, 1.4 - q * 0.6], [q + 0.2, 2.6, 1.2 - q * 0.5], [q - 0.1, 1.5, 1.3 - q * 0.6]], [0.022], 5);
  g.mat('metal', 2).color(0x5a4438).tube([[-4.1, 0.1, 2.6], [-3.5, 1.1, 3], [-2.95, 2.0, 3.35]], [0.1, 0.09, 0.08], 9).tube([[-5, 0.75, 2.1], [-4.75, 0.2, 2.35], [-4.1, 0.05, 2.6], [-3.6, 0.15, 3.1], [-3.4, 0.7, 3.5]], [0.05, 0.1, 0.12, 0.1, 0.05], 9).tube([[-3.5, 1.75, 2.75], [-2.85, 1.85, 3.7]], [0.06], 8); g.push(-2.83, 2.2, 3.43, 0.6, 0.5, 0).tube(Array.from({ length: 13 }, (_, i): V3 => [Math.sin((i / 12) * TAU) * 0.2, Math.cos((i / 12) * TAU) * 0.2, 0]), [0.035], 7, { loop: true }).pop();
}
const coin = (g: Sculpt, x: number, y: number, z: number, rx: number, rz: number, ry: number, s: number, c: number) => { g.push(x, y, z, ry, rx, rz, s); g.mat('metal', 3, 'leather').color(c).turn([[0, 0.012], [0.082, 0.014], [0.095, 0.006], [0.092, -0.012]], 10); g.pop(); };

/** A heap of gold as wide as a boat, with everything that three ships could not carry. */
function heap(g: Sculpt) {
  const r = new Rng(4711), H = (x: number, z: number) => { const d = Math.hypot(x / 2.7, z / 2.1); return 1.15 * Math.pow(Math.max(0, 1 - d), 0.8) * (0.85 + 0.2 * Math.sin(x * 2.3 + 1) * Math.cos(z * 2.9)) + 0.5 * bell(Math.hypot(x - 1, z + 0.5), 0.8) * smooth(1, 0.6, d); };
  g.mat('metal', 2, 'leather').patch((u, v) => { const a = u * TAU, d = v * 1.04, x = Math.sin(a) * d * 2.7, z = -Math.cos(a) * d * 2.1, n = 0.05 * Math.sin(x * 9) * Math.sin(z * 8); return [x, H(x, z) - 0.06 + n * (1 - v) - 0.2 * smooth(0.9, 1.04, v), z]; }, 56, 16, { flip: false, col: (u, v) => tone(0xb06a1c, 0.5 + 0.3 * Math.abs(Math.sin(u * 90 + v * 50)) + 0.1 * Math.sin(v * 60)) });
  for (let i = 0; i < 900 * g.q; i++) { const a = r.range(0, TAU), d = Math.pow(r.next(), 0.55) * 1.16, x = Math.sin(a) * d * 2.7, z = -Math.cos(a) * d * 2.1, e = 0.15, sx = (H(x + e, z) - H(x - e, z)) / (2 * e), sz = (H(x, z + e) - H(x, z - e)) / (2 * e); coin(g, x, H(x, z) + r.range(-0.01, 0.05), z, Math.atan(sz) + r.range(-0.34, 0.34), -Math.atan(sx) + r.range(-0.34, 0.34), r.range(0, TAU), r.range(1.0, 1.6), tone(r.chance(0.12) ? 0xb8c0c8 : r.chance(0.3) ? 0xc87f24 : GOLD, r.range(0.7, 1.12))); }
  const on = (x: number, z: number, dy: number, ry: number, rx: number, rz: number, s: number, f: () => void) => { g.push(x, H(x, z) + dy, z, ry, rx, rz, s); f(); g.pop(); };
  const cup = () => { g.mat('metal', 3, 'leather').color(0xe8b84a).turn([[0, 0], [0.12, 0], [0.125, 0.012], [0.05, 0.03], [0.026, 0.06], [0.026, 0.13, 1], [0.05, 0.145], [0.1, 0.19], [0.115, 0.3], [0.125, 0.31], [0.115, 0.315], [0.1, 0.29], [0, 0.2]], 18); for (let i = 0; i < 6; i++) g.color([0xd03a4a, 0x2f8fd0, 0x3fae6a][i % 3], 0.25).ball(Math.sin(i * 1.047) * 0.114, 0.245, Math.cos(i * 1.047) * 0.114, 0.018, 0.024, 0.018, 8); };
  on(-0.9, 0.5, -0.03, 0, 0.5, 0.3, 1.5, cup); on(1.3, 0.4, 0, 1, -1.2, 0.4, 1.4, cup); on(0.2, 1.1, 0, 2, 1.35, 0, 1.3, cup);
  const jar = (c: number, band: number) => () => g.mat('plaster', 2).loft([[0.02, 0], [0.16, 0.02], [0.26, 0.2], [0.3, 0.42], [0.24, 0.62], [0.11, 0.74], [0.1, 0.84], [0.15, 0.88], [0.12, 0.885], [0.08, 0.8]].map(([x, y]) => ({ x, y })), 22, { paint: (p, a) => (p[1] > 0.36 && p[1] < 0.5 ? (Math.sin(a * 9) * 0.05 + 0.43 > p[1] ? band : 0xf0e0c0) : tone(c, 0.85 + 0.2 * p[1])) });
  on(-2.5, -0.5, -0.06, 0.4, 0.2, 0.5, 1.15, jar(0xb8643a, 0x2a4a6a)); on(2.5, -0.9, -0.1, 2, -1.35, 0.1, 1.1, jar(0x3f7a8a, 0xe2a83a)); on(-1.9, 1.5, -0.05, 1, 0.1, -0.25, 0.9, jar(0xd8c8a8, 0x9a3a3a));
  // the crown of somebody who should have learned to swim
  on(1, -0.5, 0.02, 0.5, 0.2, -0.12, 1.5, () => { g.mat('metal', 3, 'leather').color(0xf0bc48).patch((u, v) => { const a = u * TAU, t = Math.abs(((u * 7) % 1) - 0.5) * 2, h = 0.05 + v * (0.07 + 0.13 * t * t), q = 0.17 + 0.02 * v; return [Math.sin(a) * q, h, -Math.cos(a) * q]; }, 84, 5, { thick: 0.012 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; pearl(g, Math.sin(a) * 0.192, 0.262, -Math.cos(a) * 0.192, 0.02, false, 8); g.mat('plain').color([0xd03a4a, 0x2f8fd0][i % 2], 0.3).ball(Math.sin(a + 0.45) * 0.18, 0.085, -Math.cos(a + 0.45) * 0.18, 0.02, 0.026, 0.012, 8); } });
  for (const [x, z, l] of [[-0.3, -1.5, 1], [1.9, 1.2, 0.8]] as const) on(x, z, -0.1, x, 0.5, 0.35, l * 1.3, () => { g.mat('metal', 3, 'leather').color(0xd89a34).turn([[0, 0], [0.16, 0], [0.16, 0.02], [0.05, 0.05], [0.03, 0.14], [0.05, 0.18], [0.025, 0.22], [0.025, 0.6], [0.06, 0.64], [0, 0.65]], 14); for (const s of [-1, 1]) g.tube([[0, 0.44, 0], [s * 0.14, 0.4, 0], [s * 0.24, 0.47, 0], [s * 0.25, 0.6, 0]], [0.018, 0.016, 0.016, 0.022], 8).turnAt(s * 0.25, 0.6, 0, [[0, 0], [0.055, 0.02], [0.05, 0.03], [0, 0.03]], 10); });
  // a stone head, looking up at the light
  on(-1.2, -0.9, 0.2, 0.6, -0.75, 0.25, 1.15, () => { const C = 0xd8d4c4; g.mat('stone', 1.4).color(C).shell((a, v) => { const e = (v - 0.5) * Math.PI, c = Math.cos(e), y = Math.sin(e), f = bell(a > Math.PI ? a - TAU : a, 0.9); let q = 0.3 + 0.03 * f * smooth(-0.6, 0.1, y); q += 0.075 * bell(a > Math.PI ? a - TAU : a, 0.16) * bell(y + 0.02, 0.22); q -= 0.035 * (bell((a > Math.PI ? a - TAU : a) - 0.36, 0.15) + bell((a > Math.PI ? a - TAU : a) + 0.36, 0.15)) * bell(y - 0.16, 0.1); q += 0.02 * bell(a > Math.PI ? a - TAU : a, 0.22) * bell(y + 0.42, 0.06); return [Math.sin(a) * c * q * 0.86, y * 0.42, -Math.cos(a) * c * q]; }, 44, 30, { col: (a, v) => mixHex(C, 0x6f8a70, 0.4 * smooth(0.3, 0.75, Math.sin(a * 3 + v * 9) * 0.5 + 0.5)) }); g.color(tone(C, 0.9)).loft([{ y: -0.62, x: 0.2 }, { y: -0.42, x: 0.15 }, { y: -0.25, x: 0.16 }], 16); for (let i = 0; i < 15; i++) { const a = 0.9 + (i / 14) * (TAU - 1.8); g.color(tone(C, 0.82 + 0.1 * (i % 2))).ball(Math.sin(a) * 0.27, 0.16 + 0.12 * Math.sin(i), -Math.cos(a) * 0.3, 0.09, 0.11, 0.09, 8); } g.mat('metal', 3, 'leather').color(0xe2a83a).tube(Array.from({ length: 17 }, (_, i): V3 => { const a = (i / 16) * TAU; return [Math.sin(a) * 0.29, 0.26, -Math.cos(a) * 0.32]; }), [0.022], 6, { loop: true }); });
  // necklaces
  for (let n = 0; n < 4; n++) { const a0 = n * 1.7, cx = Math.sin(a0) * 1.3, cz = Math.cos(a0) * 1.1; for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, x = cx + Math.sin(a) * (0.3 + 0.06 * Math.sin(a * 3 + n)), z = cz + Math.cos(a) * 0.24; pearl(g, x, H(x, z) + 0.03, z, 0.024, n === 2, 7); } }
  g.mat('sand', 1).patch((u, v) => { const a = u * TAU, d = 0.96 + v * 0.5; return [Math.sin(a) * d * 2.7, 0.05 + 0.05 * Math.sin(a * 5) * (1 - v) - 0.34 * v * v, -Math.cos(a) * d * 2.1]; }, 48, 4, { flip: false, col: () => 0xe0cfa8 });
}
/** Sand drifted against something that sank, with a chain somebody gave up on. */
function drift(g: Sculpt) {
  g.mat('sand', 1).patch((u, v) => { const a = u * TAU, d = 0.24 + v * 0.95, h = 0.27 * (1 - v) * (0.75 + 0.4 * Math.sin(a + 0.6)) + 0.03 * Math.sin(a * 5) * (1 - v); return [Math.sin(a) * d * 1.15, h - 0.3 * v * v - 0.02, -Math.cos(a) * d]; }, 34, 6, { flip: false, col: (_, v) => mixHex(0xeadab6, 0xd8c49c, v) });
  for (let i = 0; i < 13; i++) { const t = i / 12, x = 0.5 + t * 0.95, z = 0.3 + Math.sin(t * 4) * 0.25; g.push(x, 0.12 - t * 0.14, z, Math.cos(t * 4) * 0.8 - 1.57, 0, (i % 2) * 1.57); g.mat('metal', 3).color(tone(0x8a5a3c, 0.8 + 0.4 * ((i * 7) % 5) / 5)).tube([[0.028, 0, -0.045], [0.034, 0, 0], [0.028, 0, 0.045], [-0.028, 0, 0.045], [-0.034, 0, 0], [-0.028, 0, -0.045], [0.028, 0, -0.045]], [0.012], 6, { loop: true }); g.pop(); }
}
const coinGeo = () => once('coin', (g) => { coin(g, 0, 0, 0, Math.PI / 2, 0, 0, 1.5, 0xf0b444); g.mat('metal', 3, 'leather').color(0xc8862a); for (const s of [-1, 1]) g.push(0, 0, s * 0.016).ball(0, 0, 0, 0.05, 0.05, 0.008, 8).pop(); });

interface Shown { q: Deep; o: THREE.Group; lid?: THREE.Object3D; prize?: THREE.Object3D; }
const SEE = 62;
/** Draws the clams, chests, hoards and loose coins that are close, and makes them glint. */
export class DeepsView implements Scenery {
  group = new THREE.Group(); private at = new Map<number, Shown>(); private coins: THREE.InstancedMesh | null = null; private o = new THREE.Object3D(); /** hoards that throw golden light on things: x, y, z */ lamps: [number, number, number][] = []; 
  setTier(t: number) { const l = t === 0; if (l !== low) { low = l; for (const s of this.at.values()) s.o.removeFromParent(); this.at.clear(); } }
  /** Sculpt the heavy pieces while the game loads, so that finding one does not stop it. */
  static warm(tier: number) { low = tier === 0; once('heap', heap); once('hulk', hulk); once('drift', drift); coinGeo(); }
  private make(q: Deep): Shown {
    const o = new THREE.Group(), mesh = (g: THREE.BufferGeometry, p: THREE.Object3D = o) => { const m = new THREE.Mesh(g, M.base); m.castShadow = true; p.add(m); return m; }; o.position.set(q.x, floorY(q.x, q.z), q.z); o.rotation.y = q.yaw; o.scale.setScalar(q.s); this.group.add(o); const s: Shown = { q, o };
    if (q.k === 'clam') { const c = Math.floor(q.r * COATS.length), night = q.loot === 'nightpearl'; mesh(once('bowl' + c, (g) => bowl(g, COATS[c]))); const lid = (s.lid = new THREE.Group()); lid.position.z = HINGE; o.add(lid); mesh(once('lid' + c, (g) => { g.push(0, 0, -HINGE); half(g, 1, COATS[c]); g.pop(); }), lid); o.position.y += 0.34 * q.s; o.rotation.x = 0.08; const p = (s.prize = mesh(once('pearl' + night, (g) => pearl(g, 0, 0, 0, 0.19, night)))); p.position.set(0, 0.02, -0.1); }
    else if (q.k === 'hoard') { mesh(once('heap', heap)); mesh(once('hulk', hulk)); } else { mesh(once('drift', drift)); const p = (s.prize = mesh(itemGeo(q.loot, low)!)); p.position.y = q.loot.startsWith('chest') ? 0.24 : 0.2; p.rotation.set(0.24, 0.5, -0.22, 'YXZ'); p.scale.setScalar(1.35); }
    return s;
  }
  update(c: Ctx) {
    this.group.visible = c.under || c.depth > -7; this.lamps.length = 0; if (!this.group.visible) return; const near = deepsNear(c.cam.x, c.cam.z, SEE), gone = new Set((c.env.deep ?? '').split(',')); let fresh = false;
    for (const [id, s] of this.at) if (Math.hypot(s.q.x - c.cam.x, s.q.z - c.cam.z) > SEE + 12) { s.o.removeFromParent(); this.at.delete(id); }
    for (const q of near) {
      let s = this.at.get(q.id); if (!s) { if (fresh) continue; s = this.make(q); this.at.set(q.id, s); fresh = true; } const d = Math.hypot(q.x - c.cam.x, q.y - c.cam.y, q.z - c.cam.z), took = gone.has(String(q.id)), R0 = Math.random; if (s.prize) s.prize.visible = !took;
      if (s.lid) { const a = gape(q, c.t); s.lid.rotation.x = a * 0.95 + (a > 0.5 ? Math.sin(c.t * 1.4 + q.r * 9) * 0.02 : 0); if (took) s.lid.rotation.x *= 0.6; }
      if (q.k === 'hoard') this.lamps.push([q.x, q.y + 2.2, q.z]);
      // glints that carry through the haze
      if (!took && R0() < c.dt * (q.k === 'hoard' ? 16 : 3.2) && (!s.lid || gape(q, c.t) > 0.5)) { const w = q.k === 'hoard' ? 2.4 : 0.4, far = lerp(1, 3, smooth(6, 40, d)), blue = q.k === 'clam'; c.parts.add(q.x + (R0() - 0.5) * 2 * w, s.o.position.y + (q.k === 'hoard' ? 0.5 + R0() : 0.45), q.z + (R0() - 0.5) * 2 * w, 0, 0.16, 0, 0.07 * far, 1.1, 1, blue ? 0.92 : 0.84, blue ? 0.95 : 0.42, -1, 0.06); }
    }
    this.drawCoins(c);
  }
  private drawCoins(c: Ctx) {
    const L = coinsNear(c.cam.x, c.cam.z, c.env, low ? 22 : 34); if (!this.coins) { if (!L.length) return; this.coins = new THREE.InstancedMesh(coinGeo(), M.base, 60); this.coins.frustumCulled = false; this.group.add(this.coins); }
    const o = this.o; let n = 0; for (const k of L) { if (n >= 60) break; o.position.set(k.x, floorY(k.x, k.z) + 0.34 + Math.sin(c.t * 1.3 + k.r * 9) * 0.05, k.z); o.rotation.set(0.15, c.t * 1.5 + k.r * 7, 0); o.updateMatrix(); this.coins.setMatrixAt(n++, o.matrix); } this.coins.count = n; this.coins.visible = n > 0; if (n) this.coins.instanceMatrix.needsUpdate = true;
  }
}
