import { bell, both, bump, column, egg, fbm, folds, mix, noise, onto, pull, ring, rod, sat, Sdf, seam, slab, smax, smin, smooth, turn, V3 } from '../kit';
import type { Paint, Part } from '../part';
import { around, flat, sixWays } from '../unwrap';
import { B } from '../../../src/render/bones';
import { armBind, J, limb, sided, sleeveIn, spine } from '../body';
import { neckSkin } from './head';
import { handSkin } from './hand';

const S = J.sho;
/** How cloth ages: dirt settles in folds, edges and raised folds fade, and large patches differ a little. */
export function worn(o: Paint, x: number, y: number, z: number, dirt = 0.4, fade = 0.3) { const big = fbm(x * 0.16 + 3, y * 0.13, z * 0.16, 3), fine = fbm(x * 0.9, y * 0.9, z * 0.9, 3), slub = noise(x * 4.5, y * 0.7, z * 4.5) + noise(x * 0.6, y * 5, z * 0.6); o.shade *= (0.9 + 0.5 * (big - 0.45)) * (1 + fade * o.edge) * (1 - dirt * o.deep) * (0.94 + 0.12 * fine) * (0.93 + 0.07 * slub); o.gloss = 0.3; }

// ───────── trunk ─────────
/** Body with a shirt on: the surface other clothes are built on. */
const rows = (k: number): number[][] => [[82, 15.4 + k, 11.0 + k, 0, 0.5, 2.3], [91, 16.3 + k, 11.5 + k, 0, 0.6, 2.3], [98, 15.2 + k, 10.5 + k, 0, 0.7, 2.25], [104, 14.7 + k, 10.2 + k, 0, 0.5, 2.25], [113, 15.9 + k, 11.0 + k, 0, 0.3, 2.3], [122, 17.4 + k, 12.0 + k, 0, 0.3, 2.35], [130, 18.2 + k, 12.1 + k, 0, 0.5, 2.4], [137, 17.6 + k, 11.0 + k, 0, 0.9, 2.3], [142, 15.2 + k, 9.2 + k, 0, 1.5, 2.2], [146.5, 10.6 + k, 7.6 + k, 0, 2.0, 2.05], [151, 6.9 + k, 6.9 + k, 0, 1.9, 2]];
export const trunk = (k: number): Sdf => { const c = column(rows(k)), sh = both(rod([8, 144.0, 1.9], [S[0] - 1.2, 141.0, 1.3], 4.3 + k, 5.0 + k)); return (x, y, z) => smin(c(x, y, z), sh(x, y, z), 3.5); };
const body = trunk(0);

