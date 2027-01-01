import { clamp, lerp } from '../../../core/math';
import { Island, box, cyl } from '../../world';
import type { Tools } from '../../isle';
import type { P3 } from '../stuff';

const sm = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** A made path: the ground goes to the height of the line [x, z, y], up or down, `w` metres to each side, and back to what it was over `soft` metres. */
export function lane(x: number, z: number, h: number, L: P3[], w: number, soft = 4) {
  let best = 1e9, y = 0; for (let k = 1; k < L.length; k++) { const a = L[k - 1], b = L[k], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best) { best = d; y = lerp(a[2], b[2], t); } }
  return best > w + soft ? h : h + (y - h) * (1 - sm(w, w + soft, best));
}
/** A stair that winds around something round: n steps from angle a0, `step` radians each, up by `rise`. Returns the steps. */
export const winding = (n: number, a0: number, step: number, rise: number) => Array.from({ length: n }, (_, k) => ({ a: a0 + (k + 0.5) * step, y: (k + 1) * rise }));
/** A box that is a piece of a ring around (x, z): its angle from +x towards +z, half its length along the ring, between two radii and two heights. */
export const arc = (x: number, z: number, a: number, half: number, r0: number, r1: number, y0: number, y1: number) => box(x + (Math.cos(a) * (r0 + r1)) / 2, z + (Math.sin(a) * (r0 + r1)) / 2, y0, y1, half, (r1 - r0) / 2, Math.PI / 2 - a);
/** Posts with solid feet; the group draws them and what hangs between them. */
export const poles = (i: Island, t: Tools, L: [number, number][], h: number, r = 0.1) => L.map(([x, z]) => { const X = i.x + x, Z = i.z + z, y = i.height(X, Z); t.solid(cyl(X, Z, y - 1, y + h, r)); return [X, y, Z] as P3; });
/** Nothing grows along this line: the floor of a cave. */
export const bare = (t: Tools, L: P3[], r: number) => { for (let k = 1; k < L.length; k++) for (let j = 0; j <= 4; j++) t.bald(lerp(L[k - 1][0], L[k][0], j / 4), lerp(L[k - 1][1], L[k][1], j / 4), r); };
/** In a town the endless noises belong to the square. What sounds further away is left to the picture side (`murmur`). */
export const hush = (i: Island) => { for (let k = i.noises.length - 1; k >= 0; k--) { const n = i.noises[k]; if (Math.hypot(n.x - i.plaza.x, n.z - i.plaza.z) > 39) i.noises.splice(k, 1); } };
