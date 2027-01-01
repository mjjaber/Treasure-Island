import * as THREE from 'three';
import { Rng } from '../../../core/rng';
import { LIGHT_GLSL, rawMat } from '../../materials';
import type { V3 } from '../../sculpt';
import type { Kit } from '../kit';

/** Seconds a flock stays up after a fright. */
export const UP = 24;
/** When each of three flocks was frightened last. */
const FLY = new THREE.Vector4(-1e5, -1e5, -1e5, 0);
let mat: THREE.Material | null = null;
/** Hundreds of sea birds in one draw. Each has a ledge of its own and a wide round through the air; the shader moves them. iA = ledge and a number of its own, iB = middle of the round and how wide it is, iC = flock, 1 = never sits down by day. */
const material = () => (mat ??= rawMat({ side: THREE.DoubleSide, uniforms: { uF: { value: FLY } }, vertexShader: LIGHT_GLSL + /* glsl */ `
attribute vec4 iA,iB; attribute vec2 iC; attribute vec2 part; uniform vec4 uF; varying vec3 vC,vL,vW;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
vec3 way(float T,float s,float e){ float d=s>.5?1.:-1.,a=s*41.+d*T*(.34+.22*h1(s)); float r=iB.w*(.55+.75*h1(s+.3))*(1.+.18*sin(T*.31+s*9.)); vec3 c=iB.xyz+vec3(cos(a)*r,(h1(s+.7)-.35)*11.+2.2*sin(T*.43+s*20.),sin(a)*r); return mix(iA.xyz,c,e); }
void main(){ float s=iA.w,t=uF.w; float t0=iC.x<.5?uF.x:iC.x<1.5?uF.y:uF.z; float T=t-t0-h1(s+.5)*1.6; float e=T>0.&&T<${UP.toFixed(1)}?smoothstep(0.,3.,T)*smoothstep(${UP.toFixed(1)},${(UP - 5).toFixed(1)},T):0.; float al=iC.y*(1.-uNight); e=max(e,smoothstep(0.,1.,al)); float q=t;
  vec3 A=way(q,s,e),B=way(q+.15,s,e); float e2=T+.15>0.&&T<${UP.toFixed(1)}?smoothstep(0.,3.,T+.15)*smoothstep(${UP.toFixed(1)},${(UP - 5).toFixed(1)},T+.15):0.; B=way(q+.15,s,max(e2,al)); vec3 d=B-A; float go=smoothstep(.02,.12,e);
  float yaw=length(d.xz)>.01?atan(-d.x,-d.z):h1(s+.9)*6.283+floor(t*.2+s*7.)*.6; vec3 p=position*1.35,n=normal; float x=abs(p.x);
  if(part.x>.5){ float k=sign(position.x),burst=smoothstep(4.,1.,T)*step(0.,T),f=sin(t*(7.+burst*9.)+s*60.)*mix(.35+.65*step(.1,sin(t*.5+s*30.)),1.,burst); float an=f*.75*(.5+part.y*.7); vec3 op=vec3(k*x*cos(an),p.y+x*sin(an)+.05,p.z+part.y*.06); vec3 cl=vec3(k*(.085+x*.05),.16-x*.06,p.z*.7+x*.34); p=mix(cl,op,go); n=normalize(mix(vec3(k,.5,0.),vec3(-sin(an)*k,cos(an),0.),go)); }
  else if(part.y>.5) p.y=mix(p.y,p.y*.3+.12,go);
  if(go<.5) p.y+=.02*sin(t*1.7+s*50.)*step(.25,p.y); float bank=go*.55*(s>.5?-1.:1.); float cb=cos(bank),sb=sin(bank); p=vec3(p.x*cb-(p.y-.15)*sb,p.x*sb+(p.y-.15)*cb+.15,p.z); n=vec3(n.x*cb-n.y*sb,n.x*sb+n.y*cb,n.z); float c=cos(yaw),z=sin(yaw); p=vec3(p.x*c+p.z*z,p.y,p.z*c-p.x*z); n=vec3(n.x*c+n.z*z,n.y,n.z*c-n.x*z); vec3 wp=A+p*(1.+.25*h1(s+.2)); vC=color*color; vW=wp; if(dot(n,uCam-wp)<0.) n=-n; vL=lightAt(wp,normalize(n)); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
varying vec3 vC,vL,vW; void main(){ vec3 c=max(vC,0.)*max(vL,0.); vec4 f=fogAt(vW); gl_FragColor=vec4(outc(mix(c,f.rgb,f.a)),1.); }`, vertexColors: true }));
export interface Perch { p: V3; flock: number; mid: V3; r: number; }
/** Makes the flocks. Returns how to frighten one. */
export function flocks(k: Kit, at: Perch[], seed = 5) {
  const P: number[] = [], N: number[] = [], C: number[] = [], Q: number[] = [], I: number[] = [], v = (x: number, y: number, z: number, n: V3, c: number, a: number, b: number) => { P.push(x, y, z); N.push(...n); C.push(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255); Q.push(a, b); return P.length / 3 - 1; }, W = 0xf2f2ee, G = 0x9aa4b0, D = 0x2c3038, O = 0xe8a030;
  const ring: [number, number, number, number][] = [[-0.3, 0.2, 0.0, W], [-0.24, 0.22, 0.055, W], [-0.1, 0.17, 0.085, W], [0.1, 0.14, 0.075, W], [0.28, 0.13, 0.02, G]], m = 5; let L: number[] | null = null; for (const [z, y, r, c] of ring) { const R: number[] = []; for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2 + 0.3, n: V3 = [Math.cos(a), Math.sin(a), 0]; R.push(v(n[0] * r, y + n[1] * r, z, n, n[1] > 0.3 && z > -0.2 ? G : c, 0, 0)); } if (L) for (let i = 0; i < m; i++) { const j = (i + 1) % m; I.push(L[i], R[i], R[j], L[i], R[j], L[j]); } L = R; }
  { const a = v(-0.018, 0.2, -0.28, [-1, 0.3, 0], O, 0, 0), b = v(0.018, 0.2, -0.28, [1, 0.3, 0], O, 0, 0), c = v(0, 0.175, -0.4, [0, 0, -1], O, 0, 0), d = v(0, 0.222, -0.28, [0, 1, 0], O, 0, 0); I.push(a, c, d, b, d, c); const t0 = v(-0.03, 0.135, 0.24, [0, 1, 0], W, 0, 0), t1 = v(0.03, 0.135, 0.24, [0, 1, 0], W, 0, 0), t2 = v(0.065, 0.14, 0.42, [0, 1, 0], G, 0, 0), t3 = v(-0.065, 0.14, 0.42, [0, 1, 0], G, 0, 0); I.push(t0, t1, t2, t0, t2, t3); } for (const e of [-1, 1]) { const f = [v(e * 0.05, 0.19, -0.12, [0, 1, 0], G, 1, 0), v(e * 0.05, 0.17, 0.08, [0, 1, 0], W, 1, 0), v(e * 0.34, 0.2, -0.17, [0, 1, 0], G, 1, 0.5), v(e * 0.34, 0.18, 0.04, [0, 1, 0], W, 1, 0.5), v(e * 0.68, 0.2, 0.06, [0, 1, 0], D, 1, 1)]; I.push(f[0], f[1], f[2], f[1], f[3], f[2], f[2], f[3], f[4]); const l = [v(e * 0.035, 0.1, 0.02, [0, 0, -1], O, 0, 1), v(e * 0.05, 0.1, 0.02, [0, 0, -1], O, 0, 1), v(e * 0.04, 0, 0, [0, 0, -1], O, 0, 1)]; I.push(l[0], l[1], l[2]); }
  const g = new THREE.InstancedBufferGeometry(), R = new Rng(seed), n = at.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), E = new Float32Array(n * 2); at.forEach((q, i) => { A.set([...q.p, R.range(0.01, 0.99)], i * 4); B.set([...q.mid, q.r], i * 4); E.set([q.flock, i % 5 === 0 ? 1 : 0], i * 2); }); for (const [name, d, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['part', Q, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(d, s)); g.setIndex(I); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(E, 2)); g.instanceCount = n;
  const o = new THREE.Mesh(g, material()); o.frustumCulled = false; o.matrixAutoUpdate = false; material().userData.eye = 'skip'; k.add(o, false); return { scare: (f: number, t: number) => FLY.setComponent(f, t), since: (f: number, t: number) => t - FLY.getComponent(f), tick: (t: number) => { FLY.w = t; } };
}
