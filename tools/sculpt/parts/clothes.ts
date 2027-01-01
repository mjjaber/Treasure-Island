import { bell, both, bump, column, curve, egg, fbm, mix, noise, onto, ring, rod, sat, Sdf, seam, smax, smin, smooth, strokes, V3 } from '../kit';
import type { Paint, Part } from '../part';
import { flat, sixWays } from '../unwrap';
import { B } from '../../../src/render/bones';
import { J, sided, spine } from '../body';
import { angle, later, line, rays, turnTo } from '../cloth';
import { neckSkin } from './head';

const S = J.sho, PI = Math.PI, TAU = PI * 2;
/** How cloth ages: dirt settles in folds, edges and raised folds fade, large patches differ a little, and salt leaves pale tide marks. */
export function worn(o: Paint, x: number, y: number, z: number, dirt = 0.4, fade = 0.3) { const big = fbm(x * 0.16 + 3, y * 0.13, z * 0.16, 3), fine = fbm(x * 0.9, y * 0.9, z * 0.9, 3), slub = noise(x * 4.5, y * 0.7, z * 4.5) + noise(x * 0.6, y * 5, z * 0.6); o.shade *= (0.9 + 0.5 * (big - 0.45)) * (1 + fade * o.edge) * (1 - dirt * o.deep) * (0.94 + 0.12 * fine) * (0.93 + 0.07 * slub); o.gloss = 0.3; }
/** Sun on the shoulders, salt along the hem: what years at sea do to a coat. `hem` = height of the lower edge. */
export function weathered(o: Paint, x: number, y: number, z: number, hem: number, k = 1) { const n = fbm(x * 0.22 + 7, y * 0.2, z * 0.22, 3), d = y - hem, tide = n * 15 - 2; o.shade *= 1 + k * (0.3 * smooth(136, 147, y + 5 * (n - 0.5)) + 0.5 * bump(d - tide, 1.5) * smooth(0.25, 0.5, n) + 0.16 * smooth(tide, tide - 7, d)); o.shade *= 1 - k * 0.3 * smooth(3.5, 0, d) * fbm(x * 0.8, y * 0.8, z * 0.8, 2); }
/** Round and round in cm: how far along a row of stitches or threads. */
export const dash = (t: number, pitch: number, on = 0.3) => smooth(on + 0.16, on, Math.abs((((t / pitch) % 1) + 1) % 1 - 0.5));

/** Seams on folded cloth: the line can only be laid once the folds are known. */
export const lateSeam = (make: () => V3[][], o?: Parameters<typeof seam>[1]) => { let s: ReturnType<typeof seam> | null = null; const g = () => (s ??= seam(make(), o)); return { cut: ((x, y, z) => g().cut(x, y, z)) as Sdf, thread: ((x, y, z) => g().thread(x, y, z)) as Sdf }; };

// ───────── trunk ─────────
/** The body the clothes are cut for: chest up, back straight, shoulders broad and level. */
export const trunkRows = (k: number): number[][] => [[80, 15.4 + k, 10.9 + k, 0, 0.9, 2.3], [88, 16.4 + k, 11.5 + k, 0, 1.0, 2.3], [95, 15.8 + k, 10.7 + k, 0, 0.8, 2.3], [103, 14.5 + k, 10.0 + k, 0, 0.3, 2.25], [110, 14.9 + k, 10.5 + k, 0, 0.0, 2.25], [118, 16.6 + k, 11.5 + k, 0, -0.2, 2.3], [126, 18.1 + k, 12.2 + k, 0, -0.1, 2.35], [132, 18.6 + k, 12.0 + k, 0, 0.3, 2.4], [137, 17.6 + k, 11.0 + k, 0, 0.9, 2.3], [142, 14.6 + k, 9.1 + k, 0, 1.6, 2.2], [146.5, 9.9 + k, 7.6 + k, 0, 2.0, 2.05], [151, 6.9 + k, 6.9 + k, 0, 1.9, 2]];
export const trunk = (k: number): Sdf => { const c = column(trunkRows(k)), sh = both(rod([8, 143.8, 1.9], [S[0] - 1.6, 140.6, 1.3], 4.3 + k * 0.85, 4.5 + k * 0.65)), pec = both(egg([7.0, 131.5, -4.8], [9.5 + k, 8 + k, 6.0 + k])), blade = both(egg([8.2, 132.5, 6.6], [8.5 + k, 9 + k, 5.6 + k])); return (x, y, z) => smin(smin(smin(c(x, y, z), sh(x, y, z), 3.5), pec(x, y, z), 4), blade(x, y, z), 4); };
const body = trunk(0);
const mid = (y: number): [number, number] => [0, 0.4 + 0.0 * y];

