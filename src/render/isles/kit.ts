import * as THREE from 'three';
import type { Island } from '../../world/world';
import type { Site } from '../../world/isle';
import type { Ctx } from '../ctx';
import { GB } from '../geo';
import { M } from '../materials';
import { Sculpt } from '../sculpt';

/** What a drawing of an island gets to work with. */
export class Kit {
  /** Everything added here appears with the island and goes with it. */ group = new THREE.Group();
  constructor(readonly isl: Island, /** quality level 0..3 */ readonly tier: number) {}
  /** The sites of one kind. */
  sites(k: string): Site[] { return this.isl.sites.filter((s) => s.k === k); }
  add<T extends THREE.Object3D>(o: T, shadow = true): T { o.traverse((q) => { if ((q as THREE.Mesh).isMesh) { q.castShadow = shadow; } }); this.group.add(o); return o; }
  /** Still things made from primitives, in world metres. All of one call become one mesh, so put as much as you can into one call. */
  blocks(f: (g: GB) => void, smooth = 50, mat: THREE.Material = M.base) { const g = new GB(); f(g); const m = new THREE.Mesh(g.build({ smooth }), mat); m.matrixAutoUpdate = false; return this.add(m); }
  /** Still, organic things made with the modelling kit, in world metres. Uses fewer corners on low levels. */
  sculpt(f: (s: Sculpt) => void, mat: THREE.Material = M.base) { const s = new Sculpt(this.tier > 1 ? 1 : this.tier ? 0.75 : 0.5); f(s); const m = new THREE.Mesh(s.build(), mat); m.matrixAutoUpdate = false; return this.add(m); }
}
/**
 * How the places of one island look.
 * `far`: big shapes that show from the sea, under about 5k triangles. Made when the island comes over the horizon.
 * `near`: everything else, made when somebody comes close. Make it a generator (`*near(k)`) and `yield` after each piece, so that the work is spread over frames: no piece should take more than about 8 ms.
 * `live`: called after `near`; returns what to do each frame while somebody is close (under 0.3 ms; move things in shaders where you can).
 */
export interface IsleArt { far?(k: Kit): void; near?(k: Kit): void | Generator<unknown, void>; live?(k: Kit): (c: Ctx) => void; }
