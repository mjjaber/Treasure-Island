import { add, bell, bump, curve, drape, egg, fbm, lines, mul, noise, rod, sat, Sdf, smax, smin, smooth, unit, V3, cross, sub, dot, specks } from '../kit';
import type { Part } from '../part';
import { around, flat, sixWays } from '../unwrap';
import { AB, B } from '../../../src/render/bones';
import { armBind, J, limb, sided } from '../body';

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
  const a = rod(P[0], P[1], r * 1.06, r * 0.93), b = rod(P[1], P[2], r * 0.95, r * 0.86), c = rod(P[2], P[3], r * 0.86, r * 0.74), dir = unit(sub(P[3], P[2])), back = unit(cross(dir, [0, 0, 1])), bk: V3 = back[0] > 0 ? back : mul(back, -1), j1 = egg(add(P[1], mul(bk, 0.08)), [r * 0.98, r * 1.1, r * 0.99]), j2 = egg(add(P[2], mul(bk, 0.04)), [r * 0.88, r * 0.9, r * 0.9]), pad = egg(add(add(P[2], mul(sub(P[3], P[2]), 0.62)), mul(bk, -0.28)), [r * 0.82, r * 1.05, r * 0.84]), root = egg(add(P[0], add(mul(sub(P[1], P[0]), 0.5), mul(bk, -0.3))), [r * 0.95, r * 1.7, r * 1.0]);
  return { f: (x, y, z) => smin(smin(smin(smin(smin(smin(a(x, y, z), b(x, y, z), 0.2), c(x, y, z), 0.2), j1(x, y, z), 0.28), j2(x, y, z), 0.28), pad(x, y, z), 0.4), root(x, y, z), 0.5), tip: P[3], dir, back: bk, r, joints: P };
}
const F = [finger(3.15, 8.1, 1.02, -0.02), finger(1.02, 9.0, 1.06, -0.01), finger(-1.1, 8.4, 1.01, 0.015), finger(-3.05, 6.7, 0.88, 0.045)];
const thumbP: V3[] = [at(0.2, 1.6, 1.8), at(0.9, 4.3, 4.4), at(1.75, 7.1, 5.75), at(2.5, 9.6, 5.9)];
const thumb: Finger = (() => { const a = rod(thumbP[0], thumbP[1], 1.55, 1.5), b = rod(thumbP[1], thumbP[2], 1.4, 1.12), c = rod(thumbP[2], thumbP[3], 1.14, 0.92), dir = unit(sub(thumbP[3], thumbP[2])), back = unit([0.72, 0.1, -0.7]), pad = egg(add(mul(add(thumbP[2], thumbP[3]), 0.5), mul(back, -0.3)), [1.0, 1.4, 1.0]), j = egg(add(thumbP[2], mul(back, 0.2)), [1.1, 1.0, 1.1]); return { f: (x, y, z) => smin(smin(smin(smin(a(x, y, z), b(x, y, z), 0.7), c(x, y, z), 0.3), pad(x, y, z), 0.6), j(x, y, z), 0.5), tip: thumbP[3], dir, back, r: 1.1, joints: thumbP }; })();

const palm = (() => {
  const bones = [3.0, 1.0, -1.05, -2.9].map((w, i) => rod(at(0.0, 0.4, w * 0.55), at(-0.25 + Math.abs(i - 1.2) * 0.12, 8.3, w), 1.5, 1.18)), knobs = [3.1, 1.0, -1.08, -3.0].map((w, i) => egg(at(-0.86 + Math.abs(i - 1.2) * 0.1, 8.4, w), [0.66, 1.05, 0.8])), heel = egg(at(0.85, 3.9, 2.9), [1.75, 3.3, 2.0]), edge = egg(at(0.75, 4.6, -2.7), [1.45, 3.9, 1.65]), pads = egg(at(0.62, 7.6, 0), [1.0, 1.3, 4.0]);
  return (x: number, y: number, z: number) => { let d = bones[0](x, y, z); for (let i = 1; i < 4; i++) d = smin(d, bones[i](x, y, z), 1.1); for (const k of knobs) d = smin(d, k(x, y, z), 0.7); d = smin(d, heel(x, y, z), 1.3); d = smin(d, edge(x, y, z), 1.2); return smin(d, pads(x, y, z), 1); }; })();

