import { ball, bell, drape, both, bump, curve, egg, fbm, lines, mix, noise, rod, Sdf, sat, slab, smax, smin, smooth, strokes, turn, V3, within } from '../kit';
import type { Part } from '../part';
import { around, flat } from '../unwrap';

/** The head is sculpted around the point between the eyes: x to the side, y up, and here `f` = forward. */
export const EYE_Y = 165.5, HEAD_K = 1.06;
/** Middle of an eyeball and its radius, before scaling. */
export const EYE: V3 = [3.35, 0, 7.15], EYE_R = 1.86;
const p = (x: number, y: number, f: number): V3 => [x, y, -f];

/** Upper and lower edge of the eye opening, as angles up from the middle of the eyeball, by the angle sideways (+ = outwards). */
const A0 = -0.9, A1 = 1.02;
export const lidTop = (a: number) => { const t = (a - A0) / (A1 - A0); return t <= 0 || t >= 1 ? -0.06 + 0.06 * t : mix(-0.14, 0.02, t) + 0.47 * Math.pow(4 * t * (1 - t), 0.62) * (1.06 - 0.12 * t); };
export const lidLow = (a: number) => { const t = (a - A0) / (A1 - A0); return t <= 0 || t >= 1 ? -0.06 + 0.06 * t : mix(-0.14, 0.02, t) - 0.3 * Math.pow(4 * t * (1 - t), 0.75) * (0.85 + 0.3 * t); };

