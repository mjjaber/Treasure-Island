import * as THREE from 'three';
import type { Ctx } from './ctx';
import { SPECIES } from '../world/fish';
import { Rng } from '../core/rng';
import { clamp, damp, fx, fz, sat, TAU, wrapPi, yawTo } from '../core/math';
import { critterMat } from './critter';
import { speciesLod, speciesTiny } from './fishes';

/**
 * Fish schools. The computer only steers an invisible leader; the graphics card places and bends every fish.
 * Each fish follows the leader's own trail a moment later, at its own place beside it, so a turn runs through the
 * school from front to back the way it does in nature. A school can also gather into a swirling ball.
 */
const NP = 15, STEP = 0.42, MAX = 380;
const ROOM = /* glsl */ `
attribute vec4 ani; attribute vec4 iA,iB; varying vec4 vK;
uniform vec4 uP[${NP}]; uniform vec4 uQ,uS,uF; uniform vec3 uCm; uniform sampler2D uMap;
/** leader's trail, k samples ago, rounded into a smooth curve */
vec3 trail(float x){ float i=floor(x),f=x-i; int k=int(i); vec3 a=uP[k-1].xyz,b=uP[k].xyz,c=uP[k+1].xyz,d=uP[k+2].xyz; float g=1.-f,f2=f*f,f3=f2*f; return (g*g*g*a+(3.*f3-6.*f2+4.)*b+(-3.*f3+3.*f2+3.*f+1.)*c+f3*d)/6.; }
/** where fish iA,iB is at time t. uQ: clock within a step, swirl 0..1, width, height. uS: steps from first to last fish, turning speed in the ball, length of a fish, fade */
vec3 place(float t,float late){
  float lag=2.-uQ.x+late+(iA.z*.5+.5)*uS.x; vec3 c=trail(lag),a=trail(lag+.35); vec3 d=c-a; d.y=0.; float l=length(d); d=l>.001?d/l:vec3(0.,0.,-1.); vec3 r=vec3(-d.z,0.,d.x);
  float w1=iB.y*6.2832,w2=iB.z*6.2832; vec2 o=iA.xy+.22*vec2(sin(t*(.5+.3*iB.x)+w1),sin(t*(.4+.35*iB.y)+w2)); float br=1.+.13*sin(t*.37+w1*.15);
  vec3 p=c+r*o.x*uQ.z*br+vec3(0.,o.y*uQ.w*br,0.)+d*.4*sin(t*.6+w2)*uQ.z*.3;
  if(uQ.y>.001){ vec3 m=trail(2.-uQ.x+late+uS.x*.5); float h=iA.y,q0=.34+.66*sqrt(iB.y); float q=uQ.z*q0*sqrt(max(.12,1.-h*h*.8))*(1.+.12*sin(t*.55+w2+h*2.)); float th=iA.w*6.2832+t*uS.y/(.5+.5*q0)+sin(t*.2)*.5; m+=vec3(cos(th)*q,(h+.16*sin(th*2.+t*.5)+.1*sin(t*.8+w1))*uQ.w*1.5,sin(th)*q); p=mix(p,m,uQ.y); }
  vec3 e=p-uCm; float R=uF.x,el=length(e); if(el<R){ float k=1.-el/R; p+=e/max(el,.05)*R*.5*k*k; } // make room for the diver
  float fl=texture2D(uMap,p.xz*${(0.5 / 1400).toFixed(9)}+.5).r*32.-24.+uF.y; if(fl>-23.) p.y+=log(1.+exp(clamp((fl-p.y)*3.,-9.,20.)))/3.; p.y=min(p.y,uF.z); return p; }
`;
const SWIM = /* glsl */ `
  vec3 P=place(t,0.),B=place(t-.1,.1/${STEP.toFixed(2)}); vec3 f=P-B; f.y*=.75; float v=length(f); f=v>.0001?f/v:vec3(0.,0.,-1.);
  vec3 rt=normalize(vec3(-f.z,0.,f.x)+vec3(1e-4,0.,0.)); vec3 up=cross(rt,f); float ro=pow(max(0.,sin(t*.9+iB.z*40.+P.x*.25)),6.)*.9*(iB.y>.5?1.:-1.)+.12*sin(t*1.1+iB.x*30.); float cr=cos(ro),sr=sin(ro); vec3 r2=rt*cr+up*sr; up=up*cr-rt*sr; rt=r2;
  float ph=t*(7.+3.*iB.x)*uF.w+iB.y*40.; float e=.16+.84*smoothstep(-.3,.52,p.z); float wv=ph-p.z*6.6; p.x+=sin(wv)*e*e*.075; n.z+=n.x*e*e*.45*cos(wv); vK=vec4(uv,ani.yx);
  float far=uS.w*(1.-smoothstep(.8,1.,length(P-uCam)/uP[0].w)); float s=uS.z*(.78+.44*iB.x)*far; p=P+(rt*p.x+up*p.y-f*p.z)*s; n=rt*n.x+up*n.y-f*n.z;
`;
const FLASH = 'uniform float uFl;', FLASHES = '{ vec3 H=normalize(normalize(uCam-vW)+uSunDir*vec3(1.,.55,1.)); float s=pow(max(dot(n,H),0.),22.); em+=(uSunCol*.8+uAmbSky*.3)*s*uFl*exp(min(vW.y,0.)*.06); }';
/** What a school looks like: species, number, width and height of the group in metres, trail length in steps, swirl, speed. */
export interface Kind { id: number; n: number; w: number; h: number; trail: number; swirl: number; v: number; size?: number; flash?: number; }
let iA: THREE.InstancedBufferAttribute, iB: THREE.InstancedBufferAttribute;
/** The same seats are used by every school; the first ones are spread evenly, so small groups look natural too. */
function seats() {
  if (iA) return; const r = new Rng(91), a = new Float32Array(MAX * 4), b = new Float32Array(MAX * 4);
  for (let i = 0; i < MAX; i++) { const q = Math.cbrt((i * 0.7548776662 + 0.35) % 1), t = ((i * 0.5698402909 + 0.1) % 1) * TAU, y = ((i * 0.3819660113 + 0.5) % 1) * 2 - 1, s = Math.sqrt(1 - y * y * 0.9); a.set([Math.cos(t) * q * s, y * q, Math.sin(t) * q * s, (i * 0.618034) % 1], i * 4); b.set([r.next(), r.next(), r.next(), r.next()], i * 4); }
  iA = new THREE.InstancedBufferAttribute(a, 4); iB = new THREE.InstancedBufferAttribute(b, 4);
}
export class School {
  mesh: THREE.Mesh; kind: Kind | null = null; x = 0; y = 0; z = 0; private yaw = 0; private pitch = 0; private rate = 0; private v = 1; private tx = 0; private ty = 0; private tz = 0; private think = 0; private acc = 0; private fade = 0; private seed: number; private clock = 0;
  private p = Array.from({ length: NP }, () => new THREE.Vector4(0, -9, 0, 60)); private q = new THREE.Vector4(); private s = new THREE.Vector4(); private f = new THREE.Vector4(2.6, 0.7, -0.5, 1); private fl = { value: 0.5 }; private geos = new Map<number, THREE.InstancedBufferGeometry>();
  leaving = false;
  constructor(private r: Rng, private cm: THREE.Vector3) {
    seats(); this.seed = r.range(0, 99);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), critterMat('fish', undefined, { side: THREE.DoubleSide, vhead: ROOM, vert: SWIM, fhead: FLASH, frag: FLASHES, uniforms: { uP: { value: this.p }, uQ: { value: this.q }, uS: { value: this.s }, uF: { value: this.f }, uCm: { value: cm }, uFl: this.fl } }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** Model used for a kind of school. */
  static model = (k: Kind) => (k.n > 60 ? speciesTiny : speciesLod)(k.id);
  private geo(k: Kind) {
    const id = k.id;
    let g = this.geos.get(id); if (!g) { g = new THREE.InstancedBufferGeometry(); const b = School.model(k); g.index = b.index; for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setAttribute('iA', iA); g.setAttribute('iB', iB); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); this.geos.set(id, g); } return g;
  }
  /** Put a school in the water. `arrive` seconds: how fast it fades in (0 when it is hidden by distance anyway). */
  start(k: Kind, n: number, x: number, y: number, z: number, yaw: number, see: number, shown: boolean) {
    this.kind = k; const g = this.geo(k); g.instanceCount = Math.min(MAX, Math.max(1, Math.round(n))); this.mesh.geometry = g; this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.pitch = 0; this.rate = 0; this.v = k.v; this.think = 0; this.acc = 0; this.fade = shown ? 1 : 0; this.leaving = false; this.fl.value = k.flash ?? 0.35;
    for (let i = 0; i < NP; i++) this.p[i].set(x - fx(yaw) * k.v * STEP * i, y, z - fz(yaw) * k.v * STEP * i, see);
    this.mesh.visible = true; this.tx = x + fx(yaw) * 20; this.ty = y; this.tz = z + fz(yaw) * 20;
  }
  stop() { this.kind = null; this.mesh.visible = false; }
  update(c: Ctx, dt: number) {
    const k = this.kind; if (!k) return; this.clock += dt; const r = this.r, cam = c.cam, dx = cam.x - this.x, dz = cam.z - this.z, d = Math.hypot(dx, dz); this.fade = this.leaving ? Math.max(0, this.fade - dt * 0.5) : Math.min(1, this.fade + dt * 0.7); if (this.leaving && this.fade <= 0) { this.stop(); return; }
    // every few seconds the leader has a new idea: usually somewhere in view of the diver, sometimes onwards
    if ((this.think -= dt) < 0) { this.think = r.range(5, 11); const a = r.range(0, TAU), q = r.range(7, d > 45 ? 12 : 24) + k.w; this.tx = cam.x + Math.cos(a) * q; this.tz = cam.z + Math.sin(a) * q; const g = c.ground(this.tx, this.tz), top = -1.3 - k.h * 0.6, lo = Math.min(top, g + 1 + k.h * 0.8); if (g > -2.6) { this.tx = this.x + dx * -0.3; this.tz = this.z + dz * -0.3; } this.ty = clamp(Math.min(top, cam.y + r.range(-2.5, 2)), lo, top); }
    const ax = this.x + fx(this.yaw) * (3 + k.w), az = this.z + fz(this.yaw) * (3 + k.w), ahead = c.ground(ax, az); let want = yawTo(this.tx - this.x, this.tz - this.z); if (ahead > -2.2) { want = this.yaw + 2.2; this.think = Math.max(this.think, 2); } if (d < 3.5 + k.w * 0.6) want = yawTo(-dx, -dz);
    const turn = clamp(wrapPi(want - this.yaw) * 0.55, -0.62, 0.62) + 0.2 * Math.sin(this.clock * 0.31 + this.seed) + 0.12 * Math.sin(this.clock * 0.77 + this.seed * 2); this.rate = damp(this.rate, turn, 1.1, dt); this.yaw = wrapPi(this.yaw + this.rate * dt);
    const fast = k.v * (1 + 0.22 * Math.sin(this.clock * 0.4 + this.seed)) * (d > 40 ? 1.5 : 1) * (1 - 0.35 * k.swirl); this.v = damp(this.v, fast, 0.8, dt); const fl = Math.max(c.ground(this.x, this.z), ahead) + 0.9 + k.h * 0.7; let ty = this.ty; if (ty < fl) ty = Math.min(fl, -1 - k.h * 0.5); this.pitch = damp(this.pitch, clamp((ty - this.y) * 0.14, -0.42, 0.42), 1.3, dt);
    const cp = Math.cos(this.pitch) * this.v * dt; this.x += fx(this.yaw) * cp; this.z += fz(this.yaw) * cp; this.y = Math.min(-0.8, this.y + Math.sin(this.pitch) * this.v * dt);
    this.acc += dt; while (this.acc >= STEP) { this.acc -= STEP; const l = this.p[NP - 1]; for (let i = NP - 1; i > 0; i--) this.p[i] = this.p[i - 1]; this.p[0] = l; l.set(this.x, this.y, this.z, this.p[1].w); }
    const sw = k.swirl * sat(0.5 + 0.75 * Math.sin(this.clock * 0.11 + this.seed)), w = k.w * (1 + 0.16 * Math.sin(this.clock * 0.23 + this.seed)); this.q.set(this.acc / STEP, sw * sw * (3 - 2 * sw), w, k.h); this.s.set(k.trail, (k.v * 1.15) / k.w, k.size ?? SPECIES[k.id].len, this.fade); this.f.set(2.4 + k.w * 0.25, 0.55, -0.35, clamp(1.1 - (k.size ?? SPECIES[k.id].len) * 0.45, 0.35, 1));
  }
  get dist() { return Math.hypot(this.x - this.cm.x, this.z - this.cm.z); }
}
