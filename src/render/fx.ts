import * as THREE from 'three';
import { G, LIGHT_GLSL, rawMat } from './materials';
import type { ShipS } from '../sim/types';
import { spec } from '../sim/types';
import { fx, fz } from '../core/math';
import { foam, stirMat } from './foam';

const MAX = 560, STRIDE = 16;
/** What a particle looks like. Left out of `add`, a fitting one is picked from its colour and weight. */
export const SPR = { auto: -1, puff: 0, drop: 1, mist: 2, spark: 3, leaf: 4, bubble: 5, chip: 6, crown: 7, fire: 8 } as const;
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const R = Math.random, TAU = Math.PI * 2;

const PART_VERT = LIGHT_GLSL + /* glsl */ `
attribute vec4 iP,iC,iS,iV; varying vec2 vU; varying vec4 vC; flat varying vec4 vS; varying vec3 vL; varying vec4 vF;
void main(){
  // iP: place, size. iC: colour. iS: shape, a number of its own, age 0..1, spin. iV: velocity
  float sh=iS.x,age=iS.z; vec2 q=position.xy; vU=q; vC=iC; vS=iS; vec3 wp=iP.xyz; vec4 p=viewMatrix*vec4(wp,1.); float s=iP.w;
  if(sh==1.||sh==3.){ // drops and sparks are drawn out along their flight
    vec2 v=(viewMatrix*vec4(iV.xyz,0.)).xy; float l=length(v); vec2 d=l>.05?v/l:vec2(0.,1.); float st=sh==1.?1.+min(l*.13,1.3):1.+min(l*.22,1.8); p.xy+=(d*q.y*st+vec2(d.y,-d.x)*q.x)*s; }
  else if(sh==7.){ // a splash stands up from the water
    float h=sin(min(age*1.25+.06,1.)*3.1416); vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); wp+=r*q.x*s*(.62+age*.55)+vec3(0.,(q.y*.5+.46)*s*2.1*h,0.); p=viewMatrix*vec4(wp,1.); }
  else { float a=iS.w*(sh==4.||sh==6.?1.:.35)+iS.y*6.283; float c=cos(a),z=sin(a); if(sh==4.||sh==6.) q.x*=.25+.75*abs(cos(iS.w*1.7+iS.y*9.)); p.xy+=vec2(c*q.x-z*q.y,z*q.x+c*q.y)*s; }
  vL=(viewMatrix*vec4(uSunDir,0.)).xyz; vF=fogAt(wp); float near=smoothstep(.15,.15+s*.6,-p.z); vC.a*=near; if(near<=0.) p.xy=vec2(1e4); gl_Position=projectionMatrix*p; }`;
