import * as THREE from 'three';
import type { Ctx } from './ctx';
import type { Dolphin } from '../player/dolphin';
import { SEAT, SIZE } from '../player/dolphin';
import { damp, wrapPi } from '../core/math';
import { waveHeight } from '../world/waves';
import { foam, stirMat } from './foam';
import { beastGeo, MODELS } from './beasts';
import { Herd } from './critter';
import type { PlayerS } from '../sim/types';

const N = 30;
/** The track of something quick at the surface: torn foam down the middle, ripples spreading to both sides. Painted into the foam map. */
class Streak {
  private pts: number[][] = []; private pos = new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3); private at = new THREE.BufferAttribute(new Float32Array(N * 2 * 4), 4); mesh: THREE.Mesh; private run = 0;
  constructor() {
    const g = new THREE.BufferGeometry(), ix: number[] = []; g.setAttribute('position', this.pos); g.setAttribute('iA', this.at); for (let i = 0; i < N - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(ix); this.pos.setUsage(THREE.DynamicDrawUsage); this.at.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Mesh(g, stirMat('attribute vec4 iA; varying vec4 vA; varying vec2 vS; void main(){ vA=iA; vec2 p=position.xz; vS=p; /*end*/ }', `varying vec4 vA; varying vec2 vS;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
      void main(){ float u=vA.x,age=vA.y,s=vA.z,a=abs(u); float n=vn(vS*3.1)*.6+vn(vS*7.3)*.4; float core=smoothstep(.34+.1*n,.06,a),torn=smoothstep(age*.75+.1,age*.75+.42,n+.3*(1.-a*2.)); float edge=exp(-pow((a-.72)/.13,2.));
      float fade=1.-smoothstep(.55,1.,age); float f=(core*torn*(1.05-.5*age)+edge*.34*smoothstep(.35,.75,n)*(1.-age))*s*fade; gl_FragColor=vec4(f*.8,(core*.75+edge*.2)*s*fade*.6,vec2(vA.w,0.)*0.+normalize(vec2(dFdx(u),dFdy(u))+1e-5)*(edge*.22*sin((a-.72)*26.))*s*fade); }`)); this.mesh.frustumCulled = false; this.mesh.visible = false; foam.scene.add(this.mesh);
  }
  update(dt: number, x: number, z: number, power: number) {
    const P = this.pts; for (const p of P) p[2] += dt; while (P.length && P[P.length - 1][2] > 2.6) P.pop(); this.run -= dt; if (power > 0.02 || P.length) { if (this.run < 0 || !P.length) { P.unshift([x, z, 0, power]); this.run = 0.085; if (P.length > N) P.pop(); } else if (P.length) { P[0][0] = x; P[0][1] = z; P[0][3] = power; } } if (P.length < 3) { this.mesh.visible = false; return; }
    for (let i = 0; i < N; i++) { const k = Math.min(i, P.length - 1), p = P[k], a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)], dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz) || 1, age = p[2] / 2.6, w = 0.34 + 2.5 * Math.pow(age, 0.8); for (const s of [0, 1]) { const q = i * 2 + s, e = s ? 1 : -1; this.pos.setXYZ(q, p[0] - (dz / l) * w * e, 0, p[1] + (dx / l) * w * e); this.at.setXYZW(q, e, k >= P.length - 1 ? 1 : age, p[3], 0); } }
    this.pos.needsUpdate = this.at.needsUpdate = true; this.mesh.visible = true;
  }
}
interface Seen { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; yr: number; ph: number; }
/** The dolphins that people hold on to: yours, and one for every friend whose state says they hold a fin. */
export class Pals {
  group = new THREE.Group(); private herd: Herd | null = null; private seen = new Map<number, Seen>(); private own: Dolphin | null = null; private ps: Map<number, PlayerS> | null = null; private me = 0; private tracks = new Map<number, Streak>();
  setTier(t: number) { if (this.herd) this.herd.mesh.castShadow = t >= 2; }
  feed(own: Dolphin, ps: Map<number, PlayerS>, me: number) { this.own = own; this.ps = ps; this.me = me; }
  /** How the animal under a rider lies in the water. */
  pose(id: number): Seen | null { const d = this.own; if (id === this.me) return d && d.riding ? d : null; return this.seen.get(id) ?? null; }
  update(c: Ctx) {
    const d = this.own, others = this.ps ? [...this.ps.values()].filter((p) => p.st === 'fin' && p.id !== this.me) : []; if (!this.herd && ((d && d.st !== 'off') || others.length)) { this.herd = new Herd(beastGeo('dolphin'), MODELS.dolphin.move, 5); this.group.add(this.herd.mesh); } const h = this.herd; if (!h) return;
    h.begin(); const wake = (id: number, x: number, y: number, z: number, v: number) => { let k = this.tracks.get(id); const up = waveHeight(x, z, c.t) - y, pw = Math.min(1, Math.max(0, (v - 2) / 7)) * (up > 1 || up < -0.5 ? 0 : 1); if (!k) { if (pw < 0.02) return; this.tracks.set(id, (k = new Streak())); } k.update(c.dt, x, z, pw); };
    if (d && d.st !== 'off') { h.put(d.x, d.y, d.z, d.yaw, d.pitch, d.roll, SIZE * d.s, d.ph, d.beat, d.bend); wake(0, d.x, d.y, d.z, d.v * d.s); } else this.tracks.get(0)?.update(c.dt, 0, 0, 0);
    for (const p of others) { let s = this.seen.get(p.id); if (!s) this.seen.set(p.id, (s = { x: p.x, y: 0, z: p.z, yaw: p.yaw, pitch: 0, roll: 0, yr: 0, ph: 0 })); const dt = Math.max(c.dt, 0.001); s.yr = damp(s.yr, wrapPi(p.yaw - s.yaw) / dt, 4, dt); s.x = p.x; s.y = p.y + SEAT; s.z = p.z; s.yaw = p.yaw; s.pitch = damp(s.pitch, p.pitch, 10, dt); s.roll = damp(s.roll, Math.max(-0.85, Math.min(0.85, s.yr * 0.42)), 4, dt); s.ph += dt * (3.2 + p.sp * 0.62); h.put(s.x, s.y, s.z, s.yaw, s.pitch, s.roll, SIZE, s.ph, 0.05 + Math.min(0.04, p.sp * 0.003), Math.max(-0.5, Math.min(0.5, -s.yr * 0.3))); wake(p.id, s.x, s.y, s.z, p.sp); }
    for (const id of this.seen.keys()) if (!others.some((p) => p.id === id)) { this.seen.delete(id); const k = this.tracks.get(id); if (k) { foam.scene.remove(k.mesh); k.mesh.geometry.dispose(); this.tracks.delete(id); } }
    h.end();
  }
}