// ───────── shirt ─────────
/** Woven stripes; in a plain shirt they are dyed like the rest. */
export const stripes = (x: number, y: number, z: number) => smooth(0.5, 0.36, Math.abs((((y + 0.35 * noise(x * 0.2, y * 0.2, z * 0.2)) / 2.7 % 1) + 1) % 1 - 0.5) * 2.1);
/** Opening at the throat: negative = open. */
const throat = (x: number, y: number, z: number) => Math.max(Math.abs(x + 0.2) - 0.5 - Math.max(0, y - 128) * 0.19 - 0.12 * Math.sin(y * 0.9 + (x > 0 ? 1 : 0)), 131 - y, z + 1.5);
const stand = (x: number, y: number, z: number) => smax(Math.abs(neckSkin(x, y, z) - 1.0) - 0.28, Math.abs(y - 148.2 - 0.12 * z) - 2.3, 0.2);
/** The collar, folded down and a little crumpled. It is solid from the neck outwards: two thin leaves with air between them would be torn apart when the mesh is made light. */
const leaf = both((() => { const c = column([[139, 13.5, 11.2, 0, 1.0, 2.1], [143, 11.2, 9.6, 0, 1.2, 2.05], [147, 8.9, 8.6, 0, 1.6, 2], [151, 7.1, 7.6, 0, 1.7, 2]]); return (x, y, z) => { const a = Math.atan2(x, -(z - 1.5)), low = mix(145.6, 138.9, smooth(1.35, 0.5, a)) + 1.3 * bell(a - 0.2, 0.25), n = neckSkin(x, y, z), d = Math.max(smin(c(x, y, z) - 0.47, n - 1.5 + 5 * smooth(1.7, 1.1, a), 0.5) + 0.34 * (noise(x * 0.5, y * 0.4, z * 0.5) - 0.5) + 0.1 * bump(y - low - 0.75, 0.3), 0.72 - n); return smax(smax(smax(d, y - 150.4 - 0.1 * z, 0.5), low - y, 0.15), 0.3 + 0.045 * (150 - y) - a, 0.2); }; })());
export const shirtOuter: Sdf = (x, y, z) => smin(body(x, y, z), neckSkin(x, y, z) - 0.8 + 3 * smooth(147, 151, y), 1.5);
const shirtFolds = later(() => ({ on: body, c: mid, y0: 99, y1: 143, grid: [1.15, 0.42], seed: 7, fine: 0.35, sag: 0.006, rounds: 300,
  more: (o, a, y) => { o[0] = 0.02 + 0.03 * smooth(126, 138, y) + 0.03 * smooth(116, 104, y); o[1] = 0.1 * bell(y - 105, 4); for (const s of [1, -1]) { const w = s < 0 ? TAU : 0; rays(o, a, y, [s * 1.3 + w, 131], 17, 30, 0.2); rays(o, a, y, [s * 1.9 + w, 131], 17, 26, 0.16); rays(o, a, y, [s * 0.9 + w, 101], 15, 22, 0.12); } rays(o, a, y, [0, 127], 15, 20, 0.16); rays(o, a, y, [PI, 102], 15, 20, 0.14); line(o, a, y, [0.35, 142], [0.2, 106], 15, 5, 0.09); line(o, a, y, [TAU - 0.4, 142], [TAU - 0.3, 106], 15, 5, 0.09); },
  free: (a, y) => 1.5 * smooth(99, 103, y) * smooth(144, 139, y) * smooth(0.03, 0.16, Math.abs(turnTo(a, 0)) + (y < 127 ? 0.06 : 0)) }));
