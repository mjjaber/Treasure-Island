import * as THREE from 'three';
import type { Ctx } from './ctx';
import { Rng } from '../core/rng';
import { clamp, sat, TAU } from '../core/math';
import { LIGHT_GLSL, rawMat, SHADE_GLSL } from './materials';

/**
 * A drifting swarm of moon jellies in one draw call: soft glassy bells that pulse, each in its own time, and glow after dark.
 * `part` in the mesh: 0 bell, 1 frilled arms, 2 threads. `s` runs from the top of the bell, or down an arm.
 */
const MAX = 26;
function jellyGeo() {
  const pos: number[] = [], nor: number[] = [], dat: number[] = [], ix: number[] = []; // dat: part, s, angle, side
  const grid = (nu: number, nv: number, f: (i: number, j: number) => [number[], number[], number[]]) => { const o = pos.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [p, n, d] = f(i, j); pos.push(...p); nor.push(...n); dat.push(...d); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, b + 1, a, b + 1, a + 1); } };
  const bell = (s: number) => { const a = s * 1.72; return [Math.sin(a) * (1 - 0.06 * s), Math.cos(a) * 0.62] as const; };
  for (const inner of [0, 1]) grid(inner ? 5 : 8, 18, (i, j) => { const s = Math.max(0.015, i / (inner ? 5 : 8)), a = (j / 18) * TAU, [r, y] = bell(s), [r2, y2] = bell(s + 0.03), l = Math.hypot(r2 - r, y2 - y), ny = (r2 - r) / l, nr = -(y2 - y) / l, k = inner ? 0.9 : 1, w = inner ? 0 : 0.02 * Math.cos(a * 9) * s * s; return [[Math.cos(a) * r * k, y * (inner ? 0.66 : 1) - 0.02 * inner + w, Math.sin(a) * r * k], [Math.cos(a) * nr, ny, Math.sin(a) * nr], [inner ? 0.25 : 0, s, a, 0]]; });
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; grid(9, 2, (i, j) => { const s = i / 9, q = j - 1, w = 0.17 * Math.sin(Math.PI * (0.12 + 0.8 * s)), fr = 0.07 * Math.sin(s * 19 + k) * q; return [[Math.cos(a) * (0.1 + 0.06 * s) - Math.sin(a) * (q * w + fr * 0.4), 0.16 - s * 1.55, Math.sin(a) * (0.1 + 0.06 * s) + Math.cos(a) * (q * w + fr)], [Math.cos(a), 0, Math.sin(a)], [1, s, a, q]]; }); }
  for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU, [r, y] = bell(0.98), l = 0.7 + 0.55 * ((k * 0.618) % 1); grid(5, 1, (i, j) => { const s = i / 5, q = (j - 0.5) * 0.022 * (1 - s * 0.7); return [[Math.cos(a) * r - Math.sin(a) * q, y - s * l, Math.sin(a) * r + Math.cos(a) * q], [Math.cos(a), 0, Math.sin(a)], [2, s, a, j * 2 - 1]]; }); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('dat', new THREE.Float32BufferAttribute(dat, 4)); g.setIndex(ix);
  const r = new Rng(17), a = new Float32Array(MAX * 4), b = new Float32Array(MAX * 4); for (let i = 0; i < MAX; i++) { const q = Math.sqrt((i + 0.5) / MAX), t = i * 2.39996; a.set([Math.cos(t) * q, r.range(-1, 1), Math.sin(t) * q, r.range(0, TAU)], i * 4); b.set([r.next(), r.next(), r.next(), 0], i * 4); }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); return g;
}
export class Jellies {
  mesh: THREE.Mesh; private g = jellyGeo(); private c = { value: new THREE.Vector4(0, -99, 0, 0) }; private s = { value: new THREE.Vector4(9, 3.2, 0.34, 1) }; private yaw = 0; on = false; private fade = 0; private life = 0;
  constructor(shown = 0) {
    this.mesh = new THREE.Mesh(this.g, rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uC: this.c, uS: this.s },
      vertexShader: LIGHT_GLSL + /* glsl */ `attribute vec4 dat,iA,iB; uniform vec4 uC,uS; varying vec4 vD; varying vec3 vW,vN; varying vec2 vQ;
void main(){ float t=uFogP.w; float rate=1.5+.7*iB.x; float ph=t*rate+iA.w; // quick squeeze, slow opening
  float s=dat.y; float beat=pow(.5+.5*sin(ph-(dat.x>.5?1.1+s*2.2:s*.9)),2.2); vec3 p=position; vec3 n=normal;
  if(dat.x<.5){ float k=s*s*beat; p.xz*=1.-.3*k; p.y+=.12*beat*(1.-s)-.1*k; n.y-=k*.4; }
  else if(dat.x<1.5){ p.xz*=1.+.5*s-.3*beat*(1.-s); p.x+=sin(t*.9+s*3.1+iA.w)*.18*s; p.z+=cos(t*.7+s*2.7+iA.w*2.)*.18*s; p.y+=.1*beat*(1.-s); }
  else { float k=beat*(1.-s*.5); p.xz*=1.-.28*k; p.x+=sin(t*1.1+s*3.6+dat.z*2.+iA.w)*.13*s; p.z+=cos(t*.9+s*3.1+dat.z*3.)*.13*s; p.y-=.1*k; }
  float tl=.3*sin(t*.16+iA.w*3.),tm=.3*cos(t*.13+iA.w*5.); mat2 R1=mat2(cos(tl),sin(tl),-sin(tl),cos(tl)),R2=mat2(cos(tm),sin(tm),-sin(tm),cos(tm)); p.xy=R1*p.xy; p.yz=R2*p.yz; n.xy=R1*n.xy; n.yz=R2*n.yz;
  vec3 o=vec3(iA.x*uS.x+sin(t*.05+iA.w)*1.6,iA.y*uS.y+.5*sin(t*.11+iA.w*2.)-.1*cos(ph),iA.z*uS.x+cos(t*.045+iB.y*6.)*1.6); vec3 c=uC.xyz+o; vec3 e=c-uCam; float el=length(e); if(el<2.2){ float k=1.-el/2.2; c+=e/max(el,.05)*1.1*k*k; } c.y=min(c.y,-.9);
  float size=uS.z*(.55+.9*iB.y*iB.y)*uC.w*smoothstep(58.,46.,el); vec3 wp=c+p*size; vW=wp; vN=n; vD=dat; vQ=vec2(beat,iB.z); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
      fragmentShader: LIGHT_GLSL + SHADE_GLSL + /* glsl */ `varying vec4 vD; varying vec3 vW,vN; varying vec2 vQ;
void main(){ vec3 V=normalize(uCam-vW); vec3 n=normalize(vN); if(dot(n,V)<0.) n=-n; float q=1.-max(dot(n,V),0.); vec3 tint=mix(vec3(.55,.75,1.),vec3(1.,.62,.85),smoothstep(.45,.75,vQ.y)); float a; vec3 c; float lamp=uNight+smoothstep(-6.,-20.,vW.y)*.5; vec3 wa=exp(max(vW.y,-30.)*vec3(.115,.036,.027)); vec3 light=uAmbSky*1.1+uSunCol*wa*(.55+.35*max(n.y,0.)); float g=0.;
  if(vD.x<.5){ float s=vD.y; // four glowing rings in the crown, fine spokes towards a bright hem
    vec2 u=vec2(cos(vD.z),sin(vD.z))*s; vec2 w=abs(u)-vec2(.0); float d=min(length(u-vec2(.27,0.)),min(length(u+vec2(.27,0.)),min(length(u-vec2(0.,.27)),length(u+vec2(0.,.27))))); float ring=smoothstep(.065,.02,abs(d-.13))*step(vD.x,.1); float spoke=.5+.5*cos(vD.z*36.); float hem=smoothstep(.86,.97,s); a=.13+.55*q*q+.1*spoke*s*s+.34*hem+.5*ring; c=tint*light*(.55+.6*q)+vec3(1.,.8,.9)*light*ring*.5; g=ring*1.3+hem*.7+.22*q; if(vD.x>.1) a*=.45; }
  else if(vD.x<1.5){ float e=abs(vD.w); a=(.34+.3*e)*(1.-smoothstep(.55,1.,vD.y)*.85); c=mix(tint,vec3(1.),.45)*light*(.7+.4*e); g=.3*(1.-vD.y); }
  else { a=.42*(1.-vD.y); c=tint*light; g=.5*(1.-vD.y); }
  c+=mix(tint,vec3(.3,.95,1.),.35)*g*(.12+1.7*lamp)*(.55+.6*vQ.x);
  float near=smoothstep(.25,.9,length(vW-uCam)); a*=near;
  #ifdef HI
  c=veil(c,vW);
  #else
  vec4 f=fogAt(vW); c=mix(c,f.rgb,f.a);
  #endif
  gl_FragColor=vec4(outc(c)*a,a*.9); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = shown > 0; this.g.instanceCount = shown;
  }
  start(c: Ctx, x: number, z: number, n: number) { const g = c.ground(x, z), top = -2.2, lo = Math.max(g + 2.5, -18); if (lo > top) return false; this.s.value.set(9, clamp((top - lo) * 0.5, 0.4, 4), 0.36, 1); this.c.value.set(x, (top + Math.max(lo, top - 9)) / 2, z, 0); this.yaw = Math.random() * TAU; this.g.instanceCount = Math.min(MAX, Math.round(n)); this.on = true; this.fade = 0; this.life = 0; return true; }
  update(c: Ctx) {
    if (!this.on) { this.mesh.visible = false; return; } const p = this.c.value, d = Math.hypot(p.x - c.cam.x, p.z - c.cam.z); this.life += c.dt; const go = c.under && d < 62 && this.life < 150; this.fade = clamp(this.fade + (go ? c.dt * 0.35 : -c.dt * 0.5), 0, 1); if (!go && this.fade <= 0) this.on = false; // they drift with the current
    p.x += Math.sin(this.yaw) * c.dt * 0.16; p.z += Math.cos(this.yaw) * c.dt * 0.16; p.w = sat(this.fade) * sat(this.fade) * (3 - 2 * sat(this.fade)); this.mesh.visible = this.fade > 0.001 && c.under;
  }
}
