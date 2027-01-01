import { ball, bell, clamp, dice, drape, both, bump, curve, egg, fbm, lines, mix, noise, rod, Sdf, sat, slab, smax, smin, smooth, strokes, table, turn, V3, within, specks } from '../kit';
import { B } from '../../../src/render/bones';
import type { Part } from '../part';
import { around, flat } from '../unwrap';

/** The head is sculpted around the point between the eyes: x to the side, y up, and here `f` = forward. */
export const EYE_Y = 165.5, HEAD_K = 1.13;
/** Middle of an eyeball and its radius, before scaling. */
export const EYE: V3 = [3.35, 0, 7.15], EYE_R = 1.86;
const p = (x: number, y: number, f: number): V3 => [x, y, -f];

/** Upper and lower edge of the eye opening, as angles up from the middle of the eyeball, by the angle sideways (+ = outwards). */
const A0 = -0.9, A1 = 1.02;
export const lidTop = (a: number) => { const t = (a - A0) / (A1 - A0); return t <= 0 || t >= 1 ? -0.06 + 0.06 * t : mix(-0.14, 0.02, t) + 0.37 * Math.pow(4 * t * (1 - t), 0.6) * (1.1 - 0.2 * t); };
export const lidLow = (a: number) => { const t = (a - A0) / (A1 - A0); return t <= 0 || t >= 1 ? -0.06 + 0.06 * t : mix(-0.14, 0.02, t) - 0.25 * Math.pow(4 * t * (1 - t), 0.75) * (0.8 + 0.4 * t); };

/** Lowest edge of the hair (cm above the eyes) by the angle around the head: 0 = front, 180 = back. */
const EDGE = table([[0, 7.0], [20, 7.5], [36, 7.3], [50, 5.0], [61, 2.4], [70, -0.2], [79, -0.9], [86, 1.6], [104, 2.2], [122, -1.4], [140, -5.4], [180, -7.2]]);
/** How deep inside the hair a place on the scalp is, in cm; negative = bare skin. World coordinates. */
export const inHair = (x: number, y: number, z: number) => (y - EYE_Y) / HEAD_K - EDGE((Math.atan2(Math.abs(x), -(z + 0.4)) * 180) / Math.PI, 1);

