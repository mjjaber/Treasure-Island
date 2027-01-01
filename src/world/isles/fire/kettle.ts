import { Rng } from '../../../core/rng';
import type { Isle, Tools } from '../../isle';
import { box, cyl, Island } from '../../world';
import { pile, put } from '../stuff';
import { along, from, inBox, into, mix, P2, P3, road, sm, Span, walkway } from './ground';

// ── the plan of Kettle Isle: everything in metres from the middle, used by the ground, the places and the picture ──
/** Which way the broken side of the crater looks. */ const GAP = 2.88;
/** The lava: lake in the crater, lip, fall, and the river down to the sea [x, z, surface]. */
export const LAKE = { r: 13.6, y: 30.5 }, LEDGE = 33;
export const RIVER: P3[] = [[-11, 3, 30.5], [-20, 5.4, 30.4], [-28, 7.6, 30.2], [-31.5, 8.8, 29.4], [-34, 9.8, 21.5], [-41, 13.5, 19.6], [-50, 18.5, 16.4], [-60, 22.5, 12.6], [-69, 24, 9.8], [-80, 28, 6.4], [-94, 35, 3.5], [-108, 41, 1.9], [-121, 45.5, 0.7], [-131, 49, -0.5]];
const BED: P3[] = RIVER.map((q) => [q[0], q[1], q[2] - 1]);
/** The forge: a hall cut into the flank. Its mouth, its turn, half width and length, and the height of its floor. */
export const FORGE = { x: -51.5, z: 43.5, yaw: -0.873, w: 9.5, l: 25, y: 11 };
/** The middle of the vault in its side wall (right, forward). */
export const VAULT = { r: 13.6, f: 9.5 };
export const inForge = (r: number, f: number) => from(FORGE.x, FORGE.z, FORGE.yaw, r, f);
/** The way up: from the organ past the river to the gap in the rim. */
export const CLIMB: P3[] = [[-79, -18, 6.4], [-70, -6, 9.4], [-62, 2, 12.4], [-53, 3, 16.6], [-46, -3, 21], [-38, -5.5, 26.2], [-30, -2.5, 31.2], [-25, -1, LEDGE], [-20, -3, LEDGE]];
/** The ramp inside the crater, from the ledge to the rim. */
export const RAMP: P3[] = Array.from({ length: 15 }, (_, k) => { const u = k / 14, a = 3.5 + u * 2.95; return [Math.cos(a) * 21.8, Math.sin(a) * 21.8, mix(LEDGE, 53.6, Math.pow(u, 1.05))]; });
/** The warm pools, from the top one down [x, z, radius, height]. */
export const TEA: [number, number, number, number][] = [[-10, 72, 8, 11.6], [-16, 82, 8, 8.9], [-5, 91, 8.5, 6.3], [-17, 99, 7.5, 4]];

/** The bridges of black glass over the river. */
export const BRIDGES = [{ a: [-71.5, 15.4, 12.4], b: [-67, 32.4, 11.2], w: 2.6, up: 1.7 }, { a: [-22.6, -0.6, LEDGE], b: [-18.8, 11.6, LEDGE], w: 2.4, up: 0.9 }];
export const spanY = (b: (typeof BRIDGES)[number], u: number) => mix(b.a[2], b.b[2], u) + b.up * (1 - Math.pow(Math.abs(2 * u - 1), 2.2)) + 0.12;


