import * as THREE from 'three';
import { offHulls } from '../sim/solid';
import type { Ctx } from './ctx';
import { Rng } from '../core/rng';
import { clamp, damp, dampAngle, fx, fz, hyp, sat, smooth, TAU, wrapPi, yawTo } from '../core/math';
import { sound } from '../core/audio';
import { spec } from '../sim/types';
import { waveHeight } from '../world/waves';
import { beastGeo, MODELS } from './beasts';
import { Herd } from './critter';
import { Jellies } from './jelly';
const OFF = { x: 0, y: 0, z: 0 };

/**
 * The large and gentle ones. Under water they come out of the haze one visit at a time, pass the diver at a polite
 * distance, sometimes stay for a while, and leave into the haze again. Above water, dolphins race the ship, flying
 * fish skip ahead of the bow and a whale comes up to breathe far away.
 */
interface Plan {
  k: string; /** group size */ n: [number, number]; /** metres for one model unit */ size: [number, number]; v: number; /** sharpest turn, radians per second */ turn: number;
  /** first seen at this distance */ from: number; /** passes the diver at this distance */ near: [number, number]; /** seconds it stays around */ stay: [number, number]; /** least depth of the sea */ deep: number; /** room under and above it */ room: number; top: number; spread: number; bank: number; w: number; simple?: boolean;
}
const PLANS: Plan[] = [
  { k: 'turtle', n: [1, 2], size: [1.5, 1.95], v: 1.45, turn: 0.45, from: 32, near: [3.6, 5], stay: [14, 24], deep: 3, room: 0.9, top: -0.9, spread: 3.4, bank: 0.7, w: 1.3, simple: true },
  { k: 'manta', n: [1, 3], size: [2.3, 3.1], v: 2.3, turn: 0.42, from: 52, near: [5.5, 8], stay: [8, 20], deep: 8, room: 2.2, top: -1.8, spread: 7, bank: 1.3, w: 1.3, simple: true },
  { k: 'eagle', n: [3, 5], size: [1.05, 1.35], v: 2.7, turn: 0.55, from: 44, near: [5, 8], stay: [0, 8], deep: 4.5, room: 1.2, top: -1.3, spread: 3, bank: 1.2, w: 1.1 },
  { k: 'dolphin', n: [3, 5], size: [2.2, 2.7], v: 5.2, turn: 1.0, from: 60, near: [5, 8], stay: [9, 18], deep: 6, room: 1.4, top: -1.2, spread: 3.6, bank: 0.8, w: 1 },
  { k: 'whale', n: [1, 1], size: [12.5, 14], v: 3, turn: 0.16, from: 84, near: [14, 18], stay: [0, 0], deep: 15, room: 3.4, top: -3.6, spread: 0, bank: 0.9, w: 0.75 },
];
interface Beast { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; v: number; yr: number; vy: number; ph: number; size: number; s: number; /** place in the group: right, up, behind */ ox: number; oy: number; oz: number; /** looping the loop, 0..1 */ loop: number; cool: number; seed: number; }
interface Visit { p: Plan; m: Beast[]; st: 'come' | 'stay' | 'go'; t: number; stay: number; near: number; /** which way round the diver */ dir: number; ang: number; life: number; gx: number; gy: number; gz: number; }
interface Racer { x: number; y: number; z: number; yaw: number; v: number; ph: number; cyc: number; rate: number; lift: number; side: number; along: number; s: number; was: boolean; size: number; seed: number; }
interface Skipper { x: number; z: number; yaw: number; v: number; t: number; life: number; h: number; ph: number; y: number; }