/** Skull, jaw and the big masses of the face. */
const mass = (() => {
  const cran = egg(p(0, 4.1, -0.9), [7.5, 8.9, 9.9]), front = egg(p(0, 4.7, 3.0), [6.5, 5.6, 6.5]), mid = egg(p(0, -3.6, 3.3), [5.5, 7.0, 5.5]), cheek = egg(p(4.55, -2.75, 5.7), [2.15, 1.75, 2.6], turn(0, 0.5, -0.25)), fill = egg(p(3.3, -6.4, 4.4), [2.5, 3.2, 3.5]), ramus = rod(p(5.6, -1.6, 0.8), p(5.05, -6.5, 1.6), 1.5, 1.6), jaw = rod(p(5.25, -6.5, 1.9), p(1.6, -9.75, 7.2), 1.6, 1.55), chin = egg(p(0, -9.95, 8.2), [2.2, 1.6, 1.9]), floor = egg(p(0, -8.0, 3.0), [4.6, 2.8, 5.4]), temple = egg(p(5.2, 1.6, 3.6), [1.9, 3.0, 3.2]);
  return (x: number, y: number, z: number) => { let d = smin(cran(x, y, z), front(x, y, z), 3); d = smin(d, mid(x, y, z), 3.5); d = smin(d, temple(x, y, z), 2); d = smin(d, cheek(x, y, z), 2.2); d = smin(d, fill(x, y, z), 2); d = smin(d, smin(ramus(x, y, z), jaw(x, y, z), 1.5), 2.4); d = smin(d, floor(x, y, z), 2); return smin(d, chin(x, y, z), 2.2); };
})();
const neck = (() => { const c = rod(p(0, -5, -1.2), p(0, -19, -2.2), 4.7, 5.4), m = rod(p(5.4, -4.5, -1.6), p(1.3, -20.5, 3.0), 1.0, 1.0), nape = rod(p(2.0, -3, -5.4), p(3.2, -18, -5.2), 2.0, 2.8), trap = rod(p(3, -13, -5.5), p(12, -21.5, -3.2), 2.2, 2.4), chest = egg(p(0, -30, 0.6), [17, 11.5, 9.6]), clav = rod(p(1.6, -20.7, 4.8), p(10, -20.6, 0.2), 0.6, 0.35), apple = egg(p(0, -13.4, 2.7), [1.0, 1.6, 1.0]); return (x: number, y: number, z: number) => { let d = smin(c(x, y, z), nape(x, y, z), 2.5); d = smin(d, trap(x, y, z), 3); d = smin(d, chest(x, y, z), 3); d = smin(d, m(x, y, z), 2.4); d = smin(d, apple(x, y, z), 2); return smin(d, clav(x, y, z), 2.2); }; })();
const nose = (() => { const br = rod(p(0, 1.5, 8.3), p(0, -2.4, 10.55), 0.5, 0.75), hump = egg(p(0, -0.95, 9.75), [0.62, 1.15, 0.6]), tip = egg(p(0, -2.95, 10.95), [1.0, 0.9, 1.0]), wing = egg(p(1.24, -3.3, 9.85), [0.66, 0.74, 1.05], turn(0.12, 0.42, 0)), root = egg(p(0, -2.7, 8.5), [1.5, 2.4, 1.6]), side = rod(p(0.36, 2.4, 7.9), p(0.78, -2.5, 9.85), 0.4, 0.68), post = rod(p(0, -3.4, 11.05), p(0, -4.0, 9.8), 0.34, 0.36), hole = egg(p(0.62, -4.08, 10.15), [0.34, 0.42, 0.6], turn(0, 0.35, 0.25)); return { f: ((x, y, z) => { let d = smin(br(x, y, z), side(x, y, z), 1.1); d = smin(d, hump(x, y, z), 0.9); d = smin(d, root(x, y, z), 1.5); d = smin(d, tip(x, y, z), 0.85); d = smin(d, wing(x, y, z), 0.32); return smin(d, post(x, y, z), 0.4); }) as Sdf, hole }; })();
const mouthY = (x: number) => -6.5 + 0.075 * x * x - 0.1 * bell(x, 0.6); // corners a little up: a resting smile
const MOUTH = 3.0;
/** The mouth is sculpted a little open, so that the lips are really two; the rest pose shuts it (`shut` of the joints in wardrobe.ts). Half the opening: */
const gapAt = (x: number) => 0.3 * Math.sqrt(Math.max(0, 1 - (x / MOUTH) ** 2));
const lips = (() => { const ry = (x: number, dn = 1) => mouthY(x) + dn * gapAt(x), F = (x: number) => 9.72 - 0.15 * x * x; const U: [number, number, number][] = [[2.95, 0.05, -0.16], [1.8, 0.24, 0.0], [0.6, 0.4, 0.08], [0, 0.33, 0.1]], D: [number, number, number][] = [[2.75, -0.07, -0.2], [1.4, -0.36, 0.0], [0, -0.48, 0.06]], row = (R: [number, number, number][], dn: number) => [...R.map(([x, y, f]) => p(-x, ry(x, dn) + y, F(x) + f)), ...R.slice(0, -1).reverse().map(([x, y, f]) => p(x, ry(x, dn) + y, F(x) + f))], up = curve(row(U, 1), 24), lo = curve(row(D, -1), 20); return { up: strokes([{ p: up, r: [0.1, 0.27, 0.35, 0.31, 0.35, 0.27, 0.1] }], 0.1).f, lo: strokes([{ p: lo, r: [0.12, 0.38, 0.47, 0.38, 0.12] }], 0.1).f }; })();
const ear = (() => { const C = p(7.35, -1.3, -0.7), m = turn(0.16, 0.42, 0.06), disc = egg(C, [0.72, 3.25, 2.15], m);
  const rim = strokes([{ p: curve([p(7.5, -0.9, 0.75), p(7.9, 0.9, 0.75), p(8.35, 1.75, -0.4), p(8.75, 1.35, -1.75), p(8.75, -0.3, -2.25), p(8.25, -2.1, -1.7), p(7.75, -3.3, -0.55)], 22), r: [0.3, 0.38, 0.42, 0.42, 0.38, 0.36, 0.4] }, { p: curve([p(7.95, 0.75, -0.35), p(8.3, -0.3, -1.15), p(8.05, -1.9, -0.95), p(7.75, -2.55, -0.1)], 12), r: [0.22, 0.34, 0.34, 0.3] }], 0.25).f, lobe = egg(p(7.5, -3.55, 0.05), [0.5, 0.85, 0.75]), trag = egg(p(7.45, -1.5, 0.95), [0.5, 0.65, 0.5]), bowl = egg(p(8.45, -1.2, -0.05), [0.62, 1.15, 0.75]);
  return within(p(7.8, -1.1, -0.6), 3.6, (x, y, z) => { let d = smax(disc(x, y, z), -bowl(x, y, z), 0.3); d = smin(d, rim(x, y, z), 0.3); d = smin(d, lobe(x, y, z), 0.5); return smin(d, trag(x, y, z), 0.3); }); })();

