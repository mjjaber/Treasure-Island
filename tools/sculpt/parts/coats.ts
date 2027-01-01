import { bell, bump, column, curve, egg, fbm, mix, noise, Sdf, sat, slab, smax, smin, smooth, strokes, turn, V3 } from '../kit';
import type { Part } from '../part';
import { around, flat, sixWays } from '../unwrap';
import { B } from '../../../src/render/bones';
import { armBind, J, limb, sided } from '../body';
import { angle, gathers, later, line, rays, turnTo } from '../cloth';
import { handSkin } from './hand';
import { bent, sleeveCharts, sleeveForm } from './linen';
import { dash, trunk, trunkBind, trunkRows, vestShell, weathered, worn } from './clothes';
import { neckSkin } from './head';

/** Where the trunk ends and the sleeve takes over. */
const armLimit = (x: number, y: number) => Math.min(Math.abs(x) - 20.3, y - 118);
const S = J.sho, PI = Math.PI, TAU = PI * 2, side = (s: number, a: number) => (s > 0 ? a : TAU - a);
/** Skirts of a coat: in front they ride on the thighs, at the sides they hang from the hips, behind they swing on a spring. */
export const skirtBind = (x: number, y: number, z: number): [number, number, number] => { if (y > 100) return trunkBind(x, y, z); const a = angle(x, z), d = smooth(100, 76, y); return a < 1.75 ? [B.hips, B.thighR, 0.8 * d * smooth(1.75, 0.75, a)] : [B.hips, B.tailR, d * smooth(1.75, 2.6, a)]; };
/** A coat: the trunk down to the waist, then skirts that widen. Rows [height, half width, half depth, backwards]. */
const coatForm = (k: number, skirt: number[][]): Sdf => { const top = trunk(k), low = column([...skirt.map(([y, a, b, z]) => [y, a, b, 0, z, 2.25]), ...trunkRows(k).filter((r) => r[0] >= 103)]); return (x, y, z) => (y > 112 ? top(x, y, z) : y < 104 ? low(x, y, z) : mix(low(x, y, z), top(x, y, z), smooth(104, 112, y))); };
/** A collar that lies on the coat: solid from the neck out. low: its edge behind and in front; from: where it begins beside the throat. */
const collarOf = (k: number, back: number, front: number, from: number): Sdf => { const c = column([[134, 16.5 + k, 11.5 + k, 0, 0.9, 2.15], [139, 13.9 + k, 11.0 + k, 0, 1.0, 2.1], [143, 11.4 + k, 9.9 + k, 0, 1.2, 2.05], [147, 9.3 + k, 9.1 + k, 0, 1.6, 2], [152, 7.9 + k, 8.4 + k, 0, 1.8, 2]]); return (X, y, z) => { const x = Math.abs(X), a = Math.atan2(x, -(z - 1.5)), low = mix(back, front, smooth(1.5, 0.55, a)), n = neckSkin(x, y, z), d = Math.max(c(x, y, z) + 0.4 * (noise(X * 0.35, y * 0.3, z * 0.35) - 0.5) - 0.1 * bump(y - low - 0.7, 0.4), 1.7 - n); return smax(smax(smax(d, y - 151.2 - 0.12 * z, 0.6), low - y, 0.2), from + 0.03 * (150 - y) - a, 0.25); }; };
/** A row of cords laid on a surface. */
const cords = (f: Sdf, L: [number, number][][], r: number, up: number) => strokes(L.map((l) => ({ p: curve(l.map(([x, y]): V3 => { let z = -40; for (let i = 0; i < 90; i++) { const d = f(x, y, z); if (d < 0.01) break; z += d * 0.85; } return [x, y, z - up]; }), l.length * 5), r: [r] })), 0.05, (s, t) => 0.07 * Math.sin(t * 6 + s * 2.5), 1.1);
const lay = (f: Sdf, x: number, y: number, from = -40): V3 => { let z = from; const g = from < 0 ? 1 : -1; for (let i = 0; i < 90; i++) { const d = f(x, y, z); if (d < 0.005) break; z += g * d * 0.85; } return [x, y, z]; };
/** Domed brass button looking along (a): turned around the axis of the body. */
const stud = (c: V3, r: number): Sdf => { const a = Math.atan2(c[0], -(c[2] - 0.5)), e = egg(c, [r, r, 0.45], turn(0, -a, 0)), s = Math.sin(a), k = Math.cos(a); return (x, y, z) => { const u = (x - c[0]) * k + (z - c[2]) * s, q = Math.hypot(u, y - c[1]); if (q > r * 2) return q - r; return e(x, y, z) - 0.1 * bump(q - r * 0.8, 0.2) - 0.11 * bump(q, r * 0.36) - 0.05 * bump(q - r * 0.48, 0.14); }; };
const many = (L: Sdf[]): Sdf => (x, y, z) => { let d = 9; for (const f of L) d = Math.min(d, f(x, y, z)); return d; };