const nails = [...F, thumb].map((f) => { const r = f.r * (f === thumb ? 0.95 : 0.84), side = unit(cross(f.back, f.dir)), c = add(add(f.tip, mul(f.back, r * 0.5)), mul(f.dir, 0.08)); return { c, r, side, f }; });
/** -1 in the middle of a nail .. 1 outside. Long along the finger, rounded at the ends. */
const nailAt = (x: number, y: number, z: number) => { let m = 9; for (const n of nails) { const q: V3 = [x - n.c[0], y - n.c[1], z - n.c[2]], a = dot(q, n.side) / (n.r * 0.66), b = dot(q, n.f.dir) / (n.r * 0.9), h = dot(q, n.f.back); if (h < -0.05 || h > 1) continue; const e = Math.pow(Math.pow(Math.abs(a), 2.6) + Math.pow(Math.abs(b), 2.6), 1 / 2.6) - 1; if (e < m) m = e; } return m; };

/** Along the nail: -1 at its root .. 1 at the free edge. */
const nailDir = (x: number, y: number, z: number) => { let m = 9, v = 0; for (const n of nails) { const q: V3 = [x - n.c[0], y - n.c[1], z - n.c[2]], l = Math.hypot(...q); if (l < m) { m = l; v = dot(q, n.f.dir) / (n.r * 0.9); } } return v; };

