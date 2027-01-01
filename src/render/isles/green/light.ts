import * as THREE from 'three';
import type { Kind, Pieces } from '../../../world/isles/stuff';
import { Stuff } from '../stuff';

/**
 * The same things with far fewer corners, for the weakest phones (level 0): every separate piece of a mesh is laid into a box of its own directions, the box is
 * cut into cells about `c` metres big (at least two along every side that is not flat), and each cell keeps one corner. A bevelled stone becomes a plain
 * one, a round pole a square one, a board a sheet with two sides; paintings stay as they are, pieces smaller than `least` metres go.
 */
export function lighten(g: THREE.BufferGeometry, c: number, least = 0.14): THREE.BufferGeometry {
  const I = g.index!.array, P = g.getAttribute('position').array as Float32Array, NA = g.getAttribute('normal'), n = P.length / 3, weld = new Int32Array(n), seen = new Map<string, number>(), up = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 500)},${Math.round(P[i * 3 + 1] * 500)},${Math.round(P[i * 3 + 2] * 500)}`, w = seen.get(k); if (w === undefined) { seen.set(k, i); weld[i] = i; } else weld[i] = w; up[i] = i; }
  const top = (i: number) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }; for (let t = 0; t < I.length; t += 3) { const a = top(weld[I[t]]), b = top(weld[I[t + 1]]), d = top(weld[I[t + 2]]); up[b] = a; up[top(d)] = a; } const parts = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = top(weld[i]), l = parts.get(r); if (l) l.push(i); else parts.set(r, [i]); } const size = new Map<number, number>(); for (let t = 0; t < I.length; t += 3) { const r = top(weld[I[t]]); size.set(r, (size.get(r) ?? 0) + 1); }
  const cell = new Int32Array(n).fill(-1), at: number[] = [], key = new Map<number, number>(); let base = 0;
  for (const [root, L] of parts) {
    const m = [0, 0, 0]; for (const i of L) for (let k = 0; k < 3; k++) m[k] += P[i * 3 + k] / L.length; const C = [0, 0, 0, 0, 0, 0]; for (const i of L) { const x = P[i * 3] - m[0], y = P[i * 3 + 1] - m[1], z = P[i * 3 + 2] - m[2]; C[0] += x * x; C[1] += y * y; C[2] += z * z; C[3] += x * y; C[4] += y * z; C[5] += x * z; }
    // its own directions: a few turns that make the spread of its corners independent along them
    const A = [[C[0], C[3], C[5]], [C[3], C[1], C[4]], [C[5], C[4], C[2]]], V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (let s = 0; s < 9; s++) { const [p, q] = [[0, 1], [0, 2], [1, 2]][s % 3]; if (Math.abs(A[p][q]) < 1e-9) continue; const th = 0.5 * Math.atan2(2 * A[p][q], A[p][p] - A[q][q]), co = Math.cos(th), si = Math.sin(th); for (let k = 0; k < 3; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = a * co + b * si; A[k][q] = b * co - a * si; } for (let k = 0; k < 3; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = a * co + b * si; A[q][k] = b * co - a * si; } for (let k = 0; k < 3; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = a * co + b * si; V[k][q] = b * co - a * si; } }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], uv = (i: number, k: number) => (P[i * 3] - m[0]) * V[0][k] + (P[i * 3 + 1] - m[1]) * V[1][k] + (P[i * 3 + 2] - m[2]) * V[2][k]; for (const i of L) for (let k = 0; k < 3; k++) { const v = uv(i, k); if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } const E = [0, 1, 2].map((k) => hi[k] - lo[k]), big = Math.max(...E); if (big < least) continue; const n0 = L[0], paint = Math.min(...E) < 0.05 && L.every((i) => NA.getX(i) * NA.getX(n0) + NA.getY(i) * NA.getY(n0) + NA.getZ(i) * NA.getZ(n0) > 0.98); if (paint || ((size.get(root) ?? 0) <= 12 && Math.min(...E) > 0.075)) { const own = new Map<number, number>(); for (const i of L) { let w = own.get(weld[i]); if (w === undefined) { own.set(weld[i], (w = base++)); at[w] = i; } cell[i] = w; } continue; } const N = E.map((e) => (e < Math.min(0.075, big * 0.12) ? 1 : Math.max(2, Math.min(40, Math.round(e / c))))), best = new Map<number, [number, number]>();
    for (const i of L) { const u = [0, 1, 2].map((k) => (E[k] > 1e-6 ? (uv(i, k) - lo[k]) / E[k] : 0)), j = [0, 1, 2].map((k) => Math.min(N[k] - 1, Math.floor(u[k] * N[k] * 0.9999))), id = base + j[0] + N[0] * (j[1] + N[1] * j[2]), far = [0, 1, 2].reduce((s, k) => s + Math.abs(u[k] - 0.5) * (j[k] === 0 || j[k] === N[k] - 1 ? 1 : -0.2), 0), b = best.get(id); cell[i] = id; if (!b || far > b[0]) best.set(id, [far, i]); } for (const [id, [, i]] of best) at[id] = i; base += N[0] * N[1] * N[2];
  }
  // one corner for each cell and each side it looks to
  const src: number[] = [], place: number[] = [], out: number[] = [], corner = (i: number) => { const x = NA.getX(i), y = NA.getY(i), z = NA.getZ(i), ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), d = ax > ay && ax > az ? (x > 0 ? 0 : 1) : ay > az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5, k = cell[i] * 6 + d; let v = key.get(k); if (v === undefined) { v = src.length; key.set(k, v); src.push(i); place.push(at[cell[i]]); } return v; }; const had = new Set<string>();
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], d = I[t + 2], ca = cell[a], cb = cell[b], cd = cell[d]; if (ca < 0 || ca === cb || cb === cd || ca === cd) continue; const lo = Math.min(ca, cb, cd), k = ca === lo ? `${ca},${cb},${cd}` : cb === lo ? `${cb},${cd},${ca}` : `${cd},${ca},${cb}`; if (had.has(k)) continue; had.add(k); out.push(corner(a), corner(b), corner(d)); }
  const r = new THREE.BufferGeometry(); for (const [name, a0] of Object.entries(g.attributes)) { const a = a0 as THREE.BufferAttribute, s = a.itemSize, arr = new (a.array.constructor as new (n: number) => Float32Array)(src.length * s), from = name === 'position' ? place : src; for (let i = 0; i < from.length; i++) for (let k = 0; k < s; k++) arr[i * s + k] = a.array[from[i] * s + k]; r.setAttribute(name, new THREE.BufferAttribute(arr, s, a.normalized)); } r.setIndex(out); g.dispose(); return r;
}
/** Is this being built for the weakest phones? Painters use fewer corners then. */
export const plain = { on: false };
/** The island kit, lighter on level 0. */
export class Lean extends Stuff {
  private raw = false; /** smaller cells for what has to stay round; 0: leave it as it is */ fine = 1; constructor(...a: ConstructorParameters<typeof Stuff>) { super(...a); plain.on = this.tier === 0; }
  geo(b: Parameters<Stuff['geo']>[0], g: THREE.BufferGeometry) { return super.geo(b, this.tier === 0 && this.fine && !this.raw && (b === 'base' || b === 'rock' || b === 'hung') ? lighten(g, (CELL[this.k.isl.name] ?? 1) * this.fine, 0.3) : g); }
  /** Small animals stay away on level 0. */ draw<K extends Kind>(k: K, p: Pieces[K]) { if (this.tier || k !== 'floor') return this.tier === 0 && k === 'life' ? undefined : super.draw(k, p); this.raw = true; const r = super.draw(k, p); this.raw = false; return r; }
  /** Something that has to stay readable. */ clear(b: Parameters<Stuff['geo']>[0], g: THREE.BufferGeometry) { return super.geo(b, g); }
}
const CELL: Record<string, number> = { Thornback: 1.6, 'Marrow Beach': 1, 'Pearl Nape': 1.5 };