// ───────── the long coat ─────────
const coatIn = coatForm(2.3, [[46, 27.5, 22.4, 1.2], [56, 26.0, 21.0, 1.2], [68, 24.0, 19.2, 1.1], [80, 21.9, 17.2, 1.0], [90, 19.9, 15.0, 0.9], [97, 18.0, 13.4, 0.7]]);
const HEM = 49;
/** Half of the gap in front, and how wide the turned-back front is. */
const gapAt = (y: number) => (y > 122 ? mix(8.0, 5.0, smooth(122, 147, y)) : y > 100 ? mix(8.4, 8.0, smooth(100, 122, y)) : 8.4 + (100 - y) * 0.17 + 0.0006 * (100 - y) ** 2), revers = (y: number) => mix(3.4, 7.2, smooth(100, 137, y));
const coatCut = (X: number, y: number, z: number) => { const x = Math.abs(X), hem = HEM + 0.5 * Math.sin(X * 0.35 + 1) + 0.35 * noise(X * 0.5, 3, z * 0.5); return Math.max(z < 2 ? gapAt(y) - x + 0.3 * Math.sin(y * 0.2 + X) : -9, hem - y, z > 0 ? Math.min(0.1 + Math.max(0, 86 - y) * 0.035 - x, 86 - y) : -9, z > 0 ? y - 149 : -9); };
const coatFolds = later(() => ({ on: coatIn, c: () => [0, 0.5], y0: HEM - 2, y1: 143, grid: [1.9, 0.65], seed: 33, fine: 0.25, sag: 0.008, rounds: 320, far: 48,
  more: (o, a, y) => { const back = 0.5 - 0.5 * Math.cos(a), sd = Math.abs(Math.sin(a)); o[0] = 0.008 + smooth(99, 72, y) * (0.05 + 0.1 * back + 0.05 * sd); o[1] = 0.05 * bell(y - 105, 4.5) + 0.03 * bell(y - 52, 5); for (const s of [1, -1]) { rays(o, a, y, [side(s, 1.3), 129], 19, 26, 0.13); rays(o, a, y, [side(s, 1.9), 130], 19, 26, 0.12); rays(o, a, y, [side(s, 2.65), 101], 17, 30, 0.2); rays(o, a, y, [side(s, 1.0), 99], 17, 18, 0.1); } },
  free: (a, y, [x, , z]) => (1.0 * smooth(144, 138, y) + 1.9 * smooth(98, 70, y)) * mix(0.25, 1, smooth(0, -7, coatCut(x, y, z))) * (Math.abs(turnTo(a, PI)) < 0.1 && y > 88 ? 0.2 : 1) }));
