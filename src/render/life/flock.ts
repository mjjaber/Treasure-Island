import { sound } from '../../core/audio';
import { clamp, hyp, sat, TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import { Island } from '../../world/world';
import { waveHeight } from '../../world/waves';
import type { Ctx } from '../ctx';
import { ease, near, swing, turn } from './rig';
import { gulls, parrots, pelicans } from './species';

/** Is there nothing solid within r of a spot? */
export function free(i: Island, x: number, z: number, r: number, y = -1e9) {
  const L = i.grid.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)); if (!L) return true;
  for (const s of L) { if (s.y1 < y + 0.1) continue; const dx = x - s.x, dz = z - s.z; if (!s.hw) { if (dx * dx + dz * dz < (s.hd + r) ** 2) return false; } else if (Math.abs(dx * s.c - dz * s.s) < s.hw + r && Math.abs(dx * s.s + dz * s.c) < s.hd + r) return false; }
  return true;
}
interface Spot { x: number; y: number; z: number; kind: 'post' | 'ground' | 'water'; taken: boolean; }
/** Places on an island where gulls like to sit: piles, lamps and planks of the pier, lamp posts, walls of the forts. */
function perches(i: Island): Spot[] {
  const S: Spot[] = [], add = (x: number, y: number, z: number, kind: Spot['kind'] = 'post') => S.push({ x, y, z, kind, taken: false });
  if (i.type === 'haven') {
    const D = i.dock, L = D.len, at = (l: number, d: number, y: number, k: Spot['kind'] = 'post') => add(D.x - D.dz * l + D.dx * d, D.y + y, D.z + D.dx * l + D.dz * d, k);
    for (let d = 1, n = 0; d <= L - 6.5; d += 4.6, n++) if (n % 2 === 0) { at(2.08, d, 1.02); at(-2.08, d, 1.02); } for (const l of [-6.85, 6.85]) for (const d of [0.25, 5.75]) at(l, L - d, 1.12); for (const [l, d] of [[-5.2, 2.4], [4.4, 1.2], [1.2, 4.6], [-1, 9], [1.1, 17], [0.3, 31]]) at(l, L - d, 0.01, 'ground');
    for (const d of i.decor) if (d.k === 'lamp') add(d.x, d.y + 3.25, d.z); else if (d.k === 'pierlamp') { const c = Math.cos(d.yaw), s = Math.sin(d.yaw); add(d.x + 0.42 * c, d.y + 3.26, d.z - 0.42 * s); }
  } else if (i.type === 'fort') for (let k = 0; k < 20; k++) { const a = (k % 5) * 7.4 - 15, q = k < 5 ? [a, 22.2] : k < 10 ? [22.2, a + 3] : k < 15 ? [-22.2, a] : [a < 0 ? a - 2 : a + 4, -22.2], p = i.fortPoint(q[0], q[1]); add(p.x, 14.01, p.z, 'ground'); }
  return S;
}

