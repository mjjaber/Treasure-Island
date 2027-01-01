import * as THREE from 'three';
import { clamp } from '../core/math';
import { CLOAKS } from '../world/cloaks';
import { B } from './bones';
import { G, M, makeMat } from './materials';
import { Sculpt, V3 } from './sculpt';

/** The cloth that is reckoned with, and the finer one that is drawn. */
const U = 7, R = 9, RU = 19, RV = 23, LONG = 1.06, N = U * R, SEG = LONG / (R - 1);
/** What the cloth may not go through: two lines from shoulder to foot, as thick as half a body. */
const LINES: number[][] = [[B.chest, B.thighL, B.shinL, B.footL], [B.chest, B.thighR, B.shinR, B.footR]];
const GLSL = /* glsl */ `varying vec4 vK;
float ch(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
float cn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+vec2(1,1)),f.x),f.y); }
vec3 hx(float r,float g,float b){ vec3 c=vec3(r,g,b)/255.; return c*c; }
/* q: metres across and down; h: distance to the nearest hem; s: 1 outside, 0 lining */
void weave(vec4 k,float t,out vec3 c,out vec3 e){
  vec2 q=vec2(k.x*.62,k.y*1.06); float h=min((1.-abs(k.x))*.5,(1.-k.y)*1.06),s=k.w,hem=step(h,.045); int n=int(k.z+.5); c=vec3(.5); e=vec3(0.);
  if(n==1){ vec2 w=abs(fract(q*vec2(9.,9.))-.5); c=mix(hx(47.,127.,134.),hx(38.,98.,110.),step(.38,max(w.x,w.y))); vec2 a=abs(q-vec2(.16,.62)); if(a.x<.07&&a.y<.085){ c=hx(192.,90.,60.); if(max(a.x/.07,a.y/.085)>.82&&fract((q.x+q.y)*38.)>.45) c=hx(240.,220.,170.); } c=mix(c,hx(224.,166.,60.),hem); if(s<.5) c=hx(200.,138.,70.); }
  else if(n==2){ float a=atan(q.x,q.y+.35); c=mix(hx(242.,230.,207.),hx(214.,62.,84.),step(.5,fract(a*5.5+.25))); c=mix(c,hx(70.,160.,140.),hem); if(s<.5) c=hx(70.,160.,140.); }
  else if(n==3){ vec2 g=q*vec2(12.,17.),i=vec2(0.); float d=9.; for(int m=2;m>=0;m--){ float r=floor(g.y)-float(m),o=.5*mod(r,2.),x=floor(g.x+o); vec2 f=vec2(g.x+o-x-.5,(g.y-r)*.55); float l=length(f); if(l<.6&&(m>0||d>1.)||d>8.){ if(d>8.||l<.6){ if(d>1.||m==2){ d=l; i=vec2(x-o,r); } } } } float b=cn(i*vec2(.3,.24)+3.); c=mix(hx(250.,236.,214.),hx(238.,100.,36.),smoothstep(.42,.5,b)); c=mix(c,hx(40.,36.,48.),smoothstep(.74,.78,b)); c*=.5+.62*smoothstep(.62,.5,d)*(.72+.28*smoothstep(.1,.5,d)); c=mix(c,hx(236.,190.,90.),hem); if(s<.5) c=hx(190.,40.,40.); }
  else if(n==4){ vec2 g=q*vec2(5.5,6.5); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; float d=length(f*vec2(1.25,1.)-vec2(0.,.08)),ray=.5+.5*sin(atan(f.x,-f.y)*18.); c=mix(hx(18.,112.,108.),hx(30.,150.,92.),ray*.6); c=mix(c,hx(196.,164.,60.),smoothstep(.36,.33,d)); c=mix(c,hx(34.,170.,180.),smoothstep(.27,.25,d)); c=mix(c,hx(60.,36.,150.),smoothstep(.16,.14,d)); e=hx(40.,200.,190.)*.12*smoothstep(.27,.2,d); c=mix(c,hx(236.,190.,80.),hem*step(h,.02)); if(s<.5){ c=hx(92.,60.,170.); e*=0.; } }
  else if(n==5){ float w=k.y*5.-t*.55+.18*sin(k.x*5.+t),r=pow(.5+.5*cos(w*6.283),5.); c=mix(hx(200.,110.,196.),hx(110.,150.,220.),k.y); vec3 g=mix(vec3(1.,.38,.8),vec3(.3,.85,1.),.5+.5*sin(k.y*4.-t*.4)); float dot_=smoothstep(.2,.05,length(fract(q*11.)-.5))*step(.55,ch(floor(q*11.))); e=g*(r*.5+dot_*.45+.05)*(s*.6+.4); e+=vec3(.6,.9,1.)*hem*.3; }
  else if(n==6){ c=mix(hx(20.,22.,62.),hx(64.,34.,100.),smoothstep(.2,.9,cn(q*3.+2.)*.6+k.y*.5)); float a=0.; for(int i=0;i<2;i++){ float z=i==0?17.:31.; vec2 g=q*z,j=floor(g),f=fract(g)-.5; float r=ch(j+float(i)*7.); f-=(vec2(ch(j+1.3),ch(j+5.1))-.5)*.6; float d=length(f),tw=.55+.45*sin(t*(1.+r*3.)+r*40.); a+=step(.62,r)*tw*(smoothstep(.16,.0,d)+.35*smoothstep(.02,.0,abs(f.x*f.y))*smoothstep(.4,.0,d)); } e=mix(vec3(1.,.9,.62),vec3(.7,.84,1.),cn(q*9.))*a*.95*s; vec2 m=q-vec2(-.13,.33); float mo=smoothstep(.085,.078,length(m))*smoothstep(.066,.074,length(m-vec2(.035,-.012))); e+=vec3(1.,.9,.66)*mo*.9*s; c=mix(c,hx(206.,180.,110.),hem*step(h,.022)); if(s<.5) c=hx(110.,90.,190.); }
  else if(n==7){ c=mix(hx(12.,34.,54.),hx(26.,40.,84.),k.y); float f=0.; vec3 g=vec3(0.); for(int i=0;i<3;i++){ float j=float(i),w=k.x*2.4+j*1.9+t*(.16+.05*j)+1.3*cn(vec2(k.x*2.+j*4.,t*.22)),b=pow(.5+.5*sin(w*3.),4.),y=.5+.5*cn(vec2(k.x*5.+j,t*.3)),v=smoothstep(y,.05,k.y)*.5+smoothstep(.0,.06,y-k.y)*smoothstep(.22,.0,y-k.y); g+=mix(vec3(.16,1.,.6),vec3(.62,.3,1.),clamp(1.-k.y*1.5+j*.2,0.,1.))*b*v; } e=g*.55*(s*.8+.2)+vec3(.2,.9,.7)*hem*.16; }
  else if(n==8){ float f=cn(q*vec2(9.,7.)+vec2(0.,t*.5)),g=cn(q*23.+vec2(3.,t*.9)),w=k.y+.5*(1.-smoothstep(0.,.3,(1.-abs(k.x))*.5))*.5; float b=smoothstep(.5,1.15,w+f*.4-.05); c=mix(hx(64.,24.,22.),hx(28.,16.,18.),b); float crack=smoothstep(.07,.0,abs(f-.5))*smoothstep(.15,.7,w); e=(mix(vec3(1.,.16,.02),vec3(1.,.7,.2),g)*(crack*.9+b*b*g*1.3)); if(s<.5) c=hx(190.,70.,30.); }
  else if(n==9){ float y=k.y; c=mix(hx(70.,90.,170.),hx(242.,104.,138.),smoothstep(.0,.38,y)); c=mix(c,hx(255.,178.,90.),smoothstep(.3,.58,y)); vec2 o=q-vec2(0.,.66); float d=length(o),a=atan(o.x,-o.y),sea=step(.66,q.y),ray=(.5+.5*sin(a*14.+t*.3))*smoothstep(.62,.1,d)*(1.-sea); e=vec3(1.,.72,.3)*(smoothstep(.135,.125,d)*(1.-sea)*.9+ray*.32); float wv=.5+.5*sin(q.y*70.+1.6*sin(q.x*16.+t)); c=mix(c,mix(hx(30.,110.,140.),hx(70.,180.,190.),wv),sea); e+=sea*vec3(1.,.72,.34)*pow(wv,3.)*smoothstep(.2,.0,abs(q.x))*.8; c=mix(c,hx(248.,206.,110.),hem); e+=hem*vec3(1.,.75,.3)*.16; if(s<.5) c=hx(250.,214.,140.); }
  else { float f=cn(q*8.),g=cn(q*30.); c=mix(hx(52.,62.,48.),hx(92.,104.,60.),f*f); c=mix(c,hx(120.,84.,52.),smoothstep(.62,.8,cn(q*5.+9.))*.7); c*=.6+.6*g; }
}
bool torn(vec4 k){ if(k.z<9.5) return false; float a=cn(vec2(k.x*7.,1.))*.34+cn(vec2(k.x*23.,4.))*.1; return k.y>1.02-a||(k.y>.3&&cn(vec2(k.x*4.3,k.y*7.)+5.)>.83); }`;
/** One material for all of them: which cloak it is stands in the cloth itself. */
let mat: THREE.ShaderMaterial | null = null;
export const cloakMat = () => (mat ??= makeMat('base', { side: THREE.DoubleSide, trans: 0.22, vhead: 'attribute vec4 clk; varying vec4 vK;', vert: 'vK=clk;', fhead: GLSL, cut: 'if(torn(vK)) discard;', flat: 'vec3 kc,ke; weave(vK,uFogP.w,kc,ke); alb=alb*sqrt(kc)*1.15+ke*(.45+.4*uNight);', frag: 'vec3 kc,ke; weave(vK,t,kc,ke); alb*=kc*1.25; em=ke*(.75+1.5*uNight);' }) as THREE.ShaderMaterial);