const PART_FRAG = LIGHT_GLSL + /* glsl */ `
uniform sampler2D uNoise,uRip; varying vec2 vU; varying vec4 vC; flat varying vec4 vS; varying vec3 vL; varying vec4 vF; // vS is the same all over a sprite
float h1(float n){ return fract(sin(n*91.7)*437.585); }
void main(){
  float sh=vS.x,seed=vS.y,age=vS.z,r2=dot(vU,vU),a=abs(vC.a),add=0.; vec3 c=vC.rgb*vC.rgb; vec3 sun=uSunCol*.95,amb=uAmbSky*1.05+uFlash; vec3 col;
  float fade=smoothstep(0.,.06,age)*smoothstep(1.,.45,age);
  if(sh==1.){ // a handful of drops, each a soft streak with a bright head
    a=0.; float hi=0.; for(int i=0;i<4;i++){ float k=seed*17.+float(i)*3.1; vec2 o=vec2(h1(k)-.5,h1(k+.7)-.5)*vec2(1.25,.8); float w=mix(.13,.3,h1(k+1.3)); vec2 d=(vU-o)/vec2(w,w*(1.9+h1(k+2.)*1.6)); float y=clamp(d.y*.5+.5,0.,1.); float m=smoothstep(1.,.25,length(vec2(d.x/(.25+.75*y),d.y))); a=max(a,m*(.35+.65*y)); hi=max(hi,smoothstep(.5,.0,length(d-vec2(-.2,.45)))); }
    col=(amb*.85+sun*.38)*vec3(.80,.95,1.)+sun*hi*.9; a*=abs(vC.a)*fade; }
  else if(sh==7.){ // water thrown up: a low torn skirt and a few thin jets that bead at the tip, thin out and fall back
    vec2 u=vec2(vU.x,vU.y*.5+.5); float m=0.,hi=0.; for(int i=0;i<7;i++){ float k=seed*31.+float(i)*2.7,c=(float(i)-3.)/3.3+(h1(k)-.5)*.22,len=(.50+.5*h1(k+1.))*(1.-.38*c*c),lean=c*.42; float x=u.x-c*.62-lean*u.y,y=u.y/len; float w=mix(.17,.035,smoothstep(0.,.85,y))+.045*smoothstep(.16,.0,abs(y-.93)); float j=smoothstep(w,w*.35,abs(x))*smoothstep(1.02,.92,y); m=max(m,j*(1.-.35*y)); hi=max(hi,smoothstep(w*.6,.0,abs(x+w*.3))*j); }
    float n=texture2D(uRip,vec2(u.x*.11+seed,u.y*.17-age*.12+seed*3.)).b; m=max(m,smoothstep((.40+.25*n)*(1.-.6*age),.05,u.y)*smoothstep(.95,.55,abs(u.x))*.9); m*=smoothstep(.0,.17,u.y-.24*u.x*u.x+(n-.5)*.14); // the foot is round, like the ring it rises from
    float tear=smoothstep(age*1.2-.42,age*1.2-.08,n*.8+.34*(1.-u.y)+.1); m*=tear;
    col=(amb*.85+sun*(.16+.30*n))*mix(vec3(.50,.86,.92),vec3(.96,1.,1.),clamp(n+u.y*.5,0.,1.))+sun*hi*.22; a*=m*smoothstep(1.,.65,age); }
  else if(sh==3.){ float g=max(0.,1.-r2); add=1.; float core=exp(-r2*34.),star=exp(-abs(vU.x*vU.y)*110.)*g*g*g; col=c*(.30*g*g*g*g+1.1*star+7.*core)+core*core*1.5*c.g; a*=smoothstep(1.,.3,age); col*=a; a=0.; }
  else if(sh==4.||sh==6.){ float m; if(sh==4.){ float w=1.-vU.y*vU.y; m=smoothstep(w*.52+.02,w*.52-.07,abs(vU.x)); c*=.8+.4*step(0.,vU.x)-.25*smoothstep(.06,.02,abs(vU.x)); } else { vec2 q=abs(vU); m=smoothstep(.95,.85,max(q.x*1.5+q.y*.45,q.y*1.15+q.x*.3*h1(seed))); c*=.75+.5*step(h1(seed+2.)-.5,vU.x*.6+vU.y*.4); } col=c*(amb+sun*.7); a*=m*smoothstep(1.,.8,age); }
  else if(sh==5.){ float r=sqrt(r2); float rim=smoothstep(.62,.86,r)*smoothstep(1.,.9,r),sp=smoothstep(.3,.05,length(vU-vec2(-.34,.4)))+.5*smoothstep(.22,.05,length(vU-vec2(.36,-.42))); col=mix(vF.rgb,c,.55)*(1.15+sp*1.6)+uFogSun*.35; a*=(rim*.85+sp*.9+.10*step(r,.95))*smoothstep(0.,.1,age)*smoothstep(1.,.88,age); }
  else { // smoke, mist and fire: a ball of cloud lit from the sun's side, eaten away from the edge as it grows old
    vec2 u=vU*.13+vec2(seed,h1(seed)); vec4 n=texture2D(uNoise,u+age*.02); vec4 m2=texture2D(uNoise,u*2.3+.3-age*.04); float d=1.-r2,b=n.g*.62+m2.g*.38;
    if(sh==2.){ a*=d*d*max(0.,d)*smoothstep(.25,.7,b)*1.5*fade; if(d<0.) a=0.; col=(amb*.9+sun*.34)*vec3(.90,.99,1.); }
    else { // puffs bulge out of the ball: the edge is cut by the same bumps that shade it
      float bulge=b-.5,cut=.34+age*.46,k=d*.62+bulge*1.5+.16; float m=smoothstep(cut,cut+mix(.16,.5,age),k)*smoothstep(0.,.22,d); vec3 N=normalize(vec3(vU*.95+((n.ba-.5)*.9+(m2.ba-.5)*1.1)*2.1,.62)); float l=clamp(dot(N,vL)*.62+.42,0.,1.),pit=smoothstep(-.16,.16,bulge);
      col=c*(amb*(.46+.26*N.y+.30*pit)+sun*(l*l*.98+.05)*(.45+.55*pit)); a*=m*smoothstep(0.,.05,age)*smoothstep(1.,.4,age);
      if(sh==8.){ float heat=smoothstep(.62,.05,age+(.5-b)*1.1); col=mix(c*(amb*.8+sun*.5*l),mix(vec3(1.9,.34,.05),vec3(4.2,2.5,.8),heat*heat),heat); add=heat*.75; } } }
  float fg=vF.a; if(sh!=3.){ col=mix(col,vF.rgb,sh==5.?fg*.5:fg); a=clamp(a,0.,1.); gl_FragColor=vec4(outc(col)*a,a*(1.-add)); } else gl_FragColor=vec4(outc(col*(1.-fg)),0.);
}`;