const enum St { Air, Land, Sit }
interface Bird {
  x: number; y: number; z: number; /** speed ahead and up */ sp: number; vy: number; yaw: number; om: number; roll: number; pitch: number;
  ph: number; am: number; fold: number; leg: number; hy: number; hp: number; walk: number; tail: number; s: number;
  st: St; /** time left in this state */ tm: number; /** hard climb after leaving the ground */ up: number; spot: Spot | null; /** circle it follows in the air */ a: number; R: number; h: number; ox: number; oz: number; dir: number;
  /** what it does while it sits */ look: number; nod: number; act: number; go: number; to: number; size: number; dye: [number, number, number]; burst: number; fx: number; fy: number; fz: number; fv: number; /** how far the body is above the feet */ lift: number;
}
/** Is there a ship, or one about to be? */
const aboard = (c: Ctx, x: number, z: number, more: number) => c.ships.some((s) => hyp(s.x - x, s.z - z) < (s.kind === 'brig' ? 13.5 : 9.5) + more);
/** Gulls: they circle on the wind, come down to sit on piles, planks, sand and water, and leave when somebody comes too close. */
export class Gulls {
  herd = gulls(24); private B: Bird[] = []; private r = new Rng(77); private spots: Spot[] = []; private isl: Island | null = null; private cx = 0; private cz = 0; private fresh = true; private lx = 0; private lz = 0;
  constructor() {
    const r = this.r; for (let i = 0; i < 24; i++) { const young = i % 5 === 3; this.B.push({ x: 0, y: 30, z: 0, sp: 7, vy: 0, yaw: r.next() * TAU, om: 0, roll: 0, pitch: 0, ph: r.next() * TAU, am: 0, fold: 0, leg: 0, hy: 0, hp: 0, walk: 0, tail: 0, s: 0, st: St.Air, tm: 2 + r.next() * 40, up: 0, spot: null, a: r.next() * TAU, R: 16 + r.next() * 34, h: 9 + r.next() * 20, ox: (r.next() - 0.5) * 50, oz: (r.next() - 0.5) * 50, dir: r.chance(0.5) ? 1 : -1, look: 0, nod: 0, act: 0, go: 0, to: 0, size: 0.92 + r.next() * 0.2, dye: young ? [0.86, 0.74, 0.6] : [1, 1, 1], burst: r.next() * 9, fx: 0, fy: 0, fz: 0, fv: 0, lift: 0 }); }
  }
  private find(c: Ctx, near: number, far: number): Spot | null {
    const r = this.r, i = c.isl; if (this.spots.length && r.chance(0.72)) for (let k = 0; k < 8; k++) { const s = this.spots[Math.floor(r.next() * this.spots.length)], d = hyp(s.x - c.cam.x, s.z - c.cam.z); if (!s.taken && d > near && d < far + 20) return s; }
    for (let k = 0; k < 10; k++) { const a = r.next() * TAU, d = near + r.next() * (far - near), x = c.cam.x + Math.cos(a) * d, z = c.cam.z + Math.sin(a) * d, g = c.ground(x, z); if (g > 0.5 && g < 1.5 && free(i, x, z, 0.4)) return { x, y: g, z, kind: 'ground', taken: false }; if (g < -1.4 && c.storm < 0.3 && k > 4 && !aboard(c, x, z, 14)) return { x, y: 0, z, kind: 'water', taken: false }; } return null;
  }
  private leave(b: Bird, c: Ctx, scared: boolean) {
    if (b.st === St.Sit) { b.up = 1.5; b.vy = 1.2; b.sp = 1.4; if (scared && Math.random() < 0.6) sound.play('gull', b.x, b.y, b.z, 1.2); if (scared) b.to = Math.atan2(c.cam.x - b.x, c.cam.z - b.z) + (this.r.next() - 0.5) * 1.1; else b.to = b.yaw; }
    else if (b.fv) { b.sp = hyp(b.fx, b.fz); b.vy = b.fy; b.up = 1.2; b.to = b.yaw; } // it was about to touch down: climb away again
    b.fv = 0; if (b.spot) b.spot.taken = false; b.spot = null; b.st = St.Air; b.tm = 14 + this.r.next() * 32; b.act = 0;
  }
  update(c: Ctx, count: number) {
    const H = this.herd, r = this.r, dt = Math.min(c.dt, 0.05), sea = c.shore > 170, { cam } = c; H.begin();
    if (hyp(cam.x - this.lx, cam.z - this.lz) > 120) { this.fresh = true; for (const b of this.B) { if (b.spot) b.spot.taken = false; b.spot = null; } } this.lx = cam.x; this.lz = cam.z; // carried off to another place
    if (c.isl !== this.isl) { this.isl = c.isl; this.spots = perches(c.isl); }
    // the flock keeps to the coast, or to the ship when there is no land near
    const i = c.isl, dx = cam.x - i.x, dz = cam.z - i.z, d = hyp(dx, dz) || 1, k = sea ? 1 : Math.min(1, (i.r * 0.95) / d); const tx = i.x + dx * k, tz = i.z + dz * k; if (this.fresh || hyp(tx - this.cx, tz - this.cz) > 160) { this.cx = tx; this.cz = tz; } else { this.cx = ease(this.cx, tx, 0.5, dt); this.cz = ease(this.cz, tz, 0.5, dt); }
    const want = Math.round(count * (sea ? 0.4 : 1)), asleep = c.night > 0.6;
    for (let n = 0; n < this.B.length; n++) {
      const b = this.B[n], on = n < want, cd = hyp(b.x - cam.x, b.z - cam.z); b.s = ease(b.s, on ? 1 : 0, 1.4, dt); if (!on && b.s < 0.02) continue;
      if (this.fresh || cd > 210) { // far out of sight: start again somewhere on the edge of view
        if (b.spot) b.spot.taken = false; b.spot = null; const a = r.next() * TAU, R = this.fresh ? 20 + r.next() * 60 : 110 + r.next() * 50; b.x = cam.x + Math.cos(a) * R; b.z = cam.z + Math.sin(a) * R; b.y = Math.max(0, c.ground(b.x, b.z)) + b.h; b.st = St.Air; b.sp = 7; b.vy = 0; b.fold = b.leg = b.fv = b.lift = 0; b.up = b.go = b.look = b.nod = 0; b.yaw = r.next() * TAU; b.s = this.fresh ? 1 : 0;
        if (this.fresh && n % 9 < 5) { const s = this.find(c, 7, 50); if (s) { s.taken = true; b.spot = s; b.x = s.x; b.y = s.y; b.z = s.z; b.st = St.Sit; b.sp = 0; b.fold = b.leg = 1; b.lift = s.kind === 'water' ? 0.03 : 0.22 * b.size; b.tm = 8 + r.next() * 60; b.am = 0; } } }
      if (b.spot?.kind === 'water' && aboard(c, b.x, b.z, 5)) this.leave(b, c, true); // a ship is coming
      b.tm -= dt; let wantYaw = b.yaw, sp = 7.6, vy = 0, am = 0, rate = 15.5, fold = 0, leg = 0, hy = 0, hp = 0, walk = 0, tail = 0, pitch = 0, roll = 0;
      if (b.st === St.Air) {
        b.a += ((b.dir * b.sp) / b.R) * dt; const X = this.cx + b.ox + Math.cos(b.a) * b.R, Z = this.cz + b.oz + Math.sin(b.a) * b.R, g = Math.max(0, c.ground(b.x - Math.sin(b.yaw) * 9, b.z - Math.cos(b.yaw) * 9)), Y = g + b.h + Math.sin(c.t * 0.21 + n) * 3; wantYaw = Math.atan2(b.x - X, b.z - Z); if (hyp(X - b.x, Z - b.z) > 30 && sea) sp = 12;
        vy = clamp((Y - b.y) * 0.4, -2, 1.8); b.burst -= dt; if (b.burst < -1.6 - (n % 3) * 0.5) b.burst = 2.5 + r.next() * 6; am = b.burst < 0 ? 0.75 : 0; if (vy > 0.7) am = Math.max(am, 0.8);
        if (b.up > 0) { b.up -= dt; am = 1.15; rate = 24; vy = 2.7; sp = 6; wantYaw = b.to; tail = 0.25; leg = b.up > 0.9 ? 1 : 0; }
        if (b.tm < 0) { const s = this.find(c, asleep ? 9 : 10, 46); b.tm = 6 + r.next() * 9; if (s) { s.taken = true; b.spot = s; b.st = St.Land; b.tm = 30; } }
      } else if (b.st === St.Land) {
        const s = b.spot!, Y = s.kind === 'water' ? waveHeight(s.x, s.z, c.t) + 0.03 : s.y, D = hyp(s.x - b.x, s.z - b.z), H3 = b.y - Y; if (hyp(s.x - cam.x, s.z - cam.z) < 5 || b.tm < 0) { this.leave(b, c, false); }
        else if (b.fv || (D < 2.6 && H3 < 2.4)) { // the last metres: float onto the spot
          if (!b.fv) { b.fv = 1; b.fx = -Math.sin(b.yaw) * b.sp; b.fz = -Math.cos(b.yaw) * b.sp; b.fy = b.vy; } const w = 3.4; b.fx += ((s.x - b.x) * w * w - 2 * w * b.fx) * dt; b.fy += ((Y - b.y) * w * w - 2 * w * b.fy) * dt; b.fz += ((s.z - b.z) * w * w - 2 * w * b.fz) * dt; b.x += b.fx * dt; b.y += b.fy * dt; b.z += b.fz * dt; const e = hyp(s.x - b.x, s.z - b.z) + Math.abs(Y - b.y); am = sat(e * 1.6) * 0.95; rate = 23; pitch = sat(e) * 0.55; leg = 1; tail = 0.5 * sat(e * 2); sp = b.sp = b.vy = 0;
          if (e < 0.04) { b.st = St.Sit; b.fv = 0; b.tm = (asleep ? 60 : 14) + r.next() * 50; b.act = 1; b.go = 0; b.look = b.nod = 0; b.to = b.yaw; }
        } else { wantYaw = Math.atan2(b.x - s.x, b.z - s.z); sp = clamp(D * 0.5, 2.4, 7.6); vy = clamp((Y + Math.min(5, D * 0.22) - b.y) * 0.9, -2.8, 1.6); const near = sat(1.4 - D / 9); am = near * 0.9; rate = 15.5 + near * 7; pitch = near * 0.4; leg = sat(1.3 - D / 7); tail = near * 0.5; }
      } else {
        const s = b.spot!; fold = 1; leg = s.kind === 'water' ? 0.2 : 1; rate = 9; sp = 0;
        if ((b.act -= dt) < 0) { const q = r.next(); b.act = 0.7 + r.next() * 2.6; b.nod = 0; b.go = 0; if (q < 0.5) b.look = (r.next() - 0.5) * 2.2; else if (q < 0.68 && s.kind !== 'water') { b.nod = 1.15; b.act = 0.5 + r.next() * 0.6; } else if (q < 0.8) { b.look = r.chance(0.5) ? 2.2 : -2.2; b.nod = 0.5; } else if (s.kind === 'ground') { b.go = 1; b.to = b.yaw + (r.next() - 0.5) * 2.4; b.look = 0; } else b.look = 0; }
        hy = b.look; hp = -b.nod; if (asleep) { hy = 2.5; hp = -0.25; }
        if (s.kind === 'water') { const e = 0.3, w0 = waveHeight(b.x, b.z, c.t); b.y = w0 + 0.035; pitch = clamp((waveHeight(b.x - Math.sin(b.yaw) * e, b.z - Math.cos(b.yaw) * e, c.t) - w0) / e, -0.5, 0.5) * 0.7; roll = clamp(-(waveHeight(b.x + Math.cos(b.yaw) * e, b.z - Math.sin(b.yaw) * e, c.t) - w0) / e, -0.5, 0.5) * -0.7; wantYaw = b.yaw + Math.sin(c.t * 0.2 + n) * 0.3; }
        else pitch = 0.16;
        if (b.go && !asleep && s.kind !== 'water') { const X = b.x - Math.sin(b.yaw) * 0.5, Z = b.z - Math.cos(b.yaw) * 0.5, deck = s.y > 13 || Math.abs(s.y - 1.36) < 0.02 && i.type === 'haven', g = deck ? s.y : c.ground(X, Z); wantYaw = b.to; if (!deck && (g < 0.25 || g > 2.2 || !free(i, X, Z, 0.3)) || (deck && hyp(X - s.x, Z - s.z) > 0.8)) { b.to = b.yaw + 2; b.go = hyp(X - s.x, Z - s.z) > 0.8 && deck ? 0 : 1; } else { walk = 1; } sp = walk * 0.42; if (!deck) b.y = ease(b.y, c.ground(b.x, b.z), 12, dt); }
        const q = hyp(b.x - cam.x, b.z - cam.z); if ((q < 4.2 && Math.abs(b.y - cam.y) < 4.5) || b.tm < 0) { const scared = b.tm >= 0; this.leave(b, c, scared); fold = 0; if (scared) for (const o of this.B) if (o !== b && o.st === St.Sit && hyp(o.x - b.x, o.z - b.z) < 7) o.tm = Math.min(o.tm, 0.12 + r.next() * 0.5); }
      }
      // one smooth body for all states
      const dy = turn(b.yaw, wantYaw); b.om = ease(b.om, clamp(dy * 1.7, -1.25, 1.25), b.st === St.Sit ? 6 : 2.6, dt); if (b.fv) b.om = ease(b.om, 0, 8, dt); b.yaw += b.om * dt; b.sp = ease(b.sp, sp, b.st === St.Sit ? 7 : 1.7, dt); b.vy = ease(b.vy, vy, 2.1, dt);
      if (!b.fv) { b.x -= Math.sin(b.yaw) * b.sp * dt; b.z -= Math.cos(b.yaw) * b.sp * dt; if (b.st !== St.Sit) b.y += b.vy * dt; }
      b.am = ease(b.am, am, b.up > 0 ? 11 : 4.5, dt); b.ph += dt * (b.st === St.Sit ? walk * 11 : rate); b.fold = ease(b.fold, fold, b.st === St.Sit ? 5 : 11, dt); b.leg = ease(b.leg, leg, 5, dt); b.hy = swing(b.hy, hy, 8, 7, dt); b.hp = swing(b.hp, hp, 10, 9, dt); b.walk = ease(b.walk, walk, 7, dt); b.tail = ease(b.tail, tail, 5, dt); b.roll = ease(b.roll, b.st === St.Sit ? roll : clamp(b.om * 0.62, -0.8, 0.8), b.st === St.Sit ? 6 : 3.5, dt); b.pitch = ease(b.pitch, pitch || clamp(b.vy * 0.07, -0.3, 0.3), 5, dt);
      b.lift = ease(b.lift, b.spot?.kind === 'water' ? 0.03 : b.st !== St.Air || b.up > 0 ? 0.22 * b.leg * b.size : 0, 12, dt); H.add(b.x, b.y + b.lift, b.z, b.yaw, b.pitch, b.roll, b.s * b.size * near(cd, 205, 40), [b.ph, b.am, b.fold, b.leg], [b.hy, b.hp, b.walk, b.tail], b.dye);
    }
    this.fresh = false; H.end();
  }
}

