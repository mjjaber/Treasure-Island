import * as THREE from 'three';
import type { Ctx, Scenery } from './ctx';
import type { Tier } from './quality';
import { Rng } from '../core/rng';
import { clamp, damp, dampAngle, fx, fz, hyp, smooth, TAU, yawTo } from '../core/math';
import { SPECIES } from '../world/fish';
import { critterMat, Herd } from './critter';
import { speciesMid } from './fishes';
import { Kind, School } from './schools';
import { Roamers } from './roamers';
import { Bottom, BOTTOM } from './bottom';
import { beastGeo, denGeo } from './beasts';
import { Jellies } from './jelly';
import { enemyMats, enemyModels } from './creatures';

const sp = (name: string) => SPECIES.find((s) => s.name === name)!.id;
/** Who lives where. Depth is the depth of the sea floor in metres. */
const SCHOOLS: { from: number; to: number; night?: boolean; isle?: string; storm?: boolean; big?: boolean; k: Kind }[] = [
  { from: 4, to: 99, big: true, k: { id: sp('Tinpot Sprat'), n: 360, w: 2.5, h: 1.5, trail: 7, swirl: 1, v: 1.7, size: 0.34, flash: 1.1 } },
  { from: 9, to: 99, big: true, k: { id: sp('Silver Runner'), n: 210, w: 3.3, h: 1.8, trail: 8, swirl: 0.85, v: 2, size: 0.62, flash: 1.2 } },
  { from: 7, to: 99, big: true, k: { id: sp('Brigand Mackerel'), n: 160, w: 2.9, h: 1.2, trail: 9, swirl: 0.3, v: 2.3, size: 0.56, flash: 0.9 } },
  { from: 2.6, to: 12, k: { id: sp('Cobalt Tang'), n: 26, w: 2.4, h: 0.9, trail: 9, swirl: 0, v: 1, size: 0.42 } },
  { from: 2.6, to: 13, k: { id: sp('Sailcloth Angel'), n: 12, w: 1.7, h: 0.8, trail: 6, swirl: 0, v: 0.75, size: 0.48 } },
  { from: 2.6, to: 15, k: { id: sp('Rosy Snapper'), n: 22, w: 2.1, h: 0.8, trail: 8, swirl: 0.2, v: 1.1, size: 0.55 } },
  { from: 2.6, to: 11, k: { id: sp('Parrot Lantern'), n: 9, w: 2, h: 0.5, trail: 7, swirl: 0, v: 0.9, size: 0.58 } },
  { from: 2.2, to: 9, k: { id: sp('Pennant Goby'), n: 20, w: 1.6, h: 0.5, trail: 6, swirl: 0, v: 0.8, size: 0.34 } },
  { from: 14, to: 99, k: { id: sp('Sunward Tuna'), n: 11, w: 4, h: 1.3, trail: 8, swirl: 0, v: 3, size: 1.25, flash: 0.6 } },
  { from: 9, to: 99, night: true, k: { id: sp('Gloamfish'), n: 26, w: 3.2, h: 1.7, trail: 9, swirl: 0.3, v: 0.8, size: 0.4 } },
  { from: 12, to: 99, night: true, k: { id: sp('Glass Squid'), n: 22, w: 3, h: 1.4, trail: 8, swirl: 0, v: 1.1, size: 0.55 } },
  { from: 3, to: 40, isle: 'bloom', k: { id: sp('Petal Koi'), n: 20, w: 2.4, h: 0.7, trail: 8, swirl: 0.25, v: 0.9, size: 0.52 } },
  { from: 3, to: 40, isle: 'volcano', k: { id: sp('Cinder Cod'), n: 18, w: 2.4, h: 0.8, trail: 8, swirl: 0, v: 1, size: 0.6 } },
  { from: 5, to: 99, storm: true, k: { id: sp('Squall Pike'), n: 9, w: 3, h: 0.9, trail: 8, swirl: 0, v: 2.4, size: 1 } },
];
/** Fish that stay at home on the reef. */
const LOCALS = ['Buttered Wrasse', 'Sailcloth Angel', 'Cobalt Tang', 'Parrot Lantern', 'Pennant Goby', 'Nettle Puffer', 'Opal Triggerfish', 'Dockside Gudgeon', 'Rosy Snapper'].map(sp);
const LOCAL_ISLE: Record<string, string> = { bloom: 'Petal Koi', volcano: 'Kettle Dragonet' };
interface Local { key: number; sp: number; hx: number; hy: number; hz: number; a: number; b: number; x: number; y: number; z: number; ox: number; oy: number; oz: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; ph: number; turn: number; seen: number; /** 0..1, a newcomer grows in */ grow: number; size: number; }
const hash = (a: number, b: number, c: number) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Harmless animals in the water: schools, reef fish and, now and then, something large and gentle. */
export class SeaLife implements Scenery {
  group = new THREE.Group(); private r = new Rng(5); private cm = new THREE.Vector3(); private tier = -1; private dens = 1;
  private schools: School[] = []; private slots = 0; private was = false; private lx = 1e9; private lz = 1e9; private bigT = 0;
  private herds = new Map<number, Herd>(); private locals = new Map<number, Local>(); private localT = 0; private show = 0; private maxLocal = 24; private skin: THREE.Material | null = null;
  /** models still to be built, one every few frames, so that nothing stutters when the first turtle turns up */ private todo: (() => unknown)[] = []; private todoT = 0; private warm = new THREE.Group(); private warmT = 0;
  roam = new Roamers(); bottom = new Bottom();
  constructor() { this.group.add(this.roam.group, this.bottom.group); }