const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function shape(x: number, z: number, h: number): number {
  const d = Math.hypot(x, z), a = Math.atan2(z, x);
  if (d < 97) {
    const gap = Math.exp(-((wrap(a - GAP) / 0.6) ** 2)), rim = 51 + 6.5 * Math.sin(a * 2 + 1.1) + 3.5 * Math.sin(a * 3 + 2.4) + 2 * Math.sin(a * 7 + 0.5);
    const u = Math.max(0, 1 - Math.max(0, d - 26) / 68), gul = Math.sin(a * 11 + Math.sin(d * 0.09) * 1.4) * 0.6 + Math.sin(a * 19 + d * 0.05) * 0.4; let c = 4 + (rim - 4) * Math.pow(u, 1.55) + gul * 3.4 * sm(0.04, 0.4, u) * sm(1, 0.72, u);
    const v = d < 30 ? LEDGE : along(x, z, BED).y + 1.6 + Math.abs(wrap(a - GAP)) * 7; c = mix(c, Math.max(4, v), gap);
    c = mix(LEDGE, c, sm(19.5, 27, d)); h = mix(c, h, sm(86, 97, d));
  }
  h = road(x, z, h, CLIMB, 1.7, 3); if (d < 30) h = road(x, z, h, RAMP, 1.5, 1.6);
  const r = along(x, z, BED), w = 2.6 + sm(-60, -125, x) * 2.4; if (r.d < w + 4 && x > -128) h = Math.min(h, mix(r.y, Math.max(h, r.y), sm(w, w + 3, r.d)));
  if (d < 19) h = mix(28.6, h, sm(LAKE.r - 0.5, LAKE.r + 1.6, d));
  for (const b of BRIDGES.slice(0, 1)) for (const [e, o] of [[b.a, b.b], [b.b, b.a]]) { const l = Math.hypot(e[0] - o[0], e[1] - o[1]), px = e[0] + ((e[0] - o[0]) / l) * 2.2, pz = e[1] + ((e[1] - o[1]) / l) * 2.2, q = Math.hypot(x - px, z - pz); if (q < 8) h = mix(e[2], h, sm(2.2, 8, q)); }
  // the hall of the forge, and the yard in front of it
  const [fr, ff] = into(FORGE.x, FORGE.z, FORGE.yaw, x, z), q = inBox(fr, ff - FORGE.l / 2, FORGE.w, FORGE.l / 2); if (q < 2.4 && ff > -1) h = mix(FORGE.y, h, sm(0, 2.2, q)); const yard = inBox(fr, ff + 7.5, FORGE.w + 1.5, 8); if (yard < 9 && ff <= 1) h = mix(FORGE.y, h, sm(0, 9, yard));
  const cell = inBox(fr - VAULT.r + 1, ff - VAULT.f, 3.4, 2); if (cell < 2) h = mix(FORGE.y, h, sm(0, 1.8, cell));
  for (const [cx, cz, cr, cy] of TEA) { const e = Math.hypot(x - cx, z - cz); if (e < cr + 4) h = h < cy ? mix(cy, h, sm(cr - 1.4, cr + 0.9, e)) : mix(cy, h, sm(cr, cr + 2.6, e)); }
  return h;
}

/** Basalt pipes of the organ: six-sided columns in close rows, tallest in the middle [x, z, radius, height]. */
export const ORGAN = { x: -86, z: -48, yaw: -2.19 };
export const PIPES: [number, number, number, number][] = (() => { const L: [number, number, number, number][] = [], r = 0.94, w = r * 1.76; for (let row = 0; row < 5; row++) for (let k = -9; k <= 9; k++) { const a = (k + (row % 2) * 0.5) * w, f = row * r * 1.53 + a * a * 0.018, q = Math.sin(k * 12.9 + row * 78.2) * 43758.5, n = q - Math.floor(q), bell = Math.exp(-((a + 1.5) ** 2) / 70), h = (1.4 + 12.5 * bell) * (0.42 + row * 0.17) * (0.84 + 0.3 * n); if (Math.abs(k) > 7 && n < 0.45) continue; const [x, z] = from(ORGAN.x, ORGAN.z, ORGAN.yaw, a, f); L.push([x, z, r, h]); } return L; })();
/** The five low pipes one can step on. */
export const KEYS: P2[] = [-4.4, -2.2, 0, 2.2, 4.4].map((a) => from(ORGAN.x, ORGAN.z, ORGAN.yaw, a, -3.6 + a * a * 0.05));
/** What the organ plays at night, over and over. */
export const TUNE = [1, 3, 2, 4, 0];
/** The crag the spouting pots throw you onto. */
export const PERCH = { x: 66, z: 56, h: 9.4 };
export const CRAG: [number, number, number, number][] = (() => { const L: [number, number, number, number][] = [], r = 0.9; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const x = (a + (b & 1) * 0.5) * r * 1.76, z = b * r * 1.53, d = Math.hypot(x * 0.9, z), q = Math.sin(a * 41.3 + b * 17.7) * 9631.7, n = q - Math.floor(q); if (d > 5.6 || Math.hypot(PERCH.x + x - 61.4, PERCH.z + z - 54.4) < 2.3) continue; L.push([PERCH.x + x, PERCH.z + z, r, d < 3.1 ? PERCH.h : PERCH.h * Math.pow(Math.max(0, 1 - (d - 3.1) / 3.4), 0.8) * (0.5 + 0.6 * n)]); } return L; })();
/** The links of the great chain, from the rim to the sea [x, z]. */
export const CHAIN: P2[] = Array.from({ length: 27 }, (_, k) => { const d = 31 + k * 3.45; return [d, 6 + Math.sin(k * 0.24) * 5 + k * 0.42]; });
/** The kettle: its middle hangs over the crater. */
export const POT = { y: 43.5, floor: 47.2, rim: 54.2, r: 8.6 };
/** The rope bridge from the end of the ramp to the kettle's rim. */
export const GANGWAY: Span = (() => { const e = RAMP[RAMP.length - 1], q = Math.hypot(e[0], e[1]), d = (POT.r - 0.3) / q; return { a: [e[0] * 0.93, e[1] * 0.93, e[2] + 0.05], b: [e[0] * d, e[1] * d, POT.rim - 0.5], sag: 0.9, w: 1.4 }; })();
/** Feet of the three legs of the tripod [x, z], and its top. */
export const LEGS: P2[] = [1.75, 3.9, 5.75].map((a) => [Math.cos(a) * 30, Math.sin(a) * 30]); export const TOP = 84;
export const SLUICES = [-3.4, 0, 3.4], MOULDS: P2[] = [[-6.2, 13.6], [0, 13], [6.2, 13.6]];

