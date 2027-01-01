import * as THREE from 'three';
import { smooth, TAU } from '../../../core/math';
import type { Rng } from '../../../core/rng';
import { rgb, type V } from '../../flora';
import { type Tile, tileUV } from '../../leafart';
import { mixHex, Sculpt, tone, type V3 } from '../../sculpt';
import type { Kit } from '../kit';
import { type At, type Kind, type Pieces, putOn } from '../../../world/isles/stuff';
import { Skin, Stuff } from '../stuff';
import { halo } from './mats';

/** Puts a finished geometry in world metres on the island. */
export function show(k: Kit, g: THREE.BufferGeometry, m: THREE.Material, order = 0, shadow = false, cull = true) { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = order; o.frustumCulled = cull; return k.add(o, shadow); }
/** Like `s.all()`, but some kinds are drawn by functions of our own. */
export function* pieces(s: Stuff, k: Kit, own: { [K in Kind]?: (p: Pieces[K]) => void }): Generator<unknown, void> { for (const { k: q, p } of putOn(k.isl).put) { const f = own[q] as ((p: unknown) => void) | undefined; if (f) { const a = p as At; if (a.y === undefined && a.x !== undefined) a.y = s.ground(a.x, a.z); f(p); } else { const w = s.draw(q, p as never); if (w) yield* w; } yield; while (s.later.length) { s.later.shift()!(); yield; } } }
/** `n` small pictures with numbers of their own. */
export const quads = (n: number, f: (i: number) => Record<string, number[]>) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A: Record<string, number[]> = {}; for (let i = 0; i < n; i++) for (const [q, v] of Object.entries(f(i))) (A[q] ??= []).push(...v); for (const q in A) g.setAttribute(q, new THREE.InstancedBufferAttribute(new Float32Array(A[q]), A[q].length / n)); g.instanceCount = n; return g; };
export const rgb1 = (h: number): V3 => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

/** Collects halos and pools of light; `key` = place in ON, -1 = always on. */
export class Halos {
  private L: number[][] = [];
  add(p: V3, size: number, col: number, o: { key?: number; k?: number; night?: boolean; flat?: boolean; kind?: number } = {}) { this.L.push([...p, size, ...rgb1(col), o.kind ?? 0, o.key ?? -1, o.k ?? 1, o.night === false ? 0 : 1, o.flat ? 1 : 0]); return this; }
  show(k: Kit) { const L = this.L; if (L.length) show(k, quads(L.length, (i) => ({ iA: L[i].slice(0, 4), iB: L[i].slice(4, 8), iC: L[i].slice(8, 12) })), halo(), 9, false, false); }
}

