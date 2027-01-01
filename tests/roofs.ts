/** Whoever runs and jumps about under a roof stays under it: no wall, ceiling or cliff throws anybody up. */
import { Body, steep, stepBody } from '../src/player/physics';
import { ground, islands, Solid, solidsNear } from '../src/world/world';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; }
const inside = (o: Solid, x: number, z: number) => { const dx = x - o.x, dz = z - o.z; return o.hw === 0 ? Math.hypot(dx, dz) < o.hd : Math.abs(dx * o.c - dz * o.s) < o.hw && Math.abs(dx * o.s + dz * o.c) < o.hd; };
export function roofTests({ ok, test }: Kit) {
  test('nobody is thrown up through a roof', () => {
    let runs = 0; const pops: string[] = [];
    for (const hz of [20, 60]) for (const i of islands) {
      let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, dt = 1 / hz;
      for (const s of [...i.spots, ...i.sights]) for (let k = 0; k < 16; k++) {
        const b: Body = { x: s.x + R() - 0.5, y: s.y + 0.05, z: s.z + R() - 0.5, vx: 0, vy: 0, vz: 0, ground: true };
        if (s.y < 0.3 || ground(b.x, b.z) > b.y + 0.3 || !solidsNear(b.x, b.z).some((o) => o.y0 > b.y + 1.5 && o.y0 < b.y + 9 && inside(o, b.x, b.z))) continue;
        runs++; let a = R() * 6.28;
        for (let n = 0; n < hz * 7; n++) {
          if (n % 20 === 0) a += (R() - 0.5) * 3; const mx = Math.cos(a), mz = Math.sin(a), q = 1 - Math.exp(-(b.ground ? 13 : 3.5) * dt), y = b.y; b.vx += (mx * 7.9 - b.vx) * q; b.vz += (mz * 7.9 - b.vz) * q;
          if (b.ground && steep(b.x, b.z, mx, mz) > 1.15 && b.y < ground(b.x, b.z) + 0.12) { b.vx *= 0.15; b.vz *= 0.15; } if (b.ground && R() < 0.15) { b.vy = 6.4; b.ground = false; }
          stepBody(b, dt, null); if (b.y - y > 0.75) { pops.push(`${i.name} ${(b.x - i.x).toFixed(0)},${(b.z - i.z).toFixed(0)}: ${y.toFixed(1)} to ${b.y.toFixed(1)}`); break; }
        }
      }
    }
    ok(runs > 400 && !pops.length, `${pops.length} of ${runs} pirates: ${pops.slice(0, 3).join('; ')}`);
  });
}
