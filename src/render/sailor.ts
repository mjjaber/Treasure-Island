import { Bind, bell, mixHex, Ring, Sculpt, tone, V3 } from './sculpt';
import { arm, B, Figure, joints, leg, Side } from './rig';
import { hand } from './hand';
import { sat, smooth, TAU } from '../core/math';

/** Colours of the Look options. Also used for the swatches in the wardrobe. */
export const SKINS = [0xf2c8a0, 0xd9a070, 0xb07848, 0x80502f, 0x5a3824, 0xe8b08c];
export const COATS = [0x2f7f86, 0xc0503c, 0x6a4a8c, 0xd99a36, 0x3f6a48, 0x34406c, 0xa8456c, 0x7a5a40, 0xc9922e, 0x47608c, 0xe6dcc4, 0x93513a, 0x5d7180, 0x2b2c38];
export const HAIRS = [0x3a2a24, 0x7a4a2c, 0xc8803c, 0xe8d8b0, 0x8a8a90, 0xb0402c];
/** [skin, coat, hair colour, hat, beard, build], then the choices of people/looks.ts (missing in old saves) */
export type Look = [number, number, number, number, number, number, ...number[]];
/** What the traders wear on top of their look. */
export type Role = '' | 'mapwright' | 'lamplighter' | 'tidekeeper' | 'shipwright' | 'outfitter' | 'keeper' | 'harbour';

const BRASS = 0xe0aa48, LEATHER = 0x7a4c2e, CREAM = 0xf0e4c8;
/** Weave of everyday cloth, finer than sails. */
const CL = 9;
type Cut = 'coat' | 'vest' | 'jacket';
export interface Outfit { cut: Cut; main: number; lining: number; trim: number; under: number; shirt: number; stripe: '' | 'navy' | 'red'; pants: number; sash: number; scarf: number; boots: number; }
/** Every coat colour is also its own cut, so two sailors rarely look alike. */
/** Dyes for any outfit: the cloth, what it is lined with, and what it is tied with. The first is what the tailor chose. They travel in look[14]. */
export const DYES: [string, number, number, number][] = [['As sewn', 0, 0, 0], ['Poppy', 0xd8402f, 0xf2c14a, 0x2f7f86], ['Tangerine', 0xf07f2a, 0x2c5f7a, 0xf6e3b4], ['Sunflower', 0xf0bc2c, 0x7a3f86, 0xc8402f], ['Parrot green', 0x4fa83a, 0xf0c04a, 0xd8503a], ['Lagoon', 0x1fa79a, 0xf4906a, 0xf2e6c0], ['Kingfisher', 0x2376c4, 0xf08a3c, 0xf0d488], ['Violet sea', 0x6c48c0, 0x58c8b4, 0xf0c04a], ['Orchid', 0xc84aa8, 0x3a3f7c, 0xa8e0d0], ['Flamingo', 0xf27a92, 0x2f8f8a, 0xfbeed2], ['Sea foam', 0xa4dcc4, 0xd8607a, 0x3a6a88], ['Pearl', 0xf0eadb, 0xc8963c, 0x3a5a8c], ['Squid ink', 0x1f1d2c, 0xa8283c, 0xe0b050]];
export function dyed(o: Outfit, l: Look): Outfit { const d = DYES[l[14] ?? 0]; if (!d?.[1]) return o; const q = { ...o, main: d[1], lining: d[2] }; if (o.sash) q.sash = d[3]; if (o.scarf) q.scarf = d[3]; if (o.stripe || o.pants === 0xd8ccb0 || l[1] === 10 || l[1] === 11) q.pants = d[1]; return q; }
export const OUTFITS: Outfit[] = [
  { cut: 'coat', main: COATS[0], lining: 0xc98a3c, trim: BRASS, under: 0xb9853e, shirt: CREAM, stripe: '', pants: 0x5a4c50, sash: 0, scarf: 0, boots: 0x6a452e },
  { cut: 'vest', main: COATS[1], lining: 0x7a2f2a, trim: BRASS, under: 0, shirt: CREAM, stripe: '', pants: 0x42506a, sash: 0xd8a23e, scarf: 0, boots: 0x5a3c2c },
  { cut: 'coat', main: COATS[2], lining: 0xd0a046, trim: 0xd9c9ee, under: 0x3c3350, shirt: 0xf4ecdc, stripe: '', pants: 0x4a4450, sash: 0, scarf: 0xe6d6f2, boots: 0x4a3830 },
  { cut: 'jacket', main: COATS[3], lining: 0x8a5a26, trim: 0x6a4024, under: 0, shirt: 0xf0e6d0, stripe: 'navy', pants: 0x6a4a3a, sash: 0x2f7f86, scarf: 0, boots: 0x6a452e },
  { cut: 'vest', main: COATS[4], lining: 0x2a4030, trim: 0xc8a45a, under: 0, shirt: 0xe8dcc0, stripe: '', pants: 0x7a5638, sash: 0, scarf: 0xc0503c, boots: 0x4e3a2c },
  { cut: 'coat', main: COATS[5], lining: 0xb8402f, trim: 0xe8b84c, under: 0xeadfc6, shirt: 0xf6efe0, stripe: '', pants: 0xd8ccb0, sash: 0, scarf: 0, boots: 0x3c3030 },
  { cut: 'jacket', main: COATS[6], lining: 0x5a2a44, trim: 0xf0d8a8, under: 0, shirt: 0xf4ece0, stripe: '', pants: 0x44566a, sash: 0x4a3a6c, scarf: 0, boots: 0x5a3c34 },
  { cut: 'vest', main: COATS[7], lining: 0x4a3626, trim: 0xb88a50, under: 0, shirt: 0xf0e6d0, stripe: 'red', pants: 0x4a6464, sash: 0, scarf: 0x2f8f8a, boots: 0x5c402c },
  // from here on: what they are made of is in people/outfits.ts
  { cut: 'coat', main: COATS[8], lining: 0x6a5a3c, trim: 0x8a6a34, under: 0x5a5a52, shirt: 0xe4dac6, stripe: 'navy', pants: 0x4c5058, sash: 0, scarf: 0, boots: 0x3e342c },
  { cut: 'vest', main: COATS[9], lining: 0x34405c, trim: 0xe6dcc4, under: 0, shirt: 0xe9dfca, stripe: 'navy', pants: 0x8a7350, sash: 0, scarf: 0, boots: 0x6a452e },
  { cut: 'vest', main: COATS[10], lining: 0xb8ab90, trim: 0xc8a45a, under: 0, shirt: 0xefe5cf, stripe: '', pants: 0x4b3a34, sash: 0, scarf: 0, boots: 0x54382a },
  { cut: 'vest', main: 0x3c5a58, lining: 0x2c4442, trim: 0xc8a45a, under: 0, shirt: 0xf0e6d2, stripe: '', pants: COATS[11], sash: 0xd0a050, scarf: 0, boots: 0x4e3628 },
  { cut: 'jacket', main: COATS[12], lining: 0x7a6a50, trim: 0xd8cdb0, under: 0, shirt: 0xe8dec8, stripe: 'red', pants: 0x6a5a48, sash: 0, scarf: 0xb8523c, boots: 0x3c2e28 },
  { cut: 'coat', main: COATS[13], lining: 0x9c2c34, trim: 0xb9bcc4, under: 0x7c3038, shirt: 0xf2ecdf, stripe: '', pants: 0x3c3a40, sash: 0, scarf: 0, boots: 0x2e2826 },
];

/** Smooth curve through [y, value...] rows. */
const curve = (K: number[][], y: number, c: number) => { let i = 0; while (i < K.length - 2 && y > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], p = K[Math.max(0, i - 1)], q = K[Math.min(K.length - 1, i + 2)], h = b[0] - a[0], t = sat((y - a[0]) / h), m0 = ((b[c] - p[c]) / (b[0] - p[0] || 1)) * h, m1 = ((q[c] - a[c]) / (q[0] - a[0] || 1)) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * m1; };
/** Half width, half depth and forward shift of the body by height. */
const BODY = [[0.8, 0.07, 0.07, 0.01], [0.835, 0.128, 0.102, 0.009], [0.88, 0.152, 0.116, 0.008], [0.95, 0.146, 0.11, 0.004], [1.02, 0.146, 0.112, 0.002], [1.1, 0.158, 0.12, 0.002], [1.2, 0.177, 0.129, 0.004], [1.28, 0.176, 0.124, 0.008], [1.335, 0.158, 0.11, 0.012], [1.37, 0.122, 0.09, 0.014], [1.395, 0.084, 0.078, 0.014], [1.42, 0.066, 0.066, 0.01]];
export const HEAD: V3 = [0, 1.58, 0];

export function sailor(l: Look, role: Role = ''): Figure {
  const n = (v: number, m: number) => ((v % m) + m) % m, fat = [0, 1, -0.45, 0.3, -0.2][n(l[5], 5)], sx = 0.2 + fat * 0.014;
  const hat = n(l[3], 7), style = [0, 1, 2, 1, 0, 2][n(l[2], 6)], j = joints({ sho: [sx, 1.322, 0.01], elb: [sx, 1.06, 0.01], wri: [sx, 0.83, 0.01], knu: [sx, 0.737, 0.01], plume: hat === 4 ? [0.11, 1.8, 0.06] : hat === 1 ? [0.06, 1.62, 0.17] : hat === 6 ? [0, 1.86, -0.02] : hat === 2 ? [0, 1.8, 0.05] : [0, 1.6, 0.17] });
  const chin = n(l[4], 4) === 3; if (!chin) j.beard = [0, 1.35, -0.1];
  return { near: () => model(l, role, 0.82, fat, sx).build(true), far: () => model(l, role, 0.55, fat, sx).build(true), j, beardOn: chin ? 'jaw' : 'chest', plumeUp: hat === 2 || hat === 4 || hat === 6 };
}

