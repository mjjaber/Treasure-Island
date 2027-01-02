import * as THREE from 'three';
import { clamp, fx, fz, hyp, wrapPi, yawTo } from '../core/math';
import { CARP, COOK, CREW, FITTINGS, GUNNERS, GUNS, PURSER, RIG, TOP } from '../world/purse';
import { type Leg, wayOn } from './deck';
import { num } from './door';
import { BALL_V, lob, toWorld } from './shipmath';
import type { Sim } from './sim';
import { type Act, type PlayerS, type ShipS, hull, spec } from './types';
import type { ShipSpec } from '../world/shipspec';

/** What everybody can see of somebody we hired. n: place in CREW. Always on the ship, in her own measure. */
export interface HandS { n: number; lv: number; x: number; y: number; z: number; yaw: number; anim: string; sp: number; tool: string; }
interface Job { legs: Leg[]; t: number; cd: number; rest: number; }
const V = new THREE.Vector3(), r2 = (v: number) => Math.round(v * 100) / 100;
/** Where each of them stands when there is nothing else to do, out of the way of people. */
export function postOn(sp: ShipSpec, n: number): { x: number; y: number; z: number; yaw: number } {
  if (n < GUNNERS) { const c = sp.stations.find((q) => q.type === 'cannon' && q.i === n); if (!c) return postOn(sp, CARP); const a = Math.sign(c.x); return { x: c.x, y: c.y, z: c.z, yaw: a > 0 ? -Math.PI / 2 : Math.PI / 2 }; }
  const m = sp.masts[0].z, L = sp.L; if (n === CARP) return { x: -sp.B * 0.33, y: sp.deckY, z: m + 0.7, yaw: -0.9 }; if (n === RIG) return { x: sp.B * 0.33, y: sp.deckY, z: m + 0.7, yaw: 1.2 };
  if (n === COOK) return { x: -0.35, y: sp.deckY, z: -L / 2 + 2.1, yaw: 0.1 }; return { x: -1.75, y: sp.qdY, z: sp.wheel.z + 1.3, yaw: -0.5 };
}
/**
 * The hired crew. Each of them has one trade and keeps to it: a gunner never leaves the gun unless somebody boards the
 * ship or a player wants it, the carpenter looks after holes and water. What the others do is a number in the rules.
 */
