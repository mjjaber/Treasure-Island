import type * as THREE from 'three';
import { hand } from './hand';
import { loop, Look, OUTFITS, SKINS } from './sailor';
import { Bind, Ring, Sculpt, tone, V3 } from './sculpt';

/**
 * The two arms seen in first person: one mesh, nine bones a side, every finger can bend. Modelled hanging down with the
 * wrist at the origin of its side, so each bone only needs to be shifted back by its pivot.
 */
export const AB = { upper: 0, fore: 1, hand: 2, fing: 3, tip: 4, index: 5, indexTip: 6, thumb: 7, thumbTip: 8, n: 9 } as const;
export const UPPER = 0.3, FORE = 0.27, HK = 1.12;
/** Pivots of the finger bones, towards the palm side (x), from the wrist. */
export const PIVOT: V3[] = [[0, FORE + UPPER, 0], [0, FORE, 0], [0, 0, 0], [0, -0.084 * HK, 0], [0.017 * HK, -0.121 * HK, 0], [0, -0.084 * HK, -0.039 * HK], [0.016 * HK, -0.117 * HK, -0.038 * HK], [0.012 * HK, -0.026 * HK, -0.046 * HK], [0.022 * HK, -0.06 * HK, -0.068 * HK]];
const BRASS = 0xdca548, LEATHER = 0x74482c, CL = 14;