const collars = new Map<number, THREE.BufferGeometry>();
/** A rolled collar, a chain and a clasp, in the space of the chest. */
function collar(n: number) {
  let g = collars.get(n); if (g) return g; const k = CLOAKS[n], s = new Sculpt(0.9), P: V3[] = []; for (let i = 0; i <= 22; i++) { const a = -2.35 + (i / 22) * 4.7; P.push([Math.sin(a) * 0.148, 0.262 + 0.035 * Math.cos(a), 0.012 + Math.cos(a) * 0.128]); } s.mat('cloth', 2).color(n === 6 ? 0x3a3478 : k.c[n > 4 && n < 9 ? 0 : 1]).tube(P, [0.022, 0.034, 0.04, 0.042, 0.04, 0.034, 0.022], 8);
  const C: V3[] = []; for (let i = 0; i <= 8; i++) { const x = -0.1 + i * 0.025; C.push([x, 0.222 - 0.02 * (1 - (x / 0.1) ** 2), -0.128 - 0.022 * (1 - (x / 0.1) ** 2)]); } s.mat('metal', 2).color(k.c[2]).tube(C, [0.006], 5); for (const e of [-1, 1]) s.color(k.c[2]).push(e * 0.105, 0.226, -0.122, e * -0.5).ball(0, 0, 0, 0.027, 0.027, 0.011, 10).mat('plain').color(k.glow ? k.c[1] : 0xb8303c, k.glow ? 0.9 : 0.15).ball(0, 0, -0.01, 0.014, 0.014, 0.008, 8).mat('metal', 2).pop();
  g = s.build(); collars.set(n, g); return g;
}
/** From the coarse cloth to the fine one: four by four neighbours and their weights. */
const W = (() => { const at = new Uint8Array(RU * RV * 16), w = new Float32Array(RU * RV * 16), cr = (f: number) => [-0.5 * f + f * f - 0.5 * f ** 3, 1 - 2.5 * f * f + 1.5 * f ** 3, 0.5 * f + 2 * f * f - 1.5 * f ** 3, -0.5 * f * f + 0.5 * f ** 3]; for (let j = 0; j < RV; j++) for (let i = 0; i < RU; i++) { const x = (i / (RU - 1)) * (U - 1), y = (j / (RV - 1)) * (R - 1), a = Math.min(U - 2, Math.floor(x)), b = Math.min(R - 2, Math.floor(y)), A = cr(x - a), C = cr(y - b); for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) { const k = (j * RU + i) * 16 + q * 4 + p; at[k] = clamp(b + q - 1, 0, R - 1) * U + clamp(a + p - 1, 0, U - 1); w[k] = A[p] * C[q]; } } return { at, w }; })();
const INDEX = (() => { const I: number[] = [], n = RU * RV; for (let s = 0; s < 2; s++) for (let j = 0; j < RV - 1; j++) for (let i = 0; i < RU - 1; i++) { const a = s * n + j * RU + i, b = a + 1, c = a + RU, d = c + 1; if (s) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); } return new THREE.BufferAttribute(new Uint16Array(I), 1); })();
const TAILS = [B.tailL, B.tailR], TP = TAILS.map(() => [new THREE.Vector3(), new THREE.Vector3()]);
/** What hangs on the belt behind. */
const GEAR = [new THREE.Vector3(), new THREE.Vector3()];
const A = new THREE.Vector3(), C0 = new THREE.Vector3(), LP = LINES.map((l) => l.map(() => new THREE.Vector3()));