  /** Models still to be made. */ get busy() { return this.todo.length > 0; }
  setTier(tier: number, T: Tier) {
    this.todo = [...SCHOOLS.filter((s) => tier || s.k.n > 60).map((s) => () => School.model(s.k)), ...Roamers.kinds(tier).map((k) => () => beastGeo(k)), ...(tier ? [...LOCALS.map((i) => () => speciesMid(i)), ...BOTTOM.map((k) => () => beastGeo(k)), denGeo] : []), ...enemyModels]; this.warmT = 3;
    this.roam.setTier(tier); this.bottom.setTier(tier); this.tier = tier; this.dens = tier === 0 ? 0.14 : T.density; this.slots = [2, 4, 5, 6][tier]; this.maxLocal = [0, 14, 28, 40][tier];
    this.schools.forEach((s, i) => { if (i >= this.slots) s.stop(); }); if (!this.maxLocal) { this.locals.clear(); for (const h of this.herds.values()) { h.begin(); h.end(); } }
  }

  /** Pick a school that fits the water at a point. */
  private choose(c: Ctx, depth: number, big: boolean): Kind | null {
    const used = this.schools.map((s) => s.kind?.id), isle = c.shore < 60 ? c.isl.type : ''; const L = SCHOOLS.filter((q) => depth > q.from && depth < q.to && !!q.big === big && !used.includes(q.k.id) && (!q.night || c.night > 0.4 || depth > 22) && (!q.isle || q.isle === isle) && (!q.storm || c.storm > 0.3)); if (!L.length) return null;
    const own = L.filter((q) => q.isle || q.storm || (q.night && c.night > 0.4)); return this.r.pick(own.length && this.r.chance(0.6) ? own : L).k;
  }
  private updateSchools(c: Ctx, on: boolean) {
    const { cam, dt } = c, r = this.r, jump = hyp(cam.x - this.lx, cam.z - this.lz) > 30, fresh = (c.under && !this.was) || jump; this.was = c.under; this.lx = cam.x; this.lz = cam.z; while (this.schools.length < this.slots) { const s = new School(r, this.cm); this.schools.push(s); this.group.add(s.mesh); }
    const see = this.tier === 0 ? 42 : 66;
    for (let i = 0; i < this.slots; i++) {
      const s = this.schools[i]; s.leaving = !on; if (!on) { s.update(c, dt); continue; } if (s.kind && (s.dist > see + 22 || (fresh && jump))) s.stop();
      if (!s.kind) { // a new one swims in from the haze, or is simply there when you dive in
        let x = 0, z = 0, g = 0; for (let n = fresh ? 8 : 1; n-- && g > -2; ) { const a = c.yaw + Math.PI + (fresh ? r.range(-1.1, 1.1) : r.range(-2.2, 2.2)), q = fresh ? r.range(7, 19) : see * r.range(0.97, 1.15); x = cam.x + Math.sin(a) * q; z = cam.z + Math.cos(a) * q; g = c.ground(x, z); }
        const k = -g > 2 ? this.choose(c, -g, i % 3 === 0) : null; if (!k) continue;
        const top = -1.2 - k.h * 0.7, lo = Math.min(top, g + 0.9 + k.h * 0.8), y = clamp(cam.y + r.range(-3, 2.5), lo, top), n = k.n > 60 ? k.n * this.dens : k.n * (this.tier === 0 ? 0.5 : 0.55 + this.dens * 0.55); s.start(k, n, x, y, z, fresh ? r.range(0, TAU) : yawTo(cam.x - x, cam.z - z) + r.range(-0.5, 0.5), see, !fresh); (s.mesh as THREE.Mesh).castShadow = this.tier >= (k.n > 60 ? 3 : 2);
      }
      s.update(c, dt);
    }
  }

