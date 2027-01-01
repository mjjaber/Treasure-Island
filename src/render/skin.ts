import * as THREE from 'three';
import { S, Surf } from './surf';

/**
 * Builds smooth, indexed meshes for living things: lofted bodies, fins, arms, eyes.
 * GB (geo.ts) is for carpentry; this one shares corners, so a fish costs the phone a fifth of the work.
 * Besides the usual attributes it writes `ani` (x: how far out on a fin or limb, y: kind of skin, z and w: free for the
 * swimming code in critter.ts) and puts skin coordinates into `uv`.
 */
export type P3 = [number, number, number];
export type Col = [number, number, number];
/** Kinds of skin, see the fragment code in critter.ts. */
export const K = { wet: 0, scale: 1, fin: 2, eye: 3, shell: 4, scute: 5, mosaic: 6, spots: 7 } as const;

export const rgb = (h: number): Col => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
export const mix = (a: Col, b: Col, t: number): Col => { t = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const mul = (a: Col, k: number): Col => [Math.min(1, a[0] * k), Math.min(1, a[1] * k), Math.min(1, a[2] * k)];
export const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: P3): P3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const ss = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Smooth curve through (xs, ys) that never overshoots its points. */
export function curve(xs: number[], ys: number[]) {
  const n = xs.length, d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])); m.push(d[n - 2]);
  return (x: number) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
/** Evenly sampled smooth path through points. */
export function path(pts: P3[], n: number): P3[] {
  const ix = pts.map((_, i) => i), f = [0, 1, 2].map((k) => curve(ix, pts.map((p) => p[k])));
  return Array.from({ length: n }, (_, i) => { const t = (i / (n - 1)) * (pts.length - 1); return [f[0](t), f[1](t), f[2](t)] as P3; });
}

