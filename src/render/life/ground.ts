import { sound } from '../../core/audio';
import * as THREE from 'three';
import { clamp, hyp, sat, TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import type { Island } from '../../world/world';
import type { Ctx } from '../ctx';
import { makeMat } from '../materials';
import type { V3 } from '../town/mesher';
import { mixHex } from '../town/parts';
import { free } from './flock';
import { ease, loft, near, PART, Rig, swing, turn } from './rig';
import { crabs, hens, lizards } from './species';

interface Crawler { x: number; y: number; z: number; yaw: number; on: boolean; /** 0 buried .. 1 outside */ out: number; ph: number; wk: number; cl: number; bend: number; go: number; dir: number; tm: number; sp: number; hide: boolean; size: number; col: [number, number, number]; }
/** Little things that run about near the player's feet: crabs on the beach, lizards on warm ground. They hide when somebody comes close. */
class Crawlers {
  private A: Crawler[] = [];
  constructor(private crab: boolean, readonly herd: ReturnType<typeof crabs>, n: number, private r: Rng, cols: [number, number, number][]) { for (let i = 0; i < n; i++) this.A.push({ x: 0, y: 0, z: 0, yaw: 0, on: false, out: 0, ph: 0, wk: 0, cl: 0, bend: 0, go: 0, dir: 1, tm: 0, sp: 0, hide: false, size: 0.85 + r.next() * 0.5, col: cols[i % cols.length] }); }
  private good(c: Ctx, x: number, z: number) { const g = c.ground(x, z); if (this.crab ? g < 0.12 || g > 1.55 : g < 1.7) return false; const e = 0.5; return Math.abs(c.ground(x + e, z) - g) < 0.4 && Math.abs(c.ground(x, z + e) - g) < 0.4 && free(c.isl, x, z, 0.22); }
  update(c: Ctx, count: number) {
    const H = this.herd, r = this.r, dt = Math.min(c.dt, 0.05), { cam } = c; H.begin(); const any = c.shore < 30 && (this.crab || c.night < 0.5);
    for (let n = 0; n < this.A.length; n++) {
      const a = this.A[n], d = hyp(a.x - cam.x, a.z - cam.z); if (!a.on) { if (n >= count || !any || (a.tm -= dt) > 0) continue; for (let k = 0; k < 4; k++) { const q = r.next() * TAU, D = 4 + r.next() * 17, x = cam.x + Math.cos(q) * D, z = cam.z + Math.sin(q) * D; if (!this.good(c, x, z)) continue; a.on = true; a.x = x; a.z = z; a.y = c.ground(x, z); a.yaw = r.next() * TAU; a.out = 0; a.hide = false; a.tm = 1 + r.next() * 2; a.wk = a.go = 0; break; } if (!a.on) { a.tm = 0.3 + r.next(); continue; } }
      a.tm -= dt; if (d > 27 || n >= count || !any) a.hide = true;
      if (!a.hide && d < (this.crab ? 2.6 : 2.2)) { // away from the feet, sideways for crabs, and then into the ground
        const away = Math.atan2(cam.x - a.x, cam.z - a.z); if (a.go < 2) { a.go = 2; a.tm = 0.7 + r.next() * 0.6; a.dir = r.chance(0.5) ? 1 : -1; } a.yaw = swing(a.yaw, a.yaw + turn(a.yaw, this.crab ? away + a.dir * 1.57 : away), 10, 9, dt); if (a.tm < 0 && d < 1.5) a.hide = true;
      } else if (a.tm < 0 && !a.hide) { if (a.go === 2) { a.hide = r.chance(0.5); a.go = 0; a.tm = 1; } else { a.go = a.go ? 0 : 1; a.dir = r.chance(0.5) ? 1 : -1; a.tm = a.go ? 0.35 + r.next() * (this.crab ? 1.1 : 0.6) : 0.8 + r.next() * 3.5; if (!this.crab && a.go) a.bend = (r.next() - 0.5) * 2; } }
      let sp = a.hide ? 0 : a.go === 2 ? 2.1 : a.go ? (this.crab ? 0.75 : 1.5) : 0; const s = Math.sin(a.yaw), k = Math.cos(a.yaw), vx = this.crab ? k * a.dir : -s, vz = this.crab ? -s * a.dir : -k; if (sp && !this.good(c, a.x + vx * 0.4, a.z + vz * 0.4)) { sp = 0; if (this.crab) a.dir = -a.dir; else a.yaw += 2.2 * dt * 3; }
      if (!this.crab && sp) a.yaw += a.bend * dt; a.sp = ease(a.sp, sp, 11, dt); a.x += vx * a.sp * dt; a.z += vz * a.sp * dt; a.ph += a.sp * dt * (this.crab ? 30 : 42) * a.dir * (this.crab ? 1 : a.dir); a.wk = ease(a.wk, sat(a.sp * 2.5), 12, dt);
      a.out = clamp(a.out + (a.hide ? -dt * 2 : dt * 0.9), 0, 1); if (a.hide && a.out <= 0) { a.on = false; a.tm = 1 + r.next() * 5; continue; } a.cl = ease(a.cl, this.crab ? (d < 4.5 ? 1 : n % 3 === 0 && a.go === 0 ? 0.55 : 0.12) : a.go ? 0 : 1, 5, dt); a.y = ease(a.y, c.ground(a.x, a.z), 20, dt);
      const e = a.out * a.out * (3 - 2 * a.out), g = 0.14, sx = (c.ground(a.x + g, a.z) - c.ground(a.x - g, a.z)) / (2 * g), sz = (c.ground(a.x, a.z + g) - c.ground(a.x, a.z - g)) / (2 * g);
      H.add(a.x, a.y - (1 - e) * (this.crab ? 0.13 : 0.05), a.z, a.yaw, Math.atan(-sx * s - sz * k), Math.atan(sx * k - sz * s), a.size * (this.crab ? 0.55 + 0.45 * e : e), [a.ph, a.wk, a.cl, a.bend * a.wk * 0.6], [n * 1.7, 0, 0, 0], a.col);
    }
    H.end();
  }
}

interface Hen { x: number; y: number; z: number; yaw: number; tx: number; tz: number; tm: number; sp: number; ph: number; hp: number; hy: number; am: number; fold: number; peck: number; look: number; wk: number; mum: number; size: number; col: [number, number, number]; ox: number; oz: number; }
/** A few hens with their chicks, pottering about between the houses. */
class Hens {
  herd = hens(12); private A: Hen[] = []; private isl: Island | null = null; private r = new Rng(3); private say = 0;
  private settle(i: Island) {
    const r = (this.r = new Rng(i.id + 40)); this.isl = i; this.A = []; const D = i.dock, P = i.plaza, cols: [number, number, number][] = [[1, 0.95, 0.86], [0.62, 0.27, 0.1], [0.24, 0.2, 0.19], [0.86, 0.58, 0.28], [1, 0.95, 0.86]];
    const hen = (x: number, z: number, mum: number, size: number, col: [number, number, number]) => this.A.push({ x, z, y: i.height(x, z), yaw: r.next() * TAU, tx: x, tz: z, tm: r.next() * 3, sp: 0, ph: r.next() * 6, hp: 0, hy: 0, am: 0, fold: 1, peck: 0, look: 0, wk: 0, mum, size, col, ox: (r.next() - 0.5) * 0.9, oz: 0.3 + r.next() * 0.5 });
    for (let n = 0; n < 5; n++) for (let k = 0; k < 40; k++) { const a = Math.atan2(D.dz, D.dx) + (n < 3 ? 1.0 : -1.3) + (r.next() - 0.5) * 0.9, d = 5.5 + r.next() * 6.5, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (!free(i, x, z, 0.4, 3)) continue; hen(x, z, -1, 0.95 + r.next() * 0.15, cols[(n + i.id) % 5]); break; }
    const m = Math.min(1, this.A.length - 1); if (m >= 0) for (let n = 0; n < 4; n++) hen(this.A[m].x + n * 0.2, this.A[m].z + 0.3, m, 0.36, [1, 0.82, 0.25]);
  }
  update(c: Ctx, count: number) {
    const H = this.herd, r = this.r, i = c.isl, dt = Math.min(c.dt, 0.05); H.begin(); if (i.type !== 'haven' || hyp(i.plaza.x - c.cam.x, i.plaza.z - c.cam.z) > 90) { H.end(); return; } if (this.isl !== i) this.settle(i);
    for (let n = 0; n < Math.min(count, this.A.length); n++) {
      const h = this.A[n], dx = h.x - c.cam.x, dz = h.z - c.cam.z, d = hyp(dx, dz); h.tm -= dt; let sp = 0, am = 0, fold = 1, hp = 0; const D = hyp(h.tx - h.x, h.tz - h.z), clear = (x: number, z: number) => free(i, x, z, 0.24, 3) && hyp(x - i.plaza.x, z - i.plaza.z) < 20;
      if (d < 1.9 && Math.abs(h.y - c.cam.y) < 3) { const a = Math.atan2(dx, dz); for (const q of [0, 0.7, -0.7, 1.4, -1.4]) { const x = h.x + Math.sin(a + q) * 1.3, z = h.z + Math.cos(a + q) * 1.3; if (clear(x, z)) { h.tx = x; h.tz = z; break; } } h.tm = 0.9; if (h.peck !== 2 && this.say < c.t) { this.say = c.t + 1.2; sound.play(h.size < 0.5 ? 'cheep' : 'hencry', h.x, h.y, h.z); } h.peck = 2; }
      if (c.t > this.say && d < 15 && c.night < 0.6 && n === Math.floor(c.t * 3) % Math.max(1, this.A.length)) { this.say = c.t + 1.5 + Math.random() * 4; sound.play(h.size < 0.5 ? 'cheep' : 'cluck', h.x, h.y, h.z); }
      if (h.mum >= 0) { const m = this.A[h.mum], s = Math.sin(m.yaw), k = Math.cos(m.yaw); h.tx = m.x + s * h.oz + k * h.ox; h.tz = m.z + k * h.oz - s * h.ox; sp = D > 0.35 ? clamp(D * 1.6, 0.3, 2.2) : 0; if (!sp && h.tm < 0) { h.tm = 0.6 + r.next() * 1.6; h.peck = r.chance(0.6) ? 1 : 0; } }
      else if (h.peck === 2 && h.tm > 0) { sp = D > 0.15 ? 2.5 : 0; am = 0.8; fold = 0.25; }
      else if (D > 0.12 && h.peck === 0) sp = 0.5;
      else if (h.tm < 0) { const q = r.next(); h.tm = 0.8 + r.next() * 2; h.peck = q < 0.6 ? 1 : 0; h.look = (r.next() - 0.5) * 1.9; if (q > 0.55) { h.peck = 0; const a = r.next() * TAU, L = 0.7 + r.next() * 2.4; let ok = true; for (let k = 1; k <= 5 && ok; k++) ok = clear(h.x + (Math.sin(a) * L * k) / 5, h.z + (Math.cos(a) * L * k) / 5); if (ok) { h.tx = h.x + Math.sin(a) * L; h.tz = h.z + Math.cos(a) * L; h.tm = L / 0.5 + 1; } } }
      if (h.peck === 1 && !sp) hp = -(0.9 + 0.75 * sat(Math.sin(c.t * 7.5 + n * 2) * 1.5)); const roost = c.night > 0.65; if (roost) { sp = 0; hp = -0.5; h.look = 2.3; }
      if (sp) h.yaw += clamp(turn(h.yaw, Math.atan2(h.x - h.tx, h.z - h.tz)), -1, 1) * (1 - Math.exp(-7 * dt)); h.sp = ease(h.sp, sp, 9, dt); const nx = h.x - Math.sin(h.yaw) * h.sp * dt, nz = h.z - Math.cos(h.yaw) * h.sp * dt; if (clear(nx, nz) || h.mum >= 0) { h.x = nx; h.z = nz; } else { h.tx = h.x; h.tz = h.z; }
      h.y = ease(h.y, c.ground(h.x, h.z), 15, dt); h.ph += dt * (am > 0.1 ? 26 : h.sp * (h.size < 0.5 ? 30 : 17)); h.am = ease(h.am, am, 8, dt); h.fold = ease(h.fold, fold, 9, dt); h.hp = ease(h.hp, hp, 13, dt); h.hy = swing(h.hy, hp < -0.6 ? 0 : h.look, 11, 10, dt); const S = h.size * near(d, 68, 16); h.wk = ease(h.wk, sat(h.sp * 2.4), 10, dt);
      H.add(h.x, h.y + (0.23 - (roost ? 0.1 : 0)) * h.size, h.z, h.yaw, h.hp < -0.3 ? h.hp * 0.16 : 0, Math.sin(h.ph) * 0.05 * h.wk, S, [h.ph, h.am, h.fold, 1], [h.hy, h.hp, h.wk, h.wk * 0.12], h.col);
    }
    H.end();
  }
}

/** The cat of the village. It sleeps on a bench, breathes, flicks its tail, and lifts its head when it hears you. */
class Cat {
  mesh: THREE.Mesh; private u = { uCat: { value: new THREE.Vector4() } }; private isl: Island | null = null; private up = 0; private fl = 0; private tm = 3; private say = 0;
  constructor() { this.mesh = new THREE.Mesh(this.shape(0xd8863c, 0xa85420, 0xf8ecd8), makeMat('base', { frag: 'alb=max(alb,vec3(0.));', uniforms: this.u, vhead: 'attribute vec2 rg; uniform vec4 uCat;', vert: /* glsl */ `
    c4.a=0.; if(rg.y<.5) p+=n*vec3(1.,.8,1.)*uCat.x*.007*smoothstep(0.,.12,p.y); else if(rg.y>3.5){ p.y+=rg.x*rg.x*uCat.y*.07; p.xz+=vec2(.05,.03)*rg.x*rg.x*uCat.y; }
    else if(rg.y>2.5){ vec3 k=vec3(-.03,.05,-.1); vec3 v=p-k; float a=-uCat.z*.35,c=cos(a),s=sin(a); v.yz=vec2(c*v.y-s*v.z,s*v.y+c*v.z); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); p=k+v; p.y+=.075*uCat.z+.003*uCat.x; if(rg.y>2.9) p.y+=rg.x*uCat.w*.012; }` })); this.mesh.castShadow = true; this.mesh.visible = false; }
  private shape(fur: number, dark: number, pale: number) {
    const rig = new Rig();
    rig.part(PART.body, (m) => { // curled up: one soft cushion with the spine as its rim
      m.grid(26, 9, (u, v) => { const a = u * TAU, R = 0.158 + 0.012 * Math.sin(a * 2 + 0.6) + 0.014 * Math.cos(a - 2.4), t = v * 1.72, c = Math.cos(t - 0.15), h = Math.sin(Math.max(0, t - 0.02)); const rim = Math.exp(-(((v - 0.52) / 0.2) ** 2)) * 0.014, groove = Math.exp(-(((a - 5.6) / 0.35) ** 2)) * 0.03 * v; return [Math.sin(a) * R * Math.max(0, c) * 1.12, 0.118 * Math.pow(Math.max(0, h), 0.72) + rim - groove - 0.03 * v * v, -Math.cos(a) * R * Math.max(0, c)]; }, -1, (u, v) => { const k = Math.sin(u * 58 + Math.sin(v * 9) * 1.2) * Math.sin(Math.min(1, v / 0.66) * Math.PI); m.color(v < 0.14 ? pale : k > 0.5 ? mixHex(fur, dark, 0.75) : v > 0.74 ? mixHex(fur, dark, 0.3) : fur); return (0.72 + 0.28 * sat(v * 2.5)) * (1 - 0.3 * Math.exp(-(((u * TAU - 5.6) / 0.3) ** 2)) * sat(v * 1.5)); });
      // haunch and shoulder break the round outline
      const band = (_x: number, y: number, z: number) => { m.color(Math.sin(z * 9 + y * 3) > 0.62 ? mixHex(fur, dark, 0.75) : fur); return 0.85 + y * 0.15; }; m.ball(0.098, 0.062, -0.045, 0.068, 0.058, 0.086, 2, 0, band); m.ball(-0.07, 0.066, -0.085, 0.072, 0.052, 0.07, 2, 0, band); m.color(pale).ball(0.05, 0.022, -0.17, 0.026, 0.022, 0.045, 1).ball(0.0, 0.02, -0.182, 0.024, 0.02, 0.042, 1); });
    rig.part(PART.head, (m) => { m.push(-0.045, 0.088, -0.17, 0.25, 0, 0.12, 1.28); loft(m, [[-0.075, -0.012, 0.012, 0.012, pale], [-0.062, -0.01, 0.034, 0.03, pale], [-0.035, 0.0, 0.056, 0.05, fur], [0.005, 0.006, 0.062, 0.056, fur], [0.045, 0.0, 0.04, 0.04, fur], [0.06, 0, 0.005, 0.006, fur]], 14, 2, (u, t, p) => { if (t > 1.6 && p[1] > 0.02 && Math.sin(p[0] * 190) > 0.5) m.color(dark); return 1; }); m.color(0xe88a80).ball(0, -0.004, -0.076, 0.008, 0.006, 0.005, 0); m.color(0x3a2418); for (const s of [-1, 1]) { const E: V3[] = []; for (let i = 0; i <= 4; i++) { const a = (i / 4 - 0.5) * 1.5; E.push([s * (0.027 + Math.sin(a) * 0.014), 0.008 - Math.cos(a) * 0.006, -0.061 + Math.abs(a) * 0.004]); } m.tube(E, 0.0022, 4); } m.color(0xfff8ec); for (const s of [-1, 1]) for (const y of [-0.01, -0.017]) m.tube([[s * 0.02, y, -0.066], [s * 0.085, y * 1.6 + 0.004, -0.055]], 0.0009, 3); m.pop(); });
    for (const s of [-1, 1]) rig.part(3.1, (m) => { m.push(-0.045, 0.088, -0.17, 0.25, 0, 0.12, 1.28).push(s * 0.036, 0.04, 0.0, 0, 0, -s * 0.28); for (const q of [1, -1]) m.color(q > 0 ? 0xe8a898 : fur).grid(2, 2, (u, v) => [(u - 0.5) * 0.045 * (1 - v), v * 0.05, -Math.sin(u * 3.14) * -0.012 * (1 - v) + (q > 0 ? -0.002 : 0.002)], q); m.pop().pop(); }, (p) => sat((p[1] - 0.11) * 20));
    rig.part(PART.tail, (m) => { const T: V3[] = [], R: number[] = []; for (let i = 0; i <= 12; i++) { const a = 2.6 + (i / 12) * 2.9, q = 0.2 + 0.012 * Math.sin(i); T.push([Math.sin(a) * q * 1.12, 0.03, -Math.cos(a) * q]); R.push(0.024 - (i / 12) * 0.008); } m.color(fur); m.tube(T, R, 7, 2); m.color(pale).ball(T[12][0], 0.03, T[12][2], 0.018, 0.018, 0.018, 1); }, (p) => { const a = Math.atan2(p[0], -p[2]); return sat(((a < 0 ? a + TAU : a) - 3.9) / 1.6); }); return rig.geo();
  }
  update(c: Ctx) {
    const i = c.isl, b = i.type === 'haven' ? i.decor.filter((d) => d.k === 'bench')[[0, 2, 1][i.id % 3]] : undefined, m = this.mesh; m.visible = !!b && hyp(b.x - c.cam.x, b.z - c.cam.z) < 45; if (!b || !m.visible) return; const k = Math.cos(b.yaw), s = Math.sin(b.yaw), o = i.id % 2 ? 0.42 : -0.42, dt = Math.min(c.dt, 0.05);
    if (this.isl !== i) { this.isl = i; const C = [[0xd8863c, 0xa85420, 0xf8ecd8], [0x8c8a8c, 0x565458, 0xe8e4e0], [0x3a3436, 0x2a2628, 0xf4ecdc]][i.id % 3]; m.geometry.dispose(); m.geometry = this.shape(C[0], C[1], C[2]); m.position.set(b.x + o * k, b.y + 0.468, b.z - o * s); m.rotation.y = b.yaw + Math.PI + 0.5; }
    const d = hyp(m.position.x - c.cam.x, m.position.z - c.cam.z), awake = d < 3.2; if (awake && c.t > this.say) { this.say = c.t + 9 + Math.random() * 12; sound.play(Math.random() < 0.65 ? 'purr' : 'meow', m.position.x, m.position.y, m.position.z, 1.2); } m.scale.setScalar(1.12 * Math.max(0.01, near(d, 43, 10))); this.up = ease(this.up, awake ? 1 : 0, awake ? 2.4 : 0.8, dt); if ((this.tm -= dt) < 0) this.tm = 3 + Math.abs(Math.sin(c.t * 17)) * 5; this.fl = ease(this.fl, this.tm < 0.9 ? Math.max(0, Math.sin(this.tm * 10.5)) : 0, 9, dt); this.u.uCat.value.set(Math.sin(c.t * 1.9), this.fl, this.up, this.tm > 1.5 && this.tm < 1.75 ? 1 : 0);
  }
}

/** Everything with feet. */
export class GroundLife {
  group = new THREE.Group(); private crab = new Crawlers(true, crabs(12), 12, new Rng(9), [[0.92, 0.26, 0.1], [0.86, 0.38, 0.16], [0.35, 0.42, 0.62], [0.95, 0.5, 0.22]]); private liz = new Crawlers(false, lizards(5), 5, new Rng(19), [[0.3, 0.55, 0.2], [0.2, 0.5, 0.5], [0.6, 0.45, 0.2]]); private hens = new Hens(); private cat = new Cat();
  constructor() { this.group.add(this.crab.herd.mesh, this.liz.herd.mesh, this.hens.herd.mesh, this.cat.mesh); }
  update(c: Ctx, tier: number) { this.crab.update(c, [3, 6, 10, 12][tier]); this.liz.update(c, [0, 2, 4, 5][tier]); this.hens.update(c, [4, 9, 9, 9][tier]); this.cat.update(c); }
}
