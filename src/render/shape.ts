import * as THREE from 'three';
import type { Rng } from '../core/rng';
import { TAU } from '../core/math';

/** Builds smooth, indexed meshes for living things: tubes, blobs, sheets and rocks. Lighter and rounder than GB, which is made for carpentry. */
export type V = [number, number, number];
export interface Look { /** brightness 0..1 */ k?: number; /** 0..1 */ sway?: number; /** towards the tip colour, 0..1 */ tip?: number; /** light it gives off, 0..1 */ glow?: number; }
type Pair = [number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (p: Pair, t: number) => p[0] + (p[1] - p[0]) * t;

interface Ball { v: V[]; f: number[]; }
const ICO: Ball[] = [];
/** Unit ball as shared corners and triangles, split `det` times. */
function ico(det: number): Ball {
  if (ICO[det]) return ICO[det]; if (det === 0) { const t = (1 + Math.sqrt(5)) / 2; const v = ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as V[]).map(norm); return (ICO[0] = { v, f: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1] }); }
  const s = ico(det - 1), v = s.v.slice(), f: number[] = [], m = new Map<number, number>(); const mid = (a: number, b: number) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let i = m.get(k); if (i === undefined) { i = v.length; v.push(norm([v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]])); m.set(k, i); } return i; };
  for (let i = 0; i < s.f.length; i += 3) { const a = s.f[i], b = s.f[i + 1], c = s.f[i + 2], x = mid(a, b), y = mid(b, c), z = mid(c, a); f.push(a, x, z, b, y, x, c, z, y, x, y, z); } return (ICO[det] = { v, f });
}

