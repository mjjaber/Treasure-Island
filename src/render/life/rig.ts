import * as THREE from 'three';
import { makeMat } from '../materials';
import { Mesher, V3 } from '../town/mesher';

/**
 * Small animals. Every species is one instanced mesh; its joints move in the vertex shader, driven by a few numbers per
 * animal. A `Rig` is built with the village Mesher and remembers for every corner which part of the body it belongs to.
 */
export const PART = { body: 0, wing: 1, leg: 2, head: 3, tail: 4, claw: 5 } as const;
export class Rig {
  m = new Mesher(23); private rg: number[] = []; private fd: number[] = [];
  constructor() { this.m.to('furn'); this.m.mottle = 0.02; this.m.jit = 0.02; this.m.mat('plain'); }
  /** Everything drawn in `draw` belongs to one part. `span`: how far out a corner is (see the shaders). `fold`: where it goes when the wing is closed. */
  part(code: number, draw: (m: Mesher) => void, span: (p: V3) => number = () => 0, fold?: (p: V3) => V3) {
    const b = this.m.bufs[1], a = b.nv; draw(this.m);
    for (let i = a; i < b.nv; i++) { const p: V3 = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]]; this.rg.push(span(p), code); this.fd.push(...(fold ? fold(p) : p)); }
    return this;
  }
  geo() {
    const g = this.m.geo('furn')!; g.deleteAttribute('ext'); g.setAttribute('rg', new THREE.BufferAttribute(new Float32Array(this.rg), 2)); g.setAttribute('fd', new THREE.BufferAttribute(new Float32Array(this.fd), 3)); return g;
  }
}
/** Smooth closed body along z from rings [z, y, half width, half height, colour]; the colour runs from ring to ring. */
export type Ring = [number, number, number, number, number, number?];
export function loft(m: Mesher, R: Ring[], seg = 12, sub = 2, paint?: (u: number, t: number, p: V3) => number | void) {
  const n = R.length - 1, cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const at = (v: number, q: 0 | 1 | 2 | 3) => { const x = v * n, i = Math.min(n - 1, Math.floor(x)), t = x - i, g = (k: number) => R[Math.max(0, Math.min(n, k))][q]; const r = cr(g(i - 1), g(i), g(i + 1), g(i + 2), t); return q > 1 ? Math.max(0.0005, r) : r; };
  m.grid(seg, n * sub, (u, v) => { const a = u * Math.PI * 2 + Math.PI / 2; return [Math.cos(a) * at(v, 2), at(v, 1) + Math.sin(a) * at(v, 3), at(v, 0)]; }, 1, (u, v, p) => { const x = v * n, i = Math.min(n, Math.round(x)); m.color(R[i][4], R[i][5] ?? 0); return paint?.(u, x, p) ?? 1; });
}

/** Shoulder (x, y), distance from shoulder to wrist, height of the hips; neck joint; tail joint. */
export interface Joints { shoulder: [number, number]; wrist: number; hip: number; neck: V3; tail: [number, number]; /** how far the head rises when standing */ rise?: V3; /** strength of the wing beat: inner and outer part */ beat?: [number, number]; rest?: [number, number]; }
const HEAD = /* glsl */ `
attribute vec2 rg; attribute vec3 fd; attribute vec4 aA,aB; attribute vec3 aC; uniform vec4 uJ; uniform vec3 uNk,uRise; uniform vec2 uTl; uniform vec4 uBt;
vec2 ro(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }`;
/**
 * aA: beat phase, strength of the beat, closed wings 0..1, legs out 0..1.  aB: head turn, head nod, walking 0..1, tail (up +).
 * aC: colour of the parts that were painted with alpha 1.
 */