const shoulders = (y: number) => smooth(147, 141, y);
/** Flap of a side pocket, in centimetres around the body: three points, a button under each. */
const PK = 0.98, pocketU = (x: number, z: number) => (angle(Math.abs(x), z - 0.5) - PK) * 21, pocketCut = (x: number, y: number, z: number) => { const u = pocketU(x, z), v = y - 91.5; return Math.max(Math.abs(u) - 6.4, v - 2.2, -4.2 - 0.9 * Math.cos((u / 6.4) * PI * 2) - v); };
const pocketB = [1, -1].flatMap((s) => [-4.3, 0, 4.3].map((u): V3 => { const a = PK + u / 21, r = (() => { let q = 40; for (let i = 0; i < 90; i++) { const d = coatIn(Math.sin(a) * q, 88.6, 0.5 - Math.cos(a) * q); if (d < 0.01) break; q -= d * 0.85; } return q + 0.75; })(); return [s * Math.sin(a) * r, 88.7, 0.5 - Math.cos(a) * r]; }));
const ROW = [138.5, 131.5, 124.5, 117.5, 110.5, 103.6], revU = (y: number) => gapAt(y) + revers(y) - 1.5, over: Sdf = (x, y, z) => coatIn(x, y, z) - 0.75;
const frontB = [1, -1].flatMap((s) => ROW.map((y) => lay(over, s * revU(y), y)).map(([x, y, z]): V3 => [x, y, z - 0.2])), backB = [1, -1].map((s) => lay(coatIn, s * 7.2, 101, 40)).map(([x, y, z]): V3 => [x, y, z + 0.35]);
const coatStuds = many([...frontB, ...pocketB, ...backB].map((b) => stud(b, 1.15)));
/** Braid: a cord along every edge, and loops from each button to the edge of the front. */
const frogs = (() => { const L: [number, number][][] = []; for (const s of [1, -1]) for (const y of ROW.slice(0, 5)) { const u = revU(y), g = gapAt(y) + 0.9; for (const d of [0.55, -0.55]) L.push([[s * (u - 1.0), y + d * 0.5], [s * mix(u, g, 0.45), y + d * 1.5], [s * (g + 0.5), y + d * 1.1], [s * g, y]]); } return cords(over, L, 0.26, 0.05); })();
const rim = (c: number) => bump(c + 0.75, 0.42);
const coatCloth: Sdf = (x, y, z) => { let d = coatIn(x, y, z); if (Math.abs(d) > 4) return d; const c = coatCut(x, y, z), r = revers(y), g = Math.abs(x) - gapAt(y); d -= coatFolds.at(x, y, z) * shoulders(y); const X = Math.abs(x);
  d += 0.16 * bump(x, 0.35) * (z > 0 && y > 86 ? 1 : 0) + 0.12 * bump(z - 2.2, 0.35) * (y < 128 ? 1 : 0) + 0.12 * bump(y - 103.2 - 0.02 * z, 0.3) * (c < -1.5 && y > 99 ? 1 : 0); d -= 0.16 * rim(c);
  if (z < 0 && y > 98) { const m = Math.max(g - r, 100.5 - y + 0.25 * g, -g - 1); d = smin(d, smax(d - 0.75, m, 0.3), 0.04) + 0.14 * bump(m - 0.35, 0.5); void X; }
  if (y < 96) { const m = pocketCut(x, y, z); if (m < 1.5) d = smin(d, smax(coatIn(x, y, z) - coatFolds.calm(x, y, z) * 0.9 - 0.6 - 0.12 * bump(m + 0.55, 0.35), m, 0.25), 0.04); } return d; };
const collar = collarOf(1.7, 141.5, 136.2, 0.42);
const coatF: Sdf = (x, y, z) => { const d = coatCloth(x, y, z), q = d > 3 ? d : Math.max(smax(d, coatCut(x, y, z), 0.25), armLimit(x, y)); return y > 133 ? smin(q, collar(x, y, z), 0.1) : q; };
const coatCalm: Sdf = (x, y, z) => { const d = coatIn(x, y, z); return Math.abs(d) > 4 ? d : d - coatFolds.calm(x, y, z) * shoulders(y) - (z < 0 && y > 100 && Math.abs(x) < gapAt(y) + revers(y) ? 0.5 * smooth(0, 0.8, gapAt(y) + revers(y) - Math.abs(x)) : 0); };
const coatHull: Sdf = (x, y, z) => { const c = coatCalm(x, y, z), q = c > 3 ? c : Math.max(smax(c, coatCut(x, y, z), 0.25), -(c + 0.9), armLimit(x, y)); return y > 133 ? smin(q, collar(x, y, z), 0.3) : q; };
export const coatShell: Sdf = (x, y, z) => Math.max(coatIn(x, y, z), coatCut(x, y, z));
export function coat(): Part { return {
  name: 'coat', lift: 0.4, hull: coatHull, depth: 1.3, lo: [-31, 46, -26], hi: [31, 154, 27], cell: 0.28, tris: [2500, 850, 210], texel: 5.4, fine: 2, slots: ['main', 'lining', 'trim', 'metal'], near: [neckSkin, vestShell], loose: 0.0005,
  layers: [{ f: coatF, paint: (o, x, y, z) => { const c = coatCut(x, y, z), g = Math.abs(x) - gapAt(y), r = revers(y), col = y > 133 && collar(x, y, z) < 0.12; worn(o, x, y, z, 0.45, 0.35); weathered(o, x, y, z, HEM); o.shade *= 1 - 0.24 * coatFolds.deep(x, y, z); const rev = z < 0 && y > 100 && g < r + 0.1 && !col ? 1 : 0, pk = y < 96 ? pocketCut(x, y, z) : 9, m = Math.max(g - r, 100.5 - y + 0.25 * g);
      let t = Math.max(rim(c) > 0.3 && !col ? 1 : 0, rev ? smooth(0.35, 0.5, bump(m + 0.55, 0.5)) : 0, Math.abs(pk + 0.55) < 0.32 && pk < 0.1 ? 1 : 0); if (col) { const X = Math.abs(x), a = Math.atan2(X, -(z - 1.5)), low = mix(141.5, 136.2, smooth(1.5, 0.55, a)); t = Math.max(t, smooth(0.5, 0.35, Math.abs(y - low - 0.75))); } t *= 0.8 + 0.2 * dash(y * 1.2 + x + z, 0.8, 0.25); o.b = rev * (1 - t); o.c = t; if (Math.abs(x) < 0.3 && z > 0 && y > 86) o.shade *= 0.8; } },
    { f: frogs.f, paint: (o) => { o.c = 1; o.shade = 1 - 0.5 * o.deep; } }, { f: coatStuds, paint: (o, x, y, z) => { o.d = 1; o.shade = (0.82 + 0.35 * o.edge) * (1 - 0.6 * o.deep); o.gloss = 0.5 + 0.3 * noise(x * 3, y * 3, z * 3); } }],
  keep: (x, y, z) => (y > 134 && collar(x, y, z) < 0.4 && neckSkin(x, y, z) > 2.1) || (Math.abs(x) < 20.2 || y < 120) && coatCalm(x, y, z) > (coatCut(x, y, z) > -1.5 ? -1.1 : -0.45), bind: sided(skirtBind),
  focus: (x, y, z) => (y > 134 ? 1.5 : 1) + 0.6 * smooth(-2, 0, coatCut(x, y, z)),
  charts: [around([0, 100, 0.5], 21, 0, { where: (_x, y) => y < 140 }), ...[1, -1].map((s) => flat([s * 0.5, 1, 0], [0, 0, -1], { scale: 0.85, where: (x, y) => x * s > 0 && y > 137 })), flat([0, 0.5, 1], [0, 1, 0], { where: (_x, y) => y > 138 }), flat([0, 0.4, -1], [0, 1, 0], { where: (_x, y) => y > 138 }), ...sixWays({ scale: 0.5, bias: -0.1 })] }; }