/** Skull, jaw and the big masses of the face. */
const mass = (() => {
  const cran = egg(p(0, 4.1, -0.9), [7.5, 8.9, 9.9]), front = egg(p(0, 4.7, 3.0), [6.5, 5.6, 6.5]), mid = egg(p(0, -3.6, 3.3), [5.5, 7.0, 5.5]), cheek = egg(p(4.6, -3.1, 5.4), [2.1, 1.7, 2.6], turn(0, 0.5, -0.25)), fill = egg(p(3.3, -6.4, 4.4), [2.5, 3.2, 3.5]), ramus = rod(p(5.6, -1.6, 0.8), p(5.05, -6.5, 1.6), 1.5, 1.6), jaw = rod(p(5.0, -6.7, 1.8), p(1.5, -10.25, 7.1), 1.6, 1.55), chin = egg(p(0, -10.3, 8.05), [2.1, 1.65, 1.9]), floor = egg(p(0, -8.0, 3.0), [4.6, 2.8, 5.4]), temple = egg(p(5.2, 1.6, 3.6), [1.9, 3.0, 3.2]);
  return (x: number, y: number, z: number) => { let d = smin(cran(x, y, z), front(x, y, z), 3); d = smin(d, mid(x, y, z), 3.5); d = smin(d, temple(x, y, z), 2); d = smin(d, cheek(x, y, z), 2.2); d = smin(d, fill(x, y, z), 2); d = smin(d, smin(ramus(x, y, z), jaw(x, y, z), 1.5), 2.4); d = smin(d, floor(x, y, z), 2); return smin(d, chin(x, y, z), 2.2); };
})();
const neck = (() => { const c = rod(p(0, -5, -1.2), p(0, -19, -2.2), 4.7, 5.4), m = rod(p(5.4, -4.5, -1.6), p(1.1, -20.5, 3.2), 1.0, 1.15), nape = rod(p(2.0, -3, -5.4), p(3.2, -18, -5.2), 2.0, 2.8), trap = rod(p(3, -13, -5.5), p(12, -21.5, -3.2), 2.2, 2.4), chest = egg(p(0, -30, 0.6), [17, 11.5, 9.6]), clav = rod(p(1.6, -20.9, 5.0), p(12, -19.4, 1.2), 0.75, 0.8), apple = egg(p(0, -13.6, 3.0), [1.1, 1.7, 1.3]); return (x: number, y: number, z: number) => { let d = smin(c(x, y, z), nape(x, y, z), 2.5); d = smin(d, trap(x, y, z), 3); d = smin(d, chest(x, y, z), 3); d = smin(d, m(x, y, z), 1.3); d = smin(d, apple(x, y, z), 1.2); return smin(d, clav(x, y, z), 1.2); }; })();
const nose = (() => { const br = rod(p(0, 1.9, 8.7), p(0, -2.7, 11.1), 0.6, 0.9), hump = egg(p(0, -0.7, 10.05), [0.66, 1.3, 0.62]), tip = egg(p(0, -3.5, 11.6), [1.22, 1.0, 1.12]), wing = egg(p(1.34, -3.95, 10.15), [0.84, 0.8, 1.25], turn(0.12, 0.42, 0)), root = egg(p(0, -2.4, 8.3), [2.15, 3.0, 1.75]), side = rod(p(0.75, 1.2, 8.1), p(1.0, -2.9, 9.9), 0.7, 0.9), hole = egg(p(0.66, -4.8, 10.6), [0.36, 0.5, 0.62], turn(0, 0.35, 0.25)); return { f: ((x, y, z) => { let d = smin(br(x, y, z), side(x, y, z), 0.9); d = smin(d, hump(x, y, z), 0.9); d = smin(d, root(x, y, z), 1.8); d = smin(d, tip(x, y, z), 0.9); return smin(d, wing(x, y, z), 0.45); }) as Sdf, hole }; })();
const mouthY = (x: number) => -7.05 + 0.055 * x * x - 0.1 * bell(x, 0.6); // corners a little up: a resting smile
const MOUTH = 2.85;
const lips = (() => { const ry = (x: number) => mouthY(x), F = (x: number) => 9.72 - 0.155 * x * x; const U: [number, number, number][] = [[2.8, 0.04, -0.12], [1.7, 0.26, 0.02], [0.6, 0.46, 0.14], [0, 0.38, 0.16]], D: [number, number, number][] = [[2.65, -0.08, -0.18], [1.35, -0.4, 0.02], [0, -0.54, 0.12]], row = (R: [number, number, number][]) => [...R.map(([x, y, f]) => p(-x, ry(x) + y, F(x) + f)), ...R.slice(0, -1).reverse().map(([x, y, f]) => p(x, ry(x) + y, F(x) + f))], up = curve(row(U), 24), lo = curve(row(D), 20); return { up: strokes([{ p: up, r: [0.12, 0.34, 0.42, 0.36, 0.42, 0.34, 0.12] }], 0.1).f, lo: strokes([{ p: lo, r: [0.14, 0.44, 0.56, 0.44, 0.14] }], 0.1).f }; })();
const ear = (() => { const C = p(7.35, -1.3, -0.7), m = turn(0.16, 0.42, 0.06), disc = egg(C, [0.7, 2.95, 1.75], m), P = (u: number, v: number, o: number): V3 => { const c = Math.cos(0.42), s = Math.sin(0.42); return p(7.55 + o * c + v * s * -1, -1.3 + u, -0.7 + v * c * -1 - o * s * -0 + 0); }; void P;
  const rim = strokes([{ p: curve([p(7.5, -0.9, 0.75), p(7.9, 0.9, 0.75), p(8.35, 1.75, -0.4), p(8.75, 1.35, -1.75), p(8.75, -0.3, -2.25), p(8.25, -2.1, -1.7), p(7.75, -3.3, -0.55)], 22), r: [0.3, 0.38, 0.42, 0.42, 0.38, 0.36, 0.4] }, { p: curve([p(7.95, 0.75, -0.35), p(8.3, -0.3, -1.15), p(8.05, -1.9, -0.95), p(7.75, -2.55, -0.1)], 12), r: [0.22, 0.34, 0.34, 0.3] }], 0.25).f, lobe = egg(p(7.5, -3.55, 0.05), [0.5, 0.85, 0.75]), trag = egg(p(7.45, -1.5, 0.95), [0.5, 0.65, 0.5]), bowl = egg(p(8.35, -1.2, 0.0), [0.75, 1.2, 0.8]);
  return within(p(7.8, -1.1, -0.6), 3.6, (x, y, z) => { let d = smax(disc(x, y, z), -bowl(x, y, z), 0.35); d = smin(d, rim(x, y, z), 0.3); d = smin(d, lobe(x, y, z), 0.5); return smin(d, trag(x, y, z), 0.3); }); })();