function model(l: Look, role: Role, q: number, fat: number, sx: number) {
  const g = new Sculpt(q), n = (v: number, m: number) => ((v % m) + m) % m, near = q > 0.7;
  const o: Outfit = { ...dyed(OUTFITS[n(l[1], OUTFITS.length)], l) }, skin = SKINS[n(l[0], 6)], hair = HAIRS[n(l[2], 6)];
  if (role === 'shipwright' || role === 'keeper') { o.cut = 'vest'; o.scarf ||= 0; }
  const A: Ctx = { g, near, o, skin, hair, hat: n(l[3], 7), beard: [0, 1, 2, 3, 3, 1, 1][n(l[4], 7)], style: [0, 1, 2, 1, 0, 2][n(l[2], 6)], face: n(l[0] * 2 + l[2] + l[5], 3), fat, sx, role };
  // painted shade: under the chin, between the legs, under the arms and the coat
  g.ao = (p, nn) => { let k = 1; if (p[1] < 1.42 && p[1] > 1.3 && Math.hypot(p[0], p[2]) < 0.1) k *= 0.72 + 0.28 * sat((1.42 - p[1]) / -0.1 + 1); if (p[1] < 0.95 && Math.abs(p[0]) < 0.06 && p[1] > 0.4) k *= 0.72; if (Math.abs(p[0]) > 0.12 && Math.abs(p[0]) < sx - 0.02 && p[1] > 0.95 && p[1] < 1.28 && Math.abs(nn[0]) > 0.6) k *= 0.78; if (p[1] < 0.06) k *= 0.8 + p[1] * 3; return k * (0.95 + 0.05 * nn[1]); };
  head(A); hairdo(A); beard(A); headwear(A); torso(A); for (const s of [-1, 1] as Side[]) { limb(A, s); legs(A, s); } if (role) extras(A); return g;
}
interface Ctx { g: Sculpt; near: boolean; o: Outfit; skin: number; hair: number; hat: number; beard: number; style: number; face: number; fat: number; sx: number; role: Role; }

// ───────────── head ─────────────
const RX = 0.15, RY = 0.186, RZ = 0.162;
/** The sculpted head: direction in, point out. `k` swells it for hair and hats. */
function skull(ang: number, el: number, k = 1, face = 0, feat = 1): V3 {
  const ce = Math.cos(el), x0 = Math.sin(ang) * ce, y0 = Math.sin(el), z0 = -Math.cos(ang) * ce; let x = x0 * RX * k, y = y0 * RY * k, z = z0 * RZ * k; const fr = smooth(0.02, -0.1, z);
  if (y < 0) { const t = -y / RY, jaw = [0.17, 0.11, 0.22][face]; x *= 1 - jaw * t * t; if (z > 0) z *= 1 - 0.24 * t; } else if (z > 0) z *= 1.05;
  if (feat > 0) {
    const ax = Math.abs(x); let d = 0;
    d += 0.02 * bell(ax - 0.06, 0.034) * bell(y - 0.004, 0.03); // eye sockets
    d -= 0.011 * bell(ax - 0.05, 0.05) * bell(y - 0.052, 0.022); // brow
    d -= 0.013 * bell(ax - 0.074, 0.036) * bell(y + 0.05, 0.034); // cheeks
    d -= 0.012 * bell(x, 0.05) * bell(y + 0.096, 0.036); // mouth
    d += 0.008 * bell(x, 0.05) * bell(y + 0.126, 0.014); // under the lip
    d -= [0.022, 0.03, 0.014][face] * bell(x, 0.052) * bell(y + 0.158, 0.03); // chin
    z += d * fr * feat; x += Math.sign(x) * 0.006 * bell(y + 0.045, 0.04) * bell(ax - 0.1, 0.05) * feat;
  }
  return [HEAD[0] + x, HEAD[1] + y, HEAD[2] + z];
}
/** Front of the face at (x, y) relative to the middle of the head. */
function faceZ(x: number, y: number, face: number): number { const c = Math.sqrt(Math.max(0.02, 1 - (x / RX) ** 2 - (y / RY) ** 2)); const el = Math.asin(Math.max(-1, Math.min(1, y / RY))), ce = Math.cos(el) || 1, an = Math.asin(Math.max(-1, Math.min(1, x / RX / ce))); void c; return skull(an, el, 1, face)[2]; }

function head(A: Ctx) {
  const { g, near, skin, face, fat, hair } = A, rosy = mixHex(skin, 0xe0604a, 0.26), jawBind = (p: V3): Bind => { const y = p[1] - HEAD[1], z = p[2], w = smooth(-0.1, -0.13, y) * smooth(0.03, -0.06, z); return [B.head, B.jaw, w]; };
  g.bindAt = jawBind; g.mat('plain', 1, 'skin').color(skin); const R = near ? [-90, -68, -53, -41, -32, -24, -15, -5, 4, 13, 22, 36, 56, 90] : [-90, -56, -34, -16, 2, 18, 42, 90], stub = A.beard === 0 && face === 1;
  g.grid(R.map((d) => { const n = g.seg(19), row: V3[] = []; for (let i = 0; i <= n; i++) { const u = i / n, a = (u - 0.095 * Math.sin(u * TAU)) * TAU; row.push(skull(i === n ? 0 : a, (d * Math.PI) / 180, 1, face)); } return row; }), { closed: true, flip: true, col: (_, __, p) => { const x = Math.abs(p[0]), y = p[1] - HEAD[1], f = smooth(0, -0.08, p[2]); let c = mixHex(skin, rosy, f * bell(x - 0.078, 0.034) * bell(y + 0.05, 0.034)); c = mixHex(c, tone(skin, 0.78), f * bell(x - 0.058, 0.032) * bell(y - 0.006, 0.026) * 0.55); if (stub) c = mixHex(c, mixHex(skin, hair, 0.5), f * smooth(-0.06, -0.1, y) * 0.5); return c; } });
  // neck
  g.bindAt = null; g.loft([{ y: 1.33, x: 0.074, z: 0.072, cz: 0.014, b: [B.chest, B.head, 0] }, { y: 1.4, x: 0.066, z: 0.066, cz: 0.012, b: [B.chest, B.head, 0.6] }, { y: 1.46, x: 0.072, z: 0.072, cz: 0.01, b: [B.head, B.head, 0] }], 9);
  // nose
  const ns = [1, 1.28, 0.84][(face + (fat > 0 ? 1 : 0)) % 3], nz = (y: number) => faceZ(0, y, face) + 0.006; g.bone(B.head).color(mixHex(skin, rosy, 0.25)); g.loft([{ y: HEAD[1] - 0.056, x: 0.006 * ns, z: 0.006, cz: nz(-0.056) - 0.006 * ns, col: tone(skin, 0.8) }, { y: HEAD[1] - 0.05, x: 0.021 * ns, z: 0.019 * ns, cz: nz(-0.05) - 0.01 * ns, col: tone(skin, 0.86) }, { y: HEAD[1] - 0.033, x: 0.026 * ns, z: 0.026 * ns, cz: nz(-0.034) - 0.014 * ns, col: mixHex(skin, rosy, 0.6) }, { y: HEAD[1] - 0.01, x: 0.0175 * ns, z: 0.021 * ns, cz: nz(-0.012) - 0.008 * ns }, { y: HEAD[1] + 0.045, x: 0.012, z: 0.01, cz: nz(0.05) + 0.002 }], near ? 9 : 5);
  // ears
  for (const s of [-1, 1]) { g.push(s * 0.147, HEAD[1] - 0.012, 0.012, s * -0.42, 0, s * -0.1).color(mixHex(skin, rosy, 0.35)).ball(s * 0.012, 0, 0, 0.014, 0.041, 0.027, near ? 8 : 5, { paint: near ? (p) => (p[0] * s > 0.02 && p[2] < 0.012 ? tone(skin, 0.66) : -1) : undefined }).pop(); }
  if (A.face === 1 || A.role === 'keeper') g.mat('metal', 3).color(BRASS).bone(B.head).tube(loop((a) => [0.158, HEAD[1] - 0.062 + Math.cos(a) * 0.016, 0.008 + Math.sin(a) * 0.016], 8), [0.0042], 3, { loop: true });
  // eyes: the front of a ball, with the iris painted ring by ring
  const iris = [0x5a7a8c, 0x7a5230, 0x4a7a50, 0x4a3020][(A.face + n4(A.hair >> 4)) % 4], ey = 1.585, ex = 0.057, ez = -0.118, r = 0.0335;
  for (const s of [-1, 1]) {
    g.mat('plain', 1, 'eye').bone(s < 0 ? B.eyeL : B.eyeR).push(s * ex, ey, ez, 0, Math.PI / 2, 0); const ring = (a: number, col: number, hard = false) => ({ y: -Math.cos(a) * r, x: Math.sin(a) * r, col, hard }), ink = 0x140d0d, white = 0xfbf6ee; // the axis of the rings looks forward
    g.loft(near ? [ring(0, ink), ring(0.33, ink, true), ring(0.335, tone(iris, 1.3)), ring(0.62, iris), ring(0.69, tone(iris, 0.36), true), ring(0.7, white), ring(1.15, white), ring(1.75, tone(white, 0.8))] : [ring(0, ink), ring(0.55, tone(iris, 0.6), true), ring(0.56, white), ring(1.5, white)], near ? 10 : 6).pop();
    if (near) g.bone(B.head).color(0xffffff, 0.45).stud([s * ex + 0.012, ey + 0.013, ez - r * 0.93], [0.3, 0.3, -1], 0.0062, 0.003, 4);
    // lids: the upper one turns down to blink
    g.mat('plain', 1, 'skin').bone(B.lid); const lid = (e0: number, e1: number, k: number, lash: boolean, nu: number, nv: number) => g.patch((u, v) => { const a = (u - 0.5) * 2.9, e = e0 + (e1 - e0) * v, c = Math.cos(e), w = Math.cos(a * 0.5); return [s * ex + Math.sin(a) * c * r * k, ey + (Math.sin(e) * 1.04) * r * k - (1 - w) * 0.004, ez - Math.cos(a) * c * r * k]; }, nu, nv, { flip: true, col: (_, v) => (lash && v < 0.1 ? 0x2a1a18 : mixHex(tone(skin, 0.86), rosy, 0.2)) });
    lid(0.5, 2.1, 1.11, true, 7, near ? 4 : 2); g.bone(B.head); if (near) lid(-1.5, -0.62, 1.07, false, 6, 1);
  }
  // brows
  g.mat('plain', 1, 'hair').bone(B.brow).color(A.face === 2 ? hair : tone(hair, 0.85)); const bw = A.beard ? 1.25 : 1; for (const s of [-1, 1]) { const p = (x: number, y: number): V3 => [s * x, HEAD[1] + y, faceZ(s * x, y, face) - 0.004]; g.tube([p(0.024, 0.05), p(0.048, 0.061), p(0.074, 0.06), p(0.096, 0.046)], [[0.006, 0.008 * bw], [0.007, 0.0098 * bw], [0.006, 0.008 * bw], [0.003, 0.004]], near ? 5 : 3, { up: [0, 1, 0], open: true }); }
  // mouth: lips around a dark opening that the jaw can pull down
  const my = -0.094, mw = 0.041, arc = (u: number) => my + 0.011 * (Math.abs(u) ** 2), mz = (x: number, y: number) => faceZ(x, y, face); const lip = mixHex(skin, 0xb84a40, 0.42);
  if (near) g.mat('plain').patch((u, v) => { const x = (u - 0.5) * 2 * mw, y = arc((u - 0.5) * 2) - v * 0.002; return [x, HEAD[1] + y, mz(x, y) - 0.003 - v * 0.0005]; }, 6, 3, { flip: true, col: (_, v) => (v < 0.3 ? 0xf4ecdc : v < 0.7 ? 0x5a1c1c : 0xb8504a), bind: (u, v) => [B.head, B.jaw, v * Math.sqrt(Math.max(0, 1 - ((u - 0.5) * 2) ** 2)) * 0.96 + v * 0.04] });
  g.mat('plain', 1, 'skin').color(lip); const P = (u: number, dy: number, dz: number): V3 => { const x = u * mw * 1.06, y = arc(u) + dy; return [x, HEAD[1] + y, mz(x, y) - dz]; }; const U = [-1, -0.5, 0, 0.5, 1];
  if (near) { g.bone(B.head).tube(U.map((u) => P(u, 0.003, 0.002)), [0.002, 0.0045, 0.0042, 0.0045, 0.002], 4, { up: [0, 1, 0], open: true }); g.tube(U.map((u) => P(u * 0.94, -0.0055, 0.002)), [0.0022, 0.0058, 0.0068, 0.0058, 0.0022], 4, { up: [0, 1, 0], open: true, bind: (i) => [B.head, B.jaw, [0.05, 0.85, 1, 0.85, 0.05][i]] }); } else g.color(tone(lip, 0.7)).bone(B.head).tube(U.map((u) => P(u, 0, 0.003)), [0.002, 0.005, 0.005, 0.005, 0.002], 3, { up: [0, 1, 0], open: true });
}
const n4 = (v: number) => v & 3;
/** Closed path: f(angle) sampled n times, first point repeated at the end. */
export const loop = (f: (a: number) => V3, n: number): V3[] => { const P: V3[] = []; for (let i = 0; i <= n; i++) P.push(f(((i % n) / n) * TAU)); return P; };

