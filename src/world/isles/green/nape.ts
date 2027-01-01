import { lerp, smooth, TAU } from '../../../core/math';
import { noise2 } from '../../../core/rng';
import { box, cyl } from '../../world';
import { Isle, level } from '../../isle';
import { arch, cliff, P3, pile, put, stack } from '../stuff';
import { ledge, Line, road } from './lay';

/**
 * Pearl Nape: a stair of turquoise pools that comes down the neck of the island from a spring under a great arch in the south to a lagoon at the north
 * beach, where a giant clam holds a pearl. East of the pools runs an old stair of stone troughs with three sluices: turned the right way they
 * bring the water to the clam. Places are metres from the middle of the island.
 */
export interface Basin { x: number; z: number; rx: number; rz: number; y: number; /** angle of the place where it runs over (0 = east, -90 degrees = north) */ out: number; wide: number }
/** The pools from the top down; y is the water. The last one is the lagoon. */
export const BASINS: Basin[] = [{ x: 0, z: 43, rx: 6.5, rz: 5.5, y: 31, out: -1.75, wide: 2.6 }, { x: -3, z: 27.5, rx: 11.5, rz: 7.8, y: 26.4, out: -1.15, wide: 3.4 }, { x: 5, z: 11.5, rx: 13, rz: 8, y: 22, out: -2.05, wide: 3.8 }, { x: -5.5, z: -5, rx: 14, rz: 8.2, y: 17.6, out: -1.1, wide: 4.2 }, { x: 5, z: -21.5, rx: 14, rz: 8.4, y: 13.2, out: -2.0, wide: 4.4 }, { x: -4, z: -38, rx: 15.5, rz: 8.4, y: 8.6, out: -1.2, wide: 4.8 }, { x: 0, z: -60, rx: 22, rz: 13, y: 2.55, out: -1.75, wide: 4 }];
/** The edge of a pool at an angle: offsets from its middle. Lobed, as lime makes it. `k` scales it. */
export const edgeAt = (n: number, a: number, k = 1): [number, number] => { const b = BASINS[n], m = (1 + 0.055 * Math.sin(a * 5 + n * 1.7) + 0.035 * Math.sin(a * 9 + n * 2.9)) * k; return [Math.cos(a) * b.rx * m, Math.sin(a) * b.rz * m]; };
/** Where the pearl lies. */
export const CLAM = { x: 0, z: -59, y: 3, r: 5.2 };
/** A sluice: where, how high its basin is, where its water comes from, and its three ways out: [x, z, height] of the far end and the sign on it. The first one is right. */
export type Sign = 'snail' | 'moon' | 'heron' | 'frog' | 'flower';
export interface Sluice { x: number; z: number; y: number; from: [number, number]; ways: { to: P3; sign: Sign }[] }
export const SLUICES: Sluice[] = [
  { x: 14, z: 31, y: 29, from: [10, 36.5], ways: [{ to: [20.5, 28.2, 27], sign: 'snail' }, { to: [9.8, 28.5, 30.4], sign: 'frog' }, { to: [14.3, 28.6, 26.6], sign: 'flower' }] },
  { x: 18.5, z: -3.5, y: 19.4, from: [24.5, 4], ways: [{ to: [26, 18.5, -8], sign: 'moon' }, { to: [18, 19, -7.9], sign: 'flower' }, { to: [14.1, 19, -3.2], sign: 'heron' }] },
  { x: 19.5, z: -37, y: 10.2, from: [25.5, -32.5], ways: [{ to: [16.2, 9.3, -43.5], sign: 'heron' }, { to: [24, 9.8, -39], sign: 'snail' }, { to: [15.1, 9.8, -36], sign: 'frog' }] },
];
/** The troughs: from the spring to the first sluice, on to the second and third, and down to the clam. */
export const TROUGHS: P3[][] = [
  [[5.4, 31, 41], [10, 30.2, 36.5], [14, 29.2, 31]],
  [[14, 29, 31], [20.5, 28.2, 27], [25.5, 25.6, 17], [25.5, 22.6, 7.5], [24.5, 21.3, 4], [18.5, 19.6, -3.5]],
  [[18.5, 19.4, -3.5], [26, 18.5, -8], [29.5, 15.4, -18.5], [28, 12.3, -28], [25.5, 11.4, -32.5], [19.5, 10.4, -37]],
  [[19.5, 10.2, -37], [16.2, 9.3, -43.5], [11.5, 7, -50], [6.6, 5.2, -55.4], [3.6, 4.7, -58.2]],
];
/** Lily pads that throw you up to the next pool: place, size, strength. */
export const PADS: [number, number, number, number, number][] = [[-9.5, -51.5, 2.55, 1.5, 15.6], [8.3, -31.2, 8.6, 1.35, 14.4], [-4.5, -14.6, 13.2, 1.35, 14.4], [5.2, 2.2, 17.6, 1.3, 14.4], [-5.8, 18.4, 22, 1.3, 14.4], [3.5, 34.1, 26.4, 1.2, 14.4], [-13, -62.5, 2.55, 1.5, 10], [-15.5, -57, 2.55, 1.2, 8]];
/** Stones to walk on across the pools. */
export const STONES: [number, number, number][][] = [[[0.6, -73.6, 2.68], [0.2, -71.9, 2.68], [-0.4, -70.2, 2.68], [0.1, -68.6, 2.7], [0.2, -67, 2.76], [0, -65.6, 2.86]], [[-17.5, -41, 8.72], [-15, -41.8, 8.72], [-12.6, -41.2, 8.7], [-10, -41.9, 8.72], [-7.3, -41.4, 8.74], [-4.8, -42, 8.72], [-2.2, -41.3, 8.7], [0.4, -41.8, 8.72], [3, -41.2, 8.72], [5.6, -41.6, 8.72], [8.2, -41, 8.72]], [[-17.6, -6.5, 17.72], [-15.2, -7.4, 17.7], [-12.7, -6.8, 17.72], [-10.1, -7.6, 17.72], [-7.5, -7, 17.74], [-5, -7.7, 17.72], [-2.4, -7.1, 17.7], [0.2, -7.6, 17.72], [2.8, -7, 17.72], [5.4, -7.3, 17.7]]];
/** The water wheel that plays, and the bamboo pipe from the third pool that turns it. */
export const WHEEL = { x: 11.8, z: -7.2, r: 1.5 };
export const PIPE: [P3, P3] = [[14.2, 21.95, 5.6], [11.8, 19.75, -5.7]];
/** Little lamps that float on the pools: [x, z, height]. */
export const LAMPS: [number, number, number][] = BASINS.flatMap((b, k) => Array.from({ length: [0, 3, 3, 4, 4, 5, 8][k] }, (_, q): [number, number, number] => { const a = q * 2.4 + k * 1.3, [x, z] = edgeAt(k, a, k === 6 ? 0.5 + 0.3 * ((q * 0.37) % 1) : 0.3 + 0.4 * ((q * 0.62) % 1)); return [b.x + x, b.z + z, b.y]; })).filter(([x, z]) => Math.hypot(x - CLAM.x, z - CLAM.z) > 6.6 && PADS.every((p) => Math.hypot(x - p[0], z - p[1]) > p[3] + 0.7) && STONES.every((L) => L.every((p) => Math.hypot(x - p[0], z - p[1]) > 1.2)));
/** The jetty for lamps. */
export const JETTY: P3[] = [[20.2, 1.75, -102.4], [19.4, 1.5, -109], [17.9, 1.5, -118]];
export const QUIET = { x: 29, z: 63, rx: 7, rz: 5.6, y: 9 };
export const HUT = { x: -33, z: 15, y: 20.6 };
export const KEY = 'Pearl Nape/';
/** How the shelf that a pool lies on ends towards the north: z of its front edge at x. */
const front = (b: Basin, x: number) => b.z - b.rz * 1.06 * Math.sqrt(Math.max(0.02, 1 - ((x - b.x) / (b.rx * 1.12)) ** 2));
const SLOPE: [number, number][] = [[-76, 2], [-60, 3], [-46, 7], [-38, 9], [-21, 13.4], [-5, 17.8], [11, 22.2], [27, 26.7], [38, 30.6], [50, 31.4], [58, 27], [72, 12]];
const slope = (z: number) => { if (z <= SLOPE[0][0]) return 2; for (let k = 1; k < SLOPE.length; k++) if (z < SLOPE[k][0]) { const a = SLOPE[k - 1], b = SLOPE[k], t = (z - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], t); } return 9; };
const PATH: Line = [[-33, -99, 1.2], [-31, -84, 2.4], [-28, -62, 4], [-25.5, -45, 7.6], [-24, -38, 8.9], [-23.5, -22, 13.5], [-25, -6, 17.9], [-22, 10, 22.3], [-19.5, 26, 26.7], [-10, 38, 31.1]];