const BIRD = /* glsl */ `
  tint=mix(vec3(1.),aC,c4.a); c4.a=0.; float ph=aA.x, am=aA.y, fo=aA.z;
  if(rg.y<.5){ p.y-=sin(ph-.5)*.018*am*uJ.z*3.; }
  else if(rg.y<1.5){
    float sd=sign(position.x), x=max(abs(position.x)-uJ.x,0.), th=position.y-uJ.y, w=uJ.z;
    // two joints: the hand follows the arm a little later, which gives the soft whip of a real beat
    float a=uBt.z+am*(uBt.x*sin(ph)+.06), b=a+uBt.w*(1.-am*.6)+am*uBt.y*sin(ph-1.05);
    float i=min(x,w), o=max(x-w,0.), ang=mix(a,b,smoothstep(w*.55,w*1.5,x));
    vec3 q; q.x=uJ.x+cos(a)*i+cos(b)*o-sin(ang)*th; q.y=uJ.y+sin(a)*i+sin(b)*o+cos(ang)*th-sin(ph-.5)*.018*am*w*3.;
    q.z=position.z+o*am*.34*max(0.,cos(ph-.5)); q.x*=sd; n.xy=vec2(sd,1.)*ro(vec2(n.x*sd,n.y),ang);
    p=mix(q,fd,fo); n=normalize(mix(n,vec3(sd,.45,-.1),fo*.9));
  } else if(rg.y<2.5){
    float sd=sign(position.x), sw=sin(ph+(sd>0.?0.:3.14159)); vec2 v=vec2(p.y-uJ.w,p.z-uTl.y*.35); float l=aA.w;
    v=ro(v,-(1.-l)*1.45-sw*.55*aB.z*l); p.y=uJ.w+v.x*mix(.55,1.,l)+max(0.,cos(ph+(sd>0.?0.:3.14159)))*.03*aB.z*(-uJ.w*2.+.5); p.z=uTl.y*.35+v.y; n.yz=ro(n.yz,-(1.-l)*1.45); }
  else if(rg.y<3.5){
    vec3 v=p-uNk; float k=rg.x; v.yz=ro(v.yz,aB.y*k); v.xz=ro(v.xz,aB.x*k); n.yz=ro(n.yz,aB.y*k); n.xz=ro(n.xz,aB.x*k); p=uNk+v+uRise*fo*k; p.z+=sin(ph*2.)*.02*aB.z*k; p.y-=sin(ph-.5)*.018*am*uJ.z*3.; }
  else if(rg.y<4.5){ vec2 v=vec2(p.y-uTl.x,p.z-uTl.y); v=ro(v,aB.w); p.y=uTl.x+v.x; p.z=uTl.y+v.y; p.x*=1.+.9*max(aB.w,0.)*(1.-fo); n.yz=ro(n.yz,aB.w); }`;
/** Crabs and lizards. aA: step phase, walking 0..1, raised claws 0..1, bend of the body. */
const CRAWLER = /* glsl */ `
  tint=mix(vec3(1.),aC,c4.a); c4.a=0.; float ph=aA.x, wk=aA.y;
  #ifdef CRAB
  if(rg.y>4.5){ float sd=sign(p.x); vec2 v=p.yz-uNk.yz; float a=-aA.z*(.55+.35*sin(t*4.+sd*1.3+aB.x)); v=ro(v,a); p.yz=uNk.yz+v; n.yz=ro(n.yz,a); p.y+=aA.z*.02; }
  else if(rg.y>1.5){ float q=ph+fract(rg.y)*6.2832*2.; p.y+=max(0.,sin(q))*.035*rg.x*wk; p.x+=cos(q)*.03*rg.x*wk; }
  p.y+=.004*sin(t*1.7+aB.x)+.006*abs(sin(ph))*wk;
  #else
  float k=(p.z+.02); p.x+=sin(p.z*17.-ph)*.016*wk*smoothstep(-.12,.2,p.z)*1.8+aA.w*k*k*2.; if(rg.y>1.5&&rg.y<2.99){ float q=ph+step(.35,fract(rg.y))*3.14159; p.z+=sin(q)*.035*rg.x*wk; p.y+=max(0.,cos(q))*.02*rg.x*wk; } if(rg.y>2.99&&rg.y<3.5){ p.y+=aA.z*.02*max(0.,-p.z*6.); }
  p.y+=.0025*sin(t*2.2+aB.x);
  #endif`;
