import { add, ball, bell, bump, clamp, cross, curve, dice, dot, drape, egg, fbm, lines, mix, mul, noise, rod, sat, Sdf, smax, smin, smooth, specks, strokes, Stroke, sub, turn, unit, V3 } from '../../kit';
import type { Chart, Paint, Part } from '../../part';
import { around, flat } from '../../unwrap';
import { B } from '../../../../src/render/bones';
import { roll, scaleAt, scaleUp } from './scales';

/**
 * The heads of the Reefborn. One sculpture with many numbers: every person is a `Face`.
 * The head has its own space, counted from between the eyes: x to the side, y up, f forward; `k` scales it in the end.
 */
export const EYE_Y = 165.5;
export interface Face {
  name: string; /** size of the head */ k: number;
  /** half width of skull, jaw corner (x, y), chin (half width, y, forward) */ skull: number; jaw: [number, number]; chin: [number, number, number];
  /** cheekbone (x, y, forward, size) and the soft cheek under it (size) */ cheek: [number, number, number, number]; soft: number;
  /** strength and height of the brow ridge */ brow: [number, number];
  /** nose: y of the tip, how far forward, half width at the wings, width of the ridge, ball of the tip, hump */ nose: [number, number, number, number, number, number];
  /** eye: x, y, forward, radius, opening upwards, downwards, slant (+ = outer corner higher) */ eye: [number, number, number, number, number, number, number];
  /** mouth: y, half width, upper lip, lower lip, smile */ mouth: [number, number, number, number, number];
  /** neck: radius, apple, sinews */ neck: [number, number, number];
  /** 0 = smooth .. 1 = old */ age: number;
  /** brow hairs: height over the eye, half width, rise, length of the hairs */ hairs: [number, number, number, number];
  /** where hair grows: lowest edge above the eyes by angle from the front */ edge: number[][];
  /** glowing marks: x, y, radius */ marks: [number, number, number][];
  /** how far the scales come into the face, 0..1 */ scaly: number; stubble?: number;
}
const p = (x: number, y: number, f: number): V3 => [x, y, -f];
export const A0 = -0.92, A1 = 1.0;

export interface Head { F: Face; skin: Sdf; hull: Sdf; neck: Sdf; /** cm inside the hair; negative = bare */ inHair: Sdf; top: (a: number) => number; low: (a: number) => number; blink: number; mouthY: (x: number) => number; part: () => Part; eyes: () => Part; teeth: () => Part; scale: (g: Sdf) => Sdf; scaly: Sdf; }