export class Hands {
  readonly d: HandS[] = []; /** not a shot until told otherwise */ hold = false; /** what each player brings along: levels of the crew, then of the fittings */ kits = new Map<number, number[]>(); private job: Record<number, Job> = {}; private ship = 0; private told: Record<string, number> = {};
  constructor(private S: Sim) {}
  /** The best of what anybody here has hired or built. */
  private best(i: number) { let b = 0; for (const k of this.kits.values()) b = Math.max(b, k[i] ?? 0); return b; }
  level(n: number) { return this.best(n); }
  up(n: number) { return this.best(CREW.length + n); }
  get kit() { return Array.from({ length: CREW.length + FITTINGS.length }, (_, i) => this.best(i)); }
  /** Is this gun looked after? */
  mans(i: number) { return this.d.some((h) => h.n === i && i < GUNNERS); }
  get pace() { return 1 + [0, 0.05, 0.09, 0.13][this.level(RIG)] + 0.05 * this.up(1); }
  get price() { return 1 + 0.05 * this.level(PURSER) + 0.04 * this.up(3); }
  get reload() { return 1 - 0.12 * this.up(GUNS); }
  get punch() { return 1 + 0.15 * this.up(GUNS); }
  /** ['kit', ten levels, four levels] and ['hands', 'hold', 0 or 1] */
  act(p: PlayerS, a: Act): boolean {
    if (a[0] === 'kit') { this.kits.set(p.id, Array.from({ length: CREW.length + FITTINGS.length }, (_, i) => Math.floor(num(a[i + 1], 0, TOP)))); return true; }
    if (a[0] !== 'hands') return false; if (a[1] === 'hold') { this.hold = !!num(a[2]); this.say(0, this.hold ? 'Hold your fire! Captain’s orders.' : 'Fire at will!', 0); } return true;
  }
  leave(pid: number) { this.kits.delete(pid); }
  private say(n: number, text: string, rest: number) { const t = this.S.env.t, k = text.slice(0, 12); if ((this.told[k] ?? -1) > t) return; this.told[k] = t + rest; const h = this.d.find((q) => q.n === n) ?? this.d[0]; if (h) this.S.ev('hand', h.n, text); }
  step(dt: number) {
    const s = this.S.mine; if (!s || s.sink > 0.1) { this.d.length = 0; return; } if (this.ship !== s.id) { this.ship = s.id; this.d.length = 0; } const sp = spec(s);
    for (let n = 0; n < CREW.length; n++) { const lv = n < GUNNERS && n >= sp.cannons.length ? 0 : this.level(n), h = this.d.find((q) => q.n === n); if (!lv) { if (h) this.d.splice(this.d.indexOf(h), 1); } else if (h) h.lv = lv; else { this.d.push({ n, lv, ...postOn(sp, n), anim: 'idle', sp: 0, tool: '' }); this.job[n] = { legs: [], t: 0, cd: 2 + n * 0.7, rest: 0 }; } }
    for (const h of this.d) { const j = (this.job[h.n] ??= { legs: [], t: 0, cd: 2, rest: 0 }); j.cd -= dt; j.rest += dt; h.sp = 0; if (this.fight(s, h, j, dt)) continue; if (h.n < GUNNERS) this.gunner(s, sp, h, j, dt); else if (h.n === CARP) this.carpenter(s, sp, h, j, dt); else this.hand(s, sp, h, j, dt); }
  }
  private walk(h: HandS, j: Job, dt: number, v: number) {
    const g = j.legs[0]; if (!g) return; const dx = g.x - h.x, dz = g.z - h.z, l = hyp(dx, dz), m = Math.min(l, v * dt); if (l < 0.04 + m) { h.x = g.x; h.y = g.y; h.z = g.z; j.legs.shift(); return; }
    h.yaw += wrapPi(yawTo(dx, dz) - h.yaw) * (1 - Math.exp(-10 * dt)); h.y += ((g.y - h.y) * m) / l; h.x += (dx / l) * m; h.z += (dz / l) * m; h.sp = v; h.anim = 'walk'; h.tool = '';
  }
  /** On the spot, or one step closer to it. */
  private at(sp: ShipSpec, h: HandS, j: Job, x: number, y: number, z: number, dt: number, v = 3) { if (hyp(h.x - x, h.z - z) < 0.15 && Math.abs(h.y - y) < 0.3) { j.legs = []; return true; } const e = j.legs[j.legs.length - 1]; if (!e || hyp(e.x - x, e.z - z) > 0.3 || Math.abs(e.y - y) > 0.3) j.legs = wayOn(sp, h, x, y, z); this.walk(h, j, dt, v); return false; }
  /** Drowned sailors on our deck are everybody's business, as far as they are within reach of somebody who can fight. */
  private fight(s: ShipS, h: HandS, j: Job, dt: number) {
    if (h.n >= GUNNERS && h.n !== RIG) return false; let b = null as null | Sim['mobs'][0], bd = 5; for (const m of this.S.mobs) if (m.type === 'd' && m.space === s.id && m.hp > 0 && m.st !== 'rise' && Math.abs(m.y - h.y) < 0.8) { const d = hyp(m.x - h.x, m.z - h.z); if (d < bd) { bd = d; b = m; } } if (!b) return false;
    const a = yawTo(b.x - h.x, b.z - h.z); if (bd > 1.35) { j.legs = [{ x: b.x, y: h.y, z: b.z, aboard: true, k: 'walk' }]; const was = { x: h.x, z: h.z }; this.walk(h, j, dt, 3.2); j.legs = []; if (this.stuck(spec(s), h)) { h.x = was.x; h.z = was.z; h.sp = 0; h.anim = 'idle'; } h.tool = 'sword'; return true; }
    h.yaw += wrapPi(a - h.yaw) * (1 - Math.exp(-9 * dt)); h.tool = 'sword'; h.anim = j.cd > 1.1 && j.cd < 1.7 ? `cut${h.n % 3}` : 'idle'; if (j.cd <= 0) { j.cd = 1.7; h.anim = `cut${h.n % 3}`; this.S.hurt(b, 7 + 4 * h.lv, fx(a) * 2, fz(a) * 2, 0); } return true;
  }
  private stuck(sp: ShipSpec, h: HandS) { return sp.solids.some((o) => { if (h.y > o.y1 - 0.25 || h.y + 1.5 < o.y0) return false; const dx = h.x - o.x, dz = h.z - o.z; return o.hw === 0 ? hyp(dx, dz) < o.hd + 0.1 : Math.abs(dx * o.c - dz * o.s) < o.hw + 0.1 && Math.abs(dx * o.s + dz * o.c) < o.hd + 0.1; }); }
  /** They fire when it is a fight. Whales are left alone unless the captain hunts them, calm krakens always; and a ship in trouble does not annoy Gallowmaw any further. */
  private target(s: ShipS) { const S = this.S, f = this.hold ? null : S.mate.foe(s, 150, true), led = [...S.players.values()].some((p) => p.space === s.id && /^[ch]/.test(p.st)); return !f || (!led && (f.k === 'whale' || (f.k === 'maw' && hull(s) < 0.5))) || (f.k === 'arms' && S.calm) ? null : f; }
  private gunner(s: ShipS, sp: ShipSpec, h: HandS, j: Job, dt: number) {
    const S = this.S, i = h.n, q = postOn(sp, i), c = sp.cannons[i], taken = [...S.players.values()].some((p) => p.space === s.id && p.st === 'c' + i); if (taken) { if (this.at(sp, h, j, q.x - Math.sign(q.x) * 0.55, q.y, q.z + 1.05, dt)) { h.anim = 'cheer'; h.tool = ''; h.yaw = q.yaw; } return; }
    if (!this.at(sp, h, j, q.x, q.y, q.z, dt)) return; h.tool = ''; const f = this.target(s), base = c.side > 0 ? -Math.PI / 2 : Math.PI / 2; let r = 9; if (f) { const k = f.d / BALL_V; toWorld(s, c.x, c.y, c.z, V); r = wrapPi(yawTo(f.x + fx(f.yaw) * f.v * k - V.x, f.z + fz(f.yaw) * f.v * k - V.z) - s.yaw - base); }
    if (!f || Math.abs(r) > 0.95) { h.anim = 'idle'; h.yaw += wrapPi(q.yaw + Math.sin(S.env.t * 0.23 + i * 2) * 0.5 - h.yaw) * (1 - Math.exp(-3 * dt)); return; }
    h.anim = 'cannon'; h.yaw = base + clamp(r, -0.5, 0.5); if (j.cd > 0 || Math.abs(r) > 0.57 || f.d > 132 || s.cd[i] > 0) return; if (s.balls <= 8) { this.say(i, s.balls ? 'Only a few balls left. They are yours, Captain.' : 'Nothing left to fire!', 90); return; }
    j.cd = [7, 5, 3.8][h.lv - 1] * S.r.range(0.85, 1.15); this.say(i, f.k === 'ship' ? 'Enemy ship in range! Firing!' : 'Beast in range! Firing!', 120); toWorld(s, c.x, c.y, c.z, V); S.fire(s, i, r, lob(f.d, f.y - V.y) - s.roll * (c.side > 0 ? 1 : -1), [0.09, 0.05, 0.02][h.lv - 1] + f.d * 0.001);
  }
  private carpenter(s: ShipS, sp: ShipSpec, h: HandS, j: Job, dt: number) {
    const S = this.S, k = [1, 1.5, 2][h.lv - 1]; if (s.holes && s.planks > 0) { let b = -1, bd = 99; for (let i = 0; i < sp.holes.length; i++) if (s.holes & (1 << i)) { const q = sp.holes[i], d = hyp(q.x - h.x, q.z - h.z) + (S.mate.d.now === 'patch' && hyp(q.x - S.mate.d.x, q.z - S.mate.d.z) < 1.6 ? 50 : 0); if (d < bd) { bd = d; b = i; } } const q = sp.holes[b]; j.rest = 0; if (!this.at(sp, h, j, q.x - q.side * 0.85, sp.holdY, q.z, dt, 3.6)) { j.t = 0; return; } h.yaw = q.side > 0 ? -Math.PI / 2 : Math.PI / 2; h.anim = 'dig'; h.tool = 'plank'; j.t += dt * k; if (j.t > 5) { j.t = 0; if (h.lv < 3 || S.r.chance(0.5)) s.planks--; s.holes &= ~(1 << b); s.patched |= 1 << b; S.ev('sfx', 'hammer', s.x, 0, s.z); } return; }
    if (s.holes && !s.planks) this.say(CARP, 'No planks left, Captain. Wood would be nice. Any wood.', 60);
    if (s.water > 0.03) { j.rest = 0; if (!this.at(sp, h, j, -1.3, sp.holdY, sp.hatch.z0 - 0.7, dt, 3.6)) { j.t = 0; return; } h.anim = 'dig'; h.tool = 'bucket'; h.yaw = 0; j.t += dt * k; if (j.t > 1.6) { j.t = 0; s.water = Math.max(0, s.water - 0.05); S.ev('sfx', 'bail', s.x, 0, s.z); } return; }
    if (j.rest < 3) { h.anim = 'idle'; h.tool = ''; return; } const q = postOn(sp, CARP); if (this.at(sp, h, j, q.x, q.y, q.z, dt)) { h.yaw = q.yaw; h.anim = 'idle'; h.tool = ''; }
  }
  private hand(s: ShipS, sp: ShipSpec, h: HandS, j: Job, dt: number) {
    const q = postOn(sp, h.n); if (!this.at(sp, h, j, q.x, q.y, q.z, dt)) return; h.yaw += wrapPi(q.yaw - h.yaw) * (1 - Math.exp(-5 * dt)); h.tool = '';
    if (h.n === RIG) h.anim = Math.abs(s.sail - s.sailT) > 0.04 ? 'hoist' : 'idle'; else if (h.n === PURSER) { h.anim = 'tally'; h.tool = 'ledger'; } else { h.anim = 'idle'; if (h.lv > 1 && s.food < 10 && (j.t += dt) > 80) { j.t = 0; s.food++; } }
  }
  /** For those who sail along: everything that can be seen, packed small. */
  static pack(L: HandS[]) { return L.map((h) => [h.n, h.lv, r2(h.x), r2(h.y), r2(h.z), r2(h.yaw), h.anim, r2(h.sp), h.tool]); }
  static unpack(a: unknown, L: HandS[], k: number) { if (!Array.isArray(a)) return; for (let i = L.length - 1; i >= 0; i--) if (!a.some((q) => q[0] === L[i].n)) L.splice(i, 1); for (const q of a) { if (!CREW[q[0]]) continue; let h = L.find((o) => o.n === q[0]); if (!h) { h = { n: q[0], lv: 1, x: q[2], y: q[3], z: q[4], yaw: q[5], anim: 'idle', sp: 0, tool: '' }; L.push(h); } h.lv = q[1]; h.x += (q[2] - h.x) * k; h.y += (q[3] - h.y) * k; h.z += (q[4] - h.z) * k; h.yaw += wrapPi(q[5] - h.yaw) * k; h.anim = q[6]; h.sp = q[7]; h.tool = q[8]; } }
}
