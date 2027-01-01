import * as THREE from 'three';
import { Rng } from '../../../core/rng';
import { lerp, smooth, TAU } from '../../../core/math';
import { LIGHT_GLSL, rawMat, SHADE_GLSL } from '../../materials';
import { mixHex, Sculpt, tone, V3 } from '../../sculpt';
import { Skin, Stuff, vary } from '../stuff';
import { join, tag } from '../stuff/mesh';
import { rigOf } from '../stuff/move';
import type { Kit } from '../kit';
import type { Ctx } from '../../ctx';

/** Things the forts and havens share: chains, iron bars, scratched numbers, round masonry, blown glass, paper lanterns. */
export const IRON = 0x45434a, RUST = 0x7c4a34, DARK = 0x1b1a1e, WOOD = 0x6f5238, WAX = 0xe9dcb8, BRASS = 0xa8863f;
/** Iron that has stood in salt air: dark, with rust that runs down. */
export const rusty = (R: Rng, k = 0.4) => mixHex(tone(IRON, R.range(0.85, 1.2)), RUST, R.range(0, k * 2));

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** A point on a rope or chain from a to b that hangs `sag` metres low in the middle. */
export const slack = (a: V3, b: V3, sag: number, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)];
/** One link of a chain: middle, direction, which way its flat side looks, length. */
export function link(g: Sculpt, c: V3, t: V3, side: V3, s: number, seg = 12, round = 7) { const P: V3[] = [], w = s * 0.31, r = s * 0.115; for (let i = 0; i <= seg; i++) { const a = (i / seg) * TAU, x = Math.cos(a), y = Math.sin(a), q = Math.sign(x) * Math.pow(Math.abs(x), 0.8) * (s / 2 - r), e = Math.sign(y) * Math.pow(Math.abs(y), 0.8) * (w - r * 0.3); P.push([c[0] + t[0] * q + side[0] * e, c[1] + t[1] * q + side[1] * e, c[2] + t[2] * q + side[2] * e]); } P[seg] = [...P[0]]; g.tube(P, [r], round, { loop: true, up: unit(cross(t, side)) }); }
/** A chain from a to b with links `s` metres long. */
export function chain(g: Sculpt, R: Rng, a: V3, b: V3, s: number, o: { sag?: number; seg?: number; round?: number; rust?: number } = {}) {
  const sag = o.sag ?? 0, L = Math.hypot(...sub(b, a)) * (1 + (2.67 * sag * sag) / Math.max(1, Math.hypot(...sub(b, a)) ** 2)), n = Math.max(1, Math.round(L / (s * 0.74))); g.mat('metal', 0.7); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, c = slack(a, b, sag, u), t = unit(sub(slack(a, b, sag, Math.min(1, u + 0.01)), slack(a, b, sag, Math.max(0, u - 0.01)))), h = unit(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(h, t), k = (i % 2) * (Math.PI / 2) + 0.6 + R.range(-0.1, 0.1), sd = [0, 1, 2].map((q) => h[q] * Math.cos(k) + v[q] * Math.sin(k)) as V3; g.color(rusty(R, o.rust ?? 0.3)); link(g, c, t, sd, s, o.seg, o.round); }
}

