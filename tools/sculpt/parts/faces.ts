import { bell, bump, clamp, curve, dice, drape, egg, fbm, lines, mix, noise, rod, sat, Sdf, smax, smin, smooth, specks, strokes, turn, V3, within } from '../kit';
import { B } from '../../../src/render/bones';
import type { Paint, Part } from '../part';
import { around, flat } from '../unwrap';
import { EYE, EYE_R, EYE_Y, HEAD_K, inHair } from './head';
import { roots } from '../locks';
import { HATTED } from './hats';
import { slope } from '../mesh';

/**
 * The faces of the sailors. One anatomy, ten people: every face is a `Face`, a list of how somebody differs from the
 * plain head. Only the right half is sculpted and painted (`mirror`), the game mirrors it; what makes two halves of a
 * face differ (a broken nose, scars, moles) is added there. All faces share skull, eyes and the place of the mouth, so
 * every hair, hat and beard fits everybody.
 */
export interface Face {
  /** wider angles of the jaw; chin: wider, lower, further forward; a dent in the chin */ jaw?: number; jawY?: number; chinW?: number; chinY?: number; chinF?: number; cleft?: number;
  /** cheek bones: out, up, forward, size; flesh of the cheeks (-1 hollow .. 1 chubby); fat under the chin */ boneX?: number; boneY?: number; boneF?: number; bone?: number; plump?: number; dewlap?: number;
  /** narrower from the eyes down */ slim?: number; /** forehead forward at the top (negative = it slopes back) */ front?: number; /** brow bone: height, forward, thickness, how far its outer end hangs */ browY?: number; browF?: number; brow?: number; browDrop?: number;
  /** nose: how far it sticks out, its length, width of the bridge, hump, size and height of the tip, width and size of the wings, sunken root */ noseF?: number; noseY?: number; bridge?: number; hump?: number; tip?: number; tipY?: number; wings?: number; wing?: number; root?: number;
  /** eyes: opening above and below (1 = plain), outer corner higher, heavy skin over the lid, bags */ top?: number; low?: number; tilt?: number; hood?: number; bag?: number; /** no crease in the upper lid, fold at the inner corner */ fold?: number;
  /** mouth: width (1 = plain) */ mouth?: number; /** lips: thickness above and below, how far forward; mouth corners higher */ lipU?: number; lipD?: number; lipF?: number; corner?: number;
  /** 0 smooth .. 1.5 very old; how much of it is laughter and how much is frown */ age: number; laugh?: number; frown?: number;
  /** ears: size, how far they stand off, swollen from boxing */ ear?: number; earOut?: number; cauli?: number;
  /** thickness of the neck, adam's apple */ neck?: number; apple?: number;
  /** brows of hair: height, width, how steep they are, how wild; lashes */ hairY?: number; hairW?: number; hairA?: number; wild?: number; lash?: number;
  /** skin: stubble, freckles, red cheeks and nose, sun spots, roughness, darkness around the eyes, colour of the lips */ stubble?: number; freckles?: number; rosy?: number; spots?: number; rough?: number; dark?: number; lip?: number;
  seed: number;
}
/** Who they are. The order is the one of the mirror menu; names as in FACES of src/render/people/wardrobe.ts. */
export const FACES: Record<string, Face> = {
  /** mate: forty winters at sea, laughs with his eyes */
  'head.b': { plump: 0.1, lipD: -0.04, lipU: -0.05, mouth: 1.1, chinY: -0.3, slim: 0.45, jaw: 0.45, age: 0.85, laugh: 1, noseF: 0.25, tip: 0.12, hump: 0.12, hood: 0.35, bag: 0.35, chinW: 0.1, browF: 0.15, top: 0.86, stubble: 0.8, spots: 0.5, rough: 0.8, rosy: 0.7, hairW: 1.05, seed: 11, cleft: 0.4 },
  /** lad: first voyage, ears too big for him */
  'head.c': { mouth: 0.98, slim: 0.85, jaw: -0.15, jawY: 0.2, chinW: -0.35, chinY: 0.5, plump: 0.35, age: 0.06, noseF: -0.5, noseY: 0.35, tip: -0.05, tipY: 0.35, hump: -0.35, bridge: -0.1, browF: -0.3, brow: -0.3, top: 1.25, low: 1.1, ear: 0.06, earOut: 0.55, neck: -0.45, apple: 0.1, freckles: 0.9, rosy: 0.9, hairW: 0.85, lipU: 0.0, lipD: 0.0, boneX: -0.1, lash: 1.2, rough: 0.2, seed: 23 },
  /** bruiser: a nose that has met many fists */
  'head.d': { lipU: -0.05, mouth: 1.14, slim: 0.15, jaw: 1.25, jawY: -0.2, chinW: 0.9, chinF: 0.35, chinY: -0.1, cleft: 0.9, plump: 0.1, bone: 0.15, boneX: 0.3, browF: 0.65, brow: 0.35, browY: -0.35, noseF: 0.0, tip: 0.32, wings: 0.5, wing: 0.18, bridge: 0.55, hump: -0.05, root: 0.1, age: 0.6, frown: 1, laugh: 0.4, top: 0.72, low: 0.9, hood: 0.5, hairW: 1.25, hairY: -0.35, hairA: -0.12, cauli: 1, neck: 0.5, stubble: 1, rough: 1, spots: 0.3, lipD: 0.0, rosy: 0.5, seed: 37 },
  /** captain: an eagle in a good coat */
  'head.e': { mouth: 1.04, slim: 0.8, jaw: 0.1, chinW: -0.4, chinY: -0.7, chinF: 0.3, cleft: 0.2, plump: -0.3, boneX: 0.35, boneY: 0.25, bone: 0.05, browF: 0.35, browDrop: 0.1, noseF: 1.15, noseY: -0.35, tip: -0.22, tipY: -0.45, hump: 0.55, bridge: -0.12, wings: -0.1, wing: -0.05, age: 0.7, laugh: 0.45, frown: 0.7, top: 0.82, tilt: 0.05, hood: 0.3, bag: 0.25, lipU: -0.07, lipD: -0.06, hairW: 0.8, hairA: 0.3, hairY: 0.1, stubble: 0.25, rough: 0.5, spots: 0.35, rosy: 0.35, apple: 0.5, neck: -0.15, seed: 41 },
  /** cook: never met a pot he did not like */
  'head.f': { mouth: 1.05, slim: 0, jaw: 0.9, jawY: -0.6, chinW: 0.25, chinY: 0.4, plump: 1.45, dewlap: 1, bone: 0.1, browF: 0.0, brow: -0.1, noseF: 0.15, tip: 0.5, tipY: 0.15, wings: 0.25, wing: 0.14, hump: -0.3, bridge: 0.25, age: 0.5, laugh: 1.2, frown: 0.2, top: 0.84, low: 0.72, hood: 0.15, bag: 0.55, rosy: 1.5, corner: 0.12, lipD: 0.03, hairW: 0.95, hairA: 0.12, hairY: 0.2, neck: 0.55, apple: -1, stubble: 0.35, rough: 0.5, spots: 0.25, ear: 0.03, seed: 53 },
  /** sea dog: older than the ship */
  'head.g': { mouth: 1.12, slim: 0.7, jaw: 0.2, chinW: -0.1, chinY: -0.15, chinF: 0.5, plump: -0.6, dewlap: 0.25, boneX: 0.25, bone: -0.1, browF: 0.55, brow: 0.2, browY: -0.25, browDrop: 0.3, noseF: 0.75, noseY: -0.25, tip: 0.42, tipY: -0.35, wings: 0.3, wing: 0.15, hump: 0.35, bridge: 0.15, age: 1.5, laugh: 0.9, frown: 0.9, top: 0.74, low: 0.85, tilt: -0.12, hood: 0.75, bag: 1, lipU: -0.11, lipD: -0.08, hairW: 1.3, wild: 1, hairA: 0.05, hairY: -0.1, ear: 0.16, earOut: 0.3, apple: 0.8, neck: -0.35, stubble: 0.55, rough: 1.2, spots: 1.1, rosy: 0.9, dark: 0.6, seed: 67 },
  /** bosun: hauls more than anybody, and sings while she does it */
  'head.h': { mouth: 1.02, slim: 0.9, jaw: 0.1, jawY: 0.05, chinW: -0.5, chinY: 0.2, plump: 0.45, boneX: 0.18, boneY: 0.15, bone: 0.05, boneF: 0.15, browF: -0.5, brow: -0.5, browY: 0.15, front: 0.15, noseF: -0.45, tip: -0.1, tipY: 0.1, wings: 0.18, wing: 0.06, bridge: -0.02, hump: -0.25, age: 0.38, laugh: 1, frown: 0.2, top: 1.1, low: 0.95, tilt: 0.1, hood: 0.05, bag: 0, lipU: 0.08, lipD: 0.1, lipF: 0.15, hairW: 0.72, hairA: 0.2, hairY: 0.25, lash: 1.9, neck: -0.75, apple: -1, rosy: 0.6, rough: 0.35, lip: 1.05, spots: 0.15, ear: -0.06, seed: 71 },
  /** navigator: reads the stars, and you */
  'head.i': { mouth: 0.95, slim: 1.2, jaw: -0.4, jawY: 0.25, chinW: -0.95, chinY: 0.35, plump: 0.4, boneX: 0.02, boneY: 0.3, bone: 0.0, browF: -0.7, brow: -0.6, browY: 0.15, front: 0.2, noseF: -0.6, noseY: 0.25, tip: -0.35, tipY: 0.1, wings: -0.28, wing: -0.1, bridge: -0.3, hump: 0.0, age: 0.12, top: 1.15, low: 1.0, tilt: 0.14, lipU: 0.06, lipD: 0.11, lipF: 0.05, hairW: 0.9, hairA: 0.22, hairY: 0.15, lash: 2.1, neck: -0.95, apple: -1, freckles: 1.2, rosy: 0.8, rough: 0.2, lip: 1.15, ear: -0.08, seed: 83 },
  /** gunner: somebody who lets others guess */
  'head.j': { mouth: 1.02, slim: 0.8, jaw: 0.1, jawY: -0.1, chinW: -0.3, chinY: 0.1, plump: 0.18, boneX: 0.15, boneY: 0.2, boneF: 0.25, bone: 0.0, browF: -0.45, brow: -0.25, browY: 0.1, noseF: -0.4, tip: 0.02, wings: 0.12, wing: 0.02, bridge: 0.25, hump: -0.4, root: -0.5, age: 0.3, laugh: 0.7, top: 0.84, low: 0.7, tilt: 0.16, fold: 1, hood: 0.25, lipU: 0.08, lipD: 0.1, hairW: 0.8, hairA: 0.25, hairY: 0.15, lash: 1.3, neck: -0.45, apple: -0.2, rough: 0.35, spots: 0.25, rosy: 0.4, lip: 0.65, seed: 97 },
  /** grandmother: taught the last three captains to splice */
  'head.k': { mouth: 1.0, slim: 0.9, jaw: -0.1, chinW: -0.15, chinY: 0.3, chinF: 0.45, plump: -0.05, dewlap: 0.3, boneX: 0.1, boneY: 0.05, bone: 0.0, browF: -0.2, brow: -0.25, browDrop: 0.25, noseF: 0.25, tip: 0.1, tipY: -0.4, wings: 0.12, hump: 0.25, bridge: -0.05, age: 1.3, laugh: 1.2, frown: 0.3, top: 0.78, low: 0.8, tilt: -0.05, hood: 0.6, bag: 0.75, lipU: -0.07, lipD: -0.03, corner: 0.08, hairW: 0.75, hairA: 0.2, hairY: 0.2, wild: 0.3, lash: 0.5, neck: -0.8, apple: -0.6, rosy: 1.0, spots: 0.9, rough: 0.9, lip: 0.4, ear: 0.05, dark: 0.35, seed: 101 },
};
export const p = (x: number, y: number, f: number): V3 => [x, y, -f];
/** Height where the head ends and the shared neck begins (`bust`); all faces are the same from a little above it. */
export const CUT = -15.2;
export const MOUTH = 3.0, /** half the slit between the lips */ GAPE = 2.78, BLINK = 0.62;
const A0 = -0.9, A1 = 1.02;

