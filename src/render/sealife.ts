import * as THREE from 'three';
import type { Ctx, Scenery } from './ctx';
import { Rng } from '../core/rng';
import { TAU } from '../core/math';
import { makeMat } from './materials';
import { fishGeo } from './creatures';
/** Harmless animals in the water. */
export class SeaLife implements Scenery {
  group = new THREE.Group(); private fish: THREE.InstancedMesh[] = []; private sch: { x: number; y: number; z: number; a: number }[] = []; private o = new THREE.Object3D(); private r = new Rng(5);
  constructor() { const mat = makeMat('fish', { side: THREE.DoubleSide, uniforms: { uRate: { value: 11 }, uAmp: { value: 0.12 }, uPhase: { value: 0 }, uBend: { value: 5 }, uTail: { value: 2.5 } } }); for (let i = 0; i < 3; i++) { const m = new THREE.InstancedMesh(fishGeo(i), mat, 42); m.frustumCulled = false; this.fish.push(m); this.group.add(m); this.sch.push({ x: 1e6, y: -6, z: 0, a: i }); } }
  setTier() { /* */ }
  update(c: Ctx) {
    const { cam, dt, t, under, ground: floor } = c, o = this.o;
    this.sch.forEach((s, j) => { const m = this.fish[j]; m.visible = under || cam.y < 8; if (!m.visible) return; if (Math.hypot(s.x - cam.x, s.z - cam.z) > 48) { const a = this.r.range(0, TAU), d = under ? 26 : 18; s.x = cam.x + Math.cos(a) * d; s.z = cam.z + Math.sin(a) * d; s.y = Math.max(floor(s.x, s.z) + 2, -14); if (s.y > -1.5) { s.x = 1e6; m.visible = false; return; } s.a = this.r.range(0, TAU); } s.a += dt * 0.22 * (j % 2 ? 1 : -1); s.x -= Math.sin(s.a) * dt * 1.5; s.z -= Math.cos(s.a) * dt * 1.5; s.y = Math.min(-1.4, Math.max(floor(s.x, s.z) + 1.6, s.y)); for (let i = 0; i < 42; i++) { const q = i * 2.4, R = Math.sqrt(i) * 0.5, b = Math.sin(t * 0.9 + i) * 0.3; o.position.set(s.x + Math.cos(q) * R + b, s.y + Math.sin(i * 1.7 + t * 0.5) * 0.9, s.z + Math.sin(q) * R * 1.5); o.rotation.set(0, s.a + Math.sin(t + i) * 0.15, 0); const k = 1.1 + (i % 5) * 0.16; o.scale.set(k, k, k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; });
  }
}