/** A crown of fine drops thrown along the way the animal goes (vx, vz), and a breath of mist: many small drops look like water, a few big ones like cotton. */
const spray = (c: Ctx, x: number, y: number, z: number, vx: number, vz: number, s: number) => {
  const P = c.parts, n = Math.round(10 + s * 16), R = Math.random;
  for (let i = 0; i < n; i++) { const a = R() * TAU, q = (0.5 + R() * 1.5) * s; P.add(x + Math.cos(a) * 0.28 * s, y + 0.05, z + Math.sin(a) * 0.28 * s, Math.cos(a) * q + vx * 0.35 * R(), (1.6 + R() * 3.2) * Math.sqrt(s), Math.sin(a) * q + vz * 0.35 * R(), 0.025 + R() * R() * 0.085 * (0.5 + s * 0.5), 0.55 + R() * 0.45, 0.9, 0.97, 1, 0.85, 0.02, 9.5); }
  for (let i = 0; i < 3; i++) P.add(x + (R() - 0.5) * 0.7 * s, y + 0.45 * s, z + (R() - 0.5) * 0.7 * s, vx * 0.25, 0.9 * s, vz * 0.25, 0.22 * s, 0.6, 0.92, 0.98, 1, 0.2, 0.7 * s, 1.5);
};
export class Roamers {
  group = new THREE.Group(); private herds = new Map<string, Herd>(); private r = new Rng(77); private visits: Visit[] = []; private wait = 4; private last: string[] = []; private was = false; private tier = 2;
  private jelly: Jellies | null = null; private jellyT = 6;
  private pod: Racer[] = []; private podT = 14; private podLife = 0; private skip: Skipper[] = []; private skipT = 5; private blow: { x: number; z: number; yaw: number; t: number; size: number; spout: number } | null = null; private blowT = 22;
  private cx = 0; private cz = 0;

  setTier(t: number) { this.tier = t; if (t === 0) { this.pod = []; this.skip = []; this.blow = null; if (this.jelly) { this.jelly.on = false; this.jelly.mesh.visible = false; } } }
  private herd(k: string, max: number) { let h = this.herds.get(k); if (!h) { h = new Herd(beastGeo(k), MODELS[k].move, max); this.herds.set(k, h); this.group.add(h.mesh); } h.mesh.castShadow = this.tier >= 2; return h; }

  /** Where such an animal is right now. */
  seen(k: string): { x: number; y: number; z: number } | null { return this.visits.find((v) => v.p.k === k)?.m[0] ?? null; }
  /** Names of the models this level needs. */
  static kinds(t: number) { return t ? [...PLANS.map((p) => p.k), 'flying'] : PLANS.filter((p) => p.simple).map((p) => p.k); }
  /** Ask for one now. Also used to take pictures. */
  visit(c: Ctx, k: string, close = false): boolean {
    const p = PLANS.find((q) => q.k === k)!, r = this.r, cam = c.cam; if (k === 'jelly') return this.swarm(c, close);
    // from the side, just outside the picture, where the water is deep enough
    for (let i = 0; i < 9; i++) {
      const side = r.chance(0.5) ? 1 : -1, a = c.yaw + side * r.range(0.75, 1.5) + i * 0.3 * side, q = close ? p.near[1] + 7 : p.from, x = cam.x + fx(a) * q, z = cam.z + fz(a) * q, g = c.ground(x, z); if (-g < p.deep || -c.ground((x + cam.x) / 2, (z + cam.z) / 2) < p.deep * 0.8) continue;
      const n = this.tier === 0 ? 1 : Math.round(r.range(p.n[0], p.n[1] - (this.tier === 1 ? 1 : 0))), y = clamp(cam.y + r.range(-2, 2), g + p.room, p.top), yaw = yawTo(cam.x - x, cam.z - z) + side * 0.35, near = r.range(p.near[0], p.near[1]);
      const m: Beast[] = []; for (let j = 0; j < n; j++) { const s = j % 2 ? 1 : -1, row = Math.ceil(j / 2), ox = s * row * p.spread * r.range(0.8, 1.1), oz = row * p.spread * r.range(0.7, 1.2), oy = r.range(-0.5, 0.5) * p.spread * 0.5; m.push({ x: x - fz(yaw) * ox - fx(yaw) * oz, y: clamp(y + oy, g + p.room, p.top), z: z + fx(yaw) * ox - fz(yaw) * oz, yaw, pitch: 0, roll: 0, v: p.v * 1.3, yr: 0, vy: 0, ph: r.range(0, 9), size: r.range(p.size[0], p.size[1]) * (j && k === 'whale' ? 0.5 : 1), s: close ? 1 : 0, ox, oy, oz, loop: 0, cool: r.range(3, 9), seed: r.range(0, 99) }); }
      this.visits.push({ p, m, st: 'come', t: 0, stay: p.stay[1] ? r.range(p.stay[0], p.stay[1]) : 0, near, dir: side, ang: 0, life: 0, gx: cam.x, gy: cam.y, gz: cam.z }); this.last.unshift(k); this.last.length = Math.min(this.last.length, 2); if (k === 'whale') sound.play('creak', x, y, z, 1.2); return true;
    }
    return false;
  }
  private swarm(c: Ctx, close = false) { this.jelly ??= (() => { const j = new Jellies(); this.group.add(j.mesh); return j; })(); if (this.jelly.on) return false; const a = c.yaw + this.r.range(-0.8, 0.8), q = close ? 9 : this.r.range(18, 30); return this.jelly.start(c, c.cam.x + fx(a) * q, c.cam.z + fz(a) * q, [0, 10, 18, 26][this.tier]); }