// ───────── what everybody shares ─────────
const cran = egg(p(0, 4.1, -0.9), [7.5, 8.9, 9.9]), temple = egg(p(5.2, 1.6, 3.6), [1.9, 3.0, 3.2]), mid = egg(p(0, -3.6, 3.3), [5.5, 7.0, 5.5]), floor = egg(p(0, -8.0, 3.0), [4.5, 2.8, 5.2]), caruncle = egg(p(1.72, -0.22, 7.95), [0.42, 0.3, 0.5]), roomEgg = egg(p(0, -6.95, 6.9), [2.5, 1.5, 1.7]);
/** Lower neck, shoulders and chest: what open shirts show. */
const trunk = (() => { const c = rod(p(0, -5, -1.2), p(0, -19, -2.2), 4.7, 5.4), m = rod(p(5.4, -4.5, -1.6), p(1.3, -20.5, 3.0), 1.0, 1.0), nape = rod(p(2.0, -3, -5.4), p(3.2, -18, -5.2), 2.0, 2.8), spine = rod(p(0, -3, -4.4), p(0, -18, -4.8), 2.35, 2.75) /* fills the furrow between the muscles, which was a dark slit */, trap = rod(p(3, -13, -5.5), p(12, -21.5, -3.2), 2.2, 2.4), chest = egg(p(0, -30, 0.6), [17, 11.5, 9.6]), clav = rod(p(1.6, -20.7, 4.8), p(10, -20.6, 0.2), 0.6, 0.35);
  return (x: number, y: number, z: number, thin: number) => { let d = smin(smin(c(x, y, z) + thin, nape(x, y, z) + thin, 2.5), spine(x, y, z) + thin, 1.6); d = smin(d, trap(x, y, z), 3); d = smin(d, chest(x, y, z), 3); d = smin(d, m(x, y, z) + thin * 0.8, 1.5); d = smin(d, clav(x, y, z), 1.6); return y < -17 && z < 0 ? d + 0.38 * bell(Math.hypot(x, (y + 20.3) * 0.75), 1.15) : d; /* a soft dent between the collarbones: a deep one looked like a button */ }; })();
const neckAt = (F: Face, y: number) => -(F.neck ?? 0) * smooth(CUT + 0.6, CUT + 5, y);

const made = new Map<string, ReturnType<typeof sculpt>>();
export const faceOf = (n: string) => { let s = made.get(n); if (!s) made.set(n, (s = sculpt(FACES[n]))); return s; };