// ───────────── hair ─────────────
/** Where hair starts, as an elevation by angle around the head. */
const hairline = (a: number) => { const c = Math.cos(a), s = Math.abs(Math.sin(a)); return c > 0 ? 0.62 * c * c + 0.08 * (1 - c * c) - 0.5 * bell(s - 1, 0.1) : 0.05 - 0.75 * c * c; };
function lock(A: Ctx, a0: number, e0: number, a1: number, e1: number, w: number, lift: number, flick = 0, bind?: (i: number) => Bind) {
  const P: V3[] = [], R: [number, number][] = [], N = A.near ? 4 : 3; for (let i = 0; i < N; i++) { const t = i / (N - 1), k = 1.05 + lift * Math.sin(Math.PI * Math.min(1, t * 1.1)) + flick * t * t; P.push(skull(a0 + (a1 - a0) * t, e0 + (e1 - e0) * t, k, A.face, 0)); R.push([w * (1 - t * t * 0.75), w * 0.55 * (1 - t * 0.65)]); }
  const m = P[1], up: V3 = [m[0] - HEAD[0], m[1] - HEAD[1], m[2] - HEAD[2]]; A.g.tube(P, R, 5, { up, bind });
}
function hairdo(A: Ctx) {
  const { g, near, hair, hat, style, face } = A; g.mat('plain', 1, 'hair').bone(B.head); const covered = hat !== 0 && hat !== 6, light = tone(hair, 1.22), dark = tone(hair, 0.82);
  // the cap of hair everything else grows from
  const top = covered ? 0.9 : 1.2; g.color(dark).shell((a, v) => { const e0 = hairline(a), e = e0 + (Math.PI / 2 - e0) * v, k = 1 + Math.min(1, v * 5) * (covered ? 0.035 : 0.07 + 0.03 * Math.sin(a * 5 + v * 4) * (1 - v)); return skull(a, v > 0.999 ? Math.PI / 2 : Math.min(e, Math.PI / 2), k, face, 0); }, 16, near ? 5 : 3, { col: (_, v) => mixHex(dark, hair, v * top) }); g.color(hair);
  const lid = hat === 1 ? -0.02 : covered ? 0.3 : 9, L = (a0: number, e0: number, a1: number, e1: number, w: number, lift: number, flick = 0, bind?: (i: number) => Bind) => { g.color(mixHex(dark, light, 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(a0 * 7.3 + e1 * 9)))); lock(A, a0, Math.min(e0, lid), a1, e1, w, lift, flick, bind); };
  if (style === 0) { // wind-blown and short
    if (!covered) { for (const [a, b, e] of [[-0.35, 0.75, 0.5], [-0.75, 0.25, 0.48], [-1.1, -0.35, 0.52], [0.1, 1.15, 0.42]]) L(a, 1.25, b, e, 0.042, 0.13, 0.07); for (const a of [-2.3, -1.6, 1.6, 2.3]) L(a * 0.8, 1.2, a, 0.25, 0.046, 0.09, 0.06); for (const a of [2.75, 3.5, 3.14]) L(a, 1.3, a + 0.15, -0.25, 0.046, 0.08, 0.05); }
    for (const a of near ? [-2.9, -2.3, 2.3, 2.9, 3.14] : [-2.6, 2.6, 3.14]) L(a * 0.95, 0.35, a, -0.72, 0.036, 0.05, 0.07); for (const s of [-1, 1]) L(s * 1.42, 0.3, s * 1.5, -0.4, 0.02, 0.03, 0.02);
  } else if (style === 1) { // combed back into a tail with a ribbon
    if (!covered) for (const a of [-0.9, -0.3, 0.3, 0.9]) L(a * 0.5, 0.62, a * 1.9, 1.15, 0.05, 0.1, -0.02); if (hat !== 1) for (const a of near ? [-1.9, -2.4, 1.9, 2.4] : [-2.2, 2.2]) L(a * 0.8, 0.5, a < 0 ? -3.0 : 3.0, -0.05, 0.036, 0.05, 0.02);
    const dy = hat === 1 ? -0.06 : 0, T = (i: number): Bind => [B.head, B.plume, [0, 0.35, 0.8, 1, 1, 1][i]]; g.color(hair).tube([[0, 1.585 + dy, 0.15], [0, 1.57 + dy, 0.2], [0.006, 1.5 + dy, 0.222], [0.012, 1.41, 0.212], [0.016, 1.33, 0.2], [0.02, 1.27, 0.212]], [0.026, 0.03, 0.04, 0.037, 0.026, 0.006], 8, { bind: T }); g.mat('cloth', CL).color(0xb8402f).tube([[0, 1.578 + dy, 0.176], [0, 1.57 + dy, 0.198]], [0.035, 0.035], 7, { open: true, bind: () => [B.head, B.plume, 0.3] }); g.mat('plain', 1, 'hair');
    if (hat !== 1) for (const s of [-1, 1]) L(s * 0.95, 0.5, s * 1.3, -0.35, 0.016, 0.06, 0.05);
  } else { // long and wavy
    if (!covered) { for (const [a, b] of [[-0.25, -1.35], [0.1, 1.25], [0.45, 1.55], [-0.6, -1.6]]) L(a, 1.2, b, 0.3, 0.05, 0.12, 0.03); }
    for (const a of near ? [1.5, 1.95, 2.4, 2.85, -1.5, -1.95, -2.4, -2.85, 3.14] : [1.7, 2.3, -1.7, -2.3, 3.14]) { const p0 = skull(a * 0.97, 0.45, 1.07, face, 0), p1 = skull(a, -0.1, 1.16, face, 0), c = Math.sin(a), d = -Math.cos(a), P: V3[] = [p0, p1, [c * 0.155, 1.47, d * 0.155 + 0.01], [c * 0.172, 1.4, d * 0.165 + 0.012], [c * 0.16, 1.345, d * 0.16 + 0.02]]; g.color(mixHex(dark, light, 0.5 + 0.5 * Math.sin(a * 6.1))).tube(P, [[0.045, 0.02], [0.05, 0.03], [0.045, 0.03], [0.038, 0.026], [0.012, 0.01]], 6, { up: [c, 0.1, d], bind: (i) => [B.head, B.plume, hat === 4 || hat === 6 ? 0 : [0, 0, 0.15, 0.3, 0.45][i]] }); }
  }
}

