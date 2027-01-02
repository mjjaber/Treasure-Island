import * as THREE from 'three';
import { clamp, damp, fx, fz, hyp, wrapPi, yawTo } from '../core/math';
import { LINES } from '../world/jonah';
import { type Island, islands, nearestIsland } from '../world/world';
import { stormAt, waveHeight } from '../world/waves';
import { halfW, type ShipSpec } from '../world/shipspec';
import { num, place, text } from './door';
import { clear, course, open } from './nav';
import { BALL_V, lob, toLocal, toWorld } from './shipmath';
import type { Sim } from './sim';
import { type Act, hull, type PlayerS, type ShipS, spec } from './types';
import { LOOT } from '../render/items';

/** What he has been told to do. 'auto': whatever is needed most, which is also what he does while a player steers. */
export type Job = 'helm' | 'auto' | 'guns' | 'patch' | 'watch';
const JOBS: Job[] = ['helm', 'auto', 'guns', 'patch', 'watch'];
/** How he handles the ship: 'go' to a place, 'clear' shot, 'run' away, 'hold' her steady, '' lie still. */
type Way = '' | 'go' | 'clear' | 'run' | 'hold';
/** What everybody can see of him. */
export interface MateS { on: boolean; space: number; x: number; y: number; z: number; yaw: number; anim: string; sp: number; tool: string; job: Job; /** what he is doing right now */ now: string; way: Way; goal: string; /** who asked for it */ by: number; /** goes home after the next landfall */ out: boolean; }
export const noMate = (): MateS => ({ on: false, space: 0, x: 0, y: -99, z: 0, yaw: 0, anim: 'lean', sp: 0, tool: '', job: 'helm', now: '', way: '', goal: '', by: 0, out: false });
interface Foe { x: number; z: number; y: number; d: number; k: string; v: number; yaw: number; /** worth turning the guns on */ big: boolean; }
interface Leg { x: number; y: number; z: number; /** on the ship, in her own measure */ aboard: boolean; k: 'walk' | 'hop' | 'swim'; }
const V = new THREE.Vector3(), W = new THREE.Vector3(), near = (a: number, b: number, r: number) => Math.abs(a - b) < r;
const DOCKED = 7;

/** Where a ship lies at a pier, with her bow to the sea. */
export function berthOf(h: Island, sp: ShipSpec) { const D = h.dock, off = 7 + sp.B / 2 + 0.85, d = D.len - 1.5 + sp.gateZ; return { x: D.x + D.dx * d - D.dz * off, z: D.z + D.dz * d + D.dx * off, yaw: D.yaw }; }
/** The lamp post he leans on. */
export function postOf(h: Island) { const D = h.dock, a = D.len - 3.42, s = 6.2; return { x: D.x + D.dx * a - D.dz * s, y: D.y, z: D.z + D.dz * a + D.dx * s, yaw: yawTo(-D.dx, -D.dz) }; }
/** A place seen from the ship, in a sailor's words. */
export function bearing(s: ShipS, x: number, z: number) { const a = wrapPi(yawTo(x - s.x, z - s.z) - s.yaw), q = Math.abs(a), side = a > 0 ? 'port' : 'starboard'; return q < 0.3 ? 'dead ahead' : q < 1.1 ? `off the ${side} bow` : q < 2.1 ? `to ${side}` : q < 2.8 ? `off the ${side} quarter` : 'right behind us'; }

/**
 * The co-captain. He waits by the ship until somebody asks him along. Aboard, he steers wherever he is told, keeps clear of
 * land and weather, and gives up the wheel the moment a player wants it; then he mans a gun, patches or keeps a lookout.
 */
export class Mate {
  d: MateS = noMate(); private isl = 0; private legs: Leg[] = []; private hop = 0; private hx = 0; private hy = 0; private hz = 0;
  private tx = 0; private tz = 0; private path: { x: number; z: number }[] = []; private planT = 0; private stuck = 0; private berth = -1; private bt = 0; private thru = 0; private hunt = false; private back = false; /** kept while somebody else steers, or while he has better things to do */ private held: { way: Way; goal: string } | null = null;
  private was = false; private handT = 0; private lone = 0; private calm = 99; private runT = 0; private side = 1; private workT = 0; private gun = -1; private gunT = 0; private mending = false; private lookT = 0; private told: Record<string, number> = {}; private seen: number[] = []; private hullWas = 1; private holesWas = 0; private from = 0;
  constructor(private S: Sim) { this.stand(islands[0]); }

  // ───────────── talking ─────────────
  /** Says something, unless he has just said the like. */
  say(k: string, fill = '', rest = 6) { const t = this.S.env.t; if ((this.told[k] ?? -1) > t) return; this.told[k] = t + rest; const L = LINES[k]; this.S.ev('mate', k, this.S.r.pick(L).replace(/^\{d\}/, fill.replace(/^./, (c) => c.toUpperCase())).replace('{x}', fill).replace('{d}', fill).replace(/([!.?]) ([a-z])/g, (_, a: string, b: string) => `${a} ${b.toUpperCase()}`)); }

