import * as THREE from 'three';
import { clamp, damp, dampAngle, fx, fz, hyp, sat, TAU, wrapPi, yawTo } from '../core/math';
import { Body, stepBody } from '../player/physics';
import { COIL } from '../world/layout';
import { beside } from '../world/legends';
import { waveHeight } from '../world/waves';
import { ground, islandAt } from '../world/world';
import { toLocal, toWorld } from './shipmath';
import type { Sim } from './sim';
import type { Mob, PlayerS, ShipS } from './types';
import { spec } from './types';

/** The strange ones (mob type 'v'); `v` is the number in this list. How they look: render/foes.ts. */
export const SNAP = 0, PINCER = 1, RAG = 2, WISP = 3, CAIRN = 4, LADY = 5, COILER = 6;
export interface FoeKind { name: string; hp: number; /** middle of the body above its feet, and how wide */ cy: number; r: number; boss?: boolean; /** where it lives */ lair?: [string, string, number]; night?: boolean; hello?: string; loot: string[]; }
export const FOES: FoeKind[] = [
  { name: 'Snapchest', hp: 75, cy: 0.5, r: 0.55, loot: ['chest1'] },
  { name: 'Old Pincer', hp: 460, cy: 1.5, r: 1.9, boss: true, lair: ['Marrow Beach', 'heart', 10], hello: 'It has lived in that wreck so long that it thinks it is a ship', loot: ['chest3', 'chest2', 'core', 'idol'] },
  { name: 'Ragwing', hp: 55, cy: 0.4, r: 1, loot: ['core'] },
  { name: 'Mournlight', hp: 26, cy: 0.5, r: 0.6, loot: [] },
  { name: 'Tom Cairn', hp: 560, cy: 2.1, r: 1.4, boss: true, lair: ['Old Molar', 'dial', 4], hello: 'The hill has stood up, and it is not in a good mood', loot: ['chest3', 'chest3', 'idol', 'chest2'] },
  { name: 'Lady Undertow', hp: 420, cy: 1.3, r: 0.7, boss: true, lair: ['The Three Widows', 'bells', 10], night: true, hello: 'She has been waiting on this shore for three hundred years', loot: ['chest4', 'chest2', 'bosscore'] },
  { name: 'The Long Cold', hp: 1100, cy: 0, r: 1.7, boss: true, hello: 'The water is folding itself around the ship', loot: ['chest4', 'chest3', 'chest3', 'idol', 'keg'] },
];
/** Length of the serpent in joints, and how far apart they are. */
export const JOINTS = 30, LINK = 1.55;
interface Shot { id: number; k: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; }
/** What is thrown: 0 boulders, 1 cold fire, 2 bubbles, 3 wailing lights. Pull, size of the burst, harm. */
export const SHOTS = [{ g: 14, r: 3, d: 26 }, { g: 7, r: 3.4, d: 22 }, { g: 0.6, r: 1.5, d: 12 }, { g: 0, r: 1.5, d: 16 }];
const V = new THREE.Vector3(), W = new THREE.Vector3(), lairs = new Map<number, { x: number; y: number; z: number } | null>();
export const lair = (v: number) => { let q = lairs.get(v); if (q === undefined) { const l = FOES[v].lair; lairs.set(v, (q = l ? beside(l[0], l[1], l[2]) : null)); } return q; };
/** They hit, and they can be caught on a blade. */
const STEEL = [SNAP, PINCER, RAG, LADY];