function beard(A: Ctx) {
  const { g, near, hair, face } = A, k = A.beard; if (!k) return; const dark = tone(hair, 0.8), light = tone(hair, 1.14); g.mat('plain', 1, 'hair'); const at = (x: number, y: number, d: number): V3 => [x, HEAD[1] + y, faceZ(x, y, face) - d];
  if (k === 1 || k === 3) { // a thick mass from ear to ear, combed into tufts that overlap at the bottom edge
    const D = k === 3 ? 0.048 : 0.044, tufts = near ? 5.5 : 3; g.bindAt = (p) => [B.head, B.jaw, 0.9 * smooth(0.02, -0.08, p[2]) * smooth(-0.07, -0.11, p[1] - HEAD[1])];
    g.patch((u, v) => { const a = (u - 0.5) * 3.3, m = Math.abs(a) / 1.65, e1 = -0.34 - 0.2 * bell(a, 0.34) + 0.32 * m * m, e0 = -1.2 + 0.35 * m, e = e0 + (e1 - e0) * v, b = Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.95)) ** 0.55, tu = Math.abs(Math.sin(a * tufts + v * 0.9)), p = skull(a, e, 1.01 + D * 6.4 * b * (1 - 0.5 * m) + 0.05 * (tu - 0.5) * (1 - v) * b, face, 0.4), low = (1 - v) ** 2; return [p[0] * (1 - 0.12 * low), p[1] - D * (0.5 * b * (1 - m) + low * (0.45 + 0.75 * tu) * (1 - m * 0.7)), p[2] + 0.002 - 0.012 * low * (1 - m)]; }, near ? 22 : 12, 5, { flip: true, col: (u, v) => mixHex(dark, light, 0.25 + 0.6 * Math.abs(Math.sin((u - 0.5) * 3.3 * tufts + v * 0.9)) + v * 0.12) }); g.bindAt = null;
  }
  // moustache
  g.color(k === 2 ? hair : light); const c = k === 2 ? 1.25 : 0.95; for (const s of [-1, 1]) g.tube([at(s * 0.003, -0.07, 0.009), at(s * 0.028 * c, -0.077, 0.014), at(s * 0.054 * c, -0.09, 0.011), k === 2 ? [s * 0.085, HEAD[1] - 0.085, faceZ(s * 0.072, -0.09, face) - 0.014] : at(s * 0.068, -0.114, 0.01), ...(k === 2 ? [[s * 0.1, HEAD[1] - 0.06, faceZ(s * 0.072, -0.09, face) - 0.014] as V3] : [])], k === 2 ? [0.0115, 0.0165, 0.013, 0.008, 0.003] : [0.0105, 0.015, 0.012, 0.004], near ? 6 : 4, { up: [0, 1, 0], bind: () => [B.head, B.head, 0] });
  if (k === 3) { // two plaits with brass rings, and the long middle
    const W = (i: number): Bind => (i < 1 ? [B.jaw, B.beard, 0.15] : [B.jaw, B.beard, [0, 0.45, 0.8, 1, 1][i]]); g.color(hair).tube([[0, 1.45, -0.155], [0, 1.385, -0.175], [0, 1.31, -0.185], [0, 1.24, -0.178], [0, 1.19, -0.172]], [[0.06, 0.036], [0.064, 0.042], [0.05, 0.036], [0.03, 0.024], [0.006, 0.006]], 8, { up: [0, 0, 1], bind: W, col: (i, jj) => mixHex(dark, light, 0.5 + 0.5 * Math.sin(jj * 2.4 + i)) });
    for (const s of [-1, 1]) { g.mat('plain', 1, 'hair').color(light).tube([[s * 0.05, 1.44, -0.15], [s * 0.064, 1.37, -0.175], [s * 0.06, 1.3, -0.182], [s * 0.05, 1.25, -0.18]], [0.019, 0.0185, 0.015, 0.005], 5, { bind: (i) => W(i) }); g.mat('metal', 3).color(BRASS).tube([[s * 0.062, 1.335, -0.18], [s * 0.06, 1.312, -0.182]], [0.0205, 0.0205], 5, { bind: () => [B.jaw, B.beard, 0.7] }); }
  }
}

// ───────────── headwear ─────────────
function headwear(A: Ctx) {
  const { g, near, hat, face, role } = A; g.bone(B.head); const Y = HEAD[1]; const S = (a: number, e: number, k: number): V3 => skull(a, e, k, face, 0);
  if (hat === 1) { // knotted scarf with dots
    const red = A.o.main === COATS[1] ? 0x2f7f86 : 0xc8402f; g.mat('cloth', CL, 'dots').color(red).shell((a, v) => { const e0 = 0.46 * Math.cos(a) * (Math.cos(a) > 0 ? 1 : 0.9) + 0.03, e = e0 + (Math.PI / 2 - e0) * v; return S(a, v > 0.999 ? Math.PI / 2 : e, 1.04 + Math.min(1, v * 6) * 0.06 + 0.008 * Math.sin(a * 9 + 2) * (1 - v)); }, 18, near ? 5 : 3, {});
    g.mat('cloth', CL).color(tone(red, 0.86)).tube(loop((a) => S(a, 0.46 * Math.cos(a) * (Math.cos(a) > 0 ? 1 : 0.9) + 0.06, 1.085), near ? 16 : 9), [[0.012, 0.018]], 4, { loop: true, up: [0, 1, 0] });
    g.ball(0.055, 1.6, 0.168, 0.026, 0.022, 0.02, 7); for (const [x, y, d] of [[0.03, -0.17, 0], [0.095, -0.14, 0.02]]) g.mat('cloth', CL, 'dots').color(red).patch((u, v) => [0.055 + (x - 0.03) * v + (u - 0.5) * (0.03 + 0.05 * v), 1.6 + y * v, 0.18 + d + 0.035 * Math.sin(v * 2.4) + 0.006 * Math.sin(u * 6)], 2, 4, { thick: 0.004, bind: (_, v) => [B.head, B.plume, Math.min(1, v * 1.4)] });
  } else if (hat === 2) { // knitted cap that slouches back
    const c = A.o.main === COATS[5] || A.o.main === COATS[0] ? 0xb8503c : 0x3a6a86; g.mat('plain', 1, 'knit').color(c).shell((a, v) => { const t = v * v * (3 - 2 * v), rr = Math.cos(v * Math.PI / 2) ** 0.75, rib = 1 + 0.012 * Math.cos(a * 18) * (1 - v); return [Math.sin(a) * 0.168 * rr * rib, Y + 0.05 + 0.185 * Math.sin(v * Math.PI / 2) ** 0.9, -Math.cos(a) * 0.178 * rr * rib + 0.012 + t * 0.05]; }, 18, near ? 6 : 4);
    g.color(CREAM).tube(loop((a) => { const e = S(a, 0.24 * Math.cos(a) + 0.12, 1.1); return e; }, near ? 15 : 9), [[0.018, 0.031]], 6, { loop: true, up: [0, 1, 0] }); g.mat('cloth', CL).color(CREAM).bone(B.plume).ball(0, Y + 0.245, 0.062, 0.042, 0.042, 0.042, 9, { shape: (a, i) => 1 + 0.1 * Math.sin(a * 5 + i * 2.1) }); g.bone(B.head);
  } else if (hat === 3) { // wide straw hat
    const c = 0xe2bf72, brim = (a: number, r: number): V3 => { const k = (r - 0.16) / 0.2; return [Math.sin(a) * r, Y + 0.085 + 0.012 * Math.sin(a * 3 + 1) * k - 0.045 * k * k + 0.02 * k * Math.cos(a * 2), -Math.cos(a) * r * 0.98 + 0.005]; };
    g.mat('thatch', 3).color(c).shell((a, v) => { if (v < 0.5) { const p = brim(a, 0.15 + 0.2 * v * 2); return [p[0], p[1] - 0.008, p[2]]; } const p = brim(a, 0.35 - 0.19 * (v - 0.5) * 2); return [p[0], p[1] + 0.008 * Math.min(1, (v - 0.5) * 8), p[2]]; }, 22, 6, { col: (a, v) => tone(c, v < 0.5 ? 0.74 : 0.96 + 0.08 * Math.sin(a * 24)) }); g.tube(loop((a) => brim(a, 0.352), g.seg(22)), [0.009], 3, { loop: true });
    g.turn([[0.164, Y + 0.085], [0.166, Y + 0.14], [0.156, Y + 0.195], [0.128, Y + 0.225], [0.07, Y + 0.232], [0, Y + 0.222]], 14); const bc = A.o.main === COATS[1] ? 0x2f6a72 : 0xb8402f; g.mat('cloth', CL).color(bc).turn([[0.168, Y + 0.092], [0.173, Y + 0.1], [0.172, Y + 0.13], [0.166, Y + 0.138]], 14); for (const s of [-1, 1]) g.patch((u, v) => [0.172 + 0.012 * Math.sin(v * 3), Y + 0.115 + (u - 0.5) * 0.03 - v * 0.05 * (s > 0 ? 1 : 0.5), s * v * 0.08 + 0.02], 2, 3, { thick: 0.004 });
  } else if (hat === 4) { // three-cornered captain's hat
    const c = role === 'harbour' ? 0x2c3654 : 0x3a2f3c, trim = role === 'outfitter' ? 0xf0d8e0 : 0xe8b84c; const corner = (a: number) => (Math.cos(a * 3) + 1) / 2, edge = (a: number, v: number): V3 => { const k = corner(a), r0 = 0.166, r1 = 0.19 + 0.165 * k ** 1.3, h1 = 0.118 - 0.07 * k ** 1.2, t = v ** 0.8, r = r0 + (r1 - r0) * (k > 0.5 ? v : Math.sin(v * Math.PI / 2)), lean = Math.cos(a) > 0 ? 0 : 0.012; return [Math.sin(a) * r, Y + 0.075 + lean + h1 * t * t, -Math.cos(a) * r * 1.04 + 0.006]; };
    g.mat('cloth', CL).color(c).shell((a, v) => { if (v <= 0.5) { const p = edge(a, v * 2); return [p[0] * 1.03, p[1] - 0.008, p[2] * 1.03]; } const p = edge(a, 2 - v * 2); return [p[0] * 0.985, p[1] + 0.002, p[2] * 0.985]; }, 24, 6, { col: (_, v) => tone(c, v < 0.5 ? 1.08 : 0.72) }); g.mat('cloth', CL).color(trim).tube(loop((a) => edge(a, 1), g.seg(24)), [[0.011, 0.014]], 4, { loop: true, up: [0, 1, 0] });
    g.mat('cloth', CL).color(c).turn([[0.168, Y + 0.07], [0.166, Y + 0.13], [0.15, Y + 0.185], [0.11, Y + 0.212], [0, Y + 0.218]], 13); g.mat('cloth', CL).color(tone(LEATHER, 0.8)).turn([[0.172, Y + 0.078], [0.173, Y + 0.1]], 13);
    // cockade and feather
    g.mat('metal', 3).color(BRASS); const e = edge(0.52, 0.8); g.stud([e[0] * 1.06, e[1], e[2] * 1.06], [0.5, 0.2, -0.85], 0.022, 0.012, 8); if (role !== 'harbour' || near) { const fc = role === 'outfitter' ? 0xe86a8a : role === 'harbour' ? 0xf4efe4 : A.o.main === COATS[5] ? 0xd8503c : 0xf2e6cc; feather(g, [0.12, Y + 0.14, 0.04], [0.19, Y + 0.34, 0.12], [0.2, Y + 0.38, 0.36], fc, [B.head, B.plume]); }
  } else if (hat === 5) { // brass helm with a lamp
    const c = 0xc28a44; g.mat('metal', 3).color(c).shell((a, v) => { const e0 = 0.38 * Math.cos(a) - 0.05, e = e0 + (Math.PI / 2 - e0) * v; return S(a, v > 0.999 ? Math.PI / 2 : e, 1.12 + 0.03 * v); }, 20, near ? 7 : 4, { col: (_, v) => mixHex(tone(c, 0.8), c, v) }); g.color(tone(c, 1.15)).tube(loop((a) => S(a, 0.38 * Math.cos(a) - 0.04, 1.135), near ? 20 : 10), [[0.012, 0.02]], 6, { loop: true, up: [0, 1, 0] }); g.color(0x8a5a30).tube([S(0, 0.55, 1.17), S(0, 1.0, 1.21), S(0, 1.57, 1.22), S(Math.PI, 1.0, 1.21), S(Math.PI, 0.35, 1.16)], [[0.016, 0.014]], 5, { up: [0, 0, 1] });
    if (near) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35, p = S(a, 0.38 * Math.cos(a) - 0.04, 1.21); g.color(0xf0c060).stud(p, [p[0], 0, p[2]], 0.009); }
    g.push(0, Y + 0.115, -0.178, 0, -Math.PI / 2, 0); g.color(0x8a5a30).turn([[0.045, -0.012], [0.056, 0], [0.056, 0.03], [0.05, 0.042]], 12); g.mat('plain').color(0xffd27a, 1).turn([[0.049, 0.034], [0.04, 0.052], [0.02, 0.06], [0, 0.062]], 12); g.mat('metal', 3).color(0x6a4628); for (const a of [0, Math.PI / 2]) g.tube([[Math.cos(a) * 0.054, 0.036, Math.sin(a) * 0.054], [Math.cos(a) * 0.03, 0.062, Math.sin(a) * 0.03], [-Math.cos(a) * 0.03, 0.062, -Math.sin(a) * 0.03], [-Math.cos(a) * 0.054, 0.036, -Math.sin(a) * 0.054]], [0.004], 4); g.pop(); g.mat('cloth', CL).color(LEATHER); for (const s of [-1, 1]) g.tube([S(s * 1.4, 0.0, 1.1), S(s * 1.25, -0.45, 1.05), S(s * 0.9, -0.95, 1.05), S(0, -1.35, 1.06)], [[0.011, 0.004]], 4, { up: [s, 0, 0], bind: (i) => [B.head, B.jaw, i > 1 ? 0.7 : 0] });
  } else if (hat === 6) { // a small crab that has made itself king
    const c = 0xe0523a; g.mat('metal', 3).color(0xf0c050).shell((a, v) => { const e = 0.62 + v * 0.3 + (v > 0.6 ? 0.1 * (Math.cos(a * 8) * 0.5 + 0.5) * (v - 0.6) * 2.5 : 0), p = S(a, 0.62, 1.1); const r = 1 + v * 0.1; return [p[0] * r, p[1] + v * 0.065 + (v > 0.6 ? 0.022 * (Math.cos(a * 8) * 0.5 + 0.5) : 0) + e * 0, p[2] * r]; }, 32, 4, { thick: 0 }); g.tube(loop((a) => S(a, 0.64, 1.12), near ? 18 : 10), [0.009], 5, { loop: true });
    g.mat('plain', 1, 'eye').color(c).ball(0, Y + 0.235, 0.005, 0.125, 0.062, 0.1, 14, { shape: (a) => 1 + 0.03 * Math.cos(a * 6), paint: (p) => mixHex(0xf7c08a, c, smooth(Y + 0.19, Y + 0.225, p[1])) }); if (near) for (const [x, z] of [[-0.05, 0.02], [0.05, 0.03], [0, -0.03], [0.02, 0.06]]) g.color(0xf58a5a).ball(x, Y + 0.283, z, 0.012, 0.008, 0.012, 5);
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { const z = -0.03 + i * 0.05; g.color(tone(c, 0.9)).tube([[s * 0.1, Y + 0.225, z], [s * 0.172, Y + 0.25, z * 1.5], [s * 0.19, Y + 0.17, z * 1.9]], [0.014, 0.012, 0.004], 5); } g.color(c).tube([[s * 0.09, Y + 0.24, -0.06], [s * 0.17, Y + 0.28, -0.1], [s * 0.19, Y + 0.34, -0.12]], [0.017, 0.016, 0.02], 6); for (const t of [0, 1]) g.color(t ? tone(c, 1.1) : c).tube([[s * 0.19, Y + 0.35, -0.12], [s * (0.19 + (t ? 0.045 : -0.012)), Y + 0.4, -0.13], [s * (0.19 + (t ? 0.02 : -0.02)), Y + 0.46, -0.14]], [[0.026, 0.02], [0.024, 0.02], [0.004, 0.004]], 6);
      g.color(c).tube([[s * 0.036, Y + 0.28, -0.075], [s * 0.045, Y + 0.33, -0.085]], [0.009, 0.008], 5, { bind: (i) => [B.head, B.plume, i] }); g.color(0xfff8ec).bone(B.plume).ball(s * 0.045, Y + 0.345, -0.088, 0.022, 0.024, 0.022, 8); g.color(0x1a1214).ball(s * 0.043, Y + 0.346, -0.103, 0.011, 0.013, 0.009, 6); g.bone(B.head); }
  }
}
/** A curling plume along a bent quill. */
export function feather(g: Sculpt, a: V3, b: V3, c: V3, col: number, bn: [number, number], w = 0.055) {
  const at = (t: number): V3 => { const i = 1 - t; return [0, 1, 2].map((k) => i * i * a[k] + 2 * i * t * b[k] + t * t * c[k]) as V3; }; const bind = (t: number): Bind => [bn[0], bn[1], sat(t * 1.5)];
  g.mat('cloth', CL).color(col); for (const s of [-1, 1]) g.patch((u, v) => { const p = at(v), k = w * Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.88)) ** 0.7 * (1 + 0.16 * Math.sin(v * 46)) * u; return [p[0] + s * k * 0.9, p[1] - k * 0.75 + 0.01 * u * (1 - u), p[2] + k * 0.35]; }, 2, 7, { thick: 0.003, flip: s < 0, bind: (_, v) => bind(v), col: (u, v) => mixHex(tone(col, 0.72), col, u * 0.8 + v * 0.3) });
  g.mat('plain').color(tone(col, 0.7)).tube([at(0), at(0.3), at(0.65), at(0.95)], [0.006, 0.005, 0.004, 0.002], 4, { bind: (i) => bind(i / 3) });
}