  // ───────────── orders ─────────────
  /** ['mate', order, ...]. True if it was one for him. */
  act(p: PlayerS, a: Act): boolean {
    if (a[0] !== 'mate') return false; const d = this.d, S = this.S, s = S.mine, k = String(a[1]);
    if (k === 'hire') { if (d.on || p.dead) return true; const w = S.place(p); if (!d.space && hyp(w.x - d.x, w.z - d.z) > 9) return true; d.on = true; d.out = false; d.job = 'helm'; d.way = ''; d.goal = ''; d.by = p.id; this.held = null; this.mending = false; this.say('hired', '', 0); return true; }
    if (!d.on) return true;
    if (k === 'leave') { this.still(); this.held = null; d.on = false; d.out = true; this.legs = []; this.say(s && d.space && !this.pier(s) ? 'later' : 'bye', '', 0); return true; }
    if (!s || s.sink || (p.space !== s.id && k !== 'job')) return true;
    const order = (way: Way, goal = '') => { d.way = way; d.goal = goal; d.by = p.id; d.job = 'helm'; this.held = null; this.mending = false; this.path = []; this.berth = -1; this.thru = 0; this.lone = 0; this.back = false; this.runT = 0; };
    switch (k) {
      case 'go': { // x, z, name, 1: only the place has moved
        const x = place(a[2]), z = place(a[3]), name = text(a[4], 40, 'The sea'); if (num(a[5])) { if (d.way !== 'go' || d.by !== p.id || d.goal !== name) return true; if (hyp(x - this.tx, z - this.tz) < 4) return true; this.tx = x; this.tz = z; this.thru = 0; if (!clear(s.x, s.z, x, z)) this.path = []; else this.path = [{ x, z }]; return true; }
        this.hunt = S.voyage?.kind === 'hunt' && !S.voyage.done && hyp(x - S.voyage.x, z - S.voyage.z) < 30; const v = S.voyage; order('go', name); this.tx = x; this.tz = z; if (v?.kind === 'xmap' && !v.done) { const q = v.pts.find((i) => !i.done); if (q && hyp(v.x - x, v.z - z) < 30) { this.tx = q.x; this.tz = q.z; } }
        if (this.home() && this.pier(s) && nearestIsland(s.x, s.z, (i) => i.type === 'haven') === this.port() && s.v < 1) { d.way = ''; this.say('here', '', 0); return true; }
        if (!this.hunt && !this.home() && hyp(s.x - this.tx, s.z - this.tz) < 16) { d.way = ''; this.say('here', '', 0); return true; } if (!this.plan(s)) { d.way = ''; this.say('nowhere', '', 0); return true; } this.say('off', name, 0); if (stormAt(s.x, s.z) < 0.1 && this.weather()) this.say('storm', '', 300); return true;
      }
      case 'clear': if (!this.foe(s, 300)) { this.say('nofoe', '', 0); return true; } this.keep(); { const h = this.held; order('clear'); this.held = h; } this.say('clear', '', 0); return true;
      case 'run': { this.keep(); const h = this.held; order('run'); this.held = h; this.say('run', '', 0); return true; }
      case 'stop': order(''); this.still(); this.say('stop', '', 0); return true;
      case 'hold': order('hold'); this.say('steady', '', 0); return true;
      case 'job': { const j = String(a[2]) as Job; if (!JOBS.includes(j)) return true; if (d.job === 'helm' && j !== 'helm') { this.keep(); if (d.way && !this.manned(s)) s.sailT = Math.min(s.sailT, 0.35); } d.job = j; this.legs = []; this.workT = 0; this.gun = -1; this.mending = false; if (j === 'helm') { if (this.held && !d.way) { d.way = this.held.way; d.goal = this.held.goal; this.path = []; } this.held = null; this.say('mine', '', 2); } else { d.way = ''; if (j !== 'auto') this.say(j, '', 2); else this.say('yours', '', 2); } return true; }
    }
    return true;
  }
  /** Remembers where we were going. */
  private keep() { if (this.d.way === 'go' || this.d.way === 'hold') this.held = { way: this.d.way, goal: this.d.goal }; }
  private still() { const s = this.S.mine; this.berth = -1; if (s && this.d.space === s.id && !this.manned(s)) { s.wheel = 0; s.sailT = 0; if (s.anchor < 0.5) this.drop(s); } this.d.way = ''; this.d.goal = ''; }
  private drop(s: ShipS) { if (!s.anchorDown) { s.anchorDown = true; this.S.ev('sfx', 'anchor', s.x, 0, s.z); } }
  /** Is a player at the wheel? */
  private manned(s: ShipS) { return [...this.S.players.values()].some((p) => !p.dead && p.space === s.id && p.st === 'helm'); }

