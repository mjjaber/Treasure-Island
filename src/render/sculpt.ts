import * as THREE from 'three';
import { S, Surf } from './surf';
import { TAU } from '../core/math';

/**
 * A small modelling kit for rounded, organic things: people, tools and treasure.
 * Where GB stacks primitives, Sculpt lofts smooth skins through cross-sections, bevels its boxes and can bind every
 * corner to two bones, so elbows and knees bend softly. It writes the same attributes as GB, so `makeMat` lights it.
 */
export type V3 = [number, number, number];
/** Bones a and b, and how much of b (0..1). */
export type Bind = [number, number, number];
/** What a surface is made of, beyond its texture. Read by the character material. */
export const FINISH = { none: 0, skin: 1, hair: 2, eye: 3, glow: 4, navy: 5, red: 6, dots: 7, knit: 8, leather: 9 } as const;

/** A cross-section: an oval of half-width x and half-depth z, lying flat at height y. Angle 0 faces -Z, +90 degrees faces +X. */
export interface Ring {
  y: number; x: number; z?: number; /** centre */ cx?: number; cz?: number;
  /** 2 = oval, higher = squarer */ e?: number;
  /** tilt around X and Z */ tx?: number; tz?: number;
  col?: number; glow?: number; b?: Bind;
  /** crease here: the shading breaks at this ring */ hard?: boolean;
  /** open arc instead of a full ring, in radians */ a0?: number; a1?: number;
}
export interface LoftOpt {
  /** change the radius by angle and ring */ shape?: (ang: number, i: number) => number;
  /** move a finished point */ warp?: (p: V3, ang: number, i: number) => void;
  /** colour by place; return -1 to keep the ring colour */ paint?: (p: V3, ang: number, i: number) => number;
  /** the texture grain runs along the loft instead of around it */ along?: boolean;
  /** put more corners at the front (0..0.5) */ front?: number;
  flip?: boolean;
  /** thickness of an open sheet: also builds the inside and the edges */ thick?: number; /** colour of the inside */ inside?: number;
}
interface GridOpt { closed?: boolean; flip?: boolean; along?: boolean; col?: (i: number, j: number, p: V3) => number; glow?: (i: number, j: number) => number; bind?: (i: number, j: number) => Bind | undefined; hard?: boolean[]; su?: number; sv?: number; }

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4();
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Mix two colours. */
export const mixHex = (a: number, b: number, t: number) => { const f = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };
/** Darken (k < 1) or lighten (k > 1) a colour. */
export const tone = (h: number, k: number) => { const f = (s: number) => Math.min(255, Math.round(((h >> s) & 255) * k)); return (f(16) << 16) | (f(8) << 8) | f(0); };
/** A bell around 0, `w` wide. */
export const bell = (d: number, w: number) => Math.exp(-(d * d) / (w * w));

export class Sculpt {
  private P: number[] = []; private N: number[] = []; private C: number[] = []; private U: number[] = []; private L: number[] = []; private K: number[] = []; private I: number[] = [];
  private m = new THREE.Matrix4(); private stack: THREE.Matrix4[] = [];
  private hex = 0xffffff; private em = 0; private ly = 0; private us = 1; private fin = 0; private bd: Bind = [0, 0, 0]; private off = 0;
  /** Bind by place instead of by part: gets the finished position. */
  bindAt: ((p: V3) => Bind) | null = null;
  /** Painted shade: returns a brightness for a place and its normal. */
  ao: ((p: V3, n: V3) => number) | null = null;
  /** Share of corners to use around lofts and tubes: 1 near, about 0.5 for far-away versions. */
  constructor(public q = 1) {}
  get tris() { return this.I.length / 3; }

