import { bell, bump, egg, fbm, mix, noise, Sdf, smax, smin, smooth } from '../kit';
import type { Part } from '../part';
import { around, flat, sixWays } from '../unwrap';
import { angle, gathers, later, rays, turnTo } from '../cloth';
import { armBind, J, limb } from '../body';
import { stripes, worn } from './clothes';
import { handSkin } from './hand';

const S = J.sho, PI = Math.PI;
/** Charts of every sleeve: rolled off the arm (slit where the arm touches the body), and the shoulder seen from above. */
export const sleeveCharts = (r = 6, top = 139) => [around([S[0], 115, S[2]], r, 255, { where: (_x, y) => y < top }), flat([0.35, 1, 0], [0, 0, -1], { where: (_x, y) => y > top - 3 }), flat([1, 0.3, 0], [0, 1, 0], { where: (_x, y) => y > top - 2 }), ...sixWays({ scale: 0.7 })];
/** An arm in a sleeve: rows [height, half width, half depth, towards the outside, backwards], closed by a shoulder that sits flush with the trunk. `k`: thickness over the shirt. */
export const sleeveForm = (rows: number[][], k = 0): Sdf => { const t = limb([...rows.map(([y, a, b, x = 0, z = 0]) => [y, a, b, S[0] + x, S[2] + z]), [136, 5.2 + k, 6.1 + k, S[0] - 1.0, S[2]], [141, 4.6 + k, 5.4 + k, S[0] - 1.5, S[2] + 0.1], [145 + k * 0.6, 2.4 + k, 3.4 + k, S[0] - 2.4, S[2] + 0.3]]), /* a little larger than the shoulder it is sewn to, so that the seam is a clean line */ cap = egg([S[0] - 1.1, 139.8, S[2] + 0.1], [5.8 + k, 6.0 + k, 6.1 + k * 0.8]),
    /* the line from the neck to the tip of the shoulder goes on over the sleeve: a cap that rises above it looks like a ball stuck on */ ax = 8, ay = 143.8, bx = S[0] - 1.6, by = 140.6, l = Math.hypot(bx - ax, by - ay), nx = (ay - by) / l, ny = (bx - ax) / l, r = 4.35 + k * 0.85;
  return (x, y, z) => { const d = smin(t(x, y, z), cap(x, y, z), 2.5); return y > 134 ? smax(d, (x - ax) * nx + (y - ay) * ny - r, 3.5) : d; }; };
/** Folds of a sleeve that has been bent for years: a stack in the crook of the elbow, and long ones running out from the armpit and the elbow. */
export const bent = (o: [number, number, number], a: number, y: number, k = 1) => { const in_ = 0.5 + 0.5 * Math.cos(a - 0.3); o[1] += 0.07 * k * bell(y - 111, 5) * mix(0.1, 1.5, in_); rays(o, a, y, [4.5, 139], 6, 30, 0.13 * k); rays(o, a, y, [0.2, 112], 6, 17, 0.12 * k); };

// ───────── long linen sleeve, gathered at the shoulder and into a cuff ─────────
const fullIn = sleeveForm([[84, 3.6, 4.1], [87.5, 3.9, 4.3], [90, 4.6, 4.9], [93.5, 5.7, 6.1, 0.1, 0.2], [98, 6.0, 6.5, 0.2, 0.3], [104, 5.6, 6.1, 0.1, 0.3], [112, 5.4, 6.0, 0, 0.2], [122, 5.3, 6.1, -0.2], [130, 5.3, 6.3, -0.6]]);
const fullFolds = later(() => ({ on: fullIn, c: () => [S[0], S[2]], y0: 88, y1: 143, grid: [1.25, 0.45], seed: 4, fine: 0.25, sag: 0.006,
  more: (o, a, y) => { o[0] = 0.02 + 0.05 * smooth(104, 91, y) + 0.05 * smooth(124, 139, y); o[1] = 0.05 * bell(y - 95.5, 4); bent(o, a, y); rays(o, a, y, [3.4, 90], 6, 20, 0.1); },
  free: (_a, y) => 1.3 * smooth(88.2, 92.5, y) * smooth(144, 139, y) }));
