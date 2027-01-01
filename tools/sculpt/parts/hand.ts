import { add, bell, bump, curve, egg, fbm, lines, mul, noise, rod, sat, Sdf, smin, smooth, unit, V3, cross, sub, dot, specks } from '../kit';
import type { Part } from '../part';
import { around, flat, sixWays } from '../unwrap';
import { B } from '../../../src/render/bones';
import { armBind, J, limb, sleeveIn } from '../body';

/** Places on the hand: u towards the palm (which faces the body), v down from the wrist, w forward (thumb side). */
const at = (u: number, v: number, w: number): V3 => [J.wri[0] - u, J.wri[1] - v, J.wri[2] - w];
const X = J.wri[0], Z = J.wri[2];

/** Forearm: strong below the elbow, flat and wide at the wrist. */
const fore = (() => {
  const t = limb([[81, 0.7, 1.6, X, Z], [84, 1.35, 2.5, X, Z], [88, 1.9, 2.85, X, Z], [92, 2.15, 2.85, X, Z], [97, 2.75, 3.2, X, Z], [102, 3.45, 3.75, X, Z + 0.1], [107, 4.0, 4.15, X, Z + 0.2], [112, 4.15, 4.3, X, Z + 0.1], [118, 4.1, 4.4, X, Z]]), belly = egg([X - 0.9, 105.5, Z - 1.7], [2.9, 7.2, 2.9]), outer = egg([X + 1.5, 106.5, Z - 1.2], [2.7, 7.5, 2.8]), ulna = egg(at(-1.5, -0.9, -1.95), [0.85, 1.1, 0.95]);
  return (x: number, y: number, z: number) => smin(smin(smin(t(x, y, z), belly(x, y, z), 2), outer(x, y, z), 2), ulna(x, y, z), 1); })();

interface Finger { f: Sdf; /** back of the last joint, its direction and the direction of the nail */ tip: V3; dir: V3; back: V3; r: number; joints: V3[]; }
/** A finger of three links that curl towards the palm, a little thicker at the joints, with a soft pad. */
function finger(w: number, L: number, r: number, lean: number): Finger {
  const P: V3[] = [at(-0.35, 8.4, w)], share = [0.46, 0.3, 0.24], bend = [0.2, 0.68, 1.02]; let u = -0.35, v = 8.4, ww = w; for (let i = 0; i < 3; i++) { u += Math.sin(bend[i]) * L * share[i]; v += Math.cos(bend[i]) * L * share[i]; ww += lean * share[i] * L; P.push(at(u, v, ww)); }
  const a = rod(P[0], P[1], r * 1.08, r * 0.99), b = rod(P[1], P[2], r * 0.99, r * 0.9), c = rod(P[2], P[3], r * 0.88, r * 0.76), dir = unit(sub(P[3], P[2])), back = unit(cross(dir, [0, 0, 1])), bk: V3 = back[0] > 0 ? back : mul(back, -1), j1 = egg(add(P[1], mul(bk, 0.1)), [r * 1.0, r * 0.9, r * 1.02]), j2 = egg(add(P[2], mul(bk, 0.05)), [r * 0.9, r * 0.75, r * 0.93]), pad = egg(add(add(P[2], mul(sub(P[3], P[2]), 0.62)), mul(bk, -0.28)), [r * 0.82, r * 1.05, r * 0.84]), root = egg(add(P[0], add(mul(sub(P[1], P[0]), 0.5), mul(bk, -0.3))), [r * 0.95, r * 1.7, r * 1.0]);
  return { f: (x, y, z) => smin(smin(smin(smin(smin(smin(a(x, y, z), b(x, y, z), 0.25), c(x, y, z), 0.25), j1(x, y, z), 0.5), j2(x, y, z), 0.5), pad(x, y, z), 0.5), root(x, y, z), 0.6), tip: P[3], dir, back: bk, r, joints: P };
}
const F = [finger(3.15, 8.1, 1.02, -0.02), finger(1.02, 9.0, 1.06, -0.01), finger(-1.1, 8.4, 1.01, 0.015), finger(-3.05, 6.7, 0.88, 0.045)];
const thumbP: V3[] = [at(0.2, 1.6, 1.8), at(0.9, 4.3, 4.4), at(1.75, 7.1, 5.75), at(2.5, 9.6, 5.9)];
const thumb: Finger = (() => { const a = rod(thumbP[0], thumbP[1], 1.55, 1.5), b = rod(thumbP[1], thumbP[2], 1.4, 1.12), c = rod(thumbP[2], thumbP[3], 1.14, 0.92), dir = unit(sub(thumbP[3], thumbP[2])), back = unit([0.72, 0.1, -0.7]), pad = egg(add(mul(add(thumbP[2], thumbP[3]), 0.5), mul(back, -0.3)), [1.0, 1.4, 1.0]), j = egg(add(thumbP[2], mul(back, 0.2)), [1.1, 1.0, 1.1]); return { f: (x, y, z) => smin(smin(smin(smin(a(x, y, z), b(x, y, z), 0.7), c(x, y, z), 0.3), pad(x, y, z), 0.6), j(x, y, z), 0.5), tip: thumbP[3], dir, back, r: 1.1, joints: thumbP }; })();