export interface GridOpt {
  /** The last column meets the first one. */
  loop?: boolean; flip?: boolean;
  /** Light given off, 0..1 */
  glow?: (i: number, j: number) => number;
  uv?: (i: number, j: number) => [number, number];
  /** ani.x, ani.z, ani.w */
  ani?: (i: number, j: number) => [number, number, number];
}
export class Skin {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private uvs: number[] = []; private an: number[] = []; private lay: number[] = []; private ix: number[] = [];
  private m = new THREE.Matrix4(); private st: THREE.Matrix4[] = []; private ly = 0;
  /** Kind of skin for what follows. */
  kind: number = K.wet;
  /** Colour of everything that follows is multiplied by this at the given world point: baked soft shadow. */
  shadeBy: ((p: P3) => number) | null = null;
  /** Default ani for parts that do not set their own (limb number and so on). */
  limb: [number, number, number] = [0, 0, 0];
  as(kind: number, tex: Surf = 'plain') { this.kind = kind; this.ly = S[tex]; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: number | P3 = 1) {
    this.st.push(this.m.clone()); const t = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)); this.m.multiply(t); return this;
  }
  /** Everything until pop() is mirrored left to right when `side` is -1. */
  mirror(side: number) { return this.push(0, 0, 0, 0, 0, 0, [side, 1, 1]); }
  pop() { this.m = this.st.pop()!; return this; }

  /** A sheet of (nu + 1) x (nv + 1) points. Front side: d/di x d/dj. */
  grid(nu: number, nv: number, P: (i: number, j: number) => P3, C: (i: number, j: number) => Col, o: GridOpt = {}) {
    const W = nv + 1, e = this.m.elements, n0 = this.pos.length / 3, q = new Float64Array((nu + 1) * W * 3);
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const p = P(i, o.loop && j === nv ? 0 : j), k = (i * W + j) * 3;
      for (let a = 0; a < 3; a++) q[k + a] = e[a] * p[0] + e[4 + a] * p[1] + e[8 + a] * p[2] + e[12 + a];
    }
    const flip = (this.m.determinant() < 0) !== !!o.flip, s = flip ? -1 : 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(nu, i + 1), j0 = j > 0 ? j - 1 : o.loop ? nv - 1 : 0, j1 = j < nv ? j + 1 : o.loop ? 1 : nv;
      const a = (i0 * W + j) * 3, b = (i1 * W + j) * 3, c = (i * W + j0) * 3, d = (i * W + j1) * 3, k = (i * W + j) * 3;
      const ux = q[b] - q[a], uy = q[b + 1] - q[a + 1], uz = q[b + 2] - q[a + 2], vx = q[d] - q[c], vy = q[d + 1] - q[c + 1], vz = q[d + 2] - q[c + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x *= s / l; y *= s / l; z *= s / l;
      const cc = C(i, j), g = o.glow ? o.glow(i, j) : 0, w = o.ani ? o.ani(i, j) : this.limb, uv = o.uv ? o.uv(i, j) : [0, 0], sh = this.shadeBy ? this.shadeBy([q[k], q[k + 1], q[k + 2]]) : 1;
      this.pos.push(q[k], q[k + 1], q[k + 2]); this.nor.push(x, y, z); this.col.push(cc[0] * sh, cc[1] * sh, cc[2] * sh, g); this.uvs.push(uv[0], uv[1]); this.an.push(w[0], this.kind, w[1], w[2]); this.lay.push(this.ly);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = n0 + i * W + j, b = a + W; if (flip) this.ix.push(a, b + 1, b, a, a + 1, b + 1); else this.ix.push(a, b, b + 1, a, b + 1, a + 1); }
    return this;
  }
  /** Fin or flap between a base line and an outer edge, rounded like a lens, with both sides. `side` is where the front looks. */
  fin(base: P3[], edge: P3[], side: P3, o: { rows?: number; th?: number; c: (u: number, v: number) => Col; rays?: number; w?: (u: number, v: number) => number; id?: [number, number]; glow?: (u: number, v: number) => number; /** push the middle outwards */ puff?: (u: number, v: number) => P3; one?: boolean; /** closed on both edges, like a flipper or a wing */ lens?: boolean; /** extra thickness along the base */ body?: (u: number) => number }) {
    const nu = base.length - 1, nv = o.rows ?? 2, th = o.th ?? 0.006, rays = o.rays ?? nu;
    for (const f of o.one ? [1] : [1, -1]) this.grid(nu, nv, (i, j) => {
      const v = j / nv, t = o.one ? 0 : f * th * (o.body?.(i / nu) ?? 1) * (o.lens ? Math.sin(Math.PI * Math.pow(v, 0.62)) : 1 - v * v), a = base[i], b = edge[i], p = o.puff?.(i / nu, v) ?? [0, 0, 0];
      return [a[0] + (b[0] - a[0]) * v + side[0] * t + p[0], a[1] + (b[1] - a[1]) * v + side[1] * t + p[1], a[2] + (b[2] - a[2]) * v + side[2] * t + p[2]];
    }, (i, j) => o.c(i / nu, j / nv), {
      flip: this.faces(base, edge, side) < 0 === f > 0, uv: (i, j) => [(i / nu) * rays, j / nv], ani: (i, j) => [o.w ? o.w(i / nu, j / nv) : j / nv, o.id?.[0] ?? 0, o.id?.[1] ?? 0], glow: o.glow && ((i, j) => o.glow!(i / nu, j / nv)),
    });
    return this;
  }
  private faces(base: P3[], edge: P3[], side: P3) { let s = 0; for (let i = 0; i < base.length - 1; i++) { const n = cross(sub(add(base[i + 1], edge[i + 1]), add(base[i], edge[i])), sub(edge[i], base[i])); s += n[0] * side[0] + n[1] * side[1] + n[2] * side[2]; } return s; }
  /** Round arm along a path. Radius may be [across, up]. Ends are closed when their radius is near zero. */
  tube(pts: P3[], r: (number | [number, number])[], seg: number, C: (t: number, a: number) => Col, o: { up?: P3; ani?: (t: number, a: number) => [number, number, number]; glow?: (t: number, a: number) => number; us?: number; flat?: (a: number) => number } = {}) {
    const n = pts.length, T = pts.map((_, i) => unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]))); let up: P3 = o.up ?? (Math.abs(T[0][1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]);
    const F = T.map((t) => { const x = unit(cross(up, t)); up = unit(cross(t, x)); return [x, up] as [P3, P3]; });
    return this.grid(n - 1, seg, (i, j) => { const a = (j / seg) * Math.PI * 2, q = r[i], rx = typeof q === 'number' ? q : q[0], ry = typeof q === 'number' ? q : q[1], k = o.flat?.(a) ?? 1; return add(add(pts[i], F[i][0], Math.sin(a) * rx * k), F[i][1], Math.cos(a) * ry * k); },
      (i, j) => C(i / (n - 1), (j / seg) * Math.PI * 2), { loop: true, uv: (i, j) => [(i / (n - 1)) * (o.us ?? 1), j / seg], ani: o.ani && ((i, j) => o.ani!(i / (n - 1), (j / seg) * Math.PI * 2)), glow: o.glow && ((i, j) => o.glow!(i / (n - 1), (j / seg) * Math.PI * 2)) });
  }
  /** Round button on a surface: eyes, spots, suckers, barnacles. Rings are [radius, height, colour, glow], from the rim to the middle. */
  knob(at: P3, n: P3, rings: [number, number, Col, number?][], seg = 10, squash = 1) {
    n = unit(n); const u = unit(cross(Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], n)), w = cross(n, u), R = rings;
    return this.grid(R.length - 1, seg, (i, j) => { const a = (j / seg) * Math.PI * 2, [r, h] = R[i]; return add(add(add(at, n, h), u, Math.sin(a) * r), w, Math.cos(a) * r * squash); }, (i) => R[i][2], { loop: true, glow: (i) => R[i][3] ?? 0, uv: (i, j) => [R[i][0], j / seg] });
  }
  /** Painted line on a surface: mouths, gills, stripes. */
  line(pts: P3[], nrm: P3[], width: (t: number) => number, c: Col, glow = 0) {
    const n = pts.length; return this.grid(n - 1, 1, (i, j) => { const t = unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])), s = unit(cross(nrm[i], t)); return add(pts[i], s, (j - 0.5) * 2 * width(i / (n - 1))); }, () => c, { glow: () => glow });
  }
  /** Ellipsoid. */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, C: Col | ((p: P3) => Col), nu = 6, nv = 10, glow = 0) {
    const f = (i: number, j: number): P3 => { const a = (i / nu) * Math.PI, b = (j / nv) * Math.PI * 2, s = Math.max(Math.sin(a), 0.01); return [s * Math.sin(b), s * Math.cos(b), -Math.cos(a)]; };
    return this.grid(nu, nv, (i, j) => { const p = f(i, j); return [x + p[0] * rx, y + p[1] * ry, z + p[2] * rz]; }, (i, j) => (typeof C === 'function' ? C(f(i, j)) : C), { loop: true, glow: () => glow, uv: (i, j) => [i / nu, j / nv] });
  }
  /** Eye with an iris, a pupil and a glint, looking along n. */
  eye(at: P3, n: P3, r: number, iris: Col, rim: Col, o: { fine?: boolean; slit?: number; glow?: number; glint?: P3; /** calm half-closed lid */ lid?: Col } = {}) {
    const k = this.kind, B: Col = [0.06, 0.07, 0.1], W: Col = [1, 1, 1], s = o.fine ? 14 : 9, g = o.glow ?? 0, m = unit(n); this.kind = K.eye;
    if (o.slit) { this.knob(at, m, [[r * 1.16, -r * 0.1, rim], [r, r * 0.26, mul(iris, 0.7), g * 0.6], [r * 0.72, r * 0.55, iris, g], [0.0005, r * 0.72, iris, g]], s); this.knob(add(at, m, r * 0.66), m, [[r * 0.62, -r * 0.05, B], [r * 0.3, r * 0.06, B], [0.0005, r * 0.09, B]], s, o.slit); }
    else this.knob(at, m, [[r * 1.16, -r * 0.1, rim], [r * 1.02, r * 0.26, mix(iris, W, 0.5), g * 0.5], [r * 0.86, r * 0.47, iris, g], [r * 0.64, r * 0.61, mul(iris, 0.7), g], [r * 0.6, r * 0.625, B], [0.0005, r * 0.72, B]], s);
    const h = o.glint ?? [0, 0.34, -0.22]; this.knob(add(add(at, m, r * (o.slit ? 0.72 : 0.66)), h, r), m, [[r * 0.2, 0, W, 0.5], [0.0004, r * 0.05, W, 0.5]], 6);
    this.kind = k; return this;
  }
  get tris() { return this.ix.length / 3; }
  build() {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3, no = new Int8Array(n * 3), co = new Uint8Array(n * 4);
    for (let i = 0; i < no.length; i++) no[i] = Math.round(this.nor[i] * 127); for (let i = 0; i < co.length; i++) co[i] = Math.round(Math.max(0, Math.min(1, this.col[i])) * 255);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(co, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uvs), 2)); g.setAttribute('ani', new THREE.BufferAttribute(new Float32Array(this.an), 4)); g.setAttribute('lay', new THREE.BufferAttribute(new Uint8Array(this.lay), 1));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.ix), 1) : new THREE.BufferAttribute(new Uint16Array(this.ix), 1)); g.computeBoundingSphere(); return g;
  }
}

