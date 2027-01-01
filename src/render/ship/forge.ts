import * as THREE from 'three';
import { S, Surf } from '../surf';

export type V = [number, number, number];
/** Paint slots: a vertex in a slot takes its colour from the ship's paint instead of a fixed one, so all ships of a kind share one shape. */
export const SLOT = { none: 0, hull: 1, trim: 2, deck: 3, glow: 4, gold: 5, own: 6 } as const;
export type Slot = keyof typeof SLOT;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4();

/** A finished shape. Positions, normals and textures are shared; `paint` adds the colours. */
export interface Shape {
  tris: number; /** how many of them matter from far away */ far: number;
  paint(colors: readonly number[], fade?: (rgb: V) => V): THREE.BufferGeometry;
}

/**
 * The bevelled box all joinery is made of: 24 corners, 44 triangles. Faces keep flat normals and
 * the thin bevels blend between them, so edges catch the light like worn timber.
 */
const BOX = (() => {
  const corner: [number, number, number, number][] = [], idx: number[] = [], id = (x: number, y: number, z: number, axis: number) => (x * 4 + y * 2 + z) * 3 + axis;
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) for (let z = 0; z < 2; z++) for (let axis = 0; axis < 3; axis++) corner.push([x * 2 - 1, y * 2 - 1, z * 2 - 1, axis]);
  const at = (i: number): V => { const c = corner[i], r: V = [c[0], c[1], c[2]]; for (let k = 0; k < 3; k++) if (k !== c[3]) r[k] *= 0.8; return r; };
  const tri = (a: number, b: number, c: number) => {
    const A = at(a), B = at(b), C = at(c), n = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).cross(new THREE.Vector3(C[0] - A[0], C[1] - A[1], C[2] - A[2]));
    if (n.x * (A[0] + B[0] + C[0]) + n.y * (A[1] + B[1] + C[1]) + n.z * (A[2] + B[2] + C[2]) > 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  const quad = (a: number, b: number, c: number, d: number) => { tri(a, b, c); tri(a, c, d); };
  const P = (f: number[]) => f as [number, number, number];
  for (let axis = 0; axis < 3; axis++) for (let s = 0; s < 2; s++) { const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([p, q]) => { const v = [0, 0, 0]; v[axis] = s; v[(axis + 1) % 3] = p; v[(axis + 2) % 3] = q; return id(...P(v), axis); }); quad(c[0], c[1], c[2], c[3]); }
  const faces = idx.length;
  for (let axis = 0; axis < 3; axis++) { const f = (axis + 1) % 3, g = (axis + 2) % 3; for (let p = 0; p < 2; p++) for (let q = 0; q < 2; q++) { const v = [0, 0, 0], w = [0, 0, 0]; v[f] = w[f] = p; v[g] = w[g] = q; w[axis] = 1; quad(id(...P(v), f), id(...P(w), f), id(...P(w), g), id(...P(v), g)); } }
  for (let c = 0; c < 8; c++) tri(c * 3, c * 3 + 1, c * 3 + 2);
  return { corner, idx, faces };
})();

/**
 * Builds smooth, indexed, textured meshes quickly. It is used for ships, where GB (one triangle at a time) would
 * be too slow at start-up. Every shape gets proper rounded normals and wood grain that follows the timber.
 */
