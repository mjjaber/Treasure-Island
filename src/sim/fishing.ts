/** The host's side of fishing: it holds every creel, checks every catch, and pays. */
import * as THREE from 'three';
import type { Sim } from './sim';
import type { Act, PlayerS } from './types';
import { spec } from './types';
import { Catch, CREEL, castable, habitats, orders, packCreel, possible, priceAt, real, unpackCreel, worth } from '../world/angling';
import { SPECIES } from '../world/fish';
import { islandAt, Npc } from '../world/world';
import { hyp } from '../core/math';
const V = new THREE.Vector3();
const list = (a: Act, from: number) => [...new Set(a.slice(from).map(Number))].filter((i) => Number.isInteger(i) && i >= 0);

export class Fishery {
  creels = new Map<number, Catch[]>(); /** orders already filled, by key */ done = new Set<string>(); private last = new Map<number, number>();
  constructor(private sim: Sim) {}
  creel(pid: number) { let c = this.creels.get(pid); if (!c) this.creels.set(pid, (c = [])); return c; }
  leave(pid: number) { this.creels.delete(pid); this.last.delete(pid); }
  private tell(pid: number) { this.sim.ev('creel', pid, ...packCreel(this.creel(pid))); }
  /** The trader of this kind the player is standing with, if any. */
  private trader(p: PlayerS, role: Npc['role']) { if (p.space) return null; const i = islandAt(p.x, p.z, 30); return i?.npcs.find((n) => n.role === role && hyp(n.x - p.x, n.z - p.z) < 9) ?? null; }
  /** Returns false if the message was not about fish. */
  act(p: PlayerS, a: Act): boolean {
    const S = this.sim, n = (i: number) => Number(a[i]);
    switch (a[0]) {
      // a player brings along what was in the bag last time, once
      case 'creel': if (!this.creels.has(p.id)) { this.creels.set(p.id, unpackCreel(a.slice(1))); this.tell(p.id); for (const k of this.done) S.ev('order', k); } return true;
      // ['catch', species, grams, x, z of the float, keep?]
      case 'catch': {
        const c: Catch = { s: n(1), g: Math.round(n(2)) }, x = n(3), z = n(4); S.wpos(p, V); const e = S.env;
        const good = !p.dead && real(c) && Number.isFinite(x + z) && hyp(V.x - x, V.z - z) < (p.space ? 220 : 48) && castable(x, z, 0.3) && e.t - (this.last.get(p.id) ?? -9) > 3 && possible(SPECIES[c.s], habitats(x, z, { ...e, storm: Math.max(e.storm, e.storm > 0 ? 0.8 : 0) }), e.day, 0.05);
        if (!good) { S.ev('toast', p.id, 'Nobody believes that one.'); this.tell(p.id); return true; }
        this.last.set(p.id, e.t); const L = this.creel(p.id), keep = !!n(5); let swap = -1;
        if (keep) { if (L.length >= CREEL) { let k = 0; L.forEach((q, i) => { if (worth(q) < worth(L[k])) k = i; }); swap = L[k].s; L.splice(k, 1); } L.push(c); }
        S.ev('fish', p.id, c.s, c.g, keep ? 1 : 0, swap); if (!keep) S.ev('rep', p.id, 'tide', 3 + SPECIES[c.s].rarity * 5); this.tell(p.id); return true;
      }
      // ['fsell', keeper or tidekeeper, which ones...]
      case 'fsell': { const who = a[1] === 'tidekeeper' ? 'tidekeeper' : 'keeper'; if (!this.trader(p, who)) return true; const L = this.creel(p.id), pick = list(a, 2).filter((i) => i < L.length); if (!pick.length) return true; const gold = pick.reduce((g, i) => g + priceAt(L[i], who), 0), what = pick.length === 1 ? SPECIES[L[pick[0]].s].name : `${pick.length} fish`; this.creels.set(p.id, L.filter((_, i) => !pick.includes(i))); S.ev('rew', gold, 'tide', Math.round(gold * 0.2), what); this.tell(p.id); return true; }
      // ['forder', haven, number on the board]
      case 'forder': { const k = this.trader(p, 'keeper'), isl = k ? islandAt(k.x, k.z, 30) : null, o = isl && isl.id === n(1) ? orders(isl.id, S.env)[n(2)] : undefined; if (!o || this.done.has(o.key)) return true; const L = this.creel(p.id), have = L.filter((c) => c.s === o.s).sort((u, v) => u.g - v.g).slice(0, o.n); if (have.length < o.n) return true; this.creels.set(p.id, L.filter((c) => !have.includes(c))); this.done.add(o.key); S.ev('order', o.key); S.ev('rew', o.pay, 'any', 12, "Cook's order"); this.tell(p.id); return true; }
      // ['fcook', which one] at the stove in the bow, or ['fraw', which one] anywhere
      case 'fcook': case 'fraw': { const L = this.creel(p.id), c = L[n(1)]; if (!c) return true; if (a[0] === 'fcook') { const s = S.ships.find((q) => q.id === p.space), v = s && s.team === 0 ? spec(s).stations.find((q) => q.type === 'stove') : undefined; if (!v || hyp(p.x - v.x, p.z - v.z) > 3 || Math.abs(p.y - v.y) > 1.5) return true; } L.splice(n(1), 1); S.ev('meal', p.id, c.s, c.g, a[0] === 'fcook' ? 1 : 0); this.tell(p.id); return true; }
      // ['ffree', which one] back over the side
      case 'ffree': { const L = this.creel(p.id), c = L[n(1)]; if (!c) return true; L.splice(n(1), 1); S.ev('rep', p.id, 'tide', 2 + SPECIES[c.s].rarity * 3); this.tell(p.id); return true; }
    }
    return false;
  }
}