/** The slope where the smiths rolled everything that came out wrong: a bell on its side, a wheel, a sword, a fork [x, z, yaw]. */
export const SCRAP = { bell: [31, -97, 0.35], cog: [16.5, -90, 0.95], sword: [37.5, -86, 0.4], fork: [10.5, -98, -0.5], nails: [24.5, -87.5, 0.2], shoe: [20.6, -87.6, 1.1] } as const;
/** Stumps of basalt along the path around the mountain [x, z, r, h]. */
export const STUMPS: [number, number, number, number][] = (() => { const R = new Rng(67), L: [number, number, number, number][] = []; for (const [x, z, n] of [[-57, -94, 6], [-27, -109, 4], [63, -93, 6], [94, -51, 5], [103, -12, 4], [104, 63, 6], [41, 101, 5]]) for (let k = 0; k < n; k++) { const a = k * 2.4 + R.range(-0.3, 0.3), d = k ? 1.55 * Math.sqrt(k) + 0.25 : 0; L.push([x + Math.cos(a) * d, z + Math.sin(a) * d, R.range(0.78, 0.95), Math.max(0.35, R.range(1.5, 3.1) * (1 - k * 0.14))]); } return L; })();

const K = 'Kettle Isle/';
function build(i: Island, t: Tools) {
  const W = (x: number, z: number): P2 => [i.x + x, i.z + z], H = (x: number, z: number) => i.height(i.x + x, i.z + z), F = (r: number, f: number): P2 => { const q = inForge(r, f); return W(q[0], q[1]); }, fy = FORGE.y, yaw = FORGE.yaw;
  // ── lava, and the heat of it ──
  put(i, t, 'lava', { x: i.x, y: LAKE.y, z: i.z, r: LAKE.r, speed: 0.12, crust: 0.42 }); t.zone({ k: 'heat', x: i.x, z: i.z, r: LAKE.r + 0.2, y0: 20, y1: LAKE.y + 0.15, p: 16 });
  const river = (a: number, b: number, w: number) => { const P = RIVER.slice(a, b); for (let k = 1; k < P.length; k++) { const p = P[k - 1], q = P[k], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.6); for (let j = 0; j < n; j++) { const u = j / n, y = mix(p[2], q[2], u); if (y < 0) continue; t.zone({ k: 'heat', x: i.x + mix(p[0], q[0], u), z: i.z + mix(p[1], q[1], u), r: w / 2, y0: y - 3, y1: y + 0.12, p: 16 }); } } };
  river(0, 8, 4.4); river(7, 14, 6.6); t.trail(...RIVER.map((q): P2 => [q[0], q[1]])); t.noise('lava', i.x, LAKE.y, i.z, 60, 1); t.noise('lava', i.x - 70, 10, i.z + 25, 40, 0.8); for (const k of [3, 6, 8, 10]) t.lamp(i.x + RIVER[k][0], RIVER[k][2] + 1.4, i.z + RIVER[k][1], { c: [0.75, 0.22, 0.05], r: 14, size: 0, day: 0.05 });
  // where it meets the sea
  const [hx, hz] = W(-126, 47); for (let k = 0; k < 3; k++) put(i, t, 'steam', { x: hx - 2 + k * 3, y: 0, z: hz - 3 + k * 3.4, r: 2.6, h: 15 - k * 3, n: 12, dense: 0.88, col: 0xf1e9e4, seed: 5 + k }); t.noise('hiss', hx, 1, hz, 45, 1.1); put(i, t, 'motes', { k: 'ash', x: hx + 8, y: 0.5, z: hz, rx: 9, rz: 8, h: 7, n: 40 });
  t.sight('hiss', 'The Hiss', 'Here the mountain walks into the sea. Neither of them will give way.', i.x - 117, i.z + 36, 12);

  // ── the organ of basalt ──
  for (const [x, z, r, h] of PIPES) { const [a, b] = W(x, z), y = H(x, z); t.solid(cyl(a, b, y - 1, y + h, r * 0.93)); } { const [ox, oz] = W(ORGAN.x, ORGAN.z); t.keep(ox, oz, 13); t.noise('wind', ox, 8, oz, 34, 0.5); t.noise('hum', ox, 4, oz, 26, 0.4); for (const [r, f, h, k] of [[-3.5, -4.5, 1.1, 1], [3.5, -4.5, 1.1, 1], [0, -3, 6, 0.7]]) { const [c, d] = from(ORGAN.x, ORGAN.z, ORGAN.yaw, r, f), [e, g] = W(c, d); t.lamp(e, H(c, d) + h, g, { c: [0.95 * k, 0.4 * k, 0.12 * k], r: 11, size: 0, day: 0.02 }); } }
  KEYS.forEach(([x, z], k) => { const [a, b] = W(x, z), y = H(x, z); t.solid(cyl(a, b, y - 1, y + 0.34, 0.8)); t.keep(a, b, 1.4); t.spot({ x: a, z: b, y: y + 0.34, r: 1.15, label: ['Lowest pipe', 'Low pipe', 'Middle pipe', 'High pipe', 'Highest pipe'][k], icon: 'use', deed: 'kettlepipe', n: k }); put(i, t, 'steam', { x: a, z: b, y: y + 0.4, r: 0.35, h: 3, n: 3, dense: 0.35, every: 15, lasts: 1.1, at: 15 - TUNE.indexOf(k) * 1.3 }); });
  { const [a, b] = from(ORGAN.x, ORGAN.z, ORGAN.yaw, 0, -9), [x, z] = W(a, b); t.sight('organ', 'The Stone Organ', 'Steam plays it after dark. Always the same five notes, and never a wrong one.', x, z, 9); t.riddle('the stone organ', x, z, 5); const [c, d] = from(ORGAN.x, ORGAN.z, ORGAN.yaw, -8.6, -4.6), [e, f] = W(c, d); put(i, t, 'plaque', { x: e, z: f, yaw: ORGAN.yaw - 2.7, s: 1.15, glow: 0xff9a3c }); t.spot({ x: e, z: f, r: 2, label: 'Read the first tablet', icon: 'read', deed: 'kettletablet', n: 0 }); }
  const song = from(ORGAN.x, ORGAN.z, ORGAN.yaw, 6.5, -5), [sx, sz] = W(song[0], song[1]); t.secret('relic', sx, sz);

  // ── the way up, and the black bridges ──
  t.trail([-112, -22], [-96, -24], ...CLIMB.map((q): P2 => [q[0], q[1]])); t.trail([-78, -17], [-74, 4], [-71, 15]); for (const [x, z] of CLIMB) t.keep(i.x + x, i.z + z, 2.4);
  for (const b of BRIDGES) { const n = 9; for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, x = mix(b.a[0], b.b[0], u), z = mix(b.a[1], b.b[1], u), y = spanY(b, u); t.solid(box(i.x + x, i.z + z, y - 0.7, y, b.w / 2, Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) / n / 2 + 0.1, Math.atan2(-(b.b[0] - b.a[0]), -(b.b[1] - b.a[1])))); } t.keep(i.x + b.a[0], i.z + b.a[1], 3); t.keep(i.x + b.b[0], i.z + b.b[1], 3); }
  t.trail([-67, 32], [-63, 40], [-57, 48]);

  // ── the forge ──
  for (let f = -14; f < 26; f += 5) for (let r = -8; r <= 8; r += 5.3) { const [x, z] = F(r, f); t.keep(x, z, 4.5); } for (let r = -7; r <= 7; r += 3.5) t.trail(...[-15, -8, 0, 8, 16, 23].map((f): P2 => inForge(r, f)));
  const B = (r: number, f: number, y0: number, y1: number, hw: number, hd: number, turn = 0) => { const [x, z] = F(r, f); t.solid(box(x, z, fy + y0, fy + y1, hw, hd, yaw + turn)); }, C = (r: number, f: number, y0: number, y1: number, q: number) => { const [x, z] = F(r, f); t.solid(cyl(x, z, fy + y0, fy + y1, q)); };
  B(0, 25.6, -1, 16, 8.6, 1.9); B(-4.9, 22.6, -1, 5, 2.4, 1.6); B(4.9, 22.6, -1, 5, 2.4, 1.6); B(0, 23.4, -1, 1.1, 3, 1.2); // the face, its moustache and its lip
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) C(s * 8.3, 1.5 + k * 6.2, -1, 13, 0.95);
  // the anvil on its steps
  B(0, 4.5, -1, 0.36, 5.4, 2.9); B(0, 4.5, -1, 0.72, 4.5, 2.2); B(0, 4.5, 0, 2.3, 1.7, 1.0); B(0, 4.5, 2.3, 4.1, 3.2, 1.35); B(4.0, 4.5, 2.9, 4.1, 1.0, 0.75); for (let k = 0; k < 8; k++) B(-4.2 - (7 - k) * 0.55, 4.9 + (k % 2) * 0.1, -1, 0.5 * (k + 1), 0.55, 0.9);
  { const [x, z] = F(0, 4.5); t.sight('anvil', 'The Long Anvil', 'Scarred by hammers no arm could lift. It is still warm.', x, z, 3.6, fy + 4.1); const [a, b] = F(0, -9); t.sight('forge', 'The Old Forge', 'The smiths went home one evening and did not say where home was.', a, b, 10); t.riddle('the forge yard', a, b, 6); t.noise('fire', ...at3(F(0, 21), fy + 2), 26, 1.1); t.noise('hum', ...at3(F(0, 12), fy + 2), 24, 0.4); }
  // bellows, sluices, moulds, quench
  for (const s of [-1, 1]) { B(s * 6.9, 18.2, 0, 1.9, 1.1, 1.9, s * 0.2); const [x, z] = F(s * 6.2, 15.4); t.spot({ x, z, r: 1.7, label: s < 0 ? 'Work the left bellows' : 'Work the right bellows', icon: 'use', deed: 'kettlebellows', n: s < 0 ? 0 : 1 }); }
  B(0, 20.2, -1, 0.5, 3.6, 0.7); SLUICES.forEach((r, k) => { B(r, 18.9, 0, 1.15, 0.5, 0.28); const [x, z] = F(r, 17.7); t.spot({ x, z, r: 1.25, label: ['Open the wave gate', 'Open the moon gate', 'Open the star gate'][k], icon: 'use', deed: 'kettlesluice', n: k }); });
  for (const [r, f] of MOULDS) B(r, f, -1, 0.3, 1.5, 1.1); { B(-8.1, 9.6, -1, 1.5, 1.2, 1.5); const [x, z] = F(-6.4, 9.6); t.spot({ x, z, r: 1.6, label: 'Pull the water chain', icon: 'use', deed: 'kettlequench' }); }
  for (const [r, f, s] of [[-6.6, 0.4, 1.3], [6.6, 0.4, 1.3]]) { const [x, z] = F(r, f); put(i, t, 'fire', { k: 'brazier', x, z, y: fy, s }); }
  { const [x, z] = F(0, 20.8); t.lamp(x, fy + 3.4, z, { c: [1.7, 0.62, 0.16], r: 26, size: 0, day: 0.35 }); { const [c, d] = F(0, 9); t.lamp(c, fy + 6.5, d, { c: [0.8, 0.3, 0.1], r: 17, size: 0, day: 0.2 }); } put(i, t, 'motes', { k: 'embers', x, y: fy + 0.5, z, rx: 6, rz: 5, h: 12, n: 70, size: 0.02 }); }
  // the vault
  { const [x, z] = F(9.9, VAULT.f), [a, b] = F(VAULT.r, VAULT.f); put(i, t, 'door', { x, z, y: fy, yaw: yaw + Math.PI / 2, w: 2.5, h: 3.1, key: K + 'vault', glyph: 0xff8a3a }); t.secret('chest3', a, b, fy); for (const s of [-1, 1]) B(9.9, VAULT.f + s * 2.1, -1, 4.6, 0.6, 0.9); B(9.9, VAULT.f, 3.1, 5, 0.6, 2.9); B(13.6, VAULT.f, 3.9, 5.6, 3.9, 3.6); t.lamp(a, fy + 2.8, b, { c: [0.5, 0.26, 0.08], r: 7, size: 0, day: 0.6 }); }

  // ── the crater and the kettle ──
  for (const q of RAMP) t.keep(i.x + q[0], i.z + q[1], 2); t.trail(...RAMP.map((q): P2 => [q[0], q[1]])); t.trail(...Array.from({ length: 22 }, (_, k): P2 => [Math.cos(k * 0.3) * 17, Math.sin(k * 0.3) * 17]));
  { const [x, z] = W(-4, -17); t.sight('lid', 'Under the Lid', 'Somebody hung a kettle over a volcano. One has to admire the plan.', x, z, 7, LEDGE); const [a, b] = W(9.5, -14.6); put(i, t, 'plaque', { x: a, z: b, y: H(9.5, -14.6), yaw: 2.56, s: 1.15, glow: 0xff9a3c }); t.spot({ x: a, z: b, r: 2, label: 'Read the third tablet', icon: 'read', deed: 'kettletablet', n: 2 }); }
  for (const [x, z] of LEGS) { const [a, b] = W(x, z), y = H(x, z); t.solid(cyl(a, b, y - 2, y + 4, 1.5)); t.keep(a, b, 4); }
  walkway(i, t, GANGWAY);
  // inside: a floor of old slag, walls, a landing at the rim and steps down
  t.solid(cyl(i.x, i.z, POT.floor - 2, POT.floor, POT.r - 0.6)); const a0 = Math.atan2(RAMP[RAMP.length - 1][1], RAMP[RAMP.length - 1][0]); for (let k = 0; k < 20; k++) { const a = a0 + ((k + 0.5) / 20) * Math.PI * 2, o = k === 0 || k === 19; t.solid(box(i.x + Math.cos(a) * POT.r, i.z + Math.sin(a) * POT.r, POT.y + 2, o ? POT.rim - 0.5 : POT.rim + 0.1, 0.45, 1.45, -a)); }
  for (let k = 0; k < 20; k++) { const a = a0 + 0.16 + k * 0.155, y = POT.rim - 0.5 - (k + 1) * 0.32; if (y < POT.floor) break; t.solid(box(i.x + Math.cos(a) * (POT.r - 1.25), i.z + Math.sin(a) * (POT.r - 1.25), y - 0.25, y, 0.85, 0.72, -a)); } t.solid(box(i.x + Math.cos(a0) * (POT.r - 1.2), i.z + Math.sin(a0) * (POT.r - 1.2), POT.rim - 0.8, POT.rim - 0.5, 0.95, 1.1, -a0));
  t.sight('kettle', 'The Kettle', 'Round walls, warm floor, no draughts. Somebody has been living in here.', i.x, i.z, 5.5, POT.floor); t.spot({ x: i.x - 1, z: i.z + 1.2, y: POT.floor, r: 1.9, label: 'Taste the soup', icon: 'use', deed: 'kettlesoup' }); put(i, t, 'fire', { k: 'camp', x: i.x - 1, y: POT.floor, z: i.z + 1.2, s: 0.9 }); put(i, t, 'junk', { k: 'bedroll', x: i.x - 4.2, y: POT.floor, z: i.z - 2.6, yaw: 0.9 }); put(i, t, 'junk', { k: 'chair', x: i.x + 1.4, y: POT.floor, z: i.z + 0.6, yaw: 1.3 }); put(i, t, 'motes', { k: 'embers', x: i.x, y: LAKE.y, z: i.z, rx: 11, h: 26, n: 90, size: 0.035 });

  // ── warm pools ──
  TEA.forEach(([x, z, r, y], k) => { const [a, b] = W(x, z), R = r - 1.5; put(i, t, 'pool', { x: a, z: b, y: y + 0.28, r: R, tint: k % 2 ? 0x49c6bc : 0x5ad0d6, depth: 0.8, glow: 0.35 }); t.keep(a, b, r + 2.4); for (let j = 0; j < 16; j++) { const q = (j / 16) * Math.PI * 2; t.solid(box(a + Math.sin(q) * (r - 0.75), b + Math.cos(q) * (r - 0.75), y - 2, y + 0.4, (r - 0.75) * 0.2, 0.72, q)); } t.zone({ k: 'heal', x: a, z: b, r: R, y0: y - 1, y1: y + 1.4, p: 7 }); for (let j = 0; j < 2; j++) put(i, t, 'steam', { x: a + Math.cos(k + j * 2.6) * R * 0.5, y: y + 0.3, z: b + Math.sin(k + j * 2.6) * R * 0.5, r: R * 0.4, h: 3.6, n: 5, dense: 0.3, seed: k * 3 + j + 1 }); });
  { const [x, z] = W(-5, 84); t.sight('tea', 'The Tea Steps', 'Four pools, each a little cooler than the last. Aches come out like stains.', x, z, 11); t.riddle('the tea steps', i.x + 6, i.z + 84, 5); const [a, b] = W(-26.5, 91); put(i, t, 'plaque', { x: a, z: b, yaw: -1.3, s: 1.15, glow: 0xff9a3c }); t.spot({ x: a, z: b, r: 2, label: 'Read the second tablet', icon: 'read', deed: 'kettletablet', n: 1 }); const [c, d] = W(-16, 76.4); t.spot({ x: c, z: d, r: 1.8, label: 'Sit in the warm water', icon: 'use', deed: 'rest' }); t.trail([8, 104], [6, 92], [6, 80], [2, 74]); }

  // ── pots that jump ──
  for (const [x, z, r, h] of CRAG) { const [a, b] = W(x, z), y = H(PERCH.x, PERCH.z); t.solid(cyl(a, b, y - 3, y + h, r * 0.95)); } t.keep(i.x + PERCH.x, i.z + PERCH.z, 9);
  ([[61.4, 54.4, 13, 11, 0], [60, 65.5, 7, 14, 4], [72.5, 47, 9, 17, 9]] as const).forEach(([x, z, h, every, at], k) => { const [a, b] = W(x, z), y = H(x, z); put(i, t, 'pool', { x: a, z: b, y: y + 0.16, r: 1.9, tint: 0x6fcfc4, depth: 0.7, rim: 0.34, glow: 0.2 }); put(i, t, 'geyser', { x: a, z: b, y: y + 0.1, h, r: 1, every, lasts: 4, at, lift: 9 }); t.keep(a, b, 4); if (!k) t.spot({ x: a - 3.2, z: b + 1.8, r: 1.7, label: 'Read the small sign', icon: 'read', deed: 'kettlepots' }); }); { const [x, z] = W(58.2, 56.2); put(i, t, 'junk', { k: 'sign', x, z, yaw: 2.4 }); }
  { const y = H(PERCH.x, PERCH.z) + PERCH.h, [x, z] = W(PERCH.x, PERCH.z); t.sight('perch', 'The Whistler’s Seat', 'The jumping pots bring you up. Going down is your own affair.', x, z, 3.2, y); put(i, t, 'junk', { k: 'chair', x: x + 0.8, z: z - 0.6, y, yaw: 2.3 }); t.spot({ x: x + 0.8, z: z - 0.6, y, r: 1.6, label: 'Sit and look', icon: 'use', deed: 'kettleperch' }); put(i, t, 'junk', { k: 'lantern', x: x - 1, z: z + 0.9, y }); t.lamp(x - 1, y + 0.4, z + 0.9, { size: 0.5, r: 8 }); t.secret('pearl', x - 0.6, z - 1.2, y); t.riddle('the jumping pots', i.x + 62, i.z + 70, 5); }

  // ── the great chain ──
  CHAIN.forEach(([x, z], k) => { const [a, b] = W(x, z), y = H(x, z), n = CHAIN[Math.min(CHAIN.length - 1, k + 1)], l = CHAIN[Math.max(0, k - 1)], w = Math.atan2(-(n[0] - l[0]), -(n[1] - l[1])); t.solid(box(a, b, y - 1, y + (k % 2 ? 1.5 : 0.55), k % 2 ? 0.4 : 1.3, 1.9, w)); t.keep(a, b, 2.3); });
  { const [x, z] = W(119, 20); t.sight('chain', 'The Long Pull', 'Each link weighs more than your ship. They hauled the kettle up by hand.', x, z, 9); put(i, t, 'rock', pile({ x: x + 5, z: z - 5, r: 3, h: 1.6, seed: 4 })); }
  // ── what the smiths would rather forget, and a path all around the mountain ──
  { const [bx, bz, byaw] = SCRAP.bell, by = H(bx, bz), B2 = (r: number, f: number, y0: number, y1: number, hw: number, hd: number) => { const q = from(bx, bz, byaw, r, f), [x, z] = W(q[0], q[1]); t.solid(box(x, z, by + y0, by + y1, hw, hd, byaw)); }; for (const e of [-1, 1]) { B2(e * 2.45, 0.2, -1, 3.1, 0.35, 2.7); B2(e * 2.95, 2.5, -1, 3.0, 0.3, 0.5); } B2(0, 0.2, 3.5, 4.0, 2.2, 2.7); B2(0, -2.5, -1, 3.6, 2.2, 0.4);
    const q = from(bx, bz, byaw, 0.3, -0.6), [qx, qz] = W(q[0], q[1]); t.spot({ x: qx, z: qz, r: 1.7, label: 'Knock on the bell', icon: 'hand', deed: 'kettledunk' }); t.noise('hum', qx, by + 1.4, qz, 9, 0.5); put(i, t, 'junk', { k: 'lantern', x: qx + 0.9, z: qz + 1.1 }); t.lamp(qx + 0.9, H(q[0], q[1]) + 0.5, qz + 1.1, { size: 0.5, r: 7 }); for (let k = -3; k < 7; k += 2) { const c = from(bx, bz, byaw, 0, k); t.keep(i.x + c[0], i.z + c[1], 3.2); } for (const r of [-1.5, 0, 1.5]) t.trail(...[-1.6, 1, 4].map((f): P2 => from(bx, bz, byaw, r, f))); t.trail(...[4, 7].map((f): P2 => from(bx, bz, byaw, 0, f)));
    const [cx, cz, cyaw] = SCRAP.cog, cy = H(cx, cz), [cgx, cgz] = W(cx, cz); for (const [hw, top] of [[1.5, 4.9], [2.7, 4.0], [3.6, 2.6]]) t.solid(box(cgx, cgz, cy - 1, cy + top, hw, 0.5, cyaw)); t.keep(cgx, cgz, 4.6); for (const [x, z] of [SCRAP.sword, SCRAP.fork]) { const [a, c] = W(x, z), y = H(x, z); t.solid(cyl(a, c, y - 1, y + 4, 0.55)); t.keep(a, c, 2.6); } { const [a, c] = W(SCRAP.nails[0], SCRAP.nails[1]); t.solid(cyl(a, c, H(SCRAP.nails[0], SCRAP.nails[1]) - 1, H(SCRAP.nails[0], SCRAP.nails[1]) + 0.5, 1.1)); t.keep(a, c, 2.4); }
    const [sx, sz] = W(22, -95); t.sight('scrap', 'The Smiths’ Regrets', 'Everything that came out wrong was rolled down here and never mentioned again.', sx, sz, 9); t.spot({ x: i.x + 18.5, z: i.z - 98.6, r: 2, label: 'Read the tags', icon: 'read', deed: 'kettletags' }); t.noise('wind', sx, 6, sz, 26, 0.4);
    t.trail([10, -119], [15, -106], [21, -96], [28, -91]); t.trail([-88, -66], [-74, -80], [-54, -88], [-30, -102], [0, -107], [15, -106]); t.trail([21, -96], [40, -94], [60, -86], [80, -70], [90, -48], [99, -22], [110, 4]); t.trail([112, 27], [99, 60], [84, 72], [66, 76], [44, 92], [24, 101], [8, 104]);
    for (const e of [-1, 1]) { const q = from(18.5, -98.6, 2.7, e * 1.15, 0), [a, c] = W(q[0], q[1]); t.solid(cyl(a, c, H(q[0], q[1]) - 1, H(q[0], q[1]) + 1.7, 0.12)); } t.keep(i.x + 18.5, i.z - 98.6, 2.4);
    for (const [x, z, r, h] of STUMPS) { const [a, c] = W(x, z), y = H(x, z); t.solid(cyl(a, c, y - 1, y + h, r * 0.93)); t.keep(a, c, r + 1.2); }
    ([[-40, -98], [47, -86], [88, -60], [106, 42], [56, 88], [-8, -110]] as P2[]).forEach(([x, z], k) => { const [a, c] = W(x, z), y = H(x, z); put(i, t, 'steam', { x: a, z: c, y: y - 0.1, r: 0.55, h: 3.4 + (k % 3), n: 4, dense: 0.4, seed: 40 + k }); t.noise('hiss', a, y + 0.5, c, 12, 0.35); t.keep(a, c, 1.6); }); }
  // broken lava at the coast, for a rugged edge
  for (const [x, z, h, s] of [[-116, 60, 3.4, 3], [-112, 24, 2.6, 7], [58, -99, 4, 11], [-20, -128, 3.2, 13]]) { const [a, b] = W(x, z); put(i, t, 'rock', pile({ x: a, z: b, r: 4, h, n: 8, seed: s, cell: 0.6, moss: 0.15 })); }
}
const at3 = (p: P2, y: number): P3 => [p[0], y, p[1]];
export const KETTLE: Isle = {
  line: 'Smoke, soot and a smell of soup.',
  shape, build,
  pal: { sand: 0x5a5256, sandWet: 0x332e33, grass: 0x8c7a52, grass2: 0x5f5642, rock: 0x5b4b48, rock2: 0x2c262c },
  woods: { palms: 10, trees: 40, giants: 0, kinds: [['pine', 4], ['cypress', 2], ['tree', 1]], lush: 0.36, tropic: 0.1, high: 12 },
  plume: 58,
  mood: { haze: 1.35, fog: [0xc08a6a, 0.5], fogNight: [0x5a2a1c, 0.45], sun: 0xffeede, sky: 0xffe9dc, calls: [['kettlerumble', 2.2], ['gull', 1.5], ['kettledrip', 4]], callsNight: [['kettlerumble', 3], ['kettledrip', 5], ['owl', 1]] },
};