/** Every spark, splash and puff in one draw call. */
export class Particles {
  mesh: THREE.Mesh; budget = 1; private n = 0; private head = 0; private g = quad(); private buf: THREE.InstancedInterleavedBuffer;
  /** Per particle, as the shader reads it: x y z size, r g b a, shape seed age spin, velocity + unused */
  private d = new Float32Array(MAX * STRIDE); private life = new Float32Array(MAX); private max = new Float32Array(MAX); private grow = new Float32Array(MAX); private grav = new Float32Array(MAX); private drag = new Float32Array(MAX); private spin = new Float32Array(MAX); private wind = new Float32Array(MAX);
  constructor() {
    const b = (this.buf = new THREE.InstancedInterleavedBuffer(this.d, STRIDE)); b.setUsage(THREE.DynamicDrawUsage); ['iP', 'iC', 'iS', 'iV'].forEach((k, i) => this.g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    this.mesh = new THREE.Mesh(this.g, rawMat({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: PART_VERT, fragmentShader: PART_FRAG })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12;
  }
  /** Negative alpha means a glowing spark. `grow` is metres per second, `grav` pulls down, `drag` slows it (per second). */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, r: number, g: number, b: number, a: number, grow = 0, grav = 0, shape: number = SPR.auto, drag = 0) {
    if (this.budget < 1 && R() > this.budget) return;
    if (shape < 0) shape = a < 0 ? SPR.spark : grav >= 7 ? (b > 0.85 && b > r ? SPR.drop : SPR.chip) : size < 0.2 && b > 0.9 && b > r + 0.15 ? SPR.bubble : SPR.puff;
    const i = this.head, soft = shape === SPR.puff || shape === SPR.mist || shape === SPR.fire; this.head = (i + 1) % MAX; this.d.set([x, y, z, size, r, g, b, Math.abs(a), shape, R(), 0, R() * 6, vx, vy, vz, 0], i * STRIDE);
    this.life[i] = this.max[i] = life; this.grow[i] = grow; this.grav[i] = grav; this.drag[i] = drag; this.spin[i] = (R() - 0.5) * (soft ? 1.2 : shape === SPR.leaf ? 5 : 16); this.wind[i] = soft ? 0.9 : shape === SPR.leaf ? 1.4 : 0; if (this.n < MAX) this.n = Math.max(this.n, i + 1);
  }
  update(dt: number) {
    const { d, life, max } = this, wx = G.uWind.value.x * G.uWind.value.y, wz = G.uWind.value.z * G.uWind.value.y; let any = 0;
    for (let i = 0; i < this.n; i++) {
      const j = i * STRIDE; if (life[i] <= 0) { d[j + 3] = 0; continue; } life[i] -= dt; const k = this.drag[i] ? Math.exp(-this.drag[i] * dt) : 1, age = 1 - life[i] / max[i], w = this.wind[i] * age * 1.6;
      d[j + 12] *= k; d[j + 13] = d[j + 13] * k - this.grav[i] * dt; d[j + 14] *= k; d[j] += (d[j + 12] + wx * w) * dt; d[j + 1] += d[j + 13] * dt; d[j + 2] += (d[j + 14] + wz * w) * dt;
      d[j + 3] = Math.max(0, d[j + 3] + this.grow[i] * dt * (this.drag[i] ? 1.25 - age * 0.9 : 1)); d[j + 10] = Math.min(1, age); d[j + 11] += this.spin[i] * dt; if (life[i] <= 0) d[j + 3] = 0; any = i + 1;
    }
    this.n = any; this.g.instanceCount = any; this.mesh.visible = any > 0; if (any) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, any * STRIDE); this.buf.needsUpdate = true; }
  }
  /** Something of about `s` metres hits the water: a torn crown, drops, a breath of mist and a ring spreading on the surface. */
  splash(x: number, y: number, z: number, s: number) {
    const q = Math.sqrt(s); if (s > 0.35) for (let i = 0; i < (s > 1 ? 2 : 1); i++) this.add(x + (R() - 0.5) * s * 0.3, y - 0.05, z + (R() - 0.5) * s * 0.3, 0, 0, 0, s * (0.85 - i * 0.25), 0.62 + s * 0.16, 1, 1, 1, 0.95, s * 0.35, 0, SPR.crown);
    const n = Math.round(5 + s * 6); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R() * 0.7, o = (0.5 + R() * 0.9) * q, up = (2.2 + R() * 2.6) * q * (i % 3 === 0 ? 1.5 : 1); this.add(x + Math.cos(a) * 0.3 * s, y + 0.05, z + Math.sin(a) * 0.3 * s, Math.cos(a) * o * 1.5, up, Math.sin(a) * o * 1.5, 0.1 + 0.11 * s + R() * 0.08 * s, (up / 9.8) * 2 + 0.15, 0.9, 0.98, 1, 0.85, 0.05 * s, 9.8, SPR.drop); }
    if (s > 0.6) for (let i = 0; i < 2; i++) this.add(x + (R() - 0.5) * s, y + 0.5 * s, z + (R() - 0.5) * s, (R() - 0.5) * 0.7, 0.6, (R() - 0.5) * 0.7, 0.5 * s, 1.6 + s * 0.2, 1, 1, 1, 0.22, 0.9 * s, 0.1, SPR.mist, 1);
    foam.addRing(x, z, 0.35 + s * 1.1);
  }
  /** Spray thrown out by a ship's bow. (ox, oz) is outwards, (fx, fz) ahead, v the speed. */
  bow(x: number, y: number, z: number, ox: number, oz: number, ax: number, az: number, v: number) {
    const k = Math.min(1.3, v / 10), a = 0.5 + R() * 0.9; this.add(x + ox * 0.3, y + 0.1, z + oz * 0.3, ox * (1.2 + 2.2 * a) * k + ax * v * 0.45, (1.3 + R() * 2.3) * k, oz * (1.2 + 2.2 * a) * k + az * v * 0.45, 0.16 + R() * 0.16, 0.75, 0.9, 0.98, 1, 0.8, 0.16, 8.5, SPR.drop);
    if (R() < 0.4) this.add(x + ox * 0.5, y + 0.15, z + oz * 0.5, ox * 1.8 * k + ax * v * 0.3, 0.9 * k, oz * 1.8 * k + az * v * 0.3, 0.34, 1, 1, 1, 1, 0.34 * k, 0.8, 0.5, SPR.mist, 1.4);
  }
  /** Gun smoke: a flash, a rolling white cloud pushed out of the barrel, and wisps that hang about and drift off with the wind. */
  smoke(x: number, y: number, z: number, dx: number, dy: number, dz: number, s = 1) {
    this.add(x + dx, y + dy, z + dz, dx * 2, dy * 2, dz * 2, 1.5 * s, 0.11, 1, 0.78, 0.4, -1, 5 * s); for (let i = 0; i < 4; i++) this.add(x + dx * 0.4, y + dy * 0.4, z + dz * 0.4, dx * (7 + R() * 9) + (R() - 0.5) * 3, dy * 9 + (R() - 0.5) * 3, dz * (7 + R() * 9) + (R() - 0.5) * 3, 0.22 * s, 0.16 + R() * 0.16, 1, 0.72, 0.32, -1, 0.6 * s);
    for (let i = 0; i < 13; i++) { const k = i / 12, far = 1.5 + k * 10.5, e = 1.9 * (0.4 + k); this.add(x + dx * k * 0.8, y + dy * k * 0.8, z + dz * k * 0.8, dx * far + (R() - 0.5) * e, dy * far + (R() - 0.5) * e + 0.35, dz * far + (R() - 0.5) * e, (0.34 + R() * 0.16) * s, 1.8 + R() * 2, 0.97, 0.955, 0.93, 0.86, (0.6 + R() * 0.34) * s, -0.16, SPR.puff, 2.6); }
  }
  boom(x: number, y: number, z: number, s = 1) {
    this.add(x, y, z, 0, 0, 0, 2.4 * s, 0.16, 1, 0.82, 0.5, -1, 9 * s);
    for (let i = 0; i < 12; i++) { const a = R() * TAU, e = R() * 1.3 - 0.15, q = (2.5 + R() * 4.5) * s, c = Math.cos(e); this.add(x, y, z, Math.cos(a) * c * q, Math.sin(e) * q + 0.8, Math.sin(a) * c * q, (0.5 + R() * 0.3) * s, 1.3 + R() * 1.1, 0.4, 0.37, 0.36, 0.85, 1.05 * s, -0.5, SPR.fire, 2.4); }
    for (let i = 0; i < 12; i++) { const a = R() * TAU, e = 0.2 + R() * 1.2, q = (6 + R() * 7) * s, c = Math.cos(e); this.add(x, y, z, Math.cos(a) * c * q, Math.sin(e) * q, Math.sin(a) * c * q, 0.1 + R() * 0.07, 0.5 + R() * 0.6, 1, 0.66, 0.26, -1, 0, 7, SPR.spark, 0.9); }
    for (let i = 0; i < 6; i++) this.add(x + (R() - 0.5) * s, y + R() * s, z + (R() - 0.5) * s, (R() - 0.5) * 1.4, 1 + R() * 1.2, (R() - 0.5) * 1.4, 0.8 * s, 2.4 + R() * 1.6, 0.5, 0.47, 0.46, 0.5, 0.8 * s, -0.25, SPR.puff, 1);
  }
  chips(x: number, y: number, z: number, n: number, r: number, g: number, b: number, s = 1) {
    for (let i = 0; i < n; i++) { const a = R() * TAU, q = 1 + R() * 3.2 * s; this.add(x, y, z, Math.cos(a) * q, 1.5 + R() * 3.4 * s, Math.sin(a) * q, 0.045 + R() * 0.075 * s, 0.8 + R() * 0.5, r * (0.8 + R() * 0.4), g * (0.8 + R() * 0.4), b * (0.8 + R() * 0.4), 1, 0, 11, SPR.chip); }
    for (let i = 0; i < Math.min(4, n / 3); i++) this.add(x, y, z, (R() - 0.5) * 2, 0.5 + R() * 0.8, (R() - 0.5) * 2, 0.2 * s, 0.7 + R() * 0.5, Math.min(1, r * 1.15 + 0.1), Math.min(1, g * 1.15 + 0.1), Math.min(1, b * 1.15 + 0.1), 0.4, 0.7 * s, 0, SPR.puff, 2.5);
  }
  spark(x: number, y: number, z: number, n: number, r: number, g: number, b: number) { for (let i = 0; i < n; i++) { const a = R() * TAU, q = 0.6 + R() * 1.6; this.add(x + Math.cos(a) * 0.2, y, z + Math.sin(a) * 0.2, Math.cos(a) * q, 1 + R() * 2.4, Math.sin(a) * q, 0.07 + R() * 0.08, 0.6 + R() * 0.8, r, g, b, -1, 0, 2.4, SPR.spark, 0.8); } }
}

