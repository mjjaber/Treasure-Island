import { loop } from '../sailor';
import { mixHex, Sculpt, tone, V3 } from '../sculpt';
import { smooth, TAU } from '../../core/math';

/**
 * Things the people of the havens have in their hands. Same rules as goods.ts: gripped at the origin, pointing along -Z, the
 * knuckles towards -Y; what is held in both hands is centred between the palms, upright and facing -Z (see GRIPS in items.ts).
 */
const STRAW = 0xc8a25c, TWINE = 0xd9c69a, ASH = 0xb88a58;
const line = (a: V3, b: V3, n: number, sag = 0): V3[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * Math.sin(t * Math.PI), a[2] + (b[2] - a[2]) * t]; });
const wob = (i: number, k: number) => Math.sin(i * 12.9898 + k * 78.233) * 0.5 + Math.sin(i * 3.7 + k * 1.3) * 0.5;

function broom(g: Sculpt) {
  g.mat('wood', 5).color(ASH).tube([[0, 0, 0.16], [0.002, 0.001, 0], [-0.002, 0, -0.45], [0, 0, -0.86]], [0.0125, 0.0135, 0.0135, 0.013], 8); g.mat('thatch', 5);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU * 3, r = i < 9 ? 0.012 : i < 17 ? 0.02 : 0.028, c = Math.cos(a), s = Math.sin(a), k = 1 + 0.25 * wob(i, 2); g.color(mixHex(STRAW, i % 3 ? 0xa07c40 : 0xe2c684, 0.5 + 0.4 * wob(i, 1))).tube([[c * r * 0.7, s * r * 0.7, -0.8], [c * r, s * r, -0.88], [c * (r * 2.1 + 0.02), s * r * 1.1, -1.05], [c * (r * 2.9 + 0.035) * k, s * r * 1.3, -1.2 - 0.02 * wob(i, 3)]], [0.007, 0.0065, 0.005, 0.0022], 4); }
  g.mat('cloth', 5).color(0x9c4a34); for (const z of [-0.84, -0.9]) g.tube(loop((a) => [Math.cos(a) * 0.032, Math.sin(a) * 0.032, z + 0.004 * Math.sin(a * 3)], 12), [0.005], 5, { loop: true });
}
/** A lap full of net: meshes of twine hanging from the hands over the knees, with corks along one edge, and the needle. */
function netting(g: Sculpt) {
  const W = 0.44, at = (u: number, v: number): V3 => { const x = (u - 0.5) * W * (1 + 0.7 * v), fold = 0.018 * Math.sin(u * 17 + v * 3) * smooth(0, 0.3, v); return [x, -0.01 - 0.05 * Math.sin(u * Math.PI) * (1 - v) - 0.2 * smooth(0, 0.45, v) - 0.24 * smooth(0.55, 1, v) + fold, 0.02 - 0.24 * smooth(0.05, 0.75, v) + 0.03 * smooth(0.7, 1, v) - fold]; };
  g.mat('thatch', 8); const N = g.q < 1 ? 7 : 11, M = g.q < 1 ? 5 : 8; for (let i = 0; i <= N; i++) for (const d of [-1, 1]) { const P: V3[] = []; for (let j = 0; j <= M; j++) { const u = (i + d * (j % 2 ? 0.5 : 0) + 0.0) / N; if (u < 0 || u > 1) continue; P.push(at(u, j / M)); } if (P.length > 2) g.color(d > 0 ? TWINE : 0xb9a77c).tube(P, [0.0026], 3); }
  g.color(0xe6d6ac).tube(Array.from({ length: 13 }, (_, i) => at(i / 12, 0)), [0.0055], 5); g.mat('wood', 5); for (let i = 1; i < 6; i++) { const p = at(i / 6, 1); g.color(i % 2 ? 0xb5713c : 0x9a5a30).ball(p[0], p[1] - 0.01, p[2], 0.026, 0.02, 0.02, 7); }
  g.color(0xe8d9b4).push(W * 0.46, 0.02, -0.03, 0.5, 0.5).box(0, 0, 0, 0.016, 0.005, 0.15, 0.002).pop();
}
/** Two needles and the start of something long and striped. */
function knitting(g: Sculpt) {
  for (const s of [-1, 1]) g.mat('wood', 6).color(0xe0c9a0).tube([[s * 0.085, -0.02, 0.05], [s * 0.01, 0.015, -0.07], [-s * 0.05, 0.035, -0.13]], [0.0035, 0.0035, 0.0012], 5).color(0xb8402e).ball(s * 0.087, -0.021, 0.053, 0.008, 0.008, 0.008, 6);
  const L = 0.46, at = (u: number, v: number): V3 => { const x = (u - 0.5) * 0.15 * (1 + 0.06 * Math.sin(v * 9)), a = smooth(0.25, 0.6, v); return [x, 0.0 - L * 0.5 * smooth(0, 0.5, v) - L * 0.35 * smooth(0.6, 1, v) + 0.006 * Math.cos(u * TAU * 7), -0.045 - 0.16 * a + 0.05 * smooth(0.7, 1, v)]; };
  g.mat('cloth', 3).color(0xffffff).patch(at, 14, 22, { thick: 0.008, flip: true, col: (_, v) => [0x3f6f86, 0xe6d8b8, 0xb8523a][Math.floor(v * 11) % 3] }); g.color(0x3f6f86).tube([[0.07, -0.005, -0.04], [0.1, -0.1, -0.03], [0.14, -0.22, -0.1], [0.16, -0.28, -0.12]], [0.0025], 4).ball(0.17, -0.27, -0.13, 0.045, 0.043, 0.045, 10); for (let i = 0; i < 5; i++) g.color(i % 2 ? 0x527f96 : 0x356076).push(0.17, -0.27, -0.13, i * 0.7, 0.4 + i * 0.5).tube(loop((a) => [Math.cos(a) * 0.046, 0.01, Math.sin(a) * 0.046], 12), [0.003], 4, { loop: true }).pop();
}
function plane(g: Sculpt) {
  g.mat('wood', 5).color(0xb07a44).box(0, -0.07, 0, 0.3, 0.05, 0.06, 0.006); g.color(0x7c4c2a).push(0.085, -0.02, 0, 0, 0, -0.25).box(0, 0, 0, 0.03, 0.085, 0.026, 0.009).pop().ball(-0.1, -0.025, 0, 0.02, 0.024, 0.02, 8); g.mat('metal', 0.25).color(0xaab2b8).push(-0.005, -0.025, 0, 0, 0, -0.75).box(0, 0, 0, 0.006, 0.1, 0.044, 0.001).pop(); g.mat('wood', 5).color(0xd2a268);
  for (let i = 0; i < 4; i++) { const P: V3[] = [], r0 = 0.018 + 0.006 * wob(i, 4); for (let j = 0; j <= 9; j++) { const a = j * 0.85, r = r0 * (1 - j * 0.05); P.push([-0.02 - 0.028 * i + Math.cos(a) * r, -0.018 + 0.022 * i * (i % 2 ? 0.4 : 1) + Math.sin(a) * r, (i - 1.5) * 0.016 + j * 0.0015]); } g.color(mixHex(0xe6c08a, 0xc89858, i / 4)).tube(P, [[0.0012, 0.009]], 4, { up: [0, 0, 1] }); } // shavings curl out of its mouth
}
/** A tankard and the cloth that is never quite clean. */
function tankard(g: Sculpt) {
  g.mat('metal', 0.4).color(0xa9b2b4).turn([[0, -0.065, 1], [0.052, -0.065, 1], [0.054, -0.055], [0.047, -0.045], [0.045, 0.04], [0.049, 0.055, 1], [0.045, 0.056, 1], [0.041, 0.04], [0.041, -0.05], [0, -0.052]], 18); g.tube([[0, 0.03, 0.045], [0, 0.03, 0.078], [0, -0.01, 0.088], [0, -0.038, 0.066], [0, -0.04, 0.045]], [[0.006, 0.009]], 7, { up: [1, 0, 0] });
  g.mat('cloth', 3).color(0xe4dcc8).patch((u, v) => { const a = (u - 0.5) * 2.1, r = 0.052 + 0.007 * Math.sin(u * 19 + v * 5) + 0.012 * v * v; return [Math.cos(a) * r, 0.045 - v * 0.15 + 0.012 * Math.sin(u * 9), Math.sin(a) * r]; }, 12, 7, { thick: 0.004, flip: false, col: (u, v) => (Math.abs(v - 0.82) < 0.05 ? 0xb5563e : mixHex(0xe8e0cc, 0xb9ab90, 0.5 + 0.5 * Math.sin(u * 7 + v * 6))) });
}
/** A little brass lamp in for cleaning. */
function smallamp(g: Sculpt) {
  g.mat('metal', 0.3).color(0xc8944a).turn([[0, -0.075, 1], [0.045, -0.075, 1], [0.047, -0.062], [0.034, -0.052], [0.03, -0.045, 1]], 14).turn([[0.036, 0.04, 1], [0.04, 0.044], [0.022, 0.07], [0.012, 0.078], [0, 0.082]], 14); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; g.tube([[Math.cos(a) * 0.033, -0.05, Math.sin(a) * 0.033], [Math.cos(a) * 0.037, 0, Math.sin(a) * 0.037], [Math.cos(a) * 0.033, 0.042, Math.sin(a) * 0.033]], [0.0026], 5); } g.tube(loop((a) => [Math.cos(a) * 0.016, 0.1 + Math.sin(a) * 0.018, 0], 12), [0.0028], 5, { loop: true });
  g.mat('plain').color(0xffb84a, 0.9).turn([[0, -0.045], [0.026, -0.04], [0.03, 0], [0.026, 0.035], [0, 0.04]], 10); g.mat('cloth', 3).color(0xc98a4a).patch((u, v) => { const a = (u - 0.5) * 2, r = 0.043 + 0.006 * Math.sin(u * 17 + v * 5) + 0.012 * v * v; return [Math.cos(a) * r, 0.03 - v * 0.13, Math.sin(a) * r]; }, 10, 6, { thick: 0.004, flip: false });
}
/** Somebody's new shirt, held up by the shoulders. */
function newshirt(g: Sculpt) {
  const out = (v: number) => 0.155 + 0.02 * smooth(0.15, 0, v) + 0.03 * v, at = (s: number) => (u: number, v: number): V3 => { const x = (u - 0.5) * 2, n = Math.abs(x) < 0.38 ? 0.045 * (1 - (x / 0.38) ** 2) : 0; return [x * out(v), 0.06 - v * 0.5 - n * (1 - v) - 0.03 * x * x * (1 - v), s * 0.012 * (1 - x * x) + 0.012 * Math.sin(x * 9 + v * 4) * v + 0.006 * Math.sin(x * 17) * v]; };
  for (const s of [-1, 1]) g.mat('cloth', 3).color(0xffffff).patch(at(s), 14, 12, { thick: 0.003, flip: s > 0, col: (u, v) => (Math.abs(u - 0.5) < 0.02 && s < 0 ? 0xc89a4a : (Math.floor(u * 15) % 2 ? 0xe9dec6 : tone(0x8d4048, 1.1))) });
  for (const s of [-1, 1]) g.color(0xe0d4ba).tube([[s * 0.15, 0.02, 0], [s * 0.2, -0.05, 0.005], [s * 0.225, -0.18, 0.01], [s * 0.22, -0.28, 0]], [[0.05, 0.022], [0.052, 0.024], [0.046, 0.02], [0.05, 0.018]], 9, { up: [1, 0, 0] }); g.mat('plain').color(0xc99a4a); for (let i = 0; i < 4; i++) g.stud([0, -0.05 - i * 0.09, -0.016], [0, 0, -1], 0.006, 0.003, 6);
}
/** The shell that knows the time of every tide. */
function conch(g: Sculpt) {
  g.push(0.01, -0.02, -0.01, 0.4, 0.3); const P: V3[] = [], R: [number, number][] = []; for (let i = 0; i <= 44; i++) { const t = i / 44, a = t * TAU * 3.4, r = 0.006 + 0.034 * t * t, q = 0.006 + 0.036 * t * t * (1 + 0.1 * Math.cos(a * 3.5)); P.push([Math.cos(a) * r, Math.sin(a) * r, -0.1 + 0.115 * t ** 0.8]); R.push([q, q * 1.15]); }
  g.mat('plain').color(0xf0d8c0).tube(P, R, 10, { up: [0, 0, 1], col: (i, j) => mixHex(mixHex(0xf3e2cc, 0xc98a64, 0.5 + 0.5 * Math.sin(i * 1.7 + j)), 0xf7b9a4, smooth(36, 44, i)) }); g.color(0xf4a894).push(0.03, -0.035, 0.03, 0, 1.1).turn([[0.012, -0.03], [0.034, 0.0], [0.05, 0.022], [0.046, 0.024], [0.026, 0.004], [0, -0.016]], 14, { shape: (a) => 1 + 0.12 * Math.sin(a * 5) }).pop().pop();
}
/** A pen cut from a gull's feather. */
function pen(g: Sculpt) {
  g.mat('plain').color(0xf2ead8).tube([[0, 0, 0.085], [0, 0.001, 0.03], [0, 0.003, -0.08], [0, 0.014, -0.2]], [0.0012, 0.0028, 0.0026, 0.001], 5).color(0x1c1a26).tube([[0, 0, 0.09], [0, 0, 0.066]], [0.0008, 0.0022], 5); g.mat('cloth', 6).color(0xf7f2e6).patch((u, v) => { const t = 0.12 + 0.88 * v, w = (u - 0.5) * 2 * 0.021 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.6 * (1 + 0.1 * Math.sin(v * 40)); return [0.3 * Math.abs(w), 0.002 + 0.014 * t * t + w, -0.05 - 0.17 * t - Math.abs(w) * 0.5]; }, 4, 14, { thick: 0.0012, col: (_, v) => mixHex(0xffffff, 0x8b97a2, smooth(0.5, 1, v)) });
}
function brush(g: Sculpt) { g.mat('wood', 5).color(0xc08a50).tube([[0, 0, 0.1], [0, 0, 0], [0, 0, -0.1]], [0.008, 0.012, 0.01], 8); g.mat('metal', 0.3).color(0xb9a06a).tube([[0, 0, -0.095], [0, 0, -0.13]], [[0.022, 0.011], [0.024, 0.012]], 9, { up: [0, 1, 0] }); g.mat('thatch', 6).color(0x8a6a48).tube([[0, 0, -0.125], [0, 0, -0.17]], [[0.023, 0.011], [0.022, 0.008]], 9, { up: [0, 1, 0] }).color(0x3f93a0).tube([[0, 0, -0.16], [0, 0, -0.205]], [[0.023, 0.009], [0.018, 0.003]], 9, { up: [0, 1, 0] }); }
/** A longer, whippier rod than the sailors', with its line in the water. */
function pierrod(g: Sculpt) {
  g.mat('wood', 5).color(0x9a7040).tube([[0, 0, 0.3], [0, 0, 0], [0, 0.006, -0.8], [0, 0, -1.6], [0, -0.05, -2.2]], [0.014, 0.0135, 0.0095, 0.006, 0.003], 7); g.mat('thatch', 6).color(TWINE); for (const z of [-0.5, -1.0, -1.5]) g.tube(loop((a) => [Math.cos(a) * 0.012, 0.004 + Math.sin(a) * 0.012, z], 8), [0.003], 4, { loop: true });
  g.mat('plain').color(0xf0eee6).tube(line([0, -0.05, -2.2], [0, -2.5, -1.35], 6, 0.12), [0.0022], 3).color(0xc8402f).ball(0, -2.32, -1.42, 0.032, 0.03, 0.032, 8).color(0xf2e8d4).ball(0, -2.35, -1.41, 0.029, 0.027, 0.029, 8);
}
/** Half a barrel, upside down: a seat for whoever works on the beach. */
function tub(g: Sculpt) { g.mat('wood', 4).color(0x9a7048).shell((a, v) => { const k = Math.abs(((a / TAU) * 11) % 1 - 0.5) * 2, r = 0.235 - 0.045 * v - 0.006 * smooth(0.82, 1, k); return [Math.sin(a) * r, v * 0.41, -Math.cos(a) * r]; }, 33, 2, { along: true }).color(0xb88a5c).turn([[0.19, 0.4], [0.188, 0.415], [0, 0.418]], 18); g.mat('metal', 0.3).color(0x6a5a50); for (const y of [0.07, 0.3]) g.turnAt(0, y, 0, [[0.236 - y * 0.1, -0.016], [0.241 - y * 0.1, -0.014], [0.239 - y * 0.1, 0.014], [0.233 - y * 0.1, 0.016]], 20); }
export const FOLK_GOODS: Record<string, (g: Sculpt) => void> = { broom, netting, knitting, plane, tankard, smallamp, newshirt, conch, pen, brush, pierrod, tub };