/** Creases of a face that has laughed into the wind: + cuts in, - raises. */
const age = lines([
  { p: curve([p(1.95, -3.4, 9.7), p(2.95, -4.85, 9.0), p(3.6, -6.2, 8.1)], 10), w: 0.75, h: 0.26, fade: [0.5, 1, 0.5, 0] }, // from the nose to the corners of the mouth
  { p: curve([p(1.5, -2.65, 10.3), p(2.05, -3.2, 9.7), p(1.95, -4.2, 9.5)], 10), w: 0.3, h: 0.16, fade: [0, 1, 0.8] }, // behind the wings of the nose
  { p: curve([p(1.3, -1.45, 9.0), p(2.6, -2.35, 9.1), p(4.3, -1.9, 8.0)], 12), w: 0.45, h: 0.11, fade: [0.2, 1, 0.8, 0] }, // under the eyes
  { p: curve([p(5.35, 0.25, 6.9), p(6.3, 0.75, 5.6)], 6), w: 0.28, h: 0.1, fade: [1, 0.7, 0] }, { p: curve([p(5.4, -0.15, 6.9), p(6.45, -0.2, 5.4)], 6), w: 0.28, h: 0.1, fade: [1, 0.7, 0] }, { p: curve([p(5.3, -0.55, 6.9), p(6.2, -1.15, 5.7)], 6), w: 0.28, h: 0.08, fade: [1, 0.7, 0] }, // laughter at the eyes
  { p: curve([p(0, 5.0, 9.6), p(2.2, 5.25, 9.3), p(4.3, 4.9, 8.0)], 10), w: 0.42, h: 0.12, fade: [1, 1, 0] }, { p: curve([p(0, 6.5, 9.2), p(2.0, 6.8, 8.9), p(3.9, 6.4, 7.8)], 10), w: 0.42, h: 0.1, fade: [1, 1, 0] }, // forehead
  { p: curve([p(0.55, 2.6, 9.6), p(0.65, 3.9, 9.6)], 5), w: 0.3, h: 0.1, fade: [0.3, 1, 0] }, // between the brows
  { p: [p(0, -4.75, 10.2), p(0, -5.75, 10.2)], w: 0.42, h: 0.14, fade: [0.6, 1, 0.8] }, // above the lip
]);