// ───────── shirt ─────────
/** Woven stripes; in a plain shirt they are dyed like the rest. */
const stripes = (x: number, y: number, z: number) => smooth(0.5, 0.36, Math.abs((((y + 0.35 * noise(x * 0.2, y * 0.2, z * 0.2)) / 2.7 % 1) + 1) % 1 - 0.5) * 2.1);
const shirtFolds = (() => { const a = folds([0.25, 1, 0], 3.6, 15, 3.3), b = both(pull([17, 134, -6], [0.3, 0, 1], 11, 17, 2.2)), c = folds([0, 1, 0], 2.8, 9, 8.1); return (x: number, y: number, z: number) => -0.2 * b(x, y, z) - 0.2 * a(x, y, z) - 0.28 * c(x, y, z) * smooth(118, 108, y); })();
/** Opening at the throat: -: open. */
const throat = (x: number, y: number, z: number) => Math.max(Math.abs(x + 0.35) - 0.5 - (y - 131.5) * 0.235, 131.5 - y, z + 1.5);
const stand = (x: number, y: number, z: number) => smax(Math.abs(neckSkin(x, y, z) - 1.0) - 0.28, Math.abs(y - 148.2 - 0.12 * z) - 2.3, 0.2);
/** The collar, folded down and a little crumpled. It is solid from the neck outwards: two thin leaves with air between them would be torn apart when the mesh is made light. */
const leaf = both((() => { const c = column([[139, 13.5, 11.2, 0, 1.0, 2.1], [143, 11.2, 9.6, 0, 1.2, 2.05], [147, 8.9, 8.6, 0, 1.6, 2], [151, 7.1, 7.6, 0, 1.7, 2]]); return (x, y, z) => { const a = Math.atan2(x, -(z - 1.5)), low = mix(146.2, 140.3, smooth(1.25, 0.5, a)) + 1.3 * bell(a - 0.2, 0.25), n = neckSkin(x, y, z), d = Math.max(smin(c(x, y, z) - 0.47, n - 1.5 + 5 * smooth(1.7, 1.1, a), 0.5) /* never thinner than that behind; in front the points lie flat under the waistcoat */ + 0.25 * (noise(x * 0.5, y * 0.4, z * 0.5) - 0.5), 0.72 - n); return smax(smax(smax(d, y - 150.4 - 0.1 * z, 0.5), low - y, 0.15), 0.26 + 0.06 * (150 - y) * 0.5 - a, 0.2); }; })());
const shirtSeams = (() => { const f = body; return seam([onto(f, 'front', [[2.6, 133], [1.9, 122], [1.7, 112]], 20), onto(f, 'front', [[-2.0, 133], [-1.9, 122], [-1.7, 112]], 20), onto(f, 'back', [[-16, 140], [0, 138.4], [16, 140]], 26)], { deep: 0.08 }); })();
export const shirtOuter: Sdf = (x, y, z) => smin(body(x, y, z), neckSkin(x, y, z) - 0.8 + 3 * smooth(147, 151, y), 1.5);
/** With folds, but without openings or an inside. */
const shirtCloth: Sdf = (x, y, z) => { const d = shirtOuter(x, y, z); return d > 3 || d < -3 ? d : d + 1.3 * shirtFolds(x, y, z) * smooth(3.5, 7, Math.hypot(x, z - 1.5) - (y > 143 ? 3 : 0)) + shirtSeams.cut(x, y, z); };
const shirtF: Sdf = (x, y, z) => { const c = shirtCloth(x, y, z); if (c > 3) return y > 136 ? Math.min(c, leaf(x, y, z)) : c; /* the collar stands further out than that */ const t = -throat(x, y, z); let d = Math.max(smax(c, t, 0.25), Math.abs(x) - 20.0); return y > 138 ? smin(smin(d, smax(stand(x, y, z), t - 0.4, 0.2), 0.3), leaf(x, y, z), 0.12) : d; };
/** The shell the light mesh is made from. */
const shirtCalm: Sdf = (x, y, z) => shirtOuter(x, y, z) + 0.5 * shirtFolds(x, y, z) * smooth(3.5, 7, Math.hypot(x, z - 1.5) - (y > 143 ? 3 : 0));
const shirtHull: Sdf = (x, y, z) => { const c = shirtCalm(x, y, z); if (c > 3) return y > 136 ? Math.min(c, leaf(x, y, z)) : c; /* the collar stands further out than that */ const t = -throat(x, y, z); let d = Math.max(smax(c, t, 0.25), Math.min(-(c + 0.55), 18.6 - Math.abs(x)), Math.abs(x) - 20.0); return y > 138 ? smin(smin(d, smax(stand(x, y, z), t - 0.4, 0.2), 0.3), leaf(x, y, z), 0.12) : d; };
export function shirt(): Part { return {
  name: 'shirt', hull: shirtHull, depth: 0.7, lo: [-22, 96, -15], hi: [22, 153, 15], cell: 0.24, tris: [850, 330, 80], texel: 6.5, fine: 2, slots: ['shirt', 'thread', 'extra1', 'dark'], near: [neckSkin, vestShell],
  layers: [{ f: shirtF, paint: (o, x, y, z) => { worn(o, x, y, z, 0.35, 0.1); o.b = 0.75 * shirtSeams.thread(x, y, z); o.c = stripes(x, y, z) * (1 - o.b); o.gloss = 0.1; } }, { f: shirtButtons, paint: (o) => { o.d = 0.55; o.shade = 1.25; o.gloss = 0.6; } }],
  focus: (_x, y) => (y > 139 ? 2.4 : y < 122 ? 0.5 : 1), keep: (x, y, z) => y > 100 && !(z > -3 && y > 146.5 && y < 150 && neckSkin(x, y, z) < 1.15) /* the side towards the neck: unseen, and on a light mesh it would come through the outer side */ && (Math.abs(x) > 19.7 || (y > 146.4 && Math.abs(leaf(x, y, z)) < 0.4 && neckSkin(x, y, z) > 1.3) /* the back of the collar dips into the body */ || shirtCalm(x, y, z) > (throat(x, y, z) < 1.2 || y > 145 ? -0.9 : -0.3)), bind: sided(trunkBind), under: { waistcoat: (x, y, z) => Math.max(vestCut(x, y, z) + 0.25, vestBody(x, y, z)) },
  charts: [flat([0, 0, -1], [0, 1, 0], { where: (_x, y) => y > 124 }), flat([0, 0, -1], [0, 1, 0], { scale: 0.3, where: (_x, y) => y <= 124 }), flat([0, 0, 1], [0, 1, 0], { scale: 0.4 }), ...[1, -1].flatMap((s) => [flat([s, 0.35, 0], [0, 1, 0], { scale: 0.45, where: (x, y) => x * s > 0 && y > 124 }), flat([s, 0, 0], [0, 1, 0], { scale: 0.3, where: (x) => x * s > 0 })]), ...sixWays({ scale: 0.5 })] }; }
