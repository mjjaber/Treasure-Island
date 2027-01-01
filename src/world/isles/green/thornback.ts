import { lerp, smooth, TAU } from '../../../core/math';
import { noise2 } from '../../../core/rng';
import { box, cyl, Island } from '../../world';
import { carve, Isle, level } from '../../isle';
import { blob, cave, P3, pile, put } from '../stuff';
import { along, Flight, flight, framed, giant, Horn, hornAt, hornSolid, ledge, Line, road, Rungs, rungs, Span, spanSolid } from './lay';

/**
 * Thornback: a beast of stone asleep in a jungle. Its back is the ridge that runs from the tail in the north to the head on the south-east beach,
 * with the thorns on it. East of the back lies the temple of the three drums, south of that a waterfall with a cave behind it, and a walk from
 * tree to tree that climbs onto the back. Places are metres from the middle of the island.
 */
export const SPINE: Line = [[12, -134, -1], [3, -112, 5], [-11, -84, 15], [-21, -56, 24], [-24, -28, 31], [-21, 0, 35], [-13, 26, 33], [5, 50, 27], [28, 67, 19], [50, 77, 12], [68, 85, 6]];
/** The thorns on its back: where along the spine (metres from the middle), how high, how thick. */
export const THORNS: Horn[] = ([
  [17, -149, 3.4, 0.8, 0.5], [13, -137, 5.5, 1.15, 0.5], [6, -121, 7.5, 1.5, 0.46], [-1, -104, 9.5, 1.9, 0.44], [-9, -88, 12, 2.3, 0.42], [-17, -69, 14, 2.6, 0.44], [-22, -49, 17, 3, 0.4], [-25, -26, 19.5, 3.4, 0.42], [-21, 1, 21, 4, 0.36], [-15.5, 21, 18.5, 3.3, 0.42],
  [-3, 39, 15, 2.8, 0.44], [14, 57, 12, 2.3, 0.42], [30, 68.5, 9, 1.8, 0.44], [44, 75, 6.5, 1.35, 0.46], [56, 80, 4.4, 0.95, 0.5],
] as const).map(([x, z, h, r, lean], k) => { const q = along(SPINE, x, z), n = Math.min(SPINE.length - 1, Math.max(1, Math.ceil(q.u * (SPINE.length - 1)))), a = SPINE[n], b = SPINE[n - 1]; return { x, z, h, r, lean, yaw: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) + [0.3, -0.24, 0.12, -0.34, 0.2][k % 5], seed: k * 7 + 3, cut: k === 6 ? 0.34 : 0, ...(k === 8 ? { lean: 0.2 } : {}) }; });
/** Which one is hollow. */
export const HOLLOW = 8;
/** Two that stand on the beach and cross over the path, and one that fell long ago and is a bridge now. */
export const GATE: Horn[] = [{ x: 95, z: -3.5, h: 13, r: 2, yaw: Math.PI + 0.25, lean: 0.62, seed: 91 }, { x: 93, z: 12.5, h: 11.5, r: 1.75, yaw: -0.2, lean: 0.6, seed: 92 }];
export const FALLEN: P3[] = [[57.5, 0, 15], [58.2, 2.2, 19], [59, 2.75, 23], [59.8, 2.5, 27], [60.4, 1.5, 31], [60.8, 0.2, 34.5]];
/** The temple: its middle, the height of its court, and its front (east). Tiers: half depth, half width, bottom, top, how far back. */
export const TEMPLE = { x: 34, z: -12, y: 10, yaw: -Math.PI / 2 };
export const TIERS: [number, number, number, number, number][] = [[11, 12, 0, 3, 0], [8, 8.5, 3, 6.6, 0], [5, 5.5, 6.6, 9.6, -1.5]];
export const ROOM = { f0: -3.5, f1: 6.4, r: 4.2, y: 3, h: 3.25 };
/** The drums, in the temple's own metres (right, forward), and their size. */
export const DRUMS: [number, number, number][] = [[-3.4, 19.2, 1.3], [3.4, 19.2, 1.02], [0, 23.4, 0.78]];
export const CAVE: [number, number, number][] = [[27, 25, 9.1], [16, 25, 9.4], [7, 18.5, 9.9]];
export const STREAM: P3[] = [[40, 9, 29], [51, 7.9, 27.5], [62, 6.5, 26], [75, 4.6, 24], [88, 2.7, 22], [102, 0.7, 20], [113, 0, 18]];
/** Trees one can live in: place, size, and how high the boards are. */
export const TREES: { x: number; z: number; s: number; y: number }[] = [{ x: 52, z: 45, s: 1.5, y: 16 }, { x: 36, z: 52, s: 1.55, y: 20 }, { x: 20, z: 46, s: 1.35, y: 24 }];
/** Pitcher plants that throw you up: place, strength, size. */
export const PITCHERS: [number, number, number, number][] = [[49.5, -25.5, 12, 1], [60, 48, 18, 1.2], [26, 34.5, 17, 1.15], [50, 62, 15.5, 1.1], [45, 58, 14, 0.9], [41, 62.5, 16.5, 1.2]];
/** Giant mushrooms in the hollow: place, height, width of the cap. */
export const CAPS: [number, number, number, number][] = [[37, -70, 5.2, 3.1], [42.5, -64, 3.4, 2.4], [32, -64.5, 2.2, 1.9], [34.5, -60, 1.15, 1.45], [44.5, -71, 2.4, 1.7], [30, -72, 3.6, 2.1], [39.5, -58.5, 1.5, 1.2]];
/** Where the eggs lie: the nest (x, z, radius) and each egg: place, height, thickness, open. */
export const NEST: [number, number, number] = [-66, 14, 5.2];
export const EGGS: [number, number, number, number, boolean][] = [[-67.8, 11.6, 2.5, 0.95, false], [-64.2, 12, 2.1, 0.82, false], [-68.3, 15.6, 2.2, 0.86, true], [-63.9, 16.4, 1.8, 0.7, false]];
/** The hollow thorn in the world: its foot, the height of the boards near its top, and its middle up there. */
export const hollowAt = (i: Island) => { const q = THORNS[HOLLOW], x = i.x + q.x, z = i.z + q.z, y = i.height(x, z), c = hornAt({ ...q, x, z, y: y - 0.6 }, 9.6 / q.h); return { x, y, z, e: y + 9, cx: c[0], cz: c[2], r: c[3] }; };
/** The stairs of the temple: the worn one in front, and two small ones from step to step. */
export const flights = (i: Island): Flight[] => { const F = framed(i.x + TEMPLE.x, TEMPLE.y, i.z + TEMPLE.z, TEMPLE.yaw); return ([[0, 15.6, 0, 11, 4.2, -1], [9.45, 4, 3, 13, 1.7, -1], [-6.5, -5.6, 6.6, 11, 1.7, 1]] as const).map(([r, f, u, n, w, d]) => { const p = F(r, u, f); return { x: p[0], y: p[1], z: p[2], yaw: d * TEMPLE.yaw, n, w, rise: 0.276, run: 0.42 }; }); };
/** The rope bridges from tree to tree and onto the back of the beast. */
export const spans = (i: Island): Span[] => { const [A, B, C] = TREES, D = { x: 8, z: 51, y: i.height(i.x + 8, i.z + 51) + 0.05 }, e = (a: typeof D, b: typeof D, d: number): P3 => { const l = Math.hypot(b.x - a.x, b.z - a.z); return [i.x + a.x + ((b.x - a.x) / l) * d, a.y, i.z + a.z + ((b.z - a.z) / l) * d]; }; return [[A, B], [B, C], [C, D]].map(([a, b], k) => ({ a: e(a, b, 2.45), b: e(b, a, b === D ? 0 : 2.45), w: 1.15, sag: 0.8, seed: k + 3 })); };
/** Ladders: up the first tree, and out of the cave through the hole in its roof. */
export const ladders = (i: Island): Rungs[] => { const A = TREES[0], a = Math.atan2(A.z - 40, A.x - 62), x = A.x - Math.cos(a) * 2.98, z = A.z - Math.sin(a) * 2.98, y = i.height(i.x + x, i.z + z), g = i.height(i.x + 7.2, i.z + 18.4); return [{ x: i.x + x, y, z: i.z + z, yaw: Math.atan2(-(A.x - x), -(A.z - z)), h: A.y - y }, { x: i.x + 7.2, y: g, z: i.z + 18.4, yaw: 2.3, h: 6.3, rope: true }]; };
/** Ground of the paths from the beach: in through the gate, down to the head, and out in the north. */
const WAY: Line = [[116, 7, 0.2], [103, 5.5, 2], [94, 4.5, 3.1], [84, 3, 4.9], [76, -4, 6.8], [68, -10, 9], [60, -12, 10]], DOWN: Line = [[62, 62, 8.4], [67, 70, 7], [75, 78, 4.6], [84, 84, 2.6], [90, 89, 1.5]], NORTH: Line = [[34, -76, 7], [31, -86, 5.8], [26, -96, 3.8], [21, -108, 1.9], [19, -118, 0.6]];
const DOOR = 'Thornback/door';