const socket = egg(p(3.15, 0.1, 9.75), [2.35, 1.5, 1.75], turn(0, 0.3, 0)), browBone = rod(p(0, 2.25, 8.75), p(5.0, 2.65, 6.95), 0.85, 0.95), muzzleEgg = egg(p(0, -6.5, 6.9), [3.3, 3.1, 2.7]), caruncle = egg(p(1.78, -0.24, 8.0), [0.4, 0.3, 0.5]), roomEgg = egg(p(0, -6.95, 6.9), [2.5, 1.5, 1.7]), dimple = egg(p(3.4, -4.4, 6.9), [1.9, 1.9, 1.6]);
/** The light mesh has no nostrils at all: dark holes need paint, not triangles. */
let shallow = false;
/** Skin of head and neck for one side; `x` is never negative. */
function face(x: number, y: number, z: number) {
  const f = -z; let d = mass(x, y, z); if (y < 1) d = smin(d, neck(x, y, z), 1.6); if (x > 5) d = smin(d, ear(x, y, z), 0.5); if (f < 4 || y < -13 || y > 9) return d;
  d = smin(d, browBone(x, y, z), 1.5); d = smin(d, muzzleEgg(x, y, z), 1.6);
  d = smax(d, -socket(x, y, z), 1.5); // sockets
  d = smin(d, nose.f(x, y, z), 1.1);
  // lids wrap the eyeball
  const ex = x - EYE[0], ey = y, ef = f - EYE[2], er = Math.sqrt(ex * ex + ey * ey + ef * ef); if (er < 5) { const a = Math.atan2(ex, ef), e = Math.asin(Math.max(-1, Math.min(1, ey / (er || 1)))), top = lidTop(a), low = lidLow(a), crease = bump(e - top - 0.34, 0.17) * 0.17 * smooth(1.3, 0.5, Math.abs(a)) * smooth(0.5, 1.5, x), lid = er - (EYE_R + 0.3 + 0.05 * bell(e - top - 0.1, 0.12) * (e > 0 ? 1 : 0) + 0.04 * bell(e - low + 0.08, 0.1)); d = smin(d, lid, 1.1) + crease; const open = Math.max(e - top, low - e, (a - A1) * 0.6, (A0 - a) * 0.6) * er; d = smax(d, -Math.max(open, er - EYE_R - 0.3 - 0.65 * smooth(A0, A0 + 0.5, a) * smooth(A1, A1 - 0.4, a), -(ef + 0.2)), 0.1); d = Math.max(d, -(er - EYE_R - 0.02)); d = smin(d, caruncle(x, y, z), 0.15); }
  // mouth: lips, the line between them, and the room behind it
  if (y < -4 && y > -11) { const ly = mouthY(x); d = smin(d, lips.up(x, y, z), 0.35); d = smin(d, lips.lo(x, y, z), 0.35); d += 0.2 * bump(y + 8.45, 0.75) * smooth(2.6, 0.6, x) * smooth(7.5, 9, f); const gap = Math.max(Math.abs(y - ly) - gapAt(x) - 0.02 - 0.15 * smooth(9.4, 8.4, f) * smooth(MOUTH, 2, x), x - MOUTH, 7.2 - f), room = roomEgg(x, y, z); d = smax(d, -Math.min(gap, room), 0.07); }
  if (!shallow) d = smax(d, -nose.hole(x, y, z), 0.22); d = smin(d, dimple(x, y, z), 2.0);
  return d + age(x, y, z);
}

/** Small bends that make the two halves of a face differ. */
const lean = (x: number, y: number, f: number) => x + 0.22 * bell(y + 2.4, 2.2) * smooth(7.5, 10, f) - 0.1 * bell(y + 7.4, 2.5) * smooth(5, 8, f);
const skinF: Sdf = (x, y, z) => { const q = lean(x, y, -z); return face(q < 0 ? -q : q, y - 0.055 * q * bell(y + 6.4, 1.6) * smooth(5, 8, -z), z); };
const teeth: Sdf = (x, y, z) => { const a = Math.atan2(Math.abs(x), -z - 4.6), r = Math.hypot(x * 0.92, -z - 4.6), g = Math.abs(((a * 4.1 + 0.5) % 1) - 0.5) * 2; return smax(smax(Math.abs(r - 4.15) - 0.22, Math.abs(y + 6.1 - 0.035 * x * x) - 0.62 + 0.1 * g ** 3, 0.18), a - 1.0, 0.1) + 0.07 * smooth(0.8, 1, g); };
/** Lower teeth and tongue: they go down with the jaw. */
const lowTeeth: Sdf = (x, y, z) => smin(egg(p(0, -8.1, 6.6), [1.9, 0.5, 2.0])(x, y, z), smax(teeth(x, y + 1.7, z - 0.25), y + 7.45, 0.1), 0.1);