/** A cloak on a pair of shoulders. Reckoned in the space of the body, so that a moving deck does not tug at it. */
export class Cloak {
  group = new THREE.Group(); private p = new Float32Array(N * 3); private o = new Float32Array(N * 3); private geo = new THREE.BufferGeometry(); private col: THREE.Mesh; private age = 0; private rest = 0;
  /** `coat`: somebody wears a long coat under it. */
  constructor(readonly kind: number, private coat = false) {
    const n = RU * RV, g = this.geo; for (const [k, s] of [['position', 3], ['normal', 3]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 2 * s), s).setUsage(THREE.DynamicDrawUsage)); const K = new Float32Array(n * 8), uv = new Float32Array(n * 4); for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const u = ((i % RU) / (RU - 1)) * 2 - 1, v = Math.floor(i / RU) / (RV - 1); K.set([u, v, kind, s ? 0 : 1], (s * n + i) * 4); uv.set([u * 0.62, v * LONG], (s * n + i) * 2); }
    g.setAttribute('clk', new THREE.BufferAttribute(K, 4)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 8).map((_, i) => (i % 4 === 3 ? 0 : 255)), 4, true)); g.setAttribute('lay', new THREE.BufferAttribute(new Uint8Array(n * 2).fill(LAY()), 1)); g.setIndex(INDEX); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.2);
    const m = new THREE.Mesh(g, cloakMat()); m.castShadow = true; this.col = new THREE.Mesh(collar(kind), M.base); this.col.matrixAutoUpdate = false; this.group.add(m, this.col);
  }
  /** J: where the joints are; v, dx, dz: speed and heading seen from the body; turn: radians a second; vy: rising or falling; wet: under water. */
  update(dt: number, J: THREE.Matrix4[], m: { v: number; dx: number; dz: number; turn: number; vy: number; T: number; seed: number }, wet: boolean, yaw: number) {
    this.col.matrix.copy(J[B.chest]); this.col.matrixWorldNeedsUpdate = true; C0.setFromMatrixPosition(J[B.chest]); for (let s = 0; s < 2; s++) for (let i = 0; i < 4; i++) { const q = LP[s][i].setFromMatrixPosition(J[LINES[s][i]]); if (!i) q.set(s ? 0.085 : -0.085, 0.17, 0).applyMatrix4(J[B.chest]); }
    GEAR.forEach((q, i) => q.set(i ? 0.11 : -0.11, 0.05, 0.085).applyMatrix4(J[B.hips])); if (this.coat) TP.forEach((q, i) => { q[0].set(0, 0, -0.02).applyMatrix4(J[TAILS[i]]); q[1].set(i ? 0.05 : -0.05, -0.47, 0.03).applyMatrix4(J[TAILS[i]]); });
    const { p, o } = this; if (!this.age) { for (let j = 0; j < R; j++) for (let i = 0; i < U; i++) { this.pin(i, j, J); A.toArray(p, (j * U + i) * 3); A.toArray(o, (j * U + i) * 3); } } const first = !this.age, h = 1 / 60, n = first ? 50 : Math.min(3, Math.floor((this.rest += Math.min(dt, 0.1)) / h)); if (!first) this.rest -= n * h; if (this.rest > h * 2) this.rest = 0; this.age += dt;
    const w = G.uWind.value, ws = Math.sin(yaw), wc = Math.cos(yaw), gust = (0.55 + 0.45 * Math.sin(m.T * 1.7 + m.seed) * Math.sin(m.T * 0.83)) * Math.min(2.2, w.y) * 1.5, drag = wet ? 2.6 : 1, wx = (w.x * wc - w.z * ws) * gust - m.v * m.dx * 1.5 * drag, wz = (w.x * ws + w.z * wc) * gust - m.v * m.dz * 1.5 * drag, wy = clamp(-m.vy, -8, 12) * 1.7, G0 = wet ? -0.7 : -9.8, keep = wet ? 0.93 : 0.972, tw = clamp(m.turn, -6, 6) * h * 0.7;
    for (let s = 0; s < n; s++) {
      const t = m.T + s * h; for (let j = 0; j < R; j++) for (let i = 0; i < U; i++) { const k = (j * U + i) * 3; if (j < 1) { this.pin(i, j, J); A.toArray(p, k); continue; } const f = j / (R - 1), x = p[k], y = p[k + 1], z = p[k + 2], fl = 1 + 0.55 * Math.sin(t * (wet ? 2.1 : 6.3) + j * 0.9 + i * 1.3 + m.seed) * (0.35 + Math.min(1, m.v * 0.16)); let vx = (x - o[k]) * keep, vy = (y - o[k + 1]) * keep, vz = (z - o[k + 2]) * keep; const sp = Math.hypot(vx, vy, vz); if (sp > 0.16) { const q = 0.16 / sp; vx *= q; vy *= q; vz *= q; } o[k] = x; o[k + 1] = y; o[k + 2] = z; p[k] = x + vx + wx * f * fl * h * h - z * tw * f * 0.25; p[k + 1] = y + vy + (G0 + wy * f * fl) * h * h; p[k + 2] = z + vz + wz * f * fl * h * h + x * tw * f * 0.25; }
      for (let it = 0; it < 3; it++) { for (let j = 1; j < R; j++) for (let i = 0; i < U; i++) this.tie((j - 1) * U + i, j * U + i, SEG, j === 1); for (let j = 1; j < R; j++) { const wd = 0.098 + 0.082 * Math.min(1, j / 4) + 0.02 * (j / R); for (let i = 1; i < U; i++) this.tie(j * U + i - 1, j * U + i, wd, false, 0.6); } this.push(); }
    }
    this.draw();
  }
  /** Where a knot of the cloth hangs when nobody moves; the first row stays there. */
  private pin(i: number, j: number, J: THREE.Matrix4[]) { const u = (i / (U - 1)) * 2 - 1, f = j / (R - 1), a = u * (1.95 - 0.35 * f), r = 0.142 + Math.min(1, j / 2) * 0.09 + f * 0.05; A.set(Math.sin(a) * (r + 0.02), 0.262 + 0.028 * Math.cos(a) - j * SEG * 0.94, 0.014 + Math.cos(a) * r * 0.86); return j ? A.add(C0) : A.applyMatrix4(J[B.chest]); }
  private tie(a: number, b: number, len: number, fixed: boolean, k = 1) { const p = this.p; a *= 3; b *= 3; const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.hypot(x, y, z) || 1e-5, q = ((d - len) / d) * k * (fixed ? 1 : 0.5); if (!fixed) { p[a] += x * q; p[a + 1] += y * q; p[a + 2] += z * q; } p[b] -= x * q; p[b + 1] -= y * q; p[b + 2] -= z * q; }
  /** Out of the body, and above the deck. */
  private push() {
    const p = this.p, more = this.coat ? 0.025 : 0, sh = this.coat ? [...LP, GEAR, ...TP] : [...LP, GEAR]; for (let k = U * 3; k < N * 3; k += 3) { for (const L of sh) for (let s = 0; s < L.length - 1; s++) { const a = L[s], b = L[s + 1], tail = L.length === 2, x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, t = clamp(((p[k] - a.x) * x + (p[k + 1] - a.y) * y + (p[k + 2] - a.z) * z) / (x * x + y * y + z * z + 1e-6), 0, 1), dx = p[k] - a.x - x * t, dy = p[k + 1] - a.y - y * t, dz = p[k + 2] - a.z - z * t, d = Math.hypot(dx, dy, dz) || 1e-5, r = L === GEAR ? 0.14 : tail ? 0.105 + 0.045 * t : s === 0 ? 0.168 - 0.01 * t + more : s === 1 ? 0.135 - 0.03 * t : 0.1; if (d < r) { const q = (r - d) / d; p[k] += dx * q; p[k + 1] += dy * q; p[k + 2] += dz * q; } } if (p[k + 1] < 0.03 && C0.y > 0.5) p[k + 1] = 0.03; }
  }
  private draw() {
    const p = this.p, P = this.geo.attributes.position.array as Float32Array, Q = this.geo.attributes.normal.array as Float32Array, n = RU * RV, { at, w } = W; for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; for (let k = i * 16, e = k + 16; k < e; k++) { const a = at[k] * 3, f = w[k]; x += p[a] * f; y += p[a + 1] * f; z += p[a + 2] * f; } P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }
    for (let j = 0; j < RV; j++) for (let i = 0; i < RU; i++) { const k = (j * RU + i) * 3, a = (j * RU + Math.max(0, i - 1)) * 3, b = (j * RU + Math.min(RU - 1, i + 1)) * 3, c = (Math.max(0, j - 1) * RU + i) * 3, d = (Math.min(RV - 1, j + 1) * RU + i) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2]; let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; Q[k] = x; Q[k + 1] = y; Q[k + 2] = z; const m = n * 3 + k; Q[m] = -x; Q[m + 1] = -y; Q[m + 2] = -z; P[m] = P[k] - x * 0.007; P[m + 1] = P[k + 1] - y * 0.007; P[m + 2] = P[k + 2] - z * 0.007; }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  /** For the tests: how far the hem is from the shoulders, and whether all of it is a number. */ get state() { let far = 0, ok = true, deep = 9; for (let k = 0; k < N * 3; k += 3) { const d = Math.hypot(this.p[k] - C0.x, this.p[k + 1] - C0.y, this.p[k + 2] - C0.z); far = Math.max(far, d); ok &&= Number.isFinite(d); deep = Math.min(deep, this.p[k + 1]); } return { far, ok, deep, hem: this.p[(N - 4) * 3 + 2] - C0.z }; }
  dispose() { this.geo.dispose(); this.group.removeFromParent(); }
}
let lay = -1; /** The number of woven cloth among the surfaces. */
const LAY = () => { if (lay < 0) { const s = new Sculpt(1); s.mat('cloth').box(0, 0, 0, 1, 1, 1); lay = s.build().attributes.lay.getX(0); } return lay; };

