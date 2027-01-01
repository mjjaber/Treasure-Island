import { bell, bump, clamp, fbm, mix, noise, sat, smooth, table, V3 } from '../../kit';
import { Piece, sheets } from '../../grid';
import type { Part } from '../../part';
import { scaleAt, scaleUp, roll } from './scales';
import { MB, TAIL_Y } from '../../../../src/render/mer/bones';

/** The tail, straight down in the modelling pose: [y, half width, half depth, middle z]. */
const ROWS = table([[-80, 2.5, 1.5, 0.2], [-74, 2.75, 1.9, 0.2], [-66, 3.1, 3.3, 0.1], [-50, 4.4, 4.9, 0], [-30, 6.0, 6.3, 0.2], [-10, 7.7, 7.7, 0.5], [10, 9.5, 9.2, 0.5], [30, 11.6, 10.7, 0], [50, 13.7, 12.0, -0.5], [66, 15.6, 12.9, -0.3], [80, 16.9, 13.2, 0.4], [90, 16.8, 12.7, 0.8], [98, 15.2, 11.2, 0.8]]);
export const TAIL_TOP = 98, TAIL_END = -76;
/** v = 0 at the top .. 1 at the end. Slower where the tail is thin, so scales keep their shape. */
const YS = (() => { const n = 400, y = [TAIL_TOP]; for (let i = 0; i < n; i++) y.push(y[i] - (0.5 + 0.5 * (ROWS(y[i], 1) / 16))); const k = (TAIL_TOP - TAIL_END) / (TAIL_TOP - y[n]); return y.map((q) => TAIL_TOP - (TAIL_TOP - q) * k); })();
const yAt = (v: number) => { const t = clamp(v, 0, 1) * 400, i = Math.min(399, Math.floor(t)); return mix(YS[i], YS[i + 1], t - i); };
/** Point on the right half of the tail. u: 0 = front (belly) .. 1 = back. */
export const tailAt = (u: number, y: number, side = 1, out = 0): V3 => { const a = u * Math.PI, e = 1 + 0.05 * Math.sin(a * 2) ** 2; return [side * Math.sin(a) * (ROWS(y, 1) + out) * e, y, ROWS(y, 3) - Math.cos(a) * (ROWS(y, 2) + out) * (1 + 0.07 * bell(u - 1, 0.18) * smooth(70, 20, y))]; };
/** Bones along the tail: a place hangs on the two nearest ones. */
export const tailBind = (y: number): [number, number, number] => { const H = [90, ...TAIL_Y.map((q) => q * 100)], bone = [0, ...MB.tail]; let i = 0; while (i < H.length - 2 && y < H[i + 1]) i++; const mid = H[i + 1], span = i ? H[i] - mid : 12; if (y > mid) return [bone[i], bone[i + 1], 0.5 * smooth(mid + span * 0.62, mid, y)]; const n = H[i + 2] ?? mid - 20; return [bone[i], bone[i + 1], 0.5 + 0.5 * smooth(mid, mid - (mid - n) * 0.62, y)]; };

// ───── the skin of scales ─────
const ACROSS = 10, NR = 104;
/** Where broad belly plates give way to scales. */
const plates = (u: number, v: number) => smooth(0.2, 0.13, u + 0.02 * noise(v * 40, 1, 2)) * smooth(0.02, 0.1, v);
const up = (s: number, t: number) => { const k = mix(0.42, 0.16, t), q = scaleAt(s * ACROSS + 0.5, t * NR), sc = scaleUp(q) * (0.8 + 0.4 * q.r), pl = plates(s, t), r = (t * NR) / 2.2 + 0.5 * bump(s, 0.2) * 1.2, f = r - Math.floor(r), plate = (0.35 + 0.65 * smooth(0, 0.75, f)) * smooth(1, 0.9, f) + 0.1 * bump(s, 0.03); return k * mix(sc, plate * 0.85, pl); };
/** Dark rosettes along the back, thinning out towards the belly. */
const spots = (s: number, t: number) => { const n = fbm(s * 3.2 + 7, t * 15, 3.3, 3), b = 0.5 + 0.5 * Math.sin(t * 46 + 3 * Math.sin(s * 5) + 5 * n); return smooth(0.45, 0.75, n * 0.7 + 0.55 * b * smooth(0.25, 0.8, s)) * smooth(0.25, 0.6, s); };
export const tail = (): Part => sheets('mer.tail', ['scale', 'belly', 'dapple', 'rim'], {
  pics: [{ w: 208, h: 992, of: 0, up, paint: (o, s, t) => {
    const q = scaleAt(s * ACROSS + 0.5, t * NR), i = q.i + (q.j & 1 ? 0.5 : 0) - 0.5, cs = i / ACROSS, ct = (q.j + 0.7) / NR, pl = plates(s, t), r = roll(q.i * 3 + 1, q.j * 5), at = (x: number) => mix(x, r - 0.5, 0);
    o.b = Math.max(pl, smooth(0.5, 0.14, cs + 0.22 * (q.r - 0.5)) * 0.85); o.c = (1 - o.b) * clamp(spots(cs, ct) + 0.35 * (r - 0.5), 0, 1); void at;
    o.shade = mix((0.66 + 0.5 * q.t) * (0.84 + 0.34 * q.r), 0.86 + 0.22 * ((t * NR) / 2.2 % 1), pl) * (1 - 0.45 * o.deep) * (1 + 0.2 * o.edge); o.gloss = 0.55 + 0.3 * q.t; o.d = 0.4 * smooth(0.5, 1, t) ** 2 * (1 - o.b) * q.t; o.c *= 1 - o.d;
    // a row of lights along the flank, every fourth scale
    if (Math.abs(cs - 0.52) < 0.03 && q.j % 6 === 2 && t > 0.06) { const e = Math.hypot(q.s * 1.1, (q.t - 0.55) * 2.0); o.shade = mix(o.shade, 1.98, smooth(0.62, 0.3, e)); } } }],
  pieces: [1, -1].map((sd): Piece => ({ nu: 8, nv: 44, mid: [2, 2], far: [4, 4], pic: 0, flip: sd < 0, at: (u, v) => tailAt(u, yAt(v), sd), bind: (_u, v) => tailBind(yAt(v)), ao: (_u, v) => 0.55 + 0.45 * smooth(0.03, 0.14, v) })),
}, {});
void sat;