/** Creases of a face that has laughed into the wind: + cuts in, - raises. */
const age = lines([
  { p: curve([p(2.05, -3.9, 9.6), p(2.95, -5.5, 8.9), p(3.5, -6.9, 8.0)], 10), w: 0.75, h: 0.26, fade: [0.5, 1, 0.5, 0] }, // from the nose to the corners of the mouth
  { p: curve([p(1.55, -3.15, 10.3), p(2.12, -3.7, 9.7), p(2.05, -4.75, 9.5)], 10), w: 0.3, h: 0.16, fade: [0, 1, 0.8] }, // behind the wings of the nose
  { p: curve([p(1.3, -1.45, 9.0), p(2.6, -2.35, 9.1), p(4.3, -1.9, 8.0)], 12), w: 0.45, h: 0.11, fade: [0.2, 1, 0.8, 0] }, // under the eyes
  { p: curve([p(5.35, 0.25, 6.9), p(6.3, 0.75, 5.6)], 6), w: 0.28, h: 0.1, fade: [1, 0.7, 0] }, { p: curve([p(5.4, -0.15, 6.9), p(6.45, -0.2, 5.4)], 6), w: 0.28, h: 0.1, fade: [1, 0.7, 0] }, { p: curve([p(5.3, -0.55, 6.9), p(6.2, -1.15, 5.7)], 6), w: 0.28, h: 0.08, fade: [1, 0.7, 0] }, // laughter at the eyes
  { p: curve([p(0, 5.0, 9.6), p(2.2, 5.25, 9.3), p(4.3, 4.9, 8.0)], 10), w: 0.42, h: 0.07, fade: [1, 1, 0] }, { p: curve([p(0, 6.5, 9.2), p(2.0, 6.8, 8.9), p(3.9, 6.4, 7.8)], 10), w: 0.42, h: 0.06, fade: [1, 1, 0] }, // forehead
  { p: curve([p(0.55, 2.6, 9.6), p(0.65, 3.9, 9.6)], 5), w: 0.3, h: 0.1, fade: [0.3, 1, 0] }, // between the brows
  { p: [p(0, -5.3, 10.2), p(0, -6.3, 10.2)], w: 0.42, h: 0.14, fade: [0.6, 1, 0.8] }, // above the lip
]);

/** Skin of head and neck for one side; `x` is never negative. */
function face(x: number, y: number, z: number) {
  const f = -z; let d = mass(x, y, z); if (y < 1) d = smin(d, neck(x, y, z), 1.6); if (x > 5) d = smin(d, ear(x, y, z), 0.5); if (f < 4 || y < -13 || y > 9) return d;
  const brow = rod(p(0, 2.15, 8.75), p(5.0, 2.6, 6.9), 0.85, 0.9)(x, y, z), muzzle = egg(p(0, -7.1, 6.9), [3.3, 3.3, 2.75])(x, y, z); d = smin(d, brow, 1.5); d = smin(d, muzzle, 1.6);
  d = smax(d, -egg(p(3.5, 0.0, 9.5), [2.2, 1.4, 1.6], turn(0, 0.35, 0))(x, y, z), 1.6); // sockets
  d = smin(d, nose.f(x, y, z), 1.1);
  // lids wrap the eyeball
  const ex = x - EYE[0], ey = y, ef = f - EYE[2], er = Math.sqrt(ex * ex + ey * ey + ef * ef); if (er < 5) { const a = Math.atan2(ex, ef), e = Math.asin(Math.max(-1, Math.min(1, ey / (er || 1)))), top = lidTop(a), low = lidLow(a), crease = bump(e - top - 0.34, 0.17) * 0.17 * smooth(1.3, 0.5, Math.abs(a)), lid = er - (EYE_R + 0.3 + 0.05 * bell(e - top - 0.1, 0.12) * (e > 0 ? 1 : 0) + 0.04 * bell(e - low + 0.08, 0.1)); d = smin(d, lid, 1.1) + crease; const open = Math.max(e - top, low - e, (a - A1) * 0.6, (A0 - a) * 0.6) * er; d = smax(d, -Math.max(open, er - EYE_R - 0.3 - 0.65 * smooth(A0, A0 + 0.5, a) * smooth(A1, A1 - 0.4, a), -(ef + 0.2)), 0.1); d = Math.max(d, -(er - EYE_R - 0.02)); d = smin(d, egg(p(1.9, -0.2, 8.1), [0.45, 0.36, 0.55])(x, y, z), 0.15); }
  // mouth: lips, the line between them, and the room behind it
  if (y < -4.5 && y > -11) { const ly = mouthY(x); d = smin(d, lips.up(x, y, z), 0.35); d = smin(d, lips.lo(x, y, z), 0.35); d += 0.2 * bump(y + 8.85, 0.8) * smooth(2.6, 0.6, x) * smooth(7.5, 9, f); const gap = Math.max(Math.abs(y - ly) - 0.05 - 0.1 * smooth(9.4, 8.4, f), x - MOUTH, 7.2 - f), room = egg(p(0, -7.5, 6.9), [2.5, 1.5, 1.7])(x, y, z); d = smax(d, -Math.min(gap, room), 0.07); }
  d = smax(d, -nose.hole(x, y, z), 0.22); d = smin(d, egg(p(3.3, -4.9, 6.9), [1.9, 2.0, 1.6])(x, y, z), 2.0);
  return d + age(x, y, z);
}