  // ───────────── every step ─────────────
  step(dt: number) {
    const S = this.S, d = this.d, s = S.mine, t = S.env.t; if (t - this.from > 1 || t < this.from) { this.from = t; if (!d.space) this.ashore(s); }
    if (d.space && (!s || s.id !== d.space || s.sink > 0.12)) { if (d.on) this.say('sunk', '', 60); this.stand(s && !s.sink ? nearestIsland(s.x, s.z, (i) => i.type === 'haven') : islands[S.havenId] ?? islands[0]); d.way = ''; d.goal = ''; this.held = null; d.job = 'helm'; return; }
    d.sp = 0; if (this.legs.length) this.walk(dt, s); if (!d.space) { if (!this.legs.length) { d.anim = 'lean'; d.tool = ''; d.now = ''; if (d.on && s && !s.sink && this.reach(s)) this.board(s); } return; }
    if (!s) return; if (!d.on) { if (!this.legs.length) { if (this.pier(s) && Math.abs(s.v) < 1) this.leave(s); else this.task(s, 'watch', dt); } return; }
    // whoever wants the wheel gets it at once
    const man = this.manned(s); if (man !== this.was) { this.was = man; if (man) { if (d.job === 'helm') { if (d.way === 'go' && this.berth < 0) this.keep(); else this.held = null; d.way = ''; d.goal = ''; this.berth = -1; this.mending = false; this.legs = []; this.gun = -1; this.say('yours', '', 3); this.sidestep(s); } } else { this.handT = 1.6; if (s.anchorDown || s.anchor > 0.5) this.held = null; else if (!this.held && s.v > 1 && d.job === 'helm') this.held = { way: 'hold', goal: '' }; } } this.handT -= dt;
    this.report(s, dt); const foe = this.foe(s, 190); this.calm = foe ? 0 : this.calm + dt;
    // never off without the crew
    const crew = [...S.players.values()].some((p) => p.space === s.id); this.lone = crew ? 0 : this.lone + dt; if (this.lone > 3 && !this.back && !man && (d.way || s.v > 1.5)) { this.back = true; s.wheel = 0; s.sailT = 0; this.drop(s); this.berth = -1; this.keep(); d.way = ''; this.say('wait', '', 20); } if (this.back && crew) { this.back = false; if (this.held && d.job === 'helm' && !man) { d.way = this.held.way; d.goal = this.held.goal; this.held = null; this.path = []; this.say('resume', '', 10); } }
    if (d.job === 'helm' && !man) { if (this.handT > 0) { if (!this.legs.length) this.idle(s); return; } this.helm(s, dt, foe); return; } this.task(s, d.job === 'helm' ? 'auto' : d.job, dt);
  }