const shirtButtons: Sdf = (() => { const P = onto(body, 'front', [[0.2, 129.5], [0.2, 124]], 1); return (x, y, z) => { let d = 9; for (const p of P) d = Math.min(d, egg(p, [0.6, 0.6, 0.35])(x, y, z)); return d; }; })();
/** Trunk of shirt and waistcoat. Close to the arm they give way when it is lifted. */
export function trunkBind(x: number, y: number, z: number): [number, number, number] { const s = spine(Math.min(y, 146)); if (y > 124 && x > 12) return [B.chest, B.uarmR, 0.34 * smooth(13, 19.5, x) * smooth(127, 137, y)]; void z; return s; }

// ───────── rolled sleeve ─────────
const sleeveFolds = (() => { const long = folds([0.1, 1, 0.1], 2.5, 13, 5.5, 1.2), ringy = folds([0.25, 0.35, 1], 2.3, 9, 1.4, 1.6), slant = folds([0.35, 0.9, -0.45], 3.0, 12, 9.2, 1.3); return (x: number, y: number, z: number) => { const gather = smooth(128, 140, y), elbow = bell(y - 111.5, 5.5), front = smooth(2.5, -3.5, z - S[2]), cuff = bell(y - 106, 3); return -0.42 * long(x, y, z) * gather - 0.5 * ringy(x, y * 1.15, z) * elbow * mix(0.35, 1, front) - 0.4 * slant(x, y, z) * (1 - gather) * (1 - elbow * 0.7) - 0.3 * long(x * 1.3, y, z * 1.3) * cuff; }; })();
/** The cuff: two turns of a rolled-up sleeve, not quite level. */
const roll = (() => { const c = limb([[95, 5.0, 5.2, S[0], S[2]], [110, 5.5, 5.7, S[0], S[2]]]); return (x: number, y: number, z: number) => { const t = y + 0.06 * (z - S[2]) + 0.5 * (noise(x * 0.3, 2, z * 0.3) - 0.5), w = fbm(x * 0.7, y * 0.5, z * 0.7, 2) - 0.5, e = c(x, y, z); return smin(smax(e - 0.75 - 0.5 * w, Math.abs(t - 101.3) - 2.3, 0.7), smax(e - 1.15 - 0.5 * w, Math.abs(t - 102.5) - 1.55, 0.6), 0.12); }; })();
const sleeveCloth: Sdf = (x, y, z) => { const d = sleeveIn(x, y, z); return Math.abs(d) > 2.5 ? d : d + sleeveFolds(x, y, z); };
const sleeveF: Sdf = (x, y, z) => { let d = sleeveCloth(x, y, z); if (d > 2.5) return d; d = smax(d, 100.5 - y, 0.3); d = smin(d, roll(x, y, z), 0.15); return d; };
const sleeveHull: Sdf = (x, y, z) => { const q = sleeveIn(x, y, z); let d = Math.abs(q) > 2.5 ? q : q + 0.6 * sleeveFolds(x, y, z); if (d > 2.5) return d; d = smin(smax(d, 100.5 - y, 0.3), roll(x, y, z), 0.15); return smax(d, -(handSkin(x, y, z) - 0.25), 0.15); };
export function sleeve(): Part { return {
  name: 'sleeve.roll', mirror: true, hull: sleeveHull, depth: 0.7, lo: [9, 97, -8], hi: [28, 148, 10], cell: 0.2, tris: [480, 180, 50], texel: 7.2, fine: 2, slots: ['shirt', 'thread', 'extra1', 'dark'], near: [handSkin, vestShell],
  layers: [{ f: sleeveF, paint: (o, x, y, z) => { worn(o, x, y, z, 0.4, 0.1); o.c = stripes(x, y, z); o.gloss = 0.1; } }], keep: (x, y, z) => (Math.min(sleeveIn(x, y, z) + 0.6 * sleeveFolds(x, y, z), roll(x, y, z)) > -0.4 || y < 99.7) && (y < 130 || x > S[0] - 6.5 + 0.16 * (y - 134)), bind: (x, y) => armBind(x, y), focus: (_x, y) => (y > 104 && y < 121 ? 1.5 : 1),
  charts: [around([S[0], 115, S[2]], 6, 270, { where: (_x, y) => y < 139 }), flat([0.35, 1, 0], [0, 0, -1], { where: (_x, y) => y > 136 }), flat([1, 0.3, 0], [0, 1, 0], { where: (_x, y) => y > 137 }), ...sixWays({ scale: 0.7 })], under: {} }; }