/** Everything that is different between two faces. All in the space of the head: x >= 0, y up from the eyes, f forward. */
function sculpt(F: Face) {
  const v = (k: keyof Face, d = 0) => (F[k] as number | undefined) ?? d, age = F.age, laugh = v('laugh', 0.6) * age, frown = v('frown', 0.5) * age, rnd = dice(F.seed);
  // lids
  const top = (a: number) => { const t = (a - A0) / (A1 - A0), c = mix(-0.14 - 0.3 * v('tilt'), 0.02 + 0.7 * v('tilt'), t); return t <= 0 || t >= 1 ? c : c + (0.37 * v('top', 1) * Math.pow(4 * t * (1 - t), 0.6) * (1.1 - 0.2 * t)); }, low = (a: number) => { const t = (a - A0) / (A1 - A0), c = mix(-0.14 - 0.3 * v('tilt'), 0.02 + 0.7 * v('tilt'), t); return t <= 0 || t >= 1 ? c : c - 0.25 * v('low', 1) * Math.pow(4 * t * (1 - t), 0.75) * (0.8 + 0.4 * t); };
  // bones
  const jw = v('jaw'), jy = v('jawY'), cw = v('chinW'), cy = v('chinY'), cf = v('chinF'), pl = v('plump'), ny = v('noseY'), nf = v('noseF');
  const front = egg(p(0, 4.7, 3.0 + v('front') * 0.6), [6.5, 5.6, 6.5]), cheek = egg(p(4.5 + v('boneX'), -2.7 + v('boneY'), 5.75 + v('boneF')), [2.15 + v('bone'), 1.7 + v('bone') * 0.7, 2.55 + v('bone')], turn(0, 0.5, -0.25)), fill = egg(p(2.95 + pl * 0.45, -6.3 - Math.max(0, pl) * 0.3, 4.75 + pl * 0.35), [2.45 + pl * 0.6, 3.2 + pl * 0.3, 3.5 + pl * 0.5]), pad = egg(p(3.3 + 0.2 * pl, -3.7, 7.35), [1.75 + 0.3 * pl, 1.5 + 0.25 * pl, 1.3 + 0.35 * pl]), ramus = rod(p(5.5 + jw * 0.35, -1.6, 0.8), p(4.35 + jw, -6.4 + jy, 1.7), 1.45, 1.45), jaw = rod(p(4.4 + jw, -6.4 + jy, 1.9), p(1.45 + cw * 0.9, -9.75 + cy * 0.9, 7.2 + cf * 0.8), 1.45, 1.4 + Math.max(0, cw) * 0.1), chin = egg(p(0, -9.95 + cy, 8.2 + cf), [2.2 + cw, 1.6 - 0.1 * cy, 1.9]), wattle = egg(p(0, -10.7 - 0.2 * pl, 4.0), [4.2, 2.3 + 0.3 * v('dewlap'), 3.9]), hollow = egg(p(5.6, -5.6, 6.0), [1.5, 2.4, 2.2], turn(0.25, 0.5, 0));
  const mass = (x: number, y: number, z: number) => { let d = smin(cran(x, y, z), front(x, y, z), 3); d = smin(d, mid(x, y, z), 3.5); d = smin(d, temple(x, y, z), 2); d = smin(d, fill(x, y, z), 2); d = smin(d, smin(ramus(x, y, z), jaw(x, y, z), 1.5), 2.4 - 0.5 * Math.max(0, -pl)); d = smin(d, floor(x, y, z), 2); d = smin(d, chin(x, y, z), 1.9); if (pl < 0) d = smax(d, -(hollow(x, y, z) + 1.0 + 0.6 * (1 + pl)), 4); d = smin(d, cheek(x, y, z), 1.9); return v('dewlap') > 0 ? smin(d, wattle(x, y, z) + 0.6 * (1 - v('dewlap')), 1.6) : d; };
  const apple = egg(p(0, -13.0, 2.9), [1.0, 1.5, 1.0]);
  // brow bone and sockets
  const bY = v('browY'), bF = v('browF'), bT = v('brow'), bD = v('browDrop'), browBone = rod(p(0.5, 2.2 + bY, 8.65 + bF), p(4.9, 2.55 + bY - bD, 7.0 + bF * 0.6), 0.85 + bT * 0.5, 0.9 + bT * 0.3), socket = egg(p(3.15, 0.1, 9.75), [2.35, 1.5, 1.75], turn(0, 0.3, 0)), glab = egg(p(0, 2.0 + bY, 8.9 + bF * 0.8), [1.3, 1.1, 0.8]);
  const hood = strokes([{ p: curve([p(1.9, 1.3 + bY * 0.5, 8.75), p(3.5, 1.5 + bY * 0.5 - 0.1 * v('hood'), 9.0 + bF * 0.3), p(5.0, 1.05 - 0.55 * v('hood') + bY * 0.3, 8.2 + bF * 0.25), p(5.9, 0.35 - 0.75 * v('hood'), 6.9)], 14), r: [0.25, 0.42, 0.5, 0.36] }], 0.1, undefined, 2.5).f;
  const bag = strokes([{ p: curve([p(1.9, -0.95, 8.55), p(3.2, -1.6, 8.85), p(4.7, -1.15, 8.1)], 12), r: [0.15, 0.36, 0.2] }], 0.1, undefined, 2).f;
  // nose
  const ts = 1 + v('tip') * 0.75, br = 1 + v('bridge'), ww = v('wings'), wz = 1 + v('wing'), ty = v('tipY') * 0.8 + ny, Nb = rod(p(0, 1.5, 8.3 + v('root') * 0.5), p(0, -2.4 + ny, 10.45 + nf), 0.45 * br, 0.68 * (1 + 0.5 * v('bridge'))), Nh = egg(p(0, -0.85 + ny * 0.5, 9.7 + nf * 0.45 + v('hump') * 0.55), [0.62 * br, 1.1, 0.55]), Nt = egg(p(0, -2.95 + ty, 10.9 + nf), [1.02 * ts, 0.9 * ts, 0.98 * ts]), Nd = egg(p(0.42 * ts, -2.9 + ty, 11.25 + nf), [0.6 * ts, 0.6 * ts, 0.6 * ts]), Nw = egg(p(1.24 + ww * 0.55, -3.3 + ny * 0.7, 9.85 + nf * 0.45), [0.64 * wz, 0.74 * wz, 1.0 * wz], turn(0.12, 0.42, 0)), Nr = egg(p(0, -2.7 + ny * 0.6, 8.5 + nf * 0.4), [1.28 + ww * 0.3, 2.3, 1.55]), Ns = rod(p(0.36, 2.3, 7.9 + v('root') * 0.4), p(0.78 + 0.25 * v('bridge'), -2.5 + ny, 9.8 + nf * 0.8), 0.36, 0.58 * (1 + 0.3 * v('bridge'))), Np = rod(p(0, -3.35 + ty * 0.9, 10.95 + nf), p(0, -4.05 + ny * 0.5, 9.75 + nf * 0.25), 0.34, 0.38), hole = egg(p(0.64 + ww * 0.3, -4.1 + ny * 0.7, 10.15 + nf * 0.5), [0.36 + 0.1 * ww, 0.4, 0.62], turn(0, 0.35, 0.25));
  const nose: Sdf = (x, y, z) => { let d = smin(Nb(x, y, z), Ns(x, y, z), 1.0); d = smin(d, Nh(x, y, z), 0.9); d = smin(d, Nr(x, y, z), 1.5); d = smin(d, smin(Nt(x, y, z), Nd(x, y, z), 0.5), 0.75); d = smin(d, Nw(x, y, z), 0.24); return smin(d, Np(x, y, z), 0.4); };
  // mouth
  const mw = v('mouth', 1), cn = 0.075 + v('corner') * 0.3, mouthY = (x: number) => -6.5 + cn * (x / mw) ** 2 - 0.1 * bell(x, 0.6), gapAt = (x: number) => 0.3 * Math.sqrt(Math.max(0, 1 - (x / mw / GAPE) ** 2)), Ff = (x: number) => 9.72 + v('lipF') - 0.15 * x * x, lu = v('lipU'), ld = v('lipD');
  const lips = (() => { const ry = (x: number, dn: number) => mouthY(x) + dn * gapAt(x), U: V3[] = [[2.95, 0.05, -0.16], [1.8, 0.24 + lu * 0.7, 0.0], [0.6, 0.4 + lu, 0.08], [0, 0.33 + lu * 0.9, 0.1]], D: V3[] = [[2.75, -0.07, -0.2], [1.4, -0.36 - ld * 0.8, 0.0], [0, -0.48 - ld, 0.06]], row = (Q: V3[], dn: number, R = Q.map(([x, y, f]): V3 => [x * mw, y, f])) => [...R.map(([x, y, f]) => p(-x, ry(x, dn) + y, Ff(x) + f)), ...R.slice(0, -1).reverse().map(([x, y, f]) => p(x, ry(x, dn) + y, Ff(x) + f))]; return { up: strokes([{ p: curve(row(U, 1), 24), r: [0.1, 0.27 + lu * 0.7, 0.35 + lu, 0.31 + lu, 0.35 + lu, 0.27 + lu * 0.7, 0.1] }], 0.1).f, lo: strokes([{ p: curve(row(D, -1), 20), r: [0.12, 0.38 + ld * 0.9, 0.47 + ld, 0.38 + ld * 0.9, 0.12] }], 0.1).f }; })();
  const muzzle = egg(p(0, -6.5, 6.9 + v('lipF') * 0.6), [3.2, 3.0, 2.65]), philtrum = { p: [p(0, -4.75, 10.2), p(0, -5.75, 10.2)], w: 0.42, h: 0.1, fade: [0.5, 1, 0.9] };
  // ears: a flat shell with a rolled rim, a second fold inside it, a lobe and the little flap in front
  const es = 0.93 + v('ear'), eo = v('earOut'), cau = v('cauli'), ep = (x: number, y: number, f: number): V3 => p(7.05 + (x - 7.25) * (0.82 + eo * 0.9) + eo * 0.15 * Math.max(0, -f + 0.8), -1.2 + (y + 1.2) * es, -0.5 + (f + 0.5) * es), eC = ep(7.75, -1.0, -0.75);
  const ear = (() => { const m = turn(0.16, 0.36 + eo * 0.45, 0.05), disc = egg(eC, [0.5, 3.0 * es, 2.0 * es], m), rim = strokes([{ p: curve([ep(7.55, -0.9, 0.85), ep(7.85, 0.75, 0.95), ep(8.35, 1.8, -0.1), ep(8.95, 1.5, -1.6), ep(9.05, -0.2, -2.2), ep(8.5, -2.0, -1.65), ep(7.95, -3.2, -0.6)], 24), r: [0.2, 0.3, 0.36 + 0.12 * cau, 0.36 + 0.3 * cau, 0.32 + 0.22 * cau, 0.3, 0.34] }], 0.2).f, inner = strokes([{ p: curve([ep(8.1, 0.95, -0.3), ep(8.5, 0.2, -1.2), ep(8.4, -1.3, -1.25), ep(8.0, -2.4, -0.35)], 14), r: [0.2, 0.33 + 0.15 * cau, 0.33 + 0.1 * cau, 0.26] }], 0.2).f, lobe = egg(ep(7.75, -3.45, -0.05), [0.42, 0.85 * es, 0.75 * es]), trag = egg(ep(7.55, -1.5, 0.75), [0.4, 0.6, 0.42]), bowl = egg(ep(8.5, -1.25, -0.25), [0.75, 1.15 * es, 0.75 * es], turn(0, 0.5, 0.05)), dish = egg(ep(8.6, 0.9, -0.9), [0.4, 0.75, 0.75]);
    return within(p(7.9 + eo * 0.3, -0.9, -0.7), 3.9 * es, (x, y, z) => { let d = smax(disc(x, y, z), -bowl(x, y, z), 0.3); d = smax(d, -(dish(x, y, z) + 0.3 * cau), 0.3); d = smin(d, rim(x, y, z), 0.22); d = smin(d, inner(x, y, z), 0.25); d = smin(d, lobe(x, y, z), 0.5); return smin(d, trag(x, y, z), 0.28); }); })();
  // creases, each with a little wander of its own
  const j = (q: number) => rnd(-q, q), L = (P: V3[], w: number, h: number, fade: number[]) => ({ p: curve(P.map(([x, y, z], i): V3 => (i ? [x + j(0.08), y + j(0.1), z] : [x, y, z])), 12), w, h, fade });
  const creases = lines([
    philtrum,
    L([p(1.95 + ww * 0.4, -3.35 + ny * 0.6, 9.75), p(3.0 + 0.1 * pl, -4.75, 9.05), p(3.65 + 0.15 * pl, -6.3, 8.1), p(3.5, -7.6, 7.7)], 0.5 + 0.12 * age, 0.1 + 0.34 * laugh, [0.4, 1, 0.75, 0]), L([p(1.5 + ww * 0.45, -2.5 + ny * 0.7, 10.2 + nf * 0.3), p(2.05 + ww * 0.5, -3.15 + ny * 0.7, 9.7), p(1.95 + ww * 0.45, -4.15 + ny * 0.5, 9.5)], 0.28, 0.17, [0, 1, 0.8]), // nose to mouth; behind the wings of the nose
    L([p(4.2, -4.0, 8.0), p(4.75, -5.6, 7.0), p(4.6, -7.2, 6.5)], 0.45, 0.16 * Math.max(0, laugh - 0.3), [0, 1, 0]), L([p(5.3, -4.3, 6.7), p(5.6, -6.0, 5.6)], 0.4, 0.12 * Math.max(0, laugh - 0.6), [0, 1, 0]), // brackets in the cheeks
    L([p(1.4, -1.2, 9.0), p(2.6, -2.15, 9.1), p(4.3, -1.95, 8.1)], 0.38, 0.05 + 0.14 * v('bag') + 0.08 * age, [0.3, 1, 0.8, 0]), L([p(1.8, -0.85, 8.8), p(3.1, -1.25, 9.0), p(4.6, -0.95, 8.2)], 0.22, 0.08 * age + 0.04 * v('bag'), [0, 1, 0.6]), L([p(2.4, -1.75, 9.0), p(3.6, -1.95, 8.7), p(5.0, -1.45, 7.6)], 0.18, 0.045 * Math.max(0, age - 0.5), [0, 1, 0.3]), // under the eyes
    ...[[0.35, 1.0, 1.15], [0.1, 0.35, 1.4], [-0.15, -0.35, 1.3], [-0.4, -1.05, 1.1], [0.65, 1.6, 0.8]].map(([a, b, l]) => L([p(5.3, a * 0.6, 7.0), p(5.3 + 0.55 * l, (a + b) * 0.48, 6.3), p(5.3 + 1.05 * l, b, 5.5)], 0.2, (0.05 + 0.12 * laugh) * (age > 0.2 ? 1 : 0), [0.9, 1, 0.6, 0])), // laughter at the eyes
    ...[3.9, 5.05, 6.2, 7.2].map((y, i) => L([p(0, y + j(0.15), 9.7), p(1.4, y + 0.1 + j(0.1), 9.6), p(2.9, y + 0.3 + j(0.15), 9.0), p(4.5, y - 0.1 + j(0.2), 7.9)], 0.3, 0.17 * Math.min(1.3, Math.max(0, age * 1.25 - 0.2 * i)) * [0.8, 1, 0.9, 0.6][i], [1, 0.75, 1, 0])), // forehead
    L([p(0.5, 1.7 + bY, 9.9), p(0.62, 2.7 + bY, 9.9), p(0.55, 3.8 + bY, 9.7)], 0.26, 0.22 * frown, [0.4, 1, 0]), L([p(0, 1.0, 9.6), p(0.7, 0.85, 9.2)], 0.25, 0.1 * frown, [1, 0]), // between the brows
    L([p(2.9, -6.6, 8.5), p(3.15, -7.6, 8.1), p(2.9, -8.9, 7.9)], 0.4, 0.12 * Math.max(0, age - 0.3) + 0.03, [0.6, 1, 0]), // down from the corners of the mouth
    ...(age > 1 ? [0.35, 0.95, 1.5, 2.05].map((x) => L([p(x, -5.0 + 0.1 * x, 9.9), p(x * 1.02, -5.75 + 0.07 * x * x, 10)], 0.13, 0.1 * (age - 0.7), [0.4, 1])) : []), // upper lip
    ...[-12.2, -13.4].map((y, i) => L([p(0, y, 4.5), p(2.6, y + 0.5, 3.8), p(5, y + 1.3, 1)], 0.35, 0.09 * sat(age * 0.9 + 0.1 - 0.2 * i), [1, 0.8, 0])), // rings of the neck
  ]);
  let shallow = false; const slim = v('slim');
  const skinOf: Sdf = (x, y, z) => {
    if (x < 0) x = -x; const f = -z; const X = x; if (slim && y < 0) x += slim * 0.42 * smooth(-0.5, -9, y) * smooth(CUT + 0.5, CUT + 4.2, y) * Math.max(0, x - 1.6); let d = mass(x, y, z); if (y < 1) d = smin(d, trunk(x, y, z, neckAt(F, y)), 1.5); if (X > 5) d = smin(d, ear(X, y, z), 0.45); if (f < 2.5 || y > 9 || y < -16) return d;
    if (y < -8) d = smin(d, apple(x, y, z) - 0.12 * v('apple') + 0.25 * sat(-v('apple')) * 2, 1.6);
    if (f > 4 && y > -13) {
      d = smin(d, browBone(x, y, z), 1.4); d = smin(d, glab(x, y, z), 1.0); d = smin(d, muzzle(x, y, z), 1.5); d = smin(d, pad(x, y, z) + 0.35 - 0.3 * pl, 1.3);
      d = smax(d, -socket(x, y, z), 1.4); d = smin(d, nose(x, y, z), 1.0);
      const ex = x - EYE[0], ef = f - EYE[2], er = Math.sqrt(ex * ex + y * y + ef * ef); if (er < 5) { // lids wrap the eyeball, the skin of the brow rests on them
        const a = Math.atan2(ex, ef), e = Math.asin(clamp(y / (er || 1), -1, 1)), tp = top(a), lw = low(a), fo = v('fold'), crease = bump(e - tp - (0.3 - 0.12 * v('hood')) * (1 - 0.3 * fo), 0.15) * 0.16 * (1 - 0.75 * fo) * smooth(1.3, 0.5, Math.abs(a)) * smooth(0.5, 1.5, x), lid = er - (EYE_R + 0.32 + 0.07 * bell(e - tp - 0.07, 0.09) * (e > 0 ? 1 : 0) + 0.06 * bell(e - lw + 0.07, 0.09));
        d = smin(d, lid, 0.95) + crease; d = smin(d, hood(x, y, z) + 0.12, 0.8); if (v('bag')) d = smin(d, bag(x, y, z) + 0.25 * (1 - v('bag')), 0.7);
        if (fo) { const q = Math.hypot(x - 1.95, (y + 0.05) * 0.7, f - 8.7) - 0.45; d = smin(d, q, 0.6); } // the fold at the inner corner
        const open = Math.max(e - tp, lw - e, (a - A1) * 0.6, (A0 - a) * 0.6) * er; d = smax(d, -Math.max(open, er - EYE_R - 0.3 - 0.8 * smooth(A0, A0 + 0.5, a) * smooth(A1, A1 - 0.4, a), -(ef + 0.2)), 0.09); d = Math.max(d, -(er - EYE_R - 0.02)); d = smin(d, caruncle(x, y, z), 0.15); }
      if (y < -4 && y > -11) { const ly = mouthY(x); d = smin(d, lips.up(x, y, z), 0.3); d = smin(d, lips.lo(x, y, z), 0.3); d += (0.22 + 0.1 * cf) * bump(y + 8.45 - cy * 0.45, 0.8) * smooth(2.6, 0.6, x) * smooth(7.5, 9, f); const gap = Math.max(Math.abs(y - ly) - gapAt(x) - 0.02 - 0.15 * smooth(9.4, 8.4, f) * smooth(GAPE * mw, 2, x), x - GAPE * mw, 7.2 - f), room = roomEgg(x, y, z); d = smax(d, -Math.min(gap, room), 0.07); d += 0.17 * v('cleft') * bell(x, 0.5) * bump(y + 10.0 - cy, 1.3) * smooth(7.5, 9, f); }
      if (!shallow) d = smax(d, -hole(x, y, z), 0.2); }
    return d + creases(x, y, z); };
  /** Pores and the small unevenness of skin that has seen weather. Only in the picture, never in the mesh. */
  const rough = v('rough', 0.5), grainy = (x: number, y: number, f: number) => { const k = smooth(-11, -8, y) * smooth(0, 4, f); return -0.03 * (0.5 + 0.7 * rough) * (fbm(x * 1.7 + F.seed, y * 1.7, f * 1.7, 2) - 0.5) + 0.022 * (0.45 + 0.65 * rough) * (0.5 - noise(x * 7.1, y * 7.1, f * 7.1)) * (0.5 + 0.5 * k) + 0.016 * rough * k * (Math.abs(noise(x * 3.3 + 7, y * 4.6, f * 3.3) - 0.5) * -2 + 0.5); };
  const skinF: Sdf = (x, y, z) => { const d = skinOf(x, y, z); return Math.abs(d) < 0.4 && y < 8.2 ? d + grainy(Math.abs(x), y, -z) : d; };

  // brows of hair, lash line
  const wild = v('wild'), hW = v('hairW', 1), browY = (x: number) => { const t = (x - 1.1) / 4.3; return 1.72 + bY * 0.7 + v('hairY') * 0.8 + (0.95 + v('hairA')) * Math.sin(t * 2.2) - (0.5 - v('hairA') * 0.4 + bD * 0.5) * t * t - (v('hairA') < 0 ? 0 : v('hairA') * 0.45 * (1 - t)); }, browW = (x: number) => { const t = (x - 1.1) / 4.3; return 0.52 * hW * smooth(-0.12, 0.16, t) * (1 - 0.7 * sat(t) ** 1.5) * smooth(1.1, 0.88, t); };
  const brows = (() => { const S = [], n = Math.round(170 * Math.sqrt(hW) * (1 + 0.25 * wild)); for (let i = 0; i < n; i++) { const t = (i + rnd(0, 0.9)) / n, x = mix(1.1, 5.35, t), row = rnd(-1, 0.8), y = browY(x) + row * browW(x) * 0.85, a = mix(1.35, -0.15, sat(t * 1.5)) + rnd(-0.28, 0.28) * (1 + wild) - row * 0.25, l = rnd(0.55, 0.95) * (1 - 0.3 * t) * (1 + 0.45 * wild * rnd(0, 1)), up = wild * rnd(0, 0.22), on = (X: number, Y: number, u: number) => drape(skinOf, p(Math.max(0.15, X), Y, 13.5), [0, 0, 1], u); S.push({ p: [on(x, y, -0.03), on(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, 0.02 + up), on(x + Math.cos(a - 0.4) * l, y + Math.sin(a - 0.4) * l * 0.85, -0.03 + up)], r: [0.042, 0.066, 0.015] }); } return strokes(S, 0.02).f; })();
  return { F, skin: skinF, smoothSkin: ((x, y, z) => { const d = skinOf(x, y, z); return d; }) as Sdf, hull: ((x, y, z) => { shallow = true; const d = skinOf(x, y, z); shallow = false; return d; }) as Sdf, brows, top, low, mouthY, gapAt, lips, hole, browY, browW, ear, mw, /** where an earring hangs: x, y, f */ lobe: ((q: V3): V3 => [q[0], q[1], -q[2]])(ep(7.75, -4.05, -0.05)) };
}
type Made = ReturnType<typeof sculpt>;
const scale = (g: Sdf): Sdf => (x, y, z) => g(x / HEAD_K, (y - EYE_Y) / HEAD_K, z / HEAD_K) * HEAD_K;
/** Skin of a face in the space of the body (cm). */
export const skinOf = (n: string) => scale(faceOf(n).smoothSkin);

