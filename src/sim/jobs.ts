import { hyp } from '../core/math';
import { ground } from '../world/world';
import { RAG, WISP } from './foes';
import type { Item, Mob } from './types';
import { spec } from './types';
import type { Sim } from './sim';

/** The jobs with a grin: strange ones to clear out, lanterns to race past, and a goose with plans of his own. */
export class Jobs {
  private look = 0; private idea = 14;
  constructor(private S: Sim) {}
  /** One of the strange ones is gone. */
  beast(m: Mob) { const v = this.S.voyage; if (!v || v.done || v.kind !== 'beast' || m.voy !== v.id) return; v.got++; if (v.got >= v.need) this.S.finish(); }
  step(dt: number) {
    const S = this.S, v = S.voyage; if (!v || v.done) return; if (v.kind === 'race') this.race(); if (v.kind === 'haul' && v.cargo === 'goose') this.goose(dt); this.look -= dt; if (v.kind !== 'beast' || this.look > 0) return; this.look = 0.8;
    if (S.mobs.some((m) => m.voy === v.id) || !S.alive().some((p) => { const w = S.place(p); return hyp(w.x - v.x, w.z - v.z) < v.r; })) return; const k = v.b ?? 0;
    for (let i = v.got, t = 0; i < v.need && t < 90; t++) { const a = i * 2.4 + t * 0.7, d = 3 + i * 2.2 + (t % 9), x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d, y = ground(x, z); if (y < 0.9) continue; S.foes.make(k, x, z, { voy: v.id, y: k === RAG ? y + 9 : k === WISP ? y + 2 : y, ...(k ? {} : { st: 'sleep' }) }); i++; }
  }
  private race() {
    const S = this.S, v = S.voyage!, s = S.mine, t = S.env.t; if (v.got && t > (v.end ?? 0)) { v.got = 0; for (const p of v.pts) p.done = false; v.end = 0; S.ev('toast', 0, 'Too late. The first lantern has lit itself again.'); S.ev('race', -1, 0); return; } if (!s || s.sink) return; const q = v.pts[v.got]; if (!q || hyp(q.x - s.x, q.z - s.z) > 21) return;
    q.done = true; v.got++; if (v.got === 1) v.end = t + (v.b ?? 120); S.ev('race', v.got, v.need, q.x, q.z); if (v.got >= v.need) { const left = Math.round((v.end ?? t) - t); S.finish(); if (left > 0) S.ev('rew', left * 4, 'tide', left, `${left} seconds to spare`); }
  }
  private goose(dt: number) {
    const S = this.S, g = S.items.find((i: Item) => i.k === 'goose' && i.voy === S.voyage!.id); if (!g || g.holder || !g.space || (this.idea -= dt) > 0) return; const r = S.r, s = S.ships.find((q) => q.id === g.space); this.idea = r.range(9, 20); if (!s) return; const sp = spec(s);
    if (s.v > 2.5 && r.chance(0.16)) { S.dropAt(g, s.x + Math.cos(s.yaw) * 7, 0, s.z - Math.sin(s.yaw) * 7, 0); g.keep = S.env.t + 3000; S.ev('goose', g.id, 1); return; }
    S.dropAt(g, r.range(-1.6, 1.6), sp.deckY + 1, r.range(-sp.L * 0.25, sp.L * 0.28), s.id); g.yaw = r.range(0, 6.28); S.ev('goose', g.id, 0);
  }
}