const palm = (() => {
  const bones = [3.0, 1.0, -1.05, -2.9].map((w, i) => rod(at(0.0, 0.4, w * 0.55), at(-0.25 + Math.abs(i - 1.2) * 0.12, 8.3, w), 1.5, 1.18)), knobs = [3.1, 1.0, -1.08, -3.0].map((w, i) => egg(at(-1.02 + Math.abs(i - 1.2) * 0.1, 8.5, w), [0.52, 0.8, 0.74])), heel = egg(at(0.85, 3.9, 2.9), [1.75, 3.3, 2.0]), edge = egg(at(0.75, 4.6, -2.7), [1.45, 3.9, 1.65]), pads = egg(at(0.62, 7.6, 0), [1.0, 1.3, 4.0]);
  return (x: number, y: number, z: number) => { let d = bones[0](x, y, z); for (let i = 1; i < 4; i++) d = smin(d, bones[i](x, y, z), 1.1); for (const k of knobs) d = smin(d, k(x, y, z), 0.7); d = smin(d, heel(x, y, z), 1.3); d = smin(d, edge(x, y, z), 1.2); return smin(d, pads(x, y, z), 1); }; })();

/** Sinews and veins on the back of hand and forearm, folds in the palm and at the joints of the fingers. */
const marks = lines([
  ...[3.0, 1.0, -1.05, -2.9].map((w) => ({ p: curve([at(-1.45, 1.5, w * 0.45), at(-1.5, 4.5, w * 0.72), at(-1.5, 7.6, w * 0.98)], 6), w: 0.42, h: -0.11, fade: [0, 1, 1, 0.4] })),
  { p: curve([at(-1.5, 7.0, 2.0), at(-1.6, 5.0, 1.3), at(-1.6, 3.2, 1.9), at(-1.7, 0.5, 1.6), at(-2.1, -4, 2.2), at(-2.6, -9, 2.6)], 16), w: 0.34, h: -0.11, fade: [0, 1, 1, 0.8, 0] }, { p: curve([at(-1.5, 6.8, -2.0), at(-1.6, 4.8, -1.2), at(-1.6, 3.0, -0.6), at(-1.6, 3.2, 1.9)], 12), w: 0.3, h: -0.1, fade: [0, 1, 1, 0.5] }, { p: curve([at(1.7, -2, 0.4), at(2.0, -6, 1.2), at(2.8, -11, 1.6)], 10), w: 0.32, h: -0.08, fade: [0.6, 1, 0] },
  ...[-0.5, 0.5].map((w) => ({ p: [at(1.75, 0.6, w), at(2.0, -5, w * 1.5)], w: 0.3, h: -0.1, fade: [0.5, 1, 0] })), { p: curve([at(1.9, 0.5, 2.3), at(2.1, 0.7, 0), at(1.7, 0.5, -2.3)], 8), w: 0.22, h: 0.09 },
  { p: curve([at(1.5, 7.0, 4.0), at(2.0, 5.6, 1.8), at(2.1, 3.0, 1.2), at(2.0, 1.2, 1.3)], 12), w: 0.35, h: 0.2, fade: [0.5, 1, 1, 0] }, { p: curve([at(1.6, 7.2, 3.6), at(1.9, 6.3, 0), at(1.7, 5.6, -3.6)], 10), w: 0.3, h: 0.14, fade: [0.6, 1, 0.3] }, { p: curve([at(1.5, 8.6, 1.9), at(1.7, 7.6, -0.5), at(1.6, 7.4, -3.8)], 10), w: 0.28, h: 0.12, fade: [0.3, 1, 1] },
  ...F.flatMap((f) => [1, 2].flatMap((j) => { const c = f.joints[j], b = f.back, r = f.r * (j === 1 ? 1.1 : 0.96), d = j === 1 ? unit(sub(f.joints[2], f.joints[0])) : f.dir; return [-0.22, 0, 0.22].map((o) => ({ p: [-0.6, -0.3, 0, 0.3, 0.6].map((a): V3 => add(add(add(c, mul(b, r * Math.cos(a))), [0, 0, r * Math.sin(a)]), mul(d, o))), w: 0.12, h: 0.05, fade: [0, 1, 1, 0] })); })),
]);