// ───────── paint ─────────
/** Slots of every face: skin, blush, hair, mole (freckles, sun spots, shadows that are in the skin itself). */
function paintFace(M: Made, o: Paint, x: number, y: number, f: number) {
  const F = M.F, v = (k: keyof Face, d = 0) => (F[k] as number | undefined) ?? d, front = smooth(2, 6, f), fl = fbm(x * 0.9 + F.seed, y * 0.9, f * 0.9, 3), fine = noise(x * 5.3, y * 5.3, f * 5.3), lip = smooth(0.14, 0.0, Math.min(M.lips.up(x, y, -f), M.lips.lo(x, y, -f))) * smooth(2.95 * M.mw, 2.4 * M.mw, x), my = M.mouthY(x), rosy = v('rosy', 0.6), ny = v('noseY'), nf = v('noseF');
  // blood shows where the skin is thin: cheeks, nose, ears, chin, around the eyes; veins on a drinker's nose
  let r = 0.05 + 0.2 * (fl - 0.3); r += (0.2 + 0.26 * rosy) * bell(Math.hypot(x - 4.3, (y + 2.6) * 1.15), 1.9) * front * (0.7 + 0.6 * fine); r += (0.24 + 0.3 * rosy) * bell(Math.hypot(x, y + 3.1 - ny * 0.8, f - 11.3 - nf), 1.7); r += 0.5 * smooth(7.0, 8.2, x) * smooth(-6, -3, y) * smooth(4, 2, Math.abs(y + 1)); r += 0.12 * bell(y + 10.2, 1.4) * bell(x, 2) * front; r += 0.16 * bell(Math.hypot(x - 2.2, y + 0.6), 0.9) * front; r += 0.1 * bell(Math.hypot(x - 3.3, y - 1.2), 1.4) * front;
  if (rosy > 0.8) r += 0.35 * (rosy - 0.5) * smooth(0.035, 0.0, Math.abs(noise(x * 2.1 + 3, y * 2.1, f * 2.1) - 0.5)) * (bell(Math.hypot(x - 4.0, y + 2.7), 1.6) + bell(Math.hypot(x - 1.2, y + 3), 0.9)) * front;
  // what the sun has written: freckles on the young, spots on the old
  let m = 0.0; { const k = bell(Math.hypot(x - 2.2, (y + 1.9) * 1.25), 2.7) + 0.3 * smooth(2, 5, y); if (k > 0.03 && v('freckles')) m += 0.75 * v('freckles') * specks(x, y, f, 0.42, 0.6) * k * front; if (v('spots')) m += 0.62 * v('spots') * (specks(x + 9, y, f, 0.95, 0.3) * (0.35 + 0.65 * smooth(1, 5, y)) * front + 0.5 * specks(x, y + 5, f, 1.7, 0.25) * smooth(3, 6, x)); m += 0.22 * smooth(0.6, 0.85, fl) * front; }
  m += (0.02 + 0.3 * v('dark')) * (bell(Math.hypot(x - 2.3, (y + 1.1) * 1.3), 1.3) + 0.7 * bell(Math.hypot(x - 3.2, y - 1.35), 1.1)) * front; // tired eyes
  r = Math.max(r, 0.75 * smooth(0.12, -0.02, caruncle(x, y, -f)));
  const inside = roomEgg(x, y, -f) < 0.2 && f < 9.3 + v('lipF') - 0.15 * x * x && Math.abs(y - my) < 1.5 && lip < 0.5 ? 1 : 0; r = Math.max(r * (1 - lip), lip * (0.55 + 0.25 * v('lip') + 0.1 * (fine - 0.5)), inside); m = Math.max(m * (1 - lip * 0.7), lip * 0.1);
  let root = 1;
  // stubble, single hairs wherever it grows thin
  const beard = smooth(-4.2, -6.1, y) * smooth(-13.5, -11.6, y) * smooth(0.5, 2.5, f) * (1 - lip) * smooth(2.0, 3.6, x * 0.6 + Math.max(0, -7.6 - y) * 2), sides = smooth(-1, -4, y) * bell(x - 6.5, 1.0) * smooth(0, 1.5, f) * smooth(6, 4, f), up = bell(y + 5.25, 0.6) * smooth(3, 2.2, x) * front, grow = Math.max(beard, sides, up * 0.65); o.c = v('stubble') * grow * sat(0.17 + 0.2 * (fl - 0.4) + 0.5 * smooth(0.55, 0.85, noise(x * 9, y * 7, f * 9)));
  if (f > 5) { const w = M.browW(x), e = w > 0.02 ? Math.abs(y - M.browY(x)) / w : 9; o.c = Math.max(o.c, smooth(1.3, 0.5, e) * 0.72);
    const ex = x - EYE[0], ef = f - EYE[2], er = Math.hypot(ex, y, ef); if (er < EYE_R + 0.6 && ef > 0) { const a = Math.atan2(ex, ef), q = Math.asin(clamp(y / er, -1, 1)), t = q - M.top(a), l = M.low(a) - q, on = smooth(A0 + 0.08, A0 + 0.3, a) * smooth(A1 + 0.16, A1 - 0.02, a), lash = v('lash', 0.6); o.c = Math.max(o.c, sat(0.55 + 0.35 * lash) * smooth(0.05 + 0.035 * lash, 0.015, t) * (t > -0.12 ? 1 : 0) * on, 0.28 * lash * smooth(0.06, 0.01, l) * (l > -0.1 ? 1 : 0) * on); if (l > -0.12 && l < 0.1) r = Math.max(r, 0.6 * (1 - Math.abs(l) * 9)); } }
  { const h = inHair(x * HEAD_K, y * HEAD_K + EYE_Y, -f * HEAD_K) + 0.7 * (noise(x * 2.6, y * 1.4, f * 2.6) - 0.5) + 0.35 * (noise(x * 9, y * 4, f * 9) - 0.5); const ang = Math.atan2(x, y + 2) * 9, comb = noise(ang * 2.6, f * 0.35, 3) * 0.6 + noise(ang * 6, f * 0.6, 9) * 0.4; root = 1 - smooth(-0.2, 0.9, h) * clamp(1.02 - 0.85 * comb, 0.35, 0.8); o.c = Math.max(o.c, 0.9 * smooth(-0.4, 0.55, h)); } // the scalp is dark where hair grows, and combed
  const nostril = smooth(0.22, 0.0, M.hole(x, y, -f)); r = Math.max(r, 0.8 * nostril);
  o.b = sat(r) * (1 - o.c); o.d = Math.min(sat(m), 1 - o.b - o.c); if (o.d < 0) o.d = 0; o.shade = (0.97 + 0.1 * (fl - 0.45) + 0.07 * (fine - 0.5)) * (1 - 0.32 * o.deep) + 0.05 * o.edge * front; if (inside) o.shade = 0.35; o.shade *= root * (1 - 0.8 * nostril); o.shade *= 1 - 0.55 * smooth(M.gapAt(x) + 0.14, M.gapAt(x), Math.abs(y - my)) * smooth(GAPE * M.mw + 0.3, GAPE * M.mw - 0.1, x) * smooth(7, 8, f);
  // oily on nose, forehead and lids, dull where the stubble is
  o.gloss = nostril > 0.3 ? 0 : 0.26 + 0.34 * bell(x, 1.3) * front * (y > -4.5 ? 1 : 0) + 0.14 * bell(Math.hypot(x - 4.3, y + 1.9), 1.3) * front + 0.16 * bell(Math.hypot(x - 3.3, y - 0.9), 0.8) * front + lip * 0.34 - 0.12 * o.deep + 0.12 * (fine - 0.5); o.gloss = Math.max(0, o.gloss) * (1 - 0.95 * o.c); }