export const NAPE: Isle = {
  line: 'The pools come down the hill like a stair. Somebody is asleep at the bottom step.',
  pal: { sand: 0xf0dfc2, sandWet: 0xc4a98c, grass: 0x6fa35c, grass2: 0x35755a, rock: 0x9c978f, rock2: 0x66686a },
  woods: { palms: 40, trees: 128, giants: 5, kinds: [['tree', 5], ['bloom', 3], ['palm', 1], ['palmB', 1]], lush: 1.9, tropic: 1, high: 99 },
  mood: { haze: 1.2, fog: [0xc4e0d8, 0.34], fogNight: [0x1d3c4c, 0.46], sun: 0xfff1dc, sky: 0xe0f3f2, calls: [['warble', 12], ['chirp', 9], ['plink', 7], ['frog', 2], ['parrot', 2]], callsNight: [['plink', 9], ['bowl', 2.6], ['frog', 9], ['owl', 1.4]] },
  shape(x, z, h) {
    if (h < 0.5) return h; const c = smooth(0.9, 4, h), n = noise2(x * 0.03 + 2, z * 0.03 + 8, 41), m = noise2(x * 0.1, z * 0.1, 8) - 0.5, base = 4.6 + 6 * n + 1.6 * m, ax = Math.abs(x - 1), far = Math.hypot(ax, Math.max(0, z - 40) * 1.3), bulge = (noise2(x * 0.035 + 5, z * 0.035 + 2, 17) - 0.5) * 2, up = slope(Math.min(z, 50)) + (1.4 * m + 3.2 * bulge) * smooth(20, 32, far); let y = base + Math.max(0, up - base) * (1 - smooth(26, 52 + 9 * bulge, far + 5 * bulge * smooth(24, 34, far)));
    // the hill opens towards the north: who comes by sea looks straight up the stair
    y = lerp(y, Math.min(y, 2.9 + 0.5 * m), smooth(40, 24, Math.abs(x + 2 - 6 * bulge)) * smooth(-52, -66, z));
    // shelves for the pools, with a sharp edge towards the north
    for (let k = BASINS.length - 2; k >= 0; k--) { const b = BASINS[k], lo = BASINS[k + 1], e = Math.abs(x - b.x) - b.rx; if (e > 7) continue; const f = front(b, x), in2 = 1 - smooth(1, 7, e), d = z - f; if (d > -lo.rz * 2.2 && d < 0.4) y = lerp(y, lerp(lo.y + 0.22, b.y + 0.22, smooth(0.1, 2.1, d)), in2 * smooth(-lo.rz * 2.2, -3, d)); else if (d >= 0.4 && z < b.z + b.rz * 1.5) y = lerp(y, b.y + 0.22, in2 * smooth(b.z + b.rz * 1.5, b.z + b.rz * 1.05, z)); }
    y = lerp(h, y, c); y = road(x, z, y, PATH, 1.8, 4.5); y = level(x, z, y, HUT.x, HUT.z, 4.4, HUT.y - 0.5, 4); for (const s of SLUICES) y = level(x, z, y, s.x, s.z, 2.6, s.y - 1.25, 3.4); { const q = Math.hypot((x - QUIET.x) / QUIET.rx, (z - QUIET.z) / QUIET.rz); y = lerp(QUIET.y - 0.06, y, smooth(1.2, 1.8, q)); }
    { const q = Math.hypot(x / 25, (z + 60) / 16); y = lerp(h < 2.7 ? Math.min(h, 2.7) : 2.72, y, smooth(1, 1.35, q)); }
    for (const [k, b] of BASINS.entries()) { const q = Math.hypot((x - b.x) / b.rx, (z - b.z) / b.rz), d = 1; if (q < 1.05) y = Math.min(y, lerp(b.y - d, b.y + 0.15, smooth(k === 6 ? 0.72 : 0.84, 1.05, q))); } { const q = Math.hypot((x - QUIET.x) / QUIET.rx, (z - QUIET.z) / QUIET.rz); if (q < 1) y = Math.min(y, lerp(QUIET.y - 0.85, QUIET.y + 0.15, smooth(0.65, 1, q))); } return y;
  },
  build(i, t) {
    const X = i.x, Z = i.z, H = (x: number, z: number) => i.height(X + x, Z + z), w = (p: P3): P3 => [X + p[0], p[1], Z + p[2]];
    // ── the pools: a rim to walk on, water that heals, falls from one to the next ──
    BASINS.forEach((b, k) => { const N = 11; for (let q = 0; q < N; q++) { const a = lerp(-Math.PI - 0.12, 0.12, (q + 0.5) / N), [ex, ez] = edgeAt(k, a, 1.02), [fx, fz] = edgeAt(k, a + 0.1, 1.02), yaw = Math.atan2(-(fx - ex), -(fz - ez)), L = (Math.PI + 0.24) / N * Math.hypot(Math.sin(a) * b.rx, Math.cos(a) * b.rz); if (k === 6) continue; t.solid(box(X + b.x + ex, Z + b.z + ez, b.y - 1.1, b.y + 0.14, 0.5, L / 2 + 0.1, yaw)); { const [lx, lz] = edgeAt(k, a, 1.07); t.solid(box(X + b.x + lx, Z + b.z + lz, b.y - 4.4, b.y - 1, 0.7, L / 2 + 0.2, yaw)); } const [jx, jz] = edgeAt(k, a, 0.86); t.solid(box(X + b.x + jx, Z + b.z + jz, b.y - 2.4, b.y - 0.85, 1.5, L / 2 + 0.1, yaw)); }
      for (let a = 0; a < 3; a++) t.keep(X + b.x + (a - 1) * b.rx * 0.6, Z + b.z, b.rz + 2.4); for (const s of [-0.5, 0.5]) t.zone({ k: 'heal', x: X + b.x + s * b.rx * 0.9, z: Z + b.z, r: b.rz, y0: b.y - 1.4, y1: b.y + 0.3, p: 7 }); const P: [number, number][] = []; for (let q = 0; q <= 26; q++) { const [ex, ez] = edgeAt(k, (q / 26) * TAU, 0.86); P.push([b.x + ex, b.z + ez]); } t.trail(...P); t.trail([b.x - b.rx * 0.6, b.z], [b.x + b.rx * 0.6, b.z]);
      const lo = BASINS[k + 1]; if (!lo) return; const at = (q: number, y: number): P3 => { const [ex, ez] = edgeAt(k, b.out, 1), l = Math.hypot(ex, ez); return [X + b.x + ex + (ex / l) * q, y, Z + b.z + ez + (ez / l) * q]; }; put(i, t, 'fall', { path: [at(-0.7, b.y + 0.05), at(0.45, b.y + 0.02), at(1.2, b.y - 1.1), at(1.75, lo.y)], w: b.wide, mist: 0.9, far: true }); });
    for (const L of STONES) for (const [x, z, y] of L) t.solid(cyl(X + x, Z + z, y - 1.6, y, 0.62)); for (const [x, z, y, r, p] of PADS) t.zone({ k: 'bounce', x: X + x, z: Z + z, r, y0: y - 1.2, y1: y + 1, p });
    for (const [k, n, r] of [[1, 3, 5], [3, 4, 6], [5, 5, 7]] as const) { const b = BASINS[k]; put(i, t, 'life', { k: 'koi', x: X + b.x, y: b.y, z: Z + b.z, r, n: n - 1, col: [0xf06a34, 0xf4e6d0, 0xe8a030][k % 3] }); }
    // ── the clam ──
    { const C = CLAM, x = X + C.x, z = Z + C.z; t.solid(cyl(x, z, 0.5, C.y, C.r)); t.solid(cyl(x, z, C.y, C.y + 0.85, 1.6)); for (let k = 0; k < 9; k++) { const a = lerp(0.1, Math.PI - 0.1, (k + 0.5) / 9); t.solid(box(x + Math.cos(a) * (C.r + 0.1), z + Math.sin(a) * (C.r + 0.1), 0.5, C.y + 1.5, 0.5, 1, Math.PI / 2 - a + Math.PI / 2)); } t.solid(box(x, z + C.r + 1, 1, C.y + 5, 3.6, 0.8)); t.sight('bed', 'The Pearl in Bed', 'She sleeps at the bottom of her bowl. Someone has turned off the water.', x, z - 4.6, 5.2, C.y); t.secret('nightpearl', x + 2.5, z - 2.7, C.y); t.lamp(x, C.y + 1.6, z, { c: [0.42, 0.46, 0.5], r: 15, size: 0, day: 0.1 }); { const q = [x - 3.5, z - 3.1]; t.spot({ x: q[0], y: C.y, z: q[1], r: 1.8, label: 'Read the lip of the shell', icon: 'map', deed: 'naperead', n: 0 }); } t.noise('hum', x, C.y + 1, z, 14, 0.25); }
    // ── sluices and troughs ──
    SLUICES.forEach((s, n) => { const x = X + s.x, z = Z + s.z; t.solid(cyl(x, z, s.y - 3, s.y - 0.1, 1.45)); t.keep(x, z, 3.6); t.spot({ x, z, y: s.y - 1.2, r: 3, label: 'Turn the sluice', icon: 'hand', deed: 'napesluice', n }); for (const [k, q] of s.ways.entries()) { if (k) { ledge(t, [w([s.x, s.y - 0.05, s.z]), w(q.to)], 0.5, 0.8); } const e = H(q.to[0], q.to[2]); if (k && Math.abs(e - q.to[1]) > 0.5) t.keep(X + q.to[0], Z + q.to[2], 2); } });
    for (const P of TROUGHS) { const Q = P.map(w); ledge(t, Q, 0.62, 0.7); for (let k = 0; k < P.length - 1; k++) { const a = P[k], b = P[k + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), m = Math.max(1, Math.round(L / 4.4)); for (let q = 0; q < m; q++) { const u = (q + 0.5) / m, x = lerp(a[0], b[0], u), z = lerp(a[2], b[2], u), y = lerp(a[1], b[1], u); if (y - H(x, z) > 1.1) t.solid(cyl(X + x, Z + z, H(x, z) - 1, y - 0.5, 0.42)); t.keep(X + x, Z + z, 1.8); } } }
    { const W = WHEEL, y = H(W.x, W.z); t.solid(box(X + W.x, Z + W.z, y - 1, y + 3.1, 0.45, 1.4)); for (const e of [-2.2, 2.2]) t.solid(cyl(X + W.x + 1.5, Z + W.z + e, y - 1, y + 2.6, 0.14)); t.keep(X + W.x + 1, Z + W.z, 4.5); for (let k = 0; k < 4; k++) t.keep(X + lerp(PIPE[0][0], PIPE[1][0], k / 3), Z + lerp(PIPE[0][2], PIPE[1][2], k / 3), 1.5); t.sight('organ', 'The Wheel That Plays', 'Water turns it, and it plays one tune, slightly late. It has all day.', X + W.x + 2.8, Z + W.z, 5.5, H(W.x + 2.8, W.z)); t.spot({ x: X + W.x + 2.6, z: Z + W.z + 0.3, r: 2, label: 'Hold the wheel', icon: 'hand', deed: 'napewheel' }); } { t.sight('sluice', 'The Dry Stair', 'Stone troughs all the way down to the sea, and not a drop in them.', X + 17.6, Z + 32.6, 5, H(17.6, 32.6)); }
    // ── the spring under the arch ──
    put(i, t, 'rock', { ...arch({ x: X, y: 30.6, z: Z + 46.5, yaw: 0, w: 10.5, h: 9, d: 4.2, thick: 3.2, seed: 12 }), moss: 0.9, cell: 0.9, far: true }); put(i, t, 'rock', { ...stack({ x: X - 30, y: H(-30, 36), z: Z + 36, h: 17, r: 3.6, seed: 5 }), moss: 0.85, cell: 1, far: true }); put(i, t, 'rock', { ...stack({ x: X + 31, y: H(31, 40), z: Z + 40, h: 13, r: 3, seed: 9 }), moss: 0.85, cell: 1, far: true }); put(i, t, 'rock', { ...stack({ x: X - 33, y: H(-33, -28), z: Z - 28, h: 12, r: 2.8, seed: 3 }), moss: 0.85, cell: 1 });
    t.sight('spring', 'The Eye of the Spring', 'All the water of the island starts here, under one arch, without a word.', X - 1, Z + 36.4, 5.5, 31.1); t.spot({ x: X - 6.2, z: Z + 37.8, r: 2, label: 'Drink', icon: 'heart', deed: 'napedrink' }); 
    // ── the gardener's hut, the orchids ──
    { const h = HUT, x = X + h.x, z = Z + h.z; t.solid(cyl(x, z, h.y - 2, h.y, 3.3)); for (let k = 0; k < 8; k++) { const a = -0.75 + (k / 8) * (TAU - 1.0) + 0.9; t.solid(box(x + Math.cos(a) * 2.95, z + Math.sin(a) * 2.95, h.y - 1, h.y + 2.3, 0.2, 1.05, -a)); } t.keep(x, z, 5.5); t.sight('gardener', 'The Gardener Is Out', 'A shell for a roof, a kettle, forty pots, and boots that are still wet.', x + 3.4, z - 0.6, 4, h.y - 0.4); t.spot({ x: x + 0.6, y: h.y, z: z + 0.9, r: 1.8, label: 'Read the garden book', icon: 'map', deed: 'naperead', n: 1 }); t.spot({ x: x - 1.2, y: h.y, z: z - 1.1, r: 1.6, label: 'Sit down for a minute', icon: 'heart', deed: 'rest', n: 0 }); t.lamp(x, h.y + 2.1, z, { c: [0.6, 0.36, 0.14], r: 10, size: 0.9, day: 0.06 }); }
    put(i, t, 'rock', { ...cliff({ path: [[X - 16.2, H(-17, -11), Z - 10.6], [X - 16.4, H(-17, -15), Z - 15.4], [X - 15.4, H(-16, -20), Z - 20.6]], h: 4.4, d: 2.6, seed: 4 }), moss: 0.95, cell: 0.85 }); t.sight('orchids', 'The Orchid Wall', 'They lean towards you as you pass. It is only the wind. Probably.', X - 20, Z - 15.8, 5); t.spot({ x: X - 19.6, z: Z - 15, r: 2.4, label: 'Smell one', icon: 'hand', deed: 'napeorchid' });
    // ── the quiet pool, behind the hill ──
    { const q = QUIET; put(i, t, 'fall', { path: [w([6, 31, 45.4]), w([12, 30.4, 49]), w([17.5, 27.4, 53]), w([21.6, 20, 57]), w([24.2, q.y, 59.8])], w: 2.2, mist: 1.3 }); t.sight('quiet', 'The Quiet Pool', 'The water comes here when it wants to be alone.', X + q.x + 1, Z + q.z + 4, 6.5); t.keep(X + q.x, Z + q.z, 9); t.zone({ k: 'heal', x: X + q.x, z: Z + q.z, r: 6, y0: q.y - 1.4, y1: q.y + 0.3, p: 12 }); t.spot({ x: X + 34.9, z: Z + 59.5, r: 2.2, label: 'Look behind the moss', icon: 'map', deed: 'naperead', n: 2 }); t.trail([q.x + 7.4, q.z + 3], [q.x + 1, q.z + 6.8], [q.x - 6.5, q.z + 4.2]); put(i, t, 'motes', { k: 'fireflies', x: X + q.x, y: q.y + 0.3, z: Z + q.z, rx: 7, h: 4, n: 34, col: 0xbfffe0 }); put(i, t, 'life', { k: 'koi', x: X + q.x, y: q.y, z: Z + q.z, r: 4, n: 4, col: 0xfaf4ec }); put(i, t, 'life', { k: 'frog', x: X + q.x + 6, z: Z + q.z + 4, r: 2, n: 2 }); }
    // ── the lamp jetty ──
    { ledge(t, JETTY.map(w), 0.8, 0.5); for (const [x, z] of [[20.5, -110.6], [19.2, -117.6]]) t.solid(cyl(X + x, Z + z, -3, 4, 0.12)); for (const e of [-1.9, 1.9]) t.solid(cyl(X + 20.35 + e, Z - 101.4, 0, 5, 0.22)); put(i, t, 'junk', { k: 'boat', x: X + 26.2, z: Z - 104.4, yaw: 0.55 }); t.sight('lamps', 'The Lamp Jetty', 'One lamp for everyone who is out at sea. The box says: take one, light one.', X + 18.6, Z - 113.6, 6, 1.5); t.spot({ x: X + 18, y: 1.5, z: Z - 117.1, r: 1.9, label: 'Set a lamp on the water', icon: 'fire', deed: 'napelamp', hold: 0.6 }); t.secret('moonpearl', X + 23, Z - 101); t.secret('chest3', X + CLAM.x - 2.6, Z + CLAM.z - 2.5, CLAM.y); t.solid(box(X + 22, Z - 102.6, 0, 2.15, 0.56, 0.36, 0.5)); t.lamp(X + 19.8, 3.3, Z - 114, { c: [0.55, 0.32, 0.14], r: 14, size: 1, day: 0.03 }); }
    // ── along the way ──
    put(i, t, 'junk', { k: 'sign', x: X - 30.2, z: Z - 88, yaw: 0.3 }); t.spot({ x: X - 30.4, z: Z - 88.9, r: 1.9, label: 'Read the sign', icon: 'map', deed: 'naperead', n: 3 }); put(i, t, 'rock', { ...pile({ x: X + 24, y: H(24, -49), z: Z - 49, r: 2.6, h: 2.2, seed: 6 }), moss: 0.9, cell: 0.6 });
    for (const [x, z, r, n, c] of [[-21, -16, 5, 4, 0xf7a8c8], [-28, 12, 5, 4, 0xffd070], [15, 14, 7, 3, 0x8fd0ff]] as const) put(i, t, 'life', { k: 'butterfly', x: X + x, z: Z + z, r, n, col: c }); put(i, t, 'life', { k: 'bird', x: X + 8, z: Z - 82, r: 4, n: 3, col: 0xf4f0ea }); for (const k of [1, 3, 5]) put(i, t, 'motes', { k: 'glints', x: X + BASINS[k].x, y: BASINS[k].y, z: Z + BASINS[k].z, rx: BASINS[k].rx * 0.8, rz: BASINS[k].rz * 0.8, h: 1.2, n: 16 }); for (const k of [2, 4, 6]) put(i, t, 'motes', { k: 'fireflies', x: X + BASINS[k].x, y: BASINS[k].y + 0.3, z: Z + BASINS[k].z, rx: BASINS[k].rx, rz: BASINS[k].rz, h: 4, n: 26 });
    LAMPS.forEach(([x, z, y], k) => t.lamp(X + x, y + 0.42, Z + z, { c: [0.5, 0.27, 0.1], r: k % 2 ? 5 : 8, size: 0.42, day: 0 }));
    // the view from the beach up the stair stays free
    for (let k = 0; k < 6; k++) t.keep(X + 1, Z - 76 - k * 5, 6.5);
    // ── landmarks for treasure maps, paths ──
    t.riddle('the sleeping pearl', X, Z - 72, 6); t.riddle('the eye of the spring', X - 6, Z + 37, 5); t.riddle('the wheel that plays', X + 13, Z - 8, 4); t.riddle("the gardener's hut", X - 29, Z + 13, 5);
    t.trail(...PATH.map((p): [number, number] => [p[0], p[1]])); t.trail([-31, -84], [-18, -82], [-6, -79], [0.6, -75.5]); t.trail([2, -76], [12, -80], [20, -86], [20.2, -101]); t.trail([-22, 10], [-28, 13]); t.trail([14, 34], [20, 33], [24, 30], [30, 24], [31, 10], [29, 2], [21, -1]); t.trail([22, -5], [31, -10], [33, -20], [31, -32], [23, -38]); t.trail([20, -41], [22, -52], [24, -64], [24, -76], [21, -84]); t.trail([26, 30], [38, 42], [42, 54], [37, 64]);
  },
};
/** Which way each sluice points (0 is right), and how many in a row from the top are right. */
export const waysOf = (m: Record<string, number>) => SLUICES.map((_, n) => m[KEY + 's' + n] ?? 1);
export const reached = (w: number[]) => { let n = 0; while (n < w.length && w[n] === 0) n++; return n; };
