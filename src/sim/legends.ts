import { hyp, TAU, yawTo } from '../core/math';
import { rests } from '../world/legends';
import { ground } from '../world/world';
import { num } from './door';
import type { Sim } from './sim';
import type { Act, Mob, PlayerS } from './types';

/** Whoever takes hold of a weapon with a name wakes the one who keeps it. Beat them, and it is yours, and your crew's. */
export class Trials {
  /** which one is being fought for, and its keeper */ on: { n: number; id: number; far: number } | null = null;
  constructor(private S: Sim) {}
  act(p: PlayerS, a: Act): boolean {
    if (a[0] === 'gleam') { this.S.ev('gleam', p.id, ...a.slice(1, 9).map((v) => +num(v, -2000, 2000).toFixed(2))); return true; }
    if (a[0] !== 'wake') return false; const S = this.S, r = typeof a[1] === 'number' ? rests().find((q) => q.n === a[1]) : undefined; if (!r || this.on || p.space || hyp(p.x - r.x, p.z - r.z) > 8) return true;
    const crew = Math.max(1, S.players.size), spot = (d: number, a0: number) => { for (let k = 0; k < 14; k++) { const q = a0 + k * 0.9, x = r.x + Math.cos(q) * d, z = r.z + Math.sin(q) * d, y = ground(x, z); if (y > 0.4 && Math.abs(y - r.y) < 2.2) return { x, z }; } return { x: r.x + Math.cos(a0) * 1.5, z: r.z + Math.sin(a0) * 1.5 }; };
    const at = spot(4.5, Math.atan2(r.z - p.z, r.x - p.x)), home = { x: r.x, z: r.z, r: 16 }, k = S.mob('d', at.x, at.z, 4, { name: r.l.keeper, mhp: 200 + 70 * (crew - 1), st: 'rise', home, leg: r.n, yaw: yawTo(p.x - at.x, p.z - at.z) });
    for (let i = 0; i < 2 + Math.min(2, crew - 1); i++) { const q = spot(6.5, (i / 3) * TAU + 1); S.mob('d', q.x, q.z, [0, 1, 2, 3][(r.n + i) % 4], { st: 'rise', home, leg: r.n }); }
    this.on = { n: r.n, id: k.id, far: 0 }; S.ev('wake', r.n); return true;
  }
  /** Somebody fell. Was it the keeper? */
  fell(m: Mob) { const o = this.on; if (!o || m.id !== o.id) return; this.on = null; this.S.ev('legend', o.n, +m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1)); for (const q of this.S.mobs) if (q.leg === o.n && q.id !== m.id) q.hp = Math.min(q.hp, 8); }
  step(dt: number) {
    const o = this.on, S = this.S; if (!o) return; const m = S.mobs.find((q) => q.id === o.id), r = rests().find((q) => q.n === o.n)!; if (!m) { this.end(); return; }
    o.far = [...S.players.values()].some((p) => !p.dead && !p.space && hyp(p.x - r.x, p.z - r.z) < 70) ? 0 : o.far + dt; if (o.far > 12) this.end();
  }
  /** Nobody left to fight: they lie down again, and it can be tried anew. */
  private end() { const o = this.on!; this.on = null; this.S.mobs = this.S.mobs.filter((q) => q.leg !== o.n); }
}