// ───────── its sleeve, with a big turned-back cuff ─────────
const coatArm = sleeveForm([[86, 4.6, 5.0], [92, 5.0, 5.5, 0, 0.1], [100, 5.5, 6.0, 0, 0.2], [108, 5.9, 6.5, 0, 0.3], [113, 6.0, 6.7, 0, 0.3], [122, 6.1, 7.0, -0.2], [130, 6.2, 7.3, -0.6]], 1.1);
const coatArmFolds = later(() => ({ on: coatArm, c: () => [S[0], S[2]], y0: 88, y1: 143, grid: [1.5, 0.55], seed: 41, fine: 0.2, sag: 0.006,
  more: (o, a, y) => { o[0] = 0.01; o[1] = 0.03 * bell(y - 104, 5); bent(o, a, y, 1.05); }, free: (_a, y) => 1.15 * smooth(143, 137, y) * smooth(96, 104, y) }));
const turned = limb([[86, 5.0, 5.5, S[0], S[2]], [91, 5.9, 6.5, S[0], S[2] + 0.1], [99, 6.9, 7.6, S[0], S[2] + 0.2], [104, 7.7, 8.4, S[0], S[2] + 0.3]]);
const cuffEdge = (x: number, y: number, z: number) => { const a = angle(x - S[0], z - S[2]); return Math.max(y - 101.5 - 1.5 * bump(turnTo(a, 2.0), 1.1) - 0.2 * Math.sin(a * 2), 89.4 - y); };
const bigCuff: Sdf = (x, y, z) => { const e = turned(x, y, z); if (Math.abs(e) > 4) return e; const c = cuffEdge(x, y, z); return smax(Math.abs(e + 0.35 * (fbm(x * 0.25, y * 0.16, z * 0.25, 2) - 0.5) - 0.15 * bump(c + 0.75, 0.4)) - 0.5, c, 0.35); };
const cuffB = [1.35, 1.95, 2.55].map((a): V3 => { const r = 8.1 + 0.5 * Math.abs(Math.cos(a)); return [S[0] + Math.sin(a) * r * 0.93, 97.6, S[2] + 0.2 - Math.cos(a) * r]; }), cuffStuds = many(cuffB.map((c) => { const a = Math.atan2(c[0] - S[0], -(c[2] - S[2])), e = egg(c, [1.1, 1.1, 0.5], turn(0, -a, 0)); return ((x, y, z) => e(x, y, z) - 0.08 * bump(Math.hypot(x - c[0], y - c[1], z - c[2]) - 0.85, 0.25)) as Sdf; }));
const coatArmF = (folds: Sdf, k: number): Sdf => (x, y, z) => { const q = coatArm(x, y, z); let d = Math.abs(q) < 3 ? q - folds(x, y, z) : q; d = smax(d, 89.2 - y, 0.4); d += 0.1 * bump(z - S[2] - 5.2, 0.4) * (x > S[0] - 2 ? 1 : 0); return y < 106 ? smin(d, bigCuff(x, y, z), k) : d; };
export function sleeveCoat(): Part { return {
  name: 'sleeve.coat', mirror: true, lift: 0.3, hull: coatArmF(coatArmFolds.calm, 0.1), depth: 1.1, lo: [8, 87, -11], hi: [31, 150, 12], cell: 0.21, close: 2000, tris: [820, 300, 70], texel: 6.3, fine: 2, slots: ['main', 'lining', 'trim', 'metal'], near: [handSkin], loose: 0.001,
  layers: [{ f: coatArmF(coatArmFolds.at, 0.04), paint: (o, x, y, z) => { worn(o, x, y, z, 0.45, 0.35); weathered(o, x, y, z, 60); o.shade *= (1 - 0.24 * coatArmFolds.deep(x, y, z)) * (1 + 0.14 * bell(y - 111, 5) * smooth(1, 5, z - S[2])); const on = y < 105 && bigCuff(x, y, z) < 0.15 ? 1 : 0, c = cuffEdge(x, y, z), t = on * smooth(0.5, 0.36, Math.abs(c + 0.75)); o.c = t * (0.8 + 0.2 * dash(angle(x - S[0], z - S[2]) * 8, 0.8)); o.b = on * (1 - o.c); } }, { f: cuffStuds, paint: (o) => { o.d = 1; o.shade = (0.82 + 0.35 * o.edge) * (1 - 0.6 * o.deep); o.gloss = 0.6; } }],
  keep: (x, y, z) => (y < 104.5 && turned(x, y, z) > -0.25) || (coatArm(x, y, z) > -0.5 && (y > 100 || y < 91) && y > 89), bind: (x, y) => armBind(x, y), focus: (_x, y) => (y > 104 && y < 121 ? 1.4 : 1), charts: sleeveCharts(7) }; }