export const THORNBACK: Isle = {
  line: 'Something large lies down here. The jungle has agreed not to wake it.',
  pal: { sand: 0xe0c794, sandWet: 0xb39468, grass: 0x6f9c48, grass2: 0x33703f, rock: 0x7d7a80, rock2: 0x4b4853 },
  woods: { palms: 42, trees: 140, giants: 12, kinds: [['tree', 7], ['palm', 1], ['palmB', 1]], lush: 1.9, tropic: 1, high: 99 },
  mood: { haze: 1.2, fog: [0xa6c79c, 0.32], fogNight: [0x16383c, 0.45], sun: 0xfff0cf, sky: 0xe4f6e2, calls: [['parrot', 9], ['whoop', 2.6], ['warble', 8], ['chirp', 14], ['clicker', 5], ['frog', 2]], callsNight: [['snore', 2.4], ['frog', 11], ['clicker', 12], ['owl', 2], ['whoop', 0.5]] },
  shape(x, z, h) {
    const c = smooth(1.2, 6.5, h), e = along(SPINE, x, z), n = noise2(x * 0.03 + 4, z * 0.03, 11), base = 6 + 5.5 * n + 1.1 * noise2(x * 0.11, z * 0.11, 5), w = e.side > 0 ? 30 : 21;
    let y = base; if (h < 1.2) y = h; else if (e.h > base) y = base + (e.h - base) * (1 - smooth(3.5, 3.5 + w * (0.82 + 0.3 * n), e.d)); y += 1.6 * (noise2(x * 0.09, z * 0.09, 21) - 0.5) * smooth(9, 16, y); y = lerp(h, y, c); if (x > 55) { y = road(x, z, y, WAY, 3.2, 9); y = road(x, z, y, DOWN, 2.4, 8); } else if (z < -74) y = road(x, z, y, NORTH, 2.2, 7);
    y = level(x, z, y, 34, -12, 15, 10, 7); y = level(x, z, y, 56, -12, 9, 10, 9); y = level(x, z, y, 9, 23, 14, 16, 5); y = level(x, z, y, 38, -66, 10, 6.6, 9); y = level(x, z, y, 47, 60, 7, 8.6, 7); y = level(x, z, y, 52, 46, 4, 8, 6); y = level(x, z, y, NEST[0], NEST[1], 6, 9.4, 9); y = level(x, z, y, 35, 27, 6.5, 9, 4);
    y = carve(x, z, y, STREAM.map((p) => [p[0], p[2], Math.max(-0.6, p[1] - 0.7)]), 1.3, 3.4); y = carve(x, z, y, CAVE, 2.6, 2); return level(x, z, y, 35.5, 26.5, 4.2, 8.1, 2.4);
  },
  build(i, t) {
    const X = i.x, Z = i.z, H = (x: number, z: number) => i.height(X + x, Z + z), w = (p: P3): P3 => [X + p[0], p[1], Z + p[2]], F = framed(X + TEMPLE.x, TEMPLE.y, Z + TEMPLE.z, TEMPLE.yaw), back = -TEMPLE.yaw, tb = (r: number, f: number, y0: number, y1: number, hr: number, hf: number) => { const q = F(r, 0, f); t.solid(box(q[0], q[2], TEMPLE.y + y0, TEMPLE.y + y1, hr, hf, TEMPLE.yaw)); };
    // ── the thorns ──
    THORNS.forEach((p, k) => { const q = { ...p, x: X + p.x, z: Z + p.z, y: H(p.x, p.z) - 0.6 }; t.keep(q.x, q.z, p.r * 1.5); if (k !== HOLLOW) hornSolid(t, q); });
    for (const p of GATE) { const q = { ...p, x: X + p.x, z: Z + p.z, y: H(p.x, p.z) - 0.5 }; hornSolid(t, q); t.keep(q.x, q.z, 3); }
    // ── the temple ──
    const Y = TEMPLE.y; t.keep(X + TEMPLE.x, Z + TEMPLE.z, 15); t.keep(X + 56, Z - 12, 9);
    { const [a, b, c] = TIERS; tb(0, a[4], -2, a[3], a[1], a[0]); const q = ROOM; tb(0, (q.f0 - b[0]) / 2, b[2], b[3], b[1], (q.f0 + b[0]) / 2); for (const s of [-1, 1]) { tb((s * (q.r + b[1])) / 2, (q.f0 + b[0]) / 2, b[2], b[3], (b[1] - q.r) / 2, (b[0] - q.f0) / 2); tb((s * (1 + q.r)) / 2, (q.f1 + b[0]) / 2, b[2], b[3], (q.r - 1) / 2, (b[0] - q.f1) / 2); } tb(0, (q.f0 + b[0]) / 2, b[2] + q.h, b[3], q.r, (b[0] - q.f0) / 2); tb(0, (q.f1 + b[0]) / 2, b[2] + 2.6, b[3], 1, (b[0] - q.f1) / 2); tb(0, c[4], c[2], c[3], c[1], c[0]); for (const s of [-1, 1]) for (const f of [-4.2, 1.2]) { const p = F(s * 3.1, 0, f); t.solid(cyl(p[0], p[2], Y + c[3], Y + c[3] + 2.9, 0.42)); } tb(0, c[4], c[3] + 2.9, c[3] + 4, 3.9, 3.6); }
    for (const q of flights(i)) flight(t, q);
    { const p = F(0, 3, 7.3); put(i, t, 'door', { x: p[0], y: p[1], z: p[2], yaw: TEMPLE.yaw, w: 2, h: 2.62, t: 0.5, key: DOOR, glyph: 0xffb45a }); }
    for (const s of [-1, 1]) { const p = F(s * 2.9, 0, 16.6); put(i, t, 'fire', { k: 'brazier', x: p[0], y: p[1], z: p[2], s: 1 }); t.solid(box(...((q) => [q[0], q[2]] as [number, number])(F(s * 2.75, 0, 13.2)), Y - 1, Y + 1.9, 0.65, 2, TEMPLE.yaw)); put(i, t, 'fire', { k: 'wall', x: F(s * 4.05, 0, 2)[0], y: Y + 4.4, z: F(s * 4.05, 0, 2)[2], yaw: TEMPLE.yaw + s * Math.PI / 2, s: 0.9, col: 0xffb060 }); }
    { const c = F(0, 0, 20.4); put(i, t, 'floor', { x: c[0], y: Y + 0.06, z: c[2], w: 11.5, d: 11.5, round: true, worn: 0.5, moss: 0.5, slab: 1.5 }); }
    DRUMS.forEach(([r, f, s], n) => { const p = F(r, 0, f); t.solid(cyl(p[0], p[2], Y - 1, Y + 1.15 * s, 1.02 * s)); t.keep(p[0], p[2], 2); t.spot({ x: p[0], z: p[2], y: Y + 0.3, r: 3.3, label: ['Strike the toad drum', 'Strike the monkey drum', 'Strike the bird drum'][n], icon: 'hand', deed: 'thorndrum', n }); });
    { const p = F(5.6, 0, 15.2); put(i, t, 'plaque', { x: p[0], y: p[1], z: p[2], yaw: TEMPLE.yaw + 0.35, s: 1.05 }); const q = F(5.6, 0, 16.4); t.spot({ x: q[0], z: q[2], r: 1.9, label: 'Read the stone', icon: 'map', deed: 'thornread', n: 0 }); }
    { const a = F(0, 3, -1.6), c = F(0, 3, 0.6); t.secret('chest4', a[0], a[2], a[1]); t.sight('painted', 'The Painted Room', 'Forty people and one very large animal, all dancing. Then only the people.', c[0], c[2], 3.6, c[1]); const m = F(-2.6, 3, 1); t.spot({ x: m[0], y: m[1], z: m[2], r: 2, label: 'Look at the paintings', icon: 'map', deed: 'thornread', n: 3 }); put(i, t, 'fire', { k: 'candles', x: F(2.9, 0, -2.4)[0], y: Y + 3, z: F(2.9, 0, -2.4)[2], n: 5, r: 0.4 }); put(i, t, 'motes', { k: 'dust', x: c[0], y: Y + 3, z: c[2], rx: 3, rz: 3, h: 3 }); }
    { const c = F(0, 0, 21); t.sight('drums', 'The House of Three Drums', 'The steps are worn hollow in the middle. A great many people were in a hurry once.', c[0], c[2], 9); }
    { const p = F(0, 9.6, -1.5); t.sight('crown', 'The Top Step', 'From up here the hills have a spine. Best not to think about it.', p[0], p[2], 3.4, p[1]); }
    for (const [r, f, h] of [[-11.5, 10.5, 2.6], [11.5, 10.5, 1.5]] as const) { const p = F(r, 3, f); put(i, t, 'column', { x: p[0], y: p[1], z: p[2], h, r: 0.36, broken: 0.1, moss: 0.6 }); }
    // ── waterfall, cave behind it, pools and stream ──
    put(i, t, 'rock', { ...cave({ line: CAVE.map(([x, z, f]): P3 => [X + x, Z + z, f]), r: 2.7, h: 4.1, thick: 1.7, sky: 0.97, seed: 5 }), moss: 0.85, cell: 0.62 });
    const top = H(-9.5, 27); put(i, t, 'pool', { x: X - 11, y: H(-11, 27) + 0.12, z: Z + 27, r: 1.7, depth: 0.5, tint: 0x3f9d92 });
    put(i, t, 'fall', { path: [w([-9.4, top + 0.1, 27]), w([-7.9, top - 1.4, 27]), w([-5.6, 23, 26.8]), w([-4.4, 16.4, 26.6])], w: 2.3, mist: 1, far: true });
    put(i, t, 'pool', { x: X - 1, y: 16.1, z: Z + 26.5, edge: blob(4.2, 3.2, 3), depth: 0.9, splash: [X - 4, Z + 26.6, 1.5], rim: 0.85, tint: 0x3f9d92 }); put(i, t, 'stream', { path: [w([2.6, 16.1, 26.4]), w([9, 16.05, 27]), w([17, 15.95, 25.6]), w([27.6, 15.75, 25])], w: 2.2, speed: 1.6, depth: 0.4 });
    put(i, t, 'fall', { path: [w([27.4, 15.75, 25]), w([28.9, 15.3, 25]), w([30, 12.4, 25.1]), w([30.5, 8.95, 25.2])], w: 3.2, mist: 1.5, far: true }); put(i, t, 'pool', { x: X + 35.5, y: 8.95, z: Z + 26.6, edge: blob(6.2, 5.4, 9), depth: 1.1, splash: [X + 30.8, Z + 25.2, 2], rim: 1, tint: 0x3aa596 }); put(i, t, 'stream', { path: STREAM.map(w), w: 2.6, speed: 1.2, depth: 0.5 });
    put(i, t, 'life', { k: 'koi', x: X + 36.5, y: 8.95, z: Z + 27.6, r: 3.4, n: 5 }); put(i, t, 'life', { k: 'frog', x: X + 39, z: Z + 33, r: 2.4, n: 2 });
    t.sight('curtain', 'Behind the Wet Curtain', 'Somebody painted in here, by lamplight, with the front door always running.', X + 15, Z + 24.5, 4.5, 9.4); t.spot({ x: X + 12.6, z: Z + 23.4, y: 9.6, r: 2.6, label: 'Look at the wall', icon: 'map', deed: 'thornread', n: 1 }); put(i, t, 'fire', { k: 'candles', x: X + 11.6, z: Z + 24.6, n: 4, r: 0.3 }); put(i, t, 'crystal', { x: X + 6.2, z: Z + 16.2, h: 1.1, n: 6, r: 0.7, col: 0x6fd9c0, glow: 0.7 }); put(i, t, 'junk', { k: 'bedroll', x: X + 9, z: Z + 21.4, yaw: 1.1 });
    put(i, t, 'vines', { a: w([26.6, 14.1, 21.2]), b: w([27, 13.6, 23]), len: 3.2, n: 7 }); put(i, t, 'vines', { a: w([27, 13.6, 27]), b: w([26.4, 14.2, 29.2]), len: 3.4, n: 7 });
    for (let k = 0; k < 7; k++) { const u = k / 6, x = lerp(47.5, 49.5, u) + (k % 2) * 0.25, z = lerp(25, 31.2, u), y = lerp(8.35, 8.1, u); t.solid(cyl(X + x, Z + z, y - 1.4, y + 0.12, 0.5)); }
    // ── the fallen thorn over the stream ──
    { const y0 = H(57.5, 15), y1 = H(60.8, 34.5), P = FALLEN.map((p, k): P3 => w([p[0], lerp(y0, y1, k / 5) + p[1], p[2]])); ledge(t, P, 0.85, 1.6); t.keep(X + 58.5, Z + 24, 3); }
    // ── from tree to tree ──
    for (const q of TREES) { giant(i, t, X + q.x, Z + q.z, q.s); t.solid(cyl(X + q.x, Z + q.z, q.y - 0.3, q.y, 2.6)); }
    const B = TREES[1]; for (const q of spans(i)) spanSolid(t, q); for (const q of ladders(i)) rungs(t, q);
    t.sight('upstairs', 'The Upstairs Neighbour', 'A hammock, a kettle and a doormat, eleven metres up. The mat says WIPE THEM.', X + B.x, Z + B.z, 3.4, B.y); t.spot({ x: X + B.x + 1.2, y: B.y, z: Z + B.z + 1.5, r: 1.5, label: 'Read the carved bark', icon: 'map', deed: 'thornread', n: 2 }); t.spot({ x: X + B.x - 1.4, y: B.y, z: Z + B.z - 1.3, r: 1.5, label: 'Put your feet up', icon: 'heart', deed: 'rest', n: 0 }); t.lamp(X + B.x + 0.6, B.y + 2.1, Z + B.z + 1.8, { c: [0.6, 0.36, 0.14], r: 9, size: 0.8, day: 0.04 }); put(i, t, 'junk', { k: 'jars', x: X + B.x + 0.4, y: B.y, z: Z + B.z - 1.9, n: 3, s: 0.7 });
    // ── pitcher plants ──
    for (const [x, z, p, s] of PITCHERS) { const y = H(x, z); t.zone({ k: 'bounce', x: X + x, z: Z + z, r: 0.95 * s, y0: y - 0.6, y1: y + 1, p }); t.keep(X + x, Z + z, 1.9); }
    t.sight('belch', 'The Belching Garden', 'Plants that eat flies and spit out pirates. You are the wrong size of snack.', X + 46, Z + 60.5, 6.5);
    // ── the hollow thorn: in at the back, up inside, out at the hole ──
    { const { x, y, z, e, cx, cz } = hollowAt(i); t.keep(x, z, 6.5); for (let a = 0; a < 12; a++) { const g = ((a + 0.5) / 12) * TAU; if (Math.cos(g) < -0.9) continue; t.solid(box(x + Math.cos(g) * 3.35, z + Math.sin(g) * 3.35, y - 1, y + 3, 0.95, 0.5, Math.PI / 2 - g)); }
      t.zone({ k: 'lift', x: (x + cx) / 2 - 0.3, z: (z + cz) / 2, r: 1.15, y0: y - 1, y1: e + 1.3, p: 3.4 }); t.solid(box(cx + 1.75, cz, e - 0.3, e, 1.25, 1.1)); t.solid(box(cx + 4.1, cz, e - 0.3, e, 1.3, 1.5)); t.solid(box(cx - 2.1, cz, e - 1.5, e + 4, 0.4, 2.2), box(cx, cz + 1.95, e - 1.5, e + 4, 2.3, 0.4), box(cx, cz - 1.95, e - 1.5, e + 4, 2.3, 0.4));
      t.sight('hollow', 'The Hollow Thorn', 'A chair, a spyglass, and a view of every ship that thinks nobody is watching.', cx + 4, cz, 2.6, e); t.spot({ x: cx + 4.6, y: e, z: cz - 0.8, r: 1.6, label: 'Look through the glass', icon: 'map', deed: 'thornglass' }); put(i, t, 'junk', { k: 'chair', x: cx + 3.9, y: e, z: cz + 0.75, yaw: -Math.PI / 2 - 0.3, s: 0.9 }); t.lamp(cx + 5.1, e + 1.5, cz + 1.3, { c: [0.6, 0.36, 0.14], r: 10, size: 0.9, day: 0.05 }); put(i, t, 'fire', { k: 'candles', x: x - 1.6, z: z - 1.7, n: 3, r: 0.25 }); }
    // ── the clutch ──
    for (const [ex, ez, h, r, open] of EGGS) { const y = H(ex, ez); t.solid(cyl(X + ex, Z + ez, y - 1, y + h * (open ? 0.42 : 0.86), r * 0.9)); } t.keep(X + NEST[0], Z + NEST[1], NEST[2] + 1.5); t.sight('clutch', 'The Clutch', 'Four eggs of stone, as tall as you. One is open, from the inside.', X + NEST[0], Z + NEST[1], 5.5); t.spot({ x: X + NEST[0], z: Z + NEST[1], r: 2.6, label: 'Knock on an egg', icon: 'hand', deed: 'thornegg' }); t.lamp(X + NEST[0], H(NEST[0], NEST[1]) + 1, Z + NEST[1], { c: [0.5, 0.3, 0.1], r: 8, size: 0, day: 0.02 });
    // ── the mushroom hollow ──
    for (const [x, z, h, r] of CAPS) { const y = H(x, z); t.solid(cyl(X + x, Z + z, y - 1, y + h * 0.9, 0.16 * r + 0.14)); t.solid(cyl(X + x, Z + z, y + h - 0.35, y + h, r * 0.86)); t.keep(X + x, Z + z, r + 0.4); } t.lamp(X + 37.5, H(37.5, -66) + 1.6, Z - 66, { c: [0.16, 0.5, 0.46], r: 12, size: 0, day: 0.03 }); t.lamp(X + 42, H(42, -62) + 1.4, Z - 61, { c: [0.3, 0.3, 0.6], r: 8, size: 0, day: 0.02 });
    t.sight('lantern', 'The Lantern Hollow', 'Mushrooms with the lights on. Come back after dark, they try harder.', X + 38, Z - 65, 7); t.spot({ x: X + 36.6, z: Z - 62.5, r: 2.4, label: 'Tap a mushroom', icon: 'hand', deed: 'thorncap' }); put(i, t, 'motes', { k: 'spores', x: X + 38, z: Z - 65, rx: 9, rz: 8, h: 5, n: 90 }); put(i, t, 'junk', { k: 'basket', x: X + 34, z: Z - 57.6, s: 1 });
    // ── the head ──
    const hx = X + 76, hz = Z + 90, hy = Math.max(0.3, H(76, 90)); t.keep(hx, hz, 12); for (const [a, b, r, y] of [[-7.5, -4.5, 4.4, 6.4], [-2.5, -2, 3.9, 6], [2.5, 0.8, 3.4, 4.6], [7, 3, 2.9, 3.3], [10.2, 4.8, 2.2, 2.3]] as const) t.solid(cyl(hx + a, hz + b, hy - 2, hy + y, r));
    { t.sight('sleeper', 'The Sleeper', 'A snout, a brow and one shut eye, all of it stone. The breath is warm, though.', X + 86, Z + 88, 9, Math.max(0, H(86, 88))); t.spot({ x: X + 88, z: Z + 91.5, y: Math.max(0, H(88, 91.5)), r: 4, label: 'Tickle its nose', icon: 'hand', deed: 'thornnose', hold: 0.8 }); t.secret('nightpearl', X + 91, Z + 90); }
    // ── the gate on the beach ──
    t.sight('crossed', 'The Crossed Thorns', 'Two claws of stone over one small path. The path goes in. So do you.', X + 94, Z + 5, 7.5); put(i, t, 'cloth', { k: 'flags', a: w([95.2, H(95, -3) + 5.6, -0.6]), b: w([93.4, H(93, 12) + 5.3, 9.9]), cols: [0xc9a24a, 0x3f7f78, 0xb5573f], torn: 0.6, sag: 1.2, n: 11 });
    put(i, t, 'junk', { k: 'boat', x: X + 109, z: Z - 9, yaw: 0.9 }); put(i, t, 'junk', { k: 'sign', x: X + 101.5, z: Z + 8.6, yaw: -Math.PI / 2 + 0.3 }); t.spot({ x: X + 102.2, z: Z + 8.6, r: 1.8, label: 'Read the sign', icon: 'map', deed: 'thornread', n: 4 });
    // ── along the way ──
    put(i, t, 'rock', { ...pile({ x: X + 72, y: H(72, -14), z: Z - 14, r: 3, h: 2.6, seed: 3 }), moss: 0.9, cell: 0.55 }); put(i, t, 'rock', { ...pile({ x: X + 47, y: H(47, 12), z: Z + 12, r: 2.4, h: 2, seed: 8 }), moss: 0.9, cell: 0.5 });
    put(i, t, 'column', { x: X + 66, z: Z - 4, h: 4.4, r: 0.4, broken: 0.3, fallen: true, moss: 0.75 });
    put(i, t, 'life', { k: 'bird', x: X + 62, z: Z - 6, r: 3.5, n: 5, col: 0xd8503a }); put(i, t, 'life', { k: 'bird', x: X + 20, y: H(20, 60) + 0.1, z: Z + 60, r: 3, n: 3, col: 0x3f8fc0 }); put(i, t, 'life', { k: 'butterfly', x: X + 44, z: Z + 22, r: 7, n: 6 }); put(i, t, 'life', { k: 'butterfly', x: X + 48, z: Z + 60, r: 5, n: 4, col: 0xe8a030 }); put(i, t, 'life', { k: 'lizard', x: X + 60, z: Z - 12, r: 6, n: 2 });
    for (const [x, z, r] of [[56, -14, 12], [44, 30, 10], [50, 50, 10], [-16, 6, 10]] as const) put(i, t, 'motes', { k: 'fireflies', x: X + x, z: Z + z, y: H(x, z) + 0.3, rx: r, rz: r, h: 4, n: 36 });
    // ── landmarks for treasure maps ──
    t.riddle('the crossed thorns', X + 94, Z + 5, 5); t.riddle('the sleeping head', X + 80, Z + 88, 8); t.riddle('the bird drum', F(0, 0, 23.4)[0], F(0, 0, 23.4)[2], 4); t.riddle('the lantern mushrooms', X + 38, Z - 65, 7);
    // ── paths ──
    t.trail([113, 7], [103, 5.5], [94, 4.5], [84, 3], [76, -4], [68, -10], [61, -12]); t.trail([58, -7], [55, 4], [57, 14]); t.trail([55, 6], [46, 17], [39, 21]); t.trail([61, 35], [59, 42], [62, 50], [60, 60], [66, 70], [74, 78], [84, 84], [89, 88]); t.trail([60, 58], [52, 60], [45, 60]); t.trail([57, -17], [56, -30], [48, -46], [40, -58], [37, -66], [33, -80], [25, -96], [20, -112]); t.trail([-26, 2], [-40, 6], [-52, 10], [-61, 13.5]); t.trail([-68, 18], [-80, 22], [-96, 26]); t.trail([8, 51], [-4, 45], [-11, 33], [-18, 18], [-27, 6], [-28, -8], [-28, -26], [-25, -40], [-25, -52], [-20, -62], [-15, -74], [-2, -84], [14, -82], [30, -76]);
  },
};