/** Small bends that make the two halves of a face differ. */
const lean = (x: number, y: number, f: number) => x + 0.22 * bell(y + 2.4, 2.2) * smooth(7.5, 10, f) - 0.1 * bell(y + 8, 2.5) * smooth(5, 8, f);
const skinF: Sdf = (x, y, z) => { const q = lean(x, y, -z); return face(q < 0 ? -q : q, y, z); };
const teeth = both(((t) => (x, y, z) => smax(Math.abs(Math.hypot(x, (-z - 5.4)) - 3.55) - 0.28, Math.abs(y + 6.95) - 0.62, 0.15) + 0.05 * bump(((x * 1.45 + 0.5) % 1) - 0.5, 0.12) * t)(1)) as Sdf;

/** Brow hairs, laid on the brow ridge. */
const brows = (() => { const S = []; for (let i = 0; i < 200; i++) { const t = (i % 40) / 39, row = Math.floor(i / 40) * 0.55 - 0.3 + 0.4 * noise(i * 5.1, 2, 7), x = mix(1.25, 5.2, t), y = 1.95 + 0.85 * Math.sin(t * 2.3) - 0.45 * t * t + (row - 0.6) * 0.3 * (1 - 0.45 * t), a = mix(1.25, 0.0, sat(t * 1.35)) + (noise(i * 3.3, 1, 1) - 0.5) * 0.5 - row * 0.1, L = mix(0.85, 1.05, noise(i * 1.7, 4, 2)) * (1 - 0.3 * t), on = (X: number, Y: number, up: number) => drape(skinF, p(X, Y, 13), [0, 0, 1], up); S.push({ p: [on(x, y, 0), on(x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.5, 0.1), on(x + Math.cos(a - 0.4) * L, y + Math.sin(a - 0.4) * L * 0.85, 0.02)], r: [0.05, 0.085, 0.02] }); } return both(strokes(S, 0.02).f); })();

const scale = (g: Sdf): Sdf => (x, y, z) => g(x / HEAD_K, (y - EYE_Y) / HEAD_K, z / HEAD_K) * HEAD_K;
export const headSkin = scale(skinF);

/** Most texels for the face, few for what hair and collar cover. */
export const HEAD_CHARTS = (() => { const ear = (x: number, y: number, z: number) => Math.abs(x) > 8.1 && y > 157 && y < 169 && z > -2.5 && z < 4.5, neck = (_x: number, y: number, z: number) => y < 153.5 - Math.max(0, z + 1) * 0.1, back = (_x: number, _y: number, z: number) => z > 1.5; return [
  around([0, 160, 1], 9.5, 180, { where: (x, y, z) => !ear(x, y, z) && !neck(x, y, z) && !back(x, y, z) }), around([0, 160, 1], 9.5, 0, { scale: 0.3, where: (x, y, z) => back(x, y, z) && !neck(x, y, z) && !ear(x, y, z) }), flat([0, 1, 0.1], [0, 0, -1], { scale: 0.3, where: (_, y) => y > 170 }), around([0, 150, 2], 7, 180, { scale: 0.5, where: (x, y, z) => neck(x, y, z) || y < 153 }), flat([0, -1, -0.25], [0, 0, -1], { scale: 0.5, where: (_, y) => y < 158 && y > 148 }),
  ...[1, -1].flatMap((s) => [flat([s, 0, -0.45], [0, 1, 0], { where: (x, y, z) => x * s > 0 && ear(x, y, z), bias: 0.2, scale: 0.8 }), flat([s * 0.5, 0, 1], [0, 1, 0], { where: (x, y, z) => x * s > 0 && ear(x, y, z), scale: 0.4 })])]; })();

