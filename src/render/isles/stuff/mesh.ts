import * as THREE from 'three';
import { mixHex, Sculpt, tone, V3 } from '../../sculpt';

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a: V3) => Math.hypot(a[0], a[1], a[2]), unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** GLSL that takes a colour written as one number (0xrrggbb) apart again. */
export const UNPACK = 'vec3 unhex(float f){ vec3 c=vec3(floor(f/65536.),mod(floor(f/256.),256.),mod(f,256.))/255.; return c*c; }';
/** Linear 0..1 parts of a colour. */
export const lin = (hex: number): V3 => [(((hex >> 16) & 255) / 255) ** 2, (((hex >> 8) & 255) / 255) ** 2, ((hex & 255) / 255) ** 2];
/** Smooth curve through points, `n` pieces. */
export const curve = (p: V3[], n: number): V3[] => { const m = p.length - 1; return Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * m, k = Math.min(m - 1, Math.floor(u)), t = u - k, a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(m, k + 2)]; return [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)) as V3; }); };

/** Extra numbers for every corner, by name and how many. */
type Extra = Record<string, { n: number; d: number[] }>;
/** Grows a mesh corner by corner, in the same format as Sculpt and GB, with any further attributes a shader wants. */
export class Skin {
  P: number[] = []; N: number[] = []; C: number[] = []; U: number[] = []; L: number[] = []; I: number[] = []; X: Extra = {};
  get n() { return this.P.length / 3; }
  v(p: V3, n: V3, hex: number, a = 0, u = 0, w = 0, lay = 0) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push((hex >> 16) & 255, (hex >> 8) & 255, hex & 255, a * 255); this.U.push(u, w); this.L.push(lay); return this.n - 1; }
  /** Numbers for the last corner. */
  x(name: string, ...v: number[]) { (this.X[name] ??= { n: v.length, d: [] }).d.push(...v); return this; }
  f(...i: number[]) { for (let k = 2; k < i.length; k++) this.I.push(i[0], i[k - 1], i[k]); return this; }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.N, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.C, (v) => Math.max(0, Math.min(255, Math.round(v)))), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('lay', new THREE.BufferAttribute(Uint8Array.from(this.L), 1));
    for (const [k, e] of Object.entries(this.X)) g.setAttribute(k, new THREE.Float32BufferAttribute(e.d, e.n)); g.setIndex(this.I); return g;
  }
}
/** Puts several geometries with the same attributes into one. The parts are thrown away. */
export function join(L: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (L.length === 1) { if (!L[0].boundingSphere) L[0].computeBoundingSphere(); return L[0]; } const out = new THREE.BufferGeometry(); let V = 0, T = 0; for (const g of L) { const n = g.getAttribute('position').count; V += n; T += g.index ? g.index.count : n; }
  for (const [k, a0] of Object.entries(L[0].attributes)) { const a = a0 as THREE.BufferAttribute, arr = new (a.array.constructor as new (n: number) => Float32Array)(V * a.itemSize); let o = 0; for (const g of L) { const b = g.getAttribute(k) as THREE.BufferAttribute; if (!b) throw new Error(`join: a part has no ${k}`); arr.set(b.array as Float32Array, o); o += b.array.length; } out.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize, a.normalized)); }
  const ix = V > 65535 ? new Uint32Array(T) : new Uint16Array(T); let o = 0, v = 0; for (const g of L) { const n = g.getAttribute('position').count; if (g.index) { const s = g.index.array; for (let i = 0; i < s.length; i++) ix[o++] = s[i] + v; } else for (let i = 0; i < n; i++) ix[o++] = i + v; v += n; g.dispose(); } out.setIndex(new THREE.BufferAttribute(ix, 1)); out.computeBoundingSphere(); return out;
}
/** Give every corner of a finished geometry more numbers, worked out from its place. */
export function tag(g: THREE.BufferGeometry, name: string, n: number, f: (x: number, y: number, z: number, i: number) => number[]) { const p = g.getAttribute('position'), a = new Float32Array(p.count * n); for (let i = 0; i < p.count; i++) a.set(f(p.getX(i), p.getY(i), p.getZ(i), i), i * n); g.setAttribute(name, new THREE.BufferAttribute(a, n)); return g; }

/** Which sides of a stone to build: everything that cannot be seen is left out. */
export type Sides = string;
/**
 * One dressed stone from its 8 corners: four of the bottom (-Z left, -Z right, +Z right, +Z left), then the same of the top.
 * Edges are bevelled by `b`. `skip` leaves out sides: t(op) b(ottom) n(-Z) s(+Z) e(+X) w(-X).
 */
