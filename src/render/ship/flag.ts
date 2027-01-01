import * as THREE from 'three';
import { Forge, V } from './forge';
import { makeMat } from '../materials';
import { mastAt, yardTip } from './rig';
import type { Yard } from './kit';
import type { Paint } from '../shipModel';

/** Height of the flagstaff over the mast head, as in rig.ts. */
const STAFF = 2.35;
/** Dark cloth for the flag at the top: smoke black, wine, deep sea, old brown. */
const DARKS = [0x26242c, 0x3a1f24, 0x1e2c33, 0x33271f], STREAMERS = [0x8f3326, 0xb98a3a, 0x3c5a56, 0xa89a78];
/** The flag with the emblem, and a few narrow streamers. ext = (foot of the cloth on its pole, mast whose yard it hangs from or -1), ext2 = (along, across, length, 1 = the flag). */
export function colours(y: Yard, p: Paint) {
  const { s, rich, seed } = y, g = new Forge(2), X = rich ? 20 : 7; g.mat('cloth'); void p;
  const strip = (pole: V, yard: number, len: number, h0: number, h1: number, tail: number, hex: number, kind: number, ny = 4) => { g.color(hex); g.sheet(X, ny, (i, j, o) => { const t = i / X, h = (h0 + (h1 - h0) * t) * (j / ny - 0.5), cut = tail * (1 - Math.abs(j / ny - 0.5) * 2); g.x4 = [pole[0], pole[1], pole[2], yard]; g.y4 = [t * (len - cut), h, len, kind]; o[0] = pole[0] + t * len; o[1] = pole[1] + h; o[2] = pole[2]; o[3] = t * len; o[4] = h; }); };
  const main = DARKS[Math.floor(seed[0] * 3.999)], k = Math.floor(seed[1] * 3.999); s.masts.forEach((m, i) => { const last = i === s.masts.length - 1, zt = mastAt(s, i, m.h) + 0.17, yy = yardTip(m), zy = mastAt(s, i, yy) - m.z; if (last) strip([0, m.h + STAFF - 0.78, zt], -1, 3.3, 1.55, 1.35, 0.9, main, 1, rich ? 6 : 4); else strip([0, m.h + STAFF - 0.35, zt], -1, 4.2, 0.5, 0.14, 0, STREAMERS[k], 0.6); strip([m.w * (0.4 + 0.19 * Math.sin(Math.PI * 0.12)) + 0.1, yy, m.z - 0.3 + zy], m.z + zy, 2.9 - i * 0.6, 0.3, 0.1, 0, STREAMERS[(k + 1 + i) % 4], 0.5); }); return g.done(false);
}
/** Cloth that has seen weather: it flies like a flag, but it hangs heavier, its end is in rags, there are holes, a patch and bleached folds. */
export const ragMat = (u: Record<string, { value: unknown }>, ghost: boolean) => makeMat('base', {
  side: THREE.DoubleSide, trans: 0.55, uniforms: u, vhead: 'attribute vec4 ext,ext2; uniform vec4 uFlag; uniform vec4 uTrim; varying vec4 vFl;',
  vert: /* glsl */ `
  { vec3 pole=ext.xyz; if(ext.w>-.5){ float a=uTrim.x; vec2 q=pole.xz-vec2(0.,ext.w); float cs=cos(a),sn=sin(a); pole.xz=vec2(q.x*cs+q.y*sn,-q.x*sn+q.y*cs)+vec2(0.,ext.w); }
    float s=ext2.x,h=ext2.y,L=ext2.z,wg=ext2.w; float str=uFlag.y; vec2 dir=vec2(sin(uFlag.x),cos(uFlag.x)); vec2 nrm=vec2(dir.y,-dir.x); float fr=s/L; float w1=5.2/L*3.1; float ph=pole.x*1.7+pole.y*.9;
    float gr=smoothstep(0.,.55,fr)*(.35+.65*fr); float A=L*.085*gr*(.55+.45*str);
    // the rags at the end whip about on their own
    float a1=s*w1-t*5.1+ph+h*.9, a2=s*w1*1.9-t*8.3+ph*1.3-h*3.1*fr, a3=s*w1*.55-t*2.6+ph;
    float o=A*(sin(a1)*.62+sin(a2)*.3+sin(a3)*.5); float dn_=A*(cos(a1)*w1*.62+cos(a2)*w1*1.9*.3+cos(a3)*w1*.55*.5);
    float lift=sin(a3+.9)*A*.35; float drop=s*fr*(1.-str*.94)*(.6+wg*.3); float back=1.-.28*(1.-str)*fr;
    p=pole+vec3(dir.x*s*back+nrm.x*o,h+lift-drop,dir.y*s*back+nrm.y*o); n=normalize(vec3(nrm.x-dir.x*dn_,.25*cos(a2)*gr,nrm.y-dir.y*dn_)); vFl=vec4(fr,h,wg,s); }`,
  fhead: 'varying vec4 vFl; uniform sampler2D uEmb; uniform vec4 uSeed;',
  cut: /* glsl */ `{ vec2 q=vec2(vFl.w,vFl.y); float big=step(.9,vFl.z),sd=uSeed.w*7.; float e=texture2D(uNoise,vec2(q.y*(big>.5?.55:1.6)+sd,vFl.w*.09+sd)).g, f=texture2D(uNoise,vec2(q.y*2.3+sd,vFl.w*.16)).g;
    if(vFl.x>1.-(e*.5+f*.28-.2)*(big>.5?.9:.6)) discard; // rags
    float hole=texture2D(uNoise,q*vec2(.37,.43)+sd).g+.05*f; if(hole<${ghost ? '.34' : '.3'}+.07*vFl.x&&vFl.x>.08) discard; }`,
  frag: /* glsl */ `em=vec3(0.); { vec2 q=vec2(vFl.w,vFl.y); float sd=uSeed.w*7.,big=step(.9,vFl.z); float a=texture2D(uNoise,q*vec2(.21,.3)+sd).g,b=texture2D(uNoise,q*vec2(.9,1.3)+sd).g;
    alb*=.62+.8*a; alb=mix(alb,alb*1.5+vec3(.045,.038,.03),smoothstep(.5,.7,b*.5+a*.5)*.55); // sun and salt
    if(big>.5){ vec2 c=vec2(2.15+uSeed.y*.35,(uSeed.z-.5)*.7); vec2 d=abs(mat2(.97,.24,-.24,.97)*(q-c)); float w=.2+.07*uSeed.x; float in1=step(max(d.x,d.y),w); alb=mix(alb,vec3(.2,.13,.075)*(.6+.8*b),in1); float ed=max(d.x,d.y),al=d.x>d.y?d.y:d.x; alb=mix(alb,vec3(.62,.54,.4),step(abs(ed-w),.022)*step(.45,fract(al*14.))); 
      float e=texture2D(uEmb,clamp((q-vec2(1.05,0.))/1.16+.5,0.,1.)).r; alb=mix(alb,vec3(.82,.74,.56)*(.62+.6*a),smoothstep(.35,.65,e)*smoothstep(.34,.43,b*.6+a*.4)); // painted by hand, and flaking
      alb*=1.-.3*smoothstep(.1,.0,q.x); }
    float ed2=texture2D(uNoise,vec2(q.y*(big>.5?.55:1.6)+sd,vFl.w*.09+sd)).g*.5-.06; alb*=1.-.35*smoothstep(1.-ed2-.12,1.-ed2,vFl.x); ao=.9; }`,
});