  /** Reef fish keep to their own corner, the same corner for every player, and slip aside when a diver comes too close. */
  private updateLocals(c: Ctx, on: boolean) {
    const { cam, dt, t } = c, R = 26; if (!this.maxLocal) return; this.show = clamp(this.show + (on ? dt : -dt) * 0.8, 0, 1); on = this.show > 0;
    if ((this.localT -= dt) < 0) {
      this.localT = 0.6; const first = this.show < 0.1 || !this.locals.size; for (const l of this.locals.values()) l.seen = 0; const C = 8, ci = Math.floor(cam.x / C), cj = Math.floor(cam.z / C), near: [number, number, number][] = []; if (on) for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) near.push([Math.hypot((ci + i + 0.5) * C - cam.x, (cj + j + 0.5) * C - cam.z), ci + i, cj + j]); near.sort((a, b) => a[0] - b[0]); let n = 0;
      for (const [d, i, j] of near) { if (d > R || n >= this.maxLocal) break; const h = hash(i, j, 3); if (h > 0.8) continue; const x = (i + 0.2 + 0.6 * hash(i, j, 4)) * C, z = (j + 0.2 + 0.6 * hash(i, j, 5)) * C, g = c.ground(x, z); if (g > -1.1 || g < -13) continue;
        const isl = c.isl.id * 7, q = hash(i, j, 6), pal = q < 0.16 && LOCAL_ISLE[c.isl.type] ? sp(LOCAL_ISLE[c.isl.type]) : LOCALS[(isl + Math.floor(q * 4) * (q > 0.5 ? 1 : 2)) % LOCALS.length], many = pal === sp('Nettle Puffer') || pal === sp('Kettle Dragonet') ? 1 : 1 + Math.floor(hash(i, j, 7) * 3.4);
        for (let k = 0; k < many && n < this.maxLocal; k++) { n++; const key = ((i + 400) * 1000 + j + 400) * 4 + k; let l = this.locals.get(key); if (!l) { const a = hash(i * 4 + k, j, 8) * TAU, hx = x + Math.cos(a) * k * 0.8, hz = z + Math.sin(a) * k * 0.8, hy = Math.min(-0.7, Math.max(c.ground(hx, hz), g) + 0.45 + hash(i, j * 4 + k, 9) * 1.1); l = { key, sp: pal, hx, hy, hz, a, b: hash(i * 4 + k, j, 10) * 30, x: hx, y: hy, z: hz, ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, yaw: a, pitch: 0, ph: a * 9, turn: 0, seen: 1, grow: first ? 1 : 0, size: SPECIES[pal].len * (1.25 + 0.55 * hash(i, j, 11 + k)) }; this.locals.set(key, l); } l.seen = 1; } }
      for (const l of this.locals.values()) if (!l.seen && hyp(l.x - cam.x, l.z - cam.z) > R) this.locals.delete(l.key);
    }
    for (const h of this.herds.values()) h.begin(); if (on) for (const l of this.locals.values()) {
      // idle drifting with little bursts: the clock itself runs unevenly
      const u = t * 0.42 + 0.9 * Math.sin(t * 0.31 + l.b) + l.b * 7, wx = Math.sin(u * 0.9 + l.a) * 0.75 + Math.sin(u * 0.37 + l.b) * 0.6, wy = Math.sin(u * 0.53 + l.b * 2) * 0.22, wz = Math.cos(u * 0.71 + l.b) * 0.75 + Math.sin(u * 0.43 + l.a * 2) * 0.5;
      const ex = l.x - cam.x, ey = l.y - cam.y, ez = l.z - cam.z, d = Math.hypot(ex, ey, ez), R0 = 2.7, k = d < R0 ? (1 - d / R0) * 2.8 : 0; const ax = (ex / (d + 0.01)) * k, ay = (ey / (d + 0.01)) * k * 0.5, az = (ez / (d + 0.01)) * k, sf = k > 0 ? 9 : 1.6;
      l.vx += ((ax - l.ox) * sf - l.vx * 3.4) * dt; l.vy += ((ay - l.oy) * sf - l.vy * 3.4) * dt; l.vz += ((az - l.oz) * sf - l.vz * 3.4) * dt; l.ox += l.vx * dt; l.oy += l.vy * dt; l.oz += l.vz * dt;
      const nx = l.hx + wx + l.ox, ny = Math.min(-0.45, l.hy + wy + l.oy), nz = l.hz + wz + l.oz, idt = 1 / Math.max(dt, 0.004), sx = (nx - l.x) * idt, sy = (ny - l.y) * idt, sz = (nz - l.z) * idt, v = Math.min(4, Math.hypot(sx, sz)); l.x = nx; l.y = ny; l.z = nz;
      const y0 = l.yaw; if (v > 0.05) l.yaw = dampAngle(l.yaw, yawTo(sx, sz), 1.2 + v * 4, dt); l.pitch = damp(l.pitch, clamp(sy * 0.5, -0.4, 0.4), 3, dt); l.turn = damp(l.turn, clamp((l.yaw - y0) * idt * -0.5, -1.4, 1.4), 5, dt); l.ph += dt * (4.5 + v * 7); if (l.ph > 6283) l.ph -= TAU * 999;
      l.grow = Math.min(1, l.grow + dt * 0.8); const s = l.size * this.show * smooth(0, 1, l.grow) * (1 - smooth(R * 0.78, R, hyp(l.x - cam.x, l.z - cam.z))); if (s > 0.01) this.herd(l.sp).put(l.x, l.y, l.z, l.yaw, l.pitch, 0, s, l.ph, 0.024 + Math.min(0.05, v * 0.03), l.turn);
    }
    for (const h of this.herds.values()) h.end();
  }
  private herd(id: number) { let h = this.herds.get(id); if (!h) { h = new Herd(speciesMid(id), 'fish', 48, (this.skin ??= critterMat('fish', undefined, { side: THREE.DoubleSide }))); h.mesh.castShadow = this.tier >= 2; this.herds.set(id, h); this.group.add(h.mesh); } return h; }

  /** For a few frames after start-up something tiny is drawn with every kind of material, far below, so that all shaders are ready before they are needed. */
  private prepare(c: Ctx) {
    if (this.todo.length && (this.todoT -= c.dt) < 0) { this.todoT = 0.1; this.todo.shift()!(); } if (this.warmT <= 0) return;
    if (!this.warm.children.length) { const g = beastGeo('garden'), add = (m: THREE.Object3D) => { m.traverse((q) => { q.castShadow = true; q.frustumCulled = false; }); this.warm.add(m); }; for (const m of enemyMats()) add(new THREE.Mesh(g, m)); add(new Jellies(1).mesh); const h = new Herd(g, 'garden', 1), f = new Herd(g, 'fish', 1, (this.skin ??= critterMat('fish', undefined, { side: THREE.DoubleSide }))); for (const q of [h, f]) { q.begin(); q.put(0, 0, 0, 0, 0, 0, 1, 0, 0); q.end(); add(q.mesh); } this.warm.scale.setScalar(0.002); this.group.add(this.warm); }
    this.warm.position.set(c.cam.x, c.cam.y - 50, c.cam.z); this.warm.visible = --this.warmT > 0;
  }
  update(c: Ctx) {
    this.prepare(c);
    this.cm.copy(c.cam); const wet = c.under || (c.cam.y < 14 && c.shore > -14 && -c.ground(c.cam.x, c.cam.z) < 9); // clear shallows show their fish to people on the pier too
    this.updateSchools(c, wet); this.updateLocals(c, c.under || c.cam.y < 9); this.bottom.update(c); this.roam.update(c);
  }
}