export class Forge {
  private cap = 4096; private icap = 12288; n = 0; ni = 0;
  private pos = new Float32Array(this.cap * 3); private nor = new Int8Array(this.cap * 4); private uv = new Float32Array(this.cap * 2); private lay = new Uint8Array(this.cap);
  private rgb = new Uint8Array(this.cap * 4); private slot = new Uint8Array(this.cap); private shade = new Float32Array(this.cap); private ext: Float32Array | null; private ext2: Float32Array | null; private rim = new Int8Array(this.cap * 4); private kin = new Uint8Array(this.cap * 4); private idx = new Uint32Array(this.icap);
  private cr = 255; private cg = 255; private cb = 255; private ca = 0; private cs = 0; private ck = 1; private ly = 0;
  private m = new THREE.Matrix4(); private nm = new THREE.Matrix3(); private st: THREE.Matrix4[] = []; private flip = false; private plainM = true;
  /** Written to every vertex when the forge was made with extra data (moving parts, sails). */
  x4: [number, number, number, number] = [0, 0, 0, 0]; y4: [number, number, number, number] = [0, 0, 0, 0];
  // where on its face a point lies (-1..1 both ways) and how big that half face is: tells the shader how far it is to the edge
  private ra = 0; private rb = 0; private rh = 127; private rk = 127; private id = 1; private form = 2; private deep = 0;
  /** Written into `kin.w`. On the outer planking: 1 = cutter, 2 = brig. Elsewhere: 0 = always there, 1..200 = a repair that only some ships have (see mats.ts). */
  who = 0;
  /** A wreck that came back up: the shader lets weed and cold light into it. */
  drowned = false;
  /** Darken towards y0, as if little light got down there. */
  grad: { y0: number; y1: number; amt: number } | null = null;
  private sd = 77; private tmp = new Float64Array(3 * 64); private tn = new Float64Array(3 * 64); private tu = new Float64Array(3 * 64); private tr = new Float64Array(3 * 64); private te = new Float32Array(0);
  /** Light version: joinery without bevels. */
  coarse = false;
  /** Triangles that must be drawn even for a ship far away; later ones are small things (see `mark`). */
  far = 0; mark() { this.far = this.ni / 3; return this; }
  constructor(extra = 0) { this.ext = extra > 0 ? new Float32Array(this.cap * 4) : null; this.ext2 = extra > 1 ? new Float32Array(this.cap * 4) : null; }
  /** Everything made in `f` is one piece: 0 turned or round, 1 one timber or plate, 2 a wall of planks, 3 a sack or a puddle. */
  private piece(form: number, f: () => void) { const o = this.form; if (!this.deep++) { this.form = form; this.id = (this.id * 73 + 41) & 255; } f(); if (!--this.deep) this.form = o; return this; }
  /** Repeatable random number, 0..1. */
  rnd() { this.sd = (this.sd * 48271) % 2147483647; return this.sd / 2147483647; }
  seed(s: number) { this.sd = s * 7919 + 1; return this; }

  // ── state ──
  color(hex: number, glow = 0) { this.cr = (hex >> 16) & 255; this.cg = (hex >> 8) & 255; this.cb = hex & 255; this.ca = Math.round(glow * 255); this.cs = 0; this.ck = 1; return this; }
  paint(slot: Slot, k = 1, glow = 0) { this.cs = SLOT[slot]; this.ck = k; this.ca = Math.round(glow * 255); return this; }
  /** Painted wood in a colour of its own (figureheads): it chips like the ship's paint. */
  coat(hex: number, k = 1) { this.color(hex); this.cs = SLOT.own; this.ck = k; return this; }
  mat(s: Surf) { this.ly = S[s]; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: number | V = 1) {
    this.st.push(this.m.clone()); _m.compose(_a.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? _s.set(s, s, s) : _s.set(...s)); this.m.multiply(_m); this.fresh(); return this;
  }
  /** Put things along a direction: local -z points along d. */
  aim(p: V, d: V, roll = 0) { this.st.push(this.m.clone()); const yaw = Math.atan2(-d[0], -d[2]), pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); _m.compose(_a.set(...p), _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')), _s.set(1, 1, 1)); this.m.multiply(_m); this.fresh(); return this; }
  pop() { this.m = this.st.pop()!; this.fresh(); return this; }
  private fresh() { const d = this.m.determinant(); this.flip = d < 0; this.nm.getNormalMatrix(this.m); this.plainM = this.st.length === 0; }

  // ── raw vertices ──
  private grow(v: number, i: number) {
    if (this.n + v > this.cap) { while (this.n + v > this.cap) this.cap *= 2; const c = this.cap, f = (a: Float32Array, k: number) => { const b = new Float32Array(c * k); b.set(a); return b; }, u = (a: Uint8Array, k: number) => { const b = new Uint8Array(c * k); b.set(a); return b; }; this.pos = f(this.pos, 3); const nn = new Int8Array(c * 4); nn.set(this.nor); this.nor = nn; this.uv = f(this.uv, 2); this.lay = u(this.lay, 1); this.rgb = u(this.rgb, 4); this.slot = u(this.slot, 1); this.shade = f(this.shade, 1); if (this.ext) this.ext = f(this.ext, 4); if (this.ext2) this.ext2 = f(this.ext2, 4); const r = new Int8Array(c * 4); r.set(this.rim); this.rim = r; this.kin = u(this.kin, 4); }
    if (this.ni + i > this.icap) { while (this.ni + i > this.icap) this.icap *= 2; const b = new Uint32Array(this.icap); b.set(this.idx); this.idx = b; }
  }
  private put(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, k: number) {
    const i = this.n++;
    if (!this.plainM) {
      const e = this.m.elements, h = this.nm.elements, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      const A = h[0] * nx + h[3] * ny + h[6] * nz, B = h[1] * nx + h[4] * ny + h[7] * nz, C = h[2] * nx + h[5] * ny + h[8] * nz; x = X; y = Y; z = Z; nx = A; ny = B; nz = C;
    }
    const q = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); if (this.grad) { const g = this.grad, t = Math.max(0, Math.min(1, (y - g.y0) / (g.y1 - g.y0))); k *= 1 - g.amt * (1 - t); }
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.nor[i * 4] = nx * q; this.nor[i * 4 + 1] = ny * q; this.nor[i * 4 + 2] = nz * q; this.uv[i * 2] = u; this.uv[i * 2 + 1] = v; this.lay[i] = this.ly;
    const c = i * 4; this.rgb[c] = this.cr; this.rgb[c + 1] = this.cg; this.rgb[c + 2] = this.cb; this.rgb[c + 3] = this.ca; this.slot[i] = this.cs; this.shade[i] = this.ck * k; if (this.ext) this.ext.set(this.x4, c); if (this.ext2) this.ext2.set(this.y4, c);
    this.rim[c] = this.ra * 127; this.rim[c + 1] = this.rb * 127; this.rim[c + 2] = this.rh; this.rim[c + 3] = this.rk; this.kin[c] = this.cs; this.kin[c + 1] = this.id; this.kin[c + 2] = this.form + (this.drowned ? 4 : 0); this.kin[c + 3] = this.who;
    return i;
  }
  private tri(a: number, b: number, c: number) { const i = this.ni; this.idx[i] = a; if (this.flip) { this.idx[i + 1] = c; this.idx[i + 2] = b; } else { this.idx[i + 1] = b; this.idx[i + 2] = c; } this.ni += 3; }