// ───────── movement ─────────
/** Which bones a place on the head follows. Jaw and lids are cut apart at the mouth and at the eyes, and fade out softly elsewhere. */
const bindFace = (M: Made) => (X: number, Y: number, Z: number): [number, number, number] => {
  const x = Math.abs(X / HEAD_K), y = (Y - EYE_Y) / HEAD_K, f = -Z / HEAD_K, ex = x - EYE[0], ef = f - EYE[2], er = Math.hypot(ex, y, ef); if (er < EYE_R + 1 && ef > -0.3) { const a = clamp(Math.atan2(ex, ef), A0, A1), e = Math.asin(clamp(y / er, -1, 1)), top = M.top(a), w = sat((top - M.low(a)) / (BLINK * Math.cos(a))) * smooth(top + 0.5, top + 0.08, e) * (e > top - 0.1 ? 1 : 0) * smooth(EYE_R + 1, EYE_R + 0.5, er); if (w > 0.01) return [B.head, B.lid, w]; }
  const b = bell(y - 2.6, 1.7) * smooth(1.0, 2.4, y) * smooth(4.5, 7, f) * smooth(6.6, 4.6, x); if (b > 0.02) return [B.head, B.brow, b];
  const ly = M.mouthY(x); { const q = x / M.mw; if (q < 0) return [B.head, B.head, 0]; } const MOUTH = GAPE * M.mw, g = x < MOUTH ? Math.sqrt(1 - (x / MOUTH) ** 2) : smooth(MOUTH, MOUTH + 2.5, x), s = mix(0.04, 3, smooth(MOUTH - 0.5, MOUTH + 2.6, x)), j = smooth(ly + s, ly - s, y + 0.02) * smooth(-0.5, 4.5, f) * smooth(-13, -10.6, y - f * 0.05) * mix(1, g, bell(y - ly + 0.2, 0.9)); const c = smooth(-10, -18.5, y - f * 0.12);
  /* two bones are all there is: jaw and chest take turns without a jump, or the skin under the jaw folds when the head turns */ return j > 2 * c + 0.01 ? [B.head, B.jaw, j - 2 * c] : [B.head, B.chest, Math.max(0, c - 0.5 * j)]; };