const cr = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Smooth normals for the corners from `from` on, laid out as rows of `w`. */
function soften(g: Skin, from: number, rows: number, w: number, out = 1) {
  const P = (i: number, j: number): V3 => { const q = (from + i * w + j) * 3; return [g.P[q], g.P[q + 1], g.P[q + 2]]; };
  for (let i = 0; i < rows; i++) for (let j = 0; j < w; j++) { const a = P(Math.max(0, i - 1), j), b = P(Math.min(rows - 1, i + 1), j), ring = Math.hypot(...([0, 1, 2].map((k) => P(i, 0)[k] - P(i, w - 1)[k]) as V3)) < 1e-4, c = P(i, j ? j - 1 : ring ? w - 2 : 0), d = P(i, j < w - 1 ? j + 1 : ring ? 1 : j), n = nm(cr([d[0] - c[0], d[1] - c[1], d[2] - c[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])), q = (from + i * w + j) * 3; for (let k = 0; k < 3; k++) g.N[q + k] = n[k] * out; }
}
/** Share of corners for silk and nets on this level. */
let share = 1;
/** The kit for one island of mine; on the weakest phones with still fewer corners. */
export const stuff = (k: Kit) => { const s = new Stuff(k); share = k.tier > 1 ? 1 : k.tier ? 0.68 : 0.36; if (!k.tier) (s as { q: number }).q = 0.34; return s; };
export const few = (n: number, min: number) => Math.max(Math.min(n, min), Math.round(n * (share < 1 ? share + 0.12 : 1)));
const SILK = 0xf2ecf6;
/**
 * A cocoon from a to b, `r` thick, hung up on threads at its ends. It goes into the silk material (see mats.ts).
 * `open`: how much of the far end is torn open, 0..1. `low`: the bottom is flattened at this height.
 */
export function cocoon(g: Skin, a: V3, b: V3, r: number, R: Rng, o: { glow?: number; seg?: number; rows?: number; col?: number; swing?: number; fat?: number; lump?: number } = {}) {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), f = nm(d), x = nm(cr(Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], f)), y = cr(f, x), n = few(o.seg ?? 14, 5), m = few(o.rows ?? 12, 5), id = R.next(), from = g.n, e = [R.range(0, 6), R.range(0, 6)], top = a[1], col = o.col ?? SILK, lump = o.lump ?? 0.05;
  for (let i = 0; i <= m; i++) {
    const v = i / m, body = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (v - 0.1) / 0.84)) ** (o.fat ?? 0.92)), 0.62), w = Math.max(0.02 + 0.05 * smooth(0.16, 0.06, Math.min(v, 1 - v)), r * (v < 0.1 || v > 0.94 ? 0 : body)), q = f[1] < -0.7 ? 0 : -0.16 * r * Math.sin(Math.PI * v);
    for (let j = 0; j <= n; j++) { const t = ((j % n) / n) * TAU, k = w * (1 + lump * Math.sin(t * 3 + e[0] + v * 5) + lump * 0.8 * Math.sin(t * 5 - v * 9 + e[1]) + 0.022 * Math.sin(v * 46 + t * 2)), c = Math.cos(t) * k, s = Math.sin(t) * k, p: V3 = [a[0] + d[0] * v + x[0] * c + y[0] * s, a[1] + d[1] * v + x[1] * c + y[1] * s + q, a[2] + d[2] * v + x[2] * c + y[2] * s], shade = 0.74 + 0.26 * smooth(-1, 0.6, (y[1] * s + x[1] * c) / Math.max(0.05, w)); g.v(p, [0, 1, 0], mixHex(tone(col, shade), 0xb9a6cc, 0.35 * smooth(0.7, 1, v) + 0.25 * smooth(0.3, 0, v)), 0.1 * (o.glow ?? 1)); g.x('sk', (j / n) * TAU * r, v * L, o.glow ?? 1, id); g.x('sv', (o.swing ?? 0) * Math.max(0, top - p[1]) * 0.12, 0); }
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const q = from + i * (n + 1) + j; g.f(q, q + 1, q + n + 2, q + n + 1); } soften(g, from, m + 1, n + 1);
}
/** A sheet of silk from a function of u, v. `holes` 0..1, `swing(v)` in metres. */
export function sheet(g: Skin, f: (u: number, v: number) => V3, nu: number, nv: number, R: Rng, o: { holes?: number; swing?: (u: number, v: number) => number; col?: (u: number, v: number) => number; glow?: number; w?: number; h?: number; flip?: boolean } = {}) {
  nu = few(nu, 2); nv = few(nv, 3); const from = g.n, id = R.next(), P: V3[] = []; for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) P.push(f(j / nu, i / nv)); P.forEach((p, q) => { const i = Math.floor(q / (nu + 1)), j = q % (nu + 1), u = j / nu, v = i / nv; g.v(p, [0, 1, 0], o.col?.(u, v) ?? SILK, 0.1 * (o.glow ?? 0.3)); g.x('sk', u * (o.w ?? 3), v * (o.h ?? 3), o.glow ?? 0.3, id); g.x('sv', o.swing?.(u, v) ?? 0, o.holes ?? 0); });
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const q = from + i * (nu + 1) + j; if (o.flip) g.f(q, q + nu + 1, q + nu + 2, q + 1); else g.f(q, q + 1, q + nu + 2, q + nu + 1); } soften(g, from, nv + 1, nu + 1, o.flip ? -1 : 1);
}

