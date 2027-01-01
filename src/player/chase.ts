/** The arm the third-person camera hangs on: as long as it can be without going through walls, masts, decks or hills. */
import * as THREE from 'three';
import { toLocal } from '../sim/shipmath';
import { ShipS, spec } from '../sim/types';
import { halfW } from '../world/shipspec';
import { ground, Solid, solidsNear } from '../world/world';

const A = new THREE.Vector3(), B = new THREE.Vector3(), M = 0.2;
const inside = (L: Solid[], x: number, y: number, z: number) => { for (const s of L) { if (y > s.y1 + M || y < s.y0 - M) continue; const dx = x - s.x, dz = z - s.z; if (s.hw ? Math.abs(dx * s.c - dz * s.s) < s.hw + M && Math.abs(dx * s.s + dz * s.c) < s.hd + M : Math.hypot(dx, dz) < s.r + M) return true; } return false; };
/** How far one can go from `o` in the direction `d` (length 1), up to `max` metres. Small things on deck are looked over. */
export function room(o: THREE.Vector3, d: THREE.Vector3, max: number, ship: ShipS | null) {
  const n = Math.ceil(max / 0.15); if (ship) {
    const s = spec(ship); toLocal(ship, o.x, o.y, o.z, A); toLocal(ship, o.x + d.x, o.y + d.y, o.z + d.z, B); B.sub(A); const below = A.y < s.deckY, L = s.solids.filter((q) => below || q.y1 > s.deckY + 1.2 || q.y1 - q.y0 < 0.3 || q.hw > 1);
    for (let i = 2; i <= n; i++) { const k = (i / n) * max, x = A.x + B.x * k, y = A.y + B.y * k, z = A.z + B.z * k; if (inside(L, x, y, z) || (y < s.deckY - 0.1 && Math.abs(x) > halfW(s, z) * 0.8 - 0.25)) return ((i - 1) / n) * max; } return max;
  }
  for (let i = 2; i <= n; i++) { const k = (i / n) * max, x = o.x + d.x * k, y = o.y + d.y * k, z = o.z + d.z * k; if (y < ground(x, z) + 0.25 || inside(solidsNear(x, z), x, y, z)) return ((i - 1) / n) * max; }
  return max;
}
