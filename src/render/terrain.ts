import * as THREE from 'three';
import { CELL, Island, seabed, islandAt } from '../world/world';
import { fbm, noise2 } from '../core/rng';
import { clamp, smooth } from '../core/math';
import { M } from './materials';

const CH = 24;
const A = new THREE.Color(), B = new THREE.Color();
const hex = (c: THREE.Color, h: number) => c.setRGB(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);

interface Chunk { lods: THREE.BufferGeometry[]; mesh: THREE.Mesh; cx: number; cz: number; lod: number; max: number; }
/** An island's ground: square chunks, three levels of detail, skirts to hide the seams. */
export class TerrainView {
  group = new THREE.Group(); chunks: Chunk[] = []; private near = new THREE.Group(); private far: THREE.Mesh;
  constructor(public isl: Island) {
    const { n, half } = isl, nc = (n - 1) / CH, col = this.colors();
    for (let b = 0; b < nc; b++) for (let a = 0; a < nc; a++) {
      let max = -99; for (let j = 0; j <= CH; j++) for (let i = 0; i <= CH; i++) max = Math.max(max, isl.h[(b * CH + j) * n + a * CH + i]);
      if (max < -21) continue;
      const lods = [1, 2, 4].map((s) => this.chunk(a * CH, b * CH, s, col)); const mesh = new THREE.Mesh(lods[2], M.terrain); mesh.position.set(isl.x - half + a * CH * CELL, 0, isl.z - half + b * CH * CELL); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.castShadow = true;
      this.chunks.push({ lods, mesh, cx: mesh.position.x + CH * CELL / 2, cz: mesh.position.z + CH * CELL / 2, lod: 2, max }); this.near.add(mesh);
    }
    this.far = new THREE.Mesh(this.farGeo(col), M.terrain); this.far.position.set(isl.x - half, 0, isl.z - half); this.far.updateMatrix(); this.far.matrixAutoUpdate = false; this.group.add(this.near, this.far);
  }
  /** One cheap mesh for islands on the horizon: only the part above water. */
  private farGeo(col: Uint8Array) {
    const sp: number[] = [], spl = this.spl; const { n, h } = this.isl, S = 4, W = (n - 1) / S + 1, pos: number[] = [], nor: number[] = [], cc: number[] = [], ix: number[] = [], map = new Int32Array(W * W).fill(-1), v = new THREE.Vector3(); const H = (i: number, j: number) => h[clamp(j, 0, W - 1) * S * n + clamp(i, 0, W - 1) * S];
    const vert = (i: number, j: number) => { const m = j * W + i; if (map[m] >= 0) return map[m]; const k = (j * n + i) * S; pos.push(i * S * CELL, H(i, j), j * S * CELL); v.set(H(i - 1, j) - H(i + 1, j), 4 * S, H(i, j - 1) - H(i, j + 1)).normalize(); nor.push(v.x, v.y, v.z); cc.push(col[k * 4], col[k * 4 + 1], col[k * 4 + 2], col[k * 4 + 3]); sp.push(spl[k * 4], spl[k * 4 + 1], spl[k * 4 + 2], spl[k * 4 + 3]); return (map[m] = pos.length / 3 - 1); };
    for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { if (Math.max(H(i, j), H(i + 1, j), H(i, j + 1), H(i + 1, j + 1)) < -1.2) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); ix.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Uint8BufferAttribute(cc, 4, true)); g.setAttribute('spl', new THREE.Uint8BufferAttribute(sp, 4, true)); g.setIndex(ix); g.computeBoundingSphere(); return g;
  }
  /** Ground type at every corner: sand, grass, rock, dirt. */
  private spl!: Uint8Array;
  private colors() {
    const s = this.isl, { n, half, h, pal } = s, out = new Uint8Array(n * n * 4), sd = s.def.seed, spl = (this.spl = new Uint8Array(n * n * 4)); const occ = new Float32Array(n * n).fill(1);
    for (const p of s.props) { const big = p.t === 'tree' || p.t === 'bloom' || p.t === 'pine' ? 5 : p.t.startsWith('palm') ? 3.2 : p.t === 'rockL' ? 6 : p.t === 'rockM' ? 3.2 : p.t === 'bush' ? 1.8 : 0; if (!big) continue; const R = big * p.s, i0 = Math.round((p.x - s.x + half) / CELL), j0 = Math.round((p.z - s.z + half) / CELL), q = Math.ceil(R / CELL); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const k = (j0 + j) * n + i0 + i; if (k < 0 || k >= n * n) continue; const d = Math.hypot(i, j) * CELL / R; if (d < 1) occ[k] *= 1 - 0.34 * (1 - d); } }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = s.x - half + i * CELL, z = s.z - half + j * CELL, y = h[k], l = h[k - (i > 0 ? 1 : 0)], r = h[k + (i < n - 1 ? 1 : 0)], u = h[k - (j > 0 ? n : 0)], d = h[k + (j < n - 1 ? n : 0)];
      const sl = Math.hypot(r - l, d - u) / (2 * CELL), N = fbm(x * 0.05, z * 0.05, 3, sd), N2 = noise2(x * 0.3, z * 0.3, sd + 3);
      let dirt = 0; hex(A, pal.sand); A.lerp(hex(B, pal.sandWet), smooth(0.9, -0.4, y)); if (y < -2) A.lerp(hex(B, 0x8fa08a), smooth(-2, -12, y) * 0.75);
      const g = smooth(2.2, 3.6, y + (N - 0.5) * 2.6) * smooth(0.95, 0.62, sl); hex(B, pal.grass).lerp(new THREE.Color().setRGB(((pal.grass2 >> 16) & 255) / 255, ((pal.grass2 >> 8) & 255) / 255, (pal.grass2 & 255) / 255), smooth(0.35, 0.65, N)); A.lerp(B, g);
      const rk = smooth(0.62, 0.95, sl + (N2 - 0.5) * 0.2) * smooth(-1, 2, y + 1); hex(B, pal.rock); if (s.type === 'mesa' && Math.sin(y * 1.1 + N * 3) > 0.3) hex(B, 0xe09a68); B.lerp(new THREE.Color(((pal.rock2 >> 16) & 255) / 255, ((pal.rock2 >> 8) & 255) / 255, (pal.rock2 & 255) / 255), N2 * 0.75); A.lerp(B, rk);
      if (s.type === 'volcano' && y > 24) { A.lerp(hex(B, 0x2c2630), smooth(24, 44, y)); }
      if (s.type === 'volcano') { const q = Math.hypot(x - s.x, z - s.z) / (s.r * 0.17); if (q < 0.9) hex(A, 0xff7a2a); }
      if (s.type === 'haven') { let pd = Math.hypot(x - s.plaza.x, z - s.plaza.z) - 11; for (const p of s.path) pd = Math.min(pd, Math.hypot(x - p.x, z - p.z) - 2.6); dirt = smooth(2.5, -1, pd + (N2 - 0.5) * 2) * smooth(0.5, 1.4, y); A.lerp(hex(B, 0xcdb187), dirt * 0.85); }
      if (s.type === 'fort') { dirt = smooth(30, 24, Math.hypot(x - s.x, z - s.z)); A.lerp(hex(B, 0x9c8f80), dirt * 0.8); }
      { const q = k * 4, e = (1 - g) * (1 - dirt), f = g * (1 - dirt); spl[q] = e * 255; spl[q + 1] = f * 255; spl[q + 2] = Math.max(rk, s.type === 'volcano' ? smooth(20, 34, y) : 0, y < -2 ? smooth(0.45, 0.8, sl) : 0) * 255; spl[q + 3] = dirt * 255; }
      const curv = clamp((l + r + u + d) / 4 - y, -1.5, 1.5), ao = clamp(1 - curv * 0.16, 0.66, 1.14) * occ[k] * (0.93 + N2 * 0.12);
      out[k * 4] = clamp(A.r * ao * 255, 0, 255); out[k * 4 + 1] = clamp(A.g * ao * 255, 0, 255); out[k * 4 + 2] = clamp(A.b * ao * 255, 0, 255); out[k * 4 + 3] = s.type === 'volcano' && Math.hypot(x - s.x, z - s.z) < s.r * 0.15 ? 255 : 0;
    }
    return out;
  }
  private chunk(i0: number, j0: number, s: number, col: Uint8Array) {
    const spl = this.spl; const { n, h } = this.isl, c = CH / s, W = c + 3; const pos = new Float32Array(W * W * 3), nor = new Int8Array(W * W * 4), cc = new Uint8Array(W * W * 4), sp = new Uint8Array(W * W * 4); const ix: number[] = []; const v = new THREE.Vector3();
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const a = clamp(i - 1, 0, c), b = clamp(j - 1, 0, c), sk = a !== i - 1 || b !== j - 1, gi = i0 + a * s, gj = j0 + b * s, k = gj * n + gi, o = j * W + i;
      pos[o * 3] = a * s * CELL; pos[o * 3 + 1] = h[k] - (sk ? 0.5 + s * 0.8 : 0); pos[o * 3 + 2] = b * s * CELL;
      const e = s; const l = h[gj * n + Math.max(0, gi - e)], r = h[gj * n + Math.min(n - 1, gi + e)], u = h[Math.max(0, gj - e) * n + gi], d = h[Math.min(n - 1, gj + e) * n + gi]; v.set(l - r, 2 * e * CELL, u - d).normalize();
      nor[o * 4] = v.x * 127; nor[o * 4 + 1] = v.y * 127; nor[o * 4 + 2] = v.z * 127; for (let q = 0; q < 4; q++) { cc[o * 4 + q] = col[k * 4 + q]; sp[o * 4 + q] = spl[k * 4 + q]; }
    }
    for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(cc, 4, true)); g.setAttribute('spl', new THREE.BufferAttribute(sp, 4, true)); g.setIndex(ix); g.computeBoundingSphere(); return g;
  }
  update(cx: number, cz: number, near: number, under: boolean) {
    const di = Math.hypot(this.isl.x - cx, this.isl.z - cz) - this.isl.half; const isFar = di > near * 3.2; this.far.visible = isFar && !under; this.near.visible = !isFar; if (isFar) return;
    for (const c of this.chunks) { const d = Math.max(0, Math.hypot(c.cx - cx, c.cz - cz) - CH * CELL * 0.7), l = d < near ? 0 : d < near * 2.6 ? 1 : 2; if (l !== c.lod) { c.lod = l; c.mesh.geometry = c.lods[l]; } c.mesh.visible = under ? d < 190 : c.max > -7.5; }
  }
  dispose() { for (const c of this.chunks) for (const l of c.lods) l.dispose(); }
}

