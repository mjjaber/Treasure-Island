import * as THREE from 'three';
import { CELL, Island } from '../world/world';
import { clamp } from '../core/math';
import { G, M } from './materials';
import { Ground, groundOf } from './ground';

const CH = 24, SIZE = CH * CELL;
/** Camera distances (in units of the quality level's `near`) at which a chunk changes to half and to a quarter of its corners. */
const STEP = [1, 2.6];

interface Chunk { lods: THREE.BufferGeometry[]; mesh: THREE.Mesh; x0: number; z0: number; lod: number; max: number; }
/**
 * An island's ground: square chunks with three levels of detail. Before a chunk changes level its corners slide onto the
 * coarser shape (`mor`), so nothing jumps and neighbours always fit. Chunks are built one per frame as you come closer;
 * until then, and on the horizon, one cheap mesh shows the whole island.
 */
export class TerrainView {
  group = new THREE.Group(); chunks: Chunk[] = []; private near = new THREE.Group(); private far: THREE.Mesh; private todo: [number, number, number][] | null = null; private g: Ground;
  constructor(public isl: Island) {
    this.g = groundOf(isl); this.far = new THREE.Mesh(this.farGeo(), M.terrain); this.far.position.set(isl.x - isl.half, 0, isl.z - isl.half); this.far.updateMatrix(); this.far.matrixAutoUpdate = false; this.near.visible = false; this.group.add(this.near, this.far);
  }
  private geo(n: number, ix: number[] | THREE.BufferAttribute) { return { pos: new Float32Array(n * 3), nor: new Int8Array(n * 4), top: new Uint8Array(n * 4), low: new Uint8Array(n * 4), rock: new Uint8Array(n * 4), spl: new Uint8Array(n * 4), mor: new Float32Array(n * 2), ix }; }
  private put(a: ReturnType<TerrainView['geo']>, o: number, gi: number, gj: number, x: number, y: number, z: number) {
    const { n, h } = this.isl, g = this.g, k = g.at(gi, gj); a.pos[o * 3] = x; a.pos[o * 3 + 1] = y; a.pos[o * 3 + 2] = z;
    // the same normal at every level of detail: one and two cells around the corner, averaged
    let nx = 0, nz = 0; for (const e of [1, 2]) { nx += (h[gj * n + Math.max(0, gi - e)] - h[gj * n + Math.min(n - 1, gi + e)]) / e; nz += (h[Math.max(0, gj - e) * n + gi] - h[Math.min(n - 1, gj + e) * n + gi]) / e; } const ny = 4 * CELL, l = 127 / Math.sqrt(nx * nx + ny * ny + nz * nz); a.nor[o * 4] = nx * l; a.nor[o * 4 + 1] = ny * l; a.nor[o * 4 + 2] = nz * l;
    for (let q = 0; q < 4; q++) { const s = k * 4 + q, d = o * 4 + q; a.top[d] = g.top[s]; a.low[d] = g.low[s]; a.rock[d] = g.rock[s]; a.spl[d] = g.spl[s]; }
  }
  private finish(a: ReturnType<TerrainView['geo']>) {
    const g = new THREE.BufferGeometry(), u8 = (v: Uint8Array | Int8Array) => new THREE.BufferAttribute(v, 4, true); g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', u8(a.nor)); g.setAttribute('color', u8(a.top)); g.setAttribute('colL', u8(a.low)); g.setAttribute('colR', u8(a.rock)); g.setAttribute('spl', u8(a.spl)); g.setAttribute('mor', new THREE.BufferAttribute(a.mor, 2)); g.setIndex(a.ix); g.computeBoundingSphere(); return g;
  }
  /** One cheap mesh for islands on the horizon: only the part above water. */
  private farGeo() {
    const { n, h } = this.isl, S = 4, W = (n - 1) / S + 1, map = new Int32Array(W * W).fill(-1), at: [number, number][] = [], ix: number[] = [], H = (i: number, j: number) => h[j * S * n + i * S];
    const vert = (i: number, j: number) => { const m = j * W + i; if (map[m] < 0) { map[m] = at.length; at.push([i, j]); } return map[m]; };
    for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { if (Math.max(H(i, j), H(i + 1, j), H(i, j + 1), H(i + 1, j + 1)) < -1.2) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); ix.push(a, c, b, b, c, d); }
    const a = this.geo(at.length, ix); at.forEach(([i, j], o) => this.put(a, o, i * S, j * S, i * S * CELL, H(i, j), j * S * CELL)); return this.finish(a);
  }
  private static index = new Map<number, THREE.BufferAttribute>();
  private chunk(i0: number, j0: number, s: number, lod: number) {
    const { n, h } = this.isl, c = CH / s, W = c + 3; let ix = TerrainView.index.get(s);
    if (!ix) { const l: number[] = []; for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; l.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); } TerrainView.index.set(s, (ix = new THREE.BufferAttribute(new Uint16Array(l), 1))); }
    const a = this.geo(W * W, ix);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = clamp(i - 1, 0, c), z = clamp(j - 1, 0, c), skirt = x !== i - 1 || z !== j - 1, gi = i0 + x * s, gj = j0 + z * s, k = gj * n + gi, o = j * W + i, y = h[k];
      this.put(a, o, gi, gj, x * s * CELL, y - (skirt ? 0.5 + s * 0.8 : 0), z * s * CELL);
      if (lod < 2) { // height of the coarser triangles at this corner (they are split from top right to bottom left)
        const ox = x & 1, oz = z & 1, H = (p: number, q: number) => h[(gj + q * s) * n + gi + p * s], low = ox && oz ? (H(1, -1) + H(-1, 1)) / 2 : ox ? (H(-1, 0) + H(1, 0)) / 2 : oz ? (H(0, -1) + H(0, 1)) / 2 : y; a.mor[o * 2] = low - y; a.mor[o * 2 + 1] = STEP[lod]; }
    }
    return this.finish(a);
  }
  private buildOne() {
    const { isl } = this, [a, b, max] = this.todo!.pop()!, lods = [1, 2, 4].map((s, l) => this.chunk(a * CH, b * CH, s, l)), mesh = new THREE.Mesh(lods[2], M.terrain); mesh.position.set(isl.x - isl.half + a * SIZE, 0, isl.z - isl.half + b * SIZE); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.castShadow = true; this.chunks.push({ lods, mesh, x0: mesh.position.x, z0: mesh.position.z, lod: 2, max }); this.near.add(mesh);
  }
  private plan(cx: number, cz: number) {
    const { n, half, h, x, z } = this.isl, nc = (n - 1) / CH, L: [number, number, number][] = [];
    for (let b = 0; b < nc; b++) for (let a = 0; a < nc; a++) { let max = -99; for (let j = 0; j <= CH; j++) for (let i = 0; i <= CH; i++) max = Math.max(max, h[(b * CH + j) * n + a * CH + i]); if (max >= -21) L.push([a, b, max]); }
    const d = (q: [number, number, number]) => Math.hypot(x - half + (q[0] + 0.5) * SIZE - cx, z - half + (q[1] + 0.5) * SIZE - cz); this.todo = L.sort((p, q) => d(q) - d(p));
  }
  update(cx: number, cz: number, near: number, under: boolean) {
    const di = Math.max(Math.abs(this.isl.x - cx), Math.abs(this.isl.z - cz)) - this.isl.half, isFar = di > near * 2.7; G.uTerr.value = near;
    if (di < near * 2.7 + 190) { if (!this.todo) this.plan(cx, cz); if (this.todo!.length) this.buildOne(); if (!isFar) while (this.todo!.length) this.buildOne(); }
    this.far.visible = isFar && !under; this.near.visible = !isFar; if (isFar) return;
    for (const c of this.chunks) { const d = Math.hypot(Math.max(c.x0 - cx, 0, cx - c.x0 - SIZE), Math.max(c.z0 - cz, 0, cz - c.z0 - SIZE)), l = d < near * STEP[0] ? 0 : d < near * STEP[1] ? 1 : 2; if (l !== c.lod) { c.lod = l; c.mesh.geometry = c.lods[l]; } c.mesh.visible = under ? d < 190 : c.max > -7.5; if (!(c.mesh.castShadow = d < 80)) c.mesh.layers.disable(1); } // layer 1 is what the shadow pass draws
  }
  dispose() { for (const c of this.chunks) for (const l of c.lods) l.dispose(); }
}
