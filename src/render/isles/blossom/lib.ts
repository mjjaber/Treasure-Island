import * as THREE from 'three';
import { Rng } from '../../../core/rng';
import type { Ctx } from '../../ctx';
import { Fol, LEAF, PLAIN, rgb } from '../../flora';
import { pack } from '../../florashade';
import type { Tile } from '../../leafart';
import { Sculpt, V3 } from '../../sculpt';
import { G, makeMat } from '../../materials';
import type { Kit } from '../kit';
import type { Stuff } from '../stuff';
import { MAT } from '../stuff/mats';
import { tag } from '../stuff/mesh';
import { MOST, rigOf } from '../stuff/move';

/** What the three islands of this group share: moving parts with rules of their own, flames that can be lit and put out, things that fly. */
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
/** Put a part at (x, y, z), turned by yaw, pitch and roll. */
export const pose = (m: THREE.Matrix4, x: number, y: number, z: number, yaw: number, pitch = 0, roll = 0) => m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')), one);
/** A moving part: `g` is made around its own origin, `set` puts it in its place each frame. All parts of an island are one mesh (24 at most). Plain vertex colours would become stone here, so give every surface a texture. */
export function part(s: Stuff, g: Sculpt, set: (m: THREE.Matrix4, c: Ctx, first: boolean) => void) {
  const r = rigOf(s.k), i = r.movers.length; if (i >= MOST) throw new Error(`too many moving parts on ${s.k.isl.name}`); r.movers.push({ o: [0, 0, 0], yaw: 0, v: 0, key: '', g: 1, last: NaN, i, set: (_m, c, first) => set(r.uB[i], c, first) }); r.geos.push(tag(g.build(), 'bone', 1, () => [i]));
}
/**
 * The same mesh, much coarser: corners in one cell of `c` metres move to their middle, and triangles without a face go. Every loose piece is melted on its own, with flatter cells across its thin sides,
 * so posts stay posts and painted signs stay signs. Pieces smaller than a cell go completely. `eye`: the side everybody sees it from; what looks away from there is left out.
 */
