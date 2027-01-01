import { hyp } from '../core/math';
import { Deep, deeps, gape } from '../world/deep';
import { ground } from '../world/world';
import { waveHeight } from '../world/waves';
import type { Act, PlayerS } from './types';
import type { Sim } from './sim';
import { place } from './door';

/** The host's memory of the treasure on the sea floor. Empty places fill again after a good while. */
const BACK = 1500;
export class Deeps {
  private until = new Map<number, number>(); private t = 0;
  constructor(private S: Sim) {}
  private note() { this.S.env.deep = [...this.until.keys()].join(','); }
  /** True when the action was one of ours. */
  act(p: PlayerS, a: Act): boolean {
    const S = this.S, n = (i: number) => +a[i];
    switch (a[0]) {
      // ['deep', number]: take the pearl or pull out the chest
      case 'deep': { const q = deeps()[n(1)]; if (!q || q.k === 'hoard' || p.space || p.carry || this.until.has(q.id) || hyp(p.x - q.x, p.z - q.z) > 6) return true; if (q.k === 'clam' && gape(q, S.env.t) < 0.2) return true; this.until.set(q.id, S.env.t + BACK); this.note(); const i = S.spawnItem(q.loot, q.x, q.y + 0.4, q.z, 0); S.ev('deep', p.id, q.id); S.act(p.id, ['pick', i.id]); if (q.of >= 0) this.guard(q); return true; }
      // ['float', item]: tie an air bag to what you carry and send it up
      case 'float': { const i = S.items.find((k) => k.holder === p.id); p.carry = 0; if (!i) return true; i.holder = 0; i.space = 0; i.x = place(a[1]); i.y = place(a[2]); i.z = place(a[3]); i.fl = false; i.bag = true; S.ev('sfx', 'bubble', i.x, i.y, i.z); return true; }
    }
    return false;
  }
  /** Somebody is watching over the hoards. */
  private guard(q: Deep) { const S = this.S; if (S.mobs.some((m) => m.type === 's' && m.home && hyp(m.home.x - q.x, m.home.z - q.z) < 20)) return; const crew = Math.max(1, S.players.size); for (let k = 0; k < Math.min(3, 1 + crew); k++) { const a = k * 2.4 + q.r * 6, x = q.x + Math.cos(a) * 24, z = q.z + Math.sin(a) * 24; if (ground(x, z) < -4) S.mob('s', x, z, 0, { y: Math.max(ground(x, z) + 2, q.y + 3), home: { x: q.x, z: q.z, r: 60 } }); } S.ev('deepguard', q.of); }
  step(dt: number) {
    const S = this.S, t = S.env.t; for (const i of S.items) if (i.bag && !i.fl) { i.y += dt * 2.3; if (i.y > waveHeight(i.x, i.z, t) - 0.25) { i.fl = true; i.y = 0; S.ev('sfx', 'plip', i.x, 0, i.z); } }
    this.t -= dt; if (this.t > 0) return; this.t = 2; let hit = false; for (const [k, e] of this.until) if (t > e && ![...S.players.values()].some((p) => hyp(p.x - deeps()[k].x, p.z - deeps()[k].z) < 60)) { this.until.delete(k); hit = true; } if (hit) this.note();
  }
}