const fingers: Sdf = (x, y, z) => { let d = F[0].f(x, y, z); for (let i = 1; i < 4; i++) d = smin(d, F[i].f(x, y, z), 0.1); return d; };
/** The hand without lines on it. */
const handBase: Sdf = (x, y, z) => { let d = fore(x, y, z); if (y < 93) { let h = smin(palm(x, y, z), fingers(x, y, z), 0.9); h = smin(h, thumb.f(x, y, z), 0.5 + 0.9 * smooth(81, 85, y)); d = smin(d, h, 2.2); } return d; };
/** Brings a drawn point onto the skin, from outside along `n`. */
const press = (p: V3, n: V3): V3 => drape(handBase, add(p, mul(n, 2.5)), mul(n, -1), 0, 5);
const OUT: V3 = [1, 0, 0], IN: V3 = [-1, 0, 0], onSkin = (P: V3[], n: V3, k: number) => curve(P, k).map((p) => press(p, n));
/** Sinews and veins on the back of hand and forearm, folds in the palm, wrinkles over the joints of the fingers. */
const marks = (() => { let f: ((x: number, y: number, z: number) => number) | null = null; const make = () => lines([
  ...[3.0, 1.0, -1.05, -2.9].map((w, i) => ({ p: onSkin([at(0, 1.2, w * 0.5), at(0, 4.5, w * 0.76), at(0, 7.7, w)], OUT, 8), w: 0.55, h: -0.1 - 0.02 * (i % 2), fade: [0, 0.8, 1, 0.5] })),
  { p: onSkin([at(0, 7.2, 2.0), at(0, 5.6, 1.9), at(0, 4.2, 0.9), at(0, 2.6, 1.7), at(0, 0.5, 1.5), at(0, -4, 2.2), at(0, -9, 2.5), at(0, -14, 1.4)], OUT, 26), w: 0.36, h: -0.1, fade: [0, 1, 1, 0.8, 0.6, 0] }, { p: onSkin([at(0, 7.0, -2.0), at(0, 5.3, -1.9), at(0, 3.8, -0.4), at(0, 2.8, 0.2), at(0, 2.6, 1.6)], OUT, 16), w: 0.32, h: -0.09, fade: [0, 1, 1, 0.5] }, { p: onSkin([at(0, 4.6, -2.0), at(0, 2, -2.2), at(0, -2, -1.6), at(0, -7, -0.4)], OUT, 16), w: 0.3, h: -0.07, fade: [0, 1, 0.8, 0] },
  { p: onSkin([at(0, -1.5, 0.6), at(0, -6, 1.3), at(0, -11, 0.5)], IN, 12), w: 0.34, h: -0.08, fade: [0.5, 1, 0] }, ...[-0.55, 0.55].map((w) => ({ p: onSkin([at(0, 0.8, w), at(0, -3, w * 1.3), at(0, -6, w * 1.6)], IN, 8), w: 0.34, h: -0.11, fade: [0.5, 1, 0] })), ...[0.55, 1.0].map((v) => ({ p: onSkin([at(0, v, 2.1), at(0, v + 0.25, 0), at(0, v, -2.1)], IN, 10), w: 0.2, h: 0.09, fade: [0.2, 1, 1, 0.2] })),
  { p: onSkin([at(0, 6.7, 3.9), at(0, 5.6, 2.1), at(0, 3.2, 1.0), at(0, 1.3, 1.2)], IN, 16), w: 0.36, h: 0.2, fade: [0.6, 1, 1, 0] }, { p: onSkin([at(0, 6.9, 3.7), at(0, 6.2, 0.4), at(0, 5.2, -3.3)], IN, 14), w: 0.3, h: 0.15, fade: [0.7, 1, 0.3] }, { p: onSkin([at(0, 8.5, 1.6), at(0, 7.5, -0.5), at(0, 7.3, -3.6)], IN, 14), w: 0.28, h: 0.13, fade: [0.3, 1, 1] }, { p: onSkin([at(0, 2.2, -0.6), at(0, 4.6, -1.2), at(0, 6.4, -1.0)], IN, 10), w: 0.26, h: 0.08, fade: [0, 1, 0] },
  ...F.flatMap((q, n) => [0, 1, 2].flatMap((j) => { const c = q.joints[j], r = q.r, d = j === 0 ? ([0, -1, 0] as V3) : j === 1 ? unit(sub(q.joints[2], q.joints[0])) : q.dir; return (j === 0 ? [-0.5, -0.15, 0.25, 0.6] : j === 1 ? [-0.42, -0.2, 0, 0.18, 0.42] : [-0.16, 0.06, 0.26]).map((o, i) => { const wide = (j === 0 ? 0.5 : 0.62) * (0.8 + 0.3 * noise(n * 3, j * 5, i * 2.3)); return { p: [-1, -0.5, 0, 0.5, 1].map((a): V3 => { const A = a * wide * 1.35, s: V3 = unit(add(mul(q.back, Math.cos(A)), [0, 0, Math.sin(A)])); return press(add(c, mul(d, o + (j === 0 ? 0.3 : 0) + 0.07 * Math.cos(a * 2 + i))), s); }), w: 0.13, h: j === 0 ? 0.035 : 0.065, fade: [0, 1, 1, 0] }; }); })),
  ...F.flatMap((q) => [1, 2].map((j) => { const c = q.joints[j], b = mul(q.back, -1); return { p: [-1, -0.5, 0, 0.5, 1].map((a): V3 => press(c, unit(add(mul(b, Math.cos(a)), [0, 0, Math.sin(a)])))), w: 0.2, h: 0.12, fade: [0.2, 1, 1, 0.2] }; })),
  ...[-0.3, -0.1, 0.1, 0.3].map((o) => ({ p: [-0.9, -0.45, 0, 0.45, 0.9].map((a): V3 => { const s = unit(cross(thumb.back, thumb.dir)); return press(add(thumbP[2], mul(thumb.dir, o)), unit(add(mul(thumb.back, Math.cos(a)), mul(s, Math.sin(a))))); }), w: 0.14, h: 0.06, fade: [0, 1, 1, 0] })),
  /* an old cut across the back */ { p: onSkin([at(0, 3.0, -1.0), at(0, 4.3, -2.1), at(0, 5.2, -2.7)], OUT, 8), w: 0.16, h: -0.05, fade: [0, 1, 0] },
]); return (x: number, y: number, z: number) => (f ??= make())(x, y, z); })();
/** Fine net of lines that skin has close up, and pores. */
const pores = (x: number, y: number, z: number) => 0.016 * (Math.abs(noise(x * 5.5 + y * 2, y * 5.5, z * 5.5) * 2 - 1) - 0.4) + 0.012 * (noise(x * 11, y * 11, z * 11) - 0.5);
export const handSkin: Sdf = (x, y, z) => { let d = handBase(x, y, z); if (d > 1.5 || d < -1.5) return d; if (y < 82) { const n = nailAt(x, y, z); if (n < 0.5) d += 0.08 * bump(n - 0.05, 0.2) - 0.035 * smooth(0, -0.25, n); } return d + marks(x, y, z) + 0.05 * (fbm(x * 0.8, y * 0.5, z * 0.8, 2) - 0.5); };
const handFine: Sdf = (x, y, z) => { const d = handSkin(x, y, z); return d > 1 || d < -1 ? d : d + pores(x, y, z) * (y < 82 && nailAt(x, y, z) < 0.1 ? 0 : 1); };