// ───────────── body ─────────────
const spine = (p: V3): Bind => { const y = p[1]; return y < 0.91 ? [B.hips, B.hips, 0] : y < 1.03 ? [B.hips, B.waist, (y - 0.91) / 0.12] : y < 1.17 ? [B.waist, B.chest, (y - 1.03) / 0.14] : [B.chest, B.chest, 0]; };
function shape(fat: number) { return (y: number) => { const b = Math.max(0, fat), s = 1 + Math.min(0, fat) * 0.14 + b * 0.08, belly = b * bell(y - 1.03, 0.115); return { x: curve(BODY, y, 1) * s + belly * 0.03, z: curve(BODY, y, 2) * s + belly * 0.052, cz: curve(BODY, y, 3) - belly * 0.038 }; }; }

function torso(A: Ctx) {
  const { g, near, o, fat, role } = A, at = shape(fat), row = (y: number, d = 0, dz = d): Ring => { const s = at(y); return { y, x: s.x + d, z: s.z + dz, cz: s.cz, e: 2.25 }; }; const pick = <T,>(a: T[], b: T[]) => (near ? a : b); g.bindAt = spine; const long = o.cut === 'coat', shirt = () => g.mat('cloth', CL, o.stripe || 'none').color(o.shirt);
  // trousers seat, then the front of the shirt: the rest of it is under the coat
  g.mat('cloth', CL).color(o.pants).loft(pick([0.8, 0.83, 0.88, 0.97], [0.8, 0.86, 0.97]).map((y) => row(y)), 12); shirt().loft(pick([0.95, 1.04, 1.13, 1.22, 1.3, 1.36, 1.395], [0.95, 1.1, 1.25, 1.36, 1.395]).map((y) => ({ ...row(y, 0.002), a0: -0.95, a1: 0.95 })), 8);
  // open collar
  g.color(tone(o.shirt, 1.05)); for (const s of [-1, 1]) g.patch((u, v) => { const a = s * (0.2 + u * 2.3), r = 0.073 + v * 0.034 - 0.006 * u; return [Math.sin(a) * r * 1.04, 1.398 + 0.03 * u * (1 - v * 0.2) - v * 0.036, -Math.cos(a) * r + 0.012 - (1 - u) * 0.014]; }, 5, 1, { thick: near ? 0.005 : 0, flip: s > 0, bind: () => [B.chest, B.chest, 0] });
  const open = (y: number, w: number) => w * (0.55 + 0.45 * sat(Math.abs(y - 1.02) / 0.33)), k = 2 / 2.25;
  const on = (a: number, r: Ring, d = 0): V3 => { const sn = Math.sin(a), cs = Math.cos(a); return [Math.sign(sn) * Math.abs(sn) ** k * (r.x + d), r.y, -Math.sign(cs) * (Math.abs(cs) ** k) * (r.z! + d) + (r.cz ?? 0)]; };
  const garment = (d: number, ys: number[], gap: number, col: number, edge: number, half = false) => {
    const rs = ys.map((y) => { const r = row(y, d + (y < 0.97 ? 0.006 : 0), d); return { ...r, a0: open(y, gap), a1: half ? 1.15 : TAU - open(y, gap) }; }); g.mat('cloth', CL).color(col); if (half) for (const s of [-1, 1]) g.loft(rs.map((r) => ({ ...r, a0: s > 0 ? r.a0 : -1.15, a1: s > 0 ? 1.15 : -r.a0 })), 4); else g.loft(rs, 17);
    if (edge) for (const s of [-1, 1]) { g.mat('cloth', CL).color(edge).tube(rs.map((r) => on(s * r.a0, r, -0.001)), [[0.0065, 0.0115]], 4, { up: [0, 0, 1], open: true }); }
    return rs;
  };
  const buttons = (d: number, gap: number, off: number, ys: number[]) => { if (!near) return; g.mat('metal', 3).color(0xecbc58); for (const s of [-1, 1]) for (const y of ys) { const a = s * (open(y, gap) + off); g.stud(on(a, row(y, d + 0.002)), [Math.sin(a), 0, -Math.cos(a)], 0.0125, 0.009, 5); } };
  const Y = pick([0.935, 0.99, 1.06, 1.14, 1.22, 1.29, 1.34, 1.37, 1.392], [0.935, 1.04, 1.17, 1.3, 1.37, 1.392]);
  if (long) {
    if (o.under) { garment(0.011, pick([0.9, 0.98, 1.09, 1.2, 1.27], [0.9, 1.08, 1.27]), 0.16, o.under, tone(o.under, 1.2), true); buttons(0.011, 0.16, 0.07, [1.0, 1.065, 1.13, 1.195]); }
    garment(0.027, Y, 0.62, o.main, o.trim); buttons(0.027, 0.62, 0.2, [1.01, 1.1, 1.19]); lapels(A, row, open, 0.62, o.lining === 0xb8402f ? o.lining : tone(o.main, 1.18)); collar(A, o.main, o.trim); tails(A, row); epaulettes(A);
  } else { const vest = o.cut === 'vest', w = vest ? 0.4 : 0.52; garment(0.019, vest ? Y : Y.map((y) => y + (y < 1 ? 0.045 : 0)), w, o.main, o.trim); buttons(0.019, w, 0.17, [1.03, 1.1, 1.17]); if (!vest) { lapels(A, row, open, 0.52, tone(o.main, 1.16)); collar(A, o.main, 0); } }
  // belt or sash
  g.bindAt = spine; const sash = o.sash && role !== 'shipwright', by = sash ? 0.918 : 0.955, br = row(by, sash ? 0.032 : long ? 0.022 : 0.028); if (sash) { g.mat('cloth', CL).color(o.sash).loft([row(0.925, 0.018), row(0.94, 0.036), row(0.98, 0.036), row(0.995, 0.018)], 14, { shape: (a, i) => 1 + 0.016 * Math.sin(a * 7 + i * 1.7) }); g.ball(-0.13, 0.958, -0.066, 0.031, 0.029, 0.027, 6); for (const [dx, l2] of [[-0.01, 0.26], [-0.04, 0.2]]) g.patch((u, v) => [-0.135 + dx * v + (u - 0.5) * (0.035 + 0.05 * v), 0.95 - l2 * v, -0.082 - 0.028 * Math.sin(v * 2) + 0.006 * Math.sin(u * 7)], 2, 4, { thick: 0.004, bind: (_, v) => [B.hips, B.tailL, v * 0.45] }); }
  if (!sash || near) { g.mat('plain', 1, 'leather').color(tone(LEATHER, 0.86)).loft([{ ...br, y: by - 0.022, x: br.x - 0.006, z: br.z! - 0.006 }, { ...br, y: by - 0.019 }, { ...br, y: by + 0.019 }, { ...br, y: by + 0.022, x: br.x - 0.006, z: br.z! - 0.006 }], 14); const bz = -br.z! + (br.cz ?? 0); g.mat('metal', 3).color(BRASS).box(0, by, bz - 0.003, 0.08, 0.062, 0.014, 0.006); if (near) { g.mat('plain', 1, 'leather').color(tone(LEATHER, 0.5)).patch((u, v) => [(u - 0.5) * 0.05, by + (v - 0.5) * 0.034, bz - 0.0108], 1, 1, { flip: true }); g.mat('metal', 3).color(BRASS).tube([[-0.006, by, bz - 0.0125], [0.032, by, bz - 0.0125]], [0.005], 4); } }
  // pouch on the left hip
  if (near) { g.mat('plain', 1, 'leather').color(tone(LEATHER, 1.1)); const p = row(0.915, 0.035); g.push(-p.x * 0.96, 0.905, 0.02, -Math.PI / 2, 0, 0).box(0, -0.005, 0, 0.09, 0.09, 0.045, 0.014, 0.9); g.mat('metal', 3).color(BRASS).stud([0, 0.008, -0.022], [0, 0, -1], 0.01, 0.007, 5).pop(); }
  // neckerchief
  if (o.scarf || role === 'keeper') { const c = o.scarf || 0xd8a23e; g.bindAt = null; g.bone(B.chest).mat('cloth', CL, 'dots').color(c).tube(loop((a) => [Math.sin(a) * 0.084, 1.404 - 0.03 * Math.cos(a) * (Math.cos(a) > 0 ? 1 : -0.3), -Math.cos(a) * 0.088 + 0.01], near ? 12 : 8), [[0.018, 0.026]], 5, { loop: true, up: [0, 1, 0] }); g.mat('cloth', CL).color(tone(c, 0.88)).ball(0, 1.366, -0.1, 0.021, 0.02, 0.017, 6); for (const s of [-1, 1]) g.mat('cloth', CL, 'dots').color(c).patch((u, v) => [s * (0.012 + 0.038 * v) + (u - 0.5) * (0.02 + 0.05 * v * (1 - v * 0.5)), 1.36 - 0.11 * v, -0.11 - 0.026 * v + 0.006 * Math.sin(u * 5)], 2, 3, { thick: 0.004, bind: (_, v) => [B.chest, B.beard, v * 0.8] }); }
  // baldric across the chest
  if (!long && !role) { g.bindAt = spine; const P: V3[] = [], N = near ? 16 : 10; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, y = 1.14 + 0.2 * Math.sin(a), r = at(y), d = 0.03 + (y > 1.3 ? 0.014 : 0), f = Math.sin(a); P.push([-f * (r.x + d) * 0.94 * (1 - 0.14 * sat((y - 1.26) * 9)), y, -Math.cos(a) * (r.z + d) + r.cz]); } g.mat('plain', 1, 'leather').color(tone(LEATHER, 0.95)).tube(P, [[0.006, 0.025]], 4, { loop: true, up: [0.6, 0.8, 0] }); if (near) { const r = at(1.14); g.mat('metal', 3).color(BRASS).push(0, 1.14, -(r.z + 0.036) + r.cz, 0, 0, -0.9).box(0, 0, 0, 0.056, 0.05, 0.012, 0.004).pop(); } }
  g.bindAt = null;
}
function lapels(A: Ctx, row: (y: number, d?: number) => Ring, open: (y: number, w: number) => number, gap: number, col: number) {
  const { g, near } = A; g.mat('cloth', CL).color(col); for (const s of [-1, 1]) g.patch((u, v) => { const y = 1.13 + v * 0.235, r = row(y, 0.036), a = s * (open(y, gap) - 0.02 + u * 0.44 * Math.sin(Math.PI * (0.12 + v * 0.8)) ** 0.8), k = 2 / 2.25, sn = Math.sin(a), cs = Math.cos(a), d = 0.004 + 0.008 * Math.sin(Math.PI * u); return [Math.sign(sn) * Math.abs(sn) ** k * (r.x + d), y, -(Math.abs(cs) ** k) * (r.z! + d) + (r.cz ?? 0)]; }, 3, 5, { thick: near ? 0.008 : 0, flip: s > 0, bind: () => [B.chest, B.chest, 0] });
}
function collar(A: Ctx, col: number, trim: number) {
  const { g, near } = A, f = (a: number, v: number): V3 => { const r = 0.09 + v * 0.028; return [Math.sin(a) * r * 1.08, 1.374 + v * 0.064 * (0.55 - 0.45 * Math.cos(a)) + 0.01, -Math.cos(a) * r + 0.016]; }; g.mat('cloth', CL).color(tone(col, 0.94)).bone(B.chest); const a0 = 0.95; g.patch((u, v) => f(a0 + (TAU - 2 * a0) * u, v), 10, 1, { thick: 0.008, flip: true }); if (trim && near) { const P: V3[] = []; for (let i = 0; i <= 10; i++) P.push(f(a0 + (TAU - 2 * a0) * (i / 10), 1)); g.mat('cloth', CL).color(trim).tube(P, [0.0075], 3, { open: true }); }
}
/** Two swinging halves from the belt down to the knee. */
function tails(A: Ctx, row: (y: number, d?: number) => Ring) {
  const { g, o, near } = A, top = row(0.95, 0.032), y1 = 0.48, fl = (v: number) => 0.05 * Math.sqrt(v) * (1 - v * 0.4) + 0.09 * v ** 1.5; g.bindAt = null;
  for (const s of [-1, 1] as Side[]) {
    const tb = s < 0 ? B.tailL : B.tailR, f = (u: number, v: number): V3 => { const a = s * (0.72 + 0.16 * v + u * (Math.PI - 0.76 - 0.16 * v)), fold = 0.016 * v * Math.sin(u * 15 + 1), x = top.x + fl(v) + fold, z = top.z! + fl(v) * 1.15 + fold; return [Math.sin(a) * x, 0.955 - v * (0.955 - y1) + 0.02 * v * Math.cos(u * 3.1), -Math.cos(a) * z + (top.cz ?? 0)]; };
    const th = leg(s).t, bd = (u: number, v: number): Bind => (v < 0.26 ? [B.hips, u < 0.4 ? th : tb, sat(v * 1.3) * 0.9] : [th, tb, sat((u - 0.02) * 1.9)]); // the front edge rides on the thigh
    g.mat('cloth', CL).color(o.main).patch(f, 8, 4, { flip: s < 0, bind: bd }); g.color(o.lining).patch((u, v) => { const p = f(u, v), L = Math.hypot(p[0], p[2]); return [p[0] * (1 - 0.009 / L), p[1], p[2] * (1 - 0.009 / L)]; }, 8, 4, { flip: s > 0, bind: bd });
    const E: V3[] = [], W: Bind[] = [], n = near ? 4 : 2, m = near ? 8 : 5; for (let i = 0; i <= n; i++) { E.push(f(0, i / n)); W.push(bd(0, i / n)); } for (let i = 1; i <= m; i++) { E.push(f(i / m, 1)); W.push(bd(i / m, 1)); } g.mat('cloth', CL).color(o.trim).tube(E, [[0.008, 0.011]], 3, { bind: (i) => W[i] });
    if (near) { g.mat('cloth', CL).color(tone(o.main, 1.12)); const q = f(0.33, 0.44); g.patch((u, v) => { const p = f(0.18 + u * 0.3, 0.26 + v * 0.17), L = Math.hypot(p[0], p[2]); return [p[0] * (1 + 0.012 / L), p[1], p[2] * (1 + 0.012 / L)]; }, 3, 1, { thick: 0.012, flip: s < 0, bind: () => [B.hips, tb, 0.42] }); g.mat('metal', 3).color(BRASS).bone(B.hips, tb, 0.42).stud([q[0] * 1.07, q[1] + 0.035, q[2] * 1.07], [q[0], 0, q[2]], 0.012, 0.008, 5); }
  }
}
function epaulettes(A: Ctx) { const { g, o, sx, near } = A; if (o.main !== COATS[5] && A.role !== 'harbour') return; for (const s of [-1, 1] as Side[]) { g.mat('metal', 4).color(0xe8b84c).bone(B.chest, arm(s).u, 0.6); g.push(s * (sx - 0.006), 1.376, 0.01, 0, 0, s * -0.36).ball(0, 0, 0, 0.085, 0.02, 0.068, near ? 9 : 6); if (near) g.mat('cloth', CL).loft([{ y: -0.046, x: 0.096, z: 0.08, a0: -0.3, a1: Math.PI + 0.3, col: 0xb8822c }, { y: -0.004, x: 0.08, z: 0.066, a0: -0.3, a1: Math.PI + 0.3, col: 0xf0c45a }], 20, { flip: false, shape: (a, i) => (i === 0 ? 1 + 0.07 * Math.sign(Math.sin(a * 22)) : 1), warp: (p) => { if (s < 0) p[0] = -p[0]; } }); g.pop(); } }

