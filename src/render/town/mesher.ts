import * as THREE from 'three';
import { S, Surf } from '../surf';
import { Rng } from '../../core/rng';
import { TAU } from '../../core/math';

/**
 * A fast mesh builder for whole villages. Unlike GB it writes indexed triangles straight into typed arrays and knows the
 * true normal of every shape, so edges can be rounded and nothing has to be smoothed afterwards.
 * One Mesher has several layers (walls, furniture, small things, cloth, ...) that become separate meshes, see LAYER.
 */
export type V3 = [number, number, number];
export const LAYER = { shell: 0, furn: 1, fine: 2, pave: 3, cloth: 4, water: 5, trim: 6 } as const;
export type Layer = keyof typeof LAYER;
const LAYERS = 7;
/** A light that is painted into the surfaces around it (see bake). */
export interface Lamp { x: number; y: number; z: number; r: number; k: number; ghost: boolean; }
/** Places where something burns: read by hearth.ts. */
export interface Hearth { x: number; y: number; z: number; s: number; kind: 'smoke' | 'fire' | 'ghost'; }

class Buf {
  p = new Float32Array(3 * 2048); n = new Int8Array(4 * 2048); c = new Uint8Array(4 * 2048); u = new Float32Array(2 * 2048); e = new Uint8Array(4 * 2048); i = new Uint32Array(3 * 4096); nv = 0; ni = 0;
  room(v: number, t: number) {
    let cap = this.p.length / 3;
    if (this.nv + v > cap) {
      while (this.nv + v > cap) cap *= 2;
      const grow = <T extends Float32Array | Int8Array | Uint8Array>(a: T, k: number): T => { const b = new (a.constructor as new (n: number) => T)(cap * k); b.set(a as never); return b; };
      this.p = grow(this.p, 3); this.n = grow(this.n, 4); this.c = grow(this.c, 4); this.u = grow(this.u, 2); this.e = grow(this.e, 4);
    }
    let ci = this.i.length; if (this.ni + t * 3 > ci) { while (this.ni + t * 3 > ci) ci *= 2; const b = new Uint32Array(ci); b.set(this.i); this.i = b; }
  }
}

/** Corner template of a box with rounded edges: 4 corners per face, then the strips and corner pieces between them. */
const BOX = (() => {
  const P: number[] = [], id = (a: number, s: number, cu: number, cv: number) => (a * 2 + s) * 4 + cu + cv * 2, quads: number[] = [], edges: number[] = [], corners: number[] = [];
  for (let a = 0; a < 3; a++) for (let s = 0; s < 2; s++) for (let cv = 0; cv < 2; cv++) for (let cu = 0; cu < 2; cu++) P.push(a, s, cu, cv);
  for (let f = 0; f < 6; f++) quads.push(f * 4, f * 4 + 1, f * 4 + 3, f * 4 + 2);
  // corner of face (a, sa) where the other axes take the signs in q
  const at = (a: number, q: number[]) => id(a, q[a], q[(a + 1) % 3], q[(a + 2) % 3]);
  for (let c = 0; c < 3; c++) { const a = (c + 1) % 3, b = (c + 2) % 3; for (let sa = 0; sa < 2; sa++) for (let sb = 0; sb < 2; sb++) { const q0 = [0, 0, 0], q1 = [0, 0, 0]; q0[a] = q1[a] = sa; q0[b] = q1[b] = sb; q1[c] = 1; edges.push(at(a, q0), at(a, q1), at(b, q1), at(b, q0)); } }
  for (let k = 0; k < 8; k++) { const q = [k & 1, (k >> 1) & 1, k >> 2]; corners.push(at(0, q), at(1, q), at(2, q)); }
  return { P, quads, edges, corners };
})();
/** Unit spheres made of triangles, shared corners. */
const sphere = (g: THREE.BufferGeometry) => {
  const a = g.getAttribute('position'), at = new Map<string, number>(), p: number[] = [], ix: number[] = [];
  for (let i = 0; i < a.count; i++) { const k = `${Math.round(a.getX(i) * 1e4)},${Math.round(a.getY(i) * 1e4)},${Math.round(a.getZ(i) * 1e4)}`; let j = at.get(k); if (j === undefined) { j = p.length / 3; at.set(k, j); p.push(a.getX(i), a.getY(i), a.getZ(i)); } ix.push(j); }
  g.dispose(); return { p, ix };
};
/** By level of detail: -1 has 8 triangles, 0 20, 0.5 32, 1 80, 2 180, 3 320. */
const ICO: Record<number, { p: number[]; ix: number[] }> = { [-1]: sphere(new THREE.OctahedronGeometry(1, 0)), 0: sphere(new THREE.IcosahedronGeometry(1, 0)), 0.5: sphere(new THREE.OctahedronGeometry(1, 1)), 1: sphere(new THREE.IcosahedronGeometry(1, 1)), 2: sphere(new THREE.IcosahedronGeometry(1, 2)), 3: sphere(new THREE.IcosahedronGeometry(1, 3)) };