// ───────── waistcoat ─────────
const vestRows: number[][] = [[86, 19.0, 14.0, 0, 0.5, 2.3], [93, 18.0, 13.1, 0, 0.6, 2.3], [98.5, 16.6, 11.9, 0, 0.7, 2.3], [102.5, 15.9, 11.3, 0, 0.6, 2.3], [107, 16.5, 11.8, 0, 0.4, 2.3], [114, 17.5, 12.6, 0, 0.2, 2.35], [122, 18.7, 13.3, 0, 0.3, 2.4], [130, 19.3, 13.3, 0, 0.5, 2.4], [137, 18.7, 12.2, 0, 0.9, 2.3], [142, 16.3, 10.4, 0, 1.5, 2.2], [146.5, 11.8, 8.8, 0, 2.0, 2.05], [151, 8.1, 8.1, 0, 1.9, 2]];
export const vestBody = (() => { const c = column(vestRows), sh = both(rod([8, 144.0, 1.9], [S[0] - 1.2, 141.0, 1.3], 5.4, 6.0)); return (x: number, y: number, z: number) => smin(c(x, y, z), sh(x, y, z), 3.5); })();
/** How far outside the cut of the waistcoat a place is (negative = cloth): neck, arms, hem and the slit below the belt. */
const vestCut = (X: number, y: number, z: number) => {
  const x = Math.abs(X), front = z < 1.5, neck = front ? Math.min(mix(-0.6, 7.6, sat((y - 124.5) / 22.5) ** 0.8) - Math.abs(X - 0.3), y - 124) : y - 147.6 + 0.01 * x * x;
  const arm = -smax(15.3 - 1.9 * bell(y - 136.5, 5.5) - x, 126.6 + 0.035 * (z - 1.2) ** 2 - y, 5), hem = mix(90.6 - 2.6 * bell(x - 6.5, 4.5), 92, smooth(-5, 2, z)) + 0.25 * Math.sin(X * 0.7) - y, slit = front && y < 101 ? (101 - y) * 0.26 - Math.abs(X - 1.0) : -9; return Math.max(neck, arm, hem, slit); };