type Move = (x: number, y: number, f: number) => V3;
/** A smile lifts the corners of the mouth, the cheeks and the lower lids. */
const smile = (M: Made): Move => (x, y, f) => { if (f < 3 || y < -11) return [0, 0, 0]; const my = M.mouthY(x), c = bell(Math.hypot(x - 3.1, (y + 5.9) * 0.9, (f - 8.3) * 0.7), 1.9), k = bell(Math.hypot(x - 3.9, (y + 3.0) * 1.1, (f - 8) * 0.6), 1.9), m = bell(y + 6.6, 1.3) * smooth(2.6, 0, x) * smooth(7, 8.5, f), u = smooth(-0.1, 0.15, y - my) * bell(y - my - 0.4, 1.5) * smooth(3.0, 0.4, x) * smooth(7, 8.5, f), l = bell(Math.hypot(x - 3.4, y + 1.15), 1.0) * smooth(7, 8.3, f); return [(0.62 * c + 0.1 * k) * smooth(0, 1, x), 0.72 * c + 0.42 * k - 0.1 * m + 0.26 * u + 0.12 * l, 0.34 * c - 0.3 * k + 0.1 * m]; };
/** Worry lifts the inner ends of the brows and draws them together; anger is the same, backwards. */
const worry = (): Move => (x, y, f) => { if (f < 4 || y < 0.9) return [0, 0, 0]; const a = bell(Math.hypot((x - 1.4) * 0.72, (y - 2.5) * 0.7), 1.5) * smooth(0.9, 2.0, y), o = bell(Math.hypot(x - 4.6, y - 2.6), 1.5) * smooth(1.2, 2.2, y); return [-0.12 * a * smooth(0, 1, x), 0.5 * a - 0.26 * o, 0]; };
/** Strain: eyes pinched, nose wrinkled, upper lip and cheeks pulled up. For sun and rain, hard work and pain. */
const strain = (M: Made): Move => (x, y, f) => { if (f < 3 || y < -11) return [0, 0, 0]; const my = M.mouthY(x), l = bell(Math.hypot(x - 3.4, (y + 1.2) * 1.1), 1.35) * smooth(6.5, 8, f) * (y < 0.1 ? 1 : 0), k = bell(Math.hypot(x - 3.9, (y + 2.9) * 1.1, (f - 8) * 0.6), 1.9), b = bell(Math.hypot(x - 2.6, (y - 2.2) * 0.9), 2.2) * smooth(1.0, 2.0, y), w = bell(Math.hypot(x - 1.4, y + 3.0), 1.2) * smooth(8, 9.5, f), u = smooth(-0.1, 0.15, y - my) * bell(y - my - 0.4, 1.5) * smooth(3.4, 0.8, x) * smooth(7, 8.5, f), c = bell(Math.hypot(x - 3.1, (y + 6.2) * 0.9, (f - 8.3) * 0.7), 1.6); return [(0.1 * k + 0.5 * c - 0.12 * b) * smooth(0, 1, x), 0.34 * l + 0.45 * k - 0.42 * b + 0.3 * w + 0.5 * u + 0.05 * c, -0.35 * k + 0.12 * l]; };
/** Cheeks full of air, lips pressed together. */
const puff = (M: Made): Move => (x, y, f) => { if (f < 1 || y < -12) return [0, 0, 0]; const my = M.mouthY(x), c = bell(Math.hypot(x - 4.2, (y + 5.6) * 0.85, (f - 6) * 0.5), 2.3) * smooth(1.8, 3.4, x), s = smooth(3.4, 1.5, x) * bell(y - my, 1.3) * smooth(7, 8.5, f); return [(0.85 * c - 0.22 * s * sat(x / 2)) * smooth(0, 1, x), 0.05 * c - 0.12 * s * Math.sign(y - my), -0.75 * c - 0.3 * s]; };
const moves = (M: Made) => [smile(M), worry(), strain(M), puff(M)].map((g) => (X: number, Y: number, Z: number): V3 => g(Math.abs(X / HEAD_K), (Y - EYE_Y) / HEAD_K, -Z / HEAD_K));

