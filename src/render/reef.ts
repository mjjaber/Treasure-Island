import * as THREE from 'three';
import type { Ctx, Scenery } from './ctx';
import { SeabedView } from './terrain';
/** The sea floor and everything that grows on it. */
export class Reef implements Scenery {
  group = new THREE.Group(); private bed = new SeabedView();
  constructor() { this.group.add(this.bed.group); }
  setTier() { /* */ }
  update(c: Ctx) { this.bed.update(c.cam.x, c.cam.z, c.under); }
}