/** Linen that shows at the wrist below a coat sleeve: a gathered frill. */
const frillF: Sdf = (x, y, z) => { const a = angle(x - S[0], z - S[2]), t = sat((92 - y) / 9), r = 0.9 * t * Math.sin(a * 9 + 1.5 * noise(Math.cos(a) * 2, Math.sin(a) * 2, y * 0.1)) * 0.5, c = frillC(x, y, z); return smax(Math.abs(c - r) - 0.22, Math.max(83.2 + 0.35 * Math.cos(a * 9 + 1) - y, y - 93), 0.15) * 0.8; };
const frillC = limb([[82, 4.3, 4.8, S[0], S[2]], [86, 3.9, 4.45, S[0], S[2]], [90, 3.55, 4.1, S[0], S[2]], [94, 3.6, 4.1, S[0], S[2]]]);
export function frill(): Part { return { name: 'frill', mirror: true, depth: 0.5, lo: [13, 81, -7], hi: [26, 94, 9], cell: 0.13, close: 700, tris: [260, 110, 16], texel: 6, fine: 2, slots: ['shirt', 'thread', 'dark', 'dark'], near: [handSkin], layers: [{ f: frillF, paint: (o, x, y, z) => { worn(o, x, y, z, 0.5, 0.1); o.gloss = 0.1; o.shade *= 1 - 0.15 * smooth(86, 83, y) * fbm(x, y, z, 2); } }], keep: (x, y, z) => frillC(x, y, z) - 0.9 * sat((92 - y) / 9) * Math.sin(angle(x - S[0], z - S[2]) * 9 + 1.5 * noise(Math.cos(angle(x - S[0], z - S[2])) * 2, Math.sin(angle(x - S[0], z - S[2])) * 2, y * 0.1)) * 0.5 > -0.1, bind: (x, y) => armBind(x, y), charts: [around([S[0], 88, S[2]], 4.3, 255), ...sixWays({ scale: 0.6 })] }; }
export { gathers, line, slab, dash };