/** Middle line of a brow: height by the place sideways, and its half width. */
const browY = (x: number) => { const t = (x - 1.15) / 4.15; return 1.75 + 0.95 * Math.sin(t * 2.2) - 0.5 * t * t; }, browW = (x: number) => { const t = (x - 1.15) / 4.15; return 0.52 * smooth(-0.1, 0.18, t) * (1 - 0.72 * sat(t) ** 1.6) * smooth(1.08, 0.9, t); };
/** Single hairs, laid on the brow ridge. */
const brows = (() => { const S = [], rnd = dice(5); for (let i = 0; i < 300; i++) { const side = i % 2 ? 1 : -1, t = ((i >> 1) + rnd(0, 0.9)) / 150, x = mix(1.15, 5.15, t), row = rnd(-1, 0.75), y = browY(x) + row * browW(x) * 0.85, a = mix(1.35, -0.15, sat(t * 1.5)) + rnd(-0.28, 0.28) - row * 0.25, L = rnd(0.6, 0.95) * (1 - 0.35 * t), on = (X: number, Y: number, up: number) => drape(skinF, p(X * side, Y, 13), [0, 0, 1], up); S.push({ p: [on(x, y, -0.03), on(x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.5, 0.01), on(x + Math.cos(a - 0.4) * L, y + Math.sin(a - 0.4) * L * 0.85, -0.03)], r: [0.04, 0.062, 0.015] }); } return strokes(S, 0.02).f; })();

const scale = (g: Sdf): Sdf => (x, y, z) => g(x / HEAD_K, (y - EYE_Y) / HEAD_K, z / HEAD_K) * HEAD_K;
export const headSkin = scale(skinF);
const headHull: Sdf = (x, y, z) => { shallow = true; const d = headSkin(x, y, z); shallow = false; return d; };
/** Neck and upper chest alone: what collars are built around. */
export const neckSkin = scale(both(neck));

/** Most texels for the face, few for what hair and collar cover. */
export const HEAD_CHARTS = (() => { const ear = (x: number, y: number, z: number) => Math.abs(x) > 8.1 && y > 157 && y < 169 && z > -2.5 && z < 4.5, neck = (_x: number, y: number, z: number) => y < 153.5 - Math.max(0, z + 1) * 0.1, back = (_x: number, _y: number, z: number) => z > 1.5; return [
  around([0, 160, 1], 9.5, 180, { where: (x, y, z) => !ear(x, y, z) && !neck(x, y, z) && !back(x, y, z) }), around([0, 160, 1], 9.5, 0, { scale: 0.3, where: (x, y, z) => back(x, y, z) && !neck(x, y, z) && !ear(x, y, z) }), flat([0, 1, 0.1], [0, 0, -1], { scale: 0.3, where: (_, y) => y > 170 }), around([0, 150, 2], 7, 180, { scale: 0.72, where: (x, y, z) => neck(x, y, z) || y < 153 }), flat([0, -1, -0.25], [0, 0, -1], { scale: 0.7, where: (_, y) => y < 158 && y > 148 }),
  flat([0, -0.8, -0.6], [0, 0.6, -0.8], { bias: 0.1, where: (x, y, z) => Math.abs(x) < 2.6 && y < EYE_Y - 3.2 * HEAD_K && y > EYE_Y - 5.4 * HEAD_K && z < -9.2 * HEAD_K }), // under the nose
  ...[1, -1].flatMap((s) => [flat([s, 0, -0.45], [0, 1, 0], { where: (x, y, z) => x * s > 0 && ear(x, y, z), bias: 0.2, scale: 0.8 }), flat([s * 0.5, 0, 1], [0, 1, 0], { where: (x, y, z) => x * s > 0 && ear(x, y, z), scale: 0.4 })])]; })();