/** Soft halos on lanterns and lights. */
export class Glows {
  mesh: THREE.Mesh; private N = 72; private p = new Float32Array(72 * 4); private c = new Float32Array(72 * 3); private n = 0; private g = quad(); private ap: THREE.InstancedBufferAttribute; private ac: THREE.InstancedBufferAttribute;
  constructor() {
    const g = this.g; this.ap = new THREE.InstancedBufferAttribute(this.p, 4); this.ac = new THREE.InstancedBufferAttribute(this.c, 3); g.setAttribute('iP', this.ap); g.setAttribute('iC', this.ac);
    // pulled towards the eye by part of its size, so the floor below a lamp does not slice it
    this.mesh = new THREE.Mesh(g, rawMat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 iP; attribute vec3 iC; uniform vec4 uFogP; varying vec2 vU; varying vec3 vC; void main(){ vU=position.xy; vec4 p=viewMatrix*vec4(iP.xyz,1.); float d=length(p.xyz); vC=iC*exp(-d*uFogP.x*.7)*smoothstep(.1,.5+iP.w*.5,d); p.xy+=position.xy*iP.w*1.25; vec4 c=projectionMatrix*p; p.z+=min(.35+iP.w*.35,d*.5); vec4 z=projectionMatrix*p; c.z=z.z/z.w*c.w; gl_Position=c; }',
      fragmentShader: 'varying vec2 vU; varying vec3 vC; void main(){ float r=dot(vU,vU); if(r>1.) discard; float e=1.-r; gl_FragColor=vec4(vC*e*e*(.55*exp(-r*5.)+.9*exp(-r*26.)+.05),1.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11;
  }
  begin() { this.n = 0; } put(x: number, y: number, z: number, s: number, r: number, g: number, b: number) { if (this.n >= this.N) return; this.p.set([x, y, z, s], this.n * 4); this.c.set([r, g, b], this.n * 3); this.n++; } end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; this.ap.needsUpdate = this.ac.needsUpdate = true; }
}