export class Shape {
  pos: number[] = []; nor: number[] = []; col: number[] = []; uv: number[] = []; aux: number[] = []; lay: number[] = []; ix: number[] = [];
  /** palette slot (0 = use `rgb`), relief pattern, surface texture for what follows */
  slot = 1; pat = 0; surf = 0; rgb: V = [1, 1, 1];
  get count() { return this.pos.length / 3; }
  paint(slot: number, pat = 0, surf = 0, rgb?: number) { this.slot = slot; this.pat = pat; this.surf = surf; this.rgb = rgb === undefined ? [1, 1, 1] : [((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255]; return this; }
  vert(p: V, n: V, u: number, v: number, o: Look = {}) {
    const k = Math.sqrt(o.k ?? 1), c = this.rgb; this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(c[0] * k, c[1] * k, c[2] * k, o.glow ?? 0); this.uv.push(u, v); this.aux.push(this.slot, o.sway ?? 0, o.tip ?? 0, this.pat); this.lay.push(this.surf); return this.pos.length / 3 - 1;
  }
  /** Rounded tube along `pts`. Pairs are start and end values. */
  tube(pts: V[], r: number[], seg: number, o: { k?: Pair; sway?: Pair; tip?: Pair; glow?: Pair; cap?: boolean; flat?: number; /** the texture runs along the tube (wood) */ grain?: boolean } = {}) {
    const n = pts.length, v0 = this.count; let side: V = [1, 0, 0], len = 0; const uo = (v0 * 0.37) % 5;
    for (let i = 0; i < n; i++) {
      const d = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); if (i === 0) side = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : norm(cross([0, 1, 0], d)); side = norm(add(side, d, -dot(side, d))); const up = cross(d, side); if (i) len += Math.hypot(...sub(pts[i], pts[i - 1]));
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), sl = (r[b] - r[a]) / (Math.hypot(...sub(pts[b], pts[a])) || 1), t = i / (n - 1), q: Look = { k: o.k ? mix(o.k, t) : 1, sway: o.sway ? mix(o.sway, t) : 0, tip: o.tip ? Math.max(0, mix(o.tip, t)) : 0, glow: o.glow ? mix(o.glow, t) : 0 };
      for (let j = 0; j <= seg; j++) { const w = (j / seg) * TAU, c = Math.cos(w), s = Math.sin(w) * (o.flat ?? 1), m: V = [side[0] * c + up[0] * s, side[1] * c + up[1] * s, side[2] * c + up[2] * s]; const ua = (j / seg) * TAU * r[i] + uo, ul = len + uo; this.vert(add(pts[i], m, r[i]), norm(add(m, d, -sl)), o.grain ? ul : ua, o.grain ? ua : ul, q); }
      if (i) for (let j = 0; j < seg; j++) { const e = v0 + (i - 1) * (seg + 1) + j, f = e + seg + 1; this.ix.push(e, e + 1, f, e + 1, f + 1, f); }
    }
    if (o.cap !== false) { const d = norm(sub(pts[n - 1], pts[n - 2])), e = this.count - seg - 1, c = this.vert(add(pts[n - 1], d, r[n - 1] * 0.85), d, uo, len + uo, { k: o.k?.[1], sway: o.sway?.[1], tip: o.tip?.[1], glow: o.glow?.[1] }); for (let j = 0; j < seg; j++) this.ix.push(e + j, e + j + 1, c); }
    return this;
  }
  /** Ball or pebble. `bump` moves the surface in and out (1 = no change). */
  blob(c: V, r: V, det: number, o: { bump?: (n: V) => number; look?: (n: V) => Look; dome?: boolean } = {}) {
    const g = ico(det), v0 = this.count, i0 = this.ix.length; for (const n of g.v) { const b = o.bump ? o.bump(n) : 1, p: V = [c[0] + n[0] * r[0] * b, c[1] + n[1] * r[1] * b, c[2] + n[2] * r[2] * b]; const a = Math.acos(Math.max(-1, Math.min(1, n[1]))), h = Math.hypot(n[0], n[2]) || 1, R = (r[0] + r[1]) / 2; this.vert(p, norm([n[0] / r[0], n[1] / r[1], n[2] / r[2]]), (n[0] / h) * a * R, (n[2] / h) * a * R, o.look?.(n)); }
    for (let i = 0; i < g.f.length; i += 3) { if (o.dome && g.v[g.f[i]][1] < -0.3 && g.v[g.f[i + 1]][1] < -0.3 && g.v[g.f[i + 2]][1] < -0.3) continue; this.ix.push(v0 + g.f[i], v0 + g.f[i + 1], v0 + g.f[i + 2]); } if (o.bump) this.smooth(v0, i0); return this;
  }
  /** A sheet from u, v in 0..1. `wrap` joins u = 1 to u = 0, `flip` turns it inside out. */
  sheet(nu: number, nv: number, f: (u: number, v: number) => V, o: { wrap?: boolean; flip?: boolean; look?: (u: number, v: number) => Look; uv?: (u: number, v: number) => Pair } = {}) {
    const v0 = this.count, i0 = this.ix.length, W = nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(o.wrap && i === nu ? 0 : u, v), q = o.uv ? o.uv(u, v) : ([p[0], p[2]] as Pair); this.vert(p, [0, 1, 0], q[0], q[1], o.look?.(u, v)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * W + i, b = a + 1, c = a + W, d = c + 1; if (o.flip) this.ix.push(a, b, c, b, d, c); else this.ix.push(a, c, b, b, c, d); }
    this.smooth(v0, i0); if (o.wrap) for (let j = 0; j <= nv; j++) { const a = (v0 + j * W) * 3, b = (v0 + j * W + nu) * 3, m = norm([this.nor[a] + this.nor[b], this.nor[a + 1] + this.nor[b + 1], this.nor[a + 2] + this.nor[b + 2]]); for (let q = 0; q < 3; q++) this.nor[a + q] = this.nor[b + q] = m[q]; } return this;
  }
  /** One triangle, turned so that it faces the way its corners do. */
  private face(a: number, b: number, c: number) { const { pos: p, nor: n } = this, x = p[b * 3] - p[a * 3], y = p[b * 3 + 1] - p[a * 3 + 1], z = p[b * 3 + 2] - p[a * 3 + 2], q = p[c * 3] - p[a * 3], r = p[c * 3 + 1] - p[a * 3 + 1], s = p[c * 3 + 2] - p[a * 3 + 2], k = (y * s - z * r) * (n[a * 3] + n[b * 3] + n[c * 3]) + (z * q - x * s) * (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1]) + (x * r - y * q) * (n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2]); if (k >= 0) this.ix.push(a, b, c); else this.ix.push(a, c, b); }
  /** A block with softened edges: middle, two of its directions, half sizes. 44 triangles on 24 corners, 12 triangles if the bevel is 0. */
  block(o: V, X: V, Y: V, h: V, bevel = 0.03, look?: (p: V) => Look) {
    const A: V[] = [norm(X), [0, 0, 0], [0, 0, 0]]; A[2] = norm(cross(A[0], Y)); A[1] = cross(A[2], A[0]); const v0 = this.count, b = Math.min(bevel, h[0] * 0.45, h[1] * 0.45, h[2] * 0.45), long = h[0] >= h[1] && h[0] >= h[2] ? 0 : h[1] >= h[2] ? 1 : 2, uo = (v0 * 0.731) % 7, vo = (v0 * 0.377) % 5, id = (d: number, c: number) => v0 + d * 8 + c;
    for (let d = 0; d < 3; d++) for (let c = 0; c < 8; c++) { const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1], q = [0, 1, 2].map((e) => s[e] * (h[e] - (e === d ? 0 : b))); const p = add(add(add(o, A[0], q[0]), A[1], q[1]), A[2], q[2]), m = d === long ? (d + 1) % 3 : 3 - d - long; this.vert(p, [A[d][0] * s[d], A[d][1] * s[d], A[d][2] * s[d]], uo + q[d === long ? (d + 2) % 3 : long], vo + q[m], look?.(p)); }
    for (let d = 0; d < 3; d++) { const e = 1 << ((d + 1) % 3), f = 1 << ((d + 2) % 3), g = 1 << d; for (const s of [0, g]) { this.face(id(d, s), id(d, s | e), id(d, s | e | f)); this.face(id(d, s), id(d, s | e | f), id(d, s | f)); } if (b > 0) for (const s of [0, e]) for (const t of [0, f]) { const x = (d + 1) % 3, y = (d + 2) % 3, c = s | t; this.face(id(x, c), id(x, c | g), id(y, c | g)); this.face(id(x, c), id(y, c | g), id(y, c)); } } if (b > 0) for (let c = 0; c < 8; c++) this.face(id(0, c), id(1, c), id(2, c)); return this;
  }
  /** A beam or board from a to b, `w` wide and `t` thick along `up`. */
  beam(a: V, b: V, w: number, t: number, up: V = [0, 1, 0], bevel = 0.025, look?: (p: V) => Look) { const d = sub(b, a); return this.block([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], d, Math.abs(dot(norm(d), up)) > 0.96 ? [1, 0, 0] : up, [Math.hypot(...d) / 2, t / 2, w / 2], bevel, look); }
  /** Turned piece from [radius, height] pairs around the y axis. */
  lathe(pts: Pair[], seg: number, look?: (p: V, j: number) => Look, bump?: (a: number, j: number) => number, around = Math.max(0.3, pts[0][0])) { const n = pts.length - 1; return this.sheet(seg, n, (u, v) => { const j = Math.round(v * n), a = u * TAU, q = pts[j][0] * (bump ? bump(a, j) : 1); return [Math.cos(a) * q, pts[j][1], Math.sin(a) * q]; }, { wrap: true, look: look && ((u, v) => { const j = Math.round(v * n), a = u * TAU; return look([Math.cos(a), pts[j][1], Math.sin(a)], j); }), uv: (u, v) => [u * TAU * around, pts[Math.round(v * n)][1]] }); }
  /** Normals from the triangles, for everything since vertex v0 / index i0. */
  smooth(v0: number, i0: number) {
    const { pos, nor, ix } = this; for (let i = v0 * 3; i < nor.length; i++) nor[i] = 0;
    for (let i = i0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, x = pos[b] - pos[a], y = pos[b + 1] - pos[a + 1], z = pos[b + 2] - pos[a + 2], p = pos[c] - pos[a], q = pos[c + 1] - pos[a + 1], r = pos[c + 2] - pos[a + 2], nx = y * r - z * q, ny = z * p - x * r, nz = x * q - y * p; for (const k of [a, b, c]) { nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz; } }
    for (let i = v0 * 3; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  }
  /** Copy another shape in, turned and moved. */
  add(s: Shape, x: number, y: number, z: number, yaw = 0, scale = 1, tiltX = 0, tiltZ = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, yaw, tiltZ, 'YXZ')), new THREE.Vector3(scale, scale, scale)), e = m.elements, v0 = this.count;
    for (let i = 0; i < s.pos.length; i += 3) { const a = s.pos[i], b = s.pos[i + 1], c = s.pos[i + 2], p = s.nor[i], q = s.nor[i + 1], r = s.nor[i + 2]; this.pos.push(e[0] * a + e[4] * b + e[8] * c + e[12], e[1] * a + e[5] * b + e[9] * c + e[13], e[2] * a + e[6] * b + e[10] * c + e[14]); this.nor.push((e[0] * p + e[4] * q + e[8] * r) / scale, (e[1] * p + e[5] * q + e[9] * r) / scale, (e[2] * p + e[6] * q + e[10] * r) / scale); }
    for (const k of ['col', 'uv', 'aux', 'lay'] as const) { const d = this[k], f = s[k]; for (let i = 0; i < f.length; i++) d.push(f[i]); } for (const i of s.ix) this.ix.push(v0 + i); return this;
  }
  build(cls: number) {
    const g = new THREE.BufferGeometry(), b = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255), n = this.count, aux = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { aux[i * 4] = this.aux[i * 4] + cls * 8; aux[i * 4 + 1] = b(this.aux[i * 4 + 1]); aux[i * 4 + 2] = b(this.aux[i * 4 + 2]); aux[i * 4 + 3] = this.aux[i * 4 + 3]; }
    const nn = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nn[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.col, b), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aux', new THREE.BufferAttribute(aux, 4, true)); g.setAttribute('lay', new THREE.BufferAttribute(Uint8Array.from(this.lay), 1)); g.setIndex(this.ix); g.computeBoundingSphere(); return g;
  }
}

