import type { Island } from '../../world';
import type { Tools } from '../../isle';

/** Small helpers for the three islands of this group. Points are metres from the middle of the island. */
export type P2 = [number, number];
export type Road = [number, number, number][];
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Bring the ground to the height of a line of points [x, z, y]: it cuts and fills, flat within `r`, with banks `w` wide. */
export const road = (x: number, z: number, h: number, line: Road, r: number, w: number) => {
  let near = 1e9, y = h; for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < near) { near = d; y = a[2] + (b[2] - a[2]) * t; } }
  return near > r + w ? h : h + (y - h) * (1 - sm(r, r + w, near));
};
/** One flight of steps: foot, direction, number of steps, and where it ends. */
export interface Flight { x: number; z: number; y: number; yaw: number; n: number; rise: number; run: number; w: number; x1: number; z1: number; y1: number }
export const flight = (x: number, z: number, y: number, yaw: number, n: number, w: number, rise = 0.28, run = 0.42): Flight => ({ x, z, y, yaw, n, rise, run, w, x1: x - Math.sin(yaw) * n * run, z1: z - Math.cos(yaw) * n * run, y1: y + n * rise });
/** From the island's own metres to the world. */
export const at = (i: Island, x: number, z: number): P2 => [i.x + x, i.z + z];
/** A lamp whose colour the picture side may change while the game runs, found again by its number. */
export const lampNo = (i: Island, t: Tools, x: number, y: number, z: number, o: Parameters<Tools['lamp']>[3]) => { t.lamp(x, y, z, o); return i.lanterns.length - 1; };