/** Long building work, cut into steps of a few milliseconds: it pauses at every `yield` and goes on in the next frame. */
export type Steps = Generator<void, void>;
export class Mesher {
  bufs = Array.from({ length: LAYERS }, () => new Buf()); private b = this.bufs[0];
  /** Current frame: x, y, z axes and origin. */
  m: Float64Array = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]); private st: Float64Array[] = [];
  private cr = 1; private cg = 1; private cb = 1; private ca = 0; private lay = 0; private flag = 0; private k = 1;
  /** Random brightness per piece, and painterly blotches within it. */
  jit = 0.05; mottle = 0.045;
  private gy0 = 0; private gy1 = 1; private ga = 0;
  r: Rng; private skip = false; lamps: Lamp[] = []; hearths: Hearth[] = [];
  /** `lite`: plain edges, fewer sides, half the leaves. For machines without a graphics card. */
  constructor(seed = 1, readonly lite = false) { this.r = new Rng(seed); }

  // ---- state -------------------------------------------------------------------------------------------------------
  to(l: Layer) { this.b = this.bufs[LAYER[l]]; this.layer = l; return this; } layer: Layer = 'shell';
  /** `a`: light it gives off (or how much it sways, in the cloth layer). `night`: it only shines after dark. */
  color(hex: number, a = 0, night = false) { this.cr = ((hex >> 16) & 255) / 255; this.cg = ((hex >> 8) & 255) / 255; this.cb = (hex & 255) / 255; this.ca = a; this.flag = night ? 255 : 0; this.k = 1; return this; }
  /** Mix the current colour towards another one. */
  tint(hex: number, t: number) { this.cr += (((hex >> 16) & 255) / 255 - this.cr) * t; this.cg += (((hex >> 8) & 255) / 255 - this.cg) * t; this.cb += ((hex & 255) / 255 - this.cb) * t; return this; }
  alpha(a: number) { this.ca = a; return this; }
  shade(k: number) { this.k = k; return this; }
  mat(s: Surf) { this.lay = S[s]; return this; }
  /** Darken everything that follows towards height y0 (local), for soft contact shadows. */
  dim(y0: number, y1: number, amt: number) { const m = this.m; this.gy0 = m[10] + m[4] * y0; this.gy1 = m[10] + m[4] * y1; this.ga = amt; return this; }
  undim() { this.ga = 0; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: number | V3 = 1) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), [a, b, c] = typeof s === 'number' ? [s, s, s] : s;
    // Y * X * Z, the same order as GB.push
    return this.frame([(cy * cz + sy * sx * sz) * a, cx * sz * a, (-sy * cz + cy * sx * sz) * a, (-cy * sz + sy * sx * cz) * b, cx * cz * b, (sy * sz + cy * sx * cz) * b, sy * cx * c, -sx * c, cy * cx * c, x, y, z]);
  }
  private frame(t: number[]) {
    const m = this.m, o = new Float64Array(12); this.st.push(m);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) o[j * 3 + i] = m[i] * t[j * 3] + m[3 + i] * t[j * 3 + 1] + m[6 + i] * t[j * 3 + 2] + (j === 3 ? m[9 + i] : 0);
    this.m = o; return this;
  }
  /** Frame with its origin at `a` and its x axis pointing to `b`; returns the distance. */
  along(a: V3, b: V3, up: V3 = [0, 1, 0]) {
    let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; const L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L; if (Math.abs(x * up[0] + y * up[1] + z * up[2]) > 0.98) up = Math.abs(y) > 0.9 ? [0, 0, 1] : [0, 1, 0];
    let zx = y * up[2] - z * up[1], zy = z * up[0] - x * up[2], zz = x * up[1] - y * up[0]; const q = Math.hypot(zx, zy, zz); zx /= q; zy /= q; zz /= q;
    const yx = zy * z - zz * y, yy = zz * x - zx * z, yz = zx * y - zy * x; this.frame([x, y, z, yx, yy, yz, zx, zy, zz, a[0], a[1], a[2]]); return L;
  }
  pop() { this.m = this.st.pop()!; return this; }
  /** Current frame applied to a point. */
  at(x: number, y: number, z: number): V3 { const m = this.m; return [m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]]; }
  private scale() { const m = this.m; return Math.hypot(m[3], m[4], m[5]); }
  /** Something here gives light after dark: nearby surfaces get a warm (or ghostly) glow painted in. */
  lamp(x: number, y: number, z: number, r = 7, k = 1, ghost = false) { const p = this.at(x, y, z); this.lamps.push({ x: p[0], y: p[1], z: p[2], r: r * this.scale(), k, ghost }); return this; }
  hearth(kind: Hearth['kind'], x: number, y: number, z: number, s = 1) { const p = this.at(x, y, z); this.hearths.push({ kind, x: p[0], y: p[1], z: p[2], s: s * this.scale() }); return this; }

  // ---- raw corners and triangles -----------------------------------------------------------------------------------
  /** One corner; the caller has made room. Returns its number. */
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, k = 1) {
    const m = this.m, b = this.b, i = b.nv++; const X = m[0] * x + m[3] * y + m[6] * z + m[9], Y = m[1] * x + m[4] * y + m[7] * z + m[10], Z = m[2] * x + m[5] * y + m[8] * z + m[11];
    b.p[i * 3] = X; b.p[i * 3 + 1] = Y; b.p[i * 3 + 2] = Z;
    const a = m[0] * nx + m[3] * ny + m[6] * nz, c = m[1] * nx + m[4] * ny + m[7] * nz, d = m[2] * nx + m[5] * ny + m[8] * nz, q0 = Math.sqrt(a * a + c * c + d * d), l = q0 > 1e-12 ? 127 / q0 : 0; b.n[i * 4] = a * l; b.n[i * 4 + 1] = l ? c * l : 127; /* the tip of a fan has no direction of its own */ b.n[i * 4 + 2] = d * l;
    let g = k * this.k; if (this.ga) { const t = (Y - this.gy0) / (this.gy1 - this.gy0); if (t < 1) g *= 1 - this.ga * (t < 0 ? 1 : 1 - t); }
    if (this.mottle) g *= 1 + this.mottle * (Math.sin(X * 2.1 + Y * 1.3 + 1) * Math.sin(Z * 2.4 - Y * 1.7) + 0.6 * Math.sin(X * 5.7 - Z * 4.9 + Y * 6.1));
    g *= 255; const q = (f: number) => (f > 255 ? 255 : f < 0 ? 0 : f); b.c[i * 4] = q(this.cr * g); b.c[i * 4 + 1] = q(this.cg * g); b.c[i * 4 + 2] = q(this.cb * g); b.c[i * 4 + 3] = this.ca * 255;
    b.u[i * 2] = u; b.u[i * 2 + 1] = w; b.e[i * 4] = this.lay; b.e[i * 4 + 1] = 0; b.e[i * 4 + 2] = 0; b.e[i * 4 + 3] = this.flag; return i;
  }
  room(v: number, t: number) { this.b.room(v, t); return this.b.nv; }
  /** A triangle, turned to face the way its corners' normals point. */
  tri(i: number, j: number, k: number) {
    const { p, n } = this.b, a = i * 3, b = j * 3, c = k * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-14) return;
    const d = x * (n[i * 4] + n[j * 4] + n[k * 4]) + y * (n[i * 4 + 1] + n[j * 4 + 1] + n[k * 4 + 1]) + z * (n[i * 4 + 2] + n[j * 4 + 2] + n[k * 4 + 2]); const I = this.b; I.i[I.ni++] = i; if (d >= 0) { I.i[I.ni++] = j; I.i[I.ni++] = k; } else { I.i[I.ni++] = k; I.i[I.ni++] = j; }
  }
  quad(i: number, j: number, k: number, l: number) { this.tri(i, j, k); this.tri(i, k, l); }
  /** Where to start reading the texture for a strip of width w. Wood keeps narrow pieces inside a single painted plank. */
  private off(w: number) { const r = this.r; if (this.lay === S.wood && w < 0.46) return Math.floor(r.next() * 4) * 0.5 + 0.03 + r.next() * Math.max(0, 0.44 - w); return r.next() * 6; }
  private vary() { return 1 + (this.r.next() - 0.5) * 2 * this.jit; }

  // ---- shapes ------------------------------------------------------------------------------------------------------
  /** Box centred on x,y,z. `bev`: width of the rounded edge. `tx`,`tz`: taper of the top. `skip`: faces to leave out, of "ewtbsn". */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, bev = 0, tx = 1, tz = tx, skip = '') {
    if (this.lite) bev = 0;
    const s = [sx / 2, sy / 2, sz / 2], o = [x, y, z], P = BOX.P, base = this.room(24, bev ? 44 : 12), k = this.vary(), q = [0, 0, 0], n = [0, 0, 0]; bev = Math.min(bev, s[0] * 0.9, s[1] * 0.9, s[2] * 0.9);
    for (let f = 0; f < 6; f++) {
      const a = P[f * 16], sg = P[f * 16 + 1] ? 1 : -1, u = (a + 1) % 3, w = (a + 2) % 3, flip = s[u] < s[w], W = Math.min(s[u], s[w]) * 2, ou = this.r.next() * 6, ow = this.off(W); n[a] = sg; n[u] = n[w] = 0;
      for (let c = 0; c < 4; c++) {
        const cu = c & 1 ? 1 : -1, cw = c >> 1 ? 1 : -1; q[a] = s[a] * sg; q[u] = (s[u] - bev) * cu; q[w] = (s[w] - bev) * cw; const t = (q[1] / s[1]) * 0.5 + 0.5, lu = q[u] + s[u], lw = q[w] + s[w];
        this.v(o[0] + q[0] * (1 + (tx - 1) * t), o[1] + q[1], o[2] + q[2] * (1 + (tz - 1) * t), n[0], n[1], n[2], (flip ? lw : lu) + ou, (flip ? lu : lw) + ow, k);
      }
    }
    const Q = BOX.quads; for (let f = 0; f < 6; f++) if (!skip || !skip.includes('webtns'[f])) this.quad(base + Q[f * 4], base + Q[f * 4 + 1], base + Q[f * 4 + 2], base + Q[f * 4 + 3]);
    if (bev) { const E = BOX.edges, C = BOX.corners; for (let e = 0; e < 48; e += 4) this.quad(base + E[e], base + E[e + 1], base + E[e + 2], base + E[e + 3]); for (let c = 0; c < 24; c += 3) this.tri(base + C[c], base + C[c + 1], base + C[c + 2]); }
    return this;
  }
  /** Board against a wall, looking to -z, with its front edges rounded off; it has no back. Half the corners of a box. bev = 0: plain edges, for small things. */
  panel(x: number, y: number, z: number, sx: number, sy: number, sz: number, bev = 0.02) {
    if (!bev || this.lite) return this.box(x, y, z, sx, sy, sz, 0, 1, 1, 's'); const a = sx / 2, b = sy / 2, z0 = z - sz / 2, z1 = z + sz / 2, e = Math.min(bev, a * 0.8, b * 0.8, sz * 0.9), k = this.vary(), flip = sx < sy, ou = this.r.next() * 6, ow = this.off(Math.min(sx, sy)), q = this.room(20, 22);
    const P = (X: number, Y: number, Z: number, nx: number, ny: number, nz: number, d = 0) => this.v(x + X, y + Y, Z, nx, ny, nz, (flip ? Y + b : X + a) + ou + d * (flip ? Math.abs(nx) * 0 : 0), (flip ? X + a : Y + b) + ow + d, k);
    for (let c = 0; c < 4; c++) { const i = c === 1 || c === 2 ? 1 : -1, j = c > 1 ? 1 : -1; P(i * (a - e), j * (b - e), z0, 0, 0, -1); }
    const C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let f = 0; f < 4; f++) { const A = C4[f], B = C4[(f + 1) % 4], nx = (A[0] + B[0]) / 2, ny = (A[1] + B[1]) / 2, ins = (c: number[], o: number): [number, number] => [c[0] * (nx ? a : a - o), c[1] * (ny ? b : b - o)]; const p0 = ins(A, e), p1 = ins(B, e); P(p0[0], p0[1], z0 + e, nx, ny, 0); P(p1[0], p1[1], z0 + e, nx, ny, 0); P(p1[0], p1[1], z1, nx, ny, 0, sz * 0.5); P(p0[0], p0[1], z1, nx, ny, 0, sz * 0.5); }
    this.quad(q, q + 1, q + 2, q + 3); for (let f = 0; f < 4; f++) { const s = q + 4 + f * 4, t = q + 4 + ((f + 1) % 4) * 4; this.quad(s, s + 1, s + 2, s + 3); this.quad(q + f, q + ((f + 1) % 4), s + 1, s); this.tri(q + ((f + 1) % 4), s + 1, t); } return this;
  }
  /** Squared timber from a to b. */
  beam(a: V3, b: V3, w: number, h: number, bev = 0.03, up: V3 = [0, 1, 0]) { const L = this.along(a, b, up); this.box(L / 2, 0, 0, L, h, w, bev); return this.pop(); }
  /** Round bar along a line of points. caps: 1 start, 2 end, 3 both. */
  tube(P: V3[], rad: number | number[], seg = 6, caps = 0, flat = 1) {
    if (this.lite) seg = Math.max(3, Math.ceil(seg * 0.6));
    const N = P.length, R = (i: number) => (typeof rad === 'number' ? rad : rad[i]), base = this.room((seg + 1) * N + (caps ? (seg + 2) * 2 : 0), seg * 2 * N + seg * 2), k = this.vary(); let len = 0; const w0 = this.off(0.3), rm = typeof rad === 'number' ? rad : Math.max(...rad);
    let nx = 0, ny = 0, nz = 0; const ends: number[] = [];
    for (let i = 0; i < N; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      if (!i) { if (Math.abs(ty) > 0.9) nx = 1; else ny = 1; } const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, r = R(i), sl = i < N - 1 ? (R(i) - R(i + 1)) / (Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]) || 1) : 0; if (i) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
      for (let j = 0; j <= seg; j++) { const t = (j / seg) * TAU, c = Math.cos(t), e = Math.sin(t) * flat, ex = nx * c + bx * e, ey = ny * c + by * e, ez = nz * c + bz * e; this.v(P[i][0] + ex * r, P[i][1] + ey * r, P[i][2] + ez * r, ex + tx * sl, ey + ty * sl, ez + tz * sl, len, w0 + (j / seg) * TAU * rm, k); }
      if ((i === 0 && caps & 1) || (i === N - 1 && caps & 2)) { const s = i ? 1 : -1, c0 = this.b.nv; ends.push(c0); this.v(P[i][0], P[i][1], P[i][2], tx * s, ty * s, tz * s, 0, w0, k); for (let j = 0; j <= seg; j++) { const t = (j / seg) * TAU, c = Math.cos(t) * r, e = Math.sin(t) * r * flat; this.v(P[i][0] + nx * c + bx * e, P[i][1] + ny * c + by * e, P[i][2] + nz * c + bz * e, tx * s, ty * s, tz * s, c, w0 + e, k); } }
    }
    // caps are written between the rings, so count where each ring starts
    const ring = (i: number) => base + i * (seg + 1) + (i > 0 && caps & 1 ? seg + 2 : 0);
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < seg; j++) this.quad(ring(i) + j, ring(i) + j + 1, ring(i + 1) + j + 1, ring(i + 1) + j);
    for (const c of ends) for (let j = 0; j < seg; j++) this.tri(c, c + 1 + j, c + 2 + j); return this;
  }
  cyl(a: V3, b: V3, r0: number, r1 = r0, seg = 8, caps = 3) { return this.tube([a, b], [r0, r1], seg, caps); }
  /** Shape turned on a lathe from [radius, height] pairs, bottom to top. Bends sharper than `crease` degrees stay crisp. */
  lathe(pts: [number, number][], seg = 10, crease = 42, a0 = 0, a1 = TAU) {
    if (this.lite) seg = Math.max(5, Math.round(seg * 0.62));
    const N = pts.length, k = this.vary(), rings: { r: number; y: number; nr: number; ny: number; v: number }[] = [], link: boolean[] = []; let len = 0; const cs = Math.cos((crease * Math.PI) / 180), rm = Math.max(...pts.map((p) => p[0])), u0 = this.off(0.3);
    const nrm = (i: number) => { const dr = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; };
    for (let i = 0; i < N; i++) { if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const A = i ? nrm(i - 1) : null, B = i < N - 1 ? nrm(i) : null, put = (n: number[], l: boolean) => { rings.push({ r: pts[i][0], y: pts[i][1], nr: n[0], ny: n[1], v: len }); link.push(l); }; if (A && B) { if (A[0] * B[0] + A[1] * B[1] > cs) put([A[0] + B[0], A[1] + B[1]], true); else { put(A, false); put(B, true); } } else put((A ?? B)!, !!B); }
    const base = this.room(rings.length * (seg + 1), rings.length * seg * 2);
    for (const q of rings) for (let j = 0; j <= seg; j++) { const t = a0 + (a1 - a0) * (j / seg), c = Math.cos(t), s = Math.sin(t); this.v(c * q.r, q.y, s * q.r, c * q.nr, q.ny, s * q.nr, this.lay === S.wood ? q.v : (j / seg) * (a1 - a0) * rm, this.lay === S.wood ? u0 + (j / seg) * (a1 - a0) * rm : q.v, k); }
    for (let i = 0; i < rings.length - 1; i++) if (link[i]) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j; this.quad(a, a + 1, a + seg + 2, a + seg + 1); } return this;
  }
  /** Small turned piece standing at x, y, z. */
  lathe2(x: number, y: number, z: number, pts: [number, number][], seg = 6) { this.push(x, y, z).lathe(pts, seg); return this.pop(); }
  /** A bent sheet: f(u, v) gives the points, u and v in 0..1. `col` may change the colour at every corner. `side`: -1 turns it inside out. */
  grid(nu: number, nv: number, f: (u: number, v: number) => V3, side = 1, col?: (u: number, v: number, p: V3) => number | void, vert = false) {
    const W = nu + 1, base = this.room(W * (nv + 1), nu * nv * 2), P: V3[] = [], k = this.vary(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv)); const g = (i: number, j: number) => P[j * W + i];
    const D = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), lu = [0], lv = [0], mj = nv >> 1, mi = nu >> 1; for (let i = 1; i <= nu; i++) lu.push(lu[i - 1] + D(g(i, mj), g(i - 1, mj))); for (let j = 1; j <= nv; j++) lv.push(lv[j - 1] + D(g(mi, j), g(mi, j - 1)));
    const a0 = this.r.next() * 6, b0 = this.off(Math.min(lu[nu], lv[nv]));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = g(Math.max(0, i - 1), j), b = g(Math.min(nu, i + 1), j), c = g(i, Math.max(0, j - 1)), d = g(i, Math.min(nv, j + 1)), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2], p = g(i, j); const q = col ? (col(i / nu, j / nv, p) ?? 1) : 1;
      this.v(p[0], p[1], p[2], (uy * vz - uz * vy) * side, (uz * vx - ux * vz) * side, (ux * vy - uy * vx) * side, vert ? lv[j] + a0 : lu[i] + a0, vert ? lu[i] + b0 : lv[j] + b0, k * q);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * W + i; this.quad(a, a + 1, a + W + 1, a + W); } return this;
  }
  /** Ball or boulder. `lump`: how uneven, `det`: 0..3. */
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, det = 1, lump = 0, col?: (x: number, y: number, z: number) => number | void) {
    const { p, ix } = ICO[this.lite ? Math.min(det, 0.5) : det], n = p.length / 3, base = this.room(n, ix.length / 3), k = this.vary(), a = this.r.next() * 90, b = this.r.next() * 90, u0 = this.r.next() * 5; const rad = (X: number, Y: number, Z: number) => 1 + lump * (Math.sin(X * 2.7 + a) * Math.sin(Y * 2.3 + b) * Math.sin(Z * 2.9 + a + b) * 1.5 + 0.4 * Math.sin(X * 6.1 + b) * Math.sin(Z * 5.3 + a + Y * 4));
    for (let i = 0; i < n; i++) {
      const X = p[i * 3], Y = p[i * 3 + 1], Z = p[i * 3 + 2], l = rad(X, Y, Z); let nx = X / rx, ny = Y / ry, nz = Z / rz;
      if (lump) { const e = 0.12, L = Math.hypot(X, Y, Z), gx = (rad(X + e, Y, Z) - rad(X - e, Y, Z)) / (2 * e), gy = (rad(X, Y + e, Z) - rad(X, Y - e, Z)) / (2 * e), gz = (rad(X, Y, Z + e) - rad(X, Y, Z - e)) / (2 * e), d = (gx * X + gy * Y + gz * Z) / L; nx -= (gx - d * X) / rx; ny -= (gy - d * Y) / ry; nz -= (gz - d * Z) / rz; }
      const q = col ? (col(X, Y, Z) ?? 1) : 1; this.v(x + X * rx * l, y + Y * ry * l, z + Z * rz * l, nx, ny, nz, (Math.atan2(Z, X) * Math.max(rx, rz)) + u0, Y * ry * 1.3 + u0, k * q);
    }
    for (let i = 0; i < ix.length; i += 3) this.tri(base + ix[i], base + ix[i + 1], base + ix[i + 2]); return this;
  }
  /** Flat many-sided plate through the points (which must be convex), facing n. */
  plate(P: V3[], n: V3, upright = false) {
    const base = this.room(P.length, P.length - 2), k = this.vary(), o = this.r.next() * 5, w = this.off(9), ax = Math.abs(n[0]) > 0.6 ? 2 : 0, ay = Math.abs(n[1]) > 0.6 ? 2 : 1; for (const p of P) this.v(p[0], p[1], p[2], n[0], n[1], n[2], (upright ? p[ay] : p[ax]) + o, (upright ? p[ax] : p[ay]) + w, k); for (let i = 1; i < P.length - 1; i++) this.tri(base, base + i, base + i + 1); return this;
  }
  /** One leaf or petal: from x,y,z along d, shaded as if it faced n. */
  leaf(x: number, y: number, z: number, d: V3, n: V3, L: number, W: number, k = 1, sw0 = this.ca, sw1 = this.ca) {
    if (this.lite) { if ((this.skip = !this.skip)) return this; W *= 1.35; }
    const base = this.room(4, 2); let sx = d[1] * n[2] - d[2] * n[1], sy = d[2] * n[0] - d[0] * n[2], sz = d[0] * n[1] - d[1] * n[0]; const q = (W / 2) / (Math.hypot(sx, sy, sz) || 1); sx *= q; sy *= q; sz *= q; const a = L * 0.42, c = this.ca, o = this.r.next() * 3, h = W * 0.16;
    this.ca = sw0; this.v(x, y, z, n[0], n[1], n[2], o, o, k * 0.8); this.ca = (sw0 + sw1) / 2; this.v(x + d[0] * a + sx - n[0] * h, y + d[1] * a + sy - n[1] * h, z + d[2] * a + sz - n[2] * h, n[0], n[1], n[2], o + a, o + W / 2, k); this.ca = sw1; this.v(x + d[0] * L, y + d[1] * L, z + d[2] * L, n[0], n[1], n[2], o + L, o, k * 1.08); this.ca = (sw0 + sw1) / 2; this.v(x + d[0] * a - sx - n[0] * h, y + d[1] * a - sy - n[1] * h, z + d[2] * a - sz - n[2] * h, n[0], n[1], n[2], o + a, o - W / 2, k); this.ca = c;
    this.tri(base, base + 1, base + 2); this.tri(base, base + 2, base + 3); return this;
  }
  /** Copy another Mesher in here, at the current frame. Used for things that appear many times. */
  stamp(s: Mesher, tint?: V3, only?: Layer) {
    const m = this.m, sc = 127 / this.scale() / 127;
    for (let l = 0; l < LAYERS; l++) {
      const a = s.bufs[l]; if (!a.nv || (only && LAYER[only] !== l)) continue; const b = this.bufs[l]; b.room(a.nv, a.ni / 3); const o = b.nv;
      for (let i = 0; i < a.nv; i++) { const x = a.p[i * 3], y = a.p[i * 3 + 1], z = a.p[i * 3 + 2], j = o + i; b.p[j * 3] = m[0] * x + m[3] * y + m[6] * z + m[9]; b.p[j * 3 + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]; b.p[j * 3 + 2] = m[2] * x + m[5] * y + m[8] * z + m[11]; const nx = a.n[i * 4], ny = a.n[i * 4 + 1], nz = a.n[i * 4 + 2]; b.n[j * 4] = (m[0] * nx + m[3] * ny + m[6] * nz) * sc; b.n[j * 4 + 1] = (m[1] * nx + m[4] * ny + m[7] * nz) * sc; b.n[j * 4 + 2] = (m[2] * nx + m[5] * ny + m[8] * nz) * sc; }
      b.c.set(a.c.subarray(0, a.nv * 4), o * 4); if (tint) for (let i = o; i < o + a.nv; i++) for (let q = 0; q < 3; q++) b.c[i * 4 + q] = Math.min(255, b.c[i * 4 + q] * tint[q]);
      b.u.set(a.u.subarray(0, a.nv * 2), o * 2); b.e.set(a.e.subarray(0, a.nv * 4), o * 4); for (let i = 0; i < a.ni; i++) b.i[b.ni + i] = a.i[i] + o; b.ni += a.ni; b.nv += a.nv;
    }
    for (const q of s.lamps) this.lamp(q.x, q.y, q.z, q.r, q.k, q.ghost); for (const q of s.hearths) this.hearth(q.kind, q.x, q.y, q.z, q.s); return this;
  }

  // ---- finishing ---------------------------------------------------------------------------------------------------
  /**
   * Paint the light of all lamps into the corners around them. Far cheaper at night than real lights, and there can be any number.
   * `all`: also lamps that stand in other parts of the same village.
   */
  *bake(all: Lamp[] = this.lamps): Steps {
    if (!all.length) return; const cells = new Map<number, Lamp[]>(); let key = NaN, near: Lamp[] = [];
    for (let l = 0; l < this.bufs.length; l++) {
      const b = this.bufs[l];
      for (let i = 0; i < b.nv; i++) {
        if (i % 3000 === 2999) yield;
        const x = b.p[i * 3], y = b.p[i * 3 + 1], z = b.p[i * 3 + 2], cx = Math.floor(x / 4), cz = Math.floor(z / 4), id = cx * 4096 + cz; let w = 0, g = 0;
        if (id !== key) { key = id; near = cells.get(id) ?? []; if (!cells.has(id)) { near = all.filter((a) => Math.hypot(a.x - cx * 4 - 2, a.z - cz * 4 - 2) < a.r + 2.9); cells.set(id, near); } }
        for (let q = 0; q < near.length; q++) { const a = near[q], dx = a.x - x, dz = a.z - z, dy = a.y - y, d = dx * dx + dy * dy + dz * dz, r2 = a.r * a.r; if (d >= r2) continue; const f = 1 - d / r2, n = l === LAYER.cloth ? 0.6 : Math.max(0, (dx * b.n[i * 4] + dy * b.n[i * 4 + 1] + dz * b.n[i * 4 + 2]) / (127 * Math.sqrt(d + 0.02))); const e = a.k * f * f * (0.14 + 0.86 * n); if (a.ghost) g += e; else w += e; }
        // a soft shoulder, so that many lamps together do not burn out
        b.e[i * 4 + 1] = (w / (0.75 + w)) * 255; b.e[i * 4 + 2] = (g / (0.75 + g)) * 255;
      }
    }
  }
  get tris() { return this.bufs.map((b) => b.ni / 3); }
  /** The finished mesh data of one layer, or null if it is empty. */
  geo(l: Layer): THREE.BufferGeometry | null {
    const b = this.bufs[LAYER[l]]; if (!b.ni) return null; const g = new THREE.BufferGeometry(), e = new THREE.BufferAttribute(b.e.slice(0, b.nv * 4), 4);
    g.setAttribute('position', new THREE.BufferAttribute(b.p.slice(0, b.nv * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.n.slice(0, b.nv * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(b.c.slice(0, b.nv * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(b.u.slice(0, b.nv * 2), 2)); g.setAttribute('lay', e); g.setAttribute('ext', e);
    g.setIndex(new THREE.BufferAttribute(b.nv < 65536 ? new Uint16Array(b.i.subarray(0, b.ni)) : b.i.slice(0, b.ni), 1)); g.computeBoundingSphere(); return g;
  }
}