export function headA(): Part {
  return {
    name: 'head.a', hull: headHull, lo: [-19, 128, -15], hi: [19, 181, 13], cell: 0.13, tris: [3000, 800, 280], texel: 15, slots: ['skin', 'blush', 'hair', 'white'],
    layers: [{ f: headSkin, paint: (o, X, Y, Z, n) => { const x = Math.abs(X / HEAD_K), y = (Y - EYE_Y) / HEAD_K, f = -Z / HEAD_K; paintSkin(o, x, y, f, n); } }, { f: scale(brows), paint: (o) => { o.c = 1; o.shade = 0.8; } }],
    charts: HEAD_CHARTS, bind: bindHead, morphs: [smile, worry], keep: (x, y) => y > (Math.abs(x) < 8 ? 129.5 : 141), under: { 'hair.short': (x, y, z) => Math.max(2.2 - inHair(x, y, z), Math.abs(x) > 8.4 && y < EYE_Y + 3.4 ? 1 : -9) },
    focus: (X, Y, Z) => { const x = Math.abs(X / HEAD_K), y = (Y - EYE_Y) / HEAD_K, f = -Z / HEAD_K; return inHair(X, Y, Z) > 1 ? 0.15 : y < -13.5 ? 0.35 : f < 2 ? 0.5 : 1 + 2.0 * bell(Math.hypot(x - EYE[0], y), 2) + 1.2 * bell(Math.hypot(x * 0.6, y + 6.5), 2) + 1.5 * bell(Math.hypot(x - 2.9, y + 6.3), 0.9) + 0.5 * bell(Math.hypot(x, y + 3, f - 10.5), 2); },
  };
}
function paintSkin(o: { b: number; c: number; d: number; shade: number; gloss: number; deep: number }, x: number, y: number, f: number, _n: V3) {
  const front = smooth(2, 6, f), lip = smooth(0.16, 0.02, Math.min(lips.up(x, y, -f), lips.lo(x, y, -f))) * smooth(2.9, 2.3, x), fl = fbm(x * 0.9, y * 0.9, f * 0.9, 3), spot = noise(x * 2.6, y * 2.6, f * 2.6);
  // blood shows where the skin is thin: cheeks, nose, ears, chin, around the eyes
  let r = 0.14 * fl; r += 0.34 * bell(Math.hypot(x - 4.4, (y + 2.7) * 1.1), 2.0) * front; r += 0.42 * bell(Math.hypot(x, y + 3.3, f - 11.4), 1.6); r += 0.45 * smooth(6.9, 8.2, x) * smooth(-6, -3, y) * smooth(4, 2, Math.abs(y + 1)); r += 0.13 * bell(y + 10.2, 1.4) * bell(x, 2) * front; r += 0.08 * bell(Math.hypot(x - 3.3, y + 1.1), 1.3) * front;
  // freckles and sun spots over nose, cheeks and forehead
  { const m = bell(Math.hypot(x - 2.4, (y + 2.0) * 1.2), 2.5) + 0.35 * smooth(2, 5, y); if (m > 0.05) r += 0.5 * specks(x, y, f, 0.55, 0.55) * m * front; }
  r = Math.max(r, 0.7 * smooth(0.12, -0.02, caruncle(x, y, -f))); /* the wet corner of the eye */
  const inside = f < 9.05 - 0.15 * x * x && y > -8.8 && y < -5.3 && x < 2.7 && f > 4 ? 1 : 0; r = Math.max(r, lip * 0.6, inside);
  // three days without a razor
  const beard = smooth(-4.2, -6.1, y) * smooth(-13.5, -12, y) * smooth(0.5, 2.5, f) * (1 - lip) * smooth(2.0, 3.6, x * 0.6 + Math.max(0, -7.6 - y) * 2), sides = smooth(-1, -4, y) * bell(x - 6.5, 1.0) * smooth(0, 1.5, f) * smooth(6, 4, f), up = bell(y + 5.35, 0.65) * smooth(3, 2.2, x) * front; o.c = sat(Math.max(beard, sides, up * 0.9) * (0.24 + 0.34 * (noise(x * 8, y * 8, f * 8) - 0.45)));
  // brows fade into the skin; lashes line the lids
  if (f > 5) { const w = browW(x), e = w > 0.02 ? Math.abs(y - browY(x)) / w : 9; o.c = Math.max(o.c, smooth(1.2, 0.6, e) * 0.9); const ex = x - EYE[0], ef = f - EYE[2], er = Math.hypot(ex, y, ef); if (er < EYE_R + 0.6 && ef > 0) { const a = Math.atan2(ex, ef), q = Math.asin(Math.max(-1, Math.min(1, y / er))), t = q - lidTop(a), l = lidLow(a) - q, on = smooth(A0 + 0.08, A0 + 0.3, a) * smooth(A1 + 0.16, A1 - 0.02, a); o.c = Math.max(o.c, 0.9 * smooth(0.075, 0.02, t) * (t > -0.12 ? 1 : 0) * on, 0.3 * smooth(0.06, 0.01, l) * (l > -0.1 ? 1 : 0) * on); if (l > -0.1 && l < 0.1) r = Math.max(r, 0.5 * (1 - Math.abs(l) * 10)); } }
  // the scalp is dark where hair grows, so a parting or a cropped head never looks like a wig
  { const h = inHair(x * HEAD_K, y * HEAD_K + EYE_Y, -f * HEAD_K) + 0.5 * (noise(x * 2.2, y * 2.2, f * 2.2) - 0.5); o.c = Math.max(o.c, 0.85 * smooth(-0.35, 0.5, h)); }
  const nostril = smooth(0.24, 0.0, nose.hole(x, y, -f)); r = Math.max(r, 0.8 * nostril);
  o.b = sat(r) * (1 - o.c); o.shade = (0.95 + 0.12 * fl - 0.1 * smooth(0.72, 0.85, spot) * front * smooth(-5, -2, y)) * (1 - 0.25 * o.deep); if (inside) o.shade = 0.35; o.shade *= 1 - 0.8 * nostril; o.shade *= 1 - 0.5 * smooth(gapAt(x) + 0.16, gapAt(x), Math.abs(y - mouthY(x))) * smooth(MOUTH + 0.25, MOUTH - 0.1, x) * smooth(7, 8, f); o.gloss = nostril > 0.3 ? 0 : 0.34 + 0.34 * bell(x, 1.5) * front * (y > -4.5 ? 1 : 0) + 0.12 * bell(Math.hypot(x - 4.2, y + 2), 1.4) * front + lip * 0.3; o.gloss *= 1 - 0.95 * o.c; /* hair drawn on the skin must not shine like skin */
}
/** Which bones a place on the head follows. Jaw and lids are cut apart at the mouth and at the eyes, and fade out softly elsewhere. */
function bindHead(X: number, Y: number, Z: number): [number, number, number] {
  const x = Math.abs(X / HEAD_K), y = (Y - EYE_Y) / HEAD_K, f = -Z / HEAD_K; 
  const ex = x - EYE[0], ef = f - EYE[2], er = Math.hypot(ex, y, ef); if (er < EYE_R + 1 && ef > -0.3) { const a = clamp(Math.atan2(ex, ef), A0, A1), e = Math.asin(clamp(y / er, -1, 1)), top = lidTop(a), w = sat((top - lidLow(a)) / (BLINK * Math.cos(a))) * smooth(top + 0.55, top + 0.1, e) * (e > top - 0.1 ? 1 : 0) * smooth(EYE_R + 1, EYE_R + 0.5, er); if (w > 0.01) return [B.head, B.lid, w]; }
  const b = bell(y - 2.6, 1.7) * smooth(1.0, 2.4, y) * smooth(4.5, 7, f) * smooth(6.6, 4.6, x); if (b > 0.02) return [B.head, B.brow, b];
  const ly = mouthY(x), g = x < MOUTH ? Math.sqrt(1 - (x / MOUTH) ** 2) : smooth(MOUTH, MOUTH + 2.5, x), s = mix(0.04, 3, smooth(MOUTH - 0.5, MOUTH + 2.6, x)), j = smooth(ly + s, ly - s, y + 0.02) * smooth(-0.5, 4.5, f) * smooth(-13, -10.6, y - f * 0.05) * mix(1, g, bell(y - ly + 0.2, 0.9)); if (j > 0.01) return [B.head, B.jaw, j];
  const n = smooth(-10, -18.5, y - f * 0.12); return [B.head, B.chest, n];
}
/** Radians the upper lid turns until it meets the lower one (`blink` of the joints in wardrobe.ts). */
export const BLINK = 0.62;
/** A smile lifts the corners of the mouth, the cheeks and the lower lids. */
const smile = (X: number, Y: number, Z: number): V3 => { const s = X < 0 ? -1 : 1, x = Math.abs(X / HEAD_K), y = (Y - EYE_Y) / HEAD_K, f = -Z / HEAD_K; if (f < 3 || y < -11) return [0, 0, 0]; const c = bell(Math.hypot(x - 3.1, (y + 5.9) * 0.9, (f - 8.3) * 0.7), 1.9), k = bell(Math.hypot(x - 3.9, (y + 3.0) * 1.1, (f - 8) * 0.6), 1.9), m = bell(y + 6.6, 1.3) * smooth(2.6, 0, x) * smooth(7, 8.5, f), u = smooth(-0.1, 0.15, y - mouthY(x)) * bell(y - mouthY(x) - 0.4, 1.5) * smooth(3.0, 0.4, x) * smooth(7, 8.5, f); /* the upper lip lifts off the teeth, or they show as two fangs beside it */ return [s * (0.62 * c + 0.1 * k), 0.72 * c + 0.42 * k - 0.1 * m + 0.42 * u, 0.34 * c - 0.3 * k + 0.1 * m]; };
/** Worry lifts the inner ends of the brows and draws them together; anger is the same, backwards. */
const worry = (X: number, Y: number, Z: number): V3 => { const s = X < 0 ? -1 : 1, x = Math.abs(X / HEAD_K), y = (Y - EYE_Y) / HEAD_K, f = -Z / HEAD_K; if (f < 4 || y < 0.9) return [0, 0, 0]; const a = bell(Math.hypot(x - 1.5, (y - 2.3) * 0.8), 1.5) * smooth(0.9, 2.0, y), o = bell(Math.hypot(x - 4.6, y - 2.6), 1.5) * smooth(1.2, 2.2, y); return [-s * 0.16 * a, 0.62 * a - 0.3 * o, 0]; };