/** Figures as single strokes in a box 1 wide and 1.5 high. */
const FIG: Record<string, [number, number][][]> = { 0: [[[0.15, 0.3], [0.5, 0.02], [0.85, 0.3], [0.85, 1.2], [0.5, 1.48], [0.15, 1.2], [0.15, 0.3]]], 1: [[[0.2, 1.15], [0.55, 1.48], [0.55, 0]]], 2: [[[0.12, 1.2], [0.45, 1.48], [0.85, 1.2], [0.8, 0.8], [0.12, 0.02], [0.9, 0.05]]], 3: [[[0.12, 1.42], [0.85, 1.42], [0.42, 0.86], [0.86, 0.62], [0.82, 0.2], [0.45, 0], [0.1, 0.2]]], 4: [[[0.66, 0], [0.66, 1.48], [0.08, 0.5], [0.94, 0.5]]], 5: [[[0.85, 1.45], [0.2, 1.45], [0.15, 0.85], [0.62, 0.95], [0.88, 0.55], [0.7, 0.1], [0.12, 0.05]]], 6: [[[0.78, 1.45], [0.28, 0.95], [0.12, 0.4], [0.4, 0.02], [0.82, 0.2], [0.82, 0.62], [0.45, 0.85], [0.16, 0.6]]], 7: [[[0.1, 1.44], [0.9, 1.44], [0.38, 0]]], 8: [[[0.5, 0.82], [0.18, 1.12], [0.5, 1.48], [0.82, 1.12], [0.5, 0.82], [0.12, 0.4], [0.5, 0], [0.88, 0.4], [0.5, 0.82]]], 9: [[[0.82, 0.9], [0.45, 0.66], [0.16, 1.0], [0.4, 1.46], [0.82, 1.3], [0.82, 0.9], [0.6, 0]]] };
/** A place on a surface to write on: middle, to the right, up, away from it. */
export interface Board { c: V3; r: V3; u: V3; n: V3 }
/** The face of something that looks along yaw. */
export const board = (x: number, y: number, z: number, yaw: number): Board => ({ c: [x, y, z], r: [-Math.cos(yaw), 0, Math.sin(yaw)], u: [0, 1, 0], n: [-Math.sin(yaw), 0, -Math.cos(yaw)] });
/** Lines scratched or painted on a board, `w` metres wide. Points in metres from its middle. */
export function strokes(g: Skin, b: Board, L: [number, number][][], w: number, col: number, glow = 0, lift = 0.006) { const P = (x: number, y: number): V3 => [0, 1, 2].map((k) => b.c[k] + b.r[k] * x + b.u[k] * y + b.n[k] * lift) as V3; for (const l of L) for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], d = Math.hypot(bx - ax, by - ay) || 1, px = (-(by - ay) / d) * w * 0.5, py = ((bx - ax) / d) * w * 0.5, ex = ((bx - ax) / d) * w * 0.4, ey = ((by - ay) / d) * w * 0.4; g.f(g.v(P(ax - px - ex, ay - py - ey), b.n, col, glow), g.v(P(ax + px - ex, ay + py - ey), b.n, col, glow), g.v(P(bx + px * 0.7 + ex, by + py * 0.7 + ey), b.n, col, glow), g.v(P(bx - px * 0.7 + ex, by - py * 0.7 + ey), b.n, col, glow)); } }
/** A number, `h` metres high, centred at (x, y) on the board. */
export function figures(g: Skin, b: Board, s: string, x: number, y: number, h: number, w: number, col: number, glow = 0, lift?: number) { const k = h / 1.5, W = s.length * 1.2 - 0.2; [...s].forEach((c, i) => strokes(g, b, (FIG[c] ?? []).map((l) => l.map(([a, q]): [number, number] => [x + (i * 1.2 - W / 2 + a) * k, y - h / 2 + q * k])), w, col, glow, lift)); }
/** Days of a stay, in bundles of five: four strokes and one across. Returns the lines. */
export const tally = (n: number, x: number, y: number, h: number, R: Rng, per = 4): [number, number][][] => { const L: [number, number][][] = []; for (let i = 0; i < n; i++) { const b = Math.floor(i / 5), k = i % 5, X = x + (b % per) * h * 1.35, Y = y - Math.floor(b / per) * h * 1.35, j = () => R.range(-0.03, 0.03) * h * 2; L.push(k < 4 ? [[X + k * h * 0.27 + j(), Y + j()], [X + k * h * 0.27 + j(), Y + h + j()]] : [[X - h * 0.16, Y + h * 0.2 + j()], [X + h * 0.98, Y + h * 0.82 + j()]]); } return L; };

/**
 * The face of one dressed stone: a cushion that stands out of the wall by `out`, with dark joints around it. Ten triangles instead of the forty of a whole
 * stone, for walls of which only one side is ever seen. `c`: four corners in order around it, `n`: away from the wall.
 */
