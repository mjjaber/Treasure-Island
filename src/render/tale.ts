import * as THREE from 'three';
import { Rng } from '../core/rng';
import { clamp, damp, sat, smooth, TAU } from '../core/math';
import { CLIMB, FIGHT, KINDLE, LENS, LIGHT, LIT, SPARK, talePlaces, WICK } from '../world/tales';
import { ground } from '../world/world';
import { waveHeight } from '../world/waves';
import type { Ctx, Scenery } from './ctx';
import { LIGHT_GLSL, M, rawMat } from './materials';
import { mixHex, Sculpt, tone, V3 } from './sculpt';

const BRASS = 0xb8893e;
/** Profile of the great lens: a barrel of glass prisms around a bull's eye. */
const LENS_R = 0.58, LENS_H = 1.5;
function glassGeo(seg: number) {
  const P: [number, number][] = [], N = 15; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, y0 = (a - 0.5) * LENS_H, y1 = (b - 0.5) * LENS_H, R = (y: number) => LENS_R * (1 - 0.52 * Math.abs(y / (LENS_H / 2)) ** 2.4), up = y0 + y1 > 0; if (Math.abs(i - (N - 1) / 2) < 1.6) { P.push([R(y0) + 0.05, y0], [R(y1) + 0.05, y1]); continue; } P.push(up ? [R(y0) + 0.05, y0] : [R(y0) - 0.015, y0], up ? [R(y1) - 0.015, y1] : [R(y1) + 0.05, y1]); }
  const g = new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), seg).toNonIndexed(); g.computeVertexNormals(); return g;
}
const frame = (g: Sculpt) => {
  g.mat('metal', 3, 'leather').color(BRASS); const h = LENS_H / 2; for (const s of [-1, 1]) g.turnAt(0, s * h, 0, [[0.2, -0.05], [0.34, -0.05], [0.36, 0], [0.34, 0.05], [0.2, 0.05]], 26); g.turnAt(0, h, 0, [[0.34, 0.04], [0.24, 0.16], [0.1, 0.22], [0.05, 0.3], [0, 0.31]], 20);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, P: V3[] = []; for (let k = 0; k <= 10; k++) { const y = (k / 10 - 0.5) * LENS_H, r = LENS_R * (1 - 0.52 * Math.abs(y / h) ** 2.4) + 0.075; P.push([Math.sin(a) * r, y, Math.cos(a) * r]); } g.tube(P, [0.022], 6); } const R: V3[] = []; for (let k = 0; k <= 30; k++) R.push([Math.sin((k / 30) * TAU) * 0.655, 0, Math.cos((k / 30) * TAU) * 0.655]); for (const y of [-0.17, 0.17]) g.tube(R.map(([x, , z]) => [x, y, z] as V3), [0.018], 5);
};
/** A rowing boat, twenty planks and a great deal of patience. Bow towards -z. */
function boat(g: Sculpt) {
  const L = 2.1, at = (u: number, v: number): V3 => { const z = (v - 0.5) * 2 * L, t = (v - 0.5) * 2, w = 0.72 * Math.pow(Math.max(0, 1 - Math.abs(t) ** (t < 0 ? 2.1 : 4.5)), 0.62) + 0.02, a = (u - 0.5) * 2, k = Math.abs(a); return [Math.sign(a) * w * Math.sin(k * 1.5) ** 0.8, -0.3 + 0.62 * k ** 2.3 + 0.24 * (t < 0 ? t * t * k : t * t * 0.5 * k), z]; };
  g.mat('wood', 1).patch(at, 24, 22, { thick: 0.035, along: true, back: 0x8f8a7c, col: (u, v) => { const k = Math.abs(u - 0.5) * 2, p = Math.abs(((k * 6) % 1) - 0.5); return mixHex(tone(mixHex(0xa39c8a, 0x6e7f80, smooth(0.5, 0.2, k)), p > 0.43 ? 0.55 : 0.92 + 0.1 * Math.sin(v * 40 + Math.floor(k * 6) * 3)), 0x46564a, smooth(0.34, 0.1, k) * 0.7); } });
  for (const s of [-1, 1]) { const P: V3[] = []; for (let i = 0; i <= 14; i++) { const q = at(s > 0 ? 1 : 0, i / 14); P.push([q[0], q[1] + 0.02, q[2]]); } g.color(0x7c6a52).tube(P, [0.034], 7); g.mat('metal', 3).color(0x5a4638).tube([[s * 0.74, 0.34, 0.25], [s * 0.76, 0.46, 0.25]], [0.016], 5); g.mat('wood', 1); }
  for (const z of [-0.75, 0.55, 1.45]) g.color(0x8c7e68).box(0, 0.16, z, 1.24, 0.045, 0.27, 0.012); for (let i = -3; i <= 3; i++) { const P: V3[] = []; for (let k = 0; k <= 8; k++) { const q = at(k / 8, 0.5 + i * 0.12); P.push([q[0] * 0.95, q[1] + 0.035, q[2]]); } g.color(0x75684f).tube(P, [0.024], 5); }
  // a crook for the lantern, a folded blanket, a tin cup
  g.color(0x6a543c).tube([[0, -0.1, -1.35], [0.02, 0.9, -1.42], [0.02, 1.55, -1.5], [0.02, 1.78, -1.72], [0.02, 1.7, -1.95]], [0.035, 0.03, 0.026, 0.022, 0.018], 8); g.mat('cloth', 2).color(0x6a7f94).box(-0.2, 0.23, 1.45, 0.5, 0.1, 0.26, 0.04).color(0x8fa6b6).box(-0.2, 0.3, 1.44, 0.46, 0.05, 0.24, 0.02); g.mat('metal', 3).color(0xa8a8a4).turnAt(0.28, 0.185, 0.55, [[0, 0], [0.05, 0], [0.055, 0.11], [0.045, 0.11], [0.04, 0.02]], 12);
}
const oar = (g: Sculpt) => { g.mat('wood', 1).color(0x9c9078).tube([[-0.5, 0, 0], [0.9, 0, 0], [1.5, 0, 0]], [0.03, 0.026, 0.024], 7).patch((u, v) => [1.45 + v * 0.62, 0.008, (u - 0.5) * 0.17 * Math.sin(Math.min(1, v * 1.5 + 0.35) * 1.57)], 4, 6, { thick: 0.02 }); };
const lantern = (g: Sculpt, glow: number) => { g.mat('metal', 3, 'leather').color(0x6a5230).turn([[0, -0.16], [0.085, -0.16], [0.09, -0.12], [0.07, -0.11]], 12).turn([[0.075, 0.09], [0.09, 0.1], [0.05, 0.17], [0.02, 0.19], [0, 0.19]], 12); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; g.tube([[Math.sin(a) * 0.075, -0.12, Math.cos(a) * 0.075], [Math.sin(a) * 0.075, 0.1, Math.cos(a) * 0.075]], [0.008], 4); } const R: V3[] = []; for (let i = 0; i <= 10; i++) R.push([Math.cos((i / 10) * Math.PI) * 0.05, 0.19 + Math.sin((i / 10) * Math.PI) * 0.07, 0]); g.tube(R, [0.007], 4); g.mat('plain', 1, 'glow').color(glow, 1).ball(0, -0.02, 0, 0.055, 0.09, 0.055, 10); };
/** The cairn on Candlewood: stacked stones, hundreds of candle stumps, a small tin box. */
function cairn(g: Sculpt) {
  const r = new Rng(8), ring = [[0.95, 9, 0.34], [0.8, 8, 0.3], [0.62, 6, 0.27], [0.42, 5, 0.25], [0.22, 3, 0.22], [0, 1, 0.24]]; let y = -0.06; ring.forEach(([R, n, h], i) => { for (let k = 0; k < n; k++) { const a = (k / n) * TAU + i * 0.5 + r.range(-0.1, 0.1); g.mat('stone', 1.2).color(mixHex(tone(0x98928c, r.range(0.74, 1.08)), 0x6a7f54, i < 2 ? r.range(0, 0.5) : r.range(0, 0.2))).push(Math.sin(a) * R, y + h / 2, Math.cos(a) * R, a + r.range(-0.3, 0.3), r.range(-0.12, 0.12), r.range(-0.12, 0.12)).ball(0, 0, 0, r.range(0.28, 0.38), h * 0.6, r.range(0.24, 0.3), 10, { shape: (q, j) => 1 + 0.09 * Math.sin(q * 3 + j + k) }).pop(); } y += h * 0.86; });
  for (let i = 0; i < 34; i++) { const a = r.range(0, TAU), R = r.range(1.15, 1.8), h = r.range(0.05, 0.22), x = Math.sin(a) * R, z = Math.cos(a) * R, c = r.pick([0xf0e6cc, 0xe8d4b0, 0xd8b8a8, 0xc8d4d8]); g.mat('plain', 1, 'skin').color(c).turnAt(x, -0.02, z, [[0.085, 0], [0.05, 0.015], [0.04, 0.03], [0.037, h], [0.02, h + 0.004], [0, h - 0.01]], 9); }
  g.mat('metal', 2).color(0x6f8496).push(0.75, 0.06, 1.15, 0.5, 0.06, 0).box(0, 0.1, 0, 0.4, 0.2, 0.26, 0.02).color(0x8fa4b2).box(0, 0.215, 0, 0.42, 0.045, 0.28, 0.015).color(BRASS).box(0, 0.16, 0.14, 0.06, 0.08, 0.02, 0.006).pop();
}
const STAR_V = /* glsl */ `
attribute vec4 iP; attribute vec4 iC; varying vec2 vU; varying vec3 vC; varying float vK;
void main(){ vU=position.xy; vK=step(0.,iC.w); vec4 p=viewMatrix*vec4(iP.xyz,1.); float d=length(p.xyz); float s=max(iP.w,d*abs(iC.w)); vC=iC.rgb*exp(-d*uFogP.x*.22); p.xy+=position.xy*s; p.xyz*=max(.3,1.-s*.5/max(d,.1)); gl_Position=projectionMatrix*p; }`;
const STAR_F = /* glsl */ `varying vec2 vU; varying vec3 vC; varying float vK; void main(){ float r=length(vU); if(r>1.) discard; float e=1.-r; float ray=max(0.,1.-abs(vU.y)*26.)*e+max(0.,1.-abs(vU.x)*40.)*e*.5; gl_FragColor=vec4(vC*(vK>.5?e*e*e*.5+exp(-r*r*240.)*2.2+ray*.35:e*e*(.35+.65*e)),1.); }`;
/** Small far lights that haze and distance cannot swallow. */
export class Stars {
  private p: Float32Array; private c: Float32Array; private n = 0; mesh: THREE.Mesh; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private g = new THREE.InstancedBufferGeometry();
  constructor(private N = 16) { this.p = new Float32Array(N * 4); this.c = new Float32Array(N * 4); const g = this.g; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', (this.a = new THREE.InstancedBufferAttribute(this.p, 4))); g.setAttribute('iC', (this.b = new THREE.InstancedBufferAttribute(this.c, 4))); this.mesh = new THREE.Mesh(g, rawMat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform vec4 uFogP;' + STAR_V, fragmentShader: STAR_F })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; }
  begin() { this.n = 0; }
  /** `s` size in metres, `m` smallest size as a share of the distance; below zero for a soft glow with no point of light in it */ put(x: number, y: number, z: number, s: number, m: number, r: number, g: number, b: number) { if (this.n >= this.N) return; this.p.set([x, y, z, s], this.n * 4); this.c.set([r, g, b, m], this.n * 4); this.n++; }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; this.a.needsUpdate = this.b.needsUpdate = true; }
}
const BEAM = 640;
function beamGeo() { const P: number[] = [], V: number[] = [], I: number[] = [], S = 18, R = 10; for (const w of [0, Math.PI]) { const o = P.length / 3; for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) { const a = (i / S) * TAU, t = (j / R) ** 1.6, r = 0.55 + t * 30, z = -t * BEAM; P.push(Math.cos(a) * r * Math.cos(w) + z * Math.sin(w), Math.sin(a) * r * 0.62 + t * 9, z * Math.cos(w)); V.push(Math.cos(a) * Math.cos(w), Math.sin(a), t); } for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const q = o + j * (S + 1) + i; I.push(q, q + S + 1, q + 1, q + 1, q + S + 1, q + S + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('v', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); return g; }
/** Clear glass with a green edge. `uIn`: light inside. */
export const glass = () => rawMat({ uniforms: { uIn: { value: 0 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false, vertexShader: LIGHT_GLSL + 'varying vec3 vW,vN; varying float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vY=position.y; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: LIGHT_GLSL + /* glsl */ `
varying vec3 vW,vN; varying float vY; uniform float uIn; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vW); if(dot(n,v)<0.) n=-n; float f=pow(1.-max(dot(n,v),0.),3.); vec3 r=reflect(-v,n); vec3 sky=uFogP.z>.5?uFogCol*1.4:skyAt(vec3(r.x,abs(r.y),r.z)); vec3 t=refract(-v,n,.72); vec3 thru=(uFogP.z>.5?uFogCol:mix(uAmbGnd,uAmbSky,t.y*.5+.5))*vec3(.62,.86,.82);
 float sp=pow(max(dot(r,uSunDir),0.),60.); vec3 L=lampsAt(vW,n); vec3 c=mix(thru*(.7+.5*abs(t.x)),sky,.16+.8*f)+uSunCol*sp*1.6+L*(.22+.5*f); vec3 pr=.5+.5*cos(6.283*(vec3(0.,.33,.67)+dot(r,v)*1.3+vY*2.)); c+=pr*(.05+f*.12)*(dot(uAmbSky,vec3(.33))+.1+uIn); c+=uIn*vec3(1.5,1.12,.6)*(.5+1.6*pow(max(dot(n,v),0.),3.));
 vec4 h=fogAt(vW); c=mix(c,h.rgb,h.a*(1.-uIn*.5)); gl_FragColor=vec4(outc(c),mix(.5+.42*f,.93,uIn*.8)); }` });

/** Everything that belongs to The Ninth Lamp and not to one island: the lens, the cairn, the boat that rows itself, the beam. */
export class TaleView implements Scenery {
  group = new THREE.Group(); private low = false; private made = false; private lens = new THREE.Group(); private gl!: THREE.Mesh; private cairn = new THREE.Group(); private boat = new THREE.Group(); private oars: THREE.Group[] = []; private beam!: THREE.Mesh; private stars = new Stars(); private yaw = 0; private px = 0; private pz = 0; private fade = 0; private glow = 0; private rest = 0;
  /** lights for the scene: x, y, z, reach, r, g, b */ lamps: [number, number, number, number, number, number, number][] = [];
  setTier(t: number) { const l = t === 0; if (l !== this.low && this.made) { this.made = false; for (const o of [this.lens, this.cairn, this.boat]) o.clear(); this.beam.removeFromParent(); this.oars = []; } this.low = l; }
  private make() {
    this.made = true; const mk = (f: (g: Sculpt) => void, p: THREE.Object3D) => { const s = new Sculpt(this.low ? 0.5 : 1); f(s); const m = new THREE.Mesh(s.build(), M.base); m.castShadow = true; p.add(m); return m; };
    mk(frame, this.lens); this.lens.add((this.gl = new THREE.Mesh(glassGeo(this.low ? 16 : 40), glass()))); this.gl.renderOrder = 3; mk(cairn, this.cairn); const l = mk((g) => lantern(g, 0x6ab8ff), this.cairn); l.position.set(-0.05, 1.68, 0); l.scale.setScalar(1.5);
    mk(boat, this.boat); for (const s of [1, -1]) { const o = new THREE.Group(); o.position.set(s * 0.75, 0.44, 0.25); const m = mk(oar, o); m.rotation.y = s > 0 ? 0 : Math.PI; this.oars.push(o); this.boat.add(o); } const q = mk((g) => lantern(g, 0xffd890), this.boat); q.position.set(0.02, 1.42, -1.95); q.scale.setScalar(1.35);
    this.beam = new THREE.Mesh(beamGeo(), rawMat({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: LIGHT_GLSL + 'attribute vec3 v; varying vec3 vW; varying vec3 vN; varying float vT; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vT=v.z; vN=mat3(modelMatrix)*vec3(v.xy,0.); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: LIGHT_GLSL + 'varying vec3 vW,vN; varying float vT; uniform float uA; void main(){ vec3 d=uCam-vW; float L=length(d),e=abs(dot(normalize(vN),d/L)); float a=uA*e*e*pow(1.-vT,1.7)*smoothstep(0.,.006,vT)*smoothstep(1.,14.,L); gl_FragColor=vec4(vec3(1.,.8,.48)*a,1.); }' })); this.beam.frustumCulled = false; this.beam.renderOrder = 10; this.group.add(this.beam); if (!this.lens.parent) this.group.add(this.lens, this.cairn, this.boat, this.stars.mesh);
  }
  update(c: Ctx) {
    const e = c.env, k = e.tale?.startsWith('lamp:') ? +e.tale.split(':')[1] : -1, lit = !!e.lit, near = Math.hypot(c.cam.x - 210, c.cam.z - 985); this.lamps.length = 0; if (k < 0 && !lit) { if (this.made) this.group.visible = false; return; } if (!this.made) this.make(); this.group.visible = true; const P = talePlaces(), S = this.stars; S.begin();
    // the lens: on the sand by the wreck, then in its room
    const up = (k >= FIGHT && k <= LIT) || lit, L = up ? P.lamp : P.lens; this.lens.visible = (k === LENS && Math.hypot(c.cam.x - P.lens.x, c.cam.z - P.lens.z) < 70) || (up && near < 420); this.lens.position.set(L.x, up ? L.y + 1.84 : ground(L.x, L.z) + 0.36, L.z); if (up) this.lens.rotation.set(0, lit ? c.t * 0.32 : 0.4, 0); else this.lens.rotation.set(1.15, 0.7, 0.35, 'YXZ');
    if (k === LENS && this.lens.visible) { const q = 0.5 + 0.5 * Math.sin(c.t * 1.7); S.put(L.x, L.y + 0.9, L.z, 0.5 + 0.6 * q * q, 0, 0.35, 0.5, 0.45); this.lamps.push([L.x, L.y + 1.4, L.z, 6, 0.25, 0.5, 0.45]); }
    this.glow = damp(this.glow, lit ? 1 : 0, 0.8, c.dt); (this.gl.material as THREE.ShaderMaterial).uniforms.uIn.value = this.glow * (0.94 + 0.06 * Math.sin(c.t * 11)) + (up && !lit ? 0.02 : 0);
    // the cairn
    this.cairn.visible = (k === WICK || k === SPARK) && Math.hypot(c.cam.x - P.wick.x, c.cam.z - P.wick.z) < 150; this.cairn.position.set(P.wick.x, P.wick.y, P.wick.z); if (k === WICK) { const d = Math.hypot(c.cam.x - P.wick.x, c.cam.z - P.wick.z); if (d < 500) S.put(P.wick.x, P.wick.y + 1.66, P.wick.z, 1.1, 0.012, 0.2 * (0.5 + c.night), 0.42 * (0.5 + c.night), 0.8 * (0.5 + c.night)); this.lamps.push([P.wick.x, P.wick.y + 1.7, P.wick.z, 11, 0.3 + 0.3 * c.night, 0.6 + 0.5 * c.night, 1.1 + 0.9 * c.night]); }
    this.row(c, k); this.shine(c, k, lit); S.end();
  }
  /** The boat with nobody in it. */
  private row(c: Ctx, k: number) {
    const e = c.env, on = !!(e.gx || e.gz) && k >= LIGHT, far = on ? Math.hypot(c.cam.x - e.gx!, c.cam.z - e.gz!) : 9e9; this.fade = damp(this.fade, on && k !== CLIMB && k !== FIGHT && k !== KINDLE && !(k === LIT && Math.hypot(e.gx! - talePlaces().cove.x, e.gz! - talePlaces().cove.z) > 90) ? 1 : 0, 0.9, c.dt); this.boat.visible = on && far < 320 && this.fade > 0.02; if (!on) { this.px = this.pz = 0; return; }
    if (!this.px && !this.pz) { this.px = e.gx!; this.pz = e.gz!; } const dx = e.gx! - this.px, dz = e.gz! - this.pz; this.px += dx * Math.min(1, c.dt * 5); this.pz += dz * Math.min(1, c.dt * 5); const sp = Math.hypot(dx, dz) * 5; this.rest = damp(this.rest, sp > 0.6 ? 1 : 0, 2, c.dt);
    if (sp > 0.3) { const a = Math.atan2(-dx, -dz); this.yaw += Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)) * Math.min(1, c.dt * 2); } const x = this.px, z = this.pz, y = waveHeight(x, z, c.t), fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), s = (ax: number, az: number, d: number) => (waveHeight(x + ax * d, z + az * d, c.t) - waveHeight(x - ax * d, z - az * d, c.t)) / (2 * d); this.boat.position.set(x, y + 0.16, z); this.boat.rotation.set(Math.atan(s(fx, fz, 1.8)), this.yaw, -Math.atan(s(-fz, fx, 1)), 'YXZ'); this.boat.scale.setScalar(Math.max(0.01, smooth(0, 0.5, this.fade)));
    this.oars.forEach((o, i) => { const d = i ? -1 : 1, w = c.t * 2.5; o.rotation.set(0, d * (0.5 * Math.cos(w)) * this.rest, -d * (0.34 + 0.24 * Math.sin(w) * this.rest)); });
    // the lantern keeps its own time
    const b = this.fade * (0.85 + 0.15 * Math.sin(c.t * 7) * Math.sin(c.t * 4.3)), ly = y + 1.7 + clamp(far * 0.012, 0, 5); S3.set(0.02, 1.42, -1.95).applyEuler(this.boat.rotation).add(this.boat.position); this.stars.put(S3.x, Math.max(S3.y, ly), S3.z, 2.2 + 1.6 * c.storm, 0.03 + 0.022 * c.storm, 1.15 * b, 0.8 * b, 0.4 * b); // in rain it also lights the air above it, so a wave between you never hides it for long
    if (c.storm > 0.05 && far > 30) { const h = smooth(30, 60, far) * (0.3 + 0.2 * smooth(80, 300, far)) * c.storm * b; this.stars.put(S3.x, Math.max(S3.y, ly) + 1, S3.z, 11, -0.13, 1.1 * h, 0.72 * h, 0.34 * h); } this.lamps.push([S3.x, S3.y, S3.z, 20, 1.7 * b, 1.15 * b, 0.55 * b]);
  }
  private shine(c: Ctx, k: number, lit: boolean) {
    const P = talePlaces().lamp, y = P.y + 1.84, g = this.glow, d = Math.hypot(c.cam.x - P.x, c.cam.z - P.z), dark = clamp(0.08 + c.night + c.storm * 0.7, 0, 1); this.beam.visible = lit && !c.under && g > 0.02; if (!lit) return; const a = c.t * 0.32 + 0.3; this.beam.position.set(P.x, y, P.z); this.beam.rotation.y = a; (this.beam.material as THREE.ShaderMaterial).uniforms.uA.value = g * dark * 0.34;
    // it looks at you twice in every turn
    const to = Math.atan2(-(c.cam.x - P.x), -(c.cam.z - P.z)), hit = Math.pow(Math.abs(Math.cos(a - to)), 60), b = g * (0.35 + 0.65 * dark) * (0.55 + 2.2 * hit); this.stars.put(P.x, y, P.z, 3.4 + hit * 5, 0.016 + 0.05 * hit, 1.25 * b, 0.95 * b, 0.5 * b); this.lamps.push([P.x, y + 0.5, P.z, 26, 2.4 * g * (0.4 + c.night), 1.7 * g * (0.4 + c.night), 0.85 * g * (0.4 + c.night)]);
    // the other eight answer
    if (k === LIT && d < 260) for (let i = 0; i < 8; i++) { const q = 0.35 + i * 0.785, on = smooth(0.35 + i * 0.07, 0.4 + i * 0.07, g - 0.05) * (0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(c.t * (0.7 + (i % 3) * 0.12) + i * 2), 6)) * sat(c.night * 2 + 0.3); this.stars.put(P.x + Math.sin(q) * 1500, 24, P.z + Math.cos(q) * 1500, 10, 0.014, on, 0.74 * on, 0.36 * on); }
  }
}
const S3 = new THREE.Vector3();