const shirtSeams = lateSeam(() => { const f: Sdf = (x, y, z) => body(x, y, z) - smooth(146, 140, y) * shirtFolds.at(x, y, z); return [onto(f, 'front', [[1.9, 127], [1.8, 117], [1.7, 104]], 24), onto(f, 'front', [[-2.0, 127], [-1.9, 117], [-1.7, 104]], 24), onto(f, 'back', [[-16, 140.5], [0, 138.6], [16, 140.5]], 26), [...onto(f, 'front', [[2.3, 128], [3.2, 133], [4.4, 139]], 12)], [...onto(f, 'front', [[-2.7, 128], [-3.6, 133], [-4.8, 139]], 12)]]; }, { deep: 0.08 });
/** With folds, but without openings or an inside. */
const shirtCloth: Sdf = (x, y, z) => { const d = shirtOuter(x, y, z); if (d > 3 || d < -3) return d; const k = smooth(146, 140, y); return d - k * shirtFolds.at(x, y, z) - (z > 2 && y < 139 ? gatherBack(x, y, z) : 0) + shirtSeams.cut(x, y, z) + 0.12 * bump(throat(x, y, z) - 0.9, 0.35) * (z < 0 ? 1 : 0); };
/** Pleats under the yoke of the back. */
const gatherBack = (x: number, y: number, z: number) => { const t = 138.9 + 0.006 * x * x - y; if (t < 0 || t > 16 || Math.abs(x) > 12) return 0; void z; return 0.34 * (1 - 1.3 * Math.pow(Math.abs(Math.sin(x * 1.5 + 1.2 * noise(x * 0.4, y * 0.12, 3))), 0.7)) * smooth(0, 1.2, t) * smooth(6 + 9 * noise(x * 0.5, 1, 1), 1, t) * smooth(12, 9, Math.abs(x)); };
const shirtOpen = (c: number, x: number, y: number, z: number) => { const t = -throat(x, y, z), d = Math.max(smax(c, t, 0.25), Math.abs(x) - 20.0); return y > 138 ? smin(smin(d, smax(stand(x, y, z), t - 0.4, 0.2), 0.3), leaf(x, y, z), 0.12) : d; };
const shirtF: Sdf = (x, y, z) => { const c = shirtCloth(x, y, z); return c > 3 ? (y > 136 ? Math.min(c, leaf(x, y, z)) : c) /* the collar stands further out than that */ : shirtOpen(c, x, y, z); };
const shirtCalm: Sdf = (x, y, z) => { const d = shirtOuter(x, y, z); return Math.abs(d) > 3 ? d : d - smooth(146, 140, y) * shirtFolds.calm(x, y, z); };
const shirtHull: Sdf = (x, y, z) => { const c = shirtCalm(x, y, z); return c > 3 ? (y > 136 ? Math.min(c, leaf(x, y, z)) : c) : shirtOpen(Math.max(c, Math.min(-(c + 0.55), 18.6 - Math.abs(x))), x, y, z); };
/** The tail of a shirt is tucked in: on broad people it would come through the trousers. */
const tail: Sdf = (_x, y) => y - 97.5, TAIL = { trousers: tail, 'trousers.roll': tail, skirt: tail };
export function shirt(): Part { return {
  name: 'shirt', hull: shirtHull, depth: 0.8, lo: [-22, 97, -16], hi: [22, 153, 16], cell: 0.24, tris: [950, 300, 66], texel: 5.4, fine: 2, slots: ['shirt', 'thread', 'extra1', 'dark'], near: [neckSkin],
  layers: [{ f: shirtF, paint: (o, x, y, z) => { worn(o, x, y, z, 0.35, 0.1); o.b = 0.55 * shirtSeams.thread(x, y, z); o.c = stripes(x, y, z) * (1 - o.b); o.gloss = 0.1; o.shade *= (1 - 0.2 * shirtFolds.deep(x, y, z)) * (1 - 0.16 * smooth(0.5, 0.75, fbm(x * 0.2 + 9, y * 0.2, z * 0.2, 3))); } }],
  focus: (_x, y) => (y > 139 ? 2 : 1), keep: (x, y, z) => y > 100 && !(y > 147.6 && Math.abs(leaf(x, y, z)) > 0.45 && neckSkin(x, y, z) < 1.9) /* only the folded collar reaches up the neck, not the band under it */ && !(z > -3 && y > 146.5 && y < 150 && neckSkin(x, y, z) < 1.15) /* the side towards the neck: unseen, and on a light mesh it would come through the outer side */ && (Math.abs(x) > 19.7 || (y > 146.4 && Math.abs(leaf(x, y, z)) < 0.4 && neckSkin(x, y, z) > 1.3) /* the back of the collar dips into the body */ || shirtCalm(x, y, z) > (throat(x, y, z) < 1.2 || y > 145 ? -0.9 : -0.3)), bind: sided(trunkBind), give: { waistcoat: 0.2, coat: 0.2, jacket: 0.3 }, under: { ...TAIL, waistcoat: (x, y, z) => Math.max(vestCut(x, y, z) + 0.7, y > 137 ? vestBody(x, y, z) + 0.2 : -9) /* not the collar, which lies on top */, coat: underCoat, jacket: underJacket },
  charts: [flat([0, 0, -1], [0, 1, 0]), flat([0, 0, 1], [0, 1, 0], { scale: 0.85 }), ...[1, -1].flatMap((s) => [flat([s, 0.45, 0], [0, 0, -1], { scale: 0.5, where: (x, y) => x * s > 0 && y > 136 }), flat([s, 0, 0], [0, 1, 0], { scale: 0.75, where: (x) => x * s > 0 })]), ...sixWays({ scale: 0.5 })] }; }