/** share: of the corners around every limb; the lowest quality level makes do with fewer. */
export function armsGeo(l: Look, share = 1): THREE.BufferGeometry {
  const g = new Sculpt(share), m = (v: number, n: number) => ((v % n) + n) % n, o = OUTFITS[m(l[1], 8)], skin = SKINS[m(l[0], 6)], fat = [0, 1, -0.45][m(l[5], 3)], k = 1 + (fat > 0 ? 0.1 : fat * 0.16), coat = o.cut !== 'vest';
  for (const s of [-1, 1]) {
    const b = (s > 0 ? AB.n : 0), fo: Bind = [b + AB.fore, b + AB.fore, 0], el = (w: number): Bind => [b + AB.upper, b + AB.fore, w], wr = (w: number): Bind => [b + AB.fore, b + AB.hand, w], R = (y: number, r: number, bd: Bind, rz = r, col?: number): Ring => ({ y, x: r * k, z: rz * k, b: bd, col });
    hand(g, s, 0, 0, 0, HK, skin, { hand: b + AB.hand, fing: b + AB.fing, tip: b + AB.tip, index: b + AB.index, indexTip: b + AB.indexTip, thumb: b + AB.thumb, thumbTip: b + AB.thumbTip }, true);
    // wrist and forearm
    g.mat('plain', 1, 'skin').color(skin).loft([R(-0.034, 0.026, wr(1), 0.04), R(-0.012, 0.031, wr(0.95), 0.0375), R(0.016, 0.0335, wr(0.55), 0.035), R(0.045, 0.036, wr(0.12), 0.034), R(0.1, 0.045, fo, 0.043), R(0.17, 0.053, fo, 0.05), ...(coat ? [] : [R(0.225, 0.052, el(0.9), 0.05), R(0.27, 0.05, el(0.5), 0.05)])], 14);
    if (coat) {
      const sl = o.main; g.mat('cloth', CL).color(sl).loft([R(0.1, 0.062, fo), R(0.16, 0.066, fo, 0.064), R(0.205, 0.067, el(0.98)), R(0.235, 0.071, el(0.86), 0.075), R(0.255, 0.075, el(0.68), 0.082), R(0.27, 0.077, el(0.5), 0.085), R(0.286, 0.076, el(0.32), 0.082), R(0.306, 0.073, el(0.14), 0.075), R(0.345, 0.07, el(0.02)), R(0.58, 0.078, el(0)), R(1.15, 0.078, el(0))], 14);
      // shirt frill, then the big turned-back cuff with piping and buttons
      g.bone(b + AB.fore).mat('cloth', CL).color(o.shirt); const fr = (a: number, v: number): V3 => { const r = (0.039 + v * 0.021 + 0.0055 * v * Math.cos(a * 9)) * k; return [Math.sin(a) * r, 0.056 - v * 0.034 + 0.004 * v * Math.cos(a * 9 + 1), -Math.cos(a) * r]; }; g.shell(fr, 46, 2, { flip: true, col: (_, v) => tone(o.shirt, 0.82 + 0.2 * v) }); g.shell((a, v) => { const p = fr(a, v); return [p[0] * 0.965, p[1] + 0.003, p[2] * 0.965]; }, 46, 2, { flip: false, col: () => tone(o.shirt, 0.7) });
      const cc = o.cut === 'coat' ? tone(o.lining, o.lining === 0xb8402f ? 1 : 0.9) : tone(o.main, 1.14); g.mat('cloth', CL).color(cc).loft([R(0.05, 0.05, fo), R(0.045, 0.062, fo), R(0.048, 0.068, fo), R(0.095, 0.0735, fo), R(0.14, 0.0805, fo), R(0.145, 0.079, fo), R(0.142, 0.062, fo)], 18); g.mat('cloth', 12).color(o.trim); for (const [y, r] of [[0.142, 0.0805], [0.047, 0.0665]]) g.tube(loop((a) => [Math.sin(a) * r * k, y, -Math.cos(a) * r * k], 26), [0.0042], 5, { loop: true });
      g.mat('metal', 0.5).color(BRASS); for (let i = 0; i < 3; i++) { const a = s * (1.05 + i * 0.34), y = 0.112 - i * 0.004, r = 0.0765 * k, n: V3 = [Math.sin(a), -0.12, -Math.cos(a)]; g.stud([n[0] * r, y, n[2] * r], n, 0.0092, 0.0055, 9); g.stud([n[0] * (r + 0.004), y - 0.0005, n[2] * (r + 0.004)], n, 0.0052, 0.0035, 7); }
    } else {
      // rolled shirt sleeve above the elbow
      g.mat('cloth', CL, o.stripe || 'none').color(tone(o.shirt, 0.86)).loft([R(0.238, 0.057, el(0.72)), R(0.262, 0.071, el(0.5), 0.073), R(0.3, 0.074, el(0.15)), R(0.58, 0.08, el(0)), R(1.15, 0.08, el(0))], 14); g.color(tone(o.shirt, 0.82)); for (const [y, r, w] of [[0.246, 0.064, 0.68], [0.262, 0.068, 0.52]]) g.tube(loop((a) => [Math.sin(a) * r * k, y + 0.003 * Math.sin(a * 2 + y * 90), -Math.cos(a) * r * k], 18), [[0.0085, 0.013]], 6, { loop: true, up: [0, 1, 0], bind: () => el(w) });
      g.bone(b + AB.fore); if (s > 0 || l[0] % 2 === 0) { // laced leather bracer
        g.mat('plain', 1, 'leather').color(tone(LEATHER, 0.95)).loft([R(0.03, 0.036, fo, 0.035), R(0.03, 0.041, fo, 0.04), R(0.09, 0.0475, fo, 0.0455), R(0.125, 0.053, fo, 0.05), R(0.126, 0.047, fo, 0.045)], 16); g.color(tone(LEATHER, 0.72)); for (const [y, r] of [[0.034, 0.0415], [0.122, 0.0528]]) g.tube(loop((a) => [Math.sin(a) * r * k, y, -Math.cos(a) * r * k * 0.96], 20), [0.0032], 4, { loop: true }); g.mat('thatch', 9).color(0xd8b884); for (let i = 0; i < 4; i++) { const y = 0.045 + i * 0.019, r = (0.0425 + i * 0.0026) * k, p = (a: number, dy: number): V3 => [s * Math.sin(a) * r, y + dy, -Math.cos(a) * r]; g.tube([p(1.35, 0), p(1.55, 0.008), p(1.8, 0.017)], [0.0021], 4).tube([p(1.8, 0), p(1.6, 0.008), p(1.35, 0.017)], [0.0021], 4); } g.mat('metal', 0.5).color(BRASS).stud([s * 0.0345 * k, 0.079, -0.0295 * k], [s * 0.75, 0, -0.66], 0.0095, 0.004, 9);
      } else { g.mat('thatch', 9).color(0xc0503c); for (let i = 0; i < 2; i++) g.tube(loop((a) => [Math.sin(a) * (0.0375 + i * 0.0012) * k, 0.034 + i * 0.009 + 0.002 * Math.sin(a * 2), -Math.cos(a) * 0.0365 * k], 18), [0.0042], 5, { loop: true }); g.mat('plain').color(0x58d8c0).ball(s * 0.041 * k, 0.038, 0, 0.0062, 0.0062, 0.0062, 7); } // or a friendship band
    }
  }
  return g.build(true);
}