/** Tattoo on the outside of the forearm: an anchor over waves. 1 = ink. Blurred a little, as old ones are. */
const ink = (x: number, y: number, z: number) => { if (x < X - 1.5) return 0; const u = Math.atan2(z - Z, x - X) * 3.1, v = y - 95.5, line = (d: number) => smooth(0.34, 0.12, d), seg = (ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, t = sat(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy)); return Math.hypot(u - ax - dx * t, v - ay - dy * t); };
  let m = Math.min(seg(0, 2.3, 0, -2.7), seg(-1.15, 1.35, 1.15, 1.35), Math.abs(Math.hypot(u, v - 2.95) - 0.6)); const r = Math.hypot(u, v + 0.3); if (v < -0.9) m = Math.min(m, Math.abs(r - 2.35)); m = Math.min(m, seg(-2.25, -0.9, -2.75, -1.6), seg(-2.25, -0.9, -1.5, -1.35), seg(2.25, -0.9, 2.75, -1.6), seg(2.25, -0.9, 1.5, -1.35)); /* a rope around the shank */ if (Math.abs(v) < 2.2) m = Math.min(m, Math.abs(u - 0.75 * Math.sin(v * 1.7)) + 0.06);
  if (Math.abs(u) < 3.1) for (const w of [-4.0, -4.9]) m = Math.min(m, Math.abs(v - w - 0.28 * Math.abs(Math.sin(u * 1.9 + w))) + 0.05); return line(m) * (0.75 + 0.25 * noise(x * 2, y * 2, z * 2)); };

