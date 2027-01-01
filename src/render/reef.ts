import * as THREE from 'three';
import type { Ctx, Scenery } from './ctx';
import { seabed, islandAt } from '../world/world';
import { fbm } from '../core/rng';
import { M } from './materials';
/** The sea floor and everything that grows on it. */
export class Reef implements Scenery {
  group = new THREE.Group(); private bed = new SeabedView();
  constructor() { this.group.add(this.bed.group); }
  setTier() { /* */ }
  update(c: Ctx) { this.bed.update(c.cam.x, c.cam.z, c.under); }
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
