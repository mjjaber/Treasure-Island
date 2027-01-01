import { add, bell, bump, crease, curve, egg, folds, mix, noise, onto, pull, ramp, rod, sat, Sdf, smax, smin, smooth, unit, V3 } from '../kit';
import type { Part } from '../part';
import { around, flat, sixWays } from '../unwrap';
import { B } from '../../../src/render/bones';
import { spine } from '../body';
import { EYE_Y, headSkin, neckSkin } from './head';
import { beltC, beltY, shirtOuter, underCoat, underJacket, vestBody, vestShell, worn } from './clothes';

/** A hanging strip of cloth: the middle line, half widths along it, and which way its flat side looks. Thin, slightly curled, with two soft folds. */
function strip(P: V3[], w: number[], face: V3, thick = 0.28, seed = 1): Sdf {
  const n = unit(face), L = curve(P, 14), N = L.length - 1; return (x, y, z) => { let best = 1e9, at = 0, k = 0; for (let i = 0; i < N; i++) { const a = L[i], b = L[i + 1], d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = sat(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2])), q = (x - a[0] - d[0] * t) ** 2 + (y - a[1] - d[1] * t) ** 2 + (z - a[2] - d[2] * t) ** 2; if (q < best) { best = q; at = i; k = t; } } if (best > 36) return Math.sqrt(best) - 4;
    const a = L[at], b = L[at + 1], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s: V3 = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]], u = unit(s), f: V3 = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]], p: V3 = [x - mix(a[0], b[0], k), y - mix(a[1], b[1], k), z - mix(a[2], b[2], k)], e = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], t = (at + k) / N, W = ramp(w, t); let h = p[0] * f[0] + p[1] * f[1] + p[2] * f[2]; h += 0.28 * Math.sin((e / W) * 4.2 + seed + t * 2) * smooth(0, 0.3, t); const along = at === N - 1 && k >= 1 ? p[0] * d[0] + p[1] * d[1] + p[2] * d[2] : -1; return smax(smax(Math.abs(h) - thick, Math.abs(e) - W, 0.18), along, 0.1) * 0.85; }; }

// ───────── headscarf ─────────
/** Height above the lower edge of the scarf: low on the nape, just over the ears, mid forehead. */
export const scarfEdge = (x: number, y: number, z: number) => y - EYE_Y - ramp([6.3, 5.4, 3.9, 2.9, 0.4, -2.6], (z + 12) / 24) - 0.25 * Math.sin(x * 0.5 + 0.7);
const scarfBase: Sdf = (x, y, z) => headSkin(x, y, z) - 1.0 - 0.55 * smooth(2.5, 7, scarfEdge(x, y, z));
const KNOT: V3 = [1.2, EYE_Y - 2.2, 11.9];
const scarfFolds = (() => { const back = pull(KNOT, [0, 0, 1], 13, 19, 2.3), wrap = folds([1, 0.18, 0.1], 2.4, 22, 7.7, 0.8); return (x: number, y: number, z: number) => { const e = scarfEdge(x, y, z), b = smooth(-3, 7, z); return -0.42 * back(x, y, z) * b - 0.34 * wrap(x, y * 1.2, z) * smooth(0.6, 2.2, e) * smooth(7.5, 3.5, e) * (1 - 0.6 * b); }; })();
const scarfKnot = (() => { const k = egg(KNOT, [1.5, 1.15, 1.0]), dent = rod(add(KNOT, [-0.2, -1.4, 1.1]), add(KNOT, [0.3, 1.4, 1.1]), 0.16), tails = [strip([add(KNOT, [0.4, -0.2, -0.1]), add(KNOT, [1.6, -2.6, 0.7]), add(KNOT, [2.0, -6.2, 0.4]), add(KNOT, [2.9, -9.6, 1.2])], [0.6, 1.5, 1.9, 1.1], [0.15, 0.2, 1], 0.22, 1), strip([add(KNOT, [-0.4, -0.2, 0]), add(KNOT, [-1.0, -3.0, 1.0]), add(KNOT, [-1.7, -7.4, 0.9])], [0.6, 1.5, 1.0], [-0.2, 0.2, 1], 0.22, 4)]; return (x: number, y: number, z: number) => { if (z < 8) return 9; const t = Math.min(tails[0](x, y, z), tails[1](x, y, z)); return smin(smax(k(x, y, z), -dent(x, y, z), 0.3), t, 0.25); }; })();
const scarfF: Sdf = (x, y, z) => { const b = scarfBase(x, y, z); if (Math.abs(b) > 3 && z < 7) return b; const e = scarfEdge(x, y, z); return smin(smax(b + scarfFolds(x, y, z) - 0.16 * bump(e - 0.5, 0.55), -e, 0.35), scarfKnot(x, y, z), 0.3); };
const scarfHull: Sdf = (x, y, z) => { const b = scarfBase(x, y, z); if (Math.abs(b) > 3 && z < 7) return b; const c = b + 0.6 * scarfFolds(x, y, z); return smin(Math.max(smax(c, -scarfEdge(x, y, z), 0.35), -(c + 0.7)), scarfKnot(x, y, z), 0.3); };
export function headscarf(): Part { return {
  name: 'headscarf', lift: 0.6, hull: scarfHull, depth: 0.7, lo: [-13, EYE_Y - 15, -15], hi: [13, EYE_Y + 17, 16], cell: 0.2, tris: [620, 260, 90], texel: 6.2, fine: 2, slots: ['extra2', 'white', 'dark', 'dark'], near: [headSkin],
  layers: [{ f: scarfF, paint: (o, x, y, z) => { worn(o, x, y, z, 0.45, 0.25); o.gloss = 0.1; const u = x * 0.36 + 0.13 * y, v = y * 0.36 - 0.1 * x + z * 0.12, w = z * 0.36; const d = Math.hypot(((u % 1) + 1) % 1 - 0.5, (((v + 0.5 * (Math.floor(u) % 2)) % 1) + 1) % 1 - 0.5, (((w % 1) + 1) % 1 - 0.5) * 0.35); o.b = 0.8 * smooth(0.17, 0.11, d) * smooth(0.9, 1.3, scarfEdge(x, y, z)); } }],
  keep: (x, y, z) => scarfKnot(x, y, z) < 0.2 || scarfBase(x, y, z) + 0.6 * scarfFolds(x, y, z) > (scarfEdge(x, y, z) < 1 ? -0.75 : -0.4), focus: (x, y, z) => (scarfKnot(x, y, z) < 0.3 ? 1.6 : 1),
  bind: (_x, y, z) => [B.head, B.plume, smooth(KNOT[1] - 1, KNOT[1] - 7, y) * (z > 9 ? 1 : 0)],
  charts: [around([0, EYE_Y, 0.5], 10.5, 0, { where: (_x, y, z) => y < EYE_Y + 9.5 && z < 11.5 }), flat([0, 1, 0], [0, 0, -1], { where: (_x, y) => y > EYE_Y + 7 }), flat([0, 0, 1], [0, 1, 0], { where: (_x, _y, z) => z > 9.5 }), flat([0, 0, -1], [0, 1, 0], { where: (_x, _y, z) => z > 9.5 }), ...sixWays({ scale: 0.7 })] }; }