/** Trunk of everything worn above the belt. Close to the arm the cloth gives way when it is lifted. */
export function trunkBind(x: number, y: number, z: number): [number, number, number] { const s = spine(Math.min(y, 146)); if (y > 124 && x > 12) return [B.chest, B.uarmR, 0.34 * smooth(13, 19.5, x) * smooth(127, 137, y)]; void z; return s; }

/** Cord that laces the shirt at the throat. Its ends hang free and swing. */
const laceP = (() => { const on = (x: number, y: number, up = 0.15): V3 => { const p = onto(shirtOuter, 'front', [[x, y], [x, y]], 1)[0]; return [p[0], p[1], p[2] - up]; }, gap = (y: number) => 0.9 + (y - 128) * 0.19, L: V3[][] = []; for (let i = 0; i < 3; i++) { const y = 131.9 + i * 2.4; L.push(curve([on(-gap(y) - 0.2, y, 0.1), on(-0.2, y + 1.1, 0.5), on(gap(y + 2.4) - 0.2, y + 2.4, 0.1)], 8), curve([on(gap(y) - 0.2, y, 0.1), on(-0.2, y + 1.3, 0.75), on(-gap(y + 2.4) - 0.2, y + 2.4, 0.1)], 8)); }
  const t = 129.3 + 7.4; L.push(curve([on(gap(t) - 0.2, t, 0.1), on(1.2, 134, 0.8), on(2.0, 129, 0.5), on(2.9, 124.5, 0.6), on(2.5, 120.6, 0.5)], 16), curve([on(-gap(t) - 0.2, t, 0.1), on(-1.6, 133, 0.7), on(-2.6, 128, 0.5), on(-2.4, 123.6, 0.5)], 14)); return L; })();
export function laces(): Part { const k = strokes(laceP.map((p) => ({ p, r: [0.24] })), 0.05, (s, a) => 0.05 * Math.sin(a * 7 + s * 3), 0.85), tips = laceP.slice(-2).map((p) => p[p.length - 1]); return {
  name: 'laces', lo: [-6, 117, -17], hi: [6, 141, -5], cell: 0.1, tris: [300, 90, 8], texel: 4, fine: 2, slots: ['thread', 'metal', 'dark', 'dark'], near: [shirtOuter], layers: [{ f: k.f, paint: (o, x, y, z) => { o.shade = (0.8 + 0.2 * fbm(x * 2, y * 2, z * 2, 2)) * (1 - 0.5 * o.deep); } }, { f: (x, y, z) => Math.min(...tips.map((t) => egg([t[0], t[1] - 0.3, t[2]], [0.34, 0.85, 0.34])(x, y, z))), paint: (o) => { o.b = 1; o.gloss = 0.5; } }],
  bind: (_x, y) => [B.chest, B.beard, smooth(133.5, 122, y)], charts: [flat([0, 0, -1]), ...sixWays({ scale: 0.5 })], loose: 0.001 }; }