const nails = [...F, thumb].map((f) => { const r = f.r * (f === thumb ? 0.95 : 0.84), side = unit(cross(f.back, f.dir)), c = add(add(f.tip, mul(f.back, r * 0.5)), mul(f.dir, 0.08)); return { c, r, side, f }; });
/** -1 in the middle of a nail .. 1 outside. Long along the finger, rounded at the ends. */
const nailAt = (x: number, y: number, z: number) => { let m = 9; for (const n of nails) { const q: V3 = [x - n.c[0], y - n.c[1], z - n.c[2]], a = dot(q, n.side) / (n.r * 0.66), b = dot(q, n.f.dir) / (n.r * 0.9), h = dot(q, n.f.back); if (h < -0.05 || h > 1) continue; const e = Math.pow(Math.pow(Math.abs(a), 2.6) + Math.pow(Math.abs(b), 2.6), 1 / 2.6) - 1; if (e < m) m = e; } return m; };

const fingers: Sdf = (x, y, z) => { let d = F[0].f(x, y, z); for (let i = 1; i < 4; i++) d = smin(d, F[i].f(x, y, z), 0.1); return d; };
export const handSkin: Sdf = (x, y, z) => {
  let d = fore(x, y, z); if (y < 93) { let h = smin(palm(x, y, z), fingers(x, y, z), 0.45 + 0.5 * smooth(78, 80.5, y)); h = smin(h, thumb.f(x, y, z), 0.5 + 0.9 * smooth(81, 85, y)); d = smin(d, h, 2.2); if (y < 82) { const n = nailAt(x, y, z); if (n < 0.5) d += 0.05 * bump(n - 0.02, 0.22) - 0.03 * smooth(0, -0.25, n); } }
  return d + marks(x, y, z) + 0.05 * (fbm(x * 0.8, y * 0.5, z * 0.8, 2) - 0.5); };

/** Forearm, hand and fingers, half closed. */
export function handA(): Part {
  const cut = (y: number) => y > 92.5;
  return { name: 'hand.a', mirror: true, lo: [12, 66, -8], hi: [26, 117, 8], cell: 0.13, tris: [760, 190, 60], texel: 9, fine: 2, slots: ['skin', 'blush', 'hair', 'white'], keep: (_x, y) => y < 116,
    layers: [{ f: handSkin, paint: (o, x, y, z, n) => {
      const q = [J.wri[0] - x, J.wri[1] - y, J.wri[2] - z], fl = fbm(x, y, z, 3); let r = 0.1 + 0.2 * fl + 0.35 * specks(x, y, z, 0.7, 0.4) * smooth(80, 88, y); for (const f of F) for (let j = 0; j < 3; j++) { const c = f.joints[j]; r += (j ? 0.32 : 0.38) * bell(Math.hypot(x - c[0] - f.back[0] * f.r, y - c[1] - f.back[1] * f.r, z - c[2]), 0.85); } for (const f of [...F, thumb]) r += 0.4 * bell(Math.hypot(x - f.tip[0], y - f.tip[1], z - f.tip[2]), 1.3); r += 0.22 * smooth(0.8, 2.2, q[0]) * smooth(0, 3, q[1]); const nl = nailAt(x, y, z); void n;
      o.gloss = 0.3; o.shade = (0.82 + 0.16 * fl) * (1 - 0.4 * o.deep); if (y < 82 && nl < 0.05) { o.d = 0.24; r = 0.3; o.gloss = 0.7; const moon = smooth(-0.1, -0.02, nl); o.shade *= 1 - 0.35 * moon; }
      const hairy = smooth(93, 101, y) * smooth(-0.6, 0.6, (x - X) / 3) * smooth(0.55, 0.75, noise(x * 9, y * 1.6, z * 7)); o.c = 0.2 * hairy; o.b = sat(r) * (1 - o.c - o.d * 0.5); } }],
    bind: (x, y, z) => { if (y > 86) return armBind(x, y); const v = J.wri[1] - y, t = thumb.f(x, y, z) < fingers(x, y, z) || v < 6.9, w = t ? 0 : smooth(7.3, 9.6, v); return v < 3 ? armBind(x, y) : [B.handR, B.fingR, w]; },
    focus: (_x, y) => (y < 86 ? 1.3 : 0.8), under: { 'sleeve.roll': (x, y, z) => Math.max(sleeveIn(x, y, z) + 0.5, 104.5 - y) },
    charts: [around([X, 100, Z], 3.5, 270, { where: (_x, y) => cut(y), scale: 0.75 }), flat([1, 0, 0], [0, 1, 0], { where: (_x, y) => !cut(y), bias: 0.15, scale: 1.1 }), flat([-1, 0, 0], [0, 1, 0], { where: (_x, y) => !cut(y), bias: 0.15, scale: 0.9 }), ...sixWays({ where: (_x, y) => !cut(y), scale: 0.9 })] };
}