/** Cloth of the waistcoat is stiff: few, broad folds. */
const vestFolds = (() => { const v = both(folds([0.12, 1, 0], 3.4, 12, 4.7, 0.9)), w = folds([-0.3, 1, 0.1], 4.6, 16, 6.1), arm = both(pull([16.5, 127.5, -3], [0.2, 0, 1], 9, 13, 5.2)), fl = folds([0, 1, 0], 3.0, 26, 2.6, 0.6); return (x: number, y: number, z: number) => -0.5 * v(x, y, z) * bell(y - 107, 7) - 0.6 * fl(x, y, z) * smooth(101, 91, y) - 0.34 * w(x, y, z) * smooth(106, 116, y) - 0.18 * arm(x, y, z); })();
const at = (x: number, y: number) => onto(vestBody, 'front', [[x, y], [x, y]], 1)[0];
const BUTTONS = [121.2, 115.9, 110.6, 105.6].map((y) => at(2.35, y)).map(([x, y, z]): V3 => [x, y, z - 0.35]);
const vestSeams = seam([
  onto(vestBody, 'front', [[3.8, 122.5], [3.6, 112], [3.6, 104.5]], 20), onto(vestBody, 'front', [[9.2, 144], [9.9, 134], [9.4, 120], [9.0, 106]], 40), onto(vestBody, 'front', [[-8.4, 144], [-9.1, 134], [-8.6, 120], [-8.4, 106]], 40),
  onto(vestBody, 'back', [[0, 146.4], [0, 118], [0, 93.5]], 50), onto(vestBody, 'side', [[1.5, 126], [1.5, 110], [1.7, 92]], 30), onto(vestBody, 'side', [[1.5, 126], [1.5, 110], [1.7, 92]], 30).map(([x, y, z]): V3 => [-x, y, z]),
]);
/** Flap of a pocket: a slab that follows the cloth under it. */
const flap = (sx: number, cy: number, w: number, h: number) => (x: number, y: number, z: number) => { if (z > 0) return 9; const u = Math.abs(x - sx) - w, t = y - cy - 0.1 * Math.abs(x - sx) * Math.sign(sx), v = Math.abs(t) - h + 0.45 * bell(u + w, 1.6) * (t < 0 ? -1 : 0); return smax(Math.abs(vestBody(x, y, z) - 0.25) - 0.3, Math.max(u, v), 0.25); };
const flaps = [flap(9.6, 112, 3.7, 1.75), flap(-9.0, 112, 3.7, 1.75), flap(-8.6, 127.6, 2.7, 0.75)];
const flapSeams = (x: number, y: number, z: number) => { let t = 0; for (const [sx, cy, w, h] of [[9.6, 112, 3.7, 1.75], [-9.0, 112, 3.7, 1.75]]) { if (z > 0) continue; const u = Math.abs(x - sx) - w + 0.5, v = Math.abs(y - cy - 0.1 * Math.abs(x - sx) * Math.sign(sx)) - h + 0.5, e = Math.max(u, v); if (Math.abs(e) < 0.2) { const a = u > v ? y : x; t = Math.max(t, bump(e, 0.2) * smooth(0.46, 0.3, Math.abs((((a / 0.9) % 1) + 1) % 1 - 0.5))); } } return t; };
const strap = (() => { const R = column(vestRows.map((r) => [r[0], r[1] + 0.35, r[2] + 0.35, r[3], r[4], r[5]])); return { f: ((x, y, z) => (z < 3 ? 9 : smax(smax(Math.abs(R(x, y, z)) - 0.22, Math.abs(y - 108.4) - 1.05, 0.15), Math.abs(x) - 11, 0.2))) as Sdf, buckle: ring([0, 108.4, R(0, 108.4, 20) > 0 ? 20 - R(0, 108.4, 20) + 0.25 : 13], 1.35, 1.5, 0.26) }; })();
/** Closed shape of the waistcoat, for hiding and shading what is under it. */
export const vestShell: Sdf = (x, y, z) => smax(vestBody(x, y, z), vestCut(x, y, z), 0.3);
/** The cloth with folds, seams, bound edges and buttonholes; no openings yet. */
const vestCloth: Sdf = (x, y, z) => {
  let d = vestBody(x, y, z); if (Math.abs(d) > 3) return d; const c = vestCut(x, y, z); d += vestFolds(x, y, z) * smooth(-0.3, -3, c) + vestSeams.cut(x, y, z); if (z < 1.5 && y < 126 && y > 99) d += 0.3 * smooth(0.95, 1.2, x) * smooth(6.5, 2.5, x); // his right side closes over the left
  d -= 0.13 * smooth(-0.8, -0.66, c) - 0.1 * bump(c + 0.86, 0.26);
  for (const b of BUTTONS) { const r = Math.hypot(x - b[0], y - b[1]); if (r < 3.4 && z < 0) d += 0.14 * bell(r - 1.5, 0.8) + 0.16 * bump(r, 1.2) + 0.1 * bump(y - b[1] + 0.1 * (x - b[0]), 0.7) * smooth(1, 2, r) * smooth(3.4, 2.2, r); }
  return d; };