  // ───────────── getting about ─────────────
  private stand(h: Island) { const q = postOf(h), d = this.d; this.isl = h.id; this.legs = []; Object.assign(d, { space: 0, x: q.x, y: q.y, z: q.z, yaw: q.yaw, anim: 'lean', sp: 0, tool: '', now: '' }); this.was = false; this.berth = -1; this.mending = false; this.back = false; }
  /** On land: somebody to greet, or another pier to wait on. Nobody ever sees him travel. */
  private ashore(s: ShipS | undefined) {
    const S = this.S, d = this.d; if (this.legs.length) return; const P = S.alive().map((p) => { const o = S.wpos(p, V); return { x: o.x, y: o.y, z: o.z }; }), by = P.some((w) => hyp(w.x - d.x, w.z - d.z) < 130); if (!d.on && P.some((w) => hyp(w.x - d.x, w.z - d.z) < 8 && near(w.y, d.y, 3))) this.say(d.out ? 'again' : 'hail', '', 90);
    if (by || !s || s.sink) return; const h = nearestIsland(s.x, s.z, (i) => i.type === 'haven'); if (h.id !== this.isl && hyp(h.x - s.x, h.z - s.z) < 330 && !P.some((w) => hyp(w.x - h.dock.x, w.z - h.dock.z) < 60)) this.stand(h);
  }
  /** The ship lies at this pier, or next to it. */
  private pier(s: ShipS) { const D = nearestIsland(s.x, s.z, (i) => i.type === 'haven').dock; return hyp(s.x - D.x - D.dx * (D.len - 3), s.z - D.z - D.dz * (D.len - 3)) < 48; }
  private reach(s: ShipS) { const D = islands[this.isl].dock; return Math.abs(s.v) < 1.5 && hyp(s.x - D.x - D.dx * (D.len - 3), s.z - D.z - D.dz * (D.len - 3)) < 75; }
  private gate(s: ShipS, x: number, z: number) { const sp = spec(s); toLocal(s, x, 1.5, z, V); const a = V.x < 0 ? -1 : 1; return { x: a * (halfW(sp, sp.gateZ) - 0.75), y: sp.deckY, z: sp.gateZ, aboard: true }; }
  /** Edge of the pier that is closest to the gate. */
  private edge(s: ShipS) { const D = islands[this.isl].dock, g = this.gate(s, this.d.space ? D.x + D.dx * (D.len - 3) : this.d.x, this.d.space ? D.z + D.dz * (D.len - 3) : this.d.z); toWorld(s, g.x, g.y, g.z, W); const rx = W.x - D.x, rz = W.z - D.z, a = clamp(rx * D.dx + rz * D.dz, D.len - 5.6, D.len - 0.4), o = clamp(-rx * D.dz + rz * D.dx, -6.6, 6.6); return { x: D.x + D.dx * a - D.dz * o, y: D.y, z: D.z + D.dz * a + D.dx * o, gap: hyp(D.x + D.dx * a - D.dz * o - W.x, D.z + D.dz * a + D.dx * o - W.z), g }; }
  private board(s: ShipS) { const e = this.edge(s); this.legs = [{ x: e.x, y: e.y, z: e.z, aboard: false, k: 'walk' }]; if (e.gap > DOCKED) { toWorld(s, e.g.x * 1.9, 0, e.g.z, W); this.legs.push({ x: W.x, y: 0, z: W.z, aboard: false, k: 'swim' }); } this.legs.push({ ...e.g, k: 'hop' }); this.hop = 0; }
  private leave(s: ShipS) { const d = this.d; this.isl = nearestIsland(s.x, s.z, (i) => i.type === 'haven').id; const e = this.edge(s), q = postOf(islands[this.isl]); this.route(s, e.g.x, e.g.y, e.g.z); if (e.gap > DOCKED) { toWorld(s, e.g.x * 1.9, 0, e.g.z, W); this.legs.push({ x: W.x, y: 0, z: W.z, aboard: false, k: 'hop' }, { x: e.x, y: 0, z: e.z, aboard: false, k: 'swim' }); } this.legs.push({ x: e.x, y: e.y, z: e.z, aboard: false, k: 'hop' }, { x: q.x, y: q.y, z: q.z, aboard: false, k: 'walk' }); this.hop = 0; d.now = ''; }
  /** Walks to a place on the ship: down the steps of the quarterdeck, along the free side, down the hatch. */
  private route(s: ShipS, x: number, y: number, z: number) {
    const sp = spec(s), d = this.d, L: Leg[] = [], lv = (v: number) => (v > (sp.qdY + sp.deckY) / 2 ? 2 : v > (sp.deckY + sp.holdY) / 2 ? 1 : 0); let at = lv(d.y); const to = lv(y), a = (Math.abs(x) > 0.3 ? x : d.x) < 0 ? -1 : 1, qs = Math.ceil((sp.qdY - sp.deckY) / 0.34), add = (px: number, py: number, pz: number) => L.push({ x: px, y: py, z: pz, aboard: true, k: 'walk' });
    const top = () => add(a * 1.9, sp.qdY, sp.zq + 0.5), foot = () => add(a * 1.9, sp.deckY, sp.zq - 0.34 * (qs - 1) - 0.3), hatch = () => add(0, sp.deckY, sp.hatch.z1 + 0.25), hold = () => add(0, sp.holdY, sp.hatch.z0 - 0.35);
    if (at === 2 && to < 2) { top(); foot(); at = 1; } else if (at === 0 && to > 0) { add(a * 1.25, sp.holdY, sp.hatch.z0 - 0.35); hold(); hatch(); at = 1; }
    if (at === 1 && to === 2) { add(a * 1.3, sp.deckY, sp.zq - 1.6); foot(); top(); } else if (at === 1 && to === 0) { add(a * 1.3, sp.deckY, sp.hatch.z1 + 0.25); hatch(); hold(); }
    if (to < 2) { const px = L.length ? L[L.length - 1].z : d.z, py = to ? sp.deckY : sp.holdY; if (Math.abs(px - z) > 1.2) { add(a * 1.3, py, px); add(a * 1.3, py, z); } } add(x, y, z); this.legs = L;
  }
  private walk(dt: number, s: ShipS | undefined) {
    const d = this.d, g = this.legs[0], S = this.S; d.tool = ''; if (g.aboard && (!s || (d.space && d.space !== s.id))) { this.legs = []; return; }
    if (g.k === 'hop') {
      if (!this.hop) { if (d.space) toWorld(s!, d.x, d.y, d.z, V); else V.set(d.x, d.y, d.z); this.hx = V.x; this.hy = V.y; this.hz = V.z; d.space = 0; } if (g.aboard) toWorld(s!, g.x, g.y, g.z, W); else W.set(g.x, g.k === 'hop' && g.y === 0 ? waveHeight(g.x, g.z, S.env.t) - 0.9 : g.y, g.z); const far = Math.hypot(W.x - this.hx, W.z - this.hz), T = 0.55 + far * 0.05; this.hop = Math.min(1, this.hop + dt / T); const k = this.hop; d.x = this.hx + (W.x - this.hx) * k; d.z = this.hz + (W.z - this.hz) * k; d.y = this.hy + (W.y - this.hy) * k + Math.sin(k * Math.PI) * (0.55 + Math.max(0, W.y - this.hy) * 0.25); d.anim = 'air'; if (far > 0.3) d.yaw = yawTo(W.x - this.hx, W.z - this.hz);
      if (k >= 1) { this.hop = 0; this.legs.shift(); if (g.aboard) { d.space = s!.id; d.x = g.x; d.y = g.y; d.z = g.z; d.yaw = wrapPi(d.yaw - s!.yaw); S.ev('sfx', 'stepwood', W.x, W.y, W.z); if (d.on) this.say('aboard', '', 30); } else if (!g.y) S.ev('sfx', 'splash', W.x, W.y, W.z); } return;
    }
    const swim = g.k === 'swim', dx = g.x - d.x, dz = g.z - d.z, l = hyp(dx, dz), v = swim ? 2.3 : this.calm < 4 ? 4.6 : d.space || this.legs.length > 1 ? 3.1 : 2, m = Math.min(l, v * dt); if (l > 0.02) { const want = yawTo(dx, dz); d.yaw += wrapPi(want - d.yaw) * (1 - Math.exp(-10 * dt)); } if (l < 0.05 + m) { d.x = g.x; d.z = g.z; d.y = swim ? d.y : g.y; this.legs.shift(); if (!this.legs.length && !d.space) { d.yaw = postOf(islands[this.isl]).yaw; d.out = true; } return; }
    d.y = swim ? waveHeight(d.x, d.z, S.env.t) - 0.95 : d.y + ((g.y - d.y) * m) / l; d.x += (dx / l) * m; d.z += (dz / l) * m; d.sp = v; d.anim = swim ? 'swim' : 'walk';
  }
  private idle(s: ShipS) { const sp = spec(s), d = this.d, st = sp.wheel.z + 0.85; if (hyp(d.x - 0, d.z - st) > 1.9 || Math.abs(d.y - sp.qdY) > 0.5) { this.route(s, 1.35, sp.qdY, st - 0.1); return; } d.anim = 'idle'; }
  private sidestep(s: ShipS) { const sp = spec(s), d = this.d; if (hyp(d.x, d.z - sp.wheel.z - 0.85) < 1.1 && d.y > sp.deckY + 0.5) this.legs = [{ x: d.x < 0 ? -1.35 : 1.35, y: sp.qdY, z: sp.wheel.z + 0.75, aboard: true, k: 'walk' }]; }
  /** On the spot, or on the way there. */
  private at(s: ShipS, x: number, y: number, z: number, r = 0.25) { const d = this.d; if (hyp(d.x - x, d.z - z) < r && Math.abs(d.y - y) < 0.4) return true; const e = this.legs[this.legs.length - 1]; if (!e || hyp(e.x - x, e.z - z) > 0.3 || Math.abs(e.y - y) > 0.3) this.route(s, x, y, z); return false; }

