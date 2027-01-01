import { Heard } from './life/heard';
import * as THREE from 'three';
import type { Ctx, Scenery } from './ctx';
import { AirLife } from './life/air';
import { Gulls, Parrots, Pelicans } from './life/flock';
import { Herd } from './life/rig';
import { GroundLife } from './life/ground';

/** Harmless life above the water: birds, insects, crabs, hens, a cat, and whatever drifts on the wind. */
export class Life implements Scenery {
  group = new THREE.Group(); private tier = 2; private gulls = new Gulls(); private pelicans = new Pelicans(); private parrots = new Parrots(); private ground = new GroundLife(); private air = new AirLife(); private heard = new Heard();
  constructor() { this.group.add(this.gulls.herd.mesh, this.pelicans.herd.mesh, this.parrots.herd.mesh, this.ground.group, this.air.group); }
  setTier(tier: number) { this.tier = tier; }
  update(c: Ctx) {
    this.group.visible = !c.under; if (c.under) return; const t = this.tier, q = Math.cos(c.pitch); Herd.eye = [c.cam.x, c.cam.y, c.cam.z, -Math.sin(c.yaw) * q, Math.sin(c.pitch), -Math.cos(c.yaw) * q];
    this.gulls.update(c, [7, 12, 18, 24][t]); this.pelicans.update(c, [2, 4, 4, 4][t]); this.parrots.update(c, [1, 2, 3, 4][t]); this.ground.update(c, t); this.air.update(c, t); this.heard.update(c);
  }
}