// ───────────── arms and legs ─────────────
function limb(A: Ctx, s: Side) {
  const { g, near, o, skin, sx, fat, role } = A, b = arm(s), k = 1 + Math.max(0, fat) * 0.1 + Math.min(0, fat) * 0.16, coat = o.cut !== 'vest', x = s * sx, z = 0.01; const C: Bind = [B.chest, b.u, 0.3], up = (w = 0): Bind => [b.u, b.f, w], fa: Bind = [b.f, b.f, 0];
  const R = (y: number, r: number, bd: Bind, rz = r, dx = 0): Ring => ({ y, x: r * k, z: rz * k, cx: x + s * dx, cz: z, b: bd });
  // sleeve: soft over the shoulder and the elbow
  const sl = coat ? { c: o.main, r: 0.063 } : { c: o.shirt, r: 0.062 }, rolled = o.cut === 'vest' && role !== 'outfitter'; g.mat('cloth', CL, coat ? 'none' : o.stripe || 'none').color(sl.c); const r = sl.r, el = 1.06;
  const head: Ring[] = [R(1.385, 0.01, C, 0.012, -0.062), R(1.377, 0.042, C, 0.05, -0.042), R(1.35, 0.066, [B.chest, b.u, 0.6], 0.072, -0.016), R(1.3, 0.076, [B.chest, b.u, 0.88], 0.08, -0.002), R(1.22, 0.071, up())];
  if (rolled) g.loft([...head, R(el + 0.08, r + 0.002, up()), R(el + 0.03, r + 0.006, up(0.25)), R(el + 0.005, r + 0.003, up(0.42))], 9);
  else g.loft([...head, R(el + 0.065, r - 0.001, up(0.06)), R(el + 0.022, r - 0.003, up(0.34)), R(el - 0.022, r - 0.002, up(0.68)), R(el - 0.07, r + 0.002, up(0.96)), R(0.88, r + 0.004, fa)].filter((_, i) => near || [0, 2, 3, 5, 7, 9].includes(i)), 9);
  if (rolled) { // rolled up over a strong forearm
    g.tube(loop((a) => [x + Math.sin(a) * (r + 0.006) * k, el + 0.008, z - Math.cos(a) * (r + 0.006) * k], near ? 10 : 7), [[0.014, 0.024]], 5, { loop: true, up: [0, 1, 0], bind: () => up(0.42) }); g.mat('plain', 1, 'skin').color(skin).loft([R(el + 0.03, 0.05, up(0.25)), R(el - 0.01, 0.054, up(0.62)), R(el - 0.06, 0.058, up(0.95)), R(0.91, 0.049, fa), R(0.83, 0.036, [b.f, b.h, 0.5])], 9);
    if (s > 0 || A.face === 0) { g.bone(b.f).mat('plain', 1, 'leather').color(tone(LEATHER, 0.9)).loft([R(0.852, 0.04, fa), R(0.855, 0.045, fa), R(0.902, 0.051, fa), R(0.905, 0.046, fa)], 9); if (near) g.mat('metal', 3).color(BRASS).stud([x + s * 0.046 * k, 0.878, z], [s, 0, 0], 0.014, 0.008, 6); }
  } else {
    g.bone(b.f); if (coat) { // big turned-back cuff
      const cc = o.cut === 'coat' ? tone(o.lining, o.lining === 0xb8402f ? 1 : 0.9) : tone(o.main, 1.14); g.mat('cloth', CL).color(cc).loft([R(0.866, 0.058, fa), R(0.862, 0.076, fa), R(0.95, 0.087, fa), R(0.954, 0.066, fa)], 10); g.mat('cloth', CL).color(o.trim).tube(loop((a) => [x + Math.sin(a) * 0.087 * k, 0.95, z - Math.cos(a) * 0.087 * k], near ? 10 : 7), [0.0075], 3, { loop: true }); if (near) { g.mat('metal', 3).color(BRASS); for (const dy of [0.888, 0.924]) g.stud([x + s * 0.064 * k, dy, z - 0.05 * k], [s * 0.8, 0, -0.6], 0.0115, 0.008, 5); }
    }
    // shirt cuff and ruffle at the wrist
    g.mat('cloth', CL).color(tone(o.shirt, coat ? 1 : 0.94)).loft(coat ? [R(0.826, 0.028, [b.f, b.h, 0.3]), R(0.828, 0.064, [b.f, b.h, 0.3]), R(0.872, 0.052, fa)] : [R(0.845, 0.032, fa), R(0.845, 0.05, fa), R(0.88, 0.052, fa), R(0.884, 0.066, fa)], 12, { shape: (a, i) => (coat && i === 1 ? 1 + 0.1 * Math.cos(a * 6) : 1) }); g.mat('plain', 1, 'skin').color(skin).loft([R(0.87, 0.036, fa), R(0.825, 0.035, [b.f, b.h, 0.5])], 7);
  }
  hand(g, s, x, 0.83, z, 1.25 * (1 + Math.max(0, fat) * 0.06), skin, { hand: b.h, fing: b.g }, false);
}
function legs(A: Ctx, s: Side) {
  const { g, near, o, fat } = A, b = leg(s), k = 1 + Math.max(0, fat) * 0.1 + Math.min(0, fat) * 0.1, x = s * 0.092; const R = (y: number, rx: number, rz: number, bd: Bind, cz = 0, dx = 0): Ring => ({ y, x: rx * k, z: rz * k, cx: x + s * dx, cz, b: bd }), sh: Bind = [b.s, b.s, 0];
  // baggy trousers, gathered into the boot
  g.mat('cloth', CL).color(o.pants).loft([R(0.91, 0.07, 0.1, [B.hips, b.t, 0.05], 0.004, -0.014), R(0.85, 0.09, 0.11, [B.hips, b.t, 0.5], 0.004, -0.002), R(0.76, 0.098, 0.108, [B.hips, b.t, 0.92], 0.002), R(0.65, 0.094, 0.1, [b.t, b.s, 0]), R(0.53, 0.088, 0.094, [b.t, b.s, 0.12]), R(0.475, 0.09, 0.096, [b.t, b.s, 0.5], -0.004), R(0.425, 0.096, 0.1, [b.t, b.s, 0.88], -0.002), R(0.37, 0.09, 0.092, sh), R(0.34, 0.06, 0.064, sh)].filter((_, i) => near || i % 2 === 0), 10);
  // boot: shaft, folded cuff, foot and sole
  const c = o.boots; g.mat('plain', 1, 'leather').color(c); g.loft([R(0.07, 0.056, 0.07, [b.f, b.f, 0], 0.01), R(0.125, 0.058, 0.066, [b.s, b.f, 0.5], 0.01), R(0.2, 0.066, 0.073, sh, 0.006), R(0.33, 0.08, 0.085, sh, 0.002)], 9, { paint: (p) => tone(c, 0.86 + 0.14 * sat(p[1] * 4)) });
  g.color(tone(c, 1.3)).loft([R(0.3, 0.085, 0.09, sh), R(0.302, 0.1, 0.106, sh), R(0.395, 0.106, 0.112, sh), R(0.4, 0.092, 0.096, sh), R(0.36, 0.07, 0.074, sh)], 10, { warp: (p, a) => { p[1] += 0.013 * Math.cos(a); } });
  // the foot is lofted from heel to toe
  const F = (zz: number, w: number, h: number, y0 = 0.018) => { const N = g.seg(8), r: V3[] = []; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, sn = Math.sin(a), cs = Math.cos(a); r.push([x + s * 0.005 + sn * w * (1 - 0.14 * Math.max(0, cs)), y0 + (cs > 0 ? cs * h : cs * 0.004) + 0.004, zz]); } return r; };
  g.bone(b.f).color(tone(c, 0.96)).grid([F(0.088, 0, 0, 0.04), F(0.076, 0.044, 0.055), F(0.02, 0.058, 0.104), F(-0.045, 0.058, 0.09), F(-0.11, 0.066, 0.07), F(-0.165, 0.061, 0.06), F(-0.205, 0.036, 0.038), F(-0.218, 0, 0, 0.032)], { closed: true });
  g.color(0x33241e); const so = (zz: number, w: number): V3[] => [[x - w, 0.004, zz], [x + w, 0.004, zz], [x + w, 0.027, zz], [x - w, 0.027, zz], [x - w, 0.004, zz]], sole = [[0.086, 0.032], [0.06, 0.056], [-0.04, 0.062], [-0.11, 0.071], [-0.17, 0.064], [-0.208, 0.04], [-0.224, 0.012]]; g.grid(sole.map(([zz, w]) => so(zz, w)), { closed: true });
  if (near) { g.mat('plain', 1, 'leather').color(tone(c, 0.72)).tube([[x - 0.063, 0.06, -0.03], [x - 0.04, 0.104, -0.05], [x + 0.04, 0.104, -0.05], [x + 0.063, 0.06, -0.03]], [[0.006, 0.017]], 4, { up: [0, 0, 1], open: true }); g.mat('metal', 3).color(BRASS).stud([x + s * 0.004, 0.103, -0.058], [0, 0.5, -0.8], 0.027, 0.012, 4); }
}

