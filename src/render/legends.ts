import * as THREE from 'three';
import { save } from '../core/save';
import { Rng } from '../core/rng';
import { smooth, TAU } from '../core/math';
import { rests } from '../world/legends';
import type { Ctx, Scenery } from './ctx';
import type { Particles } from './fx';
import { itemGeo } from './items';
import { M, rawMat } from './materials';
import { mixHex, Sculpt, tone } from './sculpt';

/** The heap of stones a named weapon stands in, with its name scratched into the biggest one. */
function heap(g: Sculpt, seed: number) {
  const r = new Rng(seed + 3); for (const [R, n, h, y] of [[0.78, 8, 0.3, 0.02], [0.5, 6, 0.3, 0.22], [0.2, 4, 0.28, 0.42]]) for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r.range(-0.2, 0.2) + R * 4; g.mat('stone', 1.2).color(mixHex(tone(0x8f8a86, r.range(0.7, 1.1)), 0x5f7a50, r.range(0, 0.45))).push(Math.sin(a) * R, y + h * 0.3, Math.cos(a) * R, a, r.range(-0.3, 0.3), r.range(-0.25, 0.25)).ball(0, 0, 0, r.range(0.22, 0.34), h * r.range(0.55, 0.7), r.range(0.2, 0.3), 8, { shape: (q, j) => 1 + 0.12 * Math.sin(q * 3 + j + k) }).pop(); }
  // stones of those who tried
  for (let k = 0; k < 5; k++) { const a = r.range(0, TAU), q = r.range(1.3, 2.1); g.mat('stone', 1.4).color(tone(0x9a958e, r.range(0.8, 1.05))).push(Math.sin(a) * q, 0.16, Math.cos(a) * q, a + r.range(-0.4, 0.4), r.range(-0.18, 0.1), r.range(-0.15, 0.15)).box(0, 0, 0, r.range(0.22, 0.34), r.range(0.45, 0.7), 0.1, 0.03, 0.8).pop(); }
}
const ARC = 24;
/** Weapons waiting to be found, the light over them, and what they throw when they are used. */
export class LegendsView implements Scenery {
  group = new THREE.Group(); private have = '?'; private beams: THREE.Mesh; private uOn = { value: 0 }; private here = new Map<number, THREE.Group>(); private moons: { m: THREE.Mesh; d: THREE.Vector3; t: number; u: { value: THREE.Vector4 } }[] = []; private waves: { x: number; y: number; z: number; t: number; c: [number, number, number] }[] = []; private glint = 0;
  constructor() {
    this.beams = new THREE.Mesh(new THREE.BufferGeometry(), rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: this.uOn }, vertexShader: 'attribute vec3 mid; attribute vec4 tint; varying vec4 vC; varying vec2 vQ; uniform float uTime; void main(){ vec3 d=mid-cameraPosition; float l=length(d.xz); vec2 s=vec2(-d.z,d.x)/max(l,.01); float w=.55+l*.0035; vec3 p=mid+vec3(s.x*position.x*w,position.y,s.y*position.x*w); vQ=position.xy; vC=tint; vC.a*=smoothstep(2.,9.,l)*smoothstep(900.,500.,l); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'varying vec4 vC; varying vec2 vQ; uniform float uOn,uTime; void main(){ float x=abs(vQ.x),h=vQ.y/46.; float a=pow(1.-x,2.2)*pow(1.-h,1.6)*(.75+.25*sin(h*34.-uTime*1.7)*sin(h*11.+uTime*.6)); a+=.6*pow(1.-x,14.)*pow(1.-h,2.); gl_FragColor=vec4(vC.rgb*a*vC.a*uOn,1.); }' })); this.beams.frustumCulled = false; this.beams.renderOrder = 8; this.group.add(this.beams);
    // a crescent of light
    const P: number[] = [], U: number[] = [], I: number[] = []; for (let i = 0; i <= ARC; i++) { const q = i / ARC, a = (q - 0.5) * 2.5, w = Math.sin(q * Math.PI); for (const k of [0, 1]) { const r = 1.25 - k * 0.42 * w; P.push(Math.sin(a) * r, 0, -Math.cos(a) * r + 0.7); U.push(q, k); } if (i < ARC) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    for (let i = 0; i < 3; i++) { const u = { value: new THREE.Vector4(1, 1, 1, 0) }, m = new THREE.Mesh(g, rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: u }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform vec4 uC; void main(){ float e=sin(vU.x*3.1416); float a=e*(.25*(1.-vU.y)+1.6*pow(1.-vU.y,5.)); gl_FragColor=vec4((uC.rgb+.5*pow(1.-vU.y,9.))*a*uC.a,1.); }' })); m.visible = false; m.frustumCulled = false; m.renderOrder = 9; this.moons.push({ m, d: new THREE.Vector3(), t: 9, u }); this.group.add(m); }
  }
  setTier() { for (const g of this.here.values()) g.removeFromParent(); this.here.clear(); }
  private rebuild() {
    const P: number[] = [], Q: number[] = [], C: number[] = [], I: number[] = []; for (const r of rests()) { if (save.arms.includes(r.l.id)) continue; const b = P.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 46], [-1, 46]]) { P.push(x, y, 0); Q.push(r.x, r.y + 0.6, r.z); C.push(...r.l.c, 1); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = this.beams.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('mid', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); this.beams.visible = I.length > 0; for (const o of this.here.values()) o.removeFromParent(); this.here.clear();
  }
  update(c: Ctx) {
    const k = save.arms.join(); if (k !== this.have) { this.have = k; this.rebuild(); } this.uOn.value = (0.16 + 0.5 * c.night) * (c.under ? 0 : 1); this.glint -= c.dt;
    for (const r of rests()) {
      const d = Math.hypot(r.x - c.cam.x, r.z - c.cam.z); let g = this.here.get(r.n); if (d > 170) { if (g) g.visible = false; continue; } const mine = save.arms.includes(r.l.id);
      if (!g) { g = new THREE.Group(); const s = new Sculpt(c.tier > 0 ? 1 : 0.7); heap(s, r.n); const h = new THREE.Mesh(s.build(), M.base); h.castShadow = h.receiveShadow = true; g.add(h); if (!mine) { const w = new THREE.Mesh(itemGeo(r.l.id, c.tier === 0)!, M.base); w.castShadow = true; w.name = 'arm'; if (r.l.id.startsWith('sword')) { w.position.y = 1.72; w.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); w.scale.setScalar(1.25); } else { w.position.y = 1.15; w.rotation.set(0.35, 0, 0, 'YXZ'); w.scale.setScalar(1.3); } g.add(w); } g.position.set(r.x, r.y, r.z); g.rotation.y = r.n * 1.3; this.group.add(g); this.here.set(r.n, g); }
      g.visible = true; const w = g.children[1]; if (w && !mine) { w.rotation.y = c.t * 0.7 + r.n; w.position.y = (r.l.id.startsWith('sword') ? 1.72 : 1.15) + Math.sin(c.t * 1.3 + r.n) * 0.05; }
      if (!mine && d < 60 && this.glint < 0) { const a = Math.random() * TAU, q = 0.3 + Math.random() * 1.2; c.parts.add(r.x + Math.cos(a) * q, r.y + 0.2 + Math.random(), r.z + Math.sin(a) * q, 0, 0.5 + Math.random() * 0.5, 0, 0.05, 1.8, ...r.l.c, -1); } }
    if (this.glint < 0) this.glint = 0.07;
    for (const q of this.moons) { if (q.t > 0.9) { q.m.visible = false; continue; } q.t += c.dt; q.m.visible = true; q.m.position.addScaledVector(q.d, c.dt * 17); q.m.scale.setScalar(0.55 + q.t * 1.5); q.u.value.w = 1.5 * smooth(0, 0.06, q.t) * smooth(0.9, 0.45, q.t); if (Math.random() < c.dt * 40) c.parts.add(q.m.position.x, q.m.position.y, q.m.position.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0.06, 0.5, q.u.value.x, q.u.value.y, q.u.value.z, -1); }
    for (const w of [...this.waves]) { const was = w.t; w.t += c.dt; if (w.t > 0.45) { this.waves.splice(this.waves.indexOf(w), 1); continue; } void was; const R = 1 + w.t * 11, n = Math.round(6 + 10 * c.parts.budget); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, x = w.x + Math.cos(a) * R, z = w.z + Math.sin(a) * R; c.parts.add(x, w.y + 0.1, z, Math.cos(a) * 3, 1.5 + Math.random() * 2, Math.sin(a) * 3, 0.2, 0.5, 0.75, 1, 1, 0.55, 0.3, 1); if (i % 3 === 0) c.parts.add(x, w.y + 0.3, z, Math.cos(a) * 2, 1, Math.sin(a) * 2, 0.09, 0.5, ...w.c, -1); } }
  }
  wave(p: THREE.Vector3, c: [number, number, number], P: Particles) { this.waves.push({ x: p.x, y: p.y, z: p.z, t: 0, c }); P.splash(p.x, p.y, p.z, 1.2); }
  crescent(p: THREE.Vector3, d: THREE.Vector3, c: [number, number, number]) { const q = this.moons.reduce((a, b) => (b.t > a.t ? b : a)); q.t = 0; q.d.copy(d).normalize(); q.m.position.copy(p); q.m.rotation.set(Math.asin(Math.max(-1, Math.min(1, q.d.y))), Math.atan2(-q.d.x, -q.d.z), 0.35 * (Math.random() < 0.5 ? 1 : -1), 'YXZ'); q.u.value.set(c[0], c[1], c[2], 0); }
  bolt(a: THREE.Vector3, b: THREE.Vector3, P: Particles) { let x = a.x, y = a.y, z = a.z; const n = 9; for (let i = 1; i <= n; i++) { const t = i / n, j = i === n ? 0 : 0.34, X = a.x + (b.x - a.x) * t + (Math.random() - 0.5) * j, Y = a.y + (b.y - a.y) * t + (Math.random() - 0.5) * j, Z = a.z + (b.z - a.z) * t + (Math.random() - 0.5) * j; for (let k = 0; k < 4; k++) { const q = k / 4; P.add(x + (X - x) * q, y + (Y - y) * q, z + (Z - z) * q, 0, 0, 0, 0.13, 0.16 + Math.random() * 0.14, 0.65, 0.85, 1, -1); } x = X; y = Y; z = Z; } P.spark(b.x, b.y, b.z, 8, 0.6, 0.85, 1); }
  breath(a: THREE.Vector3, d: THREE.Vector3, P: Particles) { const n = Math.round(16 + 34 * P.budget); for (let i = 0; i < n; i++) { const s = 0.28, v = 7 + Math.random() * 9; P.add(a.x, a.y, a.z, (d.x + (Math.random() - 0.5) * s) * v, (d.y + (Math.random() - 0.3) * s) * v, (d.z + (Math.random() - 0.5) * s) * v, 0.16 + Math.random() * 0.2, 0.35 + Math.random() * 0.35, 1, 0.45 + Math.random() * 0.3, 0.1, -1, 0.9, -0.15, i % 3 ? 8 : 3, 2.2); } }
  /** Where they lie. */ static spots = rests;
}