export interface Puff { c: V3; r: V3 }
/** A crown of leaves: cards over soft balls that are lit as one volume, with a dark leafy inside. */
export function crown(s: Stuff, R: Rng, puffs: Puff[], o: { deep: number; mid: number; tip: number; size: number; n: number; tiles: Tile[]; far?: boolean; sway?: number }) {
  const deep = rgb(o.deep), mid = rgb(o.mid), tip = rgb(o.tip), mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; let y0 = 1e9, y1 = -1e9, cx = 0, cz = 0, W = 0; for (const p of puffs) { y0 = Math.min(y0, p.c[1] - p.r[1]); y1 = Math.max(y1, p.c[1] + p.r[1]); cx += p.c[0] / puffs.length; cz += p.c[2] / puffs.length; } for (const p of puffs) W = Math.max(W, Math.hypot(p.c[0] - cx, p.c[2] - cz) + p.r[0]);
  const C: V3 = [cx, y0 + (y1 - y0) * 0.3, cz], soft = (q: V3, d: V3): V3 => [d[0] * 0.6 + ((q[0] - C[0]) / W) * 0.55, d[1] * 0.6 + ((q[1] - C[1]) / (y1 - C[1])) * 0.55 + 0.2, d[2] * 0.6 + ((q[2] - C[2]) / W) * 0.55], paint = (q: V3, d: V3, k = 1, up = 0): V => { const a = Math.max(0, Math.min(1, 0.1 + up + 0.5 * smooth(y0, y1, q[1]) + 0.38 * d[1] + 0.14 * (Math.hypot(q[0] - cx, q[2] - cz) / W))), c = a < 0.5 ? mix(deep, mid, a * 2) : mix(mid, tip, a * 2 - 1); return [c[0] * k, c[1] * k, c[2] * k]; }, D = tileUV('dense'), sway = o.sway ?? 0.3;
  puffs.forEach((p, n) => {
    const q = o.far ? 0.94 : 0.66; s.leaves.blob(o.far ? p.c : [p.c[0], p.c[1] + p.r[1] * 0.12, p.c[2]], [p.r[0] * q, p.r[1] * q * (o.far ? 1 : 0.86), p.r[2] * q], s.tier || o.far ? 1 : 0, 16, (_y, d) => paint([p.c[0] + d[0] * p.r[0], p.c[1] + d[1] * p.r[1], p.c[2] + d[2] * p.r[2]], d, 1, o.far ? 0.12 : 0.22), { lump: o.far ? 0.09 : 0.06, seed: n * 2.3 + cx, sway: sway * 0.6, uv: (d) => [D.u0 + (D.u1 - D.u0) * (0.5 + d[0] * 0.48), D.v0 + (D.v1 - D.v0) * (0.5 + (d[1] * 0.6 + d[2] * 0.4) * 0.48)] }); if (o.far) return;
    const m = Math.max(5, Math.round(o.n * (p.r[0] * p.r[0]) * (s.tier > 1 ? 0.125 : s.tier ? 0.085 : 0.033))), spin = R.range(0, TAU); for (let i = 0; i < m; i++) { const y = 1 - (1.94 * (i + 0.5)) / m, a = i * 2.39996 + spin, e = Math.sqrt(1 - y * y), d: V3 = [Math.cos(a) * e, y, Math.sin(a) * e], z = R.range(0.84, 1.03), at: V3 = [p.c[0] + d[0] * p.r[0] * z, p.c[1] + d[1] * p.r[1] * z, p.c[2] + d[2] * p.r[2] * z], w = nm([d[0] + R.range(-0.45, 0.45), d[1] + R.range(-0.2, 0.5), d[2] + R.range(-0.45, 0.45)]), x0 = nm(cr(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w)), yy = cr(w, x0), t = R.range(0, TAU), S = o.size * R.range(0.8, 1.25) * (s.tier > 1 ? 1 : s.tier ? 1.15 : 1.6), c = Math.cos(t) * S, z2 = Math.sin(t) * S; s.leaves.card(at, [x0[0] * c + yy[0] * z2, x0[1] * c + yy[1] * z2, x0[2] * c + yy[2] * z2], [yy[0] * c - x0[0] * z2, yy[1] * c - x0[1] * z2, yy[2] * c - x0[2] * z2], o.tiles[i % o.tiles.length], (v) => { const k = soft([at[0] + v[0], at[1] + v[1], at[2] + v[2]], d); return [k[0] + (v[0] * 0.2) / S, k[1] + (v[1] * 0.2) / S, k[2] + (v[2] * 0.2) / S]; }, R.next(), () => paint(at, d, R.range(0.9, 1.1)), sway, 16, R.chance(0.5)); }
  });
}