// ───────── what an open coat covers ─────────
/** Half of the gap in front of the long coat and of the jacket, at each height. */
export const gapAt = (y: number) => (y > 122 ? mix(8.0, 5.0, smooth(122, 147, y)) : y > 100 ? mix(8.4, 8.0, smooth(100, 122, y)) : 8.4 + (100 - y) * 0.17 + 0.0006 * (100 - y) ** 2), jGap = (y: number) => (y > 120 ? mix(6.2, 4.6, smooth(120, 147, y)) : 6.2 + (120 - y) * 0.05 + 0.0016 * (120 - y) ** 2);
/** Negative where such a coat covers what is worn under it, for `under`. Goes by the cut and not by depth: folds and coarse triangles may be anywhere, the edge of the coat is not. */
const covered = (gap: (y: number) => number, hem: number, top = 144): Sdf => (x, y, z) => Math.max(z > 1.5 ? -9 : gap(y) + 1.2 - Math.abs(x), y - (z > 3 ? 200 : top) /* behind the neck its collar covers everything */, hem + 1.5 - y);
export const underCoat = covered(gapAt, 88), underJacket = covered(jGap, 83);

// ───────── waistcoat ─────────
export const vestBody = (() => { const c = trunk(1.25); return (x: number, y: number, z: number) => c(x, y, z); })();
/** How far outside the cut of the waistcoat a place is (negative = cloth): neck, arms, hem and the slit below the belt. */
export const vestCut = (X: number, y: number, z: number) => {
  const x = Math.abs(X), front = z < 1.5, neck = front ? Math.min(mix(-0.6, 7.4, sat((y - 121.5) / 25) ** 0.72) - Math.abs(X - 0.3), y - 121) : y - 147.6 + 0.01 * x * x;
  const arm = -smax(15.1 - 1.9 * bell(y - 136.5, 5.5) - x, 126.6 + 0.035 * (z - 1.2) ** 2 - y, 5), hem = mix(90.4 - 3.4 * bell(x - 5.5, 4.0), 92, smooth(-5, 2, z)) + 0.25 * Math.sin(X * 0.7) - y, slit = front && y < 101 ? (101 - y) * 0.3 - Math.abs(X - 1.0) : -9; return Math.max(neck, arm, hem, slit); };
const BUTTONS_Y = [118.6, 114.3, 110, 105.7];
const vestFolds = later(() => ({ on: vestBody, c: mid, y0: 88, y1: 143, grid: [1.3, 0.5], seed: 12, fine: 0.2, sag: 0.004, rounds: 260,
  more: (o, a, y) => { o[0] = 0.01 + 0.05 * smooth(99, 90, y); o[1] = 0.055 * bell(y - 106.5, 4.5); for (const s of [1, -1]) { const w = s < 0 ? TAU : 0; rays(o, a, y, [s * 1.25 + w, 126], 18, 20, 0.12); for (const b of BUTTONS_Y) line(o, a, y, [0.13, b], [s * 1.2 + w, b - 3], 16, 2.6, 0.09); rays(o, a, y, [PI - s * 0.75, 108], 14, 15, 0.16); } },
  free: (a, y, [x, , z]) => 0.95 * smooth(-0.3, -3.5, vestCut(x, y, z)) * (Math.abs(turnTo(a, 0.13)) < 0.08 ? 0.3 : 1) }));