export function thin(g: THREE.BufferGeometry, c: number, eye?: V3) {
  const P = g.getAttribute('position'), I = g.index!, n = P.count, up = new Int32Array(n), at = new Map<number, number>(), find = (k: number) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k; };
  for (let k = 0; k < n; k++) { const key = (Math.round(P.getX(k) * 200) + 131072) * 68719476736 + (Math.round(P.getY(k) * 200) + 65536) * 262144 + Math.round(P.getZ(k) * 200) + 131072, o = at.get(key); up[k] = o ?? k; if (o === undefined) at.set(key, k); } for (let k = 0; k < I.count; k += 3) { const a = find(I.getX(k)); up[find(I.getX(k + 1))] = a; up[find(I.getX(k + 2))] = a; }
  const B = new Map<number, number[]>(); for (let k = 0; k < n; k++) { const r = find(k), b = B.get(r), x = P.getX(k), y = P.getY(k), z = P.getZ(k); if (!b) B.set(r, [x, y, z, x, y, z, B.size]); else { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z); } }
  const cells = new Map<number, number>(), id = new Int32Array(n), M: number[] = [], cell = (v: number, lo: number, hi: number) => { const w = Math.max(0.03, Math.min(c, (hi - lo) * 0.62)); return Math.floor((v - (lo + hi) / 2) / w) + 512; };
  for (let k = 0; k < n; k++) { const b = B.get(find(k))!, x = P.getX(k), y = P.getY(k), z = P.getZ(k), gone = Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < c * 0.9, key = gone ? -1 - b[6] : ((b[6] * 1024 + cell(x, b[0], b[3])) * 1024 + cell(y, b[1], b[4])) * 1024 + cell(z, b[2], b[5]); let q = cells.get(key); if (q === undefined) { cells.set(key, (q = M.length / 4)); M.push(0, 0, 0, 0); } id[k] = q; M[q * 4] += x; M[q * 4 + 1] += y; M[q * 4 + 2] += z; M[q * 4 + 3]++; }
  const J: number[] = [], to = new Int32Array(n).fill(-1), from: number[] = [], seen = new Set<number>(), m = M.length / 4; for (let k = 0; k < I.count; k += 3) { const v = [I.getX(k), I.getX(k + 1), I.getX(k + 2)], [a, b, d] = v.map((q) => id[q]); if (a === b || b === d || a === d) continue; if (eye) { const e = (q: number, w: number) => M[q * 4 + w] / M[q * 4 + 3], u = [0, 1, 2].map((w) => e(b, w) - e(a, w)), v = [0, 1, 2].map((w) => e(d, w) - e(a, w)), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (eye[0] * x[0] + eye[1] * x[1] + eye[2] * x[2] < -0.35 * Math.hypot(...x)) continue; } const lo = Math.min(a, b, d), key = a === lo ? (a * m + b) * m + d : b === lo ? (b * m + d) * m + a : (d * m + a) * m + b; if (seen.has(key)) continue; seen.add(key); for (const q of v) { if (to[q] < 0) { to[q] = from.length; from.push(q); } J.push(to[q]); } }
  const o = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) { const w = a.itemSize, src = a.array, A = new (src.constructor as new (n: number) => typeof src)(from.length * w); from.forEach((q, k) => { for (let e = 0; e < w; e++) A[k * w + e] = src[q * w + e]; }); if (name === 'position') from.forEach((q, k) => { const e = id[q] * 4; for (let d = 0; d < 3; d++) A[k * 3 + d] = M[e + d] / M[e + 3]; }); o.setAttribute(name, new THREE.BufferAttribute(A, w, a.normalized)); } o.setIndex(J); o.computeBoundingSphere(); return o;
}
/** On the lowest level everything that goes into the island's meshes is thinned out: small things there, smaller than `c`, would only cost time. */
export function slim(s: Stuff, c: number) { if (!s.tier) { const geo = s.geo.bind(s); CELL.set(s, [c]); s.geo = (b, g) => geo(b, b === 'base' || b === 'rock' || b === 'hung' ? thin(g, ...CELL.get(s)!) : g); } return s; }
const CELL = new WeakMap<Stuff, [number, V3?]>();
/** Put something that must stay readable on the lowest level, because a riddle needs it. */
export const clear = (s: Stuff, g: Sculpt, c = 0.05, eye?: V3) => { const o = CELL.get(s); if (o) CELL.set(s, [c, eye]); s.put(g); if (o) CELL.set(s, o); };
/** Four corners, drawn once for every flame. */
const quad = (n: number, A: Record<string, [number[], number]>) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, [d, s]] of Object.entries(A)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(d), s)); g.instanceCount = n; return g; };
/** Flames that grow and die: `to(n, c)` says how big flame n should be now (0 = out, 1 = as given). One draw for all of them. */
export class Flames {
  private A: number[] = []; private B: number[] = []; private C: number[] = []; private v: number[] = []; private mesh: THREE.Mesh | null = null; private own: number[] = [];
  /** Returns the number of the flame. `kind`: 0 candle, 1 flame. */
  add(p: V3, h: number, wide: number, kind: number, halo: number, col = 0xff9a40, tint = false) { const n = this.v.length, c = [((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255, tint ? 1 : 0], r = Math.abs(Math.sin(p[0] * 12.9 + p[2] * 78.2)); this.A.push(...p, h); this.B.push(r, wide, kind, 1); this.C.push(...c); this.own.push(n); if (halo) { this.A.push(p[0], p[1] + h * 0.45, p[2], halo); this.B.push(r, 1, 2, 1); this.C.push(...c); this.own.push(n); } this.v.push(-1); return n; }
  build(k: Kit) { const n = this.own.length; if (!n) return; const m = (this.mesh = new THREE.Mesh(quad(n, { iA: [this.A, 4], iB: [this.B, 4], iC: [this.C, 4] }), MAT.flame())); m.frustumCulled = false; m.renderOrder = 9; m.matrixAutoUpdate = false; k.add(m, false); }
  live(c: Ctx, to: (n: number) => number) {
    const g = this.mesh?.geometry; if (!g) return; let hot = false; for (let n = 0; n < this.v.length; n++) { const w = to(n), o = this.v[n]; if (o === w) continue; this.v[n] = o < 0 ? w : w > o ? Math.min(w, o + c.dt * 1.6) : Math.max(w, o - c.dt * 3); hot = true; } if (!hot) return;
    const a = g.getAttribute('iA') as THREE.InstancedBufferAttribute, b = g.getAttribute('iB') as THREE.InstancedBufferAttribute; for (let q = 0; q < this.own.length; q++) { const v = this.v[this.own[q]]; a.setW(q, this.A[q * 4 + 3] * (0.25 + 0.75 * v) * (v > 0.01 ? 1 : 0)); b.setW(q, this.B[q * 4 + 3] * Math.min(1, v * 1.5)); } a.needsUpdate = b.needsUpdate = true;
  }
}
/** The same little model many times, moved by the graphics card. `I`: numbers for each copy, by attribute (groups of four). `move`: GLSL that changes `wp` and `wn`; it may read the attributes, `t` (seconds) and `uNight`. `vary`: values handed on to `frag`. */
export function swarm(k: Kit, name: string, g: Sculpt, I: Record<string, number[]>, move: string, o: { frag?: string; shadow?: boolean; order?: number; side?: THREE.Side; vary?: string } = {}) {
  const src = g.build(), q = new THREE.InstancedBufferGeometry(); for (const [n, a] of Object.entries(src.attributes)) q.setAttribute(n, a as THREE.BufferAttribute); q.setIndex(src.index); let n = 0; for (const [a, d] of Object.entries(I)) { q.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(d), 4)); n = d.length / 4; } q.instanceCount = n;
  const mat = (mats[name] ??= makeMat('base', { side: o.side, vhead: Object.keys(I).map((a) => `attribute vec4 ${a};`).join('') + (o.vary ?? '') + 'vec3 spin(vec3 v,float a){ float c=cos(a),s=sin(a); return vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s); } vec3 nod(vec3 v,float a){ float c=cos(a),s=sin(a); return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c); } vec3 roll(vec3 v,float a){ float c=cos(a),s=sin(a); return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z); }', wvert: `{ ${move} }`, fhead: o.vary, frag: o.frag }));
  const m = new THREE.Mesh(q, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; if (o.order) m.renderOrder = o.order; k.add(m, !!o.shadow); return m;
}
const mats: Record<string, THREE.ShaderMaterial> = {};
/** Smooth 0..1. */
export const ease = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Turn a towards b by at most `k`. */
export const toward = (a: number, b: number, k: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d) < k ? a + d : a + Math.sign(d) * k; };
export { G };