/** The open sea floor, built lazily in tiles while the camera is under water. */
export class SeabedView {
  group = new THREE.Group(); private tiles = new Map<number, THREE.Mesh>(); private T = 96; private N = 16;
  update(x: number, z: number, on: boolean) {
    this.group.visible = on; if (!on) return; const T = this.T, a = Math.floor(x / T), b = Math.floor(z / T); let made = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (a + i + 500) * 1000 + b + j + 500; if (!this.tiles.has(k) && made < 2) { const m = this.make((a + i) * T, (b + j) * T); this.tiles.set(k, m); this.group.add(m); made++; } }
    for (const [k, m] of this.tiles) { const far = Math.hypot(m.position.x + T / 2 - x, m.position.z + T / 2 - z); if (far > T * 3.2) { this.group.remove(m); m.geometry.dispose(); this.tiles.delete(k); } }
  }
  private make(x0: number, z0: number) {
    const { T, N } = this, W = N + 1, c = T / N, pos = new Float32Array(W * W * 3), nor = new Float32Array(W * W * 3), col = new Uint8Array(W * W * 4), sp = new Uint8Array(W * W * 4), ix: number[] = [], v = new THREE.Vector3();
    const H = (x: number, z: number) => { const y = seabed(x, z); return islandAt(x, z, -3) ? y - 1.2 : y; };
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = x0 + i * c, z = z0 + j * c, o = j * W + i, y = H(x, z); pos.set([i * c, y, j * c], o * 3); v.set(H(x - 2, z) - H(x + 2, z), 4, H(x, z - 2) - H(x, z + 2)).normalize(); nor.set([v.x, v.y, v.z], o * 3); const n = fbm(x * 0.05, z * 0.05, 3, 4); col.set([150 + n * 60, 150 + n * 50, 118 + n * 50, 0], o * 4); sp.set([255, 0, Math.max(0, (n - 0.62) * 900), 0], o * 4); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * W + i; ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('spl', new THREE.BufferAttribute(sp, 4, true)); g.setIndex(ix); g.computeBoundingSphere(); const m = new THREE.Mesh(g, M.terrain); m.position.set(x0, 0, z0); return m;
  }
}
