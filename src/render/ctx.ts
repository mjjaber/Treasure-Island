import type * as THREE from 'three';
import type { Island } from '../world/world';
import type { Env, Mob, ShipS } from '../sim/types';
import type { Tier } from './quality';
import type { Particles } from './fx';
/** What every scenery module gets each frame. One object, reused: do not keep it. */
export interface Ctx {
  cam: THREE.Vector3; /** look direction (0 = north) and up/down angle */ yaw: number; pitch: number; /** horizontal field of view in radians */ fov: number;
  dt: number; /** seconds, same for every player */ t: number; env: Env; /** time of day, 0..1 (0.5 = noon) */ day: number; /** 0 day .. 1 night */ night: number; /** storm strength at the camera, 0..1 */ storm: number;
  /** camera is under water, and how deep in metres (negative above) */ under: boolean; depth: number;
  /** closest island and the distance to its shore in metres (negative on land) */ isl: Island; shore: number;
  /** ground or sea-floor height anywhere */ ground: (x: number, z: number) => number;
  tier: number; T: Tier; parts: Particles; ships: ShipS[]; mobs: Mob[];
}
/** A piece of scenery: put `group` in the scene, call `setTier` on quality changes and `update` every frame. */
export interface Scenery { group: THREE.Group; setTier(tier: number, T: Tier): void; update(c: Ctx): void; }
