import { ground, Solid, solidsNear, extraSolids, reefSolids, wreckSolids } from '../world/world';
import { inner, railTop, ShipSpec, halfW } from '../world/shipspec';
import { clamp, hyp } from '../core/math';
export interface Body { x: number; y: number; z: number; vx: number; vy: number; vz: number; ground: boolean; }
const STEP = 0.5;
/** the lowest ceiling over somebody's head in this step */
let support = -1e9, roof = 1e9;
function collide(b: Body, list: Solid[], r: number, h: number) {
  for (let i = 0; i < list.length; i++) {
    const s = list[i], dx = b.x - s.x, dz = b.z - s.z; if (dx * dx + dz * dz > (s.r + r) * (s.r + r)) continue;
    if (s.hw === 0) {
      const d = hyp(dx, dz), m = s.hd + r; if (d > m) continue;
      if (b.y >= s.y1 - STEP) { if (d < s.hd + r * 0.5 && s.y1 > support) support = s.y1; } else if (b.y + h > s.y0) { const k = d < 0.001 ? 1 : d; b.x = s.x + (dx / k) * m; b.z = s.z + (dz / k) * m; } else if (d < s.hd && s.y0 < roof) roof = s.y0; // beside the edge of a platform one slips past it
    } else {
      // into the box frame (rotation.y = yaw)
      const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, ox = s.hw + r - Math.abs(lx), oz = s.hd + r - Math.abs(lz); if (ox <= 0 || oz <= 0) continue;
      if (b.y >= s.y1 - STEP) { if (ox > r * 0.5 && oz > r * 0.5 && s.y1 > support) support = s.y1; } else if (b.y + h > s.y0) { let px = 0, pz = 0; if (ox < oz) px = lx < 0 ? -ox : ox; else pz = lz < 0 ? -oz : oz; b.x += px * s.c + pz * s.s; b.z += -px * s.s + pz * s.c; } 
      else if (ox > r && oz > r && s.y0 < roof) roof = s.y0;
    }
  }
}
/** Walk, fall and bump about. `ship` switches to ship-local space. */
export function stepBody(b: Body, dt: number, ship: ShipSpec | null, r = 0.32, h = 1.7, gravity = 17) {
  let ny = b.y + b.vy * dt - 0.5 * gravity * dt * dt; b.vy -= gravity * dt; const spd = hyp(b.vx, b.vz) * dt, n = Math.max(1, Math.ceil(spd / 0.25));
  const oy = b.y; support = -1e9;
  for (let k = 0; k < n; k++) {
    const x0 = b.x, z0 = b.z; b.x += (b.vx * dt) / n; b.z += (b.vz * dt) / n; support = -1e9; roof = 1e9;
    // the wall of a gully is a wall, also for somebody who jumps at it
    if (!ship && ground(b.x, b.z) > b.y + STEP && ground(x0, z0) <= b.y + STEP) { if (ground(b.x, z0) <= b.y + STEP) b.z = z0; else if (ground(x0, b.z) <= b.y + STEP) b.x = x0; else { b.x = x0; b.z = z0; } }
    if (ship) {
      collide(b, ship.solids, r, h); const H = ship.L / 2; const rt = railTop(ship, b.z);
      if (b.y < rt - 0.08) { const gate = Math.abs(b.z - ship.gateZ) < 0.5 && b.y > ship.deckY - 0.3; const lim = Math.max(0.05, inner(ship, clamp(b.z, -H + 0.5, H - 0.6), b.y)); if (!gate) b.x = clamp(b.x, -lim, lim); const lo = b.y < ship.deckY - 0.2; b.z = clamp(b.z, -H + (lo ? 2.9 : 1.5), H - (lo ? 0.75 : 0.35)); }
      else if (Math.abs(b.x) < halfW(ship, b.z) + 0.1 && rt > support && b.y >= rt - 0.08) support = Math.max(support, Math.abs(b.x) > halfW(ship, b.z) - 0.3 ? rt : support);
    } else { collide(b, solidsNear(b.x, b.z), r, h); if (extraSolids.length) collide(b, extraSolids, r, h); if (reefSolids.length) collide(b, reefSolids, r, h); let g = ground(b.x, b.z); if (g > b.y + STEP) { const g0 = ground(x0, z0); if (g0 <= b.y + STEP) { b.x = x0; b.z = z0; g = g0; } /* nothing may shove anybody into a cliff */ } if (g > support) support = g; }
  }
  if (b.vy > 0 && ny + h > roof) { ny = Math.max(oy, roof - h); b.vy = 0; }
  b.y = ny; b.ground = false; if (b.y <= support || (oy - support < 0.34 && b.vy <= 0 && oy >= support - 0.02 && ny > support && ny - support < 0.34)) { if (b.y < support - STEP * 1.1 && !ship && b.y < support) b.y = support; b.y = support; if (b.vy < 0) b.vy = 0; b.ground = true; }
  return support;
}
/** Steep ground pushes back. */
export function steep(x: number, z: number, dx: number, dz: number) { const a = ground(x, z), b = ground(x + dx * 0.6, z + dz * 0.6); return (b - a) / 0.6; }
/** Highest thing under a point at or below y. */
export function restHeight(x: number, y: number, z: number, ship: ShipSpec | null) { let s = ship ? ship.holdY : ground(x, z); for (const o of ship ? ship.solids : solidsNear(x, z)) { const dx = x - o.x, dz = z - o.z; const on = o.hw === 0 ? hyp(dx, dz) < o.hd : Math.abs(dx * o.c - dz * o.s) < o.hw && Math.abs(dx * o.s + dz * o.c) < o.hd; if (on && o.y1 <= y + 0.6 && o.y1 > s) s = o.y1; } return s; }
export { wreckSolids };