  // ───────────── who is out there ─────────────
  private foe(s: ShipS, R: number, big = false): Foe | null {
    const L: Foe[] = [], put = (x: number, y: number, z: number, k: string, b: boolean, v = 0, yaw = 0) => { const d = hyp(x - s.x, z - s.z); if (d < R) L.push({ x, y, z, d, k, v, yaw, big: b }); }; for (const q of this.S.ships) if (q.team && !q.sink) put(q.x, 0.6, q.z, 'ship', true, q.v, q.yaw);
    for (const m of this.S.mobs) { if (m.hp <= 0) continue; if (m.type === 'm' && m.st !== 'bye') put(m.x, 0.5, m.z, 'maw', true); else if (m.type === 'w' && !['friend', 'bye', 'dead', 'yield'].includes(m.st)) put(m.x, 1, m.z, 'whale', true); else if ((m.type === 'k' || (m.type === 't' && m.st !== 'sink')) && !this.S.tales.soup.friend) put(m.x, 2.5, m.z, 'arms', true); } const Q = big ? L.filter((f) => f.big) : L; return Q.length ? Q.reduce((a, b) => (b.d < a.d ? b : a)) : null;
  }
  /** What a sailor would shout about. */
  private report(s: ShipS, dt: number) {
    this.lookT -= dt; if (this.lookT > 0) return; this.lookT = 0.7; const S = this.S, watch = this.d.now === 'watch', f = this.foe(s, watch ? 330 : 210); if (f) this.say(f.k, bearing(s, f.x, f.z), 75); if (S.mobs.some((m) => m.type === 'd' && m.space === s.id && m.hp > 0)) this.say('board', '', 60);
    let n = 0; for (let h = s.holes; h; h &= h - 1) n++; if (n > this.holesWas && this.d.now !== 'patch') this.say('holed', '', 40); this.holesWas = n; const H = hull(s); if (H < 0.5 && this.hullWas >= 0.5) this.say('half', '', 40); this.hullWas = H;
    for (const i of S.items) { if (!i.fl || i.holder || !LOOT[i.k]?.value || this.seen.includes(i.id) || hyp(i.x - s.x, i.z - s.z) > (watch ? 190 : 80)) continue; this.seen.push(i.id); if (this.seen.length > 60) this.seen.splice(0, 20); this.say('loot', bearing(s, i.x, i.z), 45); }
  }