const at = (x: number, y: number) => onto(vestBody, 'front', [[x, y], [x, y]], 1)[0];
const BUTTONS = BUTTONS_Y.map((y) => at(2.35, y)).map(([x, y, z]): V3 => [x, y, z - 0.35]);
const vestSeams = lateSeam(() => { const f: Sdf = (x, y, z) => vestBody(x, y, z) - vestFolds.at(x, y, z), g: Sdf = (x, y, z) => f(-x, y, z); return [
  onto(f, 'front', [[3.9, 120], [3.7, 112], [3.7, 104]], 20), onto(f, 'front', [[9.2, 144], [9.9, 134], [9.4, 120], [9.0, 106]], 40), onto(f, 'front', [[-8.4, 144], [-9.1, 134], [-8.6, 120], [-8.4, 106]], 40),
  onto(f, 'back', [[0, 146.4], [0, 118], [0, 93.5]], 50), onto(f, 'side', [[1.5, 126], [1.5, 110], [1.7, 92]], 30), onto(g, 'side', [[1.5, 126], [1.5, 110], [1.7, 92]], 30).map(([x, y, z]): V3 => [-x, y, z]),
]; });
/** Flap of a pocket: a slab that follows the cloth under it. */
const flap = (sx: number, cy: number, w: number, h: number) => (x: number, y: number, z: number) => { if (z > 0) return 9; const u = Math.abs(x - sx) - w, t = y - cy - 0.1 * Math.abs(x - sx) * Math.sign(sx), v = Math.abs(t) - h + 0.45 * bell(u + w, 1.6) * (t < 0 ? -1 : 0); return smax(Math.abs(vestBody(x, y, z) - vestFolds.calm(x, y, z) - 0.25) - 0.3, Math.max(u, v), 0.25); };
const flaps = [flap(9.6, 112, 3.7, 1.75), flap(-9.0, 112, 3.7, 1.75), flap(-8.6, 127.6, 2.7, 0.75)];
const flapSeams = (x: number, y: number, z: number) => { let t = 0; for (const [sx, cy, w, h] of [[9.6, 112, 3.7, 1.75], [-9.0, 112, 3.7, 1.75]]) { if (z > 0) continue; const u = Math.abs(x - sx) - w + 0.5, v = Math.abs(y - cy - 0.1 * Math.abs(x - sx) * Math.sign(sx)) - h + 0.5, e = Math.max(u, v); if (Math.abs(e) < 0.2) t = Math.max(t, bump(e, 0.2) * dash(u > v ? y : x, 0.9)); } return t; };
const strap = (() => { const R = trunk(1.6); return { f: ((x, y, z) => (z < 3 ? 9 : smax(smax(Math.abs(R(x, y, z)) - 0.22, Math.abs(y - 108.4) - 1.05, 0.15), Math.abs(x) - 11, 0.2))) as Sdf, buckle: ring([0, 108.4, 20 - R(0, 108.4, 20) + 0.25], 1.35, 1.5, 0.26) }; })();
/** A watch on a chain, from the second button to the pocket. */
const chain = (() => { const a = BUTTONS[1], b = at(8.2, 113.2), L = curve([a, [mix(a[0], b[0], 0.3), 111.6, a[2] - 0.35], [mix(a[0], b[0], 0.7), 111.2, at(6.4, 111.2)[2] - 0.6], [b[0], b[1], b[2] - 0.5]], 26); return strokes([{ p: L, r: [0.17] }], 0.02, (_s, t) => 0.11 * Math.cos(t * 9)); })();
/** Closed shape of the waistcoat, for hiding and shading what is under it. */
export const vestShell: Sdf = (x, y, z) => smax(vestBody(x, y, z), vestCut(x, y, z), 0.3);
const vestCloth: Sdf = (x, y, z) => {
  let d = vestBody(x, y, z); if (Math.abs(d) > 3) return d; const c = vestCut(x, y, z); d += vestSeams.cut(x, y, z) - vestFolds.at(x, y, z); if (z < 1.5 && y < 123 && y > 99) d += 0.3 * smooth(0.95, 1.2, x) * smooth(6.5, 2.5, x); // his right side closes over the left
  d -= 0.13 * smooth(-0.8, -0.66, c) - 0.1 * bump(c + 0.86, 0.26);
  for (const b of BUTTONS) { const r = Math.hypot(x - b[0], y - b[1]); if (r < 3.4 && z < 0) d += 0.14 * bell(r - 1.5, 0.8) + 0.16 * bump(r, 1.2) + 0.1 * bump(y - b[1] + 0.1 * (x - b[0]), 0.7) * smooth(1, 2, r) * smooth(3.4, 2.2, r); }
  return d; };