  // ── shapes ──
  /**
   * A smooth sheet of (nu+1) x (nv+1) points. `f` fills o = [x, y, z, u, v, shade]. The outside is where
   * (step in i) x (step in j) points, unless `flip`. `loop` joins the last column to the first (tubes).
   */
  sheet(nu: number, nv: number, f: (i: number, j: number, o: number[]) => void, opt: { loop?: boolean; flip?: boolean; glow?: number; /** half width and height of a loose plate; then f also fills o[6], o[7] = where on it (-1..1) */ rim?: [number, number]; /** see `form` */ form?: number } = {}) { return this.piece(opt.form ?? (opt.rim ? 1 : 2), () => this.cloak(nu, nv, f, opt)); }
  private cloak(nu: number, nv: number, f: (i: number, j: number, o: number[]) => void, opt: { loop?: boolean; flip?: boolean; rim?: [number, number] }) {
    const W = nu + 1, N = W * (nv + 1); if (this.tmp.length < N * 3) { this.tmp = new Float64Array(N * 4); this.tn = new Float64Array(N * 4); this.tu = new Float64Array(N * 4); this.tr = new Float64Array(N * 4); } if (this.ext && this.te.length < N * 8) this.te = new Float32Array(N * 10); this.grow(N, nu * nv * 6);
    const p = this.tmp, q = this.tn, o = [0, 0, 0, 0, 0, 1, 0, 0], rm = opt.rim ? this.tr : null, uvs = this.tu, E = this.ext ? this.te : null; q.fill(0, 0, N * 3); // f may set x4 and y4 for every point
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { o[5] = 1; f(i, j, o); p[k * 3] = o[0]; p[k * 3 + 1] = o[1]; p[k * 3 + 2] = o[2]; uvs[k * 3] = o[3]; uvs[k * 3 + 1] = o[4]; uvs[k * 3 + 2] = o[5]; if (rm) { rm[k * 2] = o[6]; rm[k * 2 + 1] = o[7]; } if (E) { const s = this.x4, t = this.y4; for (let e = 0; e < 4; e++) { E[k * 8 + e] = s[e]; E[k * 8 + 4 + e] = t[e]; } } }
    const fl = opt.flip ? -1 : 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = (j * W + i) * 3, b = a + 3, c = b + W * 3, d = a + W * 3, x1 = p[c] - p[a], y1 = p[c + 1] - p[a + 1], z1 = p[c + 2] - p[a + 2], x2 = p[d] - p[b], y2 = p[d + 1] - p[b + 1], z2 = p[d + 2] - p[b + 2];
      const nx = (y1 * z2 - z1 * y2) * fl, ny = (z1 * x2 - x1 * z2) * fl, nz = (x1 * y2 - y1 * x2) * fl; q[a] += nx; q[a + 1] += ny; q[a + 2] += nz; q[b] += nx; q[b + 1] += ny; q[b + 2] += nz; q[c] += nx; q[c + 1] += ny; q[c + 2] += nz; q[d] += nx; q[d + 1] += ny; q[d + 2] += nz;
    }
    if (opt.loop) for (let j = 0; j <= nv; j++) { const a = j * W * 3, b = a + nu * 3; for (let t = 0; t < 3; t++) q[a + t] = q[b + t] = q[a + t] + q[b + t]; }
    // a row that shrinks to a point (a pole) shares one normal
    for (const j of [0, nv]) { const a = j * W * 3; let same = true; for (let i = 1; i <= nu && same; i++) same = Math.abs(p[a + i * 3] - p[a]) + Math.abs(p[a + i * 3 + 1] - p[a + 1]) + Math.abs(p[a + i * 3 + 2] - p[a + 2]) < 1e-5; if (same) { let x = 0, y = 0, z = 0; for (let i = 0; i <= nu; i++) { x += q[a + i * 3]; y += q[a + i * 3 + 1]; z += q[a + i * 3 + 2]; } for (let i = 0; i <= nu; i++) { q[a + i * 3] = x; q[a + i * 3 + 1] = y; q[a + i * 3 + 2] = z; } } }
    if (opt.rim) { this.rh = Math.min(127, opt.rim[0] * 100); this.rk = Math.min(127, opt.rim[1] * 100); }
    const base = this.n; for (let k = 0; k < N; k++) { if (rm) { this.ra = rm[k * 2]; this.rb = rm[k * 2 + 1]; } if (E) for (let e = 0; e < 4; e++) { this.x4[e] = E[k * 8 + e]; this.y4[e] = E[k * 8 + 4 + e]; } this.put(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], q[k * 3], q[k * 3 + 1], q[k * 3 + 2] || 1e-9, uvs[k * 3], uvs[k * 3 + 1], uvs[k * 3 + 2]); } this.ra = this.rb = 0; this.rh = this.rk = 127;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * W + i, b = a + 1, c = b + W, d = a + W; if (opt.flip) { this.tri(a, c, b); this.tri(a, d, c); } else { this.tri(a, b, c); this.tri(a, c, d); } }
  }
  /** Box with soft edges. tx, tz taper the top. Grain runs along the longest side and never shows a plank seam. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, bevel = 0.02, tx = 1, tz = tx, kk = 1) { return this.piece(1, () => this.brick(x, y, z, sx, sy, sz, bevel, tx, tz, kk)); }
  private brick(x: number, y: number, z: number, sx: number, sy: number, sz: number, bevel: number, tx: number, tz: number, kk: number) {
    if (sx + sy + sz - Math.max(sx, sy, sz) - Math.min(sx, sy, sz) < 0.125) bevel = 0; // nobody sees the soft edge of a thin batten
    const h = [sx / 2, sy / 2, sz / 2], b = this.coarse ? 0 : Math.min(bevel, h[0] * 0.45, h[1] * 0.45, h[2] * 0.45), flat = bevel <= 0 || this.coarse; this.grow(24, BOX.idx.length); const base = this.n, c0 = [x, y, z], o = this.rnd() * 9, row = Math.floor(this.rnd() * 8) * 0.5 + 0.035, j = kk * (0.94 + this.rnd() * 0.1);
    for (let i = 0; i < 24; i++) {
      const c = BOX.corner[i], ax = c[3], p = [0, 0, 0]; for (let k = 0; k < 3; k++) p[k] = c[k] * (k === ax ? h[k] : h[k] - b); if (c[1] > 0) { p[0] *= tx; p[2] *= tz; }
      const f = (ax + 1) % 3, g = (ax + 2) % 3, lo = h[f] > h[g] ? f : g, sh = lo === f ? g : f, w = h[sh] * 2; this.ra = c[f]; this.rb = c[g]; this.rh = Math.min(127, h[f] * 100); this.rk = Math.min(127, h[g] * 100); this.put(c0[0] + p[0], c0[1] + p[1], c0[2] + p[2], ax === 0 ? c[0] : 0, ax === 1 ? c[1] : 0, ax === 2 ? c[2] : 0, o + p[lo], row + ((p[sh] + h[sh]) / w) * Math.max(Math.min(w, 0.42), w > 0.6 ? w : 0), j);
    }
    const L = flat ? BOX.faces : BOX.idx.length; for (let i = 0; i < L; i += 3) this.tri(base + BOX.idx[i], base + BOX.idx[i + 1], base + BOX.idx[i + 2]); this.ra = this.rb = 0; this.rh = this.rk = 127;
  }
  /** Round timber or rope through points, with a radius at each (or one for all). `oval` squashes it sideways to the up axis. */
  tube(pts: V[], r: number | number[], seg = 6, o: { caps?: boolean; oval?: number; gu?: number; k?: (t: number) => number; up?: V } = {}) { return this.piece(0, () => this.pipe(pts, r, seg, o)); }
  private pipe(pts: V[], r: number | number[], seg: number, o: { caps?: boolean; oval?: number; gu?: number; k?: (t: number) => number; up?: V }) {
    if (this.coarse) { const m = Math.max(...(typeof r === 'number' ? [r] : r)); seg = Math.min(seg, m < 0.05 ? 3 : m < 0.13 ? 4 : 6); }
    const n = pts.length, R = (i: number) => (typeof r === 'number' ? r : r[i]), ov = o.oval ?? 1, gu = o.gu ?? 1, frames: V[][] = []; let len = 0; const ls: number[] = [0];
    for (let i = 1; i < n; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); ls.push(len); }
    const u = _b.set(...(o.up ?? ([0, 1, 0] as V))); let first = true;
    for (let i = 0; i < n; i++) {
      const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)], d = _a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); if (first) { if (Math.abs(d.dot(u)) > 0.95) u.set(Math.abs(d.x) > 0.9 ? 0 : 1, 0, Math.abs(d.x) > 0.9 ? 1 : 0); first = false; }
      const s = _c.crossVectors(u, d).normalize(), sx = s.x, sy = s.y, sz = s.z; u.crossVectors(d, s).normalize(); frames.push([[sx, sy, sz], [u.x, u.y, u.z]]);
    }
    const uo = this.rnd() * 9, row = Math.floor(this.rnd() * 8) * 0.5 + 0.035, big = Math.max(...(typeof r === 'number' ? [r] : r)) * 6.28;
    const vv = (t: number) => row + (big > 1.2 ? t * big : Math.abs(t * 2 - 1) * 0.4), caps = o.caps ?? true, pad = caps ? 1 : 0;
    this.sheet(seg, n - 1 + pad * 2, (i, j, out) => { const J = Math.max(0, Math.min(n - 1, j - pad)), end = j - pad !== J, a = (i / seg) * 6.283185, c = Math.cos(a) * (end ? 0 : R(J)) * ov, e = Math.sin(a) * (end ? 0 : R(J)), f = frames[J], P = pts[J]; out[0] = P[0] + f[0][0] * c + f[1][0] * e; out[1] = P[1] + f[0][1] * c + f[1][1] * e; out[2] = P[2] + f[0][2] * c + f[1][2] * e; out[3] = uo + ls[J] * gu; out[4] = vv(i / seg); out[5] = o.k ? o.k(ls[J] / (len || 1)) : 1; if (this.ly === S.metal) [out[3], out[4]] = [out[4], out[3]]; }, { loop: true });
  }
  /** Straight round timber. Ends are flat discs with their own normals. */
  cyl(a: V, b: V, r0: number, r1 = r0, seg = 8, caps = true, gu = 1) {
    return this.piece(0, () => { this.tube([a, b], [r0, r1], seg, { caps: false, gu }); if (caps) for (const [p, q, r] of [[a, b, r0], [b, a, r1]] as [V, V, number][]) if (r > 0.012) this.disc(p, [p[0] - q[0], p[1] - q[1], p[2] - q[2]], r, seg); });
  }
  /** Flat disc facing along d. */
  disc(p: V, d: V, r: number, seg = 8) {
    _a.set(...d).normalize(); const nx = _a.x, ny = _a.y, nz = _a.z; _b.set(0, 1, 0); if (Math.abs(ny) > 0.95) _b.set(1, 0, 0); _c.crossVectors(_b, _a).normalize(); const sx = _c.x, sy = _c.y, sz = _c.z; _b.crossVectors(_a, _c); const ux = _b.x, uy = _b.y, uz = _b.z;
    this.grow(seg + 1, seg * 3); const row = 0.25, c = this.put(p[0], p[1], p[2], nx, ny, nz, 0, row, 1); for (let i = 0; i < seg; i++) { const t = (i / seg) * 6.283185, x = Math.cos(t) * r, y = Math.sin(t) * r; this.put(p[0] + sx * x + ux * y, p[1] + sy * x + uy * y, p[2] + sz * x + uz * y, nx, ny, nz, x, row + y * 0.4, 1); } for (let i = 0; i < seg; i++) this.tri(c, c + 1 + i, c + 1 + ((i + 1) % seg)); return this;
  }
  /** Turned shape from [radius, height] pairs, bottom to top. Edges sharper than about 45 degrees stay crisp. */
  lathe(pts: [number, number][], seg = 10, o: { k?: (t: number) => number; stave?: boolean; /** a full sack: no rope lay on its cloth */ sack?: boolean } = {}) { return this.piece(o.stave ? 2 : o.sack ? 3 : 0, () => this.turn(pts, seg, o)); }
  private turn(pts: [number, number][], seg: number, o: { k?: (t: number) => number; stave?: boolean }) {
    if (this.coarse) { const m = Math.max(...pts.map((p) => p[0])); seg = Math.min(seg, m < 0.07 ? 4 : m < 0.2 ? 5 : 7); }
    // split the profile at its sharp corners, so that each piece shades smoothly by itself
    let from = 0; const n = pts.length; let run = 0; for (let i = 1; i < n; i++) {
      let cut = i === n - 1; if (!cut) { const ax = pts[i][0] - pts[i - 1][0], ay = pts[i][1] - pts[i - 1][1], bx = pts[i + 1][0] - pts[i][0], by = pts[i + 1][1] - pts[i][1]; cut = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1) < 0.72; } if (!cut) continue;
      const a = from, m = i - from, ls = [0]; for (let k = 1; k <= m; k++) ls.push(ls[k - 1] + Math.hypot(pts[a + k][0] - pts[a + k - 1][0], pts[a + k][1] - pts[a + k - 1][1])); const big = Math.max(...pts.slice(a, i + 1).map((p) => p[0])) * 6.28, r0 = run, uo = this.rnd() * 5;
      this.sheet(seg, m, (s, j, out) => { const [r, y] = pts[a + j], t = (s / seg) * 6.283185; out[0] = Math.cos(t) * r; out[1] = y; out[2] = -Math.sin(t) * r; out[3] = uo + r0 + ls[j]; out[4] = o.stave ? (s / seg) * Math.max(2, Math.round(big / 0.26)) * 0.5 : (s / seg) * big; out[5] = o.k ? o.k((a + j) / (n - 1)) : 1; if (this.ly === S.metal) [out[3], out[4]] = [out[4], out[3]]; }, { loop: true }); run += ls[m]; from = i;
    }
  }
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, seg = 10) { const r = Math.max(3, seg >> 1); return this.piece(0, () => this.sheet(seg, r, (i, j, o) => { const a = (i / seg) * 6.283185, b = (j / r - 0.5) * 3.14159265, c = Math.cos(b); o[0] = x + Math.cos(a) * c * rx; o[1] = y + Math.sin(b) * ry; o[2] = z - Math.sin(a) * c * rz; o[3] = (i / seg) * rx * 6; o[4] = (j / r) * ry * 3; }, { loop: true })); }
  /** Ring lying flat (axis y). */
  ring(x: number, y: number, z: number, R: number, r: number, seg = 12, s2 = 5) { return this.piece(0, () => this.sheet(s2, seg, (i, j, o) => { const a = (i / s2) * 6.283185, b = (j / seg) * 6.283185, q = R + Math.cos(a) * r; o[0] = x + Math.cos(b) * q; o[1] = y + Math.sin(a) * r; o[2] = z + Math.sin(b) * q; o[3] = (j / seg) * R * 6.28; o[4] = (i / s2) * 0.4 + 0.03; }, { loop: true })); }
  /** Thick plate cut to an outline in the local xy plane, centred on z = 0, with a soft edge. Used for carved scrolls, brackets and lids. */
  plate(outline: [number, number][], depth: number, bevel = 0.02, gu = 1) { return this.piece(1, () => this.cut(outline, depth, bevel, gu)); }
  private cut(outline: [number, number][], depth: number, bevel: number, gu: number) {
    let area = 0; const n = outline.length; for (let i = 0; i < n; i++) { const a = outline[i], b = outline[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } const P = area < 0 ? outline.slice().reverse() : outline, pts = P.map((p) => new THREE.Vector2(...p)), T = THREE.ShapeUtils.triangulateShape(pts, []), uo = this.rnd() * 9;
    const N = P.map((_, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; let x = b[1] - a[1], y = a[0] - b[0]; const l = Math.hypot(x, y) || 1; x /= l; y /= l; return [x, y]; }); this.grow(n * 4, T.length * 6 + n * 18);
    const ring = (z: number, inset: number, k: number) => { const b = this.n; for (let i = 0; i < n; i++) this.put(P[i][0] - N[i][0] * inset, P[i][1] - N[i][1] * inset, z, N[i][0] * (1 - Math.abs(k)), N[i][1] * (1 - Math.abs(k)), k, uo + P[i][0] * gu, 0.04 + Math.abs((P[i][1] * 0.9) % 0.42), 1); return b; };
    const h = depth / 2, f = ring(h, bevel, 0.85), a = ring(h - bevel, 0, 0.12), b = ring(-h + bevel, 0, -0.12), g = ring(-h, bevel, -0.85);
    for (const [p, q, r] of T) { this.tri(f + p, f + q, f + r); this.tri(g + p, g + r, g + q); }
    for (const [lo, hi] of [[a, f], [b, a], [g, b]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.tri(lo + i, lo + j, hi + j); this.tri(lo + i, hi + j, hi + i); }
  }
  /** Flat quad, both corners and texture given by hand. */
  quad(a: V, b: V, c: V, d: V, kA = 1, kB = kA, gu = 1) { const L = (p: V, q: V) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), w = L(a, b), h = L(a, d), long = w >= h, uo = this.rnd() * 9, row = Math.floor(this.rnd() * 8) * 0.5 + 0.035, s = Math.min(1, 0.42 / Math.min(w, h)); return this.piece(1, () => this.sheet(1, 1, (i, j, o) => { const p = j ? (i ? c : d) : i ? b : a; o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; o[3] = uo + (long ? i * w : j * h) * gu; o[4] = row + (long ? j * h : i * w) * s; o[5] = j ? kB : kA; })); }

  /** `wear`: add what the ship's shaders need to age the surface. */
  done(wear = true): Shape {
    const n = this.n, A = (a: THREE.TypedArray, k: number, norm = false) => new THREE.BufferAttribute(a.slice(0, n * k), k, norm), pos = A(this.pos, 3), nor = A(this.nor, 4, true), uv = A(this.uv, 2), lay = A(this.lay, 1), e1 = this.ext && A(this.ext, 4), e2 = this.ext2 && A(this.ext2, 4), rim = wear && A(this.rim, 4, true), kin = wear && A(this.kin, 4);
    const index = new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni), 1), rgb = this.rgb.slice(0, n * 4), slot = this.slot.slice(0, n), shade = this.shade.slice(0, n); const tris = this.ni / 3;
    const probe = new THREE.BufferGeometry(); probe.setAttribute('position', pos); probe.computeBoundingSphere(); probe.computeBoundingBox();
    return {
      tris, far: this.far || tris, paint(colors, fade) {
        const c = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const k = shade[i], s = slot[i], j = i * 4; let r = rgb[j], g = rgb[j + 1], b = rgb[j + 2]; if (s && s !== SLOT.own) { const h = colors[s]; r = (h >> 16) & 255; g = (h >> 8) & 255; b = h & 255; } else if (fade) [r, g, b] = fade([r, g, b]); c[j] = Math.min(255, r * k); c[j + 1] = Math.min(255, g * k); c[j + 2] = Math.min(255, b * k); c[j + 3] = rgb[j + 3]; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', uv); g.setAttribute('lay', lay); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); if (e1) g.setAttribute('ext', e1); if (e2) g.setAttribute('ext2', e2); if (rim && kin) { g.setAttribute('rim', rim); g.setAttribute('kin', kin); } g.setIndex(index); g.boundingSphere = probe.boundingSphere!.clone(); g.boundingBox = probe.boundingBox!.clone(); return g;
      },
    };
  }
}
