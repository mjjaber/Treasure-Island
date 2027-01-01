import * as THREE from 'three';
import type { Ctx } from './ctx';
import { clamp, damp, dampAngle, fx, fz, hyp, sat, smooth, TAU, wrapPi, yawTo } from '../core/math';
import { beastGeo, denGeo, MODELS } from './beasts';
import { Herd } from './critter';
import { M } from './materials';

/**
 * Small folk of the sea floor: octopuses, seahorses, a moray in its hole, garden eels in the sand, crabs and lobsters.
 * Where they live is decided by the place itself, so every player finds the same octopus at the same rock.
 */
type Sort = 'octopus' | 'seahorse' | 'moray' | 'garden' | 'crab' | 'lobster';
/** share of the cells, least and greatest depth, how many at once at levels 1, 2, 3 */
const SORTS: { k: Sort; p: number; from: number; to: number; max: [number, number, number] }[] = [
  { k: 'octopus', p: 0.1, from: 3, to: 32, max: [1, 1, 2] }, { k: 'seahorse', p: 0.09, from: 2.2, to: 9, max: [1, 2, 3] }, { k: 'moray', p: 0.1, from: 3.5, to: 32, max: [1, 1, 2] }, { k: 'garden', p: 0.13, from: 3.5, to: 33, max: [1, 2, 2] }, { k: 'crab', p: 0.2, from: 1.6, to: 32, max: [2, 3, 5] }, { k: 'lobster', p: 0.07, from: 4, to: 33, max: [0, 1, 2] },
];
export const BOTTOM = SORTS.map((s) => s.k);
const CELL = 12, SEE = 30, EELS = 15;
interface Soul { key: number; k: Sort; hx: number; hz: number; seed: number; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; ph: number; s: number; near: boolean; /** what it is doing, and for how long */ st: number; t: number; v: number; vx: number; vy: number; vz: number; a: number; eels?: { x: number; y: number; z: number; out: number; h: number; ph: number }[]; }
const hash = (a: number, b: number, c: number) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export class Bottom {
  group = new THREE.Group(); private herds = new Map<string, Herd>(); private dens: THREE.InstancedMesh | null = null; private souls = new Map<number, Soul>(); private think = 0; private was = false; private tier = 2; private o = new THREE.Object3D();
  setTier(t: number) { this.tier = t; if (!t) { this.souls.clear(); this.clear(); } for (const h of this.herds.values()) h.mesh.castShadow = t >= 2; }
  private clear() { for (const h of this.herds.values()) { h.begin(); h.end(); } if (this.dens) this.dens.visible = false; }
  private herd(k: Sort, max: number) { let h = this.herds.get(k); if (!h) { h = new Herd(beastGeo(k), MODELS[k].move, max, undefined, this.tier >= 2 && k !== 'garden' && k !== 'seahorse'); this.herds.set(k, h); this.group.add(h.mesh); } return h; }
  private look(c: Ctx) {
    const { cam } = c, ci = Math.floor(cam.x / CELL), cj = Math.floor(cam.z / CELL), L: [number, number, number][] = [], n: Record<string, number> = {}; for (const s of this.souls.values()) s.near = false; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) L.push([hyp((ci + i + 0.5) * CELL - cam.x, (cj + j + 0.5) * CELL - cam.z), ci + i, cj + j]); L.sort((a, b) => a[0] - b[0]);
    for (const [d, i, j] of L) {
      if (d > SEE) break; let h = hash(i, j, 21), q = SORTS[0], ok = false; for (q of SORTS) { if (h < q.p) { ok = true; break; } h -= q.p; } if (!ok) continue; const x = (i + 0.2 + 0.6 * hash(i, j, 22)) * CELL, z = (j + 0.2 + 0.6 * hash(i, j, 23)) * CELL, g = c.ground(x, z); if (-g < q.from || -g > q.to) continue;
      const gx = c.ground(x + 1.5, z) - c.ground(x - 1.5, z), gz = c.ground(x, z + 1.5) - c.ground(x, z - 1.5), slope = Math.hypot(gx, gz) / 3; if (slope > (q.k === 'garden' ? 0.46 : 0.62)) continue; if ((n[q.k] = (n[q.k] ?? 0) + 1) > q.max[clamp(this.tier - 1, 0, 2)]) continue;
      const many = q.k === 'crab' || q.k === 'seahorse' ? 2 : 1; for (let k = 0; k < many; k++) {
        const key = ((i + 600) * 2000 + j + 600) * 2 + k; let s = this.souls.get(key); if (!s) {
          const u = hash(i, j, 24 + k), px = x + (k ? 0.7 : 0), pz = z + (k ? 0.45 : 0); s = { key, k: q.k, hx: px, hz: pz, seed: u * 99, x: px, y: c.ground(px, pz), z: pz, yaw: q.k === 'moray' ? yawTo(-gx, -gz) + (u - 0.5) : u * TAU, pitch: 0, roll: 0, ph: u * 20, s: hyp(px - cam.x, pz - cam.z) < SEE * 0.6 ? 0.6 : 0, near: true, st: 0, t: u * 5, v: 0, vx: 0, vy: 0, vz: 0, a: 0 };
          if (q.k === 'seahorse') { s.y += 0.42 + 0.3 * u; s.yaw = k ? yawTo(x - px, z - pz) + 0.4 : yawTo(0.7, 0.45) - 0.4; }
          if (q.k === 'garden') { s.eels = []; for (let e = 0; e < EELS; e++) { const a = e * 2.39996, r = 0.35 + 0.52 * Math.sqrt(e) * (0.85 + 0.3 * hash(e, i, j)), ex = px + Math.cos(a) * r, ez = pz + Math.sin(a) * r; s.eels.push({ x: ex, y: c.ground(ex, ez) - 0.02, z: ez, out: 0.5, h: 0.55 + 0.35 * hash(e, j, i), ph: hash(e, i, 5) * 9 }); } } this.souls.set(key, s);
        } s.near = true;
      }
    }
    for (const s of this.souls.values()) if (!s.near && s.s <= 0) this.souls.delete(s.key);
  }
  /** Lie flat on the slope. */
  private lay(c: Ctx, s: Soul, e: number) { const g = c.ground, f = [fx(s.yaw) * e, fz(s.yaw) * e], r = [-f[1], f[0]], p = Math.atan2(g(s.x + f[0], s.z + f[1]) - g(s.x - f[0], s.z - f[1]), 2 * e), q = Math.atan2(g(s.x + r[0], s.z + r[1]) - g(s.x - r[0], s.z - r[1]), 2 * e); s.pitch = damp(s.pitch, p, 6, c.dt); s.roll = damp(s.roll, q, 6, c.dt); }
  private crawl(c: Ctx, s: Soul, side: boolean) {
    const { cam, dt } = c, ex = s.x - cam.x, ez = s.z - cam.z, d = Math.hypot(ex, s.y - cam.y, ez), scare = sat((2.6 - d) / 1.2), h = Math.sin(s.seed + s.a * 2.3); // it walks a few steps, stops, looks around
    if ((s.t -= dt) < 0) { s.st = s.st ? 0 : 1; s.a++; s.t = s.st ? 1.2 + 1.4 * Math.abs(h) : 1.5 + 3.5 * Math.abs(h); } const dir = side ? (Math.sin(s.seed * 3 + Math.floor(s.a / 2) * 2.1) > 0 ? 1 : -1) : 1, vT = scare > 0 ? 1.5 * scare : s.st ? (side ? 0.34 : 0.22) : 0; s.v = damp(s.v, vT * dir, 5, dt);
    const back = hyp(s.hx - s.x, s.hz - s.z), goal = scare > 0 ? yawTo(ex, ez) : back > 2 ? yawTo(s.hx - s.x, s.hz - s.z) : s.yaw + (side ? 0 : h * 0.8) + (side ? (dir > 0 ? -1 : 1) * Math.PI * 0.5 : 0) + h * 0.4, face = side ? goal + (dir > 0 ? 1 : -1) * Math.PI * 0.5 : goal; if (Math.abs(s.v) > 0.05) s.yaw = dampAngle(s.yaw, face, scare > 0 ? 3.5 : 0.8, dt);
    const mx = side ? -fz(s.yaw) : fx(s.yaw), mz = side ? fx(s.yaw) : fz(s.yaw); s.x += mx * s.v * dt; s.z += mz * s.v * dt; s.y = c.ground(s.x, s.z); this.lay(c, s, 0.22); s.ph += dt * (0.5 + Math.abs(s.v) * 30);
  }
  private octopus(c: Ctx, s: Soul) {
    const { cam, dt } = c, ex = s.x - cam.x, ey = s.y - cam.y, ez = s.z - cam.z, d = Math.hypot(ex, ey, ez), g = c.ground(s.x, s.z); s.t -= dt;
    if (s.st < 2 && d < 2.3) { s.st = 2; s.t = 1.9; const a = yawTo(ex, ez) + Math.sin(s.seed + c.t) * 0.5; s.vx = fx(a) * 3.6; s.vz = fz(a) * 3.6; s.vy = 1.1; for (let i = 0; i < 9; i++) c.parts.add(s.x, s.y + 0.25, s.z, (Math.random() - 0.5) * 0.7, (Math.random() - 0.3) * 0.5, (Math.random() - 0.5) * 0.7, 0.1, 2.4, 0.16, 0.12, 0.2, 0.5, 0.22, 0); }
    if (s.st >= 2) { // jets away backwards, arms streaming, then sinks and settles
      s.a = damp(s.a, s.st === 2 ? 1 : sat((s.y - g - 0.15) * 2), 4, dt); const k = s.st === 2 ? 0.8 : 1.5; s.vx *= Math.exp(-k * dt); s.vz *= Math.exp(-k * dt); if (s.st === 2) { s.vx += fx(s.yaw) * Math.max(0, Math.sin(s.ph * 2)) * 2.6 * dt; s.vz += fz(s.yaw) * Math.max(0, Math.sin(s.ph * 2)) * 2.6 * dt; } s.vy = damp(s.vy, s.st === 2 ? clamp((g + 1.3 - s.y) * 1.2, -1, 1) : -0.5 - (s.y - g) * 0.4, 2, dt); s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (hyp(s.vx, s.vz) > 0.4) s.yaw = dampAngle(s.yaw, yawTo(s.vx, s.vz), 7, dt); s.pitch = damp(s.pitch, Math.atan2(s.vy, 3) * s.a, 4, dt); s.roll = damp(s.roll, 0, 4, dt); s.ph += dt * 3.2; if (s.st === 2 && s.t < 0) s.st = 3; if (s.y < g) { s.y = g; if (s.st === 3) { s.st = 0; s.t = 4; s.hx = s.x; s.hz = s.z; } } return;
    }
    s.a = damp(s.a, 0, 3, dt); if (s.t < 0) { s.st = s.st ? 0 : 1; s.t = s.st ? 5 : 4; s.v = s.seed + c.t; } const vT = s.st ? 0.16 : 0, go = Math.sin(s.v) * 1.3 + yawTo(s.hx - s.x + 0.01, s.hz - s.z); s.vx = damp(s.vx, fx(go) * vT, 1.5, dt); s.vz = damp(s.vz, fz(go) * vT, 1.5, dt); s.x += s.vx * dt; s.z += s.vz * dt; s.y = damp(s.y, c.ground(s.x, s.z), 8, dt); s.yaw = dampAngle(s.yaw, yawTo(-ex, -ez), d < 9 ? 0.7 : 0.1, dt); // it likes to watch you
    this.lay(c, s, 0.4); s.ph += dt * (0.9 + 1.6 * sat(hyp(s.vx, s.vz) * 7));
  }
  update(c: Ctx) {
    if (!this.tier) return; const { cam, dt, t } = c, on = c.under || (c.cam.y < 7 && c.shore < 50); if ((this.think -= dt) < 0) { this.think = 0.7; if (on) this.look(c); else for (const q of this.souls) { q[1].near = false; if (q[1].s <= 0) this.souls.delete(q[0]); } } if (!this.souls.size) { if (this.was) this.clear(); this.was = false; return; } this.was = true;
    for (const h of this.herds.values()) h.begin(); let nd = 0;
    for (const s of this.souls.values()) {
      const d = hyp(s.x - cam.x, s.z - cam.z); s.s = clamp(s.s + (s.near && d < SEE + 3 ? dt * 0.9 : -dt * 0.9), 0, 1); const k = smooth(0, 1, s.s); if (k <= 0) continue;
      if (s.k === 'crab' || s.k === 'lobster') { const side = s.k === 'crab'; this.crawl(c, s, side); this.herd(s.k, side ? 10 : 2).put(s.x, s.y, s.z, s.yaw, s.pitch, s.roll, k * (side ? 0.5 + 0.35 * ((s.seed * 7) % 1) : 0.75), s.ph, 0.15 + 0.85 * sat(Math.abs(s.v) * 6), side ? Math.sign(s.v || 1) : 0); }
      else if (s.k === 'octopus') { this.octopus(c, s); this.herd('octopus', 2).put(s.x, s.y + 0.02, s.z, s.yaw, s.pitch, s.roll, k * 0.72, s.ph * 1.6, 1, 0, smooth(0, 1, s.a)); }
      else if (s.k === 'seahorse') { const b = Math.sin(t * 0.5 + s.seed); this.herd('seahorse', 6).put(s.x + Math.sin(t * 0.23 + s.seed) * 0.12, s.y + b * 0.07, s.z + Math.cos(t * 0.19 + s.seed) * 0.12, s.yaw + 0.5 * Math.sin(t * 0.17 + s.seed * 2), 0.06 * b, 0.05 * Math.sin(t * 0.4 + s.seed), k * (0.34 + 0.08 * ((s.seed * 3) % 1)), t * 2.4 + s.seed, 1); }
      else if (s.k === 'moray') { // comes out to have a look, and slips back when you come close
        const dx = cam.x - s.x, dz = cam.z - s.z, q = Math.hypot(dx, cam.y - s.y, dz), out = smooth(1.6, 3.2, q) * (0.82 + 0.18 * Math.sin(t * 0.21 + s.seed)); s.a = damp(s.a, out, q < 2.6 ? 5 : 0.8, dt); const want = clamp(wrapPi(yawTo(dx, dz) - s.yaw), -0.9, 0.9) * (q < 9 ? 1 : 0.2); s.v = damp(s.v, -want * 1.1 + 0.25 * Math.sin(t * 0.37 + s.seed), 1.2, dt); const e = 0.34 - 1.04 * s.a; s.ph += dt * 2;
        this.herd('moray', 2).put(s.x - fx(s.yaw) * e, s.y + 0.31 * k, s.z - fz(s.yaw) * e, s.yaw, 0.08, 0, k * 1.15, s.ph, 1, s.v); const o = this.o; if (!this.dens) { this.dens = new THREE.InstancedMesh(denGeo(), M.base, 2); this.dens.frustumCulled = false; this.group.add(this.dens); } this.dens.castShadow = this.tier >= 2; o.position.set(s.x, s.y - 0.05, s.z); o.rotation.set(0, s.yaw, 0); o.scale.setScalar(k * 1.05); o.updateMatrix(); if (nd < 2) this.dens.setMatrixAt(nd++, o.matrix);
      } else for (const e of s.eels!) { const q = Math.hypot(e.x - cam.x, e.y - cam.y, e.z - cam.z), out = smooth(2.2, 5, q) * (0.72 + 0.28 * Math.sin(t * 0.3 + e.ph)); e.out = damp(e.out, out, out < e.out ? 5 : 0.55, dt); this.herd('garden', EELS * 2).put(e.x, e.y, e.z, 0.9 + 0.3 * Math.sin(t * 0.13 + e.ph), 0, 0, e.h * k, t * 1.3 + e.ph, 1, 0, e.out); }
    }
    for (const h of this.herds.values()) h.end(); if (this.dens) { this.dens.count = nd; this.dens.visible = nd > 0; if (nd) this.dens.instanceMatrix.needsUpdate = true; }
  }
}
