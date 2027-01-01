import * as THREE from 'three';
import { TAU } from '../core/math';
import { S, Surf } from './surf';
type V = [number, number, number];
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
let us = 1; const urnd = () => { us = (us * 48271) % 2147483647; return us / 2147483647; };
type UV8 = [number, number, number, number, number, number, number, number];
/** Builds vertex-coloured meshes. Call `mat('wood')` to choose the surface texture, and build with `smooth` for rounded shading. */
export class GB {
  pos: number[] = []; nor: number[] = []; col: number[] = []; bone: number[] = []; suv: number[] = []; uv: number[] = []; lay: number[] = []; private ly = 0;
  m = new THREE.Matrix4(); private st: THREE.Matrix4[] = [];
  private c = [1, 1, 1]; private a = 0; b = 0; jit = 0.05;
  /** Fake occlusion: colours fade by `amt` towards y0. */
  grad: { y0: number; y1: number; amt: number } | null = null;
  color(hex: number, a = 0) { this.c = [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; this.a = a; return this; }
  /** Surface texture for what follows. Planks, masts and beams get their grain along the longest side by themselves. */
  mat(s: Surf) { this.ly = S[s]; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: number | V = 1) { this.st.push(this.m.clone()); _e.set(rx, ry, rz, 'YXZ'); const t = new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e), typeof s === 'number' ? _s.set(s, s, s) : _s.set(...s)); this.m.multiply(t); return this; }
  pop() { this.m = this.st.pop()!; return this; }
  private vert(p: V, n: THREE.Vector3, k: number, a = this.a, u = -999, w = -999) {
    _v.set(...p).applyMatrix4(this.m); let g = k; if (this.grad) { const t = Math.max(0, Math.min(1, (_v.y - this.grad.y0) / (this.grad.y1 - this.grad.y0))); g *= 1 - this.grad.amt * (1 - t); }
    this.pos.push(_v.x, _v.y, _v.z); this.nor.push(n.x, n.y, n.z); this.col.push(Math.min(1, this.c[0] * g), Math.min(1, this.c[1] * g), Math.min(1, this.c[2] * g), a); this.bone.push(this.b); this.suv.push(0, 0); this.uv.push(u, w); this.lay.push(this.ly);
  }
  tri(a: V, b: V, c: V, k = 1, sw?: V, uv?: number[]) {
    const A = new THREE.Vector3(...a).applyMatrix4(this.m), B = new THREE.Vector3(...b).applyMatrix4(this.m), C = new THREE.Vector3(...c).applyMatrix4(this.m);
    _n.copy(B).sub(A).cross(C.sub(A)).normalize(); const n = _n.clone();
    const t = uv ?? [-999, -999, -999, -999, -999, -999]; this.vert(a, n, k, sw ? sw[0] : this.a, t[0], t[1]); this.vert(b, n, k, sw ? sw[1] : this.a, t[2], t[3]); this.vert(c, n, k, sw ? sw[2] : this.a, t[4], t[5]); return this;
  }
  quad(a: V, b: V, c: V, d: V, k = 1, sw?: [number, number, number, number], uv?: UV8) {
    if (!uv) { const e = this.m.elements, L = (p: V, q: V) => { const x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2]; return Math.hypot(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z); }; const p = Math.max(L(a, b), L(d, c)), q = Math.max(L(a, d), L(b, c)), o = urnd() * 7, w = urnd() * 7; uv = p >= q ? [o, w, o + p, w, o + p, w + q, o, w + q] : [o, w, o, w + p, o + q, w + p, o + q, w]; }
    this.tri(a, b, c, k, sw && [sw[0], sw[1], sw[2]], [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]); this.tri(a, c, d, k, sw && [sw[0], sw[2], sw[3]], [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]); return this;
  }
  private j() { return 1 + (rnd() - 0.5) * 2 * this.jit; }
  /** Axis-aligned box with optional taper of the top. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, tx = 1, tz = tx, skip = '') {
    const a = sx / 2, b = sy / 2, c = sz / 2, k = this.j(); const P: V[] = [[x - a, y - b, z - c], [x + a, y - b, z - c], [x + a, y - b, z + c], [x - a, y - b, z + c], [x - a * tx, y + b, z - c * tz], [x + a * tx, y + b, z - c * tz], [x + a * tx, y + b, z + c * tz], [x - a * tx, y + b, z + c * tz]];
    const f = (n: string, i: number, j: number, l: number, m: number) => { if (!skip.includes(n)) this.quad(P[i], P[j], P[l], P[m], k); };
    f('t', 4, 7, 6, 5); f('b', 0, 1, 2, 3); f('n', 1, 0, 4, 5); f('s', 3, 2, 6, 7); f('w', 0, 3, 7, 4); f('e', 2, 1, 5, 6); return this;
  }
  /** Tapered cylinder between two points. */
  cyl(p0: V, p1: V, r0: number, r1: number, seg = 6, caps = true, sw?: [number, number]) {
    const A = new THREE.Vector3(...p0), B = new THREE.Vector3(...p1), d = B.clone().sub(A).normalize(), u = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const s = u.clone().cross(d).normalize(), t = d.clone().cross(s); const k = this.j(), len = A.distanceTo(B), cw = TAU * Math.max(r0, r1), uo = urnd() * 7, vo = urnd() * 7;
    const ring = (o: THREE.Vector3, r: number, i: number): V => { const a = (i / seg) * TAU, c = Math.cos(a) * r, e = Math.sin(a) * r; return [o.x + s.x * c + t.x * e, o.y + s.y * c + t.y * e, o.z + s.z * c + t.z * e]; };
    for (let i = 0; i < seg; i++) { const a = ring(A, r0, i), b = ring(A, r0, i + 1), c = ring(B, r1, i + 1), e = ring(B, r1, i); const v0 = vo + (i / seg) * cw, v1 = vo + ((i + 1) / seg) * cw; this.quad(a, b, c, e, k, sw && [sw[0], sw[0], sw[1], sw[1]], [uo, v0, uo, v1, uo + len, v1, uo + len, v0]); if (caps) { if (r1 > 0.01) this.tri(e, c, p1, k, sw && [sw[1], sw[1], sw[1]]); if (r0 > 0.01) this.tri(b, a, p0, k, sw && [sw[0], sw[0], sw[0]]); } }
    return this;
  }
  /** Lumpy ball. */
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, det = 1, lump = 0, sway = false) {
    const g = new THREE.IcosahedronGeometry(1, det), p = g.getAttribute('position'), k = this.j(), sd = rnd() * 99;
    const P = (i: number): V => { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), l = 1 + lump * Math.sin(a * 5.1 + sd) * Math.cos(b * 4.3 + sd) * Math.sin(c * 4.7 + sd * 2) * 1.6; return [x + a * rx * l, y + b * ry * l, z + c * rz * l]; };
    for (let i = 0; i < p.count; i += 3) { const a = P(i), b = P(i + 1), c = P(i + 2), sh = k * (sway ? 0.8 + 0.2 * ((p.getY(i) + 1) / 2) + rnd() * 0.08 : 1); this.tri(a, b, c, sh); }
    g.dispose(); return this;
  }
  /** Surface of revolution from [radius, y] pairs. */
  lathe(pts: [number, number][], seg = 8) { const k = this.j(); for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, b = ((i + 1) / seg) * TAU, [r0, y0] = pts[j], [r1, y1] = pts[j + 1]; const P = (r: number, y: number, t: number): V => [Math.cos(t) * r, y, -Math.sin(t) * r]; if (r0 < 0.001) this.tri(P(0, y0, 0), P(r1, y1, b), P(r1, y1, a), k); else if (r1 < 0.001) this.tri(P(r0, y0, a), P(r0, y0, b), P(0, y1, 0), k); else this.quad(P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a), k); } return this; }
  tube(pts: V[], r: number[], seg = 6) { for (let i = 0; i < pts.length - 1; i++) this.cyl(pts[i], pts[i + 1], r[i], r[i + 1], seg, i === 0 || i === pts.length - 2); return this; }
  /** Round the shading over edges flatter than `deg` degrees. */
  private soften(deg: number) {
    const { pos, nor, bone } = this, n = pos.length / 3, lim = Math.cos((deg * Math.PI) / 180), at = new Map<string, number[]>(), out = new Float32Array(nor.length); for (let i = 0; i < n; i++) { const k = `${Math.round(pos[i * 3] * 400)},${Math.round(pos[i * 3 + 1] * 400)},${Math.round(pos[i * 3 + 2] * 400)},${bone[i]}`; const l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
    for (const l of at.values()) for (const i of l) { const a = nor[i * 3], b = nor[i * 3 + 1], c = nor[i * 3 + 2]; let x = 0, y = 0, z = 0; for (const j of l) { const d = nor[j * 3], e = nor[j * 3 + 1], f = nor[j * 3 + 2]; if (a * d + b * e + c * f >= lim) { x += d; y += e; z += f; } } const q = Math.hypot(x, y, z) || 1; out[i * 3] = x / q; out[i * 3 + 1] = y / q; out[i * 3 + 2] = z / q; }
    for (let i = 0; i < out.length; i++) nor[i] = out[i];
  }
  build(extra: { bone?: boolean; suv?: boolean; smooth?: number } = {}) {
    if (extra.smooth) this.soften(extra.smooth);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Int8BufferAttribute(this.nor.map((v) => Math.round(v * 127)), 3, true)); g.setAttribute('color', new THREE.Uint8BufferAttribute(this.col.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255)), 4, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('lay', new THREE.Uint8BufferAttribute(this.lay, 1));
    if (extra.bone) g.setAttribute('bone', new THREE.Float32BufferAttribute(this.bone, 1)); if (extra.suv) g.setAttribute('suv', new THREE.Float32BufferAttribute(this.suv, 2)); g.computeBoundingSphere(); return g;
  }
}
