import * as THREE from 'three';
import type { Ctx, Scenery } from './ctx';
import { GB } from './geo';
import { M } from './materials';
type V = [number, number, number];
const fin = (g: GB, a: V, b: V, c: V) => g.tri(a, b, c).tri(c, b, a);
const gullGeo = () => { const g = new GB(); g.color(0xffffff).ball(0, 0, 0, 0.13, 0.12, 0.34, 1); g.color(0xf0a040).cyl([0, 0.02, -0.32], [0, 0, -0.46], 0.035, 0.005, 4); for (const a of [-1, 1]) { g.color(0xf4f4f0); fin(g, [a * 0.08, 0.05, -0.14], [a * 0.75, 0.24, -0.1], [a * 0.08, 0.05, 0.16]); g.color(0x8a929c); fin(g, [a * 0.75, 0.24, -0.1], [a * 1.3, 0.08, 0.12], [a * 0.5, 0.18, 0.1]); } return g.build(); };
/** Harmless life above the water: birds and the like. */
export class Life implements Scenery {
  group = new THREE.Group(); private gulls: THREE.InstancedMesh; private o = new THREE.Object3D();
  constructor() { this.gulls = new THREE.InstancedMesh(gullGeo(), M.two, 9); this.gulls.frustumCulled = false; this.group.add(this.gulls); }
  setTier() { /* */ }
  update(c: Ctx) { const o = this.o, { t, isl } = c; this.group.visible = !c.under; if (c.under) return; for (let i = 0; i < 9; i++) { const a = t * (0.14 + (i % 3) * 0.03) + i * 0.7, R = isl.r * (0.5 + (i % 4) * 0.2); const fl = Math.sin(t * 7 + i * 2) * (0.3 + 0.7 * Math.max(0, Math.sin(t * 0.5 + i))); o.position.set(isl.x + Math.cos(a) * R, 26 + (i % 5) * 5 + Math.sin(t * 0.6 + i) * 3, isl.z + Math.sin(a) * R); o.rotation.set(0, -a + Math.PI, 0.25, 'YXZ'); o.scale.set(1.5, 1.5 + fl * 2.2, 1.5); o.updateMatrix(); this.gulls.setMatrixAt(i, o.matrix); } this.gulls.instanceMatrix.needsUpdate = true; }
}