// ───────────── the traders ─────────────
function extras(A: Ctx) {
  const { g, role, near, fat } = A, at = shape(fat); g.bindAt = null; const wood = () => g.mat('wood', 4);
  const apron = (col: number, mat: 'plain' | 'cloth', y1: number) => { g.bindAt = null; (mat === 'cloth' ? g.mat('cloth', CL) : g.mat('plain', 1, 'leather')).color(col).patch((u, v) => { const y = 1.26 - v * (1.26 - y1), top = sat(v * 2.6), w = 0.42 + 0.6 * smooth(0.16, 0.34, v), a = (u - 0.5) * 2 * w, r = at(Math.max(0.9, y)), d = 0.034 + 0.05 * sat((0.95 - y) * 2.4); void top; return [Math.sin(a) * (r.x + d), y, -Math.cos(a) * (r.z + d) + r.cz + 0.004 * Math.sin(u * 14) * v]; }, 10, 9, { thick: 0.008, flip: false, bind: (_, v) => { const y = 1.26 - v * (1.26 - y1); return y < 0.9 ? [B.hips, B.swing, sat((0.9 - y) * 2.2)] : spine([0, y, 0]); } }); for (const s of [-1, 1]) g.tube([[s * 0.075, 1.255, -(at(1.25).z + 0.03)], [s * 0.1, 1.35, -0.07], [s * 0.07, 1.395, 0.03], [0, 1.4, 0.09]], [[0.005, 0.014]], 5, { bind: () => [B.chest, B.chest, 0] }); };
  if (role === 'mapwright') { // charts on the back, spectacles, a quill behind the ear
    g.bone(B.chest); g.mat('plain', 1, 'leather').color(LEATHER).tube([[0.13, 0.98, 0.2], [-0.1, 1.42, 0.2]], [0.062, 0.066], 11); for (const [dx, dz, c, L] of [[0, 0, 0xf0deb0, 0.2], [0.035, 0.02, 0xe4cf9a, 0.13], [-0.03, 0.012, 0xf6ead0, 0.16]] as const) { const p: V3 = [-0.1 + dx, 1.42, 0.2 + dz], q: V3 = [p[0] - 0.46 * L, p[1] + 0.89 * L, p[2]]; g.mat('plaster', 3).color(c).tube([p, q], [0.021, 0.021], 8); g.mat('cloth', CL).color(0xb8402f).tube([[p[0] - 0.46 * L * 0.55, p[1] + 0.89 * L * 0.55, p[2]], [p[0] - 0.46 * L * 0.64, p[1] + 0.89 * L * 0.64, p[2]]], [0.0235, 0.0235], 8); }
    g.bone(B.head).mat('metal', 3).color(BRASS); for (const s of [-1, 1]) { g.tube(loop((a) => [s * 0.057 + Math.cos(a) * 0.041, 1.578 + Math.sin(a) * 0.039, -0.164 - 0.004 * Math.cos(a * 2)], near ? 14 : 8), [0.0042], 4, { loop: true }); g.tube([[s * 0.097, 1.582, -0.155], [s * 0.15, 1.585, -0.06], [s * 0.156, 1.58, 0.01]], [0.0035], 4); } g.tube([[-0.018, 1.586, -0.168], [0, 1.592, -0.174], [0.018, 1.586, -0.168]], [0.004], 4); feather(g, [0.156, 1.56, -0.03], [0.18, 1.66, 0.06], [0.2, 1.72, 0.2], 0xf4efe2, [B.head, B.head], 0.03);
  } else if (role === 'lamplighter') { // leather apron, tapers and a hanging lamp
    apron(0x6a4630, 'plain', 0.58); g.bindAt = null; g.bone(B.hips, B.swing, 0.85); lampProp(g, 0.235, 0.72, -0.02, 0.62, 0xffc860); g.mat('plain', 1, 'leather').color(LEATHER).bone(B.hips).tube([[0.17, 0.95, -0.02], [0.225, 0.9, -0.02], [0.235, 0.85, -0.02]], [0.007], 5); g.bone(B.chest); for (let i = 0; i < 3; i++) g.mat('plain').color(0xf4ead0).tube([[-0.07 + i * 0.022, 1.2, -0.168], [-0.07 + i * 0.024, 1.3, -0.166 + 0.006 * i]], [0.0095, 0.0095], 6);
  } else if (role === 'tidekeeper') { // shells, kelp stole and a pearl
    g.bone(B.chest); for (let i = 0; i < (near ? 15 : 7); i++) { const a = (i / (near ? 14 : 6) - 0.5) * 2.7, y = 1.345 - 0.13 * Math.cos(a) ** 2, r = at(y), x = Math.sin(a) * (r.x + 0.034) * 0.92, z = -Math.cos(a) * (r.z + 0.045) + r.cz; g.mat('plain', 1, 'eye').color([0xf6e8d8, 0xf0b8a0, 0xbfe0d8][i % 3]).ball(x, y, z, 0.0135, 0.016, 0.011, 6); } g.color(0xe8f4f0, 0.25).ball(0, 1.2, -(at(1.2).z + 0.052) + 0.004, 0.028, 0.028, 0.026, 10); g.mat('metal', 3).color(0xa8c8c0).tube(loop((a) => [Math.cos(a) * 0.033, 1.2 + Math.sin(a) * 0.033, -(at(1.2).z + 0.05)], 12), [0.0045], 4, { loop: true });
    for (const s of [-1, 1]) g.mat('leaf', 2).color(s > 0 ? 0x3f8a68 : 0x4a9a72).patch((u, v) => { const t = v * 1.25, y = 1.4 - 0.62 * v + 0.0 * t, r = at(Math.max(0.95, Math.min(1.36, y))); return [s * (0.085 + 0.03 * v + (u - 0.5) * 0.062) + 0.006 * Math.sin(v * 15), y, -(r.z + 0.048) * Math.min(1, 0.45 + v * 3) + r.cz + 0.008 * Math.sin(v * 15 + u * 4)]; }, 3, 12, { thick: 0.005, bind: (_, v) => { const y = 1.4 - 0.62 * v; return y < 0.93 ? [B.hips, B.swing, sat((0.93 - y) * 4)] : spine([0, y, 0]); } });
    g.bone(B.head); g.mat('coral', 3).color(0xf08a70); for (const [x, y, l2] of [[0.12, 1.69, 0.07], [0.135, 1.66, 0.05], [0.1, 1.71, 0.06]]) g.tube([[x, y, -0.06], [x + 0.03, y + l2 * 0.7, -0.07], [x + 0.025, y + l2 * 1.3, -0.05]], [0.011, 0.009, 0.004], 5);
  } else if (role === 'shipwright') { // tool belt, hammer, pencil
    apron(0x8a5c36, 'plain', 0.62); g.bindAt = null; g.bone(B.hips); wood().color(0xb58a58).tube([[0.19, 0.94, -0.07], [0.215, 0.68, -0.06]], [0.014, 0.015], 7); g.mat('metal', 3).color(0x6a6e78).push(0.19, 0.955, -0.07, 0, 0, 0.1).box(0, 0, 0, 0.05, 0.05, 0.12, 0.01).pop(); g.mat('metal', 3).color(0xa8b0b8); for (const z of [0.0, 0.05]) g.tube([[-0.205, 0.97, z - 0.03], [-0.215, 0.8, z - 0.03]], [0.008, 0.005], 5); g.bone(B.head); wood().color(0xd8a040).tube([[0.158, 1.6, -0.08], [0.165, 1.615, 0.07]], [0.0065, 0.0065], 6);
  } else if (role === 'outfitter') { // measuring tape and a pincushion
    g.bone(B.chest); for (const s of [-1, 1]) g.mat('cloth', CL).color(0xf2d25a).patch((u, v) => { const y = 1.4 - (s > 0 ? 0.42 : 0.34) * v, r = at(Math.max(0.95, Math.min(1.36, y))); return [s * (0.082 + 0.02 * v) + (u - 0.5) * 0.026, y, -(r.z + 0.05) * Math.min(1, 0.5 + v * 3.4) + r.cz]; }, 1, 9, { thick: 0.003, col: (_, v) => (Math.floor(v * 18) % 2 ? 0xf2d25a : 0xe0b43c), bind: (_, v) => spine([0, 1.4 - 0.4 * v, 0]) }); g.mat('cloth', CL).color(0xd84a5a).bone(B.farmL).ball(-A.sx - 0.07, 0.9, 0.01, 0.024, 0.03, 0.03, 8); g.mat('metal', 3).color(0xf0f0f0); for (let i = 0; i < 5; i++) g.ball(-A.sx - 0.095, 0.885 + i * 0.008, -0.01 + ((i * 7) % 5) * 0.009, 0.0045, 0.0045, 0.0045, 4);
  } else if (role === 'keeper') { // tavern apron and a towel over the shoulder
    apron(0xeadfc8, 'cloth', 0.55); g.bindAt = null; g.mat('cloth', CL, 'red').color(0xf2e8d4).patch((u, v) => { const t = (v - 0.5) * 2, a = Math.abs(t); return [-0.14 + (u - 0.5) * 0.09, 1.402 - 0.3 * a * a - 0.02 * a, t * (0.13 + 0.03 * a) + 0.005 * Math.sin(u * 9)]; }, 4, 12, { thick: 0.007, flip: true, bind: () => [B.chest, B.chest, 0] });
  } else if (role === 'harbour') { // chain of office and medals
    g.bone(B.chest); for (let i = 0; i < (near ? 17 : 9); i++) { const a = (i / (near ? 16 : 8) - 0.5) * 2.8, y = 1.35 - 0.15 * Math.cos(a) ** 2, r = at(y); g.mat('metal', 3).color(i % 2 ? 0xf0c45a : 0xd09a38).ball(Math.sin(a) * (r.x + 0.04) * 0.92, y, -Math.cos(a) * (r.z + 0.044) + r.cz, 0.0125, 0.0125, 0.008, 6); } g.stud([0, 1.175, -(at(1.175).z + 0.046)], [0, 0, -1], 0.034, 0.014, 10); g.mat('plain', 1, 'eye').color(0x2f9a94).stud([0, 1.175, -(at(1.175).z + 0.056)], [0, 0, -1], 0.017, 0.01, 8);
  }
}
/** Small hanging lantern. */
export function lampProp(g: Sculpt, x: number, y: number, z: number, k: number, glow: number) { g.push(x, y, z, 0, 0, 0, k).mat('metal', 3).color(0x6a5038).turn([[0, -0.17], [0.085, -0.17, 1], [0.1, -0.155], [0.085, -0.13, 1], [0, -0.13]], 10).turn([[0.1, 0.07], [0.115, 0.085], [0.06, 0.145], [0.022, 0.16], [0, 0.175]], 10); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; g.tube([[Math.cos(a) * 0.084, -0.14, Math.sin(a) * 0.084], [Math.cos(a) * 0.094, 0.08, Math.sin(a) * 0.094]], [0.0075], 4); } g.tube(loop((a) => [Math.cos(a) * 0.03, 0.195 + Math.sin(a) * 0.03, 0], 9), [0.006], 4, { loop: true }); g.mat('plain').color(glow, 1).turn([[0, -0.13], [0.05, -0.12], [0.068, -0.03], [0.05, 0.05], [0, 0.075]], 8).pop(); }