/** Bones of your own arms: the forearm, then every finger with a pair of its own. */
const OWN = [[AB.index, AB.indexTip], [AB.fing, AB.tip], [AB.ring, AB.ringTip], [AB.little, AB.littleTip]], ownArm = (y: number): V3 => (y > 91.5 ? [AB.upper, AB.fore, smooth(119, 106.5, y)] : [AB.fore, AB.hand, smooth(91.5, 85.2, y)]);
const along = (q: Finger, j: number, x: number, y: number, z: number) => { const c = q.joints[j], d = unit(sub(q.joints[j + 1], q.joints[j - 1])); return (x - c[0]) * d[0] + (y - c[1]) * d[1] + (z - c[2]) * d[2]; };
const ownBind = (x: number, y: number, z: number): V3 => {
  const v = J.wri[1] - y; if (v < 0.9) return ownArm(y); const t = thumb.f(x, y, z), rest = Math.min(palm(x, y, z), fingers(x, y, z)), near = smooth(1.1, -0.5, t - rest);
  if (near > 0 && v < 11) { const P = thumbP, d = sub(P[1], P[0]), k = ((x - P[0][0]) * d[0] + (y - P[0][1]) * d[1] + (z - P[0][2]) * d[2]) / dot(d, d), tip = smooth(-0.9, 0.9, along(thumb, 2, x, y, z)); if (tip > 0 && t < rest) return [AB.thumb, AB.thumbTip, tip]; if (t < rest || v < 7.3) return v < 2.6 ? ownArm(y) : [AB.hand, AB.thumb, near * smooth(0.15, 0.95, k)]; }
  if (v < 7.3) return ownArm(y); let n = 0, m = 9; F.forEach((q, i) => { const e = q.f(x, y, z); if (e < m) { m = e; n = i; } }); const tip = smooth(-0.85, 0.85, along(F[n], 1, x, y, z)); return tip > 0 ? [OWN[n][0], OWN[n][1], tip] : [AB.hand, OWN[n][0], smooth(7.3, 9.4, v)];
};
/** Forearm, hand and fingers, half closed. */
export function hand(): Part {
  const cut = (y: number) => y > 90;
  return { name: 'hand', mirror: true, lo: [12, 66, -8], hi: [26, 117, 8], cell: 0.11, close: 2600, tris: [820, 260, 60], texel: 12, fine: 2, slots: ['skin', 'blush', 'ink', 'white'], keep: (_x, y) => y < 116,
    hull: handSkin, depth: 0.4, layers: [{ f: handFine, paint: (o, x, y, z, n) => {
      const q = [J.wri[0] - x, J.wri[1] - y, J.wri[2] - z], fl = fbm(x, y, z, 3); let r = 0.1 + 0.2 * fl + 0.35 * specks(x, y, z, 0.7, 0.4) * smooth(80, 88, y); for (const f of F) for (let j = 0; j < 3; j++) { const c = f.joints[j]; r += (j ? 0.32 : 0.38) * bell(Math.hypot(x - c[0] - f.back[0] * f.r, y - c[1] - f.back[1] * f.r, z - c[2]), 0.85); } for (const f of [...F, thumb]) r += 0.4 * bell(Math.hypot(x - f.tip[0], y - f.tip[1], z - f.tip[2]), 1.3); r += 0.22 * smooth(0.8, 2.2, q[0]) * smooth(0, 3, q[1]); const nl = nailAt(x, y, z); void n;
      /* hard skin where rope runs: under the fingers and along the thumb */ const hard = bell(Math.hypot(q[1] - 8.2, (q[2] % 2.1) * 0.0), 0.9) * smooth(0.6, 1.3, q[0]); o.gloss = 0.3 + 0.25 * hard; o.shade = (0.84 + 0.2 * (fl - 0.3)) * (1 - 0.5 * o.deep) * (1 + 0.12 * hard); r -= 0.25 * hard; if (y < 82 && nl < 0.05) { const tip = nailDir(x, y, z); o.d = 0.22 + 0.3 * smooth(0.55, 0.75, tip) + 0.12 * smooth(-0.5, -0.75, tip); r = 0.34; o.gloss = 0.75; o.shade = 1.02 * (1 - 0.55 * smooth(-0.14, 0.0, nl)) * (1 - 0.35 * smooth(0.8, 0.98, tip) /* dirt under the edge */); } else if (nl < 0.35) o.shade *= 1 - 0.18 * smooth(0.35, 0.1, nl);
      const hairy = smooth(88, 99, y) * smooth(-0.6, 0.6, (x - X) / 3) * smooth(0.58, 0.75, noise(x * 7 + y, y * 2.2, z * 7)); o.shade *= 1 - 0.16 * hairy; o.c = y > 88 && y < 104 ? 0.85 * ink(x, y, z) : 0; o.b = sat(r) * (1 - o.c - o.d * 0.5); } }],
    bind: (x, y, z) => { if (y > 86) return armBind(x, y); const v = J.wri[1] - y, t = thumb.f(x, y, z) < fingers(x, y, z) || v < 6.9, w = t ? 0 : smooth(7.3, 9.6, v); return v < 3 ? armBind(x, y) : [B.handR, B.fingR, w]; },
    own: ownBind, focus: (_x, y) => (y < 86 ? 1.3 : 0.8), under: { 'sleeve.roll': (_x, y) => 103.6 - y, 'sleeve.jersey': (_x, y) => 97.5 - y, 'sleeve.full': (_x, y) => 86 - y, 'sleeve.coat': (_x, y) => 89.5 - y, 'sleeve.oil': (_x, y) => 88 - y, 'sleeve.jacket': (_x, y) => 87.6 - y },
    charts: [around([X, 100, Z], 3.5, 270, { where: (_x, y) => cut(y), scale: 0.68 }), flat([1, 0, 0], [0, 1, 0], { where: (_x, y) => !cut(y), bias: 0.15, scale: 1.15 }), flat([-1, 0, 0], [0, 1, 0], { where: (_x, y) => !cut(y), bias: 0.15, scale: 0.85 }), ...sixWays({ where: (_x, y) => !cut(y), scale: 0.9 })] };
}