/** What shows when the mouth opens. */
export function teethA(): Part { return { name: 'teeth.a', lo: [-5, 154, -11], hi: [5, 161, -3], cell: 0.1, tris: [240, 70, 16], texel: 5, slots: ['white', 'blush', 'dark', 'dark'], charts: [flat([0, 0, -1], [0, 1, 0]), flat([0, 1, 0], [0, 0, -1]), flat([0, -1, 0], [0, 0, 1])], near: [headSkin], keep: (_x, _y, z) => z < -5.2 * HEAD_K, bind: (_x, y) => [B.head, B.jaw, y < EYE_Y - 7.2 * HEAD_K ? 1 : 0],
  layers: [{ f: scale(teeth), paint: (o, X) => { o.shade = 0.8 * (1 - 0.5 * smooth(1.8, 3.8, Math.abs(X))); /* dark towards the corners of the mouth */ o.gloss = 0.4; } }, { f: scale(lowTeeth), paint: (o, X, Y, Z) => { const t = teeth(X / HEAD_K, (Y - EYE_Y) / HEAD_K + 1.7, Z / HEAD_K - 0.25) < 0.1; o.b = t ? 0 : 1; o.shade = t ? 0.75 : 0.8; o.gloss = 0.5; } }] }; }

/** Eyeballs. The iris is drawn by the shader, which needs no texture: uv is the place on the ball as seen from the front. */
export function eyeA(): Part {
  const b = ball(p(...EYE), EYE_R - 0.03), cornea = ball(p(EYE[0], EYE[1], EYE[2] + 0.5), EYE_R - 0.46), f = scale(both((x, y, z) => smin(b(x, y, z), cornea(x, y, z), 0.15)));
  return { name: 'eye.a', kind: 1, uv: (X, Y) => [((Math.abs(X) / HEAD_K - EYE[0]) / EYE_R) * 0.5 + 0.5, ((Y - EYE_Y) / HEAD_K / EYE_R) * 0.5 + 0.5], lo: [-7, 161, -11], hi: [7, 170, -3], cell: 0.14, tris: [280, 110, 40], texel: 0, slots: ['white', 'iris', 'dark', 'dark'], charts: [], keep: (_x, _y, z) => z < -EYE[2] * HEAD_K + 0.3, bind: (x) => [x < 0 ? B.eyeL : B.eyeR, B.head, 0], near: [headSkin],
    layers: [{ f, paint: (o, X, Y) => { const r = Math.hypot(Math.abs(X / HEAD_K) - EYE[0], (Y - EYE_Y) / HEAD_K) / EYE_R; o.b = r < 0.47 ? 1 : 0; if (r < 0.2) { o.b = 0; o.c = 1; } } }] };
}
