/** Places where fish gather: the water boils, silver backs leap, and gulls come for what is left. */
import * as THREE from 'three';
import type { Ctx, Scenery } from './ctx';
import type { Tackle } from './tackle';
import { GB } from './geo';
import { makeMat } from './materials';
import { speciesGeo } from './fishes';
import { shownLength, wetFish } from './rods';
import { Boil } from './rings';
import { Spot, spots } from '../world/angling';
import { SPECIES } from '../world/fish';
import { waveHeight } from '../world/waves';
import { fx, fz, hyp, sat, smooth, TAU } from '../core/math';
import { sound } from '../core/audio';

const NEAR = 190, BIRDS = 5, AIR = 1.05;
type V3 = [number, number, number];
/** The same numbers on every screen: a spot is somewhere the whole crew can point at. */
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

function gull() {
  const g = new GB(); g.jit = 0.01; const both = (a: V3, b: V3, c: V3, d: V3) => { g.quad(a, b, c, d).quad(d, c, b, a); };
  g.color(0xfbf8f0).ball(0, 0, 0.02, 0.085, 0.08, 0.24, 2).ball(0, 0.035, -0.22, 0.058, 0.056, 0.075, 1); g.color(0xf2a43c).cyl([0, 0.03, -0.28], [0, 0.015, -0.365], 0.02, 0.004, 5); g.color(0x22242c); for (const s of [-1, 1]) g.ball(s * 0.045, 0.05, -0.245, 0.012, 0.012, 0.012, 0);
  g.color(0xfbf8f0); both([-0.03, 0.01, 0.2], [0.03, 0.01, 0.2], [0.08, 0.01, 0.38], [-0.08, 0.01, 0.38]);
  for (const s of [-1, 1]) { const P = (x: number, z: number, y = 0.03): V3 => [s * x, y, z]; g.color(0xc8d0d8); both(P(0.05, -0.1), P(0.3, -0.16), P(0.3, 0.06), P(0.05, 0.12)); both(P(0.3, -0.16), P(0.56, -0.08), P(0.55, 0.08), P(0.3, 0.06)); g.color(0x3a4048); both(P(0.56, -0.08), P(0.8, 0.07), P(0.76, 0.12), P(0.55, 0.08)); }
  return g.build({ smooth: 50 });
}

