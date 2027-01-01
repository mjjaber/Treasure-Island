import type * as THREE from 'three';
import { ground } from '../world/world';
import { waveHeight } from '../world/waves';
import { BALL_G } from './shipmath';

export const DOTS = 22;
/** The path of a shot as dots, up to the wave or the ground it will hit: the same test the ball itself gets (stepBalls in sim.ts), at the moment it will be there. Calls `put` for every dot and returns how many there are. */
export function arc(pos: THREE.Vector3, dir: THREE.Vector3, v: number, pull: number, t: number, put: (i: number, x: number, y: number, z: number) => void) {
  const step = pull > BALL_G ? 0.2 : 0.13; let n = 0; // somebody flying is slower and falls sooner than a ball
  while (n < DOTS) { const s = (n + 1) * step, x = pos.x + dir.x * v * s, y = pos.y + dir.y * v * s - 0.5 * pull * s * s, z = pos.z + dir.z * v * s; if (y < Math.max(waveHeight(x, z, t + s) - 0.3, ground(x, z))) break; put(n++, x, y, z); }
  return n;
}