/** A body along z from measurements at `st` (0 = nose .. 1 = end): height of the back, of the belly, half width. */
export interface Loft { at(s: number, a: number, up?: number): P3; normal(s: number, a: number): P3; /** painted line through [s, a] points, on both sides unless `one` */ draw(pts: [number, number][], w: number, c: Col, o?: { one?: boolean; glow?: number; up?: number; n?: number }): void; }
export function loft(g: Skin, m: { st: number[]; top: number[]; bot: number[]; wid: number[]; z0: number; len: number; sq?: number; /** extra shape: changes a surface point */ warp?: (p: P3, s: number, a: number) => P3 }, rings: number[], seg: number, C: (s: number, a: number) => Col, o: { ani?: (s: number, a: number) => [number, number, number]; glow?: (s: number, a: number) => number; us?: number } = {}): Loft {
  const t = curve(m.st, m.top), b = curve(m.st, m.bot), w = curve(m.st, m.wid), TAU = Math.PI * 2;
  const raw = (s: number, a: number): P3 => { const y = (t(s) + b(s)) / 2, h = (t(s) - b(s)) / 2, n = Math.sin(a), p: P3 = [Math.sign(n) * Math.pow(Math.abs(n), m.sq ?? 1) * w(s), y + Math.cos(a) * h, m.z0 + s * m.len]; return m.warp ? m.warp(p, s, a) : p; };
  const normal = (s: number, a: number): P3 => { const e = 0.008, p = Math.max(0.002, s - e), q = Math.min(1, s + e); return unit(cross(sub(raw(q, a), raw(p, a)), sub(raw(s, a + 0.05), raw(s, a - 0.05)))); };
  const at = (s: number, a: number, up = 0) => add(raw(s, a), up ? normal(s, a) : [0, 0, 0], up);
  g.grid(rings.length - 1, seg, (i, j) => raw(rings[i], (j / seg) * TAU), (i, j) => { const a = (j / seg) * TAU; return C(rings[i], a > Math.PI ? TAU - a : a); }, { loop: true, uv: (i, j) => [rings[i] * (o.us ?? 1), j / seg], ani: o.ani && ((i, j) => o.ani!(rings[i], (j / seg) * TAU)), glow: o.glow && ((i, j) => { const a = (j / seg) * TAU; return o.glow!(rings[i], a > Math.PI ? TAU - a : a); }) });
  return { at, normal, draw: (pts, wd, c, q = {}) => { const n = q.n ?? Math.max(4, pts.length * 3), ix = pts.map((_, i) => i), f = curve(ix, pts.map((p) => p[0])), h = curve(ix, pts.map((p) => p[1])); for (const d of q.one ? [1] : [1, -1]) { const P: P3[] = [], N: P3[] = []; for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * (pts.length - 1); P.push(at(f(u), h(u) * d, q.up ?? wd * 0.4)); N.push(normal(f(u), h(u) * d)); } g.line(P, N, (u) => wd * (0.3 + 0.7 * Math.sin(Math.PI * (0.06 + u * 0.88))), c, q.glow ?? 0); } } };
}
/** n + 1 even steps from a to b */
export const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