  /** One animal heads for a point: limited turning, soft climbs, banks into the bend, and keeps clear of the floor, the surface and the diver. */
  private steer(c: Ctx, p: Plan, b: Beast, tx: number, ty: number, tz: number, boost: number) {
    const { cam, dt } = c; let want = wrapPi(yawTo(tx - b.x, tz - b.z) - b.yaw) * 0.9; const ex = b.x - cam.x, ey = b.y - cam.y, ez = b.z - cam.z, d = Math.hypot(ex, ey, ez), keep = p.near[0] * 0.8 + (p.k === 'whale' ? 5 : 0);
    if (c.under && d < keep * 1.7) { const away = wrapPi(yawTo(ex, ez) - b.yaw), k = sat((keep * 1.7 - d) / keep); want += clamp(away, -1.2, 1.2) * k * 2.2; ty += Math.sign(ey || 1) * k * 2.5; }
    const look = 3 + b.v * 1.6, g = Math.max(c.ground(b.x, b.z), c.ground(b.x + fx(b.yaw) * look, b.z + fz(b.yaw) * look)); if (g > -p.deep * 0.55) want += p.turn * 3 * (want >= 0 ? 1 : -1); const lo = Math.min(p.top - 0.2, g + p.room); ty = clamp(ty + 0.5 * Math.sin(b.seed + c.t * 0.23), lo, p.top);
    b.yr = damp(b.yr, clamp(want, -p.turn, p.turn), p.k === 'dolphin' ? 2.6 : 1.3, dt); b.yaw = wrapPi(b.yaw + b.yr * dt); b.v = damp(b.v, p.v * boost, 0.7, dt); b.vy = damp(b.vy, clamp((ty - b.y) * 0.45, -b.v * 0.45, b.v * 0.45), 1.1, dt);
    if (b.loop > 0) { // a slow somersault, belly to the light
      const T = 6.5, a = smooth(0, 1, 1 - b.loop) * TAU, a1 = smooth(0, 1, 1 - Math.max(0, b.loop - dt / T)) * TAU, R = b.size * 1.05; b.loop = Math.max(0, b.loop - dt / T); b.pitch = a1; const f = (Math.sin(a1) - Math.sin(a)) * R + b.v * 0.25 * dt; b.x += fx(b.yaw) * f; b.z += fz(b.yaw) * f; b.y += (Math.cos(a) - Math.cos(a1)) * R; b.yr = damp(b.yr, 0, 3, dt); b.vy = 0; b.roll = damp(b.roll, 0, 2, dt); if (b.loop <= 0) b.pitch = 0; return d;
    }
    b.y = Math.min(p.top + 0.3, b.y + b.vy * dt); b.pitch = damp(b.pitch, Math.atan2(b.vy, b.v), 3, dt); b.roll = damp(b.roll, clamp(b.yr * p.bank, -0.75, 0.75), 1.8, dt); const h = b.v * Math.cos(b.pitch) * dt; b.x += fx(b.yaw) * h; b.z += fz(b.yaw) * h; return d;
  }
  private updateVisits(c: Ctx) {
    const { cam, dt } = c, r = this.r;
    if (c.under) {
      const fresh = !this.was; if (fresh) { this.wait = Math.min(this.wait, r.range(2, 5)); this.jellyT = Math.min(this.jellyT, r.range(3, 10)); } this.wait -= dt; this.jellyT -= dt; const sea = -c.ground(cam.x, cam.z);
      if (this.wait < 0 && !this.alarm && this.visits.length < (this.tier >= 2 ? 2 : 1) && !this.visits.some((v) => v.st !== 'go')) { const L = PLANS.filter((p) => sea > p.deep && !this.last.includes(p.k) && (this.tier > 0 || p.simple)); if (!L.length) { this.last.length = Math.min(1, this.last.length); this.wait = 3; } else { let w = 0; for (const p of L) w += p.w; let q = r.next() * w; const p = L.find((k) => (q -= k.w) <= 0) ?? L[0]; this.wait = this.visit(c, p.k) ? r.range(16, 30) : 4; } }
      if (this.jellyT < 0 && this.tier > 0) this.jellyT = this.swarm(c) ? r.range(70, 130) : 8;
    } this.was = c.under;
    for (const v of this.visits) {
      const p = v.p, a = v.m[0], md = MODELS[p.k]; v.t += dt; v.life += dt; const dx = a.x - cam.x, dz = a.z - cam.z, d = hyp(dx, dz); let gx: number, gy: number, gz: number;
      if (!c.under || v.life > 120 || this.alarm) v.st = 'go';
      if (v.st === 'come') { // aim beside the diver, on the side it will swim round
        const b = yawTo(dx, dz) + v.dir * clamp(1.5 - d / 60, 0.5, 1.5), q = v.near + 1; gx = cam.x + fx(b) * q; gz = cam.z + fz(b) * q; gy = cam.y + 0.6; if (d < v.near + 5) { v.st = v.stay > 0 ? 'stay' : 'go'; v.t = 0; }
      } else if (v.st === 'stay') { const b = yawTo(dx, dz) + v.dir * 0.75, q = v.near + 1.6 + Math.sin(v.t * 0.4); gx = cam.x + fx(b) * q; gz = cam.z + fz(b) * q; gy = cam.y + 1.2 * Math.sin(v.t * 0.35 + a.seed); if (v.t > v.stay || d > v.near * 3 + 12) v.st = 'go'; if (p.k === 'manta' && this.tier > 0) for (const b2 of v.m) { b2.cool -= dt; if (b2.cool < 0 && b2.loop <= 0 && b2.y + b2.size * 2.3 < -0.8 && Math.abs(b2.pitch) < 0.12) { b2.loop = 1; b2.cool = 99; } } }
      else { gx = a.x + fx(a.yaw - v.dir * 0.12) * 30 + dx * 0.3; gz = a.z + fz(a.yaw - v.dir * 0.12) * 30 + dz * 0.3; gy = a.y + (p.k === 'whale' ? 0 : -0.5); }
      v.gx = gx; v.gy = gy; v.gz = gz; const h = this.herd(p.k, 10), rx = -fz(a.yaw), rz = fx(a.yaw), far = clamp(d / (p.near[1] * 3), 1, 1.75);
      for (let i = 0; i < v.m.length; i++) {
        const b = v.m[i]; let tx = gx, ty = gy, tz = gz, bo = far; if (i) { tx = a.x + rx * b.ox - fx(a.yaw) * b.oz + fx(a.yaw) * 9; tz = a.z + rz * b.ox - fz(a.yaw) * b.oz + fz(a.yaw) * 9; ty = a.y + b.oy; const lag = (a.x - fx(a.yaw) * b.oz - b.x) * fx(a.yaw) + (a.z - fz(a.yaw) * b.oz - b.z) * fz(a.yaw); bo = (a.v / p.v) * clamp(1 + lag * 0.07, 0.7, 1.5); }
        const e = this.steer(c, p, b, tx, ty, tz, bo); b.s = clamp(b.s + (v.st === 'go' && (e > p.from * 0.85 || (!c.under && v.t > 4)) ? -dt * 0.4 : dt * 0.4), 0, 1);
        // wing beats: turtles and rays flap a few times, then glide
        const glide = p.k === 'dolphin' || p.k === 'whale' ? 1 : 0.62 + 0.38 * Math.sin(c.t * 0.42 + b.seed), work = sat(0.5 + glide * 0.5 + Math.max(0, b.pitch) * 0.8); b.ph += dt * md.rate * (0.62 + 0.38 * work) * (0.6 + 0.4 * (b.v / p.v)); const beat = md.beat * (p.k === 'dolphin' || p.k === 'whale' ? 0.8 + 0.3 * (b.v / p.v) : 0.45 + 0.6 * work), s = b.s * b.s * (3 - 2 * b.s);
        h.put(b.x, b.y, b.z, b.yaw, b.pitch, b.roll, b.size * s, b.ph, beat, clamp(-b.yr * (p.k === 'whale' ? 1.6 : 0.85), -0.7, 0.7), p.k === 'dolphin' || p.k === 'whale' ? clamp(b.vy * -0.02, -0.1, 0.1) : 0);
        if (e < 26 && c.under && Math.random() < dt * (p.k === 'dolphin' ? 2.5 : p.k === 'whale' ? 3 : 0.5)) c.parts.add(b.x + fx(b.yaw) * b.size * 0.42, b.y + b.size * 0.06, b.z + fz(b.yaw) * b.size * 0.42, 0, 0.6, 0, 0.03 + Math.random() * 0.05, 3, 0.75, 0.97, 1, 0.6, 0.01, -0.25);
      }
    }
    this.visits = this.visits.filter((v) => !(v.st === 'go' && v.m.every((b) => b.s <= 0)));
    if (this.jelly) this.jelly.update(c);
  }