const SEG = 40, STEP = 2;
/** Shared by the ribbon's width (here) and its pattern (in the shader): how far out the bow wave has run `d` metres behind the bow. */
const ARM = (d: number, b: number, L: number) => b * 0.95 * (1 - Math.exp(-d / (L * 0.2))) + d * 0.2;
const WAKE_FRAG = /* glsl */ `
varying vec4 vA; varying vec2 vD; uniform vec4 uShip; // half beam, half length, speed 0..1
void main(){
  float b=uShip.x,H=uShip.y,t=uFogP.w,px=uView.w;
  if(vA.w>.5){ // collar of foam along the hull, thick at the bow when she runs, lapping when she lies still
    vec2 q=vA.xy; float u=clamp(q.y/H*.5+.5,0.,1.),k=max(0.,1.-u/.46),s=max(0.,(u-.6)/.4),w=b*(1.-k*k)*(1.-.22*s*s)*.95; float dz=max(abs(q.y)-H*.97,0.),x=abs(q.x)-w; float ed=dz>0.?length(vec2(max(x,0.),dz)):x*.9;
    float lap=.5+.5*sin(t*1.3+q.y*.7+sin(q.y*1.9)+(q.x>0.?1.6:0.)),sp=vA.z,bw=smoothstep(.6,.0,u); float wd=mix(.3+.35*lap,.7+1.7*bw,sp)+px*.4; float f=smoothstep(-.6,-.05,ed)*smoothstep(wd,0.,ed)*mix(.38+.3*lap,.72+.5*bw,sp);
    float r=cos(ed*4.6-t*2.3)*exp(-max(ed,0.)*.8)*.12*smoothstep(3.4,1.5,ed)*step(-.2,ed); gl_FragColor=vec4(f,f*.55,vD*sign(q.x)*r); return; }
  float m=vA.x,d=vA.y,str=vA.z,am=abs(m),L=H*2.,arm=b*.95*(1.-exp(-d/(L*.2)))+d*.2; float sg=sign(m);
  // the two arms of the V: a crisp outer edge, foam trailing inwards
  float wa=.34+d*.03+px*.5,x=(am-arm)/wa; float body=x>0.?exp(-x*x*1.6):exp(-x*x*.10)*.8+exp(-x*x*1.5)*.45; float beads=.80+.20*sin(d*.9-am*.6)*sin(d*.37+1.); float fa=body*beads*(exp(-d/60.)*.62+exp(-d/16.)*.5)*str*smoothstep(.5,3.,d);
  float crest=exp(-x*x*.5),sl=-x*crest*.52*exp(-d/70.)*str; float fan=smoothstep(arm,arm*.55,am)*smoothstep(L*.9,L*1.5,d); sl+=sin(am*2.1+d*.85)*fan*.10*exp(-d/60.)*str;
  // white water boiling up behind the stern, calming to a pale streak
  float e=d-L*.95,cw=b*.66+max(e,0.)*.055,c=smoothstep(cw,cw*.3,am)*smoothstep(-1.5,.8,e); float ch=c*(exp(-max(e,0.)/17.)*1.05+exp(-max(e,0.)/46.)*.46)*str; float boil=sin(m*3.1+d*1.3+t*1.7)*sin(d*2.3-m*1.9-t*1.3);
  gl_FragColor=vec4(fa*1.15+ch*(.86+.24*boil),fa*.6+c*exp(-max(e,0.)/46.)*1.1*str,vD*(sl*sg+boil*c*.1*str*exp(-max(e,0.)/20.))); }`;
