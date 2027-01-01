import * as THREE from 'three';
import { GB } from './geo';
import { M } from './materials';
import { islands, Prop, PROP_TYPES, PropType } from '../world/world';
import { TAU } from '../core/math';
import { DIVES } from '../world/layout';
import { Rng } from '../core/rng';
type V = [number, number, number];

const frond = (g: GB, a: number, len: number, droop: number, w: number, y: number, x0 = 0, z0 = 0, segs = 4) => {
  const c = Math.cos(a), s = Math.sin(a), P = (t: number, o: number): V => { const d = len * t, yy = y + Math.sin(t * 2.2) * len * 0.22 - droop * t * t; return [x0 + c * d - s * o, yy - Math.abs(o) * 0.35, z0 + s * d + c * o]; };
  for (let i = 0; i < segs; i++) { const t0 = i / segs, t1 = (i + 1) / segs, w0 = w * Math.sin(Math.PI * (0.12 + t0 * 0.88)), w1 = i === segs - 1 ? 0 : w * Math.sin(Math.PI * (0.12 + t1 * 0.88)); const k0 = 0.84 + 0.2 * t0, sw: [number, number, number, number] = [0.35 + t0 * 0.65, 0.35 + t0 * 0.65, 0.35 + t1 * 0.65, 0.35 + t1 * 0.65]; g.quad(P(t0, 0), P(t0, w0), P(t1, w1), P(t1, 0), k0, sw); g.quad(P(t0, -w0), P(t0, 0), P(t1, 0), P(t1, -w1), k0 * 0.86, sw); }
};
const build: Record<PropType, (lo: boolean) => GB> = {
  palm: (lo) => { const g = new GB(); g.color(0xa9835c); const P: V[] = [[0, -0.6, 0], [0.25, 2, 0], [0.75, 4.2, 0.1], [1.55, 6.2, 0.2]]; if (lo) g.cyl(P[0], P[3], 0.3, 0.17, 4, false, [0, 0.35]); else for (let i = 0; i < 3; i++) g.cyl(P[i], P[i + 1], 0.34 - i * 0.07, 0.27 - i * 0.05, 6, false, [i * 0.1, i * 0.1 + 0.1]); g.color(0x5fae4e); const n = lo ? 6 : 9; for (let i = 0; i < n; i++) { g.color(i % 3 === 0 ? 0x7cc255 : i % 3 === 1 ? 0x55a64c : 0x43944a); frond(g, (i / n) * TAU, 3.2 + (i % 2) * 0.5, 1.7 + (i % 3) * 0.4, 0.55, 6.15, 1.55, 0.2, lo ? 2 : 4); } if (!lo) { g.color(0x6b4630); for (const a of [0, 2, 4]) g.ball(1.55 + Math.cos(a) * 0.3, 5.9, 0.2 + Math.sin(a) * 0.3, 0.2, 0.22, 0.2, 0); } return g; },
  palmB: (lo) => { const g = new GB(); g.color(0x97785c); if (lo) g.cyl([0, -0.6, 0], [-0.5, 5, 0], 0.34, 0.2, 4, false, [0, 0.25]); else { g.cyl([0, -0.6, 0], [0.05, 2.4, 0], 0.42, 0.28, 6, false, [0, 0.1]); g.cyl([0.05, 2.4, 0], [-0.5, 5, 0], 0.28, 0.2, 6, false, [0.1, 0.25]); } const n = lo ? 6 : 11; for (let i = 0; i < n; i++) { g.color(i % 2 ? 0x4a9c5c : 0x6cb85c); frond(g, (i / n) * TAU + 0.2, 2.5 + (i % 3) * 0.3, 0.7 + (i % 3) * 0.7, 0.7, 4.95, -0.5, 0, lo ? 2 : 3); } return g; },
  tree: (lo) => { const g = new GB(); g.color(0x7c5a46).cyl([0, -0.8, 0], [0.2, 3.4, 0], 0.42, 0.26, lo ? 4 : 6, false, [0, 0.1]); if (!lo) { g.cyl([0.15, 2.4, 0], [1.3, 3.9, 0.5], 0.18, 0.1, 4, false, [0.1, 0.2]); g.cyl([0.1, 2.1, 0], [-1.1, 3.5, -0.5], 0.18, 0.1, 4, false, [0.1, 0.2]); } g.grad = { y0: 2.2, y1: 6.6, amt: 0.42 }; const B: [number, number, number, number][] = lo ? [[0.2, 4.8, 0, 2.5]] : [[0.2, 5.1, 0, 2.05], [1.6, 4.3, 0.7, 1.45], [-1.4, 4, -0.5, 1.5], [0.1, 4.1, -1.5, 1.25], [-0.3, 4.2, 1.5, 1.25]]; B.forEach(([x, y, z, r], i) => { g.color([0x6fae48, 0x5fa04a, 0x7cba50, 0x558f48, 0x69a84c][i], 0.42).ball(x, y, z, r, r * 0.78, r, 1, 0.14, true); }); return g; },
  pine: (lo) => { const g = new GB(); g.color(0x6e5040).cyl([0, -0.8, 0], [0, 2.4, 0], 0.32, 0.2, 5, false, [0, 0.05]); g.grad = { y0: 1, y1: 6.5, amt: 0.35 }; const n = lo ? 2 : 4; for (let i = 0; i < n; i++) { const t = i / n, y = 1.5 + t * 4.6, r = 2 * (1 - t * 0.72); g.color(i % 2 ? 0x5c8a4e : 0x4b7a4a, 0.2 + t * 0.4).cyl([0, y, 0], [0.1 * i, y + 2.3 - t * 0.5, 0], r, 0.04, lo ? 5 : 7, true); } return g; },
  bloom: (lo) => { const g = new GB(); g.color(0xb59a92).cyl([0, -0.8, 0], [-0.3, 2.6, 0.2], 0.36, 0.22, lo ? 4 : 6, false, [0, 0.1]); if (!lo) { g.cyl([-0.3, 2.5, 0.2], [0.9, 4.3, 0.5], 0.2, 0.1, 5, false, [0.1, 0.25]); g.cyl([-0.3, 2.5, 0.2], [-1.4, 4.1, -0.5], 0.2, 0.1, 5, false, [0.1, 0.25]); } g.grad = { y0: 2.6, y1: 6.4, amt: 0.3 }; const B: [number, number, number, number][] = lo ? [[-0.2, 4.8, 0, 2.5]] : [[0.9, 4.9, 0.5, 1.7], [-1.5, 4.7, -0.6, 1.7], [-0.2, 5.6, 0, 1.6], [0, 4.5, 1.5, 1.1]]; for (const [x, y, z, r] of B) g.color(0xffffff, 0.45).ball(x, y, z, r, r * 0.62, r, 1, 0.1, true); return g; },
  bush: (lo) => { const g = new GB(); g.grad = { y0: -0.2, y1: 1.3, amt: 0.45 }; g.color(0x66a44c, 0.25).ball(0, 0.45, 0, 0.95, 0.75, 0.95, 1, 0.12, true); if (!lo) { g.color(0x55924a, 0.25).ball(0.8, 0.3, 0.3, 0.6, 0.5, 0.6, 0, 0.1, true); g.color(0x78b456, 0.25).ball(-0.5, 0.35, -0.6, 0.65, 0.55, 0.65, 0, 0.1, true); } return g; },
  fern: (lo) => { const g = new GB(); const n = lo ? 5 : 8; for (let i = 0; i < n; i++) { g.color(i % 2 ? 0x4f9a50 : 0x72b458); frond(g, (i / n) * TAU, 1.15, 0.55, 0.22, 0.05, 0, 0, 2); } return g; },
  grass: () => { const g = new GB(), r = new Rng(3); for (let i = 0; i < 7; i++) { const a = r.range(0, TAU), x = r.range(-0.45, 0.45), z = r.range(-0.45, 0.45), h = r.range(0.45, 0.95), w = 0.09, lx = Math.cos(a) * 0.3, lz = Math.sin(a) * 0.3; g.color(i % 3 ? 0xffffff : 0xe2f0b0); const P = (o: number, y: number, k: number): V => [x + Math.cos(a + 1.57) * o + lx * k, y, z + Math.sin(a + 1.57) * o + lz * k]; g.tri(P(-w, -0.1, 0), P(w, -0.1, 0), P(0, h, 1), 0.92 + r.range(0, 0.1), [0, 0, 0.8]); } return g; },
  flower: () => { const g = new GB(), r = new Rng(8); for (let i = 0; i < 5; i++) { const x = r.range(-0.5, 0.5), z = r.range(-0.5, 0.5), h = r.range(0.35, 0.7); g.color(0x6aa850, 0.3).cyl([x, -0.1, z], [x, h, z], 0.025, 0.02, 3, false, [0, 0.4]); g.color([0xff8f7a, 0xfff0b0, 0xf2a6d8][i % 3], 0.4); for (let k = 0; k < 4; k++) { const a = k * TAU / 4; g.tri([x, h, z], [x + Math.cos(a) * 0.17, h + 0.06, z + Math.sin(a) * 0.17], [x + Math.cos(a + 1) * 0.17, h + 0.06, z + Math.sin(a + 1) * 0.17], 1, [0.4, 0.5, 0.5]); } } return g; },
  rockS: () => { const g = new GB(); g.grad = { y0: -0.3, y1: 0.6, amt: 0.4 }; g.color(0xffffff).ball(0, 0.1, 0, 0.55, 0.4, 0.48, 0, 0.2); g.ball(0.55, 0, 0.2, 0.28, 0.24, 0.3, 0, 0.2); return g; },
  rockM: () => { const g = new GB(); g.grad = { y0: -0.6, y1: 1.7, amt: 0.45 }; g.color(0xffffff).ball(0, 0.35, 0, 1.5, 1.25, 1.25, 1, 0.2); g.ball(1, 0, 0.5, 0.8, 0.7, 0.8, 1, 0.2); return g; },
  rockL: () => { const g = new GB(); g.grad = { y0: -2, y1: 4, amt: 0.5 }; g.color(0xffffff).ball(0, 0.4, 0, 3.1, 3.3, 2.7, 1, 0.24); g.ball(2, -0.4, 1, 1.8, 2.2, 1.9, 1, 0.24); g.ball(-1.8, -0.8, -1, 1.7, 1.9, 1.6, 1, 0.2); return g; },
  coralA: () => { const g = new GB(), r = new Rng(4); g.grad = { y0: 0, y1: 2, amt: 0.35 }; g.color(0xffffff); const br = (x: number, y: number, z: number, a: number, b: number, l: number, w: number, d: number) => { const e: V = [x + Math.cos(a) * Math.sin(b) * l, y + Math.cos(b) * l, z + Math.sin(a) * Math.sin(b) * l]; g.cyl([x, y, z], e, w, w * 0.7, 4, d === 0); if (d > 0) for (let i = 0; i < 2; i++) br(e[0], e[1], e[2], a + r.range(-1.6, 1.6), b * 0.6 + r.range(0, 0.6), l * 0.75, w * 0.7, d - 1); }; for (let i = 0; i < 4; i++) br(0, -0.1, 0, i * 1.6, 0.5, 0.75, 0.13, 2); return g; },
  coralB: () => { const g = new GB(); g.grad = { y0: 0, y1: 1.2, amt: 0.4 }; g.color(0xffffff).ball(0, 0.25, 0, 0.85, 0.7, 0.85, 1, 0.05); g.ball(0.8, 0.1, 0.4, 0.45, 0.4, 0.45, 1, 0.05); g.ball(-0.5, 0.1, 0.7, 0.4, 0.45, 0.4, 0, 0.05); return g; },
  coralC: () => { const g = new GB(); g.color(0xffffff); for (let i = 0; i < 5; i++) { const a = i * 1.3, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, h = 0.7 + (i % 3) * 0.5; g.lathe([[0.1, -0.1], [0.16, h * 0.6], [0.3, h], [0.16, h * 0.95], [0, h * 0.7]].map(([r, y]) => [r, y]) as [number, number][], 6); g.pos.splice(-1, 0); g.push(x, 0, z); g.cyl([0, -0.1, 0], [0, h, 0], 0.1, 0.2, 6, true); g.pop(); } return g; },
  kelp: () => { const g = new GB(); for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, h = 3 + (i % 3) * 1.3, n = 5; g.color(i % 2 ? 0x5c9a4a : 0x86a848); for (let k = 0; k < n; k++) { const y0 = (k / n) * h, y1 = ((k + 1) / n) * h, w = 0.16, o0 = Math.sin(k * 1.4 + i) * 0.18, o1 = Math.sin((k + 1) * 1.4 + i) * 0.18, s0 = (k / n) * 0.9, s1 = ((k + 1) / n) * 0.9; g.quad([x + o0 - w, y0, z], [x + o0 + w, y0, z], [x + o1 + (k === n - 1 ? 0 : w), y1, z], [x + o1 - (k === n - 1 ? 0 : w), y1, z], 0.7 + 0.3 * (k / n), [s0, s0, s1, s1]); } } return g; },
  stump: () => new GB().color(0x7c5a46).cyl([0, -0.5, 0], [0, 0.6, 0], 0.5, 0.42, 7),
  crate: () => { const g = new GB(); g.grad = { y0: 0, y1: 1, amt: 0.3 }; g.color(0xb98c58).box(0, 0.45, 0, 0.84, 0.84, 0.84); g.color(0x8c6540); for (const y of [0.08, 0.82]) { g.box(0, y, 0, 0.93, 0.13, 0.93); } for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 0.41, 0.45, b * 0.41, 0.12, 0.8, 0.12); return g; },
  barrel: () => { const g = new GB(); g.grad = { y0: 0, y1: 1.1, amt: 0.35 }; g.color(0x9c6b42).lathe([[0, 0.02], [0.33, 0.02], [0.42, 0.3], [0.44, 0.52], [0.42, 0.75], [0.34, 1.02], [0, 1.02]], 9); g.color(0x4c4a52).lathe([[0.415, 0.22], [0.435, 0.24], [0.45, 0.33], [0.42, 0.34]], 9); g.lathe([[0.42, 0.7], [0.45, 0.71], [0.43, 0.8], [0.4, 0.81]], 9); return g; },
  post: () => new GB().color(0x7c5a46).cyl([0, -3, 0], [0, 1.1, 0], 0.18, 0.15, 6),
};
export const propGeo = new Map<string, THREE.BufferGeometry>();
const SWAY = new Set<PropType>(['palm', 'palmB', 'tree', 'pine', 'bloom', 'bush', 'fern', 'grass', 'flower', 'kelp']);
const RANGE: Partial<Record<PropType, number>> = { grass: 62, flower: 62, fern: 95, bush: 190, rockS: 90, coralA: 75, coralB: 75, coralC: 60, kelp: 75, crate: 130, barrel: 130 };
const CAP: Partial<Record<PropType, number>> = { grass: 520, flower: 120, fern: 200, bush: 260 };
const CORAL = [0xff7f6e, 0xffb45c, 0xd77fd0, 0xf2e07a, 0x7fd8c8, 0xff9db0];