  // ───────────── at the wheel ─────────────
  private weather() { const e = this.S.env; return e.storm > 0.25 ? { x: e.sx, z: e.sz, r: 290 } : null; }
  private port() { const h = nearestIsland(this.tx, this.tz, (i) => i.type === 'haven'), D = h.dock; return hyp(h.x - this.tx, h.z - this.tz) < h.r + 25 || hyp(D.x + D.dx * D.len - this.tx, D.z + D.dz * D.len - this.tz) < 40 ? h : null; }
  /** Are we bound for a pier? Nothing that floats or hunts is a pier. */
  private home() { return !this.hunt && !!this.port(); }
  /** The spot off the pier from which he backs her in. */
  private roads(h: Island, s: ShipS) { const b = berthOf(h, spec(s)), D = h.dock; return { x: b.x + D.dx * 44, z: b.z + D.dz * 44 }; }
  private plan(s: ShipS): boolean {
    const h = this.home() ? this.port()! : null, to = h ? this.roads(h, s) : { x: this.tx, z: this.tz }, w = this.weather(), bad = w && hyp(to.x - w.x, to.z - w.z) > w.r ? w : null; let at = { x: s.x, z: s.z }; const first: { x: number; z: number }[] = [], n = nearestIsland(s.x, s.z, (i) => i.type === 'haven'), b = berthOf(n, spec(s)); if (hyp(b.x - s.x, b.z - s.z) < 34) { at = this.roads(n, s); first.push(at); }
    const L = course(at, to, bad); if (!L) return false; this.path = [...first, ...L.slice(hyp(L[0].x - at.x, L[0].z - at.z) < 22 && L.length > 1 ? 1 : 0)]; this.planT = 25; this.stuck = 0; return true;
  }
  /** Turns a wish into something that does not end on a beach. */
  private safe(s: ShipS, want: number, far = 85) { for (let k = 0; k < 9; k++) for (const g of k ? [1, -1] : [1]) { const a = want + g * k * 0.35; if (clear(s.x, s.z, s.x + fx(a) * far, s.z + fz(a) * far, 16)) return a; } return want; }
  private turn(s: ShipS, want: number, dt: number) { const e = wrapPi(want - s.yaw); s.wheel = damp(s.wheel, clamp(-e * 2 + s.yr * 1.6, -1, 1), 3.2, dt); return Math.abs(e); }
  private helm(s: ShipS, dt: number, foe: Foe | null) {
    const S = this.S, d = this.d, sp = spec(s); d.now = 'helm';
    // a few planks, when nobody is shooting
    if (!this.mending && this.calm > 8 && s.planks > 0 && (s.holes || s.water > 0.2) && !this.below(s) && this.berth < 0 && d.way !== 'run') { this.mending = true; this.say('mend', '', 30); } if (this.mending) { if (foe || (!s.holes && s.water < 0.04) || (s.holes && !s.planks && s.water < 0.1)) { this.mending = false; this.legs = []; if (!foe) this.say('mended', '', 20); } else { s.wheel = damp(s.wheel, 0, 2, dt); s.sailT = 0; this.mend(s, dt); d.now = 'patch'; return; } }
    if (!this.at(s, 0, sp.qdY, sp.wheel.z + 0.85, 0.12)) { if (d.way && hyp(d.x, d.z - sp.wheel.z) > 3) s.wheel = damp(s.wheel, 0, 2, dt); if (!d.way || Math.abs(d.y - sp.qdY) > 0.4) return; } else { d.yaw = damp(d.yaw, 0, 8, dt); d.anim = 'helm'; d.sp = 0; d.tool = ''; }
    if (s.held > 0) return; const sails = [...S.players.values()].some((p) => p.space === s.id && p.st === 'sails'), sail = (v: number) => { if (!sails) s.sailT = clamp(v, 0, 1); }; if (this.berth >= 0) { this.warp(s, dt); return; }
    if (!d.way && this.held && !this.back) { d.way = this.held.way; d.goal = this.held.goal; this.held = null; this.path = []; this.say('mine', '', 5); }
    if (!d.way) { s.wheel = damp(s.wheel, 0, 2, dt); return; } s.auto = true;
    if (s.v < 3.4 && d.way !== 'hold' && this.swing(s, foe, dt)) return;
    if (s.anchor > 0) { s.anchorDown = false; const was = s.anchor; s.anchor = Math.max(0, s.anchor - dt * (foe ? 0.34 : 0.24)); if (Math.floor(was * 9) !== Math.floor(s.anchor * 9)) S.ev('sfx', s.anchor ? 'crank' : 'aweigh', s.x, 0, s.z); sail(s.anchor < 0.4 ? 0.5 : 0); if (s.anchor > 0) return; }
    if (d.way === 'hold') { const ahead = clear(s.x, s.z, s.x + fx(s.yaw) * 120, s.z + fz(s.yaw) * 120, 10); s.wheel = damp(s.wheel, 0, 2, dt); if (!ahead) { this.say('land', '', 20); this.still(); } return; }
    if (d.way === 'run') { this.runT += dt; const f = foe ?? this.foe(s, 260); if (!f || f.d > 235 || this.runT > 75) { if (this.runT > 4 || !f) { this.say(f ? 'steady' : 'lost', '', 5); d.way = this.held?.way ?? 'hold'; d.goal = this.held?.goal ?? ''; this.held = null; this.path = []; this.runT = 0; return; } } if (f) { const e = this.turn(s, this.safe(s, yawTo(s.x - f.x, s.z - f.z)), dt); sail(e > 1.4 ? 0.6 : 1); } else sail(1); return; }
    if (d.way === 'clear' || (this.hunt && foe?.k === 'ship' && foe.d < 120)) { const f = foe ?? this.foe(s, 330); if (!f) { if (d.way === 'go') return; this.say('lost', '', 5); d.way = this.held?.way ?? 'hold'; d.goal = this.held?.goal ?? ''; this.held = null; this.path = []; return; } if (d.way === 'go') this.say('clear', '', 60); this.broadside(s, f, dt, sail); return; }
    this.follow(s, dt, sail);
  }
  /** Keeps whatever it is off one side, at a distance the guns like. */
  private broadside(s: ShipS, f: Foe, dt: number, sail: (v: number) => void) {
    const b = yawTo(f.x - s.x, f.z - s.z); if (f.d > 95) { const e = this.turn(s, this.safe(s, yawTo(f.x + fx(f.yaw) * f.v * 4 - s.x, f.z + fz(f.yaw) * f.v * 4 - s.z)), dt); sail(e > 1 ? 0.5 : 1); return; }
    const a = wrapPi(b + Math.PI / 2 - s.yaw), c = wrapPi(b - Math.PI / 2 - s.yaw); if (Math.abs(Math.abs(a) - Math.abs(c)) > 0.5) this.side = Math.abs(a) < Math.abs(c) ? 1 : -1; const pull = clamp((f.d - 46) / 50, -0.6, 0.6); this.turn(s, this.safe(s, b + this.side * (Math.PI / 2 - pull), 60), dt); sail(f.k === 'ship' ? clamp(0.25 + f.v / spec(s).maxV, 0.3, 0.75) : 0.35);
  }
  /** Lying with her bow to a beach she would run up on it before she turns: pull her round on the anchor first. */
  private swing(s: ShipS, foe: Foe | null, dt: number) {
    let want: number; if (this.d.way === 'go' && !this.hunt) { if (!this.path.length && !this.plan(s)) return false; const q = this.path[0]; want = yawTo(q.x - s.x, q.z - s.z); } else if (foe) want = this.safe(s, yawTo(s.x - foe.x, s.z - foe.z)); else return false;
    const e = wrapPi(want - s.yaw), free = (() => { let a = s.yaw, x = s.x, z = s.z, v = Math.max(0, s.v); const turn = spec(s).turn * 0.75; for (let t = 0; t < 16; t++) { v = Math.min(6.5, v + 0.6); a += clamp(wrapPi(want - a), -turn, turn) * (0.14 + 0.86 * Math.min(1, v / 5.5)); x += fx(a) * v; z += fz(a) * v; if (t > 2 && !open(x + fx(a) * 11, z + fz(a) * 11)) return false; } return true; })(); if (Math.abs(e) < 0.2 || (free && Math.abs(this.spin) < 0.02)) { this.spin = 0; return false; }
    this.spin = damp(this.spin, clamp(e, -0.32, 0.32), 1.5, dt); s.yaw = wrapPi(s.yaw + this.spin * dt); s.wheel = damp(s.wheel, clamp(-e, -1, 1), 2, dt); s.sailT = 0; s.v = damp(s.v, 0, 0.7, dt); return true;
  } private spin = 0;
  private follow(s: ShipS, dt: number, sail: (v: number) => void) {
    const S = this.S, d = this.d; this.planT -= dt; if (!this.path.length || (this.planT <= 0 && this.weather())) if (!this.plan(s)) { this.say('nowhere', '', 10); this.still(); return; }
    while (this.path.length > 1 && (hyp(this.path[0].x - s.x, this.path[0].z - s.z) < 15 || clear(s.x, s.z, this.path[1].x, this.path[1].z, 4))) this.path.shift(); const q = this.path[0]; let left = hyp(q.x - s.x, q.z - s.z); const near1 = left; for (let i = 1; i < this.path.length; i++) left += hyp(this.path[i].x - this.path[i - 1].x, this.path[i].z - this.path[i - 1].z);
    const race = S.voyage?.kind === 'race' && !S.voyage.done && S.voyage.title === d.goal; if (this.path.length === 1 && left < (race ? 13 : s.v > 1 ? 16 : 22)) { if (race) { this.thru += dt; s.sailT = Math.max(s.sailT, 0.5); if (this.thru > 5) this.still(); return; } const h = this.home() ? this.port() : null; if (h) { this.berth = h.id; this.bt = 0; this.say('berth', '', 5); return; } sail(0); this.drop(s); this.say('there', d.goal, 5); d.way = ''; d.goal = ''; return; }
    if (!clear(s.x, s.z, q.x, q.z, 18)) { this.stuck += dt; if (this.stuck > 2.5) { this.path = []; } } else this.stuck = s.v < 0.4 && s.sail > 0.3 ? this.stuck + dt : 0;
    let want = yawTo(q.x - s.x, q.z - s.z); if (near1 > 40) want = this.safe(s, want, Math.min(70, near1)); for (const o of S.ships) if (o !== s && !o.sink) { const x = o.x - s.x, z = o.z - s.z, r = hyp(x, z), a = wrapPi(yawTo(x, z) - s.yaw); if (r < 55 && Math.abs(a) < 0.7) want = this.safe(s, s.yaw - Math.sign(a || 1) * 0.9, 50); }
    const e = this.turn(s, want, dt), M = spec(s).maxV * 0.85, vmax = race ? 99 : Math.max(1.1, (left - 4) * 0.075), bend = e > 0.5 && near1 < 90 ? 0.28 : e > 1.1 ? 0.5 : 1; sail(Math.min(bend, vmax / M));
  }
  /** Backs her in to the pier: first round, with the bow to the sea, then astern along it. */
  private warp(s: ShipS, dt: number) {
    const h = islands[this.berth], b = berthOf(h, spec(s)), r = this.roads(h, s); s.sailT = 0; s.v = damp(s.v, 0, 1.2, dt); this.bt += dt; const e = wrapPi(b.yaw - s.yaw), dx = b.x - s.x, dz = b.z - s.z, l = hyp(dx, dz), D = h.dock, off = Math.abs(-dx * D.dz + dz * D.dx);
    s.yr = damp(s.yr, clamp(e * 0.9, -0.34, 0.34), 2, dt); s.yaw = wrapPi(s.yaw + s.yr * dt); s.wheel = damp(s.wheel, clamp(-e * 2, -1, 1), 2, dt); const go = (x: number, z: number, v: number) => { const a = x - s.x, c = z - s.z, q = hyp(a, c), m = Math.min(q, v * dt); if (q > 0.001) { s.x += (a / q) * m; s.z += (c / q) * m; } };
    if (Math.abs(e) > 0.12 || (off > 1.2 && l > 20)) go(r.x, r.z, Math.min(2.2, hyp(r.x - s.x, r.z - s.z) * 0.6)); else go(b.x, b.z, clamp(l * 0.34, 0.25, Math.min(4.6, 0.6 + this.bt * 0.4)));
    if ((l < 0.35 && Math.abs(e) < 0.03) || this.bt > 60) { this.berth = -1; s.yr = s.v = s.wheel = 0; s.anchor = Math.max(s.anchor, 0.7); this.drop(s); const g = this.d.goal; this.d.way = ''; this.d.goal = ''; this.say('there', /^(Home|home)/.test(g) || !g ? h.name : h.name, 5); }
  }