  color(hex: number, glow = 0) { this.hex = hex; this.em = glow; return this; }
  /** Surface texture, how many times finer than the world's, and the finish. */
  mat(s: Surf, scale = 1, finish: keyof typeof FINISH = 'none') { this.ly = S[s]; this.us = scale; this.fin = FINISH[finish]; return this; }
  bone(a: number, b = a, w = 0) { this.bd = [a, b, w]; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: number | V3 = 1) { this.stack.push(this.m.clone()); _m.compose(_a.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? _b.set(s, s, s) : _b.set(...s)); this.m.multiply(_m); return this; }
  pop() { this.m = this.stack.pop()!; return this; }
  /** Corners around, scaled by the level of detail. */
  seg(n: number, min = 4) { return Math.max(min, Math.round(n * this.q)); }

  private vert(p: V3, n: V3, u: number, v: number, hex: number, glow: number, b: Bind) {
    _a.set(...p).applyMatrix4(this.m); _b.set(...n).transformDirection(this.m);
    const P: V3 = [_a.x, _a.y, _a.z], k = this.ao ? this.ao(P, [_b.x, _b.y, _b.z]) : 1, B = this.bindAt ? this.bindAt(P) : b;
    this.P.push(...P); this.N.push(_b.x, _b.y, _b.z); this.U.push(u * this.us, v * this.us); this.L.push(this.ly); this.K.push(B[0], B[1], Math.round(B[2] * 255), this.fin);
    this.C.push(Math.min(1, (((hex >> 16) & 255) / 255) * k), Math.min(1, (((hex >> 8) & 255) / 255) * k), Math.min(1, ((hex & 255) / 255) * k), glow); return this.P.length / 3 - 1;
  }
  private tri(a: number, b: number, c: number) { this.I.push(a, b, c); }

