import * as THREE from 'three';
import { TAU } from '../core/math';
import { noise2, Rng } from '../core/rng';
import { Island, nearestIsland } from '../world/world';
import { FLORA } from './flora';
import { FU, GRASS, pack, plantMat } from './florashade';
import { groundOf } from './ground';
import { rawMat } from './materials';

/**
 * Grass, clover and flowers around the camera. The land is cut into small cells; each cell is planted the first time you come
 * near (always the same way, from its own seed) and remembered. Clumps are sorted so that the first few of a cell are already
 * spread evenly: far away only those are drawn, and the shader lets the others grow in smoothly as you walk.
 */
const CELL = 6, PER = 230, MORE = 3;
/** Small flowering things between the grass. */
const EXTRA = ['flowers', 'flowers2', 'clover'] as const;
interface Cell { a: Float32Array; b: Float32Array; n: number; x: number; z: number; used: number; extra: { a: number[]; b: number[] }[]; }
/** How much of the grass is left at a distance. The shader uses the same curve. */
const keep = (d: number, R: number) => { const t = Math.min(1, Math.max(0, d / R)); return Math.max(0.16, 1 - 0.95 * Math.pow(t, 0.55)); };

/** One clump of curved blades. Corner data: side -1..1, height 0..1, length factor, random; root x, z, way it leans. */
function clump(blades: number, rows: number[], wide: number, seed: number) {
  const r = new Rng(seed), p: number[] = [], q: number[] = [], ix: number[] = [];
  for (let i = 0; i < blades; i++) {
    const a = i * 2.39996, d = Math.sqrt((i + 0.4) / blades) * 0.34, x = Math.cos(a) * d, z = Math.sin(a) * d, l = a + r.range(-0.9, 0.9), h = r.range(0.62, 1.18) * (1 - d * 0.7), k = r.next(), base = p.length / 4;
    rows.forEach((t, j) => { for (const s of t >= 1 ? [0] : [-1, 1]) { p.push(s * wide, t, h, k); q.push(x, z, Math.cos(l), Math.sin(l)); } if (j) { const o = base + (j - 1) * 2; ix.push(o, o + 1, o + 2); if (t < 1) ix.push(o + 1, o + 3, o + 2); } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('blade', new THREE.Float32BufferAttribute(p, 4)); g.setAttribute('root', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(ix); return g;
}
/** An instanced draw whose buffers are refilled from the cells. */
class Field {
  mesh: THREE.Mesh; n = 0; private g = new THREE.InstancedBufferGeometry(); private ga: THREE.InstancedBufferAttribute; private gb: THREE.InstancedBufferAttribute; a: Float32Array; b: Float32Array;
  constructor(src: THREE.BufferGeometry, mat: THREE.Material, private cap: number, order = 0) {
    for (const k in src.attributes) this.g.setAttribute(k, src.attributes[k]); this.g.setIndex(src.index); this.a = new Float32Array(cap * 4); this.b = new Float32Array(cap * 4); this.ga = new THREE.InstancedBufferAttribute(this.a, 4); this.gb = new THREE.InstancedBufferAttribute(this.b, 4); this.ga.setUsage(THREE.DynamicDrawUsage); this.gb.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('iA', this.ga); this.g.setAttribute('iB', this.gb); if (!this.g.attributes.position) this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
    this.mesh = new THREE.Mesh(this.g, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; this.mesh.visible = false;
  }
  add(a: ArrayLike<number>, b: ArrayLike<number>, n: number) { n = Math.min(n, this.cap - this.n); if (n <= 0) return; const o = this.n * 4; if (a instanceof Float32Array) { this.a.set(n * 4 === a.length ? a : a.subarray(0, n * 4), o); this.b.set((b as Float32Array).subarray(0, n * 4), o); } else for (let i = 0; i < n * 4; i++) { this.a[o + i] = a[i]; this.b[o + i] = b[i]; } this.n += n; }
  flush() { this.mesh.visible = this.n > 0; if (!this.n) return; this.g.instanceCount = this.n; for (const g of [this.ga, this.gb]) { g.clearUpdateRanges(); g.addUpdateRange(0, this.n * 4); g.needsUpdate = true; } }
}

export class Grass {
  group = new THREE.Group(); private near?: Field; private wide?: Field; private extra: Field[] = []; private cells = new Map<number, Cell | null>(); private isl: Island | null = null; private tick = 0; private lx = 1e9; private lz = 1e9; private lyaw = 99; private lh = 0; private R = 44; private Rn = 12; private share = 1; private uR = { value: new THREE.Vector4() }; private wait = false;
  /** density 0..1, rich look or not, distance factor of the quality level */
  setup(density: number, hi: boolean, k: number) {
    for (const f of [this.near, this.wide, ...this.extra]) f?.mesh.removeFromParent(); this.extra = []; this.cells.clear(); this.lx = 1e9; this.share = hi ? Math.min(1, density * 1.12) : 0.22; this.R = hi ? Math.round(44 * Math.min(1.35, Math.max(0.62, k))) : 22; this.Rn = hi ? 9.5 * Math.min(1.3, Math.max(0.7, k)) : 0; this.uR.value.set(this.Rn * 0.72, this.Rn, this.R * 0.84, this.R);
    const mat = (near: boolean) => rawMat({ uniforms: { ...FU, uR: this.uR, uShare: { value: this.share } } as never, defines: near ? { NEAR: '1' } : {}, side: THREE.DoubleSide, ...GRASS });
    this.near = hi ? new Field(clump(13, [0, 0.34, 0.7, 1], 1, 5), mat(true), 2600) : undefined; this.wide = new Field(clump(hi ? 6 : 4, [0, 0.55, 1], hi ? 1.7 : 2.4, 6), mat(false), hi ? 9000 : 1400);
    if (hi) for (const t of EXTRA) { const b = new THREE.Vector4(-2, -1, this.R * 0.6, this.R * 0.85); this.extra.push(new Field(FLORA[t](false).build(), plantMat(false, { band: b, shrink: true, bias: 0.1, trans: 0.5, soft: true, bend: 6 }), 700)); }
    for (const f of [this.near, this.wide, ...this.extra]) if (f) this.group.add(f.mesh);
  }
  private plant(isl: Island, ci: number, cj: number): Cell | null {
    const x0 = ci * CELL, z0 = cj * CELL, mx = x0 + CELL / 2, mz = z0 + CELL / 2; if (!isl.inside(mx, mz, -4) || isl.height(mx, mz) < -0.6) return null;
    const r = new Rng((ci * 73856093) ^ (cj * 19349663) ^ isl.def.seed), g = groundOf(isl), o = { r: 0, g: 0, b: 0, grass: 0, litter: 0, sand: 0, rock: 0 }, N = Math.round(PER * this.share), a = new Float32Array(N * 4), b = new Float32Array(N * 4), ox = r.next(), oz = r.next(), c: Cell = { a, b, n: 0, x: mx, z: mz, used: 0, extra: EXTRA.map(() => ({ a: [], b: [] })) }, seed = isl.def.seed;
    for (let i = 0; i < N; i++) {
      // a sequence that fills the square evenly however early it is cut off
      const x = x0 + ((ox + i * 0.7548776662) % 1) * CELL, z = z0 + ((oz + i * 0.5698402910) % 1) * CELL, y = isl.height(x, z), d = r.next(), e = r.next(); if (y < 0.9) continue; g.sample(x, z, o);
      const lush = noise2(x * 0.16, z * 0.16, seed + 21), dune = o.sand > 0.45 && y > 1.45 && (isl.isle?.grassy ?? 0) < 50 && noise2(x * 0.22, z * 0.22, seed + 5) > 0.6; let chance = o.grass * (0.72 + 0.5 * lush) + o.litter * 0.2 + (y > 2.5 ? o.rock * 0.1 * lush : 0); if (dune) chance = Math.max(chance, 0.14 * o.sand); if (d > chance || d > chance * (1 - isl.built(x, z))) continue;
      const hx = isl.height(x + 0.8, z), hz = isl.height(x, z + 0.8), nx = (y - hx) / 0.8, nz = (y - hz) / 0.8, l = Math.sqrt(1 + nx * nx + nz * nz), k = c.n++ * 4, pale = dune ? 1 : 0, s = (0.24 + 0.34 * lush * lush + 0.1 * e) * (0.55 + 0.45 * Math.min(1, o.grass * 1.3)) * (dune ? 1.9 : 1);
      a[k] = x; a[k + 1] = y - 0.02; a[k + 2] = z; a[k + 3] = s; b[k] = e * TAU; b[k + 1] = pack((o.r + (0.56 - o.r) * pale * 0.6) ** 2, (o.g + (0.62 - o.g) * pale * 0.6) ** 2, (o.b + (0.32 - o.b) * pale * 0.6) ** 2); b[k + 2] = i / N; b[k + 3] = Math.round((nx / l * 0.5 + 0.5) * 255) + Math.round((nz / l * 0.5 + 0.5) * 255) * 256;
    }
    const put = (k: number, x: number, z: number, s: number, flower: number) => { const t = k === 2 ? pack(o.r * o.r * 2.5, o.g * o.g * 2.1, o.b * o.b * 4) : pack(1, 1, 0.9); // clover takes after the ground
      const e = c.extra[k]; e.a.push(x, isl.height(x, z) - 0.01, z, s); e.b.push(r.range(0, TAU), 0, t, pack(...FLOWER[flower])); };
    for (let i = 0; i < MORE * 9; i++) { // flowers stand in patches of one colour
      const x = x0 + r.next() * CELL, z = z0 + r.next() * CELL, e = r.next(), q = r.next(); g.sample(x, z, o); if (o.grass < 0.55 || isl.built(x, z) > 0.1) continue; const p = noise2(x * 0.09, z * 0.09, seed + 31), w = noise2(x * 0.045 + 9, z * 0.045, seed + 41), m = noise2(x * 0.13, z * 0.13, seed + 51); if (p > 0.6 && e < (p - 0.56) * 5) put(w > 0.5 ? 0 : 1, x, z, 0.8 + q * 0.5, w > 0.5 ? (w > 0.66 ? 1 : 0) : 2 + Math.floor(noise2(x * 0.03, z * 0.03, seed + 61) * 3.99)); else if (m > 0.63 && e < 0.6) put(2, x, z, 0.8 + q * 0.6, 0); }
    c.a = a.slice(0, c.n * 4); c.b = b.slice(0, c.n * 4); return c;
  }
  update(x: number, z: number, yaw: number, half: number, under: boolean) {
    this.group.visible = !under; if (under || !this.wide) return; const isl = nearestIsland(x, z); if (isl !== this.isl) { this.isl = isl; this.cells.clear(); this.lx = 1e9; } const R = this.R; if (Math.hypot(isl.x - x, isl.z - z) > isl.half * 1.42 + R) { this.group.visible = false; return; }
    let dy = Math.abs(yaw - this.lyaw) % TAU; if (dy > Math.PI) dy = TAU - dy; const jump = Math.hypot(x - this.lx, z - this.lz); if (!this.wait && jump < 1 && dy < 0.07 && Math.abs(half - this.lh) < 0.04) return; this.lx = x; this.lz = z; this.lyaw = yaw; this.lh = half; this.tick++;
    const all = [this.near, this.wide, ...this.extra]; for (const f of all) if (f) f.n = 0; const fx = -Math.sin(yaw), fz = -Math.cos(yaw), cone = Math.cos(Math.min(3.1, half + 0.1)), back = (CELL * 0.75) / Math.max(0.35, Math.sin(Math.min(1.57, half))), q = Math.ceil((R + CELL) / CELL), ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); let budget = jump > 25 ? 999 : 3; this.wait = false;
    for (let ring = 0; ring <= q; ring++) for (let j = -ring; j <= ring; j++) for (let i = -ring; i <= ring; i += Math.abs(j) === ring ? 1 : Math.max(1, ring * 2)) { // closest cells first
      const a = ci + i, b = cj + j, px = (a + 0.5) * CELL - x, pz = (b + 0.5) * CELL - z, d = Math.hypot(px, pz); if (d > R + CELL * 1.5) continue; const key = a * 65536 + b; let c = this.cells.get(key);
      if (c === undefined) { if (budget-- <= 0) { this.wait = true; continue; } c = this.plant(isl, a, b); this.cells.set(key, c); } if (!c) continue; c.used = this.tick; const d0 = Math.max(0, d - CELL * 0.72); if (d0 > R) continue;
      if (d > CELL * 0.9) { const u = px + fx * back, v = pz + fz * back; if (u * fx + v * fz < Math.sqrt(u * u + v * v) * cone) continue; }
      const n = Math.ceil(c.n * Math.min(1, keep(Math.max(0, d0 - 1.2), R) + 0.06)); if (this.near && d0 < this.Rn + 1) this.near.add(c.a, c.b, n); if (d + CELL * 0.72 > this.Rn * 0.7 - 1) this.wide.add(c.a, c.b, n); if (d0 < R * 0.85 + 1) for (let k = 0; k < this.extra.length; k++) { const e = c.extra[k]; if (e.a.length) this.extra[k].add(e.a, e.b, e.a.length / 4); }
    }
    for (const f of all) f?.flush(); if (this.cells.size > 700) for (const [k, c] of this.cells) if (!c || c.used < this.tick - 400) this.cells.delete(k);
  }
}
/** Flower colours, linear: white, butter, coral, violet, sky, rose. */
const FLOWER: [number, number, number][] = [[0.72, 0.7, 0.64], [0.78, 0.56, 0.16], [0.78, 0.2, 0.1], [0.42, 0.22, 0.72], [0.24, 0.37, 0.78], [0.78, 0.27, 0.42]];