  // ───────────── away from the wheel ─────────────
  private below(s: ShipS) { return [...this.S.players.values()].some((p) => p.space === s.id && p.y < spec(s).deckY - 0.8); }
  private task(s: ShipS, j: Job, dt: number) {
    const f = this.foe(s, 150, true); if (j === 'auto') { const wet = (s.holes && s.planks) || s.water > 0.12; j = this.d.now === 'patch' && wet && hull(s) < 0.85 ? 'patch' : f && s.balls > 0 && hull(s) > 0.45 ? 'guns' : wet ? 'patch' : 'watch'; }
    if (this.d.now !== j) { this.d.now = j; this.workT = 0; this.gun = -1; } if (j === 'guns') this.shoot(s, f, dt); else if (j === 'patch' && (s.holes || s.water > 0.04)) this.mend(s, dt); else this.watch(s);
  }
  private watch(s: ShipS) { const sp = spec(s), d = this.d, z = -sp.L / 2 + (s.kind === 'brig' ? 3.4 : 2.9); if (!this.at(s, 0.42, sp.deckY, z)) return; const T = this.S.env.t; d.anim = Math.sin(T * 0.3) > -0.1 ? 'aim' : 'idle'; d.tool = d.anim === 'aim' ? 'spyglass' : ''; d.yaw += wrapPi(Math.sin(T * 0.17) * 0.9 - d.yaw) * 0.04; }
  /** One hole at a time, no faster than he has to. */
  private mend(s: ShipS, dt: number) {
    const sp = spec(s), d = this.d; let b = -1, bd = 99; if (s.planks > 0) for (let i = 0; i < sp.holes.length; i++) if (s.holes & (1 << i)) { const q = hyp(sp.holes[i].x - d.x, sp.holes[i].z - d.z); if (q < bd) { bd = q; b = i; } } else void 0; else if (s.holes) this.say('planks', '', 40);
    if (b >= 0) { const h = sp.holes[b]; if (!this.at(s, h.x - h.side * 0.85, sp.holdY, h.z)) { this.workT = 0; return; } d.yaw = h.side > 0 ? -Math.PI / 2 : Math.PI / 2; d.anim = 'dig'; d.tool = 'plank'; this.workT += dt; if (this.workT > 4.2) { this.workT = 0; s.planks--; s.holes &= ~(1 << b); s.patched |= 1 << b; this.S.ev('sfx', 'hammer', s.x, 0, s.z); } return; }
    if (s.water <= 0.03) { d.anim = 'idle'; return; } if (!this.at(s, 1.3, sp.holdY, sp.hatch.z0 - 0.7)) { this.workT = 0; return; } d.anim = 'dig'; d.tool = 'bucket'; d.yaw = 0; this.workT += dt; if (this.workT > 1.5) { this.workT = 0; s.water = Math.max(0, s.water - 0.05); this.S.ev('sfx', 'bail', s.x, 0, s.z); }
  }
  /** A fair shot with one eye: slower than a player who is good at it, and now and then he hits. */
  private shoot(s: ShipS, f: Foe | null, dt: number) {
    const S = this.S, sp = spec(s), d = this.d; this.gunT -= dt; if (!f) { const c = sp.stations.find((q) => q.type === 'cannon' && q.i === 0)!; if (this.at(s, c.x, c.y, c.z)) { d.anim = 'idle'; } return; } if (s.balls < 1) { this.say('balls', '', 30); d.anim = 'idle'; return; }
    const tof = f.d / BALL_V, x = f.x + fx(f.yaw) * f.v * tof, z = f.z + fz(f.yaw) * f.v * tof, rel = (i: number) => { const c = sp.cannons[i]; toWorld(s, c.x, c.y, c.z, V); return wrapPi(yawTo(x - V.x, z - V.z) - s.yaw - (c.side > 0 ? -Math.PI / 2 : Math.PI / 2)); }, free = (i: number) => ![...S.players.values()].some((p) => p.space === s.id && p.st === 'c' + i);
    let b = -1, bd = 0.6; for (let i = 0; i < sp.cannons.length; i++) { if (!free(i)) continue; const r = Math.abs(rel(i)) + (i === this.gun ? -0.15 : 0); if (r < bd) { bd = r; b = i; } } if (b < 0) { if (this.gun < 0) { let w = 9; for (let i = 0; i < sp.cannons.length; i++) if (free(i) && Math.abs(rel(i)) < w) { w = Math.abs(rel(i)); this.gun = i; } } this.say('turn', '', 22); } else this.gun = b; if (this.gun < 0) return;
    const c = sp.stations.find((q) => q.type === 'cannon' && q.i === this.gun)!; if (!this.at(s, c.x, c.y, c.z)) { this.gunT = Math.max(this.gunT, 0.8); return; } const r = rel(this.gun), base = sp.cannons[this.gun].side > 0 ? -Math.PI / 2 : Math.PI / 2; d.anim = 'cannon'; d.tool = ''; d.yaw = base + clamp(r, -0.5, 0.5);
    if (b < 0 || this.gunT > 0 || f.d > 135 || Math.abs(r) > 0.58 || s.cd[this.gun] > 0) return; this.gunT = S.r.range(3.2, 5); toWorld(s, c.x, sp.cannons[this.gun].y, c.z, V); S.fire(s, this.gun, r, lob(f.d, f.y - V.y) - s.roll * (sp.cannons[this.gun].side > 0 ? 1 : -1), 0.05 + f.d * 0.0011); const q = S.balls[S.balls.length - 1]; if (q?.ship === s.id) q.his = true;
  }
  /** News from the guns. */
  struck() { if (this.d.now === 'guns') this.say('hit', '', 25); }
  /** For those who join: everything that can be seen, packed small. */
  static pack(d: MateS) { const r = (v: number) => Math.round(v * 100) / 100; return [d.on ? 1 : 0, d.space, r(d.x), r(d.y), r(d.z), r(d.yaw), d.anim, r(d.sp), d.tool, d.job, d.now, d.way, d.goal, d.by]; }
  static unpack(a: unknown, d: MateS) { if (!Array.isArray(a)) return; d.on = !!a[0]; d.space = a[1]; d.anim = a[6]; d.sp = a[7]; d.tool = a[8]; d.job = a[9]; d.now = a[10]; d.way = a[11]; d.goal = a[12]; d.by = a[13]; }
}