const vestF: Sdf = (x, y, z) => { const c = vestCloth(x, y, z); if (c > 3) return c; let d = smax(c, vestCut(x, y, z), 0.28); for (const f of flaps) d = smin(d, f(x, y, z), 0.06); return smin(d, strap.f(x, y, z), 0.05); };
/** The shell the light mesh is made from: pockets, buttons and seams are only painted on. */
const vestHull: Sdf = (x, y, z) => { let c = vestBody(x, y, z); if (Math.abs(c) > 3) return c; const k = vestCut(x, y, z); c += 0.7 * vestFolds(x, y, z) * smooth(-0.3, -3, k) - 0.1; return Math.max(smax(c, k, 0.28), -(c + 0.8)); };
const studs: Sdf = (x, y, z) => { let d = z > 0 ? strap.buckle(x, y, z) : 9; for (const b of BUTTONS) { const r = Math.hypot(x - b[0], y - b[1]); d = Math.min(d, egg(b, [1.02, 1.02, 0.42])(x, y, z) - 0.1 * bump(r - 0.78, 0.2) - 0.08 * bump(r, 0.35)); } return d; };
export function waistcoat(): Part { return {
  name: 'waistcoat', lift: 0.3, hull: vestHull, depth: 1, lo: [-22, 85, -17], hi: [22, 150, 17], cell: 0.22, tris: [1150, 440, 120], texel: 6.3, fine: 2, slots: ['main', 'lining', 'trim', 'metal'], near: [body, neckSkin, beltRing],
  layers: [{ f: vestF, paint: (o, x, y, z) => { const c = vestCut(x, y, z), b = vestCloth(x, y, z); worn(o, x, y, z, 0.45, 0.35); o.shade *= 1 - 0.22 * smooth(98, 89, y) * fbm(x * 0.5, y * 0.3, z * 0.5, 2); const inside = b < -0.55 ? 1 : 0, back = z > 1.6 ? 1 : 0; o.b = Math.max(inside, back * 0.999); if (strap.f(x, y, z) < 0.1) o.b = 0; const pipe = smooth(-0.82, -0.72, c) * (1 - inside); o.c = Math.max(pipe * 0.85, 0.85 * vestSeams.thread(x, y, z), 0.8 * flapSeams(x, y, z)); o.b *= 1 - o.c; if (inside) o.shade *= 0.55; } }, { f: studs, paint: (o, x, y, z) => { o.d = 1; o.shade = (0.82 + 0.35 * o.edge) * (1 - 0.6 * o.deep); o.gloss = 0.5 + 0.3 * noise(x * 3, y * 3, z * 3); } }],
  keep: (x, y, z) => vestBody(x, y, z) + 0.7 * vestFolds(x, y, z) > (vestCut(x, y, z) > -1.6 ? -1.2 : -0.4), bind: sided((x, y, z) => { if (y < 100) { const w = 0.55 * smooth(100, 90, y) * smooth(2, 9, x) * (z < 3 ? 1 : 0.6); if (w > 0.01) return [B.hips, B.thighR, w]; } return trunkBind(x, y, z); }),
  focus: (x, y, z) => 1 + 0.6 * smooth(-2, 0, vestCut(x, y, z)),
  charts: [flat([0, 0, -1], [0, 1, 0]), flat([0, 0, 1], [0, 1, 0], { scale: 0.85 }), ...[1, -1].flatMap((s) => [flat([s, 0.1, 0], [0, 1, 0], { scale: 0.8, bias: -0.1, where: (x) => x * s > 0 }), flat([s * 0.5, 1, 0], [0, 0, -1], { scale: 0.8, bias: -0.1, where: (x, y) => x * s > 0 && y > 138 })]), ...sixWays({ scale: 0.6, bias: -0.15 })] }; }