const cuffF: Sdf = (() => { const c = limb([[80, 3.65, 4.25, S[0], S[2]], [84.5, 3.7, 4.25, S[0], S[2]], [90, 4.0, 4.45, S[0], S[2]]]); return (x, y, z) => { const e = c(x, y, z), a = angle(x - S[0], z - S[2]), slit = Math.abs(turnTo(a, 2.2)) * 3.7; return smax(smax(e - 0.42 - 0.08 * (fbm(x, y, z, 2) - 0.5) + 0.1 * bump(y - 83.7, 0.28) + 0.1 * bump(y - 88.1, 0.28), Math.abs(y - 85.9 - 0.25 * Math.sin(a)) - 2.75, 0.25), -Math.max(slit - 0.12 - 0.12 * (88 - y), y - 88), 0.15); }; })();
const pleats = (x: number, y: number, z: number) => { const a = angle(x - S[0], z - S[2]); return (y < 106 ? gathers(a, y - 88.6, 15, 12, 0.3, 2) : 0) + (y > 126 ? gathers(a, 143.5 - y, 12, 13, 0.3, 5) * smooth(-0.3, 0.3, x - S[0] + 3) : 0); };
const sleeveOf = (form: Sdf, folds: (x: number, y: number, z: number) => number, end: number, cuff: Sdf, k: number): Sdf => (x, y, z) => { const q = form(x, y, z); let d = q; if (Math.abs(q) < 3) d = q - folds(x, y, z); d = smax(d, end - y, 0.5); return smin(d, cuff(x, y, z), k); };
const cufflink = egg([S[0] + 3.3, 85.9, S[2] + 3.4], [0.55, 0.55, 0.55]);
export function sleeveFull(): Part { const P: Part = {
  name: 'sleeve.full', mirror: true, hull: sleeveOf(fullIn, fullFolds.calm, 87.6, cuffF, 0.3), depth: 0.8, lo: [9, 82, -9], hi: [28, 148, 11], cell: 0.2, close: 2200, tris: [600, 200, 50], texel: 7.4, fine: 2, slots: ['shirt', 'thread', 'extra1', 'dark'], near: [handSkin],
  layers: [{ f: sleeveOf(fullIn, (x, y, z) => fullFolds.at(x, y, z) + pleats(x, y, z), 87.6, cuffF, 0.12), paint: (o, x, y, z) => { worn(o, x, y, z, 0.4, 0.1); o.gloss = 0.1; o.c = y > 88.6 ? stripes(x, y, z) : 0; o.b = 0.5 * bump(y - 83.9, 0.2); o.shade *= (1 - 0.18 * fullFolds.deep(x, y, z)) * (1 - 0.22 * smooth(88, 83, y) * fbm(x, y, z, 3)) * (1 - 0.14 * bell(y - 111, 6) * smooth(0, 4, z - S[2])); } }, { f: cufflink, paint: (o) => { o.d = 0.4; o.shade = 1.2; o.gloss = 0.5; } }],
  keep: (x, y, z) => fullIn(x, y, z) > -1.4 && (fullIn(x, y, z) > -0.5 || y < 90), bind: (x, y) => armBind(x, y), focus: (_x, y) => (y > 104 && y < 121 ? 1.4 : 1), charts: sleeveCharts() };
  // the cuff ends at the wrist and leaves the hand free: everything near it is moved up a little
  const up = (y: number) => y - 2.4 * smooth(105, 93, y), lift = (f: Sdf): Sdf => (x, y, z) => f(x, up(y), z), keep = P.keep!; return { ...P, hull: lift(P.hull!), layers: P.layers.map((l) => ({ f: lift(l.f), paint: l.paint && ((o, x, y, z, n) => l.paint!(o, x, up(y), z, n)) })), keep: (x, y, z) => keep(x, up(y), z) }; }

