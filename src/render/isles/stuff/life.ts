import * as THREE from 'three';
import { Rng } from '../../../core/rng';
import { clamp, TAU } from '../../../core/math';
import type { LifeK, Pieces } from '../../../world/isles/stuff';
import { seedOf } from '../../../world/isles/stuff';
import { makeMat } from '../../materials';
import { mixHex, Sculpt, tone } from '../../sculpt';
import type { Stuff } from './index';
import { tag } from './mesh';

/**
 * Small animals, all of an island in one mesh. Where they are and what they do is worked out in the vertex shader from the crew's clock,
 * so they cost nothing each frame; they keep away from whoever comes close. Only the moment a flock of birds takes off comes from outside (`FLY`).
 */
const KIND: Record<LifeK, number> = { butterfly: 0, bird: 1, lizard: 2, frog: 3, koi: 4, crab: 5 };
/** When each flock took off (crew's clock). */
export const FLY = new Array<number>(8).fill(-1e5);
/** Seconds a flock stays in the air. */
export const AWAY = 17;

const HEAD = /* glsl */ `
attribute vec4 la,lb,lc; uniform float uFly[8];
float h1(float n){ return fract(sin(n*127.1)*43758.5453); } vec2 h2(float n){ return vec2(h1(n),h1(n+.37))*2.-1.; }
/** Which of its spots it is on, and how far on the way to the next: x = number, y = 0..1 */
vec2 stage(float t,float per,float dash){ float q=t/per; return vec2(floor(q),smoothstep(1.-dash/per,1.,fract(q))); }
vec2 disc(float n){ float a=h1(n)*6.283,r=sqrt(h1(n+.71)); return vec2(cos(a),sin(a))*r; }
/** Place at time t, and in w what the animal is doing. */
vec4 pathAt(float t){ float k=lb.x,R=lb.y,s=la.w; vec3 o=la.xyz; float w=0.;
  if(k<.5){ float a=t*(.5+s*.4)+s*40.; o+=vec3(sin(a)*.7+sin(a*2.3+s*9.)*.3,0.,cos(a*.83)*.7+cos(a*1.9+s*5.)*.3)*R; o.y+=.5+.35*sin(a*1.7)+.22*sin(t*3.1+s*20.)+.3*s; }
  else if(k<1.5){ float T=t-uFly[int(lc.z+.5)]-s*.9; if(T>0.&&T<${AWAY.toFixed(1)}){ float e=smoothstep(0.,2.6,T)*smoothstep(${AWAY.toFixed(1)},${(AWAY - 3.4).toFixed(1)},T),a=T*(.62+s*.12)+s*6.28; vec3 c=la.xyz+vec3(cos(a)*(9.+4.*s),6.5+3.*s+sin(T*.9+s*9.)*.8,sin(a)*(9.+4.*s)); vec3 c0=la.xyz+vec3(cos(s*6.28),0.,sin(s*6.28))*.0; o=mix(c0,c,e); w=min(1.,min(T*4.,(${AWAY.toFixed(1)}-T)*2.)); } else o.xz+=vec2(0.); }
  else if(k<3.5){ bool fr=k>2.5; vec2 g=stage(t+s*31.,fr?4.2+s*2.:3.4+s*2.5,fr?.42:.5); vec2 a=disc(g.x+s*77.),b=disc(g.x+1.+s*77.); vec2 q=mix(a,b,g.y)*R; o.xz+=q; if(fr) o.y+=sin(g.y*3.1416)*.28*length(b-a)*min(R,1.); w=g.y>0.&&g.y<1.?1.:0.; }
  else if(k<4.5){ float a=t*(.22+.14*s)*(s>.5?1.:-1.)+s*6.28,r=R*(.55+.35*sin(t*.23+s*19.)); o+=vec3(cos(a)*r,-.05-lc.x*(.08+.6*s)+.15*lc.x*sin(t*.5+s*9.),sin(a)*r*.9); w=1.; }
  else { vec2 g=stage(t+s*31.,3.1+s*2.,1.3); vec2 a=disc(g.x+s*77.),b=disc(g.x+1.+s*77.); o.xz+=mix(a,b,g.y)*R; w=g.y>0.&&g.y<1.?1.:0.; }
  // keep away from people
  if(k>1.5&&k<4.5||k>4.5){ vec2 d=o.xz-uCam.xz; float l=length(d); float near=smoothstep(k>3.5&&k<4.5?3.2:2.6,.9,l)*step(abs(uCam.y-o.y),4.); o.xz+=d/max(l,.05)*near*min(R,1.4)*.8; w=max(w,step(.02,near)*step(near,.98)); }
  if(k<4.) o.y+=dot(o.xz-la.xz,lc.xy)*(k<1.5?0.:1.); else if(k>4.5) o.y+=dot(o.xz-la.xz,lc.xy); return vec4(o,w); }
`;
const VERT = /* glsl */ `{
  float k=lb.x,s=la.w,S=lb.z,pt=lb.w; vec4 A=pathAt(t),B=pathAt(t+.12); vec3 d=B.xyz-A.xyz; float go=A.w; vec3 q=position*S; vec3 m=normal;
  float yw=s*6.283; if(length(d.xz)>.004) yw=atan(-d.x,-d.z); else if(k>1.5) { vec4 C=pathAt(t-t*0.-.0); vec2 e=disc(floor((t+s*31.)/(k<2.5?3.4+s*2.5:k<3.5?4.2+s*2.:3.1+s*2.))+s*77.)-disc(floor((t+s*31.)/(k<2.5?3.4+s*2.5:k<3.5?4.2+s*2.:3.1+s*2.))-1.+s*77.); yw=atan(-e.x,-e.y); } if(k>4.5) yw+=1.571;
  float roll=0.,pit=0.;
  if(k<.5){ float f=sin(t*(13.+s*5.)+s*50.); f=mix(f,.9,step(.75,sin(t*.8+s*30.))*.7); float a=pt*(f*.95+.25),c=cos(a),z=sin(a); q=vec3(q.x*c,q.y+abs(q.x)*z*sign(pt)*sign(q.x*pt+.0001)*1.,q.z); m=vec3(-z*pt,c,0.)*sign(m.y+.01); pit=.25; }
  else if(k<1.5){ float a=abs(pt); if(a>.5&&a<1.5){ float fl=go>.01?sin(t*(15.-4.*smoothstep(2.,4.,t-uFly[int(lc.z+.5)]))+s*20.)*mix(1.,.35+.65*step(0.,sin(t*.9+s*7.)),smoothstep(2.5,4.,t-uFly[int(lc.z+.5)])):0.; float x=abs(position.x)-.045; float an=fl*.9; vec3 op=vec3(sign(pt)*(.045+x*cos(an*.8)),position.y+x*sin(an),position.z); vec3 cl=vec3(sign(pt)*(.06+x*.08),position.y+.005-x*.12,position.z*.8+x*.62); q=mix(cl,op,smoothstep(0.,.35,go))*S; m=normalize(mix(vec3(sign(pt),.45,0.),vec3(-sin(an)*sign(pt),1.,0.),go)); }
    if(pt>1.5&&go<.5){ float b=sin(t*2.1+s*40.); float pk=smoothstep(.8,1.,sin(t*.9+s*17.)); q.y-=pk*.05*S*(.5+.5*sin(t*14.)); q.x+=.012*S*sign(b)*smoothstep(.3,.5,abs(b)); } if(pt<-1.5) q.y=mix(q.y,q.y*.4+.05*S,go); roll=go*.45*step(.3,length(d.xz)); pit=-clamp(d.y*1.6,-.7,.7)*go; if(go<.01) yw=s*6.283+floor(t*.35+s*9.)*1.3; }
  else if(k<2.5){ float w=position.z*9.-t*(go>.5?34.:0.); float u=.25+.75*smoothstep(-.1,.3,position.z); q.x+=(go>.5?sin(w)*.035*u:sin(position.z*7.+s*20.)*.03*u*step(0.,position.z))*S; if(pt>.5) q.z+=go*sin(t*34.+pt*3.14)*.03*S; if(pt<.5&&position.z<-.08) q.y+=.018*S*smoothstep(.2,.9,sin(t*3.+s*30.))*(1.-go); }
  else if(k<3.5){ if(pt>.5){ q.z+=go*.10*S*position.z*4.; q.y-=go*.03*S; } else if(pt<-.5) q*=1.+.16*(1.-go)*max(0.,sin(t*5.+s*9.)); pit=-.3*go; }
  else if(k<4.5){ float w=position.z*6.-t*(5.+3.*s); q.x+=sin(w)*.05*smoothstep(-.25,.45,position.z)*S; roll=.1*sin(t*.7+s*9.); }
  else { if(abs(pt)>.5&&abs(pt)<9.) { q.y+=max(0.,sin(t*(go>.5?26.:0.)+pt*2.4))*.03*S*go; q.z+=sin(t*(go>.5?26.:0.)+pt*2.4)*.02*S*go; } if(abs(pt)>9.) q.y+=.02*S*max(0.,sin(t*2.3+s*9.+pt)); }
  float cr=cos(roll),sr=sin(roll); q=vec3(q.x*cr-q.y*sr,q.x*sr+q.y*cr,q.z); m=vec3(m.x*cr-m.y*sr,m.x*sr+m.y*cr,m.z); float cp=cos(pit),sp=sin(pit); q=vec3(q.x,q.y*cp-q.z*sp,q.y*sp+q.z*cp); m=vec3(m.x,m.y*cp-m.z*sp,m.y*sp+m.z*cp);
  float c=cos(yw),z=sin(yw); p=A.xyz+vec3(q.x*c+q.z*z,q.y,q.z*c-q.x*z); n=vec3(m.x*c+m.z*z,m.y,m.z*c-m.x*z); }`;