/**
 * What a ship does to the sea: a collar of foam round the hull, the V of the bow wave, and churned water behind the stern.
 * It is painted into the foam map (foam.ts), so `mesh` is only a handle the view can show and hide.
 */
export class Wake {
  mesh = new THREE.Object3D(); private paint: THREE.Mesh; private pts: { x: number; z: number; rx: number; rz: number; a: number }[] = []; private pos = new Float32Array((SEG * 2 + 4) * 3); private va = new Float32Array((SEG * 2 + 4) * 4); private vd = new Float32Array((SEG * 2 + 4) * 2); private at: THREE.BufferAttribute[]; private ship = new THREE.Vector4(); private speed = 0;
  constructor() {
    const g = new THREE.BufferGeometry(), ix: number[] = []; this.at = [new THREE.BufferAttribute(this.pos, 3), new THREE.BufferAttribute(this.va, 4), new THREE.BufferAttribute(this.vd, 2)]; ['position', 'iA', 'iD'].forEach((k, i) => { this.at[i].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, this.at[i]); });
    for (let i = 0; i < SEG - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const q = SEG * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); g.setIndex(ix);
    this.paint = new THREE.Mesh(g, stirMat('attribute vec4 iA; attribute vec2 iD; varying vec4 vA; varying vec2 vD; void main(){ vA=iA; vD=iD; vec2 p=position.xy; /*end*/ }', WAKE_FRAG, { uShip: { value: this.ship } })); this.paint.frustumCulled = false; this.paint.visible = false; this.paint.userData.once = true; foam.scene.add(this.paint);
  }
  update(s: ShipS, _t: number, dt: number) {
    const sp = spec(s), b = sp.B / 2, H = sp.L / 2, f = [fx(s.yaw), fz(s.yaw)], rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw), hx = s.x + f[0] * H * 0.97, hz = s.z + f[1] * H * 0.97, P = this.pts; this.paint.visible = s.sink < 0.3;
    const v = Math.min(1, Math.max(0, (Math.abs(s.v) - 0.5) / 8)); this.speed += (v - this.speed) * (1 - Math.exp(-dt * 1.5)); this.ship.set(b, H, this.speed, 0); for (const p of P) p.a *= Math.exp(-dt * (0.035 + 0.11 * (1 - this.speed)));
    if (P[0] && Math.hypot(P[0].x - hx, P[0].z - hz) > 40) P.length = 0; // the ship was moved: start afresh
    if (!P.length || Math.hypot(P[0].x - hx, P[0].z - hz) > STEP) { P.unshift({ x: hx, z: hz, rx, rz, a: this.speed }); if (P.length > SEG - 1) P.pop(); }
    const step = Math.min(1, Math.hypot(P[0].x - hx, P[0].z - hz) / STEP); // so that the tail fades evenly, not two metres at a time
    let d = 0, lx = hx, lz = hz; for (let i = 0; i < SEG; i++) {
      const p = i === 0 ? { x: hx, z: hz, rx, rz, a: this.speed } : P[Math.min(i - 1, P.length - 1)]; d += Math.hypot(p.x - lx, p.z - lz); lx = p.x; lz = p.z; const end = i >= P.length ? 0 : Math.min(1, Math.max(0, SEG - 1 - i - (i && step)) / 8), w = ARM(d, b, sp.L) + (0.34 + d * 0.03) * 2.4 + 0.6;
      for (let k = 0; k < 2; k++) { const o = k ? w : -w, j = i * 2 + k; this.pos[j * 3] = p.x + p.rx * o; this.pos[j * 3 + 1] = p.z + p.rz * o; this.va.set([o, d, p.a * end, 0], j * 4); this.vd.set([p.rx, p.rz], j * 2); }
    }
    for (let k = 0; k < 4; k++) { const x = (k & 1 ? 1 : -1) * (b + 3.4), z = (k & 2 ? 1 : -1) * (H + 3.4), j = SEG * 2 + k; this.pos[j * 3] = s.x + rx * x - f[0] * z; this.pos[j * 3 + 1] = s.z + rz * x - f[1] * z; this.va.set([x, z, this.speed, 1], j * 4); this.vd.set([rx, rz], j * 2); }
    for (const a of this.at) a.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.paint.removeFromParent(); this.paint.geometry.dispose(); (this.paint.material as THREE.Material).dispose(); }
}