  /** Skin over rows of points. */
  grid(R: V3[][], o: GridOpt = {}) {
    // creased rows split the skin into parts with their own shading
    if (o.hard?.some((h, i) => h && i > 0 && i < R.length - 1)) {
      let from = 0; for (let i = 1; i < R.length; i++) if (o.hard[i] || i === R.length - 1) { const f = from; this.grid(R.slice(f, i + 1), { ...o, hard: undefined, col: o.col && ((a, b, p) => o.col!(a + f, b, p)), glow: o.glow && ((a, b) => o.glow!(a + f, b)), bind: o.bind && ((a, b) => o.bind!(a + f, b)) }); from = i; } return this;
    }
    const n = R.length, m = R[0].length, N: V3[][] = [], last = m - 1;
    for (let i = 0; i < n; i++) { N.push([]); for (let j = 0; j < m; j++) {
      const jl = j > 0 ? j - 1 : o.closed ? last - 1 : 0, jr = j < last ? j + 1 : o.closed ? 1 : last; let du = sub(R[i][jr], R[i][jl]); const dv = sub(R[Math.min(n - 1, i + 1)][j], R[Math.max(0, i - 1)][j]);
      if (len(du) < 1e-7) { const k = i === 0 ? 1 : i - 1; if (k < n && k >= 0) du = sub(R[k][jr], R[k][jl]); }
      N[i].push(unit(cross(du, dv)));
    } }
    // the corners of a tip share one direction
    for (const i of [0, n - 1]) { if (n < 2 || len(sub(R[i][0], R[i][Math.floor(m / 2)])) > 1e-6 || len(sub(R[i][0], R[i][Math.floor(m / 3)])) > 1e-6) continue; const s: V3 = [0, 0, 0]; for (let j = 0; j < last; j++) for (let k = 0; k < 3; k++) s[k] += N[i][j][k]; const u = unit(s); if (len(s) > 1e-4) for (let j = 0; j < m; j++) N[i][j] = u; }
    const neg = !!o.flip, off = ((this.off += 0.37) % 1) * 3; let v = 0; const id: number[][] = [];
    // one scale for the whole strip keeps the texture square and seamless
    let w = 0; for (const r of R) { let l = 0; for (let j = 0; j < last; j++) l += len(sub(r[j + 1], r[j])); w = Math.max(w, l); }
    for (let i = 0; i < n; i++) { id.push([]); if (i) v += len(sub(R[i][Math.floor(m / 2)], R[i - 1][Math.floor(m / 2)])) || 0; for (let j = 0; j < m; j++) { const c = N[i][j], u = (j / last) * w, hx = o.col ? o.col(i, j, R[i][j]) : this.hex; id[i].push(this.vert(R[i][j], neg ? [-c[0], -c[1], -c[2]] : c, (o.along ? v : u) * (o.su ?? 1) + off, (o.along ? u : v) * (o.sv ?? 1) + off, hx < 0 ? this.hex : hx, o.glow ? o.glow(i, j) : this.em, o.bind?.(i, j) ?? this.bd)); } }
    const flat = (a: V3, b: V3) => len(sub(a, b)) < 1e-6;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < last; j++) { const a = id[i][j], b = id[i][j + 1], c = id[i + 1][j + 1], d = id[i + 1][j], A = R[i][j], B = R[i][j + 1], C = R[i + 1][j + 1], D = R[i + 1][j]; if (!flat(A, B) && !flat(B, C)) neg ? this.tri(a, c, b) : this.tri(a, b, c); if (!flat(C, D) && !flat(D, A)) neg ? this.tri(a, d, c) : this.tri(a, c, d); }
    return this;
  }

  /** Skin through flat cross-sections stacked along Y. */
  loft(rings: Ring[], seg: number, o: LoftOpt = {}) {
    const n = this.seg(seg), n0 = rings.length - 1, open = rings[0].a0 !== undefined, R: V3[][] = [], A: number[][] = [];
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i], rx = r.x, rz = r.z ?? r.x, k = 2 / (r.e ?? 2), row: V3[] = [], an: number[] = [], sx = Math.sin(r.tx ?? 0), cx = Math.cos(r.tx ?? 0), sz = Math.sin(r.tz ?? 0), cz = Math.cos(r.tz ?? 0);
      for (let j = 0; j <= n; j++) {
        let t = j / n; if (o.front && !open) t -= (o.front / TAU) * Math.sin(t * TAU) * 1; const ang = open ? r.a0! + ((r.a1 ?? TAU - r.a0!) - r.a0!) * (j / n) : t * TAU, s = Math.sin(ang), c = Math.cos(ang), f = o.shape ? o.shape(ang, i) : 1;
        const x = Math.sign(s) * Math.pow(Math.abs(s), k) * rx * f, z = -Math.sign(c) * Math.pow(Math.abs(c), k) * rz * f, y = x * sz, x2 = x * cz; const p: V3 = [(r.cx ?? 0) + x2, r.y + y * cx - z * sx, (r.cz ?? 0) + z * cx + y * sx]; if (o.warp) o.warp(p, ang, i); row.push(p); an.push(ang);
      }
      if (!open) row[n] = [...row[0]]; R.push(row); A.push(an);
    }
    // a profile listed from the bottom up has its outside on the right
    const up = rings[n0].y >= rings[0].y; const base: GridOpt = { closed: !open, flip: up !== !!o.flip, along: o.along, hard: rings.map((r) => !!r.hard), col: (i, j, p) => { const c = o.paint ? o.paint(p, A[i][j], i) : -1; return c >= 0 ? c : rings[i].col ?? this.hex; }, glow: (i) => rings[i].glow ?? this.em, bind: (i) => rings[i].b };
    this.grid(R, base); if (open && o.thick) this.lining(R, base, o.thick, o.inside ?? this.hex); return this;
  }
  /** The inside and the edges of an open sheet. */
  private lining(R: V3[][], o: GridOpt, t: number, col: number) {
    const n = R.length, m = R[0].length, s = o.flip ? -t : t;
    const In = R.map((r, i) => r.map((p, j): V3 => { const du = sub(r[Math.min(m - 1, j + 1)], r[Math.max(0, j - 1)]), dv = sub(R[Math.min(n - 1, i + 1)][j], R[Math.max(0, i - 1)][j]); const c = unit(cross(du, dv)); return [p[0] - c[0] * s, p[1] - c[1] * s, p[2] - c[2] * s]; }));
    this.grid(In, { ...o, flip: !o.flip, hard: undefined, col: () => col }); const edge = (a: V3[], b: V3[], bind: (j: number) => Bind | undefined, c: (j: number) => number, out: V3) => { const e = [a, b], f = cross(sub(a[a.length - 1], a[0]), sub(b[0], a[0])); this.grid(e, { flip: f[0] * out[0] + f[1] * out[1] + f[2] * out[2] < 0, bind: (_, j) => bind(j), col: (_, j) => c(j) }); };
    const C = (i: number, j: number) => o.col!(i, j, R[i][j]); edge(R[n - 1], In[n - 1], () => o.bind?.(n - 1, 0), (j) => C(n - 1, j), sub(R[n - 1][0], R[n - 2][0]));
    edge(R.map((r) => r[0]), In.map((r) => r[0]), (i) => o.bind?.(i, 0), (i) => C(i, 0), sub(R[0][0], R[0][1])); edge(R.map((r) => r[m - 1]), In.map((r) => r[m - 1]), (i) => o.bind?.(i, 0), (i) => C(i, m - 1), sub(R[0][m - 1], R[0][m - 2]));
  }

  /** Round or flattened tube along a path. `r` per point: one radius, or [sideways, along `up`]. Ends close to a soft tip unless `open`. */
  tube(path: V3[], r: number | (number | [number, number])[], seg: number, o: { up?: V3; open?: boolean; loop?: boolean; col?: (i: number, j: number) => number; bind?: (i: number) => Bind; glow?: (i: number) => number; cross?: boolean; e?: number } = {}) {
    if (typeof r === 'number') r = path.map(() => r as number);
    const n = this.seg(seg, 3), R: V3[][] = [], N = path.length; let up = unit(o.up ?? [0.13, 0.99, 0.05]); const two = (k: number): [number, number] => { const q = r[Math.min(r.length - 1, k)]; return typeof q === 'number' ? [q, q] : q; };
    const map: number[] = []; const ring = (c: V3, sd: V3, ud: V3, a: number, b: number, k: number) => { const row: V3[] = [], pw = 2 / (o.e ?? 2); for (let j = 0; j <= n; j++) { const t = (j / n) * TAU, s0 = Math.sin(t), c0 = Math.cos(t), s = Math.sign(s0) * Math.pow(Math.abs(s0), pw) * a, q = Math.sign(c0) * Math.pow(Math.abs(c0), pw) * b; row.push([c[0] + sd[0] * s + ud[0] * q, c[1] + sd[1] * s + ud[1] * q, c[2] + sd[2] * s + ud[2] * q]); } row[n] = [...row[0]]; R.push(row); map.push(k); };
    for (let i = 0; i < N; i++) {
      const a = o.loop ? path[(i + N - 2) % (N - 1)] : path[Math.max(0, i - 1)], b = o.loop ? path[(i + 1) % (N - 1)] : path[Math.min(N - 1, i + 1)], t = unit(sub(b, a)); let sd = cross(t, up); if (len(sd) < 1e-3) sd = cross(t, [1, 0, 0]); sd = unit(sd); const ud = unit(cross(sd, t)); if (!o.up) up = ud;
      const [x, y] = two(i), end = !o.open && !o.loop; if (end && i === 0) ring([path[0][0] - t[0] * y * 0.5, path[0][1] - t[1] * y * 0.5, path[0][2] - t[2] * y * 0.5], sd, ud, 0, 0, 0); ring(path[i], sd, ud, x, y, i); if (end && i === N - 1) ring([path[i][0] + t[0] * y * 0.5, path[i][1] + t[1] * y * 0.5, path[i][2] + t[2] * y * 0.5], sd, ud, 0, 0, i);
    }
    return this.grid(R, { closed: true, along: !o.cross, col: o.col && ((i, j) => o.col!(map[i], j)), glow: o.glow && ((i) => o.glow!(map[i])), bind: o.bind && ((i) => o.bind!(map[i])) });
  }

  /** Closed skin from a function of the angle around (0 = front) and the way up (0..1, bottom to top). */
  shell(f: (ang: number, v: number) => V3, seg: number, rows: number, o: LoftOpt & { col?: (ang: number, v: number) => number; bind?: (v: number) => Bind } = {}) { const n = this.seg(seg), m = Math.max(2, Math.round(rows * (this.q < 1 ? 0.65 : 1))), R: V3[][] = []; for (let i = 0; i <= m; i++) { const r: V3[] = []; for (let j = 0; j <= n; j++) r.push(f((j === n ? 0 : j / n) * TAU, i / m)); R.push(r); } return this.grid(R, { closed: true, flip: !o.flip, along: o.along, col: o.col && ((i, j) => o.col!((j / n) * TAU, i / m)), bind: o.bind && ((i) => o.bind!(i / m)) }); }

  /** Ball with an optional change of shape (unit direction in, factor or moved point out). */
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, seg = 10, o: LoftOpt = {}) { const k = Math.max(3, Math.round(this.seg(seg) * 0.62)), rings: Ring[] = []; for (let i = 0; i <= k; i++) { const a = (i / k - 0.5) * Math.PI; rings.push({ y: y + Math.sin(a) * ry, x: Math.max(0, Math.cos(a)) * rx * (i === 0 || i === k ? 0 : 1), z: Math.max(0, Math.cos(a)) * rz * (i === 0 || i === k ? 0 : 1), cx: x, cz: z }); } return this.loft(rings, seg, o); }

  /** A surface from a function of u and v (0..1). With `thick` it gets a back and edges. */
  patch(f: (u: number, v: number) => V3, nu: number, nv: number, o: { col?: (u: number, v: number) => number; back?: number; thick?: number; bind?: (u: number, v: number) => Bind; flip?: boolean; along?: boolean; glow?: number } = {}) {
    const a = Math.max(1, Math.round(nu * (this.q < 1 ? 0.6 : 1))), b = Math.max(1, Math.round(nv * (this.q < 1 ? 0.6 : 1))), R: V3[][] = []; for (let i = 0; i <= b; i++) { const r: V3[] = []; for (let j = 0; j <= a; j++) r.push(f(j / a, i / b)); R.push(r); }
    const g: GridOpt = { flip: o.flip, along: o.along, col: o.col && ((i, j) => o.col!(j / a, i / b)), bind: o.bind && ((i, j) => o.bind!(j / a, i / b)), glow: o.glow !== undefined ? () => o.glow! : undefined }; this.grid(R, g); if (!o.thick) return this;
    const t = o.thick * (o.flip ? -1 : 1), In = R.map((r, i) => r.map((p, j): V3 => { const c = unit(cross(sub(r[Math.min(a, j + 1)], r[Math.max(0, j - 1)]), sub(R[Math.min(b, i + 1)][j], R[Math.max(0, i - 1)][j]))); return [p[0] - c[0] * t, p[1] - c[1] * t, p[2] - c[2] * t]; })); this.grid(In, { ...g, flip: !o.flip, col: o.back !== undefined ? () => o.back! : g.col });
    // edges, all the way round
    const loop: [number, number][] = []; for (let j = 0; j <= a; j++) loop.push([0, j]); for (let i = 1; i <= b; i++) loop.push([i, a]); for (let j = a - 1; j >= 0; j--) loop.push([b, j]); for (let i = b - 1; i >= 0; i--) loop.push([i, 0]);
    return this.grid([loop.map(([i, j]) => R[i][j]), loop.map(([i, j]) => In[i][j])], { flip: !o.flip, col: g.col && ((_, k) => g.col!(loop[k][0], loop[k][1], [0, 0, 0])), bind: g.bind && ((_, k) => g.bind!(loop[k][0], loop[k][1])) });
  }

  /** Box with rounded-looking edges: 24 corners, 44 triangles. `tx`, `tz` scale the top. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, bev = 0.006, tx = 1, tz = tx) {
    const h: V3 = [sx / 2, sy / 2, sz / 2], b = Math.min(bev, h[0] * 0.9, h[1] * 0.9, h[2] * 0.9), id = new Map<string, number>(), off = ((this.off += 0.37) % 1) * 3;
    const at = (c: V3, ax: number): V3 => { const p: V3 = [c[0] * (h[0] - (ax === 0 ? 0 : b)), c[1] * (h[1] - (ax === 1 ? 0 : b)), c[2] * (h[2] - (ax === 2 ? 0 : b))], t = p[1] / h[1] * 0.5 + 0.5; return [x + p[0] * (1 + (tx - 1) * t), y + p[1], z + p[2] * (1 + (tz - 1) * t)]; };
    const C: V3[] = []; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) C.push([i, j, k]);
    for (const c of C) for (let ax = 0; ax < 3; ax++) { const n: V3 = [0, 0, 0]; n[ax] = c[ax]; const p = at(c, ax), q: V3 = [p[0] - x, p[1] - y, p[2] - z], [a, e] = ax === 0 ? [2, 1] : ax === 1 ? [0, 2] : [0, 1], long = h[a] >= h[e]; id.set(c.join() + ax, this.vert(p, n, off + q[long ? a : e], off + q[long ? e : a], this.hex, this.em, this.bd)); }
    const V = (c: V3, ax: number) => id.get(c.join() + ax)!, pos = (i: number): V3 => [this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]], c0 = pos(V([-1, -1, -1], 0)), c1 = pos(V([1, 1, 1], 0)), mid: V3 = [(c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2, (c0[2] + c1[2]) / 2];
    const face = (...v: number[]) => { const a = pos(v[0]), n = cross(sub(pos(v[1]), a), sub(pos(v[2]), a)), d = sub(a, mid), f = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0; for (let i = 1; i < v.length - 1; i++) f ? this.tri(v[0], v[i], v[i + 1]) : this.tri(v[0], v[i + 1], v[i]); };
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const [a, e] = ax === 0 ? [1, 2] : ax === 1 ? [0, 2] : [0, 1]; const k = (i: number, j: number) => { const c: V3 = [0, 0, 0]; c[ax] = s; c[a] = i; c[e] = j; return V(c, ax); }; face(k(-1, -1), k(1, -1), k(1, 1), k(-1, 1)); }
    if (b > 0) { for (let ax = 0; ax < 3; ax++) { const [a, e] = ax === 0 ? [1, 2] : ax === 1 ? [0, 2] : [0, 1]; for (const i of [-1, 1]) for (const j of [-1, 1]) { const c = (s: number): V3 => { const q: V3 = [0, 0, 0]; q[ax] = s; q[a] = i; q[e] = j; return q; }; face(V(c(-1), a), V(c(1), a), V(c(1), e), V(c(-1), e)); } } for (const c of C) face(V(c, 0), V(c, 1), V(c, 2)); }
    return this;
  }
  /** Small domed stud, button or rivet, pointing along `n`. */
  stud(p: V3, n: V3, r: number, h = r * 0.6, seg = 6) { const d = unit(n), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d)), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); return this.push(p[0], p[1], p[2], e.y, e.x, e.z).loft([{ y: -h * 0.2, x: r }, { y: h * 0.45, x: r * 0.86 }, { y: h, x: 0 }], seg).pop(); }
  /** Turn a profile of [radius, height] pairs around the Y axis. A third value of 1 makes a crease. */
  turn(pts: [number, number, number?][], seg = 12, o: LoftOpt = {}) { return this.loft(pts.map(([x, y, h]) => ({ x, y, hard: !!h })), seg, o); }

  turnAt(x: number, y: number, z: number, pts: [number, number][], seg = 12, o: LoftOpt = {}) { return this.loft(pts.map(([r, h]) => ({ x: r, y: y + h, cx: x, cz: z })), seg, o); }

  build(skinned = false) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); const N = new Int8Array(this.N.length); for (let i = 0; i < N.length; i++) N[i] = Math.round(this.N[i] * 127); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true));
    const C = new Uint8Array(this.C.length); for (let i = 0; i < C.length; i++) C[i] = Math.round(Math.max(0, Math.min(1, this.C[i])) * 255); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('lay', new THREE.BufferAttribute(new Uint8Array(this.L), 1));
    if (skinned) g.setAttribute('skin', new THREE.BufferAttribute(new Uint8Array(this.K), 4)); g.setIndex(this.P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); g.computeBoundingSphere(); return g;
  }
}