export function face(g: Skin, c: V3[], n: V3, out: number, col: number, o: { in?: number; flat?: boolean } = {}) {
  const m = [0, 1, 2].map((k) => (c[0][k] + c[1][k] + c[2][k] + c[3][k]) / 4) as V3, w = cross(sub(c[1], c[0]), sub(c[2], c[0])), C = w[0] * n[0] + w[1] * n[1] + w[2] * n[2] < 0 ? [c[3], c[2], c[1], c[0]] : c; if (o.flat) { g.f(...C.map((p) => g.v(p, n, col))); return; }
  const e = o.in ?? 0.05, low = tone(col, 0.5), I = C.map((p) => { const d = sub(m, p), l = Math.hypot(...d), k = Math.min(0.35, (e * 1.4) / l); return g.v([p[0] + d[0] * k + n[0] * out, p[1] + d[1] * k + n[1] * out, p[2] + d[2] * k + n[2] * out], n, col); }), O = C.map((p) => { const d = unit(sub(p, m)); return g.v(p, unit([n[0] + d[0] * 0.9, n[1] + d[1] * 0.9, n[2] + d[2] * 0.9]), low); }); g.f(...I); for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; g.f(O[k], O[q], I[q], I[k]); }
}
/** A round wall of dressed stones, seen from inside (`inn`) or outside. `hole(angle, y)` true = no stone there. Angles go from +x towards +z. */
export function ringWall(g: Skin, R: Rng, p: { x: number; z: number; r: number; y0: number; y1: number; row?: number; w?: number; a0?: number; a1?: number; /** radius at the top, if it leans */ r1?: number; inn?: boolean; col: number; dim?: (a: number, y: number) => number; hole?: (a: number, y: number, h: number, w: number) => boolean; /** openings: angle, half width in radians, from, to */ doors?: { a: number; w: number; y0: number; y1: number }[]; flat?: boolean; out?: number }) {
  const rows = Math.max(1, Math.round((p.y1 - p.y0) / (p.row ?? 0.6))), h = (p.y1 - p.y0) / rows, a0 = p.a0 ?? 0, a1 = p.a1 ?? TAU, whole = a1 - a0 > TAU - 0.01, n = Math.max(whole ? 6 : 1, Math.round(((a1 - a0) * p.r) / (p.w ?? 1.1))), sg = p.inn ? -1 : 1, rad = (y: number) => lerp(p.r, p.r1 ?? p.r, (y - p.y0) / (p.y1 - p.y0));
  for (let j = 0; j < rows; j++) { let cut = Array.from({ length: n + 1 }, (_, i) => a0 + ((i + (i && i < n ? R.range(-0.16, 0.16) : 0)) / n) * (a1 - a0)); if (whole) { const o = (j % 2) * 0.5 * ((a1 - a0) / n) + R.range(0, 0.05); cut = cut.map((a) => a + o); } else if (j % 2) { const w = (a1 - a0) / n; cut = [a0, ...Array.from({ length: n }, (_, i) => a0 + (i + 0.5) * w), a1]; }
    const y0 = p.y0 + j * h, y = y0 + h / 2, y1 = y0 + h, D = (p.doors ?? []).filter((d) => y > d.y0 - 0.1 && y < d.y1 + 0.1); for (const d of D) { const near = cut.filter((a) => a < d.a - d.w - 0.3 / p.r || a > d.a + d.w + 0.3 / p.r); cut = [...near, d.a - d.w, d.a + d.w].sort((a, b) => a - b); }
    for (let i = 1; i < cut.length; i++) { const b = cut[i - 1], c = cut[i], m = (b + c) / 2; if (p.hole?.(m, y, h, c - b) || D.some((d) => Math.abs(m - d.a) < d.w * 0.9)) continue; const P = (a: number, yy: number): V3 => [p.x + Math.cos(a) * rad(yy), yy, p.z + Math.sin(a) * rad(yy)]; face(g, [P(b, y0), P(c, y0), P(c, y1), P(b, y1)], [Math.cos(m) * sg, 0, Math.sin(m) * sg], (p.out ?? 0.045) + R.range(0, 0.05), tone(vary(p.col, R.next(), R.next()), p.dim?.(m, y) ?? 1), { flat: p.flat }); } }
}
/** Flat stones in rings around a middle; y is their top. */
export function ringFloor(g: Skin, R: Rng, p: { x: number; z: number; r0: number; r1: number; y: number; rows?: number; w?: number; a0?: number; a1?: number; col: number; flat?: boolean; hole?: (a: number, r: number) => boolean }) {
  const rows = p.rows ?? Math.max(1, Math.round((p.r1 - p.r0) / 1.3)), a0 = p.a0 ?? 0, a1 = p.a1 ?? TAU, whole = a1 - a0 > TAU - 0.01; for (let j = 0; j < rows; j++) { const r0 = lerp(p.r0, p.r1, j / rows), r1 = lerp(p.r0, p.r1, (j + 1) / rows), n = Math.max(3, Math.round(((a1 - a0) * (r0 + r1)) / 2 / (p.w ?? 1.5))), o = whole ? R.range(0, 1) : 0, cut = Array.from({ length: n + 1 }, (_, i) => a0 + ((i + o + (i && i < n ? R.range(-0.14, 0.14) : 0)) / n) * (a1 - a0)); for (let i = 0; i < n; i++) { const b = cut[i], c = cut[i + 1]; if (p.hole?.((b + c) / 2, (r0 + r1) / 2)) continue; const P = (a: number, rr: number): V3 => [p.x + Math.cos(a) * rr, p.y - 0.035, p.z + Math.sin(a) * rr], t = () => R.range(-0.05, 0.05); face(g, [P(b, r0), P(c, r0), P(c, r1), P(b, r1)], unit([t(), 1, t()]), 0.03 + R.range(0, 0.02), vary(p.col, R.next(), R.next()), { flat: p.flat, in: 0.045 }); } }
}
/** A tapering tower of dressed stones with four sides: middle of its foot, half sizes at the foot and the top. */
export function pier(g: Skin, R: Rng, p: { x: number; y: number; z: number; yaw: number; h: number; w0: number; d0: number; w1: number; d1: number; row?: number; w?: number; col: number; flat?: boolean; dim?: (v: number) => number; /** leave stones out: height 0..1, side 0..3 (front, right, back, left), place along it -1..1 */ skip?: (v: number, side: number, u: number) => boolean }) {
  const rows = Math.max(1, Math.round(p.h / (p.row ?? 0.8))), c = Math.cos(p.yaw), s = Math.sin(p.yaw), W = (x: number, y: number, z: number): V3 => [p.x + x * c + z * s, p.y + y, p.z - x * s + z * c]; for (let j = 0; j < rows; j++) { const v0 = j / rows, v1 = (j + 1) / rows, w = (v: number) => lerp(p.w0, p.w1, v), d = (v: number) => lerp(p.d0, p.d1, v), y0 = v0 * p.h, y1 = v1 * p.h;
    for (let f = 0; f < 4; f++) { const along = f % 2 ? d : w, off = f % 2 ? w : d, n = Math.max(1, Math.round((along(v0) * 2) / (p.w ?? 1.25))), cut = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? -1 : i === n ? 1 : (i / n) * 2 - 1 + R.range(-0.12, 0.12) + (j % 2 ? 0.14 : -0.14))), a = p.yaw + [Math.PI, Math.PI / 2, 0, -Math.PI / 2][f]; for (let i = 1; i <= n; i++) { if (p.skip?.(v0, f, (cut[i] + cut[i - 1]) / 2)) continue; const Q = (u: number, v: number, y: number): V3 => { const A = u * along(v), b = off(v); return f === 0 ? W(A, y, -b) : f === 1 ? W(b, y, A) : f === 2 ? W(-A, y, b) : W(-b, y, -A); }; face(g, [Q(cut[i - 1], v0, y0), Q(cut[i], v0, y0), Q(cut[i], v1, y1), Q(cut[i - 1], v1, y1)], [Math.sin(a), 0, Math.cos(a)], 0.05 + R.range(0, 0.06), tone(vary(p.col, R.next(), R.next()), p.dim?.(v0) ?? 1), { flat: p.flat, in: 0.06 }); } } }
}
/** Upright iron bars between two heights along a line, with cross bands. */
export function bars(g: Sculpt, R: Rng, P: (u: number, y: number) => V3, w: number, h: number, n: number, r = 0.022, round = 6) { g.mat('metal', 1); for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * w, j = R.range(-0.012, 0.012); g.color(rusty(R, 0.45)).tube([P(u, 0), P(u + j, h * 0.5), P(u, h)], [r], round); } for (const v of [0.06, 0.5, 0.94]) g.color(rusty(R, 0.3)).tube([P(-w / 2, v * h), P(w / 2, v * h)], [[r * 0.7, r * 1.7]], 4, { e: 5, up: [0, 1, 0] }); }
/** A cage of bent bars: round, with a domed top and a ring. Origin = its ring; `h` tall, radius r. */
export function cage(g: Sculpt, R: Rng, r: number, h: number, n = 12, door = true) {
  const col = () => rusty(R, 0.4), D = h * 0.26, ring = (rr: number, y: number, t: [number, number]) => { const P: V3[] = [], m = g.seg(20, 8); for (let i = 0; i <= m; i++) { const a = (i / m) * TAU; P.push([Math.sin(a) * rr, y, Math.cos(a) * rr]); } P[m] = [...P[0]]; g.color(col()).tube(P, [t], 5, { loop: true, e: 4, up: [0, 1, 0] }); }; g.mat('metal', 1); for (let i = 0; i < n; i++) { if (door && i < 2) continue; const a = ((i + 0.5) / n) * TAU, s = Math.sin(a), c = Math.cos(a), b = R.range(-0.015, 0.03); g.color(col()).tube([[s * 0.06, -0.12, c * 0.06], [s * r * 0.55, -D * 0.42, c * r * 0.55], [s * r, -D, c * r], [s * (r + b), -h * 0.62, c * (r + b)], [s * r, -h, c * r]], [0.018, 0.022, 0.024, 0.024, 0.024], 5); }
  ring(r * 1.01, -D, [0.016, 0.045]); ring(r * 1.01, -h * 0.64, [0.014, 0.035]); ring(r * 1.02, -h, [0.02, 0.06]); g.mat('wood', 1).color(0x54402f); const m = Math.max(4, Math.round(r * 9)); for (let i = 0; i < m; i++) { const x = ((i + 0.5) / m - 0.5) * 2 * r, l = 2 * Math.sqrt(Math.max(0.01, r * r - x * x)); g.box(x, -h + 0.02, 0, (2 * r) / m - 0.012, 0.04, l * 0.97, 0.008); } g.mat('metal', 1).color(col()); link(g, [0, 0.02, 0], [0, 1, 0], [1, 0, 0], 0.3, 10, 6);
  if (door) { g.push(Math.sin(0.02) * r, 0, Math.cos(0.02) * r, 1.15); const w = r * 0.96; for (const x of [0, 0.5, 1]) g.color(col()).tube([[x * w, -D - 0.05, 0], [x * w, -h + 0.08, 0]], [0.022], 5); for (const y of [-D - 0.05, -h * 0.66, -h + 0.08]) g.color(col()).tube([[0, y, 0], [w, y, 0]], [[0.014, 0.03]], 4, { e: 4 }); g.pop(); }
}