export function headA(): Part {
  return {
    name: 'head.a', lo: [-19, 136, -15], hi: [19, 181, 13], cell: 0.13, tris: [4200, 1300, 320], texel: 15, slots: ['skin', 'blush', 'hair', 'white'],
    layers: [{ f: headSkin, paint: (o, X, Y, Z, n) => { const x = Math.abs(X / HEAD_K), y = (Y - EYE_Y) / HEAD_K, f = -Z / HEAD_K; paintSkin(o, x, y, f, n); } }, { f: scale(teeth), paint: (o) => { o.d = 1; o.shade = 0.9; o.gloss = 0.5; } }, { f: scale(brows), paint: (o) => { o.c = 1; } }],
    charts: HEAD_CHARTS, bind: () => [3, 3, 0], keep: (x, y) => y > 137,
  };
}
function paintSkin(o: { b: number; c: number; d: number; shade: number; gloss: number }, x: number, y: number, f: number, n: V3) {
  const front = smooth(2, 6, f), lip = Math.max(0, 1 - Math.min(Math.abs(lips.up(x, y, -f)), Math.abs(lips.lo(x, y, -f))) / 0.12) * smooth(2.5, 2.1, x), fl = fbm(x * 0.9, y * 0.9, f * 0.9, 3);
  let r = 0.1 * fl; r += 0.34 * bell(Math.hypot(x - 4.6, (y + 3.3) * 1.1), 2.2) * front; r += 0.42 * bell(Math.hypot(x, y + 3.8, f - 11.4), 1.7); r += 0.45 * smooth(6.9, 8.2, x) * smooth(-6, -3, y) * smooth(4, 2, Math.abs(y + 1)); r += 0.15 * bell(y + 10.9, 1.5) * bell(x, 2) * front; r += 0.25 * bell(Math.hypot(x - 3.3, y + 1.2), 1.5) * front;
  const inside = f < 9.1 - 0.155 * x * x && y > -9 && y < -6 && x < 2.6 && f > 4 ? 1 : 0; r = Math.max(r, lip * 0.62, inside); o.b = sat(r); void n;
  const beard = smooth(-4.6, -6.5, y) * smooth(-14, -12.5, y) * smooth(0.5, 2.5, f) * (1 - lip), sides = smooth(-1, -4, y) * bell(x - 6.3, 1.0) * smooth(0, 1.5, f) * smooth(6, 4, f), up = bell(y + 5.9, 0.7) * smooth(3, 2.2, x) * front; o.c = sat(Math.max(beard * smooth(2.0, 3.6, x * 0.6 + Math.max(0, -8.2 - y) * 2), sides, up * 0.85) * (0.28 + 0.25 * (noise(x * 7, y * 7, f * 7) - 0.5))); o.b *= 1 - o.c;
  o.shade = 0.93 + 0.14 * fl; if (inside) o.shade = 0.35; o.gloss = 0.35 + 0.35 * bell(x, 1.6) * front * (y > -5 ? 1 : 0) + lip * 0.35;
}

/** Eyeballs. The iris is drawn by the shader, which needs no texture: uv is the place on the ball as seen from the front. */
export function eyeA(): Part {
  const b = ball(p(...EYE), EYE_R - 0.03), cornea = ball(p(EYE[0], EYE[1], EYE[2] + 0.62), EYE_R - 0.46), f = scale(both((x, y, z) => smin(b(x, y, z), cornea(x, y, z), 0.15)));
  return { name: 'eye.a', kind: 1, uv: (X, Y) => [((Math.abs(X) / HEAD_K - EYE[0]) / EYE_R) * 0.5 + 0.5, ((Y - EYE_Y) / HEAD_K / EYE_R) * 0.5 + 0.5], lo: [-7, 161, -11], hi: [7, 170, -3], cell: 0.14, tris: [420, 160, 48], texel: 0, slots: ['white', 'iris', 'dark', 'dark'], charts: [], keep: (_x, _y, z) => z < -EYE[2] * HEAD_K + 0.5, bind: (x) => [x < 0 ? 24 : 25, 24, 0],
    layers: [{ f, paint: (o, X, Y) => { const r = Math.hypot(Math.abs(X / HEAD_K) - EYE[0], (Y - EYE_Y) / HEAD_K) / EYE_R; o.b = r < 0.47 ? 1 : 0; if (r < 0.2) { o.b = 0; o.c = 1; } } }] };
}