const lin3 = (h: number, k = 1): V3 => [16, 8, 0].map((q) => (((h >> q) & 255) / 255) ** 2 * k) as V3;
export interface Ball { c: V3; r: V3 }
/** Leaves and blossom on round boughs, in world metres. `n` cards per square metre or so, each `size` half wide; dark inside and below, bright on top. */
export function boughs(f: Fol, balls: Ball[], o: { size: number; n: number; tiles: Tile[]; deep: number; mid: number; tip: number; seed: number; sway?: number; under?: number }) {
  const R = new Rng(o.seed), deep = rgb(o.deep), mid = rgb(o.mid), tip = rgb(o.tip), C: V3 = [0, 0, 0]; let y0 = 1e9, y1 = -1e9, W = 1; for (const b of balls) { C[0] += b.c[0] / balls.length; C[2] += b.c[2] / balls.length; y0 = Math.min(y0, b.c[1] - b.r[1]); y1 = Math.max(y1, b.c[1] + b.r[1]); } C[1] = y0 + (y1 - y0) * 0.3; for (const b of balls) W = Math.max(W, Math.hypot(b.c[0] - C[0], b.c[2] - C[2]) + b.r[0]);
  const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; balls.forEach((b, bi) => { const area = b.r[0] * b.r[2] + b.r[1] * (b.r[0] + b.r[2]), m = Math.max(4, Math.round(o.n * area)); for (let k = 0; k < m; k++) {
    const inner = k % 4 === 0, y = 1 - (2 * (k + 0.5)) / m, a = k * 2.39996 + bi, e = Math.sqrt(1 - y * y), d: V3 = [Math.cos(a) * e, y, Math.sin(a) * e]; if (y < -0.45 && R.chance(o.under ?? 0.5)) continue; const q = inner ? 0.5 : R.range(0.8, 1.04), p: V3 = [b.c[0] + d[0] * b.r[0] * q, b.c[1] + d[1] * b.r[1] * q, b.c[2] + d[2] * b.r[2] * q];
    const g: V3 = [(p[0] - C[0]) / W, (p[1] - C[1]) / (y1 - C[1]), (p[2] - C[2]) / W], n: V3 = [d[0] * 0.7 + g[0] * 0.6, d[1] * 0.7 + g[1] * 0.5 + 0.2, d[2] * 0.7 + g[2] * 0.6], h = (p[1] - y0) / (y1 - y0), lit = Math.max(0, Math.min(1, 0.1 + 0.45 * h + 0.32 * d[1] + 0.18 * Math.hypot(g[0], g[2]))) * (inner ? 0.55 : 1), c = lit < 0.5 ? mix3(deep, mid, lit * 2) : mix3(mid, tip, lit * 2 - 1);
    const w: V3 = [d[0] + R.range(-0.5, 0.5), d[1] + R.range(-0.25, 0.5), d[2] + R.range(-0.5, 0.5)], wl = Math.hypot(...w) || 1, N: V3 = [w[0] / wl, w[1] / wl, w[2] / wl], ref: V3 = Math.abs(N[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x: V3 = [ref[1] * N[2] - ref[2] * N[1], ref[2] * N[0] - ref[0] * N[2], ref[0] * N[1] - ref[1] * N[0]], xl = Math.hypot(...x), X: V3 = [x[0] / xl, x[1] / xl, x[2] / xl], Y: V3 = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]], sp = R.range(0, 6.28), cs = Math.cos(sp), sn = Math.sin(sp), s = o.size * R.range(0.8, 1.25) * (inner ? 1.3 : 1);
    f.card(p, [(X[0] * cs + Y[0] * sn) * s, (X[1] * cs + Y[1] * sn) * s, (X[2] * cs + Y[2] * sn) * s], [(Y[0] * cs - X[0] * sn) * s, (Y[1] * cs - X[1] * sn) * s, (Y[2] * cs - X[2] * sn) * s], o.tiles[k % o.tiles.length], (v) => [n[0] + (v[0] * 0.3) / s, n[1] + (v[1] * 0.3) / s, n[2] + (v[2] * 0.3) / s], R.next(), () => c, o.sway ?? 0.3, LEAF | PLAIN, R.chance(0.5)); } });
}
/** One mesh of leaves; `flower` is the colour of the blossom on the blossom pictures. */
export function foliage(k: Kit, f: Fol, flower: number, shadow = true) { if (!f.tris) return null; const g = f.build(), w = pack(1, 1, 1), c = lin3(flower, 1.1); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, w, pack(...c)]), 4)); g.instanceCount = 1; const m = new THREE.Mesh(g, MAT.leaf()); m.frustumCulled = false; m.matrixAutoUpdate = false; return k.add(m, shadow && k.tier > 1); }