export const movesOf = (n: string) => moves(faceOf(n)), bindOf = (n: string) => bindFace(faceOf(n));

// ───────── parts ─────────
const isEar = (x: number, y: number, z: number) => Math.abs(x) > 8.15 && y > 156.5 && y < 170 && z > -2.8 && z < 5.5;
const charts = (() => { const neck = (y: number, z: number) => y < 153.2 - Math.max(0, z + 1) * 0.1, back = (x: number, y: number, z: number) => z > 1.5 || inHair(x, y, z) > 0.9, side = (x: number, z: number) => x > -2.1 * (z - 1) * 0.95; const inner = (X: number, Y: number, Z: number) => { const x = X / HEAD_K, y = (Y - EYE_Y) / HEAD_K, f = -Z / HEAD_K; return Math.hypot(x - EYE[0], y, f - EYE[2]) < EYE_R + 0.1 || (roomEgg(x, y, -f) < 0.12 && f < 8.9); }; return [
  flat([0, 0, -1], [0, 1, 0], { scale: 0.25, bias: 2, where: inner }), around([0, 160, 1], 9.5, 180, { where: (x, y, z) => !isEar(x, y, z) && !neck(y, z) && !back(x, y, z) && !side(x, z) }), around([0, 160, 1], 9.5, 180, { scale: 0.7, where: (x, y, z) => !isEar(x, y, z) && !neck(y, z) && !back(x, y, z) && side(x, z) }), around([0, 160, 1], 9.5, 180, { scale: 0.34, where: (x, y, z) => back(x, y, z) && !neck(y, z) && !isEar(x, y, z) }), flat([0, 1, 0.1], [0, 0, -1], { scale: 0.34, where: (_, y) => y > 170 }), around([0, 150, 2], 7, 180, { scale: 0.48, where: (_x, y, z) => neck(y, z) || y < 153 }), flat([0, -1, -0.25], [0, 0, -1], { scale: 0.55, where: (_, y) => y < 158 && y > 148 }),
  flat([0, -0.8, -0.6], [0, 0.6, -0.8], { bias: 0.1, scale: 0.8, where: (x, y, z) => x < 2.6 && y < EYE_Y - 3.2 * HEAD_K && y > EYE_Y - 5.4 * HEAD_K && z < -9.2 * HEAD_K }), // under the nose
  flat([1, 0, -0.45], [0, 1, 0], { where: isEar, bias: 0.2, scale: 0.72 }), flat([0.5, 0, 1], [0, 1, 0], { where: isEar, scale: 0.3 })]; })();