/** A line of pelicans that follows the coast just above the waves, and an old one that lives on a pile of every pier. */
export class Pelicans {
  herd = pelicans(6); private y = [5, 5, 5, 5]; private vy = [0, 0, 0, 0]; private s = 0; private home: Island | null = null; private hy = 0; private look = 0; private act = 0; private r = new Rng(5);
  update(c: Ctx, count: number) {
    const H = this.herd, dt = Math.min(c.dt, 0.05); H.begin(); if (!this.home) this.home = c.isl; const go = this.home !== c.isl || c.shore > 330 || c.night > 0.75; this.s = ease(this.s, go ? 0 : 1, 1.3, dt); if (this.s < 0.03 && this.home !== c.isl) this.home = c.isl; const i = this.home;
    const R = i.r * 1.12 + 16, v = 7.8 / R, at = (T: number) => { const a = T * v + i.id * 2, q = R + Math.sin(a * 3 + i.id) * 11 + Math.sin(a * 5) * 5; return [i.x + Math.cos(a) * q, i.z + Math.sin(a) * q]; };
    for (let n = 0; n < count && this.s > 0.01; n++) {
      const T = c.t - n * 0.42, [x, z] = at(T), [X, Z] = at(T + 0.5), [x2, z2] = at(T + 2.2), yaw = Math.atan2(x - X, z - Z), side = ((n % 2) * 2 - 1) * Math.ceil(n / 2) * 0.9, px = x + Math.cos(yaw) * side, pz = z - Math.sin(yaw) * side; let want = 2.6 + Math.sin(T * 0.3) * 0.7; const g = Math.max(c.ground(x2, z2), c.ground(x, z)); if (g > -0.6) want = Math.max(want, g + 9); const D = i.dock; if (i.type === 'haven' && hyp(x - D.x - D.dx * D.len * 0.6, z - D.z - D.dz * D.len * 0.6) < 42) want = 9.5;
      want += Math.max(0, waveHeight(px, pz, c.t)) * 0.9; const w = 1.25; this.vy[n] += ((want - this.y[n]) * w * w - 2 * w * this.vy[n]) * dt; this.y[n] += this.vy[n] * dt; const vy = this.vy[n], beat = sat(Math.sin(T * 0.62) * 2.2 - 0.5), am = Math.max(beat * 0.85, sat(vy * 0.6)), w2 = Math.atan2(X - x2, Z - z2);
      H.add(px, this.y[n], pz, yaw, clamp(vy * 0.07, -0.2, 0.25), clamp(turn(yaw, w2) * 1.1, -0.5, 0.5), this.s, [T * 7.6, am, 0, 0], [0, 0, 0, 0], [1, 1, 1]);
    }
    if (c.isl.type === 'haven' && count > 2) { const D = c.isl.dock, l = -6.85, d = D.len - 5.75; if ((this.act -= dt) < 0) { this.act = 2 + this.r.next() * 4; this.look = (this.r.next() - 0.5) * 2.4; } this.hy = ease(this.hy, this.look, 2.2, dt); H.add(D.x - D.dz * l + D.dx * d, D.y + 1.13 + 0.31, D.z + D.dx * l + D.dz * d, D.yaw + 2.2, 0.14, 0, near(hyp(D.x + D.dx * d - c.cam.x, D.z + D.dz * d - c.cam.z), 130, 35), [0, 0, 1, 1], [this.hy, -0.06 + Math.sin(c.t * 0.9) * 0.03, 0, Math.sin(c.t * 0.35) > 0.97 ? 0.2 : 0], [1, 1, 1]); }
    H.end();
  }
}