/** Turns a distance function (negative inside) into a smooth skin, one corner per grid cell. Good for rocks with arches and hollows. */
export function skin(f: (x: number, y: number, z: number) => number, lo: V, hi: V, cell: number) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, D = new Float32Array(nx * ny * nz), at = new Int32Array(nx * ny * nz).fill(-1), pos: V[] = [], ix: number[] = [], I = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  // blocks that are clearly inside or outside are filled with one look
  const B = 4, far = (B / 2) * 1.74 * cell * 1.35; for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let L = 0; L < nx; L += B) { const m = (B - 1) / 2, d = f(lo[0] + (L + m) * cell, lo[1] + (J + m) * cell, lo[2] + (K + m) * cell), all = Math.abs(d) < far; for (let k = K; k < Math.min(nz, K + B); k++) for (let j = J; j < Math.min(ny, J + B); j++) for (let i = L; i < Math.min(nx, L + B); i++) D[I(i, j, k)] = all ? f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell) : d; }
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let x = 0, y = 0, z = 0, n = 0; for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) { if (c & b) continue; const e = c | b, A: V = [c & 1, (c >> 1) & 1, (c >> 2) & 1], B: V = [e & 1, (e >> 1) & 1, (e >> 2) & 1], p = D[I(i + A[0], j + A[1], k + A[2])], q = D[I(i + B[0], j + B[1], k + B[2])]; if (p < 0 === q < 0) continue; const t = p / (p - q); x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; n++; }
    if (n) { at[I(i, j, k)] = pos.length; pos.push([lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell]); }
  }
  const quad = (a: number, b: number, c: number, d: number, s: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (s) ix.push(a, b, c, a, c, d); else ix.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const d = D[I(i, j, k)] < 0;
    if (d !== D[I(i + 1, j, k)] < 0) quad(at[I(i, j - 1, k - 1)], at[I(i, j, k - 1)], at[I(i, j, k)], at[I(i, j - 1, k)], d);
    if (d !== D[I(i, j + 1, k)] < 0) quad(at[I(i - 1, j, k - 1)], at[I(i - 1, j, k)], at[I(i, j, k)], at[I(i, j, k - 1)], d);
    if (d !== D[I(i, j, k + 1)] < 0) quad(at[I(i - 1, j - 1, k)], at[I(i, j - 1, k)], at[I(i, j, k)], at[I(i - 1, j, k)], d); }
  const e = cell * 0.5, nor = pos.map((p): V => norm([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)])); return { pos, nor, ix };
}
export const jitter = (r: Rng, v: number) => (r.next() - 0.5) * 2 * v;