// ───────── neckerchief ─────────
const KN: V3 = (() => { const p = onto((x, y, z) => neckSkin(x, y, z) - 1.0, 'front', [[0, 144.6], [0, 144.6]], 1)[0]; return [0.2, p[1], p[2] - 0.7]; })();
const kerchiefF: Sdf = (() => {
  const on = (x: number, y: number, up: number): V3 => { const p = onto((a, b, c) => Math.min(shirtOuter(a, b, c), neckSkin(a, b, c)), 'front', [[x, y], [x, y]], 1)[0]; return [p[0], p[1], p[2] - up]; };
  const k = egg(KN, [1.35, 1.25, 1.1]), tails = [strip([add(KN, [0.5, -0.5, 0]), on(2.2, 140.6, 1.0), on(3.0, 136.2, 0.7), on(3.5, 132.4, 0.9)], [0.7, 1.7, 2.2, 0.9], [0.15, 0.2, -1], 0.24, 2), strip([add(KN, [-0.5, -0.5, 0]), on(-1.9, 140.4, 1.1), on(-2.6, 136.8, 0.9)], [0.7, 1.7, 0.9], [-0.2, 0.2, -1], 0.24, 5)], roll = folds([1, 0.1, 0.6], 1.5, 12, 3.3, 0.7);
  return (x, y, z) => { const mid = 147.2 + 0.17 * z + 0.9 * smooth(2, 7, Math.abs(x)), n = neckSkin(x, y, z); let d = Math.hypot(Math.max(0, Math.abs(y - mid) - 1.1), n - 1.2) - 0.95 + 0.45 * smooth(-4, -1, z) + 0.5 * smooth(2.8, 5, Math.abs(x)) - 0.2 * roll(x, y * 1.4, z); d += 0.14 * Math.sin((y - mid) * 3.1 + 0.5 * x); if (z < 0) { d = smin(d, k(x, y, z) + 0.12 * bump(x - KN[0], 0.35) * smooth(0, -1, z - KN[2]), 0.35); d = smin(d, Math.min(tails[0](x, y, z), tails[1](x, y, z)), 0.2); } return d; }; })();