/** All scattered props: one instanced draw per type and detail level, refilled as the camera moves. */
export class PropsView {
  group = new THREE.Group(); private near = new Map<PropType, THREE.InstancedMesh>(); private far = new Map<PropType, THREE.InstancedMesh>(); private lx = 1e9; private lz = 1e9; private lyaw = 99; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private up = new THREE.Vector3(0, 1, 0); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private c = new THREE.Color(); density = 1; lodD = 70; maxD = 700;
  constructor() {
    for (const t of PROP_TYPES) { const mat = SWAY.has(t) ? M.sway : M.base; const mk = (lo: boolean, cap: number) => { const g = build[t](lo).build(); propGeo.set(t + (lo ? 'L' : ''), g); const im = new THREE.InstancedMesh(g, mat, cap); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.matrixAutoUpdate = false; im.castShadow = !lo && t !== 'grass' && t !== 'flower'; this.group.add(im); return im; };
      this.near.set(t, mk(false, CAP[t] ?? 170)); if (['palm', 'palmB', 'tree', 'pine', 'bloom', 'bush'].includes(t)) this.far.set(t, mk(true, 420)); }
  }
  private tint(p: Prop, isl: (typeof islands)[number]) {
    const c = this.c, k = p.tint; const set = (h: number, m = 1) => c.setRGB(Math.pow(((h >> 16) & 255) / 255, 2) * k * m, Math.pow(((h >> 8) & 255) / 255, 2) * k * m, Math.pow((h & 255) / 255, 2) * k * m);
    if (p.t === 'rockS' || p.t === 'rockM' || p.t === 'rockL') return set(isl.pal.rock, 1.08); if (p.t === 'grass') return set(k > 0.97 ? isl.pal.grass : isl.pal.grass2, 1.25); if (p.t === 'bloom') return set(isl.def.seed % 2 ? (k > 1 ? 0xf0a040 : k > 0.9 ? 0xe2763a : 0xd8503e) : (k > 1 ? 0xf6b6d2 : k > 0.9 ? 0xe88ab8 : 0xb78ae0)); if (p.t.startsWith('coral')) return set(CORAL[Math.floor((p.x * 7 + p.z * 3) % 6 + 6) % 6]); return c.setRGB(k, k, k);
  }
  update(x: number, z: number, y: number, yaw: number, fov: number) {
    let dy = Math.abs(yaw - this.lyaw) % TAU; if (dy > Math.PI) dy = TAU - dy; if (Math.hypot(x - this.lx, z - this.lz) < 5 && dy < 0.22) return; this.lx = x; this.lz = z; this.lyaw = yaw;
    for (const im of this.near.values()) im.count = 0; for (const im of this.far.values()) im.count = 0; const dx = -Math.sin(yaw), dz = -Math.cos(yaw), cone = Math.cos(Math.min(3.1, fov * 0.5 + 0.34)), under = y < -0.2;
    for (const isl of islands) {
      const di = Math.hypot(isl.x - x, isl.z - z); if (di > this.maxD + isl.half) continue;
      for (const p of isl.props) {
        const px = p.x - x, pz = p.z - z, d = Math.sqrt(px * px + pz * pz), R = (RANGE[p.t] ?? this.maxD); if (d > R) continue; if (p.y < -4 && !under && d > 40) continue; if (d > 14 && (px * dx + pz * dz) < d * cone) continue;
        if (this.density < 1 && (p.t === 'grass' || p.t === 'fern' || p.t === 'flower') && (p.tint * 1000) % 1 > this.density) continue;
        const lo = d > this.lodD && this.far.has(p.t), im = (lo ? this.far : this.near).get(p.t)!; if (im.count >= im.instanceMatrix.count) continue;
        const fade = Math.min(1, (R - d) / (R * 0.18)), s = p.s * (R < 200 ? fade : 1); this.q.setFromAxisAngle(this.up, p.yaw); this.m.compose(this.p.set(p.x, p.y, p.z), this.q, this.s.set(s, s, s)); im.setMatrixAt(im.count, this.m); im.setColorAt(im.count, this.tint(p, isl)); im.count++;
      }
    }
    for (const g of [this.near, this.far]) for (const im of g.values()) { im.visible = im.count > 0; if (!im.count) continue; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, im.count * 16); im.instanceMatrix.needsUpdate = true; im.instanceColor!.clearUpdateRanges(); im.instanceColor!.addUpdateRange(0, im.count * 3); im.instanceColor!.needsUpdate = true; }
  }
  invalidate() { this.lx = 1e9; }
}
export { DIVES };