interface Flight { t: number; dur: number; ax: number; az: number; mx: number; mz: number; bx: number; bz: number; y0: number; y1: number; y2: number; red: number; }
const COAT: [number, number, number][] = [[0.86, 0.06, 0.03], [0.05, 0.34, 0.86], [0.1, 0.62, 0.16]];
/** Parrots cross the treetops in pairs; in every village two of them live on the notice board. */
export class Parrots {
  herd = parrots(10); private F: Flight[] = []; private r = new Rng(31); private hy = [0, 0]; private lk = [0, 0]; private nd = [0, 0]; private no = [0, 0]; private act = [0, 1];
  constructor() { for (let i = 0; i < 4; i++) this.F.push({ t: -1 - i * 4, dur: 0, ax: 0, az: 0, mx: 0, mz: 0, bx: 0, bz: 0, y0: 0, y1: 0, y2: 0, red: i % 3 }); }
  update(c: Ctx, pairs: number) {
    const H = this.herd, dt = Math.min(c.dt, 0.05), r = this.r; H.begin();
    for (let n = 0; n < pairs; n++) {
      const f = this.F[n]; f.t += dt; if (f.t < 0) continue;
      if (f.t >= f.dur) { if (f.dur) { f.dur = 0; f.t = -4 - r.next() * 12; continue; } if (c.night > 0.5 || c.shore > 30 || c.storm > 0.4) { f.t = -2; continue; } const a = r.next() * TAU, q = (r.next() - 0.5) * 44, C = Math.cos(a), S = Math.sin(a), L = 78; f.ax = c.cam.x + C * L - S * q; f.az = c.cam.z + S * L + C * q; f.bx = c.cam.x - C * L - S * q * 0.4; f.bz = c.cam.z - S * L + C * q * 0.4; f.mx = c.cam.x - S * q * 1.6; f.mz = c.cam.z + C * q * 1.6; let m = 0; for (let k = 0; k <= 10; k++) m = Math.max(m, c.ground(f.ax + ((f.bx - f.ax) * k) / 10, f.az + ((f.bz - f.az) * k) / 10)); f.y0 = Math.max(0, c.ground(f.ax, f.az)) + 9; f.y2 = Math.max(0, c.ground(f.bx, f.bz)) + 9; f.y1 = Math.max(f.y0, f.y2, m + 8) + 2 + r.next() * 3; f.dur = (L * 2) / 11.5; f.t = 0; f.red = Math.floor(r.next() * 3); }
      const at = (s: number, k: 'x' | 'y' | 'z') => { const u = 1 - s, [A, M, B] = k === 'x' ? [f.ax, f.mx, f.bx] : k === 'z' ? [f.az, f.mz, f.bz] : [f.y0, f.y1, f.y2]; return u * u * A + 2 * u * s * M + s * s * B; }, s = f.t / f.dur, e = 0.012, x = at(s, 'x'), y = at(s, 'y'), z = at(s, 'z'), dx = at(s + e, 'x') - x, dy = at(s + e, 'y') - y, dz = at(s + e, 'z') - z, yaw = Math.atan2(-dx, -dz), yw2 = Math.atan2(x - at(s - e, 'x'), z - at(s - e, 'z')) + Math.PI, g = sat(Math.min(s, 1 - s) * 7);
      for (const q of [0, 1]) { const o = q ? 0.95 : 0, w = q ? 0.5 + Math.sin(c.t * 0.9 + n) * 0.25 : 0, t = c.t + n * 3 + q * 1.7, glide = sat(Math.sin(t * 0.9) * 3 - 1.6); H.add(x + Math.sin(yaw) * o + Math.cos(yaw) * w * 1.6, y + Math.sin(t * 1.6) * 0.25, z + Math.cos(yaw) * o - Math.sin(yaw) * w * 1.6, yaw, Math.atan2(dy, hyp(dx, dz)) * 0.8, clamp(turn(yw2, yaw) * 12, -0.6, 0.6) + Math.sin(t * 0.7) * 0.12, g * 1.15, [t * 27, 0.85 * (1 - glide), 0, 0], [0, 0, 0, Math.sin(t * 1.3) * 0.06], COAT[(f.red + q * (n % 2)) % 3]); }
    }
    const b = c.isl.type === 'haven' ? c.isl.decor.find((d) => d.k === 'notice') : undefined;
    if (b && hyp(b.x - c.cam.x, b.z - c.cam.z) < 90) for (const q of [0, 1]) {
      if ((this.act[q] -= dt) < 0) { const p = r.next(); this.act[q] = 0.5 + r.next() * 2.2; this.lk[q] = p < 0.3 ? (q ? -1.3 : 1.3) : (r.next() - 0.5) * 2; this.nd[q] = p > 0.75 ? -0.7 : 0; if (c.night > 0.6) { this.lk[q] = 2.4; this.nd[q] = -0.3; } } this.hy[q] = swing(this.hy[q], this.lk[q], 11, 10, dt); this.no[q] = ease(this.no[q], this.nd[q], 7, dt); const C = Math.cos(b.yaw), S = Math.sin(b.yaw), lx = q ? 0.17 : -0.2, bob = Math.max(0, Math.sin(c.t * 1.1 + q)) ** 6 * Math.sin(c.t * 9) * 0.06 * (1 - c.night);
      H.add(b.x + lx * C, b.y + 2.39 + 0.1, b.z - lx * S, b.yaw + (q ? 0.35 : -0.3), 0.75, bob, near(hyp(b.x - c.cam.x, b.z - c.cam.z), 90, 25), [c.t * 8, 0.0, 1, 1], [this.hy[q], -0.55 + this.no[q] * sat(Math.sin(c.t * 2.2 + q) * 2), 0, -0.1], COAT[(c.isl.id + q) % 2]);
    }
    H.end();
  }
}
