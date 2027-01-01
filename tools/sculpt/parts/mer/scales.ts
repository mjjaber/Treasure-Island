import { bump, sat, smooth } from '../../kit';

/** Repeatable random number 0..1 for a pair of whole numbers. */
export const roll = (i: number, j: number) => { let h = Math.imul(i + 4096, 374761393) ^ Math.imul(j + 4096, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/** One scale: which (column, row), how far from its hidden root (0) to its free rim (1), sideways -1..1, distance to the rim in rows, a random number of its own. */
export interface Scale { i: number; j: number; t: number; s: number; e: number; r: number; }
const S: Scale = { i: 0, j: 0, t: 0, s: 0, e: 0, r: 0 };
/**
 * Overlapping scales on a flat sheet. u counts scales across, v counts rows towards the free rims (towards the tail).
 * The front scale always lies on top of the one behind it. The result is reused by the next call.
 */
export function scaleAt(u: number, v: number): Scale {
  for (let j = Math.floor(v - 1.25), k = 0; k < 4; j++, k++) {
    const shift = j & 1 ? 0.5 : 0, i = Math.round(u - shift), d = (u - shift - i) / 0.56, rim = j + 0.3 + 0.92 * Math.sqrt(Math.max(0, 1 - d * d)), e = rim - v;
    if (e >= 0) { S.i = i; S.j = j; S.t = sat(1 - e / 1.22); S.s = d; S.e = e; S.r = roll(i * 2 + (j & 1), j); return S; }
  }
  S.t = 0; S.e = 1; return S;
}
/** Height of a scale (0..1): low at the root, highest just before the rim, with a keel along the middle. */
export const scaleUp = (q: Scale) => (0.25 + 0.75 * smooth(0, 0.8, q.t)) * smooth(0, 0.16, q.e + 0.02) + 0.14 * bump(q.s, 0.3) * smooth(0.1, 0.5, q.t);