export class Foes {
  shots: Shot[] = []; /** seconds until a boss can be met again */ rest = new Map<number, number>(); /** the path of the serpent's head, newest first */ coil: number[] = []; private sid = 1; private t = 1; private baited = new Map<string, number>(); private body: Body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: false }; /** what it will do next, last one first: everything gets its turn */ private bag: string[] = [];
  constructor(private S: Sim) {}
  all(v?: number) { return this.S.mobs.filter((m) => m.type === 'v' && (v === undefined || m.v === v)); }
  make(v: number, x: number, z: number, o: Partial<Mob> = {}) { const F = FOES[v], n = this.S.players.size, m = this.S.mob('v', x, z, v, { name: F.name, mhp: Math.round(F.hp * (F.boss ? 1 + 0.45 * (n - 1) : 1)), home: { x, z, r: 24 }, a: this.S.r.range(0, TAU), ...o }); if (o.y === undefined) m.y = ground(x, z); return m; }
  private to(m: Mob, st: string) { m.st = st; m.t = 0; }
  private gone(m: Mob) { const M = this.S.mobs, i = M.indexOf(m); if (i >= 0) M.splice(i, 1); }
  private who(m: Mob, far: number) { let b: PlayerS | null = null, bd = far; for (const p of this.S.alive()) { const q = this.S.wpos(p, W), d = hyp(q.x - m.x, q.z - m.z); if (d < bd) { bd = d; b = p; } } if (b) this.S.wpos(b, W); return b ? { p: b, d: bd, x: W.x, y: W.y, z: W.z } : null; }
  private harm(p: PlayerS, n: number, m: Mob, why = 'blade') { const q = this.S.wpos(p, V); this.S.ev('dmg', p.id, Math.round(n * (this.S.players.size > 1 ? 1.15 : 1)), (q.x - m.x) * 2.5, (q.z - m.z) * 2.5, why, why === 'blade' ? m.id : 0); }
  private throw(k: number, x: number, y: number, z: number, tx: number, ty: number, tz: number, v: number, err = 0) { const r = this.S.r; tx += r.range(-err, err); tz += r.range(-err, err); const d = Math.hypot(tx - x, tz - z) || 1, T = d / v, s = { id: this.sid++, k, x, y, z, vx: (tx - x) / T, vy: (ty - y) / T + 0.5 * SHOTS[k].g * T, vz: (tz - z) / T, t: 0 }; this.shots.push(s); this.S.ev('spit', s.id, k, +x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +s.vx.toFixed(2), +s.vy.toFixed(2), +s.vz.toFixed(2)); }

  /** How much of a blow gets through, and what it does. */
  take(m: Mob, d: number, kx: number, kz: number) {
    if (m.v === SNAP && m.st === 'sleep') { this.to(m, 'wake'); return d * 1.5; } if (m.v === PINCER) { const f = Math.cos(wrapPi(Math.atan2(kx, kz) - Math.atan2(fx(m.yaw), fz(m.yaw)))); if (m.st !== 'stun' && hyp(kx, kz) > 0.1 && f < -0.3) { this.S.ev('sfx', 'clang', m.x, m.y + 1, m.z); return d * 0.3; } return m.st === 'stun' ? d * 1.5 : d; }
    if (m.v === CAIRN) return m.st === 'stun' ? d * 1.9 : d * 0.55; if (m.v === LADY) { if (m.st === 'fade') return 0; if (m.st !== 'call' && this.S.r.chance(0.3)) this.to(m, 'fade'); return m.st === 'stun' ? d * 1.5 : d; } if (m.v === WISP || m.v === RAG || m.v === SNAP) { m.x += kx * 0.16; m.z += kz * 0.16; if (m.v === RAG && m.st === 'swoop') this.to(m, 'up'); } return d;
  }
  parried(m: Mob) { if (STEEL.includes(m.v) && ['wind', 'hit', 'swoop', 'up', 'leap'].includes(m.st)) this.to(m, 'stun'); }
  died(m: Mob) {
    const S = this.S, F = FOES[m.v]; S.jobs.beast(m); if (m.v === WISP) { for (const q of this.all(WISP)) if (q !== m && hyp(q.x - m.x, q.z - m.z) < 3.2) q.hp = Math.min(q.hp, 10); return; } const sea = m.v === COILER; F.loot.forEach((k, i) => { const a = (i / F.loot.length) * TAU, d = F.boss ? (sea ? 5 : 2) : 0.4; S.spawnItem(k, m.x + Math.cos(a) * d, sea ? 0 : Math.max(0, ground(m.x, m.z)) + 0.5, m.z + Math.sin(a) * d, 0, { keep: S.env.t + 900 }); });
    if (F.boss) { this.rest.set(m.v, 900); S.ev('banner', `${F.name} is beaten`, sea ? 'The ropes of it sink, one after the other' : 'It was sitting on quite a lot of gold'); S.ev('rew', 200, 'any', 60, F.name); if (m.voy) S.ev('fell', m.v); S.saga.felled(m.v); }
  }
  /** A ball or a shot, against all of it. */
  hit(m: Mob, x: number, y: number, z: number, more = 0) { const F = FOES[m.v]; if (Math.hypot(x - m.x, y - m.y - F.cy, z - m.z) < F.r + more) return true; if (m.v === COILER) for (let i = 2; i < JOINTS * 3; i += 6) if (this.coil[i] !== undefined && Math.hypot(x - this.coil[i - 2], y - this.coil[i - 1], z - this.coil[i]) < 1.5 + more) return true; return false; }

  step(dt: number) {
    const S = this.S; for (const [k, v] of this.rest) this.rest.set(k, v - dt); this.fly(dt); this.t -= dt; if (this.t < 0) { this.t = 1; this.direct(); }
  }
  private fly(dt: number) {
    const S = this.S; for (const s of [...this.shots]) { s.t += dt; const q = SHOTS[s.k]; s.vy -= q.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; let end = s.t > (s.k > 1 ? 4 : 7) || s.y < Math.max(ground(s.x, s.z), waveHeight(s.x, s.z, S.env.t) - 0.3); for (const p of S.alive()) { const w = S.wpos(p, W); if (Math.hypot(w.x - s.x, w.y + 1 - s.y, w.z - s.z) < (s.k > 1 ? 0.9 : 1.1)) end = true; } let ship: ShipS | null = null; for (const h of S.ships) { if (h.sink || hyp(h.x - s.x, h.z - s.z) > 22) continue; toLocal(h, s.x, s.y, s.z, V); const sp = spec(h); if (Math.abs(V.x) < sp.B / 2 && Math.abs(V.z) < sp.L / 2 && V.y < sp.deckY + 0.3 && V.y > -2) { end = true; ship = h; } }
      if (!end) continue; this.shots.splice(this.shots.indexOf(s), 1); S.ev('spat', s.id, +s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)); for (const p of S.alive()) { const w = S.wpos(p, W), d = Math.hypot(w.x - s.x, w.y + 0.9 - s.y, w.z - s.z); if (d < q.r) S.ev('dmg', p.id, Math.round(q.d * (1 - (d / q.r) * 0.6)), (w.x - s.x) * 2, (w.z - s.z) * 2, 'blast'); } if (ship && s.k < 2 && !ship.team) { toLocal(ship, s.x, s.y, s.z, V); S.batter(ship, V, 1); } }
  }
  /** Who turns up, and when. Calm islands stay calm: never more than one kind at a time. */
  private direct() {
    const S = this.S, r = S.r, t = S.env.t, night = S.env.day > 0.8 || S.env.day < 0.2; for (const m of this.all()) { const w = this.who(m, m.v === COILER ? 460 : 150); if (!w) this.gone(m); }
    const busy = S.mobs.some((m) => (m.type === 'v' && m.v !== SNAP) || (m.type === 'd' && !m.space) || m.type === 'w' || m.type === 'k');
    for (const p of S.alive()) {
      if (p.space) continue; const isl = islandAt(p.x, p.z); if (!isl || isl.type === 'haven' || p.y < 0.6) continue;
      for (const v of [PINCER, CAIRN, LADY]) { const q = lair(v); if (q && !(this.rest.get(v)! > 0) && !this.all(v).length && hyp(q.x - p.x, q.z - p.z) < 21 && Math.abs(q.y - p.y) < 7 && (!FOES[v].night || night)) this.meet(v, q.x, q.z); }
      if (isl.type === 'bar') continue; if (!((this.baited.get(isl.name) ?? -1e9) > t - 480)) { this.baited.set(isl.name, t); if (r.chance(0.7)) for (let k = 0; k < 20; k++) { const q = isl.digs.length && k < 12 ? r.pick(isl.digs) : { x: p.x + r.range(-30, 30), z: p.z + r.range(-30, 30) }, d = hyp(q.x - p.x, q.z - p.z), y = ground(q.x, q.z); if (d < 14 || d > 90 || y < 1 || Math.abs(ground(q.x + 1, q.z) - y) > 0.4) continue; this.make(SNAP, q.x, q.z, { st: 'sleep', yaw: r.range(0, TAU) }); break; } }
      if (busy || S.env.t < 360 || !r.chance(1 / 55)) continue; /* nobody is set upon in the first minutes */ if (night && r.chance(0.6)) { const a = r.range(0, TAU); for (let i = 0; i < 3 + Math.min(2, S.players.size - 1); i++) { const x = p.x + Math.cos(a + i * 0.3) * (18 + i), z = p.z + Math.sin(a + i * 0.3) * (18 + i); this.make(WISP, x, z, { y: Math.max(0, ground(x, z)) + 2.5, side: i }); } S.ev('sfx', 'wispsong', p.x, p.y + 2, p.z); } else { const a = r.range(0, TAU); for (let i = 0; i < 1 + Math.min(2, S.players.size); i++) this.make(RAG, p.x + Math.cos(a + i) * 50, p.z + Math.sin(a + i) * 50, { y: p.y + 24, side: i % 2 ? 1 : -1 }); S.ev('sfx', 'ragcry', p.x + Math.cos(a) * 30, p.y + 20, p.z + Math.sin(a) * 30); } break;
    }
    const s = S.mine; if (s && !s.sink && !S.krak && !this.all(COILER).length && !(this.rest.get(COILER)! > 0) && hyp(s.x - COIL.x, s.z - COIL.z) < COIL.r) this.meet(COILER, s.x + fx(s.yaw) * 60, s.z + fz(s.yaw) * 60);
  }
  meet(v: number, x: number, z: number, o: Partial<Mob> = {}) { const F = FOES[v], m = this.make(v, x, z, { st: 'rise', ...(v === COILER ? { y: -12 } : {}), ...o }); if (v === COILER) this.coil = []; this.S.ev('banner', F.name, F.hello!); this.S.ev('sfx', ['', 'crabroar', '', '', 'stoneroar', 'ladywail', 'coilroar'][v], m.x, Math.max(0, m.y) + 2, m.z); return m; }

  mob(m: Mob, dt: number) { const w = this.who(m, m.v === COILER ? 400 : m.v === RAG ? 90 : 34); [this.snap, this.pincer, this.rag, this.wisp, this.cairn, this.lady, this.coiler][m.v]?.call(this, m, dt, w); }
  /** Walk, with walls and slopes. */
  private walk(m: Mob, yaw: number, sp: number, dt: number, turn: number, r: number, face = true) {
    if ((m.stuck ?? 0) > 0) { m.stuck! -= dt; yaw += (m.side ?? 1) * 1.4; } const B = this.body; if (face) m.yaw = dampAngle(m.yaw, yaw, turn, dt); const w = face ? m.yaw : yaw; B.x = m.x; B.y = m.y; B.z = m.z; B.vy = m.vy ?? 0; B.vx = fx(w) * sp; B.vz = fz(w) * sp; if (ground(m.x + B.vx * 0.5, m.z + B.vz * 0.5) < -0.3) B.vx = B.vz = 0; const ox = m.x, oz = m.z; stepBody(B, Math.min(dt, 0.05), null, r, 1.6); m.x = B.x; m.y = B.y; m.z = B.z; m.vy = B.vy; m.sp = hyp(m.x - ox, m.z - oz) / dt; if (sp > 1 && m.sp < sp * 0.3 && !((m.stuck ?? 0) > 0)) { m.stuck = 0.8; m.side = this.S.r.chance(0.5) ? 1 : -1; } if (m.y < -2) this.gone(m);
  }
  private near(m: Mob, r: number) { return this.S.alive().filter((p) => { const q = this.S.wpos(p, V); return hyp(q.x - m.x, q.z - m.z) < r && Math.abs(q.y - m.y) < 2.6; }); }
  private ahead(m: Mob, p: PlayerS, arc: number) { const q = this.S.wpos(p, V), d = hyp(q.x - m.x, q.z - m.z) || 1; return ((q.x - m.x) * fx(m.yaw) + (q.z - m.z) * fz(m.yaw)) / d > arc; }

  // a chest that is not one: it waits, it hops, it bites
  private snap(m: Mob, dt: number, w: ReturnType<Foes['who']>) {
    if (m.st === 'sleep') { if (w && w.d < 2.6 && Math.abs(w.y - m.y) < 2) this.to(m, 'wake'); return; } if (m.st === 'wake') { if (m.t < dt * 1.5) this.S.ev('sfx', 'snapwake', m.x, m.y, m.z); if (w) m.yaw = dampAngle(m.yaw, yawTo(w.x - m.x, w.z - m.z), 6, dt); if (m.t > 0.75) this.to(m, 'go'); return; }
    if (m.st === 'stun') { if (m.t > 2) this.to(m, 'go'); return; } if (!w) { this.walk(m, m.yaw, 0, dt, 5, 0.4); if (m.t > 8) this.to(m, 'sleep'); return; } const want = yawTo(w.x - m.x, w.z - m.z);
    if (m.st === 'wind') { m.yaw = dampAngle(m.yaw, want, 6, dt); if (m.t > 0.5) { this.to(m, 'leap'); m.cd = 0; } return; } if (m.st === 'leap') { this.walk(m, m.yaw, m.t < 0.4 ? 7.5 : 0, dt, 0, 0.4); if (!m.a && m.t > 0.15 && m.t < 0.5) for (const p of this.near(m, 1.5)) if (this.ahead(m, p, 0)) { m.a = 1; this.harm(p, 17, m); } if (m.t > 0.9) { this.to(m, 'go'); m.cd = 0.7; m.a = 0; } return; }
    const hop = Math.sin(m.t * 9) > -0.2; this.walk(m, want, w.d > 2.4 ? (hop ? 4.4 : 0.3) : 0, dt, 7, 0.4); if (w.d < 3.4 && m.cd === 0) { this.to(m, 'wind'); m.a = 0; }
  }
  // armour in front, soft behind. It charges; if it misses it is stuck for a moment
  private pincer(m: Mob, dt: number, w: ReturnType<Foes['who']>) {
    if (m.st === 'rise') { if (m.t > 2) this.to(m, 'go'); return; } if (m.st === 'stun') { if (m.t > 3.2) { this.to(m, 'go'); m.cd = 0.5; } return; } if (!w) { const d = hyp(m.home!.x - m.x, m.home!.z - m.z); this.walk(m, yawTo(m.home!.x - m.x, m.home!.z - m.z), d > 4 ? 2 : 0, dt, 3, 1.2); m.hp = Math.min(m.mhp, m.hp + dt * 10); return; } const want = yawTo(w.x - m.x, w.z - m.z), mad = m.hp < m.mhp * 0.45;
    if (m.st === 'wind') { m.yaw = dampAngle(m.yaw, want, 2, dt); if (m.t > (mad ? 0.75 : 0.95)) { this.to(m, 'hit'); let hit = false; for (const p of this.near(m, 4.3)) if (this.ahead(m, p, 0.45)) { hit = true; this.harm(p, 27, m); } this.S.ev('quake', +m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1), 1); if (!hit) this.to(m, 'stun'); } return; } if (m.st === 'hit') { if (m.t > 0.6) { this.to(m, 'go'); m.cd = mad ? 0.5 : 1; } return; }
    if (m.st === 'aim') { m.yaw = dampAngle(m.yaw, want + Math.PI / 2, 5, dt); if (m.t > 0.9) { this.to(m, 'rush'); m.a = want; m.cd = 0; } return; } if (m.st === 'rush') { this.walk(m, m.a!, mad ? 12 : 10, dt, 0, 1.2, false); if (m.tx !== 1) for (const p of this.near(m, 2.7)) { m.tx = 1; this.harm(p, 24, m, 'blast'); } if (m.t > 1.5 || m.sp! < 1) { const miss = m.tx !== 1; m.tx = 0; this.to(m, miss && m.sp! < 1 ? 'stun' : 'go'); m.cd = 0.8; } return; }
    if (m.st === 'foam') { m.yaw = dampAngle(m.yaw, want, 3, dt); if (Math.floor(m.t / 0.16) !== Math.floor((m.t - dt) / 0.16)) this.throw(2, m.x + fx(m.yaw) * 1.8, m.y + 1.5, m.z + fz(m.yaw) * 1.8, w.x, w.y + 1, w.z, 7, 2.6); if (m.t > 1.9) { this.to(m, 'go'); m.cd = 0.6; } return; }
    this.walk(m, want, w.d > 3.2 ? (mad ? 3.6 : 2.7) : 0, dt, 2.6, 1.2); if (m.cd === 0) { if (w.d < 3.9 && this.ahead(m, w.p, 0.6)) this.to(m, 'wind'); else if (w.d > 6) this.to(m, this.S.r.chance(0.5) ? 'aim' : 'foam'); }
  }
  // circles under the clouds, then falls out of the sun
  private rag(m: Mob, dt: number, w: ReturnType<Foes['who']>) {
    if (!w || (m.life = (m.life ?? 0) + dt) > 95) { m.y += dt * 9; m.x += fx(m.yaw) * 14 * dt; m.z += fz(m.yaw) * 14 * dt; if (m.y > 90) this.gone(m); return; } const g = Math.max(ground(m.x, m.z), 0); if (m.st === 'stun') { m.y = Math.max(g, m.y - dt * 9); if (m.t > 2.4) this.to(m, 'up'); return; }
    const go = (x: number, y: number, z: number, v: number, turn: number) => { m.yaw = dampAngle(m.yaw, yawTo(x - m.x, z - m.z), turn, dt); m.sp = damp(m.sp ?? 8, v, 3, dt); m.x += fx(m.yaw) * m.sp * dt; m.z += fz(m.yaw) * m.sp * dt; m.y = Math.max(g + 0.5, m.y + clamp((y - m.y) * 1.6, -15, 8) * dt); };
    if (m.st === 'go') { m.a = (m.a ?? 0) + dt * 0.62 * (m.side ?? 1); go(w.x + Math.cos(m.a) * 15, w.y + 11, w.z + Math.sin(m.a) * 15, 10, 2.4); if (m.t > 4.5 + (m.id % 4) && w.d < 26) { this.to(m, 'wind'); this.S.ev('sfx', 'ragcry', m.x, m.y, m.z); } } else if (m.st === 'wind') { go(w.x, w.y + 11, w.z, 4, 5); if (m.t > 0.75) this.to(m, 'swoop'); }
    else if (m.st === 'swoop') { go(w.x, w.y + 1.2, w.z, 17, 3.4); if (w.d < 1.9 && Math.abs(m.y - w.y - 1.2) < 2) { this.to(m, 'up'); this.harm(w.p, 15, m); } else if (m.t > 2.8) this.to(m, 'up'); } else { go(m.x + fx(m.yaw) * 20, w.y + 13, m.z + fz(m.yaw) * 20, 12, 1); if (m.t > 1.8) this.to(m, 'go'); }
  }
  // little lamps of cold jelly; they gather round you, glow up, and sting everything close
  private wisp(m: Mob, dt: number, w: ReturnType<Foes['who']>) {
    const day = this.S.env.day; if (day > 0.27 && day < 0.75) { m.y += dt * 2; m.life = (m.life ?? 0) + dt; if (m.life > 6) this.gone(m); return; } const t = this.S.env.t + m.id * 1.7, x = w ? w.x + Math.cos(t * 0.5 + m.id) * 1.6 : m.home!.x, z = w ? w.z + Math.sin(t * 0.5 + m.id) * 1.6 : m.home!.z, y = (w ? w.y : Math.max(0, ground(m.x, m.z))) + 1.1 + Math.sin(t * 1.3) * 0.5; if (m.st === 'wind') { if (m.t > 1.05) { this.to(m, 'hit'); this.S.ev('zap', +m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1), m.id % 3); for (const p of this.near(m, 2.5)) this.harm(p, 11, m, 'blast'); } return; } if (m.st === 'hit') { if (m.t > 1.6) this.to(m, 'go'); m.y += dt * 1.1; return; }
    const d = Math.hypot(x - m.x, z - m.z) || 1, v = Math.min(2.5, d); m.yaw = dampAngle(m.yaw, yawTo(x - m.x, z - m.z), 2, dt); m.x += ((x - m.x) / d) * v * dt; m.z += ((z - m.z) / d) * v * dt; m.y = damp(m.y, Math.max(y, Math.max(0, ground(m.x, m.z)) + 0.7), 1.4, dt); if (w && w.d < 2.4 && Math.abs(w.y + 1 - m.y) < 2 && m.t > 2) this.to(m, 'wind');
  }
  // slow, and enormous. Its heart is open after each great blow
  private cairn(m: Mob, dt: number, w: ReturnType<Foes['who']>) {
    if (m.st === 'rise') { if (m.t > 3) this.to(m, 'go'); return; } if (m.st === 'stun') { if (m.t > 3.4) { this.to(m, 'go'); m.cd = 0.8; } return; } if (!w) { const d = hyp(m.home!.x - m.x, m.home!.z - m.z); this.walk(m, yawTo(m.home!.x - m.x, m.home!.z - m.z), d > 4 ? 1.6 : 0, dt, 2, 1.1); m.hp = Math.min(m.mhp, m.hp + dt * 10); return; } const want = yawTo(w.x - m.x, w.z - m.z), mad = m.hp < m.mhp * 0.45;
    if (m.st === 'slam') { if (m.t < 1) m.yaw = dampAngle(m.yaw, want, 1.6, dt); if (m.t > 1.25 && m.t - dt <= 1.25) { const x = m.x + fx(m.yaw) * 2.6, z = m.z + fz(m.yaw) * 2.6; this.S.ev('quake', +x.toFixed(1), +m.y.toFixed(1), +z.toFixed(1), 2); for (const p of this.S.alive()) { const q = this.S.wpos(p, V); if (hyp(q.x - x, q.z - z) < 2.2 && Math.abs(q.y - m.y) < 3) this.harm(p, 34, m, 'blast'); } m.tx = x; m.tz = z; } if (m.t > 1.9) this.to(m, 'stun'); return; }
    if (m.st === 'stomp') { const R = (m.t - 1) * 9; if (m.t > 1 && m.t - dt <= 1) { this.S.ev('quake', +m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1), 3); m.tx = 0; } if (R > 0) for (const p of this.S.alive()) { const q = this.S.wpos(p, V), d = hyp(q.x - m.x, q.z - m.z), bit = 1 << (p.id % 20); if (Math.abs(d - R) < 0.8 && Math.abs(q.y - ground(q.x, q.z)) < 0.45 && !(m.tx & bit)) { m.tx |= bit; this.harm(p, 20, m, 'blast'); } } if (m.t > 2.5) { this.to(m, 'go'); m.cd = 1; } return; }
    if (m.st === 'lift') { m.yaw = dampAngle(m.yaw, want, 3, dt); if (m.t > 1.3) { for (let i = 0; i < (mad ? 3 : 1); i++) this.throw(0, m.x + fx(m.yaw) * 1, m.y + 4.6, m.z + fz(m.yaw) * 1, w.x, w.y, w.z, 15, i * 3); this.to(m, 'hit'); } return; } if (m.st === 'hit') { if (m.t > 0.7) { this.to(m, 'go'); m.cd = 1.1; } return; }
    this.walk(m, want, w.d > 3.4 ? (mad ? 2.6 : 1.9) : 0, dt, 1.9, 1.1); if (m.cd === 0) { if (w.d < 5) this.to(m, this.S.r.chance(0.62) ? 'slam' : 'stomp'); else if (w.d > 8) this.to(m, 'lift'); }
  }
  // she is never where you struck
  private lady(m: Mob, dt: number, w: ReturnType<Foes['who']>) {
    const S = this.S, mad = m.hp < m.mhp * 0.5; if (m.st === 'rise') { if (m.t > 2.4) this.to(m, 'go'); return; } if (m.st === 'stun') { if (m.t > 2.4) this.to(m, 'fade'); return; } if (!w) { m.hp = Math.min(m.mhp, m.hp + dt * 10); return; } const want = yawTo(w.x - m.x, w.z - m.z);
    if (m.st === 'fade') { if (m.t > 0.7 && m.t - dt <= 0.7) for (let k = 0; k < 16; k++) { const a = S.r.range(0, TAU), d = k % 2 ? 2.6 : 7, x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d, y = ground(x, z); if (y < 0.5 || Math.abs(y - w.y) > 2.5 || hyp(x - m.home!.x, z - m.home!.z) > 30) continue; m.x = x; m.z = z; m.y = y; m.yaw = yawTo(w.x - x, w.z - z); break; } if (m.t > 1.25) { this.to(m, 'go'); m.cd = mad ? 0.15 : 0.45; } return; }
    if (m.st === 'wind') { m.yaw = dampAngle(m.yaw, want, 5, dt); if (m.t > 0.65) { this.to(m, 'hit'); for (const p of this.near(m, 2.9)) if (this.ahead(m, p, 0.2)) this.harm(p, 21, m); } return; } if (m.st === 'hit') { if (m.t > 0.6) { this.to(m, S.r.chance(0.6) ? 'fade' : 'go'); m.cd = 0.5; } return; }
    if (m.st === 'sing') { m.yaw = dampAngle(m.yaw, want, 4, dt); const e = mad ? 0.3 : 0.45; if (m.t > 0.7 && Math.floor(m.t / e) !== Math.floor((m.t - dt) / e)) this.throw(3, m.x + fx(m.yaw) * 0.6, m.y + 1.9, m.z + fz(m.yaw) * 0.6, w.x, w.y + 1, w.z, mad ? 8.5 : 7, 0.7); if (m.t > 2.4) this.to(m, 'fade'); return; } if (m.st === 'call') { if (m.t > 1 && m.t - dt <= 1) S.ambush(m.x, m.z, 2, 5, { life: 1 }); if (m.t > 1.9) { this.to(m, 'go'); m.cd = 0.6; } return; }
    this.walk(m, want, w.d > 2.2 ? 3.3 : 0, dt, 5, 0.4); if (m.cd === 0) { if (w.d < 2.6) this.to(m, 'wind'); else if (w.d > 4) { const few = S.mobs.filter((q) => q.type === 'd' && hyp(q.x - m.x, q.z - m.z) < 40).length < 2; this.to(m, few && mad && S.r.chance(0.5) ? 'call' : S.r.chance(0.75) ? 'sing' : 'fade'); } }
  }
  // it ties knots round the ship
  private coiler(m: Mob, dt: number, w: ReturnType<Foes['who']>) {
    const S = this.S, s = S.mine, t = S.env.t; if (!s || s.sink || hyp(s.x - m.x, s.z - m.z) > 380 || (m.life = (m.life ?? 0) + dt) > 420) { m.y -= dt * 4; if (m.y < -22) this.gone(m); this.trail(m); return; } const d = hyp(s.x - m.x, s.z - m.z), top = waveHeight(m.x, m.z, t), ox = m.x, oy = m.y, oz = m.z;
    const go = (x: number, y: number, z: number, v: number, turn: number, vy = 7) => { m.yaw = dampAngle(m.yaw, yawTo(x - m.x, z - m.z), turn, dt); m.sp = damp(m.sp ?? 0, v, 2, dt); const nx = m.x + fx(m.yaw) * m.sp * dt, nz = m.z + fz(m.yaw) * m.sp * dt; if (ground(nx, nz) < -6) { m.x = nx; m.z = nz; } else m.yaw += 2 * dt; m.y += clamp((y - m.y) * 2.2, -vy * 1.6, vy) * dt; };
    const side = (D: number, z: number) => { toLocal(s, m.x, 0, m.z, V); const q = m.side || (V.x > 0 ? 1 : -1); return toWorld(s, q * D, 0, z, V); };
    switch (m.st) {
      case 'rise': case 'swim': { m.a = (m.a ?? 0) + dt * 0.3; go(s.x + Math.cos(m.a) * 36, Math.sin(m.t * 1.15) * 3.4 - 0.4, s.z + Math.sin(m.a) * 36, 13 + Math.min(6, s.v), 1.6, 8); if (m.t > (m.st === 'rise' ? 8 : 6)) { if (!this.bag.length) this.bag = S.r.pick([['hug', 'under', 'rear'], ['under', 'hug', 'rear'], ['hug', 'rear', 'under', 'rear']]).slice(); const k = this.bag.pop()!; m.side = 0; this.to(m, k); } break; }
      case 'rear': { const q = side(17, 0), x = q.x, z = q.z; if (!m.side) { toLocal(s, m.x, 0, m.z, V); m.side = V.x > 0 ? 1 : -1; } const e = hyp(x - m.x, z - m.z); if (m.tx !== 1) { go(x, -3, z, Math.min(17, e * 1.4 + s.v), 3); if (e < 7 || m.t > 7) { m.tx = 1; m.t = 0; } } else { m.x = damp(m.x, x, 1.4, dt); m.z = damp(m.z, z, 1.4, dt); m.y = damp(m.y, top + 9 + Math.sin(t * 1.4) * 0.8, 1.7, dt); m.yaw = dampAngle(m.yaw, yawTo(s.x - m.x, s.z - m.z), 5, dt); const n = m.hp < m.mhp * 0.5 ? 4 : 3; for (let i = 0; i < n; i++) if (m.t > 2.4 + i * 0.95 && m.t - dt <= 2.4 + i * 0.95) { const p = w ?? { x: s.x, y: 3, z: s.z }; this.throw(1, m.x + fx(m.yaw) * 2.4, m.y - 0.2, m.z + fz(m.yaw) * 2.4, p.x + fx(s.yaw) * s.v, p.y, p.z + fz(s.yaw) * s.v, 17, 3.5); } if (m.t > 3.2 + n * 0.95) { m.tx = 0; this.to(m, 'bite'); } } break; }
      case 'bite': if (m.t < 0.8) m.y = damp(m.y, top + 11.5, 3, dt); else if (m.t < 1.5) { const q = toWorld(s, 0, spec(s).deckY + 1, clamp(-2, -4, 4), V); m.x = damp(m.x, q.x, 6, dt); m.z = damp(m.z, q.z, 6, dt); m.y = damp(m.y, q.y, 6, dt); if (m.t + dt >= 1.5) { const L = toLocal(s, m.x, m.y, m.z, V).clone(); S.batter(s, L, 2); S.ev('slam', s.id, clamp(L.x, -2, 2), clamp(L.z, -6, 6)); s.roll += (m.side ?? 1) * -0.3; for (const p of S.alive()) { const q2 = S.wpos(p, V); if (Math.hypot(q2.x - m.x, q2.y - m.y, q2.z - m.z) < 4.6) this.harm(p, 30, m, 'blast'); } } } else if (m.t < 3.4) { /* its jaws are in the deck: now! */ const q = toWorld(s, 0, spec(s).deckY + 0.8, -2, V); m.x = q.x; m.y = q.y; m.z = q.z; } else { const q = side(-26, 0); go(q.x, -4, q.z, 12, 2); if (m.t > 5) { this.to(m, 'swim'); } } break;
      case 'under': { const k = m.t < 3 ? 30 : -34; if (!m.side) { toLocal(s, m.x, 0, m.z, V); m.side = V.x > 0 ? 1 : -1; } const q = side(k, 0); go(q.x, m.t < 3 ? -8 : s.y - spec(s).draft - 1.4, q.z, 17, 2.6); if (d < 6 && m.tx !== 2) { m.tx = 2; S.batter(s, toLocal(s, m.x, -1, m.z, V).clone(), 1); s.roll += 0.38 * -(m.side ?? 1); s.v *= 0.5; S.ev('crash', s.id, 7); } if (m.t > 7.5) { m.tx = 0; this.to(m, 'swim'); } break; }
      case 'hug': { m.a = (m.a ?? 0) + dt * 1.15; const sp = spec(s), q = toWorld(s, Math.cos(m.a) * (sp.B / 2 + 4.5), 0, Math.sin(m.a) * (sp.L / 2 + 4.5), V); go(q.x, 0.7 + Math.sin(m.t * 2.2) * 1.3, q.z, 15, 6, 6); s.v *= Math.exp(-dt * 0.9 * sat(m.t / 3)); if (m.t > 4 && Math.floor(m.t / 2.4) !== Math.floor((m.t - dt) / 2.4)) { S.batter(s, toLocal(s, m.x, 0.5, m.z, V).clone(), 1); S.ev('crash', s.id, 5); } if (m.t > 11.5) this.to(m, 'swim'); break; }
      case 'stun': m.y = damp(m.y, top, 2, dt); if (m.t > 3) this.to(m, 'swim'); break;
      default: this.to(m, 'swim');
    }
    if (m.st !== 'rear' && m.st !== 'bite') m.tz = damp(m.tz || 0, Math.atan2(m.y - oy, Math.max(0.02, hyp(m.x - ox, m.z - oz))), 6, dt); else m.tz = damp(m.tz || 0, m.st === 'bite' && m.t > 0.8 ? -0.7 : -0.12, 5, dt); this.trail(m);
  }
  private trail(m: Mob) { follow(this.coil, m.x, m.y, m.z); }
}
/** A rope of joints that follows its head. Used by the host for hits and by everybody for the picture. */
export function follow(C: number[], x: number, y: number, z: number) {
  if (!C.length) for (let i = 0; i < JOINTS; i++) C.push(x, y - i * 0.4, z + i * LINK * 0.9); C[0] = x; C[1] = y; C[2] = z; for (let i = 3; i < JOINTS * 3; i += 3) { const dx = C[i] - C[i - 3], dy = C[i + 1] - C[i - 2], dz = C[i + 2] - C[i - 1], l = Math.hypot(dx, dy, dz) || 1, k = LINK / l; C[i] = C[i - 3] + dx * k; C[i + 1] = C[i - 2] + dy * k; C[i + 2] = C[i - 1] + dz * k; }
}