// ───────── rolled up above the elbow's crook: bare forearms ─────────
const rollIn = sleeveForm([[96, 4.9, 5.1], [100, 5.1, 5.35], [106, 5.5, 5.9, 0.1, 0.2], [112, 5.45, 6.0, 0, 0.2], [122, 5.3, 6.1, -0.2], [130, 5.3, 6.3, -0.6]]);
const rollFolds = later(() => ({ on: rollIn, c: () => [S[0], S[2]], y0: 99, y1: 143, grid: [1.15, 0.42], seed: 21, fine: 0.3, sag: 0.006,
  more: (o, a, y) => { o[0] = 0.02 + 0.07 * smooth(109, 103, y) + 0.05 * smooth(124, 139, y); o[1] = 0.05 * bell(y - 107, 4); bent(o, a, y, 1.2); rays(o, a, y, [3.1, 103], 6, 16, 0.12); },
  free: (_a, y) => 1.3 * smooth(101, 104.5, y) * smooth(144, 139, y) }));
/** Three turns of a rolled-up sleeve, not quite level, each bulging over the next. */
const roll: Sdf = (() => { const c = limb([[95, 4.95, 5.2, S[0], S[2]], [110, 5.45, 5.75, S[0], S[2]]]); return (x, y, z) => { const a = angle(x - S[0], z - S[2]), e = c(x, y, z); if (Math.abs(e) > 4) return e; const t = y + 0.07 * (z - S[2]) + 0.45 * (noise(x * 0.3, 2, z * 0.3) - 0.5), w = fbm(x * 0.5, y * 0.3, z * 0.5, 2) - 0.5, r = 0.13 * Math.sin(a * 8 + 3 * noise(Math.sin(a) * 2, Math.cos(a) * 2, y * 0.15)) * noise(Math.cos(a) * 3, Math.sin(a) * 3, 7); return smin(smin(smax(e - 0.7 - 0.5 * w - r, Math.abs(t - 100.9) - 1.6, 0.8), smax(e - 1.25 - 0.6 * w - r, Math.abs(t - 102.3) - 1.5, 0.8), 0.1), smax(e - 1.0 - 0.4 * w - r, Math.abs(t - 104.0) - 1.1, 0.8), 0.1); }; })();
const rolled = (folds: (x: number, y: number, z: number) => number, k: number): Sdf => { const f = sleeveOf(rollIn, folds, 100.3, roll, k); return f; };
export function sleeveRoll(): Part { const h = rolled(rollFolds.calm, 0.3); return {
  name: 'sleeve.roll', mirror: true, hull: (x, y, z) => smax(h(x, y, z), -(handSkin(x, y, z) - 0.25), 0.15), depth: 0.8, lo: [9, 97, -9], hi: [28, 148, 11], cell: 0.2, close: 1700, tris: [500, 170, 40], texel: 7.4, fine: 2, slots: ['shirt', 'thread', 'extra1', 'dark'], near: [handSkin],
  layers: [{ f: rolled((x, y, z) => rollFolds.at(x, y, z) + pleats(x, Math.max(y, 107), z), 0.12), paint: (o, x, y, z) => { worn(o, x, y, z, 0.4, 0.1); o.c = stripes(x, y * (y < 104.6 ? 1.35 : 1), z); o.gloss = 0.1; o.shade *= 1 - 0.18 * rollFolds.deep(x, y, z); } }],
  keep: (x, y, z) => Math.min(rollIn(x, y, z), roll(x, y, z)) > (y < 101 ? -0.9 : -0.5), bind: (x, y) => armBind(x, y), focus: (_x, y) => (y > 104 && y < 121 ? 1.4 : 1), charts: sleeveCharts() }; }
export { PI };
