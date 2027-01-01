import { clamp, hyp } from '../core/math';
import { INKWELL } from '../world/layout';
import { CARRY, COOK, DINNER, FULL, ONIONS, onionSpots } from '../world/soup';
import type { Act, Item, Mob, PlayerS, ShipS } from './types';
import { spec } from './types';
import type { Sim } from './sim';

/** Below this much soup it is only a wet pot. */
const ENOUGH = 20;
/** The host's side of Soup for a Kraken: what has been picked, how much is left in the pot, and table manners. */
export class Soup {
  k = -1; /** one bit per onion pulled up */ got = 0; level = 0; private pot = 0; private t = 0; private gave = 0; /** The kraken and this crew are on good terms. */ friend = false; private visit = 0;
  constructor(private S: Sim) {}
  private tell() { const v = this.k === ONIONS ? this.got : Math.round(this.level); this.S.env.tale = this.k < 0 ? '' : `soup:${this.k}:${v}:${this.pot}`; }
  private to(k: number, who = 0) { this.k = k; this.t = 0; this.tell(); if (k >= 0) this.S.ev('tale', who, 'soup', k); }
  begin(k: number) { this.got = 0; this.level = 0; this.pot = 0; this.to(clamp(k, 0, CARRY)); }
  end() { this.k = -1; this.S.items = this.S.items.filter((i) => i.k !== 'soup'); this.tell(); }
  private item(): Item | undefined { return this.S.items.find((i) => i.id === this.pot); }
  private near(s: ShipS, r: number) { return hyp(s.x - INKWELL.x, s.z - INKWELL.z) < r; }
  act(p: PlayerS, a: Act) {
    const S = this.S; switch (a[1]) {
      case 'onion': { const n = +a[2], q = onionSpots()[n]; if (this.k !== ONIONS || !q || this.got & (1 << n) || p.space || hyp(p.x - q.x, p.z - q.z) > 5) break; this.got |= 1 << n; S.ev('tale', p.id, 'onion', n); if (this.got === 7) this.to(COOK, p.id); else this.tell(); break; }
      // the keeper cooks, or fills the pot again
      case 'cook': { if (this.k !== COOK && !(this.k === CARRY && !this.item())) break; const first = this.k === COOK; if (first) { const L = S.fishery.creel(p.id); if (L.length < 3) break; const three = [...L].sort((u, v) => u.g - v.g).slice(0, 3); S.fishery.creels.set(p.id, L.filter((c) => !three.includes(c))); S.fishery.tell(p.id); } this.level = 100; const i = S.spawnItem('soup', p.x, p.y, p.z, 0); this.pot = i.id; S.act(p.id, ['pick', i.id]); if (first) this.to(CARRY, p.id); else this.tell(); break; }
      case 'ring': { const s = S.mine, i = this.item(); if (this.k !== CARRY || !s || !i || i.space !== s.id || i.holder || !this.near(s, INKWELL.r) || p.space !== s.id) break; S.startKraken(s, true); this.gave = 0; this.to(DINNER, p.id); break; }
    }
  }
  private spill(why: string) { this.S.items = this.S.items.filter((i) => i.id !== this.pot); for (const p of this.S.players.values()) if (p.carry === this.pot) { p.carry = 0; this.S.ev('give', p.id, 0, ''); } this.pot = 0; this.level = 0; this.tell(); this.S.ev('tale', 0, why); }
  step(dt: number) {
    const S = this.S, s = S.mine; this.visit -= dt; if (this.friend && this.k !== DINNER && s && !s.sink && this.visit < 0 && this.near(s, INKWELL.r) && s.v < 5) { this.visit = 900; this.gave = 9; S.startKraken(s, true); this.t = 0; S.ev('tale', 0, 'hello'); }
    if (this.gave >= 9 && S.calm) { this.t += dt; if (this.gave === 9 && this.t > 7 && s) { this.gave = 10; this.gift(s, ['chest1']); } if (this.t > 17) { S.endKraken(false); this.gave = 0; } return; }
    if (this.k < 0) return; this.t += dt;
    if (this.k === CARRY && this.pot) {
      const i = this.item(); if (!i) { this.spill('lost'); return; } let out = 0; const q = i.space ? S.ships.find((k) => k.id === i.space) : undefined, h = i.holder ? S.players.get(i.holder) : undefined;
      if (q) { const tilt = Math.hypot(q.pitch, q.roll); out = Math.max(0, tilt - 0.12) * 55; } else if (i.fl) out = 45; else if (h && !h.space) out = h.y < -0.7 ? 14 : h.sp > 5.4 ? 1.2 : 0;
      const was = Math.round(this.level); this.level = Math.max(0, this.level - out * dt); if (this.level < ENOUGH) { this.spill('spilt'); return; } if (Math.round(this.level) !== was) this.tell();
    }
    if (this.k === DINNER) {
      if (!s || s.sink || !S.calm) { this.to(CARRY); return; } const arm = S.mobs.find((m) => m.type === 't' && m.v === 0), i = this.item();
      // one arm takes the pot, very carefully; then there is a silence; then there are presents
      if (arm && i && this.gave === 0 && this.t > 4.2) { this.gave = 1; this.sip(arm, i.x, i.z); } if (i && this.gave === 1 && arm && arm.t > 3.1) { this.gave = 2; S.items = S.items.filter((q2) => q2 !== i); S.ev('tale', 0, 'took'); }
      if (this.gave === 2 && this.t > 12) { this.gave = 3; S.ev('tale', 0, 'slurp'); } if (this.gave === 3 && this.t > 16.5) { this.gave = 4; S.ev('tale', 0, 'hum'); } if (this.gave === 4 && this.t > 20 && arm) { this.gave = 5; this.sip(arm, 0, spec(s).L * 0.12); } if (this.gave === 5 && arm && arm.t > 2.6) { this.gave = 6; this.pot = 0; this.gift(s, ['chest3', 'chest2', 'pearl']); this.friend = true; this.visit = 900; this.to(FULL); }
    } else if (this.k === FULL && this.t > 11) { if (S.calm) S.endKraken(false); this.gave = 0; this.end(); }
  }
  private sip(m: Mob, x: number, z: number) { m.st = 'sip'; m.t = 0; m.tx = x; m.tz = z; }
  /** Set down on the deck, not thrown. */
  private gift(s: ShipS, L: string[]) { const sp = spec(s); L.forEach((k, n) => this.S.spawnItem(k, (n - (L.length - 1) / 2) * 0.9, sp.deckY + 0.3, sp.L * 0.14 + (n % 2) * 0.7, s.id)); this.S.ev('sfx', 'thud', s.x, 1, s.z); }
}