export function head(F: Face): Head {
  const K = F.k, [EX, EY, EF, ER, UP, DN, SL] = F.eye, [MY, MW, LU, LL, SM] = F.mouth, [NY, NF, NW, NB, NT, NH] = F.nose, [CW, CY, CF] = F.chin, [JX, JY] = F.jaw, [KX, KY, KF, KR] = F.cheek, old = F.age;
  // ───── lids: angles up from the middle of the eyeball, by the angle sideways ─────
  const arcT = (a: number) => (a - A0) / (A1 - A0);
  const top = (a: number) => { const t = arcT(a); return t <= 0 ? -0.1 : t >= 1 ? -0.02 + SL : mix(-0.1, -0.02 + SL, t) + UP * Math.pow(4 * t * (1 - t), 0.62) * (1.06 - 0.12 * t); };
  const low = (a: number) => { const t = arcT(a); return t <= 0 ? -0.1 : t >= 1 ? -0.02 + SL : mix(-0.1, -0.02 + SL, t) - DN * Math.pow(4 * t * (1 - t), 0.8) * (0.75 + 0.5 * t); };
  const blink = UP * 1.06 + DN * 0.95 + 0.03;

  // ───── the big masses ─────
  const w = F.skull, cran = egg(p(0, 4.3, -0.9), [w, 8.7, 9.6]), front = egg(p(0, 4.8, 2.9), [w * 0.87, 5.6, 6.3]), mid = egg(p(0, -3.5, 3.2), [3.3 + JX * 0.36, 6.9, 5.4]), bone = egg(p(KX, KY, KF), [KR, KR * 0.8, KR * 1.25], turn(0, 0.5, -0.28)), fill = egg(p(3.2, -6.0, 4.5), [F.soft, F.soft * 1.25, F.soft * 1.35]), ramus = rod(p(JX + 0.45, -1.6, 0.8), p(JX, JY, 1.7), 1.4, 1.5), jaw = rod(p(JX - 0.05, JY, 1.9), p(CW * 0.65, CY + 0.2, CF - 1.1), 1.5, 1.35), chin = egg(p(0, CY, CF), [CW, 1.45, 1.75]), floor = egg(p(0, -7.8, 3.0), [4.2, 2.6, 5.2]), temple = egg(p(w * 0.69, 1.6, 3.5), [1.8, 3.0, 3.2]), jowl = old > 0.3 ? egg(p(3.9, -8.2, 4.6), [1.5, 1.5, 2.0]) : null;
  const mass: Sdf = (x, y, z) => { let d = smin(cran(x, y, z), front(x, y, z), 3); d = smin(d, mid(x, y, z), 3.5); d = smin(d, temple(x, y, z), 2); d = smin(d, bone(x, y, z), 2.2); d = smin(d, fill(x, y, z), 2); d = smin(d, smin(ramus(x, y, z), jaw(x, y, z), 1.5), 2.4); d = smin(d, floor(x, y, z), 2); if (jowl) d = smin(d, jowl(x, y, z), 1.4); return smin(d, chin(x, y, z), 2.0); };
  const [NR, NA, NS] = F.neck, tube = rod(p(0, -5, -1.2), p(0, -19, -2.2), NR, NR * 1.16), sinew = rod(p(5.0, -4.5, -1.6), p(1.2, -20.5, 3.0), 0.85 * NS, 0.9 * NS), nape = rod(p(1.9, -3, -5.0), p(3.0, -18, -5.0), NR * 0.42, NR * 0.56), trap = rod(p(3, -13, -5.3), p(12, -21.5, -3.2), 1.9, 2.1), chest = egg(p(0, -30, 0.6), [16.4, 11.5, 9.4]), clav = rod(p(1.6, -20.7, 4.7), p(10, -20.6, 0.2), 0.6, 0.35), apple = egg(p(0, -13.2, NR * 0.56), [0.9, 1.5, 0.3 + NA]);
  const neckF: Sdf = (x, y, z) => { let d = smin(tube(x, y, z), nape(x, y, z), 2.5); d = smin(d, trap(x, y, z), 3); d = smin(d, chest(x, y, z), 3); d = smin(d, sinew(x, y, z), 2.4); if (NA > 0.1) d = smin(d, apple(x, y, z), 2); d = smin(d, clav(x, y, z), 2.2); return d + gills(x, y, z); };
  // three gill slits on each side of the neck: a groove with a raised lip in front of it
  /** Distance to the nearest slit in cm, counted wider where a slit ends. */
  const gillAt = (x: number, y: number, z: number) => { if (y > -8.5 || y < -18) return 9; const a = Math.atan2(x, 1.6 - z); let b = 9; for (let i = 0; i < 3; i++) { const t = (a - 0.85 - 0.05 * i) / 1.15; if (t <= 0 || t >= 1) continue; const line = -11.0 - i * 2.05 + 1.5 * (1 - t) * (1 - t) - 0.25; b = Math.min(b, Math.abs(y - line) / (0.3 + 0.7 * Math.sin(Math.PI * t) ** 0.6)); } return b; };
  function gills(x: number, y: number, z: number) { const g = gillAt(x, y, z); return g > 1.2 ? 0 : 0.26 * bump(g, 0.4) - 0.14 * bump(g - 0.6, 0.55); }

  // ───── nose, mouth ─────
  const br = rod(p(0, 1.4, 8.0), p(0, NY + 0.6, NF - 0.3), NB, NB * 1.35), hump = egg(p(0, NY + 2.0, NF - 1.05 + NH), [NB * 1.1, 1.2, 0.5]), tip = egg(p(0, NY, NF), [NT, NT * 0.9, NT]), wing = egg(p(NW, NY - 0.35, NF - 1.1), [NW * 0.5, NT * 0.74, 1.0], turn(0.12, 0.42, 0)), root = egg(p(0, NY + 0.2, NF - 2.5), [NW * 1.15, 2.3, 1.5]), side = rod(p(0.34, 2.2, 7.6), p(NW * 0.62, NY + 0.45, NF - 1.1), 0.36, NW * 0.5), post = rod(p(0, NY - 0.45, NF + 0.05), p(0, NY - 1.0, NF - 1.1), 0.3, 0.32), hole = egg(p(NW * 0.5, NY - 1.1, NF - 0.8), [NW * 0.26, 0.38, 0.55], turn(0, 0.35, 0.25));
  const nose: Sdf = (x, y, z) => { let d = smin(br(x, y, z), side(x, y, z), 1.1); d = smin(d, hump(x, y, z), 0.9); d = smin(d, root(x, y, z), 1.5); d = smin(d, tip(x, y, z), 0.8); d = smin(d, wing(x, y, z), 0.34); return smin(d, post(x, y, z), 0.4); };
  const mouthY = (x: number) => MY + SM * x * x - 0.1 * bell(x, 0.6), gapAt = (x: number) => 0.28 * Math.sqrt(Math.max(0, 1 - (x / MW) ** 2)), LF = CF + 1.55 - 0.02 * old, rim = (x: number) => LF - 0.155 * x * x * (3 / MW) ** 2;
  const lips = (() => { const m = MW / 3, ry = (x: number, dn: number) => mouthY(x) + dn * gapAt(x), U: V3[] = [[2.95 * m, 0.04, -0.16], [1.8 * m, LU * 0.78, 0.0], [0.6, LU * 1.3, 0.1], [0, LU * 1.02, 0.1]], D: V3[] = [[2.75 * m, -0.06, -0.2], [1.4 * m, -LL * 0.84, 0.02], [0, -LL * 1.1, 0.08]], row = (R: V3[], dn: number) => [...R.map(([x, y, f]) => p(-x, ry(x, dn) + y, rim(x) + f)), ...R.slice(0, -1).reverse().map(([x, y, f]) => p(x, ry(x, dn) + y, rim(x) + f))]; return { up: strokes([{ p: curve(row(U, 1), 24), r: [0.1, LU * 0.84, LU * 1.12, LU, LU * 1.12, LU * 0.84, 0.1] }], 0.1).f, lo: strokes([{ p: curve(row(D, -1), 20), r: [0.12, LL * 0.88, LL * 1.1, LL * 0.88, 0.12] }], 0.1).f }; })();

  // ───── lines of laughter and years ─────
  const years = (k: number) => k * old, L = (q: [number, number, number][], n: number, wd: number, h: number, fade: number[]) => ({ p: curve(q.map(([x, y, f]) => p(x, y, f)), n), w: wd, h, fade });
  const wrinkles = lines([
    L([[NW + 0.7, NY - 0.5, NF - 1.4], [NW + 1.65, MY + 1.5, LF - 0.85], [MW + 0.65, MY + 0.2, LF - 1.7]], 10, 0.75, 0.14 + years(0.3), [0.5, 1, 0.5, 0]), L([[NW + 0.25, NY + 0.2, NF - 0.6], [NW + 0.8, NY - 0.3, NF - 1.2], [NW + 0.7, NY - 1.2, NF - 1.5]], 10, 0.3, 0.14, [0, 1, 0.8]), L([[0, MY + 1.7, LF + 0.5], [0, MY + 0.75, LF + 0.5]], 4, 0.4, 0.13, [0.6, 1, 0.8]),
    ...(old > 0.15 ? [L([[1.3, EY - ER * 0.75, 8.6], [EX - 0.6, EY - ER * 1.18, 8.7], [EX + 1.2, EY - ER * 0.95, 7.7]], 12, 0.45, years(0.22), [0.2, 1, 0.8, 0]), L([[1.5, EY - ER * 1.1, 8.6], [EX - 0.4, EY - ER * 1.62, 8.4], [EX + 1.6, EY - ER * 1.2, 7.0]], 12, 0.5, years(0.16), [0.1, 1, 0.7, 0]), ...[[0.35, 0.85, 0.16], [-0.1, -0.15, 0.17], [-0.5, -1.1, 0.14]].map(([a, b, h]): ReturnType<typeof L> => L([[EX + ER, EY + a, 6.6], [EX + ER * 1.55, EY + b, 5.1]], 6, 0.26, years(h), [1, 0.7, 0])),
      L([[0, 4.7, 9.4], [2.2, 5.0, 9.1], [4.3, 4.6, 7.9]], 10, 0.4, years(0.2), [1, 1, 0]), L([[0, 6.1, 9.0], [2.0, 6.4, 8.7], [3.9, 6.0, 7.6]], 10, 0.4, years(0.18), [1, 1, 0]), L([[0, 7.3, 8.5], [1.8, 7.5, 8.2], [3.3, 7.2, 7.4]], 10, 0.38, years(0.14), [1, 1, 0]), L([[0.55, 2.4, 9.4], [0.65, 3.7, 9.4]], 5, 0.3, years(0.2), [0.3, 1, 0]), L([[MW + 0.35, MY - 0.6, LF - 1.5], [MW + 0.5, MY - 2.2, LF - 1.9]], 6, 0.42, years(0.26), [0.4, 1, 0]), L([[0.8, MY + 1.2, LF + 0.4], [0.9, MY + 0.7, LF + 0.4]], 3, 0.16, years(0.12), [0, 1, 1]), L([[1.7, MY + 1.1, LF + 0.1], [1.85, MY + 0.6, LF + 0.1]], 3, 0.16, years(0.12), [0, 1, 1])] : []),
  ]);
  const socket = egg(p(EX - 0.25, EY + 0.1 + 0.4 * (1 - old), EF + 2.5), [ER * 1.22, ER * (0.72 + 0.14 * old), 1.7], turn(0, 0.3, 0)), ridge = rod(p(0, F.brow[1] - 0.25, 8.3), p(4.9, F.brow[1] + 0.25, 6.6), 0.85 * F.brow[0], 0.95 * F.brow[0]), muzzle = egg(p(0, MY - 0.1, LF - 2.75), [MW * 1.08, 3.0, 2.65]), caruncle = egg(p(EX - Math.cos(0.6) * ER * 0.9, EY - 0.26, EF + ER * 0.5), [0.42, 0.3, 0.5]), room = egg(p(0, MY - 0.4, LF - 2.8), [MW * 0.83, 1.45, 1.7]), dimple = egg(p(3.3, MY + 2.1, LF - 2.8), [1.8, 1.8, 1.5]);

  // ───── scales: thick at temples and behind the cheekbones, single ones further in ─────
  const edgeT = F.edge; const edgeAt = (a: number) => { let i = 0; while (i < edgeT.length - 2 && a > edgeT[i + 1][0]) i++; const [a0, b0] = edgeT[i], [a1, b1] = edgeT[i + 1]; return mix(b0, b1, smooth(a0, a1, a)); };
  const hairIn: Sdf = (X, Y, Z) => { const x = X / K, y = (Y - EYE_Y) / K, z = Z / K; return y - edgeAt((Math.atan2(Math.abs(x), -(z + 0.4)) * 180) / Math.PI); };
  const SC = 0.78, where = (x: number, y: number, f: number) => { // a band behind the temples that reaches forward along the end of the brow and the cheekbone, and down the sides of the neck
    const a = (Math.atan2(x, f + 1.5) * 180) / Math.PI, a0 = 54 - 15 * bell(y - 4.0, 1.9) - 11 * bell(y + 1.9, 1.5) + 7 * bell(y + 6, 2.6) + 14 * (0.5 - F.scaly), side = smooth(a0 - 13, a0 + 13, a) * smooth(-9.6, -7.5, y), nk = smooth(-9.5, -12.5, y) * smooth(48, 92, a) * smooth(-18.5, -15, y) * 0.8; return Math.max(side, nk) * smooth(0.9, 0.1, y - edgeAt((Math.atan2(x, f - 0.4) * 180) / Math.PI)); };
  const scaleHere = (x: number, y: number, z: number) => { if (x < 2.2) return null; const f = -z, a = Math.atan2(x, f + 1.5), q = scaleAt(y / SC + 20, (a * 7.6) / (SC * 0.62)); const cy = (q.i + (q.j & 1 ? 0.5 : 0) - 20) * SC, ca = ((q.j + 0.7) * SC * 0.62) / 7.6, m = where(Math.sin(ca) * (x / Math.max(0.2, Math.sin(a))), cy, Math.cos(ca) * (f + 1.5) / Math.max(0.2, Math.cos(a) || 0.2) - 1.5); return m > 0.1 + 0.86 * q.r && gillAt(x, y, z) > 0.75 ? { q, m } : null; };
  const scaleRelief = (x: number, y: number, z: number) => { if (x < 2.2 || where(x, y, -z) <= 0) return 0; const h = scaleHere(x, y, z); return h ? -0.1 * scaleUp(h.q) : 0; };

  let shallow = false;
  function face(x: number, y: number, z: number) {
    const f = -z; let d = mass(x, y, z); if (y < 1) d = smin(d, neckF(x, y, z), 1.6); if (d > 6 || f < 3.5 || y < -13 || y > 9) return d;
    if (old > 0.3) d += 0.75 * old * bell(Math.hypot(x - KX - 0.1, (y + 5.6) * 0.8, f - 6), 2.0);
    d = smin(d, ridge(x, y, z), 1.5); d = smin(d, muzzle(x, y, z), 1.6); d = smax(d, -socket(x, y, z), 1.6); d = smin(d, nose(x, y, z), 1.1);
    const ex = x - EX, ey = y - EY, ef = f - EF, er = Math.sqrt(ex * ex + ey * ey + ef * ef); if (er < 5.2) { const a = Math.atan2(ex, ef), e = Math.asin(clamp(ey / (er || 1), -1, 1)), tp = top(a), lw = low(a), fold = bump(e - tp - 0.3, 0.16) * (0.17 + 0.06 * old) * smooth(1.3, 0.5, Math.abs(a)) * smooth(0.5, 1.5, x), lid = er - (ER + 0.3 + 0.1 * old /* or the fold would cut through the lid */ + 0.07 * bell(e - tp - 0.07, 0.1) * (e > 0 ? 1 : 0) + 0.05 * bell(e - lw + 0.06, 0.1) + 0.12 * old * bell(e - lw + 0.34, 0.16)); d = smin(d, lid, 1.1) + fold; const open = Math.max(e - tp, lw - e, (a - A1) * 0.6, (A0 - a) * 0.6) * er; d = smax(d, -Math.max(open, er - ER - 0.3 - 0.65 * smooth(A0, A0 + 0.5, a) * smooth(A1, A1 - 0.4, a), -(ef + 0.2)), 0.1); d = Math.max(d, -(er - ER - 0.02)); d = smin(d, caruncle(x, y, z), 0.15); }
    if (y < MY + 2.6 && y > MY - 4.6) { const ly = mouthY(x); d = smin(d, lips.up(x, y, z), 0.32); d = smin(d, lips.lo(x, y, z), 0.32); d += 0.2 * bump(y - MY + 1.95, 0.75) * smooth(2.6, 0.6, x) * smooth(7.3, 8.8, f); const gap = Math.max(Math.abs(y - ly) - gapAt(x) - 0.02 - 0.15 * smooth(LF - 0.3, LF - 1.3, f) * smooth(MW, MW - 1, x), x - MW, LF - 2.5 - f); d = smax(d, -Math.min(gap, room(x, y, z)), 0.07); }
    if (!shallow) d = smax(d, -hole(x, y, z), 0.2); d = smin(d, dimple(x, y, z), 2.0); return d + wrinkles(x, y, z);
  }
  /** Small bends that make the two halves of a face differ. */
  const lean = (x: number, y: number, f: number) => x + 0.16 * bell(y - NY, 2.2) * smooth(7.5, 10, f) - 0.08 * bell(y - MY, 2.5) * smooth(5, 8, f);
  const bare: Sdf = (x, y, z) => { const q = Math.abs(lean(x, y, -z)); return face(q, y - 0.04 * q * bell(y - MY, 1.6) * smooth(5, 8, -z), z); };
  const skinF: Sdf = (x, y, z) => { const d = bare(x, y, z); return Math.abs(d) > 0.9 ? d : d + scaleRelief(Math.abs(x), y, z) + 0.012 * (fbm(x * 2.2, y * 2.2, z * 2.2, 2) - 0.5); };
  const scale = (g: Sdf): Sdf => (x, y, z) => g(x / K, (y - EYE_Y) / K, z / K) * K;
  const skin = scale(skinF), hull: Sdf = scale((x, y, z) => { shallow = true; const d = bare(x, y, z); shallow = false; return d; });

  // ───── brows: single hairs on the ridge ─────
  const [BY, BW, BR, BL] = F.hairs, browT = (x: number) => (x - 1.2) / 4.2, browY = (x: number) => { const t = browT(x); return BY + BR * Math.sin(t * 2.2) - 0.55 * t * t; }, browW = (x: number) => { const t = browT(x); return BW * smooth(-0.1, 0.18, t) * (1 - 0.72 * sat(t) ** 1.6) * smooth(1.08, 0.9, t); };
  const brows = (() => { const S: Stroke[] = [], rnd = dice(5); for (let i = 0; i < 300; i++) { const sd = i % 2 ? 1 : -1, t = ((i >> 1) + rnd(0, 0.9)) / 150, x = mix(1.2, 5.2, t), r = rnd(-1, 0.75), y = browY(x) + r * browW(x) * 0.85, a = mix(1.3, -0.15, sat(t * 1.5)) + rnd(-0.28, 0.28) * (1 + old) - r * 0.25, l = rnd(0.6, 0.95) * (1 - 0.35 * t) * BL, lift = 0.01 + 0.18 * (BL - 1) * rnd(), on = (X: number, Y: number, up: number) => drape(bare, p(X * sd, Y, 13), [0, 0, 1], up); S.push({ p: [on(x, y, -0.03), on(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, lift), on(x + Math.cos(a - 0.4) * l, y + Math.sin(a - 0.4) * l * 0.85, lift - 0.03)], r: [0.04, 0.062, 0.015] }); } return strokes(S, 0.02).f; })();
  const lash = (() => { const S: Stroke[] = []; for (let i = 0; i < 15; i++) { const a = mix(A0 + 0.35, A1 - 0.02, i / 14), e = top(a) + 0.03, on = (r: number, da: number, de: number): V3 => p(EX + Math.sin(a + da) * Math.cos(e + de) * r, EY + Math.sin(e + de) * r, EF + Math.cos(a + da) * Math.cos(e + de) * r), o = (i / 14) * 0.16; S.push({ p: [on(ER + 0.22, 0, 0), on(ER + 0.5, o * 0.4, 0.02), on(ER + 0.68 + o, o, 0.1)], r: [0.05, 0.045, 0.02] }); } return strokes(S, 0.02).f; })();

  // ───── paint: slots skin, blush, hair, scale. Shade near 2 means: this place glows (see src/render/mer/surface.ts) ─────
  function paint(o: Paint, x: number, y: number, f: number) {
    const on = smooth(2, 6, f), lip = smooth(0.15, 0.02, Math.min(lips.up(x, y, -f), lips.lo(x, y, -f))) * smooth(MW - 0.1, MW - 0.7, x), fl = fbm(x * 0.9, y * 0.9, f * 0.9, 3);
    let r = 0.14 * fl + 0.24 * bell(Math.hypot(x - KX, (y - KY + 0.6) * 1.1), 2.0) * on + 0.36 * bell(Math.hypot(x, y - NY + 0.4, f - NF - 0.5), 1.5) + 0.12 * bell(y - CY, 1.4) * bell(x, 2) * on + 0.1 * bell(Math.hypot(x - EX, y - EY + 1.1), 1.3) * on;
    r += 0.35 * specks(x, y, f, 0.5, 0.45) * bell(Math.hypot(x - 2.4, (y + 2.0) * 1.2), 2.5) * on * (1 - old); r += 0.3 * old * specks(x, y, f, 1.1, 0.35) * on; r = Math.max(r, 0.7 * smooth(0.12, -0.02, caruncle(x, y, -f)));
    const inside = f < LF - 0.65 - 0.15 * x * x && y > MY - 2.3 && y < MY + 1.2 && x < MW - 0.3 && f > 4 ? 1 : 0; r = Math.max(r, lip * 0.62, inside); const g = gillAt(x, y, -f); r = Math.max(r, 0.6 * smooth(0.6, 0.1, g));
    let dark = 0; if (f > 5) { const wd = browW(x), e = wd > 0.02 ? Math.abs(y - browY(x)) / wd : 9; o.c = smooth(1.25, 0.5, e) * 0.75; const ex = x - EX, ey = y - EY, ef = f - EF, er = Math.hypot(ex, ey, ef); if (er < ER + 0.65 && ef > 0) { const a = Math.atan2(ex, ef), q = Math.asin(clamp(ey / er, -1, 1)), t = q - top(a), l = low(a) - q, sd = smooth(A0 + 0.02, A0 + 0.3, a) * smooth(A1 + 0.3, A1 - 0.02, a); dark = Math.max(0.95 * smooth(0.1, 0.02, t) * (t > -0.12 ? 1 : 0) * sd, 0.4 * smooth(0.07, 0.01, l) * (l > -0.1 ? 1 : 0) * sd); o.c = Math.max(o.c, dark); } }
    { const h = y - edgeAt((Math.atan2(x, f - 0.4) * 180) / Math.PI) + 0.5 * (noise(x * 2.2, y * 2.2, f * 2.2) - 0.5); const ang = Math.atan2(x, f - 0.4), streak = smooth(0.3, 0.62, noise(ang * 26, y * 0.5 + f * 0.25, 3)); o.c = Math.max(o.c, 0.9 * smooth(-0.3, 0.5, h) * mix(1, 0.35 + 0.65 * streak, smooth(0.5, 1, old))); } // thin, and streaky, on old heads
    // the scalp is dark where hair grows
    if (F.stubble) { const b = smooth(MY + 2.2, MY + 0.2, y) * smooth(-13.5, -12, y) * smooth(0.5, 2.5, f) * (1 - lip) * smooth(MW - 1.0, MW + 0.6, x * 0.6 + Math.max(0, MY - 1.1 - y) * 2); o.c = Math.max(o.c, b * F.stubble); }
    const nostril = smooth(0.22, 0.0, hole(x, y, -f)); r = Math.max(r, 0.8 * nostril);
    o.shade = (0.96 + 0.12 * (fl - 0.5)) * (1 - 0.28 * o.deep); o.gloss = 0.4 + 0.3 * bell(x, 1.5) * on * (y > MY + 2 ? 1 : 0) + 0.14 * bell(Math.hypot(x - KX, y - KY), 1.6) * on + lip * 0.3;
    if (o.c < 0.5) { const s = scaleHere(x, y, -f), m = s ? 1 : 0; if (s) { o.d = (0.55 + 0.45 * s.m) * smooth(0, 0.12, s.q.e); o.shade *= (0.78 + 0.34 * s.q.t) * (0.84 + 0.34 * s.q.r); o.gloss = 0.7; } void m; }
    o.c *= 1 - o.d; o.b = sat(r) * (1 - o.c - o.d); if (inside) o.shade = 0.35; o.shade *= 1 - 0.8 * nostril; o.shade *= 1 - 0.5 * smooth(gapAt(x) + 0.16, gapAt(x), Math.abs(y - mouthY(x))) * smooth(MW + 0.25, MW - 0.1, x) * smooth(7, 8, f); o.shade *= 1 - 0.32 * smooth(0.3, 0.06, g); if (dark > 0.3) o.shade *= 0.55; if (nostril > 0.3) o.gloss = 0; o.gloss *= 1 - 0.8 * o.c;
    if (f > 1) for (const [mx, my, mr] of F.marks) { const q = Math.hypot(x - mx, y - my); if (q < mr * 1.5) { const gl = smooth(mr * 1.25, mr * 0.55, q); o.shade = mix(o.shade, 1.98, gl); } }
  }

  // ───── movement ─────
  const bind = (X: number, Y: number, Z: number): [number, number, number] => {
    const x = Math.abs(X / K), y = (Y - EYE_Y) / K, f = -Z / K, ex = x - EX, ey = y - EY, ef = f - EF, er = Math.hypot(ex, ey, ef);
    if (er < ER + 1.1 + 0.3 * old && ef > -0.3) { const a = clamp(Math.atan2(ex, ef), A0, A1), e = Math.asin(clamp(ey / er, -1, 1)), tp = top(a), w2 = sat((tp - low(a)) / (blink * Math.cos(a))) * smooth(tp + 0.55, tp + 0.1, e) * (e > tp - 0.1 ? 1 : 0) * smooth(ER + 1.1 + 0.3 * old, ER + 0.62 + 0.3 * old, er); if (w2 > 0.01) return [B.head, B.lid, w2]; }
    const b = bell(y - BY - 0.6, 1.7) * smooth(1.2, 2.6, y) * smooth(4.5, 7, f) * smooth(6.6, 4.6, x); if (b > 0.02) return [B.head, B.brow, b];
    const ly = mouthY(x), g = x < MW ? Math.sqrt(1 - (x / MW) ** 2) : smooth(MW, MW + 2.5, x), s = mix(0.04, 3, smooth(MW - 0.5, MW + 2.6, x)), j = smooth(ly + s, ly - s, y + 0.02) * smooth(-0.5, 4.5, f) * smooth(CY - 3.2, CY - 0.8, y - f * 0.05) * mix(1, g, bell(y - ly + 0.2, 0.9)); if (j > 0.01) return [B.head, B.jaw, j];
    return [B.head, B.chest, smooth(-10, -18.5, y - f * 0.12)];
  };
  const smile = (X: number, Y: number, Z: number): V3 => { const s = X < 0 ? -1 : 1, x = Math.abs(X / K), y = (Y - EYE_Y) / K, f = -Z / K; if (f < 3 || y < -11) return [0, 0, 0]; const c = bell(Math.hypot(x - MW - 0.1, (y - MY - 0.6) * 0.9, (f - LF + 1.4) * 0.7), 1.9), k = bell(Math.hypot(x - 3.9, (y - KY + 0.3) * 1.1, (f - 8) * 0.6), 1.9), m = bell(y - MY, 1.3) * smooth(MW - 0.4, 0, x) * smooth(7, 8.5, f), u = smooth(-0.1, 0.15, y - mouthY(x)) * bell(y - mouthY(x) - 0.4, 1.5) * smooth(MW, 0.4, x) * smooth(7, 8.5, f), q = bell(Math.hypot(x - EX, (y - EY + ER * 0.9) * 1.2), 1.7) * smooth(6, 7.5, f); return [s * (0.6 * c + 0.1 * k), 0.7 * c + 0.4 * k - 0.1 * m + 0.42 * u + 0.2 * q, 0.34 * c - 0.3 * k + 0.1 * m]; };
  const worry = (X: number, Y: number, Z: number): V3 => { const s = X < 0 ? -1 : 1, x = Math.abs(X / K), y = (Y - EYE_Y) / K, f = -Z / K; if (f < 4 || y < 1.1) return [0, 0, 0]; const a = bell(Math.hypot(x - 1.5, (y - BY) * 0.8), 1.5) * smooth(1.1, 2.2, y), o = bell(Math.hypot(x - 4.6, y - BY - 0.4), 1.5) * smooth(1.4, 2.4, y); return [-s * 0.16 * a, 0.66 * a - 0.32 * o, 0]; };

  // ───── parts ─────
  const neckZone = (_x: number, y: number, z: number) => y < 153.5 - Math.max(0, z + 1) * 0.1, back = (_x: number, _y: number, z: number) => z > 1.5;
  const charts: Chart[] = [around([0, 160, 1], 9.5, 180, { where: (x, y, z) => !neckZone(x, y, z) && !back(x, y, z) }), around([0, 160, 1], 9.5, 0, { scale: 0.3, where: (x, y, z) => back(x, y, z) && !neckZone(x, y, z) }), flat([0, 1, 0.1], [0, 0, -1], { scale: 0.3, where: (_, y) => y > 170 }), around([0, 150, 2], 7, 180, { scale: 0.55, where: (x, y, z) => neckZone(x, y, z) || y < 153 }), flat([0, -1, -0.25], [0, 0, -1], { scale: 0.5, where: (_, y) => y < 158 && y > 148 }), flat([0, -0.8, -0.6], [0, 0.6, -0.8], { bias: 0.1, where: (x, y, z) => Math.abs(x) < NW * 2.2 && y < EYE_Y + (NY - 0.25) * K && y > EYE_Y + (NY - 2.4) * K && z < -(NF - 1.9) * K })];
  const headPart = (): Part => ({
    name: `mer.head.${F.name}`, hull, lo: [-18, 128, -15], hi: [18, 181, 13], cell: 0.14, tris: [3000, 860, 250], texel: 9.2, slots: ['skin', 'blush', 'hair', 'scale'], charts, bind, morphs: [smile, worry], keep: (x, y) => y > (Math.abs(x) < 8 ? 130.5 : 141.5), under: Object.fromEntries(['ondri', 'kessrin', 'sellin', 'pim'].map((n) => [`mer.wear.${n}`, (_x: number, y: number, z: number) => Math.min(y - 146.5, n === 'kessrin' && z > 2 ? y - 149.5 : 99)])), // everybody is dressed up to the throat
   
    layers: [{ f: skin, paint: (o, X, Y, Z) => paint(o, Math.abs(X / K), (Y - EYE_Y) / K, -Z / K) }, { f: scale(brows), paint: (o) => { o.c = 1; o.shade = 0.9; } }, { f: scale((x, y, z) => lash(Math.abs(x), y, z)), paint: (o) => { o.c = 1; o.shade = 0.35; } }],
    focus: (X, Y, Z) => { const x = Math.abs(X / K), y = (Y - EYE_Y) / K, f = -Z / K; return hairIn(X, Y, Z) > 1 ? 0.2 : y < -13.5 ? 0.35 : f < 2 ? 0.5 : 1 + 2.0 * bell(Math.hypot(x - EX, y - EY), 2.1) + 1.2 * bell(Math.hypot(x * 0.6, y - MY), 2) + 1.5 * bell(Math.hypot(x - MW, y - MY), 0.9) + 0.5 * bell(Math.hypot(x, y - NY, f - NF), 2); },
  });
  const arc: Sdf = (x, y, z) => { const c = LF - 5.1, a = Math.atan2(Math.abs(x), -z - c), r = Math.hypot(x * 0.92, -z - c), g = Math.abs(((a * 4.1 + 0.5) % 1) - 0.5) * 2; return smax(smax(Math.abs(r - 4.15) - 0.22, Math.abs(y - MY - 0.68 - 0.04 * x * x) - 0.54 + 0.1 * g ** 3, 0.18), a - 1.0, 0.1) + 0.07 * smooth(0.8, 1, g); }, lowArc: Sdf = (x, y, z) => smin(egg(p(0, MY - 1.6, LF - 3.1), [1.9, 0.5, 2.0])(x, y, z), smax(arc(x, y + 1.98, z - 0.25), y - MY + 0.95, 0.1), 0.1);
  const teeth = (): Part => ({ name: `mer.teeth.${F.name}`, lo: [-5, EYE_Y + (MY - 3) * K, -11], hi: [5, EYE_Y + (MY + 2) * K, -3], cell: 0.1, tris: [200, 60, 12], texel: 4, slots: ['white', 'blush', 'dark', 'dark'], charts: [flat([0, 0, -1], [0, 1, 0]), flat([0, 1, 0], [0, 0, -1]), flat([0, -1, 0], [0, 0, 1])], near: [skin], keep: (_x, _y, z) => z < -(LF - 4.5) * K, bind: (_x, y) => [B.head, B.jaw, y < EYE_Y + (MY - 0.7) * K ? 1 : 0],
    layers: [{ f: scale(arc), paint: (o, X) => { o.shade = 0.66 * (1 - 0.6 * smooth(1.2, 3.4, Math.abs(X))); /* in the shadow of the lips, or they shine like a strip of paper */ o.gloss = 0.4; } }, { f: scale(lowArc), paint: (o, X, Y, Z) => { const t = arc(X / K, (Y - EYE_Y) / K + 1.98, Z / K - 0.25) < 0.1; o.b = t ? 0 : 1; o.shade = 0.78; o.gloss = 0.5; } }] });
  const eyes = (): Part => { const b = ball(p(EX, EY, EF), ER - 0.03), cornea = ball(p(EX, EY, EF + 0.5), ER - 0.42), f = scale((x, y, z) => { const q = Math.abs(x); return smin(b(q, y, z), cornea(q, y, z), 0.15); }), wide = 0.76; /* the iris is larger than that of a sailor: it fills the whole eye in the dark */
    return { name: `mer.eye.${F.name}`, kind: 1, uv: (X, Y) => [((Math.abs(X) / K - EX) / ER) * 0.5 * wide + 0.5, (((Y - EYE_Y) / K - EY) / ER) * 0.5 * wide + 0.5], lo: [-7.5, EYE_Y - 5, -12], hi: [7.5, EYE_Y + 5, -3], cell: 0.14, tris: [280, 110, 40], texel: 0, slots: ['white', 'iris', 'dark', 'dark'], charts: [], keep: (_x, _y, z) => z < -EF * K + 0.3, bind: (x) => [x < 0 ? B.eyeL : B.eyeR, B.head, 0], near: [skin], layers: [{ f, paint: (o, X, Y) => { const r = (Math.hypot(Math.abs(X / K) - EX, (Y - EYE_Y) / K - EY) / ER) * wide; o.b = r < 0.47 ? 1 : 0; if (r < 0.22) { o.b = 0; o.c = 1; } } }] }; };
  void roll; void add; void cross; void dot; void mul; void sub; void unit;
  return { F, skin, hull, neck: scale((x, y, z) => neckF(Math.abs(x), y, z)), inHair: hairIn, top, low, blink, mouthY, part: headPart, eyes, teeth, scale, scaly: (X, Y, Z) => where(Math.abs(X / K), (Y - EYE_Y) / K, -Z / K) };
}