// ───────── rings and bracelets ─────────
const ringOn = (f: Finger, t: number, r: number): ((x: number, y: number, z: number) => [number, number, number]) => { const c = mix3(f.joints[0], f.joints[1], t), d = unit(sub(f.joints[1], f.joints[0])), s = unit(cross(d, f.back)), b = cross(s, d); return (x, y, z) => { const q: V3 = [x - c[0], y - c[1], z - c[2]], a = dot(q, d), u = dot(q, s), v = dot(q, b); return [Math.hypot(u, v) - r, a, v > 0 ? Math.abs(u) : 9]; }; };
const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Right hand (+X): a signet ring and a plain one. Left hand: one with a stone, and three turns of cord with beads around the wrist. */
const R1 = ringOn(F[2], 0.42, 1.0), R2 = ringOn(F[0], 0.44, 1.02), R3 = ringOn(F[1], 0.42, 1.06), band = (q: [number, number, number], w: number, top: number) => Math.hypot(Math.max(0, Math.abs(q[1]) - w - top * bell(q[2], 0.7)), q[0] - 0.04 - 0.16 * top * bell(q[2], 0.7)) - 0.13 - 0.1 * top * bell(q[2], 0.6);
/** An oval plate with a groove around its edge. */
const signet = (q: [number, number, number]) => smax((Math.hypot(q[2] / 0.6, q[1] / 0.52) - 1) * 0.5, Math.abs(q[0] - 0.2) - 0.13, 0.07) + 0.05 * bump(Math.hypot(q[2] / 0.42, q[1] / 0.36) - 1, 0.14) * (q[0] > 0.2 ? 1 : 0);
const wristR = handBase, cord = (x: number, y: number, z: number, h: number, t: number) => { const a = Math.atan2(z - Z, x - X), v = y - h - 0.25 * Math.sin(a + h), c = wristR(x, y, z); return Math.hypot(v, c - 0.14) - t + 0.05 * Math.sin(a * 22 + v * 9); };
const beads: Sdf = (() => { const P: V3[] = []; for (let i = 0; i < 15; i++) { const a = -1.5 + (i / 14) * 3.0, h = 86.5 + 0.25 * Math.sin(a + 86.5); let r = 6; for (let k = 0; k < 60; k++) { const d = wristR(X + Math.cos(a) * r, h, Z + Math.sin(a) * r); if (d < 0.01) break; r -= d * 0.8; } P.push([X + Math.cos(a) * (r + 0.2), h, Z + Math.sin(a) * (r + 0.2)]); } return (x, y, z) => { let d = 9; if (Math.abs(y - 86.5) > 2) return 9; for (const p of P) d = Math.min(d, Math.hypot(x - p[0], (y - p[1]) * 0.9, z - p[2]) - 0.42); return d; }; })();
const cuffBand: Sdf = (x, y, z) => { const c = wristR(x, y, z), a = Math.atan2(z - Z, x - X), v = y - 88.4; return smax(Math.abs(c - 0.1 - 0.05 * Math.sin(a * 9 + v * 3)) - 0.17, Math.abs(v) - 1.5, 0.15) + 0.07 * bump(Math.abs(v) - 1.1, 0.15); };
export function trinkets(): Part { const metalR: Sdf = (x, y, z) => (y > 82 ? 9 : Math.min(band(R1(x, y, z), 0.14, 0), signet(R1(x, y, z)), band(R2(x, y, z), 0.12, 0))), metalL: Sdf = (X0, y, z) => (y > 82 ? 9 : band(R3(-X0, y, z), 0.15, 0.3)), stone: Sdf = (X0, y, z) => { if (y > 82) return 9; const q = R3(-X0, y, z); return Math.hypot(q[1], q[2] > 5 ? 9 : q[2], (q[0] - 0.2) * 1.3) - 0.38; }; return {
  name: 'trinkets', depth: 0.3, lo: [-26, 68, -6], hi: [26, 93, 8], cell: 0.085, close: 900, tris: [420, 170, 12], texel: 7, fine: 2, slots: ['metal', 'leather', 'sash', 'thread'], near: [(x, y, z) => handSkin(Math.abs(x), y, z)], loose: 0.0005,
  layers: [{ f: (x, y, z) => (x > 0 ? metalR(x, y, z) : metalL(x, y, z)), paint: (o) => { o.shade = (0.85 + 0.4 * o.edge) * (1 - 0.6 * o.deep); o.gloss = 0.8; } }, { f: (x, y, z) => (x < 0 ? stone(x, y, z) : 9), paint: (o) => { o.c = 1; o.gloss = 1; } }, { f: (x, y, z) => (x > 0 ? cuffBand(x, y, z) : Math.min(cord(-x, y, z, 88.0, 0.24), cord(-x, y, z, 89.0, 0.2))), paint: (o, x, y, z) => { if (x > 0) { o.b = 1; o.shade = (0.8 + 0.4 * fbm(x, y, z, 3)) * (1 + 0.5 * o.edge) * (1 - 0.5 * o.deep); o.gloss = 0.4; } else { o.d = 1; o.shade = (0.7 + 0.4 * noise(x * 4, y * 4, z * 4)) * (1 - 0.5 * o.deep); } } }, { f: (x, y, z) => (x < 0 ? beads(-x, y, z) : 9), paint: (o, x, y, z) => { const k = noise(Math.atan2(z - Z, -x - X) * 2.2, 3, 7); o.c = k > 0.55 ? 1 : 0; o.b = k > 0.55 ? 0 : 1; o.shade = k > 0.55 ? 1 : 1.8; o.gloss = 0.6; } }],
  keep: (x, y, z) => handSkin(Math.abs(x), y, z) > -0.04, bind: sided((x, y) => (y > 82 ? armBind(x, y) : [B.handR, B.fingR, 0.94])), own: (x, y, z) => (y > 82 ? ownArm(y) : x < 0 ? [AB.hand, AB.fing, 0.97] : z < Z - 1 ? [AB.hand, AB.index, 0.97] : [AB.hand, AB.ring, 0.97]), charts: [flat([1, 0, 0]), flat([-1, 0, 0]), flat([0, 0, -1]), flat([0, 0, 1]), ...sixWays({ scale: 0.7 })] }; }