const uniforms = (j: Joints) => ({ uJ: { value: new THREE.Vector4(j.shoulder[0], j.shoulder[1], j.wrist, j.hip) }, uNk: { value: new THREE.Vector3(...j.neck) }, uRise: { value: new THREE.Vector3(...(j.rise ?? [0, 0, 0])) }, uTl: { value: new THREE.Vector2(...j.tail) }, uBt: { value: new THREE.Vector4(...(j.beat ?? [0.6, 0.55]), ...(j.rest ?? [0.12, -0.14])) } });

const Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), SC = new THREE.Vector3(), MM = new THREE.Matrix4();
/** One species: all its animals in a single draw call. Fill it anew every frame with begin, add, end. */
export class Herd {
  /** Eye and view direction, set once per frame (Life.update); animals behind it are not drawn. */
  static eye = [0, 0, 0, 0, 0, 1];
  mesh: THREE.InstancedMesh; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute; private n = 0; private max: number;
  constructor(rig: Rig, max: number, j: Joints, kind: 'bird' | 'crab' | 'lizard' = 'bird', /** what is painted with alpha gives off light, instead of taking the colour of the animal */ lit = false) {
    const g = rig.geo(), at = (k: number) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); q.setUsage(THREE.DynamicDrawUsage); return q; }; this.max = max; this.a = at(4); this.b = at(4); this.c = at(3); g.setAttribute('aA', this.a); g.setAttribute('aB', this.b); g.setAttribute('aC', this.c);
    this.mesh = new THREE.InstancedMesh(g, makeMat('base', { vhead: HEAD, vert: kind === 'bird' ? (lit ? BIRD.replace('tint=mix(vec3(1.),aC,c4.a); c4.a=0.;', '') : BIRD) : CRAWLER, frag: 'alb=max(alb,vec3(0.));', uniforms: uniforms(j), defs: kind === 'crab' ? { CRAB: '1' } : {} }), max); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  /** yaw: heading (0 looks to -z), pitch: nose up, roll: left wing up. */
  add(x: number, y: number, z: number, yaw: number, pitch: number, roll: number, s: number, a: ArrayLike<number>, b: ArrayLike<number>, c: ArrayLike<number>) {
    if (this.n >= this.max || s < 0.01) return; const V = Herd.eye, ex = x - V[0], ey = y - V[1], ez = z - V[2], along = ex * V[3] + ey * V[4] + ez * V[5]; if (along < -3 || (along > 6 && along * along < 0.16 * (ex * ex + ey * ey + ez * ez))) return; const i = this.n++; E.set(pitch, yaw, roll); MM.compose(P.set(x, y, z), Q.setFromEuler(E), SC.set(s, s, s)); MM.toArray(this.mesh.instanceMatrix.array, i * 16); this.a.set(a as never, i * 4); this.b.set(b as never, i * 4); this.c.set(c as never, i * 3);
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const q of [this.mesh.instanceMatrix, this.a, this.b, this.c]) { q.clearUpdateRanges(); q.addUpdateRange(0, this.n * q.itemSize); q.needsUpdate = true; } }
}
/** Ease x towards y; k: how fast, per second. Independent of the frame rate. */
export const ease = (x: number, y: number, k: number, dt: number) => y + (x - y) * Math.exp(-k * dt);
/** Like ease, but never faster than `max` per second: heads and bodies turn, they do not snap round. */
export const swing = (x: number, y: number, k: number, max: number, dt: number) => { const s = (y - x) * (1 - Math.exp(-k * dt)), m = max * dt; return x + (s > m ? m : s < -m ? -m : s); };
/** Grow or shrink with distance: 1 up close, 0 at `far`, so that nothing appears or vanishes at once. */
export const near = (d: number, far: number, band: number) => { const x = Math.min(1, Math.max(0, (far - d) / band)); return x * x * (3 - 2 * x); };
/** Shortest way from angle a to angle b. */
export const turn = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