// ───────── belt ─────────
export const beltY = (x: number, z: number) => 102.3 + 0.02 * x - 0.5 * smooth(-4, -12, z), beltC = column(vestRows);
const beltRing: Sdf = (x, y, z) => smax(Math.abs(beltC(x, y, z) - 0.3) - 0.34, Math.abs(y - beltY(x, z)) - 2.45, 0.18);
const BX = -1.2, front = (x: number, y: number) => onto(beltC, 'front', [[x, y], [x, y]], 1)[0][2], bz = front(BX, 102) - 0.95;
const beltTail: Sdf = (x, y, z) => (z > 0 ? 9 : smax(smax(Math.abs(beltC(x, y, z) - 0.95 - 0.3 * smooth(-9, -13.5, x)) - 0.26, Math.abs(y - beltY(x, z) + 0.35 * smooth(-6, -13, x) ** 2 * 3) - 2.1 + 1.2 * smooth(-12.2, -13.6, x), 0.15), Math.max(x - BX, -13.6 - x), 0.15));
const loop: Sdf = (x, y, z) => (z > 0 ? 9 : smax(Math.abs(beltC(x, y, z) - 1.35) - 0.28, Math.max(Math.abs(x + 6.6) - 0.75, Math.abs(y - beltY(x, z)) - 2.75), 0.2));
const hole = (x: number, y: number, z: number) => { let d = 9; if (z < 0) for (const a of [-4.9, -8.6, -10.4]) d = Math.min(d, Math.hypot(x - a, y - beltY(a, z)) - 0.3); return d; };
/** A small pouch on the right hip and a sheath knife on the left. */
const PO: V3 = [16.3, 97.6, 7.4], pm = turn(0, -0.95, 0), pouch = (() => { const b = slab(PO, [8.4, 8.2, 4.2], 1.7, pm), fl = slab([PO[0] + 0.35, PO[1] + 1.9, PO[2] + 0.3], [8.9, 5.4, 4.9], 1.4, pm); return { b, fl, stud: egg([PO[0] + 2.3, PO[1] - 0.1, PO[2] + 1.75], [0.8, 0.8, 0.8]) }; })();
const KA: V3 = [-16.2, 103.5, 7.6], KB: V3 = [-18.6, 84.5, 9.0], slim = (q: Sdf, t: number): Sdf => (x, y, z) => smax(q(x, y, z), Math.abs((x - KA[0]) * 0.8 - (z - KA[2]) * 0.6 + (KA[1] - y) * 0.145) - t, 0.5), sheath = slim(rod(KA, KB, 2.0, 1.0), 0.8), grip = rod([-16.1, 105, 7.5], [-16.3, 111.3, 7.6], 0.85, 1.0), guard = egg([-16.1, 104.7, 7.5], [2.0, 0.5, 2.0]), cap = egg([-16.3, 111.9, 7.6], [1.15, 0.65, 1.15]), chape = slim(rod([-18.3, 86.8, 8.8], KB, 1.35, 1.2), 1.05);
const leatherF: Sdf = (x, y, z) => { let d = smin(beltRing(x, y, z), beltTail(x, y, z), 0.04); d = smax(d, -hole(x, y, z), 0.1); if (x > 6) { const fl = pouch.fl(x, y, z); d = Math.min(d, smin(pouch.b(x, y, z) + 0.12 * (fbm(x * 0.5, y * 0.5, z * 0.5, 2) - 0.5), fl, 0.08)); } return d; };
const darkF: Sdf = (x, y, z) => { let d = loop(x, y, z); if (x < -8) d = Math.min(d, sheath(x, y, z) + 0.06 * bump(y - 99.5, 0.3) + 0.06 * bump(y - 97.5, 0.3), grip(x, y, z) + 0.06 * Math.sin(y * 5)); return d; };
const brassF: Sdf = (x, y, z) => { let d = 9; if (z < -4) d = Math.min(ring([BX, 102.0, bz], 3.5, 3.15, 0.5)(x, y, z), rod([BX - 2.9, 102, bz - 0.5], [BX + 3.1, 101.9, bz - 0.3], 0.34)(x, y, z)); if (x < -8) d = Math.min(d, guard(x, y, z), cap(x, y, z), chape(x, y, z)); if (x > 8) d = Math.min(d, pouch.stud(x, y, z)); return d; };
const edgeStitch = (x: number, y: number, z: number) => { const e = Math.abs(Math.abs(y - beltY(x, z)) - 1.85), a = Math.atan2(x, -z) * 13; return bump(e, 0.17) * smooth(0.46, 0.3, Math.abs((((a / 1.0) % 1) + 1) % 1 - 0.5)) * (beltC(x, y, z) < 1.4 ? 1 : 0); };
export function belt(): Part { return {
  name: 'belt', lift: 0.8, loose: 0.001, lo: [-22, 82, -16], hi: [23, 114, 17], cell: 0.17, tris: [560, 290, 70], texel: 7, fine: 2, slots: ['leather', 'leather2', 'metal', 'thread'], near: [vestShell],
  layers: [{ f: (x, y, z) => leatherF(x, y, z) + 0.05 * edgeStitch(x, y, z), paint: (o, x, y, z) => { const s = fbm(x * 0.8, y * 0.8, z * 0.8, 3), scratch = smooth(0.7, 0.8, noise(x * 0.7, y * 6, z * 0.7)); o.shade = (0.86 + 0.3 * (s - 0.4)) * (1 + 0.5 * o.edge) * (1 - 0.5 * o.deep) * (1 + 0.15 * scratch); o.gloss = 0.35 + 0.3 * s - 0.15 * o.edge; o.d = pouch.fl(x, y, z) < 0.3 || pouch.b(x, y, z) < 0.3 ? 0 : 0.85 * edgeStitch(x, y, z); } }, { f: darkF, paint: (o, x, y, z) => { o.b = 1; o.shade = (0.9 + 0.5 * o.edge) * (1 - 0.5 * o.deep) * (0.85 + 0.3 * fbm(x, y, z, 3)); o.gloss = 0.4; } }, { f: brassF, paint: (o, x, y, z) => { o.c = 1; o.shade = (0.82 + 0.35 * o.edge) * (1 - 0.6 * o.deep); o.gloss = 0.5 + 0.35 * noise(x * 2, y * 2, z * 2); } }],
  keep: (x, y, z) => beltC(x, y, z) > 0.1, bind: sided((x, y, z) => (x > 11 && y < 99.5 ? [B.hips, B.waist, 0.45] : [B.hips, B.waist, 0.5])),
  charts: [around([0, 102, 0.6], 15, 90, { bias: 0.25, where: (x, y, z) => beltC(x, y, z) < 1.7 && y > 98.5 && y < 106.5 }), flat([0, 0, -1]), flat([1, 0, 1]), flat([1, 0, -1]), flat([-1, 0, 0]), ...sixWays({ scale: 0.7, bias: -0.1 })] }; }