  // ------------------------------------------------------------------ above the water
  private dolphins(c: Ctx) {
    const { cam, dt, t } = c, r = this.r; let q = c.ships[0], best = 1e9; for (const s of c.ships) { const d = hyp(s.x - cam.x, s.z - cam.z); if (d < best && s.sink < 0.1) { best = d; q = s; } } const sp = q && spec(q), ok = !!q && !c.under && best < 45 && q.v > 2.6 && -c.ground(q.x + fx(q.yaw) * 14, q.z + fz(q.yaw) * 14) > 6 && c.storm < 0.5 && !this.alarm;
    if (ok && !this.pod.length && (this.podT -= dt) < 0) { const n = [0, 2, 4, 5][this.tier], side = r.chance(0.5) ? 1 : -1; for (let i = 0; i < n; i++) { const a = q.yaw + side * r.range(1.3, 2.3), d = r.range(26, 40); this.pod.push({ x: q.x + fx(a) * d, y: -3, z: q.z + fz(a) * d, yaw: q.yaw, v: q.v, ph: r.range(0, 9), cyc: r.range(0, TAU), rate: r.range(1.75, 2.15), lift: 0, side: (i % 2 ? -side : side) * (sp.B / 2 + r.range(2.4, 4.4) + (i >> 1) * 1.6), along: -sp.L * r.range(-0.15, 0.5), s: 0, was: false, size: r.range(3.1, 3.8), seed: r.range(0, 99) }); } this.podLife = r.range(28, 46); this.podT = r.range(45, 95); }
    if (!this.pod.length) return; const h = this.herd('dolphin', 10); this.podLife -= dt; const go = this.podLife < 0 || !ok;
    for (const b of this.pod) {
      // each one holds a place beside the hull, drifting a little, and leaps in its own time
      const al = b.along + Math.sin(t * 0.21 + b.seed) * 3, sd = b.side + Math.sign(b.side) * (0.8 + 0.8 * Math.sin(t * 0.33 + b.seed * 2)); let want = b.yaw, v = Math.max(3.5, b.v * 0.98);
      if (q && !go) { const rx = -fz(q.yaw), rz = fx(q.yaw), tx = q.x + rx * sd - fx(q.yaw) * al, tz = q.z + rz * sd - fz(q.yaw) * al, ex = tx - b.x, ez = tz - b.z, ahead = ex * fx(q.yaw) + ez * fz(q.yaw), off = ex * rx + ez * rz; v = clamp(q.v + ahead * 0.5, 2.5, 15); want = q.yaw - clamp(off * 0.11, -0.7, 0.7); } else if (q) want = b.yaw + (Math.sign(b.side) < 0 ? 0.5 : -0.5);
      b.v = damp(b.v, v, 1.1, dt); const y0 = b.yaw; b.yaw += wrapPi(want - b.yaw) * (1 - Math.exp(-1.6 * dt)); b.x += fx(b.yaw) * b.v * dt; b.z += fz(b.yaw) * b.v * dt; b.cyc += b.rate * dt; b.ph += dt * (5 + b.v * 0.35);
      const big = 0.5 + 0.5 * Math.sin(Math.floor(b.cyc / TAU) * 2.4 + b.seed), want2 = go ? 0 : 1.35 + 1.15 * big; b.lift = damp(b.lift, want2, 0.9, dt); b.s = clamp(b.s + (go ? -dt * 0.35 : dt * 0.6), 0, 1); const w = waveHeight(b.x, b.z, t), sn = Math.sin(b.cyc), A = b.lift, base = -0.9 - (1 - b.s) * 3, y = w * (0.4 + 0.6 * sat(1 - Math.abs(sn))) + base + A * sn * (sn > 0 ? 1 : 0.55), vy = A * b.rate * Math.cos(b.cyc) * (sn > 0 ? 1 : 0.55), pitch = Math.atan2(vy, Math.max(3, b.v)) * 1.1; b.y = y;
      const out = y > w - 0.1, sx = b.x + fx(b.yaw) * b.size * 0.3, sz = b.z + fz(b.yaw) * b.size * 0.3; if (out !== b.was && b.s > 0.4) { spray(c, sx, w, sz, fx(b.yaw) * b.v, fz(b.yaw) * b.v, out ? 0.7 : 1.15); if (!out) sound.play('splash', b.x, w, b.z, 0.35); } b.was = out; if (out && Math.random() < dt * 30) c.parts.add(b.x - fx(b.yaw) * b.size * 0.3, y - 0.1, b.z - fz(b.yaw) * b.size * 0.3, fx(b.yaw) * b.v * 0.5, 0.2, fz(b.yaw) * b.v * 0.5, 0.07 + Math.random() * 0.07, 0.7, 0.9, 0.98, 1, 0.8, 0, 9);
      OFF.x = b.x; OFF.y = y; OFF.z = b.z; if (offHulls(c.ships, OFF, 0, 0.75)) { b.x = OFF.x; b.z = OFF.z; }
      h.put(b.x, y, b.z, b.yaw, pitch, Math.sin(b.cyc * 0.5 + b.seed) * 0.16, b.size * smooth(0, 1, b.s), b.ph, 0.055, clamp(((y0 - b.yaw) / Math.max(dt, 0.004)) * 0.5, -0.4, 0.4), -0.3 * sn * sat(A));
    }
    if (go && this.pod.every((b) => b.s <= 0)) this.pod = [];
  }
  private flyers(c: Ctx) {
    const { dt, t, cam } = c, r = this.r; let q = null as null | (typeof c.ships)[0]; for (const s of c.ships) if (s.v > 3.6 && s.sink < 0.1 && hyp(s.x - cam.x, s.z - cam.z) < 40) q = s;
    if (q && !c.under && c.storm < 0.6 && !this.alarm && (this.skipT -= dt) < 0 && !this.skip.length) { const L = spec(q).L, n = [3, 5, 7, 9][this.tier] + Math.floor(r.next() * [0, 3, 5, 3][this.tier]), side = r.chance(0.5) ? 1 : -1; for (let i = 0; i < n; i++) { const a = r.range(-2, 7), b = side * r.range(2.2, 5.5); this.skip.push({ x: q.x + fx(q.yaw) * (L / 2 + a) - fz(q.yaw) * b, z: q.z + fz(q.yaw) * (L / 2 + a) + fx(q.yaw) * b, yaw: q.yaw - side * r.range(0.1, 0.55), v: q.v + r.range(3, 5.5), t: -r.range(0, 1.3), life: r.range(1.7, 3.1), h: r.range(1.1, 2.3), ph: r.range(0, 9), y: 0 }); } this.skipT = r.range(9, 20); }
    if (!this.skip.length) return; const h = this.herd('flying', 12);
    for (const b of this.skip) { const t0 = b.t; b.t += dt; if (b.t < 0) continue; const u = b.t / b.life; b.x += fx(b.yaw) * b.v * dt; b.z += fz(b.yaw) * b.v * dt; b.yaw += Math.sin(b.ph + b.t * 1.3) * 0.12 * dt; const w = waveHeight(b.x, b.z, t); if (t0 < 0 || (u >= 1 && t0 / b.life < 1)) { spray(c, b.x, w, b.z, fx(b.yaw) * b.v * 0.5, fz(b.yaw) * b.v * 0.5, 0.35); if (t0 < 0 && Math.random() < 0.3) sound.play('splash', b.x, w, b.z, 0.12); } const f = Math.sin(Math.PI * sat(u)), y = w - 0.12 + b.h * Math.pow(f, 0.65), y0 = b.y; b.y = y; const vy = t0 < 0 ? 2 : (y - y0) / Math.max(dt, 0.004); b.ph += dt * 30; h.put(b.x, y, b.z, b.yaw, clamp(vy * 0.07, -0.5, 0.5), 0.1 * Math.sin(b.t * 2.4 + b.ph * 0.02), 0.85 * smooth(0, 0.06, u) * (1 - smooth(0.97, 1, u)), b.ph, 0.03 + 0.05 * (1 - f)); }
    this.skip = this.skip.filter((b) => b.t < b.life);
  }
  /** Far away: two or three breaths at the surface, then the tail goes up and it dives. */
  spouter(c: Ctx, d = 0): boolean { const r = this.r; for (let i = 0; i < 6; i++) { const a = c.yaw + r.range(-0.6, 0.6), q = d || r.range(60, 105), x = c.cam.x + fx(a) * q, z = c.cam.z + fz(a) * q, yaw = a + (r.chance(0.5) ? 1 : -1) * r.range(1.1, 1.9); if (-c.ground(x, z) < 15 || -c.ground(x + fx(yaw) * 45, z + fz(yaw) * 45) < 15) continue; this.blow = { x, z, yaw, t: 0, size: 16, spout: 0 }; return true; } return false; }
  private whale(c: Ctx) {
    const { dt, t, cam } = c; if (!this.blow) { if (!c.under && !this.alarm && -c.ground(cam.x, cam.z) > 9 && (this.blowT -= dt) < 0) this.blowT = this.spouter(c) ? this.r.range(70, 140) : 6; return; }
    const b = this.blow, L = b.size; b.t += dt; const v = 2.3, T = b.t; b.x += fx(b.yaw) * v * dt; b.z += fz(b.yaw) * v * dt; if (T < 24) for (const k of [0.36, 0.1, -0.15, -0.4]) { const ox = fx(b.yaw) * L * k, oz = fz(b.yaw) * L * k; OFF.x = b.x + ox; OFF.y = -1; OFF.z = b.z + oz; if (offHulls(c.ships, OFF, 0, L * 0.11)) { b.x = OFF.x - ox; b.z = OFF.z - oz; } } const w = waveHeight(b.x, b.z, t) * 0.7; if (T > 13) b.yaw = dampAngle(b.yaw, yawTo(b.x - cam.x, b.z - cam.z), 0.4, dt); let near = 1e9; for (const s of c.ships) near = Math.min(near, hyp(s.x - b.x, s.z - b.z)); if ((near < 34 || this.alarm) && T < 19) b.t += dt * 3; // in a hurry to be gone
    // it turns away before the last dive, so that the whole tail is seen. The timeline: y of the middle and the tilt, each a sum of smooth steps
    const roll = (a: number) => Math.exp(-Math.pow((T - a) / 2.1, 2)), up = smooth(0, 4, T), dive = smooth(19, 23.5, T), deep = smooth(23.6, 30, T); const y = w - 9 + up * 8.3 + 0.45 * (roll(4) + roll(10) + roll(16)) - dive * 1.2 - deep * 13, pitch = 0.2 * (1 - smooth(2, 5, T)) + 0.05 * Math.sin(T * 1.05) - dive * 1.12 + deep * 0.1, arch = 0.14 * smooth(20.5, 24, T) - 0.07 * smooth(17, 19.5, T) * (1 - smooth(20.5, 23, T)) - 0.04;
    for (let i = 0; i < 3; i++) { const a = 3.6 + i * 6; if (T > a && T < a + 1.3) { const q = 1 - (T - a) / 1.3; if (b.spout <= i) { b.spout = i + 1; sound.play('splash', b.x, 0, b.z, 1.1); } for (let k = 0; k < 2; k++) if (Math.random() < 0.35 + 50 * dt) c.parts.add(b.x + fx(b.yaw) * L * 0.33, w + 0.4, b.z + fz(b.yaw) * L * 0.33, (Math.random() - 0.5) * 1.3 - fx(b.yaw) * 0.4, (6 + Math.random() * 4.5) * (0.4 + 0.6 * q), (Math.random() - 0.5) * 1.3 - fz(b.yaw) * 0.4, 0.28, 2.1, 0.9, 0.96, 1, 0.5, 1.05, 4.2); } }
    if (dive > 0.3 && deep < 0.75 && Math.random() < dt * 40) { const a = Math.random() - 0.5; c.parts.add(b.x - fx(b.yaw) * L * 0.3 + fz(b.yaw) * a * 4, w + 4.2 * (1 - deep) * dive, b.z - fz(b.yaw) * L * 0.3 - fx(b.yaw) * a * 4, 0, -0.4, 0, 0.12, 1.1, 0.92, 0.98, 1, 0.75, 0.05, 7); } if (T > 27 && T - dt <= 27) { c.parts.splash(b.x - fx(b.yaw) * 3, w, b.z - fz(b.yaw) * 3, 2.2); sound.play('splash', b.x, 0, b.z, 1.2); }
    const h = this.herd('whale', 10); h.put(b.x, y, b.z, b.yaw, pitch, 0.06 * Math.sin(T * 0.7), L, T * MODELS.whale.rate, 0.035, 0, arch); if (T > 31 || c.under) { this.blow = null; this.blowT = Math.max(this.blowT, 20); }
  }
  /** the kraken or the giant shark is about: gentle animals keep away */ private alarm = false;
  update(c: Ctx) {
    if (hyp(c.cam.x - this.cx, c.cam.z - this.cz) > 60) { this.visits = []; this.pod = []; this.skip = []; this.blow = null; if (this.jelly) this.jelly.on = false; this.was = false; } this.cx = c.cam.x; this.cz = c.cam.z; // teleported: start afresh
    this.alarm = c.mobs.some((m) => m.type === 'k' || m.type === 't' || m.type === 'm' || m.type === 'w');
    for (const h of this.herds.values()) h.begin(); this.updateVisits(c); if (this.tier > 0) { this.dolphins(c); this.flyers(c); this.whale(c); } for (const h of this.herds.values()) h.end();
  }
}