/** An old trunk: fluted, leaning, with roots that run out over the ground. Returns the middle of its top. */
export function trunk(g: Sculpt, R: Rng, p: V3, h: number, r: number, o: { col: number; dark: number; lean?: [number, number]; roots?: number; ground?: (x: number, z: number) => number; twist?: number; top?: number }): V3 {
  const [lx, lz] = o.lean ?? [0, 0], n = share < 0.5 ? 5 : 9, f = [R.range(0, 6), R.range(0, 6)], tw = o.twist ?? 0.6, top = o.top ?? 0.5, rings = Array.from({ length: n + 2 }, (_, i) => { const v = i === 0 ? -0.06 : (i - 1) / n, w = r * (top + (1 - top) * (1 - v) ** 1.3 + 0.75 * Math.exp(-Math.max(0, v) * 11)); return { y: p[1] + v * h, x: w, cx: p[0] + lx * v * v + 0.12 * r * Math.sin(v * 6 + f[0]), cz: p[2] + lz * v * v + 0.12 * r * Math.sin(v * 5 + f[1]) }; });
  g.mat('bark', 0.7).loft(rings, 18, { along: true, shape: (a, i) => { const v = i / n; return 1 + (0.1 + 0.16 * Math.exp(-v * 7)) * Math.sin(a * 5 + v * tw * 6 + f[0]) + 0.05 * Math.sin(a * 9 - v * 7 + f[1]); }, paint: (q, a, i) => { const v = i / n, k = Math.sin(a * 5 + v * tw * 6 + f[0]); return mixHex(mixHex(o.col, o.dark, 0.35 - 0.35 * k), o.dark, 0.55 * smooth(0.16, 0, v) + 0.18 * (Math.sin(q[1] * 3.1 + a * 2) > 0.6 ? 1 : 0)); } });
  const m = o.roots ?? 6; for (let i = 0; i < m; i++) { const a = (i / m) * TAU + R.range(-0.25, 0.25), L = r * R.range(1.9, 3.3), c = Math.cos(a), s = Math.sin(a), bend = R.range(-0.5, 0.5), P: V3[] = [], e = share < 0.5 ? 3 : 5; for (let q = 0; q <= e; q++) { const u = q / e, d = r * 0.75 + L * u, b = a + bend * u * u, x = p[0] + Math.cos(b) * d, z = p[2] + Math.sin(b) * d, y = o.ground ? o.ground(x, z) : p[1]; P.push([x, y + r * (0.62 * (1 - u) ** 2.2 + 0.05 - 0.24 * u), z]); } void c; void s; g.mat('bark', 0.9).tube(P, e < 5 ? [r * 0.4, r * 0.29, r * 0.17, r * 0.07] : [r * 0.4, r * 0.34, r * 0.27, r * 0.2, r * 0.14, r * 0.07], 8, { up: [0, 1, 0], col: (k, j) => mixHex(tone(o.col, 0.9 - 0.06 * k), o.dark, j % 3 === 0 ? 0.45 : 0.12) }); }
  return [p[0] + lx, p[1] + h, p[2] + lz];
}

/** Anything thin that swings: a net (kind 0), wool (1) or cloth (2). `f` gives the place for u, v; v = 0 is where it hangs. */
export function netting(N: Skin, f: (u: number, v: number) => V3, nu: number, nv: number, w: number, h: number, col: number, swing: number, kind = 0, paint?: (u: number, v: number) => number) {
  const from = N.n; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), a = f(Math.min(1, u + 0.02), v), a0 = f(Math.max(0, u - 0.02), v), b = f(u, Math.min(1, v + 0.02)), b0 = f(u, Math.max(0, v - 0.02)), d: V3 = [a[0] - a0[0], a[1] - a0[1], a[2] - a0[2]], e: V3 = [b[0] - b0[0], b[1] - b0[1], b[2] - b0[2]], n: V3 = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], l = Math.hypot(...n) || 1; N.v(p, [n[0] / l, n[1] / l, n[2] / l], paint?.(u, v) ?? tone(col, 0.86 + 0.14 * Math.sin(u * 9 + v * 3)), 0, u * w, v * h, 11); N.x('nt', u * w, v * h, swing * v * v * (1.2 - 0.2 * v), kind); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = from + j * (nu + 1) + i; N.f(q, q + 1, q + nu + 2, q + nu + 1); }
}
/** A lantern around a point. */
export const lantern = (g: Sculpt, x: number, y: number, z: number, r: number, glow: number, col = 0xffc27a) => g.mat('metal', 2).color(0x555c5c).turnAt(x, y - r * 1.5, z, [[0, 0], [r, 0], [r * 1.05, r * 0.3], [r * 0.3, r * 0.4]], 8).turnAt(x, y + r * 1.1, z, [[r * 1.1, 0], [r * 0.8, r * 0.5], [r * 0.2, r * 0.9], [0, r * 1.1]], 8).mat('plain').color(col, glow).turnAt(x, y - r * 1.2, z, [[r * 0.75, 0], [r * 0.88, r * 1.1], [r * 0.72, r * 2.3]], 8);