export class Spots implements Scenery {
  group = new THREE.Group(); private birds: THREE.InstancedMesh; private fish: THREE.Mesh[] = []; private o = new THREE.Object3D(); private near: Spot[] = []; private look = 0; private nBirds = BIRDS; private bubble: number[] = [0, 0, 0]; private fade = new Map<string, number>(); private wasUp: boolean[] = []; private cry = 4; private boil = new Boil();
  constructor(private T: Tackle) {
    // wings beat in bursts, then the bird glides; the phase comes from where it is
    const mat = makeMat('base', { side: THREE.DoubleSide, trans: 0.25, wvert: 'float bt=t*7.5+M[3].y*3.; float fl=smoothstep(-.35,.5,sin(t*.7+M[3].y*1.7)); float ax=abs(position.x); wp+=M[1].xyz*(ax*(.18+sin(bt)*.55*fl)+ax*ax*(sin(bt-.9)*.35*fl-.16));' });
    this.birds = new THREE.InstancedMesh(gull(), mat, BIRDS * 3); this.birds.frustumCulled = false; this.birds.count = 0; this.group.add(this.birds, this.boil.mesh); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(speciesGeo(0), wetFish()); m.visible = false; this.fish.push(m); this.group.add(m); } T.extra = (s, c) => this.shadows(s, c);
  }
  setTier(tier: number) { this.nBirds = tier ? BIRDS : 3; }
  update(c: Ctx) {
    this.group.visible = !c.under; if (c.under) return; this.look -= c.dt; if (this.look < 0) { this.look = 0.6; this.near = spots(c.env).filter((s) => hyp(s.x - c.cam.x, s.z - c.cam.z) < NEAR).sort((a, b) => hyp(a.x - c.cam.x, a.z - c.cam.z) - hyp(b.x - c.cam.x, b.z - c.cam.z)).slice(0, 3); for (const s of this.near) if (!this.fade.has(s.id)) this.fade.set(s.id, 0); for (const k of this.fade.keys()) if (!this.near.some((s) => s.id === k)) this.fade.delete(k); }
    const { t, dt, cam } = c, o = this.o; let b = 0; this.fish.forEach((m) => (m.visible = false)); this.boil.begin();
    this.near.forEach((s, i) => {
      const d = hyp(s.x - cam.x, s.z - cam.z), k = Math.min(1, (this.fade.get(s.id) ?? 0) + dt * 0.6); this.fade.set(s.id, k); const sd = hash(s.x, s.z) * 99, vis = k * smooth(NEAR, NEAR - 40, d);
      // gulls wheel low over the place, one or two dropping for a closer look
      for (let n = 0; n < this.nBirds; n++) { const dir = n % 2 ? -1 : 1, R = s.r * (0.7 + 0.22 * n) + 2, a = t * (0.34 + 0.05 * (n % 3)) * dir + n * 1.9 + sd, dip = smooth(0.55, 1, Math.sin(t * 0.37 + n * 2.1 + sd)) * 3.4, y = 6.6 + n * 1.15 + Math.sin(t * 0.5 + n) * 0.7 - dip, sc = (1.5 + 0.12 * (n % 3)) * vis; o.position.set(s.x + Math.cos(a) * R, y + waveHeight(s.x, s.z, t) * 0.3, s.z + Math.sin(a) * R); o.rotation.set(dip * 0.04, Math.atan2(Math.sin(a) * dir, -Math.cos(a) * dir) , -dir * 0.32, 'YXZ'); o.scale.setScalar(Math.max(0.001, sc)); o.updateMatrix(); this.birds.setMatrixAt(b++, o.matrix); }
      this.boil.put(s.x, s.z, s.r * 1.05, vis, t); if (d > 120) return;
      // the water simmers
      this.bubble[i] -= dt * (d < 60 ? 5 : 2.5) * c.T.parts; if (this.bubble[i] < 0) { this.bubble[i] = 1; const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * s.r * 0.8, x = s.x + Math.cos(a) * q, z = s.z + Math.sin(a) * q; if (!i && Math.random() < 0.35) this.T.rings.add(x, z, 0.5 + Math.random() * 0.7, 0.55); const h = waveHeight(x, z, t); for (let n = 0; n < 3; n++) this.T.view.parts.add(x + (Math.random() - 0.5) * 0.3, h + 0.05, z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 0.7 + Math.random() * 0.9, (Math.random() - 0.5) * 0.3, 0.05 + Math.random() * 0.06, 0.5, 0.92, 0.99, 1, 0.75, 0.02, 5); }
      // and now and then somebody jumps for joy
      for (let n = 0; n < (i ? 1 : 2); n++) { const m = this.fish[i ? i + 1 : n]; if (!m) continue; const P = 2.7 + n * 1.3 + hash(sd, n), u0 = (t + sd + n * 1.7) / P, turn = Math.floor(u0), u = ((u0 - turn) * P) / AIR, up = u < 1; const a = hash(turn, sd + n) * TAU, q = Math.sqrt(hash(turn + 7, sd)) * s.r * 0.6, yaw = hash(turn, 3 + n) * TAU, len = Math.min(0.95, shownLength(s.fish, SPECIES[s.fish].kg[1] * 500)), x = s.x + Math.cos(a) * q, z = s.z + Math.sin(a) * q, j = i * 2 + n; if (up) { m.visible = true; if (m.geometry !== speciesGeo(s.fish)) m.geometry = speciesGeo(s.fish); m.scale.setScalar(len * (0.3 + 0.7 * k)); m.position.set(x + fx(yaw) * (u - 0.5) * 2.4, waveHeight(x, z, t) - len * 0.5 + Math.sin(u * Math.PI) * (1.1 + len * 0.9), z + fz(yaw) * (u - 0.5) * 2.4); m.rotation.set(Math.cos(u * Math.PI) * 1.05, yaw, 0, 'YXZ'); } if (up !== (this.wasUp[j] ?? up)) { const e = up ? -1.2 : 1.2, X = x + fx(yaw) * e, Z = z + fz(yaw) * e; this.T.view.parts.splash(X, waveHeight(X, Z, t), Z, up ? 0.25 : 0.42); this.T.rings.add(X, Z, 1.1, 0.7); if (d < 45) sound.play('splash', X, 0, Z, up ? 0.15 : 0.3); } this.wasUp[j] = up; }
    });
    this.boil.end(); this.birds.count = b; this.birds.visible = b > 0; if (b) this.birds.instanceMatrix.needsUpdate = true; const s = this.near[0]; this.cry -= dt; if (s && this.cry < 0) { this.cry = 5 + Math.random() * 7; if (hyp(s.x - cam.x, s.z - cam.z) < 80) sound.play('gull', s.x, 7, s.z, 0.5); }
  }
  private shadows(S: Parameters<NonNullable<Tackle['extra']>>[0], c: Ctx) { const { t, cam } = c; for (const s of this.near) { const d = hyp(s.x - cam.x, s.z - cam.z); if (d > 55) continue; const sd = hash(s.x, s.z) * 99, len = Math.min(1.4, shownLength(s.fish, SPECIES[s.fish].kg[1] * 450) * 1.2), a0 = sat((55 - d) / 15) * (this.fade.get(s.id) ?? 0) * 0.75; for (let n = 0; n < 5; n++) { const dir = n % 2 ? -1 : 1, w = (0.34 + 0.06 * n) * dir, a = t * w + n * 1.3 + sd, R = s.r * (0.22 + 0.13 * n) + Math.sin(t * 0.3 + n) * 0.6; S.put(s.fish, s.x + Math.cos(a) * R, s.z + Math.sin(a) * R, Math.atan2(Math.sin(a) * dir, -Math.cos(a) * dir), len * (0.8 + 0.1 * n), a0, t * 6 + n, t); } } }
}