export function kerchief(): Part { return {
  name: 'kerchief', lift: 0.5, depth: 0.5, lo: [-11, 130, -15], hi: [11, 154, 12], cell: 0.19, tris: [420, 150, 44], texel: 6, fine: 2, slots: ['sash', 'white', 'dark', 'dark'], near: [neckSkin, headSkin, vestShell],
  layers: [{ f: kerchiefF, paint: (o, x, y, z) => { worn(o, x, y, z, 0.45, 0.25); o.gloss = 0.1; } }], keep: (x, y, z) => z < 0.5 && (neckSkin(x, y, z) > 0.5 || y < 145), /* behind, it lies under the collar */
  bind: (x, y, z) => (y < KN[1] - 1 ? [B.chest, B.beard, 0.35 * smooth(KN[1] - 1, KN[1] - 9, y)] : spine(Math.min(y, 148)) && [B.chest, B.head, 0.25 * smooth(144, 151, y) * (z < 20 ? 1 : 0) * (x < 99 ? 1 : 0)]),
  charts: [around([0, 147, 1.5], 7, 180, { where: (_x, y) => y > 143.5 }), flat([0, 0, -1], [0, 1, 0], { where: (_x, y) => y < 146 }), ...sixWays({ scale: 0.6 })] }; }

// ───────── sash ─────────
const HIP: V3 = (() => { const p = onto(vestBody, 'front', [[9.5, 101], [9.5, 101]], 1)[0]; return [p[0], p[1], p[2] - 1.6]; })();
const sashF: Sdf = (() => {
  const wraps = (x: number, y: number, z: number) => { const a = Math.atan2(x, -z), u = Math.cos(a), v = Math.sin(a), near = z < 0 ? bell(x - HIP[0], 5) : 0; /* the wraps run together at the knot */ return crease((y - HIP[1]) * 0.72 * (1 + 0.7 * near) + 1.5 * noise(u * 1.3 + 3, v * 1.3, 1.7) * (1 - near) + 5.1, u * 1.1, v * 1.1 + 2.2); }, on = (x: number, y: number, up: number): V3 => { const p = onto(vestBody, 'front', [[x, y], [x, y]], 1)[0]; return [p[0], p[1], p[2] - up]; };
  const k = egg(HIP, [1.9, 2.3, 1.4]), tails = [strip([add(HIP, [0.3, -1, 0]), on(10.6, 95, 1.0), on(11.2, 88, 0.9), [12.2, 80, HIP[2] + 0.3], [12.6, 74, HIP[2] + 0.1]], [1.0, 2.2, 2.7, 3.0, 2.8], [0.5, 0.1, -1], 0.26, 3), strip([add(HIP, [-0.6, -1, 0]), on(8.2, 94.5, 1.2), on(7.4, 88, 1.2), [7.2, 82, HIP[2] - 0.6]], [1.0, 2.1, 2.5, 2.2], [0.1, 0.1, -1], 0.26, 6)];
  return (x, y, z) => { const c = beltC(x, y, z), t = y - beltY(x, z); let d = smax(Math.abs(c - 0.55 - 0.25 * bell(t, 2.5)) - 0.5 - 0.42 * wraps(x, y, z), Math.abs(t) - 3.5, 0.5); if (z < 0 && x > 2) { d = smin(d, k(x, y, z) + 0.3 * bump(y - HIP[1] - 0.45 * (x - HIP[0]) - 0.5, 0.5) + 0.22 * bump(y - HIP[1] + 0.7 * (x - HIP[0]) + 1.0, 0.4) - 0.12 * Math.sin((x - HIP[0]) * 3.2 + y), 0.4); d = smin(d, Math.min(tails[0](x, y, z), tails[1](x, y, z)), 0.2); } return d; }; })();
/** Knotted around the waist, in place of the belt or under it. */
export function sash(): Part { return {
  name: 'sash', lift: 0.8, depth: 0.5, lo: [-21, 71, -18], hi: [21, 108, 17], cell: 0.22, tris: [500, 180, 50], texel: 4.2, fine: 2, slots: ['sash', 'trim', 'dark', 'dark'], give: { coat: 0.8, jacket: 1.0 }, under: { coat: (x, y, z) => underCoat(x, y, z) + 0.5, jacket: (x, y, z) => underJacket(x, y, z) + 1 }, near: [vestShell],
  layers: [{ f: sashF, paint: (o, x, y, z) => { worn(o, x, y, z, 0.5, 0.25); o.gloss = 0.1; const low = z < 0 && x > 5 ? Math.max(x > 9.6 ? smooth(77, 76.6, y) * smooth(75.4, 75.8, y) : smooth(84.6, 84.2, y) * smooth(83, 83.4, y), 0) : 0; o.b = 0.85 * low; } }], keep: (x, y, z) => beltC(x, y, z) > 0.5 || y < 98 /* no inner face: tucked in under a jacket it would come out again */,
  bind: (x, y, z) => (y < 97 && z < -4 && x > 4 ? (y > 90 ? [B.hips, B.thighR, 0.55 * smooth(97, 90, y)] : [B.thighR, B.hips, 0.45 - 0.2 * smooth(90, 76, y)]) : [B.hips, B.waist, 0.5]),
  charts: [around([0, 102, 0.6], 15.5, 90, { bias: 0.25, where: (x, y) => y > 97.5 && y < 107 && x < 99 }), flat([0.35, 0, -1], [0, 1, 0]), flat([-0.35, 0, 1], [0, 1, 0], { scale: 0.6 }), ...sixWays({ scale: 0.6, bias: -0.1 })] }; }
