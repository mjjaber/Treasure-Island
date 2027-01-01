import * as THREE from 'three';
import { GB } from './geo';
import { makeMat } from './materials';
import { lerp, TAU } from '../core/math';
type V = [number, number, number];
/** Lofted body along z: [z, half width, half height, y] */
function body(g: GB, prof: [number, number, number, number][], top: number, bot: number, seg = 9) { const P = (i: number, a: number): V => { const [z, w, h, y] = prof[i], t = (a / seg) * TAU; return [Math.sin(t) * w, y + Math.cos(t) * h, z]; }; for (let i = 0; i < prof.length - 1; i++) for (let a = 0; a < seg; a++) { const c = Math.cos(((a + 0.5) / seg) * TAU); g.color(c > -0.25 ? top : bot); g.quad(P(i, a), P(i + 1, a), P(i + 1, a + 1), P(i, a + 1), c > -0.25 ? 0.82 + 0.18 * c : 1); } }
const fin = (g: GB, a: V, b: V, c: V) => g.tri(a, b, c).tri(c, b, a);
const geos: Record<string, THREE.BufferGeometry> = {};
const geo = (k: string, f: (g: GB) => void) => geos[k] ?? (geos[k] = (() => { const g = new GB(); g.jit = 0.03; f(g); return g.build(); })());
export const sharkGeo = (big: boolean) => geo(big ? 'mega' : 'shark', (g) => {
  const T = big ? 0x4c4258 : 0x5f8594, W = big ? 0xd8c8b8 : 0xe4ecea; body(g, [[-1.55, 0.02, 0.02, 0.02], [-1.35, 0.17, 0.13, 0.02], [-1, 0.29, 0.25, 0], [-0.4, 0.36, 0.35, 0], [0.3, 0.3, 0.31, 0.02], [0.9, 0.16, 0.18, 0.04], [1.4, 0.06, 0.08, 0.06], [1.55, 0.03, 0.05, 0.06]], T, W, 10);
  g.color(T); fin(g, [0, 0.3, -0.35], [0, 0.78, 0.12], [0, 0.3, 0.25]); fin(g, [0, 0.14, 0.95], [0, 0.3, 1.15], [0, 0.1, 1.15]); for (const a of [-1, 1]) fin(g, [a * 0.28, -0.12, -0.55], [a * 0.95, -0.34, 0], [a * 0.28, -0.14, -0.05]); fin(g, [0, 0.05, 1.4], [0, 0.72, 1.95], [0, 0.08, 1.62]); fin(g, [0, 0.05, 1.4], [0, 0.06, 1.62], [0, -0.38, 1.8]);
  g.color(big ? 0xff8a4a : 0x14161c, big ? 1 : 0); for (const a of [-1, 1]) g.ball(a * 0.235, 0.09, -1.08, 0.03, 0.04, 0.045, 0); g.color(0x5a1f2c); g.push(0, -0.13, -1.16, 0, 0.25).box(0, 0, 0, 0.34, 0.07, 0.26, 0.7).pop(); g.color(0xfaf6ea); for (let i = 0; i < 9; i++) { const t = (i / 8) * Math.PI, x = Math.cos(t) * 0.17, z = -1.14 - Math.sin(t) * 0.15; g.cyl([x, -0.1, z], [x * 0.95, -0.19, z], 0.022, 0.002, 3); } g.color(T); for (const a of [-1, 1]) for (let i = 0; i < 3; i++) g.box(a * 0.33, 0, -0.72 + i * 0.09, 0.03, 0.22, 0.025);
  if (big) { g.color(0xe8a070); for (let i = 0; i < 12; i++) { const a = i * 2.1; g.cyl([Math.sin(a) * 0.28, 0.16 + Math.cos(a) * 0.12, -0.8 + i * 0.13], [Math.sin(a) * 0.38, 0.3 + Math.cos(a) * 0.14, -0.78 + i * 0.13], 0.05, 0.02, 5); } g.color(0x8a7a6a).cyl([0.05, 0.3, -0.6], [0.35, 0.95, -0.3], 0.025, 0.02, 5); g.cyl([-0.1, 0.3, 0.1], [-0.3, 0.8, 0.3], 0.025, 0.02, 5); }
});
export const fishGeo = (k: number) => geo('fish' + k, (g) => { const C = [[0xffb84c, 0xfff0c0], [0x4cc0e0, 0xe0f8ff], [0xff6a5c, 0xffd8b0]][k % 3]; body(g, [[-0.26, 0.005, 0.01, 0], [-0.16, 0.04, 0.08, 0], [-0.02, 0.05, 0.12, 0], [0.12, 0.025, 0.06, 0], [0.2, 0.008, 0.025, 0]], C[0], C[1], 5); g.color(C[0]); fin(g, [0, 0, 0.18], [0, 0.11, 0.33], [0, -0.11, 0.33]); fin(g, [0, 0.1, -0.06], [0, 0.18, 0.06], [0, 0.07, 0.1]); });
export const crabGeo = () => geo('crab', (g) => { g.color(0xe8604a).ball(0, 0.2, 0, 0.26, 0.13, 0.2, 1); for (const a of [-1, 1]) { for (let i = 0; i < 3; i++) g.tube([[a * 0.2, 0.18, (i - 1) * 0.12], [a * 0.42, 0.26, (i - 1) * 0.2], [a * 0.52, 0, (i - 1) * 0.24]], [0.03, 0.026, 0.01], 4); g.tube([[a * 0.18, 0.2, -0.15], [a * 0.36, 0.26, -0.3]], [0.035, 0.035], 4); g.ball(a * 0.38, 0.3, -0.38, 0.1, 0.07, 0.12, 0); g.color(0x1c1c22).ball(a * 0.07, 0.38, -0.14, 0.03, 0.04, 0.03, 0); g.color(0xe8604a); } });
export const squidGeo = () => geo('kraken', (g) => {
  g.grad = { y0: -2, y1: 9, amt: 0.3 }; g.color(0x5a2f5c).tube([[0, -5, 0.5], [0, 0, 0], [0, 4, 0.3], [0, 8, 1.6], [0, 11, 3.8], [0, 12.6, 6]], [3.6, 3.9, 4, 3.4, 2, 0.3], 12); g.color(0x7a3f6c); for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 1 + (i / 16) * 8, r = y < 4 ? 3.9 : lerp(3.9, 2.4, (y - 4) / 5); g.ball(Math.sin(a) * r, y, Math.cos(a) * r + Math.max(0, y - 4) * 0.35, 0.7, 0.6, 0.7, 0, 0.1); }
  g.color(0xff9a70); for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; g.tube([[Math.sin(a) * 3.2, 7 + (i % 2), -1.6 + Math.abs(a)], [Math.sin(a) * 4.2, 9 + (i % 2), -2 + Math.abs(a)], [Math.sin(a) * 4.4, 11 + (i % 3) * 0.8, -1.4]], [0.5, 0.3, 0.05], 5); }
  g.grad = null; for (const [x, y, s] of [[-1.75, 4.2, 1], [1.75, 4.2, 1], [0, 6.3, 0.72]]) { g.color(0x2a1430).ball(x, y, -3.1, 1.25 * s, 1.1 * s, 0.9 * s, 1); g.color(0xffc850, 1).ball(x, y, -3.6, 0.9 * s, 0.82 * s, 0.6 * s, 1); g.color(0x140a18).ball(x, y, -4.1, 0.62 * s, 0.2 * s, 0.2, 1); }
  g.color(0xe8c8b0); for (let i = 0; i < 9; i++) { const a = -1 + i * 0.25; g.cyl([Math.sin(a) * 2.8, 1.6, -Math.cos(a) * 3.1], [Math.sin(a) * 2.5, 0.2 + (i % 2) * 0.5, -Math.cos(a) * 3.3], 0.26, 0.02, 5); }
});
const tentGeo = () => geo('tent', (g) => { const N = 26, S = 8; for (let i = 0; i < N; i++) for (let a = 0; a < S; a++) { const t0 = i / N, t1 = (i + 1) / N, A = (a / S) * TAU, B = ((a + 1) / S) * TAU, inner = a >= 1 && a <= 2, tip = t0 > 0.93; g.color(tip ? 0x8affe0 : inner ? 0xe8a8a0 : i % 4 === 0 ? 0x7a3f6c : 0x5a2f5c, tip ? 1 : 0); const n0 = g.pos.length, P = (t: number, q: number): V => [Math.cos(q), t, Math.sin(q)]; g.quad(P(t0, A), P(t1, A), P(t1, B), P(t0, B), inner && i % 2 ? 0.8 : 1); for (let k = n0; k < g.pos.length; k += 3) { g.nor[k] = g.pos[k]; g.nor[k + 1] = 0; g.nor[k + 2] = g.pos[k + 2]; } } });
export class Tentacle {
  mesh: THREE.Mesh; p = [0, 1, 2, 3].map(() => new THREE.Vector3()); hurt = { value: 0 }; rad = { value: 1.1 };
  constructor() { this.mesh = new THREE.Mesh(tentGeo(), makeMat('tentacle', { side: THREE.DoubleSide, uniforms: { uP: { value: this.p }, uRad: this.rad, uHurt: this.hurt } })); this.mesh.frustumCulled = false; }
  /** Point on the curve, for hits and grabs. */
  at(t: number, o: THREE.Vector3) { const i = 1 - t, [a, b, c, d] = this.p; return o.set(0, 0, 0).addScaledVector(a, i * i * i).addScaledVector(b, 3 * i * i * t).addScaledVector(c, 3 * i * t * t).addScaledVector(d, t * t * t); }
  dispose() { this.mesh.removeFromParent(); (this.mesh.material as THREE.Material).dispose(); }
}
export const swimmer = (g: THREE.BufferGeometry, rate: number, amp: number, bend: number, tail: number) => { const u = { uRate: { value: rate }, uAmp: { value: amp }, uPhase: { value: Math.random() * 9 }, uBend: { value: bend }, uTail: { value: tail } }; return new THREE.Mesh(g, makeMat('fish', { side: THREE.DoubleSide, uniforms: u })); };

