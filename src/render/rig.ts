import * as THREE from 'three';
import type { V3 } from './sculpt';
import { makeMat } from './materials';

/** The skeleton shared by sailors and drifters. Left is -X, everybody faces -Z. */
export const B = {
  hips: 0, waist: 1, chest: 2, head: 3, uarmL: 4, farmL: 5, handL: 6, uarmR: 7, farmR: 8, handR: 9, thighL: 10, shinL: 11, footL: 12, thighR: 13, shinR: 14, footR: 15,
  /** springy bits: coat tails, hat feather or pony tail, beard or scarf, whatever hangs from the belt (the lantern of a drifter) */
  tailL: 16, tailR: 17, plume: 18, beard: 19, swing: 20,
  /** face */ jaw: 21, brow: 22, lid: 23, eyeL: 24, eyeR: 25, /** four fingers, turning at the knuckles */ fingL: 26, fingR: 27,
  /** half the twist between forearm and hand, so that the wrist does not wring like a cloth (baked people only) */ twistL: 28, twistR: 29,
} as const;
export const NB = 30;
export type Side = -1 | 1;
export const arm = (s: Side) => (s < 0 ? { u: B.uarmL, f: B.farmL, h: B.handL, g: B.fingL } : { u: B.uarmR, f: B.farmR, h: B.handR, g: B.fingR });
export const leg = (s: Side) => (s < 0 ? { t: B.thighL, s: B.shinL, f: B.footL } : { t: B.thighR, s: B.shinR, f: B.footR });

/** Where the joints sit in the modelling pose: standing straight, arms hanging down, feet on y = 0. */
export interface Joints { hips: V3; waist: V3; chest: V3; head: V3; sho: V3; elb: V3; wri: V3; thi: V3; kne: V3; ank: V3; tail: V3; plume: V3; beard: V3; swing: V3; jaw: V3; brow: V3; eye: V3; knu: V3; /** ball of the foot */ toe: number; heel: number; /** how far the upper lid turns to close the eye, radians */ blink: number; }
export const joints = (o: Partial<Joints> = {}): Joints => ({
  hips: [0, 0.88, 0], waist: [0, 0.99, 0.01], chest: [0, 1.14, 0.012], head: [0, 1.41, 0.008], sho: [0.2, 1.322, 0.01], elb: [0.2, 1.06, 0.01], wri: [0.2, 0.83, 0.01], thi: [0.092, 0.86, 0], kne: [0.092, 0.475, 0], ank: [0.092, 0.105, 0.01],
  tail: [0.08, 0.95, 0.1], plume: [0, 1.6, 0.15], beard: [0, 1.42, -0.13], swing: [0.14, 0.94, -0.06], jaw: [0, 1.52, -0.02], brow: [0, 1.63, -0.14], eye: [0.057, 1.585, -0.118], knu: [0.2, 0.737, 0.01], toe: -0.1, heel: 0.06, blink: 1.08, ...o,
});
/** A finished body: geometry for near and far, and its skeleton. */
export interface Figure { near: () => THREE.BufferGeometry; far: () => THREE.BufferGeometry; j: Joints; /** what the loose parts hang from */ swingOn?: 'hips' | 'chest'; beardOn?: 'jaw' | 'chest'; /** the plume stands up instead of hanging down */ plumeUp?: boolean; }

/**
 * The material of everything that moves with a skeleton: two bones per corner, plus finishes the plain surface does
 * not have: warm light bleeding through skin, a sheen on hair, wet eyes, woven stripes, dots and knitting.
 * Values in `skin.w` come from FINISH in sculpt.ts.
 */
export function figureMat(bones: THREE.Matrix4[], tint: { value: THREE.Color }) {
  return makeMat('base', {
    defs: { TINT: '1', NB: String(bones.length) }, uniforms: { uB: { value: bones }, uTint: tint },
    vhead: 'uniform mat4 uB[NB]; attribute vec4 skin; varying float vK;',
    vert: 'mat4 b=uB[int(skin.x+.5)]; if(skin.z>.5) b=b*(1.-skin.z/255.)+uB[int(skin.y+.5)]*(skin.z/255.); p=(b*vec4(p,1.)).xyz; n=normalize(mat3(b)*n); vK=skin.w;',
    fhead: 'varying float vK;',
    frag: FINISH_FRAG,
  });
}
export const FINISH_FRAG = /* glsl */ `
  float fk=floor(vK+.5); { vec3 V=normalize(uCam-vW);
  if(fk>.5&&fk<1.5){ alb*=vec3(.88,.84,.93); float nl=dot(gn,uSunDir); em+=alb*vec3(.42,.17,.1)*uSunCol*smoothstep(-.45,.05,nl)*smoothstep(.5,.0,nl)*.26; em+=alb*uAmbSky*.05; gloss=.14; float f=1.-max(dot(gn,V),0.); alb*=1.+f*f*vec3(.22,.06,.02); }
  else if(fk>1.5&&fk<2.5){ vec3 R=normalize(n+vec3(0.,.35,0.)); float h=max(dot(R,normalize(V+uSunDir)),0.),q=texture2D(uNoise,vec2(vT.x*.7,vT.y*9.)).g; alb*=.52+.9*q*q+.25*q; em+=alb*uSunCol*pow(h,22.)*.3*q; gloss=.1; }
  else if(fk>2.5&&fk<3.5) gloss=.5;
  else if(fk>3.5&&fk<4.5) {}
  else { // creases: cloth hangs in soft folds, leather wrinkles and wears
    bool lea=fk>8.5; if(lea||vT.z>10.5&&vT.z<11.5||fk>7.5){ vec2 q=vT.z>10.5?vT.xy*.111:vT.xy; float h=lea?texture2D(uNoise,q*vec2(5.,9.)).g:.5+.26*sin(q.x*17.+2.2*sin(q.y*13.+q.x*5.))+.24*sin(q.y*31.+2.6*sin(q.x*15.+1.7)-q.x*9.);
      vec3 a=dFdx(vW),b=dFdy(vW),r1=cross(b,gn),r2=cross(gn,a); float d=dot(a,r1); n=normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*(lea?.006:.0055)); alb*=lea?.72+.5*h:.86+.24*h; if(lea) gloss=.34; }
    if(fk>4.5&&fk<5.5) alb=mix(alb,vec3(.03,.065,.15),smoothstep(.06,-.06,abs(fract(vT.y*2.13)-.5)-.24));
    else if(fk>5.5&&fk<6.5) alb=mix(alb,vec3(.42,.05,.035),smoothstep(.06,-.06,abs(fract(vT.y*2.13)-.5)-.24));
    else if(fk>6.5&&fk<7.5){ vec2 e=vT.xy*2.35; e.x+=.5*mod(floor(e.y),2.); alb=mix(alb,vec3(.86,.78,.6),smoothstep(.27,.2,length(fract(e)-.5))); }
    else if(fk>7.5&&fk<8.5){ vec2 e=vT.xy*vec2(26.,34.); float k=abs(fract(e.x)-.5)*2.,w=sin((e.y+k*.9)*6.2832)*.5+.5; alb*=.72+.4*w*(1.-k*k*.6); } } }`;
