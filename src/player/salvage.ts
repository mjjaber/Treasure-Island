import { sound } from '../core/audio';
import { hyp } from '../core/math';
import { save, store } from '../core/save';
import type { Game } from '../game';
import { closesIn, Deep, deeps, deepsNear, gape, HOARDS } from '../world/deep';
import { coinsNear, got } from '../world/coins';

/** Collecting things under water: coins, pearls, chests. */
export class Salvage {
  private sum = 0; private sumT = 0; private near: Deep | null = null; private warn = 0; /** nearest place that still holds something, for dolphins and mermaids to lead to */
  constructor(private g: Game) {}
  /** For the tests and the picture tool. */
  list = deeps;
  reset() { got.clear(); this.sum = 0; }
  private empty(q: Deep) { return (this.g.env.deep ?? '').split(',').includes(String(q.id)); }
  /** The closest treasure that is still there. */
  closest(x: number, z: number, R = 260, can: (q: Deep) => boolean = () => true): Deep | null { let b: Deep | null = null, bd = R; for (const q of deeps()) { if (q.k === 'hoard') continue; const d = hyp(q.x - x, q.z - z); if (d < bd && !this.empty(q) && can(q)) { bd = d; b = q; } } return b; }
  step(dt: number, x: number, y: number, z: number, swim: boolean) {
    const g = this.g; this.sumT -= dt; if (this.sum && this.sumT < 0) { g.hud.toast(`${this.sum} gold from the sea floor`, 'gold'); this.sum = 0; } if (!swim || y > -1.2) { this.near = null; return; }
    for (const c of coinsNear(x, z, g.env, 34)) if (hyp(c.x - x, c.z - z) < 1.9 && Math.abs(c.y + 0.5 - y) < 2.3) { got.add(c.id); save.gold += c.worth; save.stats.earned = (save.stats.earned ?? 0) + c.worth; store(); this.sum += c.worth; this.sumT = 1.6; sound.play('coin', c.x, c.y, c.z, 0.5); g.view.parts.spark(c.x, c.y + 0.5, c.z, 5, 1, 0.8, 0.35); g.hands.busy('hand'); break; }
    // a hand between the shells
    const q = this.near; if (!q) return; const s = closesIn(q, g.env.t); if (s > 0 && s < 1.1 && this.warn <= 0) { this.warn = 3; sound.play('creak', q.x, q.y, q.z, 1.6); } this.warn -= dt;
    if (g.input.held.use && s === 0 && gape(q, g.env.t) < 0.35 && !this.empty(q)) { g.input.held.use = false; sound.play('snap', q.x, q.y, q.z, 1.5); g.view.parts.chips(q.x, q.y + 0.6, q.z, 8, 0.8, 0.75, 0.7); g.player.hurt(14, x - q.x, z - q.z, 'clam'); g.hud.toast('It bit you. Reach in right after it opens.'); this.near = null; }
  }
  /** What can be used from here. */
  uses(x: number, y: number, z: number, add: (x: number, z: number, r: number, u: { label: string; icon: string; hold?: number; run: () => void }) => void) {
    this.near = null; const g = this.g; for (const q of deepsNear(x, z, 4)) {
      if (q.k === 'hoard' || Math.abs(q.y + 0.5 - y) > 2.8 || this.empty(q)) continue; if (hyp(q.x - x, q.z - z) < 2.9) this.near = q.k === 'clam' ? q : null;
      if (q.k === 'chest') { add(q.x, q.z, 2.7, { label: 'Pull it free', icon: 'hand', hold: 1.7, run: () => { g.act(['deep', q.id]); g.hint('float'); } }); g.hint('deepchest'); continue; }
      const open = gape(q, g.env.t) > 0.35; add(q.x, q.z, 2.9, open ? { label: 'Reach for the pearl', icon: 'hand', hold: 1.15, run: () => g.act(['deep', q.id]) } : { label: 'Shut tight. Wait', icon: 'clock', run: () => sound.play('clack', q.x, q.y, q.z) }); g.hint('clam');
    }
  }
  /** News from the host. */
  took(id: number, mine: boolean) { const q = deeps()[id]; if (!q) return; const P = this.g.view.parts, y = q.y + 0.4; for (let i = 0; i < 14; i++) P.add(q.x + (Math.random() - 0.5) * 1.2, y + Math.random() * 0.5, q.z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.8, 0.5 + Math.random(), (Math.random() - 0.5) * 0.8, 0.05 + Math.random() * 0.07, 1.6, 0.8, 0.96, 1, 0.5); if (q.k === 'chest') P.chips(q.x, y, q.z, 16, 0.9, 0.82, 0.62, 1); sound.play(q.k === 'clam' ? 'found' : 'dig', q.x, q.y, q.z); if (mine) { save.stats.deep = (save.stats.deep ?? 0) + 1; store(); } }
  guarded(of: number) { const k = deeps().filter((q) => q.k === 'hoard').findIndex((q) => q.id === of); this.g.hud.banner(HOARDS[k]?.name ?? 'The hoard', 'Something has been watching over it'); sound.play('shark'); }
}