/** Something that moves: part of the island's one moving mesh (see stuff/move.ts). `pose` fills the matrix; what it returns is how far a door is open. */
export function part(s: Stuff, o: V3, key: string, geo: THREE.BufferGeometry[], pose: (m: THREE.Matrix4, c: Ctx, first: boolean) => number | void) { const r = rigOf(s.k), i = r.movers.length; if (i >= 24) throw new Error('too many moving parts on ' + s.k.isl.name); r.movers.push({ o, yaw: 0, v: 0, key, g: 1, last: NaN, i, set: (m, c, first) => { const v = pose(r.uB[i], c, first); if (v !== undefined) m.v = v; } }); for (const g of geo) r.geos.push(tag(g, 'bone', 1, () => [i])); return i; }
/** Matrix that turns by `rx` around the sideways axis of something that looks along `yaw`, at the point o, and moves it by d. */
export const roll = (m: THREE.Matrix4, o: V3, yaw: number, rx: number, rz = 0, d: V3 = [0, 0, 0]) => { _q.setFromEuler(_e.set(rx, yaw, rz, 'YXZ')); m.compose(_p.set(o[0] + d[0], o[1] + d[1], o[2] + d[2]), _q, _s.set(1, 1, 1)); m.multiply(_a.makeRotationY(-yaw)); return m.multiply(_a.makeTranslation(-o[0], -o[1], -o[2])); };
/** Brightness of a moving part's own light, 0..1. */
export const shine = (k: Kit, i: number, v: number) => { const u = rigOf(k).uGl; if (u.length) u[i] = v; };
const _a = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** Matrix that turns around the point o and then moves by d. */
export const turn = (m: THREE.Matrix4, o: V3, rx: number, ry: number, rz: number, d: V3 = [0, 0, 0], s = 1) => { _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')); m.compose(_p.set(o[0] + d[0], o[1] + d[1], o[2] + d[2]), _q, _s.set(s, s, s)); return m.multiply(_a.makeTranslation(-o[0], -o[1], -o[2])); };

/** Clear coloured glass, blown and round: you see through its middle, its rims are dark and full of colour, the sky and the sun lie on it, and by night it holds light. colour.a = its own light; `gb` = (sway in metres, phase, height it starts to sway, thickness 0..1). */
const blown = () => rawMat({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, vertexShader: LIGHT_GLSL + /* glsl */ `attribute vec4 gb,color; varying vec3 vW,vN; varying vec4 vC; varying float vK,vP; void main(){ vec3 p=position; float t=uFogP.w,w=gb.x; if(w>0.){ float g=sin(t*1.3+gb.y)*.6+sin(t*2.7+gb.y*1.7)*.3; p.xz+=uWind.xz*w*(.3*uWind.y+g*(.3+.6*uWind.y))+vec2(cos(gb.y*9.),sin(gb.y*9.))*w*.35*sin(t*1.9+gb.y*3.); } vW=p; vN=normal; vC=vec4(color.rgb*color.rgb,color.a); vK=gb.w; vP=gb.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: LIGHT_GLSL + SHADE_GLSL + /* glsl */ `varying vec3 vW,vN; varying vec4 vC; varying float vK,vP;
void main(){ vec3 n=normalize(vN),V=normalize(uCam-vW); if(dot(n,V)<0.) n=-n; float nv=max(dot(n,V),0.),t=uFogP.w,fr=pow(1.-nv,4.),rim=pow(1.-nv,1.6); vec3 L=mix(uAmbGnd,uAmbSky,n.y*.5+.5),c=vC.rgb;
  #ifdef HI
  float sh=cloudLit(vW.xz)*sunLit(vW,n),u=texture2D(uNoise,vW.xy*.11+vW.z*.07+vP).r; vec3 B=normalize(n+(vec3(u,texture2D(uNoise,vW.zy*.13+vP).g,.5)-.5)*.18),R=reflect(-V,B),H=normalize(V+uSunDir); vec3 sky=skyAt(vec3(R.x,abs(R.y),R.z));
  float back=pow(max(dot(-V,uSunDir)*.5+.5,0.),3.),sp=pow(max(dot(B,H),0.),240.)*5.+pow(max(dot(B,H),0.),26.)*.28; float a=clamp(mix(.30,.62,vK)+.45*rim+.12*u,0.,.96); vec3 deep=mix(c*c*1.15,c*.95,rim*.5+.35*u);
  vec3 col=deep*(L*(.75+.35*n.y)+uSunCol*sh*(.22+.5*max(dot(n,uSunDir),0.)+.95*back*(1.-.5*rim)))*a*1.25; col+=sky*(.05+.62*fr)+uSunCol*sh*sp*mix(vec3(1.),c,.2); col+=lampsAt(vW,n)*c*(.5+.5*rim)*a;
  float g=vC.a*(.10+1.9*uNight)*(.86+.14*sin(t*1.1+vP*20.+vW.y)); col+=c*g*(.35+.85*nv+.5*u); gl_FragColor=vec4(outc(veil(col,vW)),clamp(a+fr*.5+g*.2,0.,1.));
  #else
  vec3 R=reflect(-V,n); float a=.5+.35*rim; vec3 col=c*(L+uSunCol*.45)*a+skyAt(vec3(R.x,abs(R.y),R.z))*(.05+.5*fr)+c*vC.a*(.12+1.5*uNight)*(.4+.6*nv); vec4 f=fogAt(vW); gl_FragColor=vec4(outc(mix(col,f.rgb*a,f.a)),a);
  #endif
}` });
let glassM: THREE.Material | null = null; const glassMat = () => (glassM ??= blown());
/** Collects blown glass of one island: one draw. */
export class Glass {
  private L: THREE.BufferGeometry[] = []; constructor(private s: Stuff) {}
  /** f: place → [sway, phase, 0, thickness]. */
  put(g: Sculpt, f: (x: number, y: number, z: number) => number[] = () => [0, 0, 0, 0.3]) { this.L.push(tag(g.build(), 'gb', 4, f)); return this; }
  done(order = 7) { if (!this.L.length) return null; const m = new THREE.Mesh(join(this.L), glassMat()); m.matrixAutoUpdate = false; m.renderOrder = order; this.L = []; return this.s.k.add(m, true); }
}

/** Paper lanterns that rise into the night sky: `n` of them, each let go from a place at a moment. One draw, moved in the shader. */
export class SkyLanterns {
  readonly mesh: THREE.Mesh; private at: THREE.InstancedBufferAttribute; private k = 0;
  constructor(readonly n = 20, tint = 0xffc27a) {
    const s = new Sculpt(0.7); s.color(tint).loft([{ y: -0.42, x: 0.2 }, { y: -0.4, x: 0.24 }, { y: -0.1, x: 0.34, e: 2.4 }, { y: 0.2, x: 0.38, e: 2.5 }, { y: 0.4, x: 0.28 }, { y: 0.47, x: 0 }], 12, { shape: (a) => 1 + 0.03 * Math.cos(a * 6) }); const b = s.build(), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', b.getAttribute('position')); g.setAttribute('normal', b.getAttribute('normal')); g.setIndex(b.index);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-1e6), 4); this.at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.at); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, rawMat({ vertexShader: LIGHT_GLSL + 'attribute vec4 iA; varying vec3 vN,vW; varying float vY,vA; void main(){ float t=uFogP.w-iA.w; vA=step(0.,t)*smoothstep(150.,120.,t); float h=t*1.15+.004*t*t,q=iA.x*3.+iA.z; vec3 p=position*(vA>0.?smoothstep(0.,1.2,t)*.5+.5:0.); float a=.12*sin(t*.9+q); p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy; vec3 o=iA.xyz+vec3(sin(t*.31+q)*min(t*.2,2.)+uWind.x*t*.35*uWind.y,h,cos(t*.27+q)*min(t*.2,2.)+uWind.z*t*.35*uWind.y); vW=o+p; vN=normal; vY=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); if(vA<=0.) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: LIGHT_GLSL + 'varying vec3 vN,vW; varying float vY,vA; void main(){ vec3 n=normalize(vN),V=normalize(uCam-vW); float t=uFogP.w,f=.85+.15*sin(t*9.+vW.x*3.)*sin(t*5.3); vec3 hot=mix(vec3(1.,.36,.10),vec3(1.,.78,.42),smoothstep(.35,-.35,vY)); vec3 c=vec3(.72,.42,.24)*(mix(uAmbGnd,uAmbSky,n.y*.5+.5)+uSunCol*(.3+.4*max(dot(n,uSunDir),0.))); c+=hot*f*(.35+1.5*uNight)*(.55+.45*abs(dot(n,V)))*vA; vec4 g=fogAt(vW); gl_FragColor=vec4(outc(mix(c,g.rgb,g.a*.6)),1.); }', side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
  }
  /** Let one go; `t` on the crew's clock. */
  rise(x: number, y: number, z: number, t: number) { this.at.setXYZW(this.k, x, y, z, t); this.k = (this.k + 1) % this.n; this.at.needsUpdate = true; }
}

/** One stick of wax, big or small: melted rim, runs of wax down its sides, a wick. Returns where the flame sits. */
export function taper(g: Sculpt, R: Rng, x: number, y: number, z: number, h: number, r: number, o: { col?: number; seg?: number; runs?: number; lean?: number; foot?: number; lit?: number } = {}): V3 {
  const c = o.col ?? mixHex(WAX, 0xcfae78, R.next() * 0.5), a = R.range(0, TAU), L = (o.lean ?? 0) * h, lx = Math.cos(a) * L, lz = Math.sin(a) * L, sg = o.seg ?? 16, w = [0, 1, 2].map(() => R.range(0, TAU)), lit = o.lit ?? 0.25; g.mat('plain', 1).color(c); const bul = (q: number, v: number) => 1 + 0.05 * Math.sin(q * 3 + w[0] + v * 2) + 0.035 * Math.sin(q * 7 + w[1] - v * 3); g.push(x, y, z).loft([{ y: -r * 0.3, x: r * (o.foot ?? 1.6), col: tone(c, 0.62) }, { y: r * 0.12, x: r * lerp(1, o.foot ?? 1.6, 0.55), col: tone(c, 0.76) }, { y: h * 0.25, x: r * 1.05, cx: lx * 0.1, cz: lz * 0.1, col: tone(c, 0.88) }, { y: h * 0.62, x: r, cx: lx * 0.5, cz: lz * 0.5 }, { y: h * 0.93, x: r * 1.02, cx: lx * 0.95, cz: lz * 0.95, glow: lit * 0.5 }, { y: h, x: r * 0.94, cx: lx, cz: lz, glow: lit, hard: true }, { y: h - r * 0.12, x: r * 0.72, cx: lx, cz: lz, glow: lit * 1.6, col: mixHex(c, 0xffb060, 0.4) }, { y: h - r * 0.34, x: 0, cx: lx, cz: lz, glow: lit * 2, col: mixHex(c, 0xffa040, 0.6) }], sg, { shape: (q, i) => (i > 5 ? 1 : bul(q, i)) });
  const n = o.runs ?? 6; for (let i = 0; i < n; i++) { const q = (i / n) * TAU + R.range(-0.3, 0.3), l = h * R.range(0.12, 0.62), b = r * R.range(0.1, 0.2), at = (d: number, v: number): V3 => { const t = v / h, rr = r * d * bul(q, 4) + 0.0; return [lx * t * t + Math.sin(q) * rr, v, lz * t * t - Math.cos(q) * rr]; }; g.color(tone(c, R.range(0.98, 1.12))).tube([at(0.9, h * 1.0), at(1.03, h * 0.985), at(1.06, h - l * 0.5), at(1.05, h - l * 0.86), at(1.04, h - l)], [b * 0.7, b, b * 0.72, b * 0.95, b * 1.25], 6, { glow: (k) => (k < 2 ? lit : 0) }); }
  g.color(0x2a2018).tube([[lx, h - r * 0.34, lz], [lx + r * 0.05, h + r * 0.16, lz], [lx + r * 0.12, h + r * 0.3, lz + r * 0.05]], [r * 0.06, r * 0.05, r * 0.035], 5); g.pop(); return [x + lx + r * 0.1, y + h + r * 0.1, z + lz];
}