let mat: THREE.Material | undefined;
export const lifeMat = () => (mat ??= makeMat('base', { side: THREE.DoubleSide, uniforms: { uFly: { value: FLY } }, vhead: HEAD, vert: VERT, trans: 0.25 }));

/** One animal as parts: [drawing, number of the part]. Front = -Z, feet at y = 0. */
type Part = [Sculpt, number];
const part = (q: number, f: (s: Sculpt) => void, n: number): Part => { const s = new Sculpt(q); f(s); return [s, n]; };
const MAKE: Record<LifeK, (q: number, R: Rng, col: number) => Part[]> = {
  butterfly: (q, R, col) => { const dark = 0x2a2026, wing = (e: number) => part(1, (s) => { const edge = mixHex(col, 0xffffff, 0.35); for (const [a, L, w, z] of [[-0.5, 0.115, 0.05, -0.012], [0.75, 0.085, 0.045, 0.012]] as const) s.mat('plain').patch((u, v) => { const r = v * L, b = a + (u - 0.5) * (0.5 + (w / L) * 1.5) * (1 - v * 0.25); return [e * (0.006 + Math.cos(b) * r), 0, z + Math.sin(b) * r]; }, q < 0.8 ? 2 : 4, q < 0.8 ? 1 : 3, { flip: e > 0, col: (u, v) => (v > 0.86 ? dark : v > 0.68 && Math.abs(u - 0.5) < 0.2 ? edge : v < 0.2 ? tone(col, 0.6) : col) }); }, e); return [wing(1), wing(-1), part(q, (s) => s.mat('plain').color(dark).tube([[0, 0, -0.035], [0, 0.003, 0], [0, 0, 0.045]], [0.005, 0.007, 0.003], 5), 0)]; },
  bird: (q, R, col) => { const back = tone(col, R.range(0.9, 1.1)), belly = mixHex(col, 0xf4ead6, 0.72), beak = 0xe0a040, paint = (p: number[]) => (p[1] < 0.085 ? belly : p[1] > 0.13 ? back : mixHex(belly, back, 0.5)); return [
    part(q, (s) => { s.mat('plain').color(back).tube([[0, 0.1, -0.075], [0, 0.098, -0.03], [0, 0.1, 0.03], [0, 0.112, 0.085]], [0.035, 0.056, 0.048, 0.018], 9, { up: [0, 1, 0], col: (_i, j) => { const a = (j / Math.max(4, Math.round(9 * q))) * TAU, h = Math.cos(a); return h < -0.25 ? belly : h > 0.3 ? back : mixHex(belly, back, 0.5); } }); s.color(tone(back, 0.75)).patch((u, v) => [(u - 0.5) * (0.035 + v * 0.05), 0.113 + v * 0.02, 0.075 + v * 0.095], 2, 2, { thick: 0.005 }); }, 0),
    part(q, (s) => { s.mat('plain').ball(0, 0.158, -0.085, 0.036, 0.034, 0.038, 9, { paint: (p) => (p[2] < -0.095 && p[1] < 0.155 ? belly : back) }); s.color(beak).loft([{ y: 0, x: 0.011, z: 0.009 }, { y: 0.036, x: 0.001 }], 5, { warp: (p) => { const y = p[1]; p[1] = 0.153 + p[2] - y * 0.15; p[2] = -0.118 - y; } }); s.color(0x15121a); for (const e of [-1, 1]) s.ball(e * 0.029, 0.165, -0.1, 0.007, 0.007, 0.007, 5); }, 2),
    ...[1, -1].map((e) => part(q, (s) => { s.mat('plain').patch((u, v) => [e * (0.045 + u * 0.215), 0.118 + 0.012 * Math.sin(u * 3), -0.06 + u * 0.045 + v * (0.105 - u * 0.055)], 5, 2, { flip: e > 0, thick: 0.006, col: (u, v) => (u > 0.72 || v > 0.8 ? tone(back, 0.55) : v > 0.45 ? tone(back, 0.85) : back) }); }, e)),
    part(q, (s) => { s.mat('plain').color(0xc08040); for (const e of [-1, 1]) s.tube([[e * 0.018, 0.06, 0.005], [e * 0.02, 0.03, 0.012], [e * 0.02, 0.003, 0], [e * 0.021, 0.003, -0.026]], [0.005, 0.004, 0.004, 0.003], 4); }, -2)]; },
  lizard: (q, R, col) => { const c2 = mixHex(col, 0xe8d8a0, 0.5); return [part(q, (s) => s.mat('leaf', 4).tube([[0, 0.034, -0.17], [0, 0.036, -0.13], [0, 0.032, -0.1], [0, 0.036, -0.04], [0, 0.034, 0.03], [0, 0.026, 0.08], [0, 0.016, 0.17], [0, 0.01, 0.27], [0, 0.008, 0.36]], [[0.01, 0.008], [0.026, 0.018], [0.018, 0.016], [0.03, 0.02], [0.027, 0.02], [0.017, 0.014], [0.011, 0.01], [0.006, 0.006], [0.002, 0.002]], 8, { up: [0, 1, 0], col: (i, j) => { const a = Math.cos((j / Math.max(4, Math.round(8 * q))) * TAU); return a > 0.9 ? c2 : a < -0.3 ? mixHex(col, 0xf0e6c8, 0.6) : i % 2 ? tone(col, 0.72) : col; } }), 0), part(q, (s) => { s.color(0x1a1418).mat('plain'); for (const e of [-1, 1]) s.ball(e * 0.018, 0.047, -0.138, 0.006, 0.006, 0.006, 5); }, 0),
    ...([[1, -0.07, 1], [-1, -0.07, 2], [1, 0.05, 2], [-1, 0.05, 1]] as const).map(([e, z, n]) => part(q, (s) => s.mat('leaf', 4).color(tone(col, 0.9)).tube([[e * 0.02, 0.032, z], [e * 0.058, 0.036, z + 0.008], [e * 0.068, 0.006, z - 0.014], [e * 0.082, 0.004, z - 0.03]], [0.009, 0.008, 0.006, 0.004], 5), n))]; },
  frog: (q, R, col) => { const b = mixHex(col, 0xf0ecc0, 0.65), pt = (p: number[]) => (p[1] < 0.03 ? b : Math.sin(p[0] * 160) * Math.sin(p[2] * 130) > 0.55 ? tone(col, 0.62) : col); return [part(q, (s) => { s.mat('leaf', 5).ball(0, 0.045, 0, 0.046, 0.036, 0.062, 10, { paint: pt, warp: (p) => { p[1] += -p[2] * 0.34; } }); for (const e of [-1, 1]) { s.color(col).ball(e * 0.026, 0.089, -0.034, 0.015, 0.015, 0.016, 7); s.mat('plain').color(0xe6b13a).ball(e * 0.033, 0.092, -0.039, 0.011, 0.011, 0.011, 6).color(0x140f14).ball(e * 0.039, 0.093, -0.043, 0.006, 0.007, 0.006, 5).mat('leaf', 5); s.color(tone(col, 0.9)).tube([[e * 0.033, 0.045, -0.03], [e * 0.05, 0.022, -0.036], [e * 0.046, 0.004, -0.05], [e * 0.05, 0.003, -0.066]], [0.012, 0.009, 0.007, 0.006], 5); } }, 0), part(q, (s) => s.mat('plain').color(b).ball(0, 0.036, -0.045, 0.026, 0.016, 0.018, 7), -1), part(q, (s) => { s.mat('leaf', 5).color(tone(col, 0.94)); for (const e of [-1, 1]) s.tube([[e * 0.03, 0.03, 0.04], [e * 0.062, 0.042, 0.01], [e * 0.056, 0.014, 0.05], [e * 0.06, 0.004, 0.02], [e * 0.072, 0.003, -0.004]], [0.014, 0.018, 0.01, 0.007, 0.007], 6); }, 1)]; },
  koi: (q, R, col) => { const w = 0xf4ece0, k = R.range(0, 9), pt = (i: number, j: number) => (Math.sin(i * 1.9 + k) + Math.sin(j * 1.3 + k * 2) > 0.35 ? (R.chance(0.12) ? 0x2a2228 : col) : w); return [part(q, (s) => { s.mat('plain').tube([[0, 0, -0.26], [0, 0.004, -0.2], [0, 0.006, -0.08], [0, 0.004, 0.06], [0, 0, 0.18], [0, 0, 0.27]], [[0.02, 0.018], [0.05, 0.045], [0.068, 0.066], [0.056, 0.056], [0.03, 0.034], [0.012, 0.022]], 9, { up: [0, 1, 0], col: pt }); const fin = mixHex(col, w, 0.55); s.color(fin).patch((u, v) => [0, (u - 0.5) * (0.05 + v * 0.15), 0.25 + v * 0.13 - Math.abs(u - 0.5) * -0.08 * v], 4, 2, { thick: 0.003 }).patch((u, v) => [0, 0.055 + v * 0.045 * (1 - u * 0.6), -0.08 + u * 0.15 + v * 0.03], 3, 1, { thick: 0.003 }); for (const e of [-1, 1]) s.patch((u, v) => [e * (0.05 + v * 0.085), -0.02 - v * 0.02, -0.12 + u * 0.05 + v * 0.055], 2, 2, { flip: e > 0, thick: 0.003 }); s.color(0x120f14); for (const e of [-1, 1]) s.ball(e * 0.038, 0.014, -0.215, 0.007, 0.007, 0.007, 5); }, 0)]; },
  crab: (q, R, col) => { const P: Part[] = [part(q, (s) => { s.mat('coral', 3).color(col).ball(0, 0.05, 0, 0.066, 0.03, 0.05, 11, { paint: (p) => (p[1] < 0.042 ? mixHex(col, 0xf2dcb8, 0.65) : Math.sin(p[0] * 90) * Math.sin(p[2] * 110) > 0.6 ? tone(col, 1.25) : col), shape: (a) => 1 + 0.06 * Math.cos(a * 2) }); s.mat('plain'); for (const e of [-1, 1]) s.color(tone(col, 0.9)).tube([[e * 0.02, 0.065, -0.042], [e * 0.022, 0.09, -0.05]], [0.005, 0.004], 4).color(0x141018).ball(e * 0.022, 0.095, -0.051, 0.009, 0.009, 0.009, 6); }, 0)]; for (const e of [-1, 1]) { for (let i = 0; i < 4; i++) { const z = -0.022 + i * 0.022; P.push(part(q, (s) => s.mat('plain').color(tone(col, 0.88)).tube([[e * 0.05, 0.045, z * 0.8], [e * 0.1, 0.068, z * 1.5], [e * 0.128, 0.002, z * 2]], [0.008, 0.007, 0.003], 4), i + 1 + (e > 0 ? 0 : 1.3))); } P.push(part(q, (s) => { s.mat('coral', 3).color(tone(col, 1.08)).tube([[e * 0.05, 0.05, -0.035], [e * 0.088, 0.058, -0.07], [e * 0.066, 0.056, -0.1]], [0.01, 0.012, 0.014], 6).ball(e * 0.056, 0.057, -0.118, 0.019, 0.017, 0.028, 7).ball(e * 0.036, 0.057, -0.13, 0.008, 0.01, 0.022, 5); }, 9.5 + e)); } return P; },
};
const COLS: Record<LifeK, number[]> = { butterfly: [0x3f86d8, 0xe8922e, 0xf2e39a, 0xb85ac0], bird: [0x4a86b8, 0xc8563a, 0x6f9a4a, 0xd9a83c], lizard: [0x6f9a3c, 0x3f8f86, 0xa8823c], frog: [0x5fa03a, 0x3f9070, 0xc07a30], koi: [0xf0501c, 0xf0901c, 0xe03428], crab: [0xc4503a, 0xd07a3c, 0x8a5a78] };
export function life(s: Stuff, p: Pieces['life']) {
  const R = new Rng(seedOf(p)), n = Math.max(1, Math.round((p.n ?? 4) * (s.tier ? 1 : 0.5))), q = s.tier > 1 ? 0.8 : 0.5, k = KIND[p.k], flock = p.k === 'bird' ? s.flock(p) : 0; for (let i = 0; i < n; i++) {
    const a = R.range(0, TAU), d = p.k === 'bird' ? p.r * Math.sqrt(R.next()) : 0, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, own = p.y !== undefined && p.k !== 'bird', y = p.k === 'koi' ? p.y! : own ? p.y! : Math.max(s.ground(x, z), p.y ?? -99), e = 0.5, sx = own && p.k !== 'butterfly' && Math.abs(p.y! - s.ground(x, z)) < 0.3 ? (s.ground(x + e, z) - s.ground(x - e, z)) / (2 * e) : 0, sz = sx || own ? (own && Math.abs(p.y! - s.ground(x, z)) < 0.3 ? (s.ground(x, z + e) - s.ground(x, z - e)) / (2 * e) : 0) : 0, col = p.col ?? R.pick(COLS[p.k]), S = R.range(0.85, 1.2) * (p.k === 'butterfly' ? 1.15 : p.k === 'frog' ? 1.35 : p.k === 'koi' ? 1.05 : p.k === 'crab' ? 1.15 : 1.15), sd = R.next();
    for (const [g, pt] of MAKE[p.k](q, R, mixHex(col, tone(col, R.range(0.7, 1.3)), 0.7))) { const G = g.build(); tag(G, 'la', 4, () => [x, y, z, sd]); tag(G, 'lb', 4, () => [k, p.r, S, pt]); tag(G, 'lc', 4, () => [p.k === 'koi' ? clamp(y - s.ground(p.x, p.z) - 0.12, 0.01, 0.34) : sx, sz, flock, 0]); s.geo('life', G); }
  }
}