/** Lower neck and top of the chest, as open shirts show them: one for everybody, a hair's breadth inside the heads where they overlap. */
export function bust(): Part { const M = faceOf('head.b'), f = scale((x, y, z) => M.smoothSkin(x, y, z) + 0.34 * smooth(CUT - 1.3, CUT - 0.5, y)); return {
  name: 'bust', mirror: true, half: true, sky: 0.68, lo: [-0.3, 128, -14], hi: [19, EYE_Y + (CUT + 1.5) * HEAD_K, 12], cell: 0.24, tris: [150, 54, 24], texel: 6.5, slots: ['skin', 'blush', 'hair', 'mole'], layers: [{ f, paint: (o, X, Y, Z) => paintFace(M, o, Math.abs(X / HEAD_K), (Y - EYE_Y) / HEAD_K, -Z / HEAD_K) }],
  charts: [around([0, 140, 1], 13, 180, { where: (_x, y, z) => z < 2 || y > 143 }), flat([0, 1, -0.4], [0, 0, -1], {}), flat([0, 0, 1], [0, 1, 0], { scale: 0.3 })], keep: (x, y) => x > 0 && y > (x < 8 ? 129.5 : 141) && y < EYE_Y + (CUT + 0.1) * HEAD_K, bind: bindFace(M),
}; }
/** Hats sit closer than hair: the skull under them is left away. */
const UNDER: Record<string, Sdf> = Object.fromEntries(Object.entries(HATTED).map(([n, f]) => [n, (x: number, y: number, z: number) => f(x, y, z) + 3]));
export function face(name: string): Part { const M = faceOf(name); return {
  name, mirror: true, half: true, hull: ((h) => (x, y, z) => h(x, y, z) + 0.42 * smooth(1.0, 2.6, inHair(x, y, z)) /* the skull is coarse, and would come through the hair */)(scale(M.hull)), lo: [-0.3, EYE_Y + (CUT - 1) * HEAD_K, -15], hi: [12, 181, 12], cell: 0.13, under: UNDER, tris: [1210, 320, 120], texel: 11, slots: ['skin', 'blush', 'hair', 'mole'],
  layers: [{ f: scale(M.skin), paint: (o, X, Y, Z) => paintFace(M, o, Math.abs(X / HEAD_K), (Y - EYE_Y) / HEAD_K, -Z / HEAD_K) }, { f: scale(M.brows), paint: (o, X, Y, Z) => { o.c = 1; o.shade = 0.75 + 0.5 * noise(X * 6, Y * 2, Z * 6); o.gloss = 0.1; } }],
  charts, bind: bindFace(M), morphs: moves(M), fit: () => fitOf(name), /* young cheeks are round: shade would look like dirt on them. The neck is the same for all, it has to meet the chest */ sky: (x, y) => mix(0.68, mix(0.4, 0.62, sat(M.F.age)) * (1 - 0.55 * bell((y - EYE_Y) / HEAD_K + 4.6, 3.4) * smooth(3.2, 4.8, Math.abs(x) / HEAD_K)) /* under the cheekbones the sun itself throws shade enough */, smooth(-13.5, -10.5, (y - EYE_Y) / HEAD_K)), keep: (x, y) => x > 0 && y > EYE_Y + (CUT - 0.7) * HEAD_K,
  focus: (X, Y, Z) => { const x = X / HEAD_K, y = (Y - EYE_Y) / HEAD_K, f = -Z / HEAD_K; return inHair(X, Y, Z) > 1 ? 0.22 : y < -13 ? 0.45 : isEar(X, Y, Z) ? 1.7 : f < 2 ? 0.7 : 1 + 0.7 * smooth(-4, -7, y) * smooth(2.5, 4, x) + 2.9 * bell(Math.hypot(x - EYE[0], y), 1.9) + 1.2 * bell(Math.hypot(x * 0.6, y + 6.5), 2) + 1.5 * bell(Math.hypot(x - 2.9, y + 6.3), 0.9) + 0.9 * bell(Math.hypot(x, y + 3, f - 10.5), 2) + 1.6 * bell(Math.hypot(x - 1.3, y + 3.9), 1.1) /* wing of the nose */ + 0.5 * bell(Math.hypot(x - 4, y + 4.4), 2.2) /* the fold of the smile */; },
}; }

/** Upper teeth, and lower teeth with the tongue, which go down with the jaw. The same for everybody. */
const teeth: Sdf = (x, y, z) => { const a = Math.atan2(Math.abs(x), -z - 4.6), r = Math.hypot(x * 0.92, -z - 4.6), g = Math.abs(((a * 4.1 + 0.5) % 1) - 0.5) * 2; return smax(smax(Math.abs(r - 4.15) - 0.22, Math.abs(y + 6.02 - 0.05 * x * x) - 0.62 + 0.07 * x * x * smooth(-6.1, -6.6, y) /* shorter towards the corners: no fangs */ + 0.1 * g ** 3, 0.18), Math.abs(x) - 2.35, 0.1) + 0.07 * smooth(0.8, 1, g); };
const lowTeeth: Sdf = (x, y, z) => smin(egg(p(0, -8.1, 6.6), [1.9, 0.5, 2.0])(x, y, z), smax(teeth(x, y + 1.7, z - 0.25), y + 7.45, 0.1), 0.1);
export function teethB(): Part { return { name: 'teeth.b', mirror: true, half: true, sky: 0.6, lo: [-0.3, 154, -11], hi: [5, 161, -3], cell: 0.1, tris: [76, 30, 8], texel: 5, slots: ['white', 'blush', 'dark', 'dark'], charts: [flat([0, 0, -1], [0, 1, 0]), flat([0, 1, 0], [0, 0, -1]), flat([0, -1, 0], [0, 0, 1])], near: [skinOf('head.b')], keep: (x, _y, z) => x > 0 && z < -5.2 * HEAD_K, bind: (_x, y) => [B.head, B.jaw, y < EYE_Y - 7.2 * HEAD_K ? 1 : 0],
  layers: [{ f: scale(teeth), paint: (o, X) => { o.shade = 0.92 * (1 - 0.85 * smooth(1.0, 2.4, Math.abs(X))); o.d = 0; o.gloss = 0.4; } }, { f: scale(lowTeeth), paint: (o, X, Y, Z) => { const t = teeth(X / HEAD_K, (Y - EYE_Y) / HEAD_K + 1.7, Z / HEAD_K - 0.25) < 0.1; o.b = t ? 0 : 1; o.shade = t ? 0.75 : 0.8; o.gloss = 0.5; } }] }; }
/** Eyeball with the bulge of the cornea. The iris is drawn by the shader: uv is the place on the ball as seen from the front. */
export function eyeB(): Part { const b = egg(p(...EYE), [EYE_R - 0.03, EYE_R - 0.03, EYE_R - 0.03]), cornea = egg(p(EYE[0], EYE[1], EYE[2] + 0.5), [EYE_R - 0.46, EYE_R - 0.46, EYE_R - 0.46]), f = scale((x, y, z) => smin(b(x, y, z), cornea(x, y, z), 0.15));
  return { name: 'eye.b', kind: 1, mirror: true, uv: (X, Y) => [((Math.abs(X) / HEAD_K - EYE[0]) / EYE_R) * 0.5 + 0.5, ((Y - EYE_Y) / HEAD_K / EYE_R) * 0.5 + 0.5], lo: [1, 161, -11], hi: [7, 170, -3], cell: 0.14, tris: [110, 48, 18], texel: 0, slots: ['white', 'iris', 'dark', 'dark'], charts: [], keep: (_x, _y, z) => z < -EYE[2] * HEAD_K + 0.3, bind: () => [B.eyeR, B.head, 0], near: [skinOf('head.b')],
    layers: [{ f, paint: (o, X, Y) => { const r = Math.hypot(Math.abs(X / HEAD_K) - EYE[0], (Y - EYE_Y) / HEAD_K) / EYE_R; o.b = r < 0.47 ? 1 : 0; if (r < 0.2) { o.b = 0; o.c = 1; } } }] }; }

/** How each face differs from `head.b`, at places spread over face and jaw: what is worn on the head is moved by it. */
let spots: { p: V3; n: V3 }[] | null = null;
export function fitOf(name: string): number[] {
  const ref = skinOf('head.b'), f = skinOf(name); if (!spots) { spots = []; const at = roots(ref, [0, 160, 0], [11, 15, 13], () => 2.9, (q) => q[0] > -0.3 && q[1] > EYE_Y - 13 * HEAD_K && !isEar(...q) && (q[2] < 3 || q[1] < 158), 5); for (const q of at) { const n: V3 = [0, 0, 0]; slope(ref, q[0], q[1], q[2], 1.2, n); spots.push({ p: q, n }); } }
  const out: number[] = []; for (const { p: q, n } of spots) { let t = 0; for (let i = 0; i < 30; i++) { const d = f(q[0] + n[0] * t, q[1] + n[1] * t, q[2] + n[2] * t); t = clamp(t - d * 0.7, -2, 2); } out.push(...q.map((v) => Math.round(v * 100)), ...n.map((v) => Math.round(v * t * 100))); } const a = faceOf('head.b').lobe, b = faceOf(name).lobe, c = (v: number) => Math.round(v * HEAD_K * 100); out.push(c(a[0]), c(a[1] + EYE_Y / HEAD_K), c(-a[2]), c(b[0] - a[0]), c(b[1] - a[1]), c(a[2] - b[2])); // an ear of its own shape takes its earring along
  return out; }