const vestF: Sdf = (x, y, z) => { const c = vestCloth(x, y, z); if (c > 3) return c; let d = smax(c, vestCut(x, y, z), 0.28); for (const f of flaps) d = smin(d, f(x, y, z), 0.06); return smin(d, strap.f(x, y, z), 0.05); };
/** The shell the light mesh is made from: pockets, buttons and seams are only painted on. */
const vestCalm: Sdf = (x, y, z) => { const c = vestBody(x, y, z); return Math.abs(c) > 3 ? c : c - vestFolds.calm(x, y, z) - 0.1; };
const vestHull: Sdf = (x, y, z) => { const c = vestCalm(x, y, z); return Math.abs(c) > 3 ? c : Math.max(smax(c, vestCut(x, y, z), 0.28), -(c + 0.8)); };
export const button = (b: V3, r: number): Sdf => (x, y, z) => { const q = Math.hypot(x - b[0], y - b[1]); return egg(b, [r, r, 0.42])(x, y, z) - 0.1 * bump(q - r * 0.77, 0.2) - 0.1 * bump(q, r * 0.36) - 0.05 * bump(q - r * 0.45, 0.14); };
const studs: Sdf = (() => { const B2 = BUTTONS.map((b) => button(b, 1.02)); return (x, y, z) => { if (z > 0) return strap.buckle(x, y, z); let d = chain.f(x, y, z); for (const b of B2) d = Math.min(d, b(x, y, z)); return d; }; })();
export function waistcoat(): Part { return {
  name: 'waistcoat', lift: 0.3, hull: vestHull, depth: 1.1, lo: [-22, 84, -18], hi: [22, 150, 18], cell: 0.22, tris: [1150, 380, 90], texel: 5.4, fine: 2, slots: ['vest', 'vest2', 'trim', 'metal'], near: [body, neckSkin], loose: 0.001,
  layers: [{ f: vestF, paint: (o, x, y, z) => { const c = vestCut(x, y, z), b = vestCloth(x, y, z); worn(o, x, y, z, 0.45, 0.35); o.shade *= (1 - 0.22 * smooth(98, 89, y) * fbm(x * 0.5, y * 0.3, z * 0.5, 2)) * (1 - 0.2 * vestFolds.deep(x, y, z)) * (1 + 0.16 * smooth(138, 146, y)); const inside = b < -0.55 ? 1 : 0, back = z > 1.6 ? 1 : 0; o.b = Math.max(inside, back * 0.999); if (strap.f(x, y, z) < 0.1) o.b = 0; const pipe = smooth(-0.82, -0.72, c) * (1 - inside); o.c = Math.max(pipe * 0.85, 0.7 * vestSeams.thread(x, y, z), 0.8 * flapSeams(x, y, z)); o.b *= 1 - o.c; if (inside) o.shade *= 0.85; } }, { f: studs, paint: (o, x, y, z) => { o.d = 1; o.shade = (0.82 + 0.35 * o.edge) * (1 - 0.6 * o.deep); o.gloss = 0.5 + 0.3 * noise(x * 3, y * 3, z * 3); } }],
  keep: (x, y, z) => vestCalm(x, y, z) > (vestCut(x, y, z) > -1.6 ? -1.1 : -0.4), bind: sided((x, y, z) => { if (y < 100) { const w = 0.55 * smooth(96, 87, y) * smooth(2, 9, x) * (z < 3 ? 1 : 0.6); if (w > 0.01) return [B.hips, B.thighR, w]; } return trunkBind(x, y, z); }),
  focus: (x, y, z) => 1 + 0.6 * smooth(-2, 0, vestCut(x, y, z)), give: { coat: 0.4 }, under: { coat: covered(gapAt, 78) },
  charts: [flat([0, 0, -1], [0, 1, 0]), flat([0, 0, 1], [0, 1, 0], { scale: 0.85 }), ...[1, -1].flatMap((s) => [flat([s, 0.1, 0], [0, 1, 0], { scale: 0.8, bias: -0.1, where: (x) => x * s > 0 }), flat([s * 0.5, 1, 0], [0, 0, -1], { scale: 0.8, bias: -0.1, where: (x, y) => x * s > 0 && y > 138 })]), ...sixWays({ scale: 0.6, bias: -0.15 })] }; }

/** Middle line of whatever is tied around the waist. */
export const beltY = (x: number, z: number) => 102.3 + 0.02 * x - 0.5 * smooth(-4, -12, z), beltC = column(trunkRows(1.25));
export { angle, TAU };