export function hexa(s: Skin, c: V3[], b: number, hex: number, o: { skip?: Sides; dark?: number; a?: number; fine?: boolean } = {}) {
  const F: [string, number[]][] = [['b', [0, 1, 2, 3]], ['t', [7, 6, 5, 4]], ['n', [0, 4, 5, 1]], ['e', [1, 5, 6, 2]], ['s', [2, 6, 7, 3]], ['w', [3, 7, 4, 0]]], mid: V3 = [0, 0, 0]; for (const q of c) for (let k = 0; k < 3; k++) mid[k] += q[k] / 8;
  const at: number[][] = Array.from({ length: 8 }, () => []), skip = o.skip ?? '', low = tone(hex, o.dark ?? 0.72), ids: Record<string, number[]> = {};
  for (const [name, f] of F) { const fc: V3 = [0, 0, 0]; for (const i of f) for (let k = 0; k < 3; k++) fc[k] += c[i][k] / 4; let n = unit(cross(sub(c[f[1]], c[f[0]]), sub(c[f[2]], c[f[0]]))); if (dot(n, sub(fc, mid)) < 0) n = [-n[0], -n[1], -n[2]]; const r: number[] = []; for (const i of f) { const d = sub(fc, c[i]), l = len(d), p = b > 0 ? add(c[i], d, Math.min(0.4, (b * 1.4) / l)) : c[i], id = skip.includes(name) && b <= 0 ? -1 : s.v(p, n, i < 4 ? low : hex, o.a ?? 0); r.push(id); at[i].push(id); } ids[name] = r; }
  const out = (i: number[]) => { if (i.some((q) => q < 0)) return; const P = (q: number): V3 => [s.P[q * 3], s.P[q * 3 + 1], s.P[q * 3 + 2]], n = cross(sub(P(i[1]), P(i[0])), sub(P(i[2]), P(i[0]))); dot(n, sub(P(i[0]), mid)) >= 0 ? s.f(...i) : s.f(...[...i].reverse()); };
  for (const [name] of F) if (!skip.includes(name)) out(ids[name]); if (b <= 0) return;
  // a bevel along each edge (also next to sides that are left out, so that no light falls through the joints) and a small cap on each corner
  for (let a = 0; a < 6; a++) for (let e = a + 1; e < 6; e++) { const A = F[a][1], E = F[e][1], both = A.filter((q) => E.includes(q)); if (both.length !== 2) continue; if (skip.includes(F[a][0]) && skip.includes(F[e][0])) continue; const [p, q] = both, x = ids[F[a][0]], y = ids[F[e][0]]; out([x[A.indexOf(p)], x[A.indexOf(q)], y[E.indexOf(q)], y[E.indexOf(p)]]); } if (o.fine !== false) for (const q of at) if (q.length === 3) out(q);
}
/** A roughly rectangular stone: middle, size, turn, and how irregular (`j`, metres) its corners are. */
export function brick(s: Skin, rnd: () => number, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, hex: number, o: { b?: number; j?: number; skip?: Sides; tilt?: [number, number]; dark?: number; a?: number; fine?: boolean; taper?: number } = {}) {
  const cy = Math.cos(yaw), sn = Math.sin(yaw), j = o.j ?? 0.02, [ta, tb] = o.tilt ?? [0, 0], ca = Math.cos(ta), sa = Math.sin(ta), cb = Math.cos(tb), sb = Math.sin(tb), C: V3[] = [];
  for (const h of [-1, 1]) for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = h > 0 ? o.taper ?? 1 : 1; let px = (a * sx * k) / 2 + (rnd() - 0.5) * 2 * j, py = (h * sy) / 2 + (rnd() - 0.5) * 2 * j, pz = (e * sz * k) / 2 + (rnd() - 0.5) * 2 * j; [py, pz] = [py * ca - pz * sa, py * sa + pz * ca]; [px, py] = [px * cb - py * sb, px * sb + py * cb]; C.push([x + px * cy + pz * sn, y + py, z - px * sn + pz * cy]); }
  hexa(s, C, o.b ?? 0.025, hex, o);
}
/** Colour for one of many stones: the base colour, a little lighter, darker, warmer or cooler. */
export const vary = (hex: number, r: number, r2: number, k = 0.16) => mixHex(tone(hex, 1 + (r - 0.5) * 2 * k), r2 > 0.5 ? 0xb09a78 : 0x707a86, Math.abs(r2 - 0.5) * 0.3);
/** Sculpt geometry for the stone material: no texture coordinates, but moss and the colour of moss. */
export const dress = (s: Sculpt | THREE.BufferGeometry, moss: number, green: number, cut = true) => { const g = s instanceof Sculpt ? s.build() : s, u = g.getAttribute('uv') as THREE.BufferAttribute, l = g.getAttribute('lay') as THREE.BufferAttribute; for (let i = 0; i < u.count; i++) u.setXY(i, green, Math.min(0.99, moss) + (cut ? 2 : 0)); (l.array as Uint8Array).fill(0); return g; };
