import * as THREE from 'three';
import { makeMat } from '../materials';
import { B } from '../bones';
import { PAGES } from './pages';

/**
 * The surface of baked people. One material draws skin, eyes, hair, cloth, leather and metal in a single go:
 * each corner names four colours of the wearer's palette, and the paint page says how much of each is at a pixel.
 * Every palette colour also carries what it is made of (see FEEL).
 */
export const PALETTE = ['skin', 'blush', 'hair', 'white', 'iris', 'dark', 'shirt', 'main', 'lining', 'trim', 'metal', 'leather', 'leather2', 'pants', 'boots', 'sash', 'thread', 'extra1', 'extra2', 'glow', 'mole', 'hat', 'hat2', 'vest', 'vest2', 'rope', 'stocking', 'ink',
  // the Reefborn (src/render/mer)
  'scale', 'belly', 'dapple', 'fin', 'rim', 'hair2', 'pearl', 'coral', 'kelp', 'kelp2', 'cord', 'nacre', 'gold', 'silk', 'net', 'knit', 'knit2', 'shell'] as const;
export type Tint = (typeof PALETTE)[number];
export const SLOT: Record<string, number> = Object.fromEntries(PALETTE.map((n, i) => [n, i]));
/** What a colour is made of: shine, metal, fuzz of cloth, and flesh (1 = skin that light bleeds through, -1 = hair). */
export const FEEL = { skin: [0.34, 0, 0, 1], hair: [0.3, 0, 0, -1], cloth: [0.06, 0, 1, 0], silk: [0.4, 0, 0.5, 0], leather: [0.42, 0, 0.05, 0], waxed: [0.3, 0, 0.25, 0], metal: [0.62, 1, 0, 0], /** small metal things: a plain mirror would only show them black and white */ brass: [0.46, 0.4, 0, 0], shell: [0.6, 0, 0, 0.3], straw: [0.22, 0, 0.35, 0], dull: [0.1, 0, 0, 0],
  /* shimmering: the third number below 0 says how strongly (only understood by src/render/mer/surface.ts) */ scale: [0.5, 0, -1, 0], nacre: [0.46, 0, -0.8, 0], fin: [0.4, 0, -0.6, 0], sheen: [0.45, 0, -0.35, 0] } as const;
export type Feel = keyof typeof FEEL;
export interface Dye { c: THREE.Color; feel: Feel; /** light it gives off */ glow?: number; }

const HEAD_V = /* glsl */ `
uniform mat4 uB[NB]; uniform vec4 uFace,uFace2; uniform float uLayer[16]; attribute vec4 tang,slot,info,skin,shapA,shapB,shapC,shapD; varying vec4 vTg; varying vec2 vUv; flat varying vec4 vSl; varying vec4 vIn; varying vec3 vHd; vec3 tgo;`;
const VERT = /* glsl */ `
  c4=vec4(1.,1.,1.,0.); float fside=clamp(p.x*40.,-1.,1.); vec3 mvA=shapA.xyz*uFace.x*(1.+uFace2.y*fside),mvC=shapC.xyz*uFace.w; p+=(mvA+shapB.xyz*uFace.y*(1.+uFace2.z*fside)+mvC+shapD.xyz*uFace2.x)*.03175; vHd=vec3(shapA.w,shapB.w,shapC.w)*step(.5,shapD.w); float wb=skin.z/255.;
  #ifdef DRIFT
  if(uWreck.x>.5) wb=step(.5,wb); vPc=uPc[int((wb>.5?skin.y:skin.x)+.5)]; fPc=vPc;
  #endif
  mat4 b=uB[int(skin.x+.5)]; if(wb>.002) b=b*(1.-wb)+uB[int(skin.y+.5)]*wb;
  p=(b*vec4(p,1.)).xyz; mat3 b3=mat3(b); n=normalize(b3*n); tgo=b3*tang.xyz; vUv=uv; vSl=slot; vIn=vec4(uLayer[int(info.x+.5)],info.y,info.z/255.,1.+min(1.3,length(mvA*max(sign(uFace.x),0.))*1.7+length(mvC)*3.2+length(shapB.xyz*uFace.y)*2.)*step(.5,shapD.w)*(1.-.8*clamp(uFace2.x,0.,1.))); /* skin that is pushed together folds deeper, blown up it is smooth */
  #ifndef HI
  tint*=info.y<.5?.35+.65*info.z/255.:1.;
  #endif`;
const WVERT = 'vTg=vec4(normalize(mat3(M)*tgo),tang.w);';

const HEAD_F = /* glsl */ `
uniform highp sampler2DArray uRelief,uPaint; uniform float uLayer[16]; uniform vec4 uPal[NPAL],uMat[NPAL]; uniform vec4 uFace,uFace2; varying vec4 vTg; varying vec2 vUv; flat varying vec4 vSl; varying vec4 vIn; varying vec3 vHd; uniform vec4 uInkR[2],uInkC[2],uInkX[2],uInkY[2],uInkN[2];
vec4 feel; vec4 mixW; float eyeK; vec3 strand; /* as painted: gloss, shade */ vec2 raw=vec2(.5,1.);
/** Iris, pupil and white of an eye, seen through a clear dome. */
vec3 eyeball(vec2 e,vec3 v,vec3 iris,vec3 white,out float wet){
  vec2 q=e; float r0=length(e); if(r0<.56) q-=v.xy/max(v.z,.35)*.2*(1.-r0*r0*3.1); float r=length(q)*2.3,a=atan(q.y,q.x); // look into the depth of the iris
  float fib=texture2D(uNoise,vec2(a*.95,r*.16)).g*.6+texture2D(uNoise,vec2(a*2.1+.3,r*.1)).g*.4, pup=.41+.1*uNight;
  vec3 i=iris*(.45+1.5*fib*fib*1.6)*(.75+.75*smoothstep(.35,-.9,q.y*2.3))+iris.grb*.25*smoothstep(.62,.4,r)*fib; i*=smoothstep(1.02,.8,r)*.92+.08; i*=smoothstep(pup-.03,pup+.05,r);
  float vein=texture2D(uNoise,e*vec2(1.1,2.6)+.2).r*smoothstep(.55,1.,abs(e.x)); vec3 w=white*(1.-.3*smoothstep(.3,.95,length(e)))*mix(vec3(1.),vec3(1.,.72,.62),smoothstep(.45,1.,abs(e.x))*.55+vein*.35); wet=1.; return mix(i,w,smoothstep(.96,1.06,r)); }
/** Light on people. Like shade() for everything else, plus soft skin, hair, cloth fuzz, polished metal and lamps that glint. */
vec3 person(vec3 wp,vec3 n,vec3 gn,vec3 alb,float wetness,float ao,float red){
  vec3 V=normalize(uCam-wp); float gl=clamp(feel.x+wetness,0.,1.),metal=feel.y,fuzz=feel.z,flesh=max(feel.w,0.),hair=smoothstep(-.35,-.8,feel.w),glint=smoothstep(.06,.33,feel.x); float nv=max(dot(n,V),.06+.16*flesh),fr=1.-nv; fr*=fr; // never quite edge-on: dents would mirror the sky
 
  float ga=dot(gn,uSunDir),sl=mix(smoothstep(-.2,.35,ga),1.,smoothstep(.05,.35,ga))*mix(1.,sunLit(wp,gn),smoothstep(.06,.36,ga)),sh=cloudLit(wp.xz)*sl; vec3 sun=uSunCol*sh*1.32; vec3 nn=mix(gn,n,.72); vec3 amb=mix(uAmbGnd,uAmbSky,nn.y*.5+.5)*1.06;
  if(wp.y<SEA&&dry<.5){ float d=min(SEA-wp.y,30.); vec3 wa=exp(-d*vec3(.068,.027,.021)); float cf=exp(-d*.06)*smoothstep(0.,1.2,d)*max(gn.y*.75+.35,0.); sun*=wa*(.70+cf*caustic(wp)*1.9); amb=amb*mix(wa,vec3(1.),.15)*vec3(.92,1.06,1.16)+uSunCol*wa*vec3(.10,.105,.10)*(1.-.5*n.y); }
  float nl=dot(n,uSunDir),ng=dot(gn,uSunDir); vec3 wr=vec3(.135,.06,.04)*flesh+.04*fuzz; vec3 soft=mix(vec3(nl),vec3(mix(nl,ng,.65),mix(nl,ng,.35),mix(nl,ng,.2)),flesh); vec3 dif=clamp((soft+wr)/(1.+wr),0.,1.); dif.r=min(dif.r,dif.g*1.2+.06); /* blood shows at the edge of a shadow, but never as a red stripe */
  vec3 aoc=mix(vec3(ao),pow(vec3(ao),vec3(.86,1.,1.05)),flesh); vec3 l=amb*aoc+sun*dif*mix(aoc,vec3(1.),.5)+vec3(uFlash); l+=(uAmbSky+uAmbGnd)*(.1+.28*flesh)*max(dot(n,V),0.)*ao; // a little light from where we look, so that faces against the sun can be read
  l+=sun*vec3(1.,.28,.12)*flesh*red*.55*pow(clamp(dot(-V,uSunDir)*.5+.5,0.,1.),3.)*clamp(.6-ng,0.,1.); // ears and nostrils glow against the sun
  // shine: two lobes on skin, one elsewhere; along the strands on hair
  vec3 f0=mix(vec3(.045),alb,metal),sp=vec3(0.); float e=exp2(1.5+gl*gl*8.5); vec3 H=normalize(V+uSunDir); float nh=max(dot(n,H),0.),fh=pow(1.-max(dot(V,H),0.),5.); vec3 F=f0+(1.-f0)*fh;
  float s=pow(nh,e)*(e+4.)*.055; if(flesh>.3) s=s*.55+pow(nh,9.)*.32; sp+=sun*F*s*smoothstep(-.02,.12,ng)*(1.-hair);
  vec3 R=reflect(-V,n); vec3 env=mix(uAmbGnd*.8,skyAt(vec3(R.x,abs(R.y),R.z)),smoothstep(-.25,.2,R.y)); env=mix(env,vec3(dot(env,vec3(.35,.5,.15))),.35+.35*metal); /* or brass is green and leather blue under a clear sky */ sp+=env*(f0+(max(vec3(gl),f0)-f0)*fr*fr)*mix(.25,1.,gl)*ao*mix(1.,1.3,metal)*(1.-hair);
  if(hair>.01){ vec3 S=normalize(strand-n*dot(strand,n)*.6); float t1=dot(normalize(S+n*.14),H),t2=dot(normalize(S-n*.12),H); float a=pow(max(1.-t1*t1,0.),48.),b2=pow(max(1.-t2*t2,0.),11.); sp+=hair*glint*sun*(a*.035+(b2*.85+a*.9)*alb)*smoothstep(-.2,.3,ng)*ao; vec3 Hs=normalize(V+vec3(0.,1.,0.)); float t3=dot(S,Hs); sp+=hair*glint*uAmbSky*(alb*.8+.006)*pow(max(1.-t3*t3,0.),14.)*ao; l*=mix(1.,.9+.25*pow(1.-abs(dot(S,V)),2.),hair); }
  for(int i=0;i<NL;i++){ vec3 d=uLp[i].xyz-wp; float q=dot(d,d),r=uLp[i].w,at=clamp(1.-q/(r*r),0.,1.); if(at>0.){ at*=at; vec3 L=d/sqrt(q+.01); float k=dot(n,L); vec3 kk=clamp((vec3(k)+wr*1.4+.16)/(1.16+wr*1.4),0.,1.); l+=uLc[i]*at*kk*1.05*mix(aoc,vec3(1.),.35); float h=max(dot(n,normalize(V+L)),0.); sp+=uLc[i]*at*(f0+.02)*(pow(h,e*.6)*(e+4.)*.03+metal*(pow(h,5.)*.7+.08))*(1.-hair)*step(0.,k); } }
  l+=uAmbSky*fr*fr*.4*ao; vec3 c=alb*(1.-metal)*l+sp; c+=fuzz*fr*mix(alb,vec3(dot(alb,vec3(.33)))+.08,.4)*(amb*.55+sun*(.18+.5*clamp(nl+.4,0.,1.)))*ao; return c; }
/** Eyes: always wet, always a spark in them. */
vec3 eyeLit(vec3 wp,vec3 n,vec3 gn,vec3 alb,float ao){
  vec3 V=normalize(uCam-wp); float sh=cloudLit(wp.xz)*sunLit(wp,gn); vec3 sun=uSunCol*sh; float nl=dot(n,uSunDir); vec3 l=mix(uAmbGnd,uAmbSky,n.y*.3+.6)*.9*ao+sun*clamp(nl*.8+.2,0.,1.)*ao+uFlash; l+=lampsAt(wp,n)*.9*ao;
  vec3 R=reflect(-V,n); float fr=1.-max(dot(n,V),0.); fr*=fr; fr*=fr; vec3 c=alb*l+skyAt(vec3(R.x,abs(R.y),R.z))*(.035+.5*fr)*ao*smoothstep(-.3,.25,R.y); c+=sun*pow(max(dot(n,normalize(V+uSunDir)),0.),420.)*9.;
  vec3 K=normalize(vec3(uSunDir.x,0.,uSunDir.z)*.7+V*.9+vec3(0.,.75,0.)); c+=(uAmbSky*1.5+uSunCol*.25)*smoothstep(.965,.985,dot(R,K)); // the bright sky, mirrored as a window
  for(int i=0;i<NL;i++){ vec3 d=uLp[i].xyz-wp; float q=dot(d,d),r=uLp[i].w,at=clamp(1.-q/(r*r),0.,1.); if(at>0.) c+=uLc[i]*at*at*pow(max(dot(n,normalize(V+d/sqrt(q+.01))),0.),220.)*2.5; } return c; }`;

const FRAG = /* glsl */ `
  eyeK=step(.5,vIn.y)*step(vIn.y,1.5); float red=0.; {
  vec3 pg=vec3(vUv,vIn.x); vec3 T=normalize(vTg.xyz-gn*dot(gn,vTg.xyz)),B=cross(gn,T)*vTg.w; ivec4 sl=ivec4(vSl+.5);
  if(eyeK>.5){ vec2 e=vUv*2.-1.; vec3 V=normalize(uCam-vW); float wet; alb=eyeball(e,vec3(dot(V,T),dot(V,B),dot(V,gn)),uPal[sl.y].rgb,uPal[sl.x].rgb,wet); ao=vIn.z*(1.-.5*smoothstep(-.12,.62,e.y+.16*e.x*e.x)); n=gn; }
  else {
    vec4 pt=texture(uPaint,pg),rl=texture(uRelief,pg); if(vIn.y<.5&&uMat[sl.x].w==0.){ /* cloth and leather: closer than the picture is fine, stripes and piping keep a clean edge */ vec2 tx=vUv*vec2(textureSize(uPaint,0).xy); float k=clamp(.55/max(length(fwidth(tx)),.05),1.,5.); pt.rgb=clamp((pt.rgb-.5)*k+.5,0.,1.); } mixW=vec4(max(0.,1.-pt.r-pt.g-pt.b),pt.rgb); mixW/=dot(mixW,vec4(1.)); float sd=pt.a*2.; raw=vec2(rl.a,sd);
    vec4 c0=uPal[sl.x],c1=uPal[sl.y],c2=uPal[sl.z],c3=uPal[sl.w]; vec3 base=c0.rgb*mixW.x+c1.rgb*mixW.y+c2.rgb*mixW.z+c3.rgb*mixW.w; float gw=dot(vec4(c0.a,c1.a,c2.a,c3.a),mixW); feel=uMat[sl.x]*mixW.x+uMat[sl.y]*mixW.y+uMat[sl.z]*mixW.z+uMat[sl.w]*mixW.w; red=mixW.y*step(.5,uMat[sl.y].w);
    vec2 g=(rl.rg*2.-1.)*(feel.w<-.4?.8:vIn.w); rl.b=1.-(1.-rl.b)*mix(1.,vIn.w,.8); feel.x=clamp(feel.x*(.55+1.1*rl.a)+.25*(rl.a-.4)*(feel.x>.2?1.:.4),0.02,1.);
    #ifdef SOFT
    if(feel.z>.4){ vec2 q=vUv*52.; vec4 w=textureGrad(uSurf,vec3(q,11.),dFdx(q),dFdy(q)); g+=(w.ba-.5)*.18*feel.z; sd*=1.+(w.g-.5)*.16*feel.z; } else if(feel.w>.4||feel.x>.25&&feel.y<.5){ vec2 q=vUv*(feel.w>.4?17.:9.); vec4 w=texture2D(uNoise,q); g+=(w.ba-.5)*(feel.w>.4?.17:.3); sd*=.97+.06*w.g; }
    #endif
    n=normalize(T*g.x+B*g.y+gn*sqrt(max(.04,1.-dot(g,g)))); ao=mix(1.,rl.b,.85)*mix(1.,vIn.z,.9); alb=base*sd; strand=T;
    if(uFace2.w>.5&&feel.w>-.4&&dot(vHd,vHd)>.001){ /* between the locks of a beard the skin is full of hair: see parts/beards.ts for the same lines */ vec3 h=vHd*vec3(1.,1.,-1.)*14.05; float ax=abs(h.x),nb=(texture2D(uNoise,vUv*9.).g-.5)*1.6,nf=clamp(.5+(texture2D(uNoise,vUv*23.).g-texture2D(uNoise,vUv*23.,3.).g)*6.,0.,1.),front=smoothstep(6.5,7.5,h.z),lo=smoothstep(-12.4,-11.2,h.y+nb),mo=smoothstep(.3,-.2,abs(h.y+5.3+.2*ax)-.4+nb*.5)*smoothstep(3.6,2.8,ax)*front,t=uFace2.w,k=mo;
      if(t<1.5) k=max(mo,smoothstep(.6,-.6,h.y+1.2+.78*(h.z-2.6)+.25*max(0.,5.-ax)*smoothstep(6.,8.,h.z)+nb*1.8)*smoothstep(.6,2.,h.z)*lo*(1.-smoothstep(3.9,3.1,ax)*smoothstep(-8.1,-7.3,h.y)*front)); else if(t<2.5) k=max(mo,smoothstep(3.,2.,ax+nb)*smoothstep(-7.3,-8.,h.y)*lo*smoothstep(4.,5.5,h.z)); else if(t<3.5) k=max(mo,smoothstep(.6,1.6,h.z)*smoothstep(5.6,4.8,h.z+nb)*smoothstep(1.8,1.,h.y)*smoothstep(-7.4,-6.,h.y-.25*h.z+nb)*step(4.,ax));
      k*=.7+.5*nf; alb=mix(alb,uPal[2].rgb*(.3+.6*nf),min(1.,k*.92)); feel.x*=1.-.6*k; }
    for(int i=0;i<2;i++) if(uInkC[i].w>=0.){ /* scars and tattoos lie on any face: a picture held against the head */ vec3 d=vHd-uInkC[i].xyz; vec2 q=vec2(dot(d,uInkX[i].xyz),dot(d,uInkY[i].xyz)),t=uInkR[i].xy+(q*.5+.5)*uInkR[i].zw; float k=1.-textureGrad(uRelief,vec3(t,uLayer[int(uInkC[i].w+.5)]),dFdx(t),dFdy(t)).b; k*=step(max(abs(q.x),abs(q.y)),.98)*step(abs(dot(d,uInkN[i].xyz)),1.)*step(.001,dot(vHd,vHd))*(1.-mixW.z*.6);
      if(uInkN[i].w>.5){ float seam=smoothstep(.55,.95,k),pale=smoothstep(.05,.5,k); alb=mix(alb,alb*vec3(1.2,.9,.87)+vec3(.065,.045,.04),pale*.9); alb*=mix(vec3(1.),vec3(.72,.42,.38),seam); ao*=1.-.5*seam; feel.x=mix(feel.x,.5,pale); } else { alb=mix(alb,alb*vec3(.2,.27,.3)+vec3(.006,.012,.016),k*.93); } } em=base*gw*(1.1+2.6*uNight);
    #ifdef TINT
    alb*=vC.rgb;
    #endif
  }
  if(!gl_FrontFacing&&vIn.y<2.5){ n=-gn; gn=-gn; red=0.; if(feel.w<-.4) ao*=.5; else { feel=vec4(.05,0.,.3,0.); if(sl.y==${SLOT.lining}){ alb=uPal[${SLOT.lining}].rgb*(.55+.45*ao); ao=.35+.4*vIn.z; } else ao=.2+.3*vIn.z; } } /* the inside of a coat is its lining; the inside of a cuff or an armhole is dark, so that no gap ever shows the sky */ }`;
const FLAT = /* glsl */ `
  { ivec4 sl=ivec4(vSl+.5); vec3 base; if(vIn.y>.5&&vIn.y<1.5){ float r=length(vUv*2.-1.); base=r<.2?vec3(.01):r<.5?uPal[sl.y].rgb:uPal[sl.x].rgb*.8; } else { vec4 pt=texture(uPaint,vec3(vUv,vIn.x)); raw=vec2(.5,pt.a*2.); base=(uPal[sl.x].rgb*max(0.,1.-pt.r-pt.g-pt.b)+uPal[sl.y].rgb*pt.r+uPal[sl.z].rgb*pt.g+uPal[sl.w].rgb*pt.b)*pt.a*2.; } if(!gl_FrontFacing&&sl.y==${SLOT.lining}&&vIn.y<.5) base=uPal[${SLOT.lining}].rgb*.6; else if(!gl_FrontFacing&&vIn.y<2.5) base*=.25; alb*=sqrt(base); }`;

/** Uniforms of one person: palette, and the face (smile -1..1, brows -1 angry .. 1 worried, lid, strain 0..1). */
export interface Skin { uPal: { value: THREE.Vector4[] }; uMat: { value: THREE.Vector4[] }; uFace: { value: THREE.Vector4 }; /** puffed cheeks, smile to one side, brows to one side */ uFace2: { value: THREE.Vector4 }; uInkR: V4; uInkC: V4; uInkX: V4; uInkY: V4; uInkN: V4; }
type V4 = { value: THREE.Vector4[] }; const two = (w = 0): V4 => ({ value: [new THREE.Vector4(0, 0, 0, w), new THREE.Vector4(0, 0, 0, w)] });
/** A scar or a tattoo on the head. `part`: a small sheet painted in the set; at, right, up: metres from between the eyes, +x = their right; half sizes in the lengths of right and up. */
export interface Ink { part: string; at: number[]; right: number[]; up: number[]; deep?: number; scar?: boolean; }
/** Puts up to two pictures on the skin; `where` tells on which page and in which corner (u0, v0, u1, v1) the sheet lies. */
export function ink(s: Skin, L: Ink[], where: (part: string) => { page: number; uv: number[] } | null) { for (let i = 0; i < 2; i++) { const k = L[i], w = k && where(k.part); s.uInkC.value[i].w = -1; if (!w) continue; const X = new THREE.Vector3(...(k.right as [number, number, number])), Y = new THREE.Vector3(...(k.up as [number, number, number])), N = X.clone().cross(Y).normalize().multiplyScalar(HEAD_UNIT / (k.deep ?? 0.05)), q = HEAD_UNIT; s.uInkR.value[i].set(w.uv[0], w.uv[1], w.uv[2] - w.uv[0], w.uv[3] - w.uv[1]); s.uInkC.value[i].set(k.at[0] / q, k.at[1] / q, k.at[2] / q, w.page); X.multiplyScalar(q / X.lengthSq()); Y.multiplyScalar(q / Y.lengthSq()); s.uInkX.value[i].set(X.x, X.y, X.z, 0); s.uInkY.value[i].set(Y.x, Y.y, Y.z, 0); s.uInkN.value[i].set(N.x, N.y, N.z, k.scar ? 1 : 0); } }
/** metres per 1.0 of the place on the head stored by assemble.ts (127 / 800) */ const HEAD_UNIT = 0.15875;
export const newSkin = (): Skin => ({ uPal: { value: PALETTE.map(() => new THREE.Vector4(0.5, 0.5, 0.5, 0)) }, uMat: { value: PALETTE.map(() => new THREE.Vector4(0.1, 0, 0, 0)) }, uFace: { value: new THREE.Vector4() }, uFace2: { value: new THREE.Vector4() }, uInkR: two(), uInkC: two(-1), uInkX: two(), uInkY: two(), uInkN: two() });
export function dye(s: Skin, d: Partial<Record<Tint, Dye>>) { for (const k of Object.keys(d) as Tint[]) { const q = d[k]!, i = SLOT[k]; s.uPal.value[i].set(q.c.r, q.c.g, q.c.b, q.glow ?? 0); s.uMat.value[i].set(...(FEEL[q.feel] as unknown as [number, number, number, number])); } }
/** GLSL that comes after that of sailors, for people with a surface of their own. */
export interface Ext { uniforms?: Record<string, { value: unknown }>; vhead?: string; vert?: string; fhead?: string; frag?: string; flat?: string; cut?: string; alpha?: string; defs?: Record<string, string>; wvert?: string; }
export function personMat(bones: THREE.Matrix4[], tint: { value: THREE.Color }, s: Skin, x: Ext = {}) { return makeMat('base', { side: THREE.DoubleSide, lined: true, defs: { TINT: '1', NB: String(bones.length), NPAL: String(PALETTE.length), ...x.defs }, uniforms: { uB: { value: bones }, uTint: tint, ...PAGES, ...s, ...x.uniforms } as never, vhead: HEAD_V + (x.vhead ?? ''), vert: VERT + (x.vert ?? ''), wvert: WVERT + (x.wvert ?? ''), fhead: HEAD_F + (x.fhead ?? ''), frag: FRAG + (x.frag ?? ''), flat: FLAT + (x.flat ?? ''), cut: x.cut, alpha: x.alpha, transparent: !!x.alpha, lit: '(eyeK>.5?eyeLit(vW,n,gn,alb,ao):person(vW,n,gn,alb,gloss,ao,red))' }); }
/**
 * Drifters have a lamp in the chest that lights them from inside, cloth that is torn right through (paint with shade 0),
 * cracks that open with every blow, and when they are beaten they come apart bone by bone (see wreck.ts).
 */
export interface Ember { /** light of the lantern */ uHeart: { value: THREE.Color }; /** x 1 = every piece for itself, y 0..1 dissolved, z 0..1 cracked */ uWreck: { value: THREE.Vector3 }; /** piece that each bone belongs to */ uPc: { value: number[] }; }
const DRIFT_V = /* glsl */ `uniform vec3 uWreck; uniform float uPc[NB]; varying vec3 vHt; varying float vPc; flat varying float fPc;`, DRIFT_W = `vHt=(M*uB[${B.swing}]*vec4(0.,1.14,-.03,1.)).xyz;`;
const DRIFT_F = /* glsl */ `uniform vec3 uHeart,uWreck; varying vec3 vHt; varying float vPc; flat varying float fPc;`;
const DRIFT_CUT = /* glsl */ `if(texture(uPaint,vec3(vUv,vIn.x)).a<.13) discard; if(uWreck.x>.5){ if(abs(vPc-fPc)>.02) discard; if(uWreck.y>0.&&texture2D(uNoise,vUv*5.).g<uWreck.y*.95-.02) discard; }`;
const DRIFT_FRAG = /* glsl */ `{ float sd=texture(uPaint,vec3(vUv,vIn.x)).a*2.; em*=sd*sd*.8/(1.+1.1*uNight); em=mix(em,vec3(dot(em,vec3(.4,.4,.3)))*1.25,.55*smoothstep(1.25,1.95,sd)); } /* a hot core, and soot around it */
  { float hurt=uWreck.z; if(hurt>.1&&feel.x<.35){ vec2 q=vUv*7.; float c=abs(texture2D(uNoise,q).g-.5)+abs(texture2D(uNoise,q*2.7+.4).r-.5)*.3,k=smoothstep(.02+.03*hurt,.004,c); alb*=1.-.75*k; em+=uHeart*k*1.5*hurt; }
  if(uWreck.y>0.) em+=uHeart*smoothstep(.09,0.,texture2D(uNoise,vUv*5.).g-uWreck.y*.95)*1.6;
  vec3 d=vHt-vW; float q=dot(d,d),k=dot(n,d)*inversesqrt(q+1e-4),thin=feel.z*.45; k=max(k*.85+.15,0.)+thin*max(-k,0.); em+=alb*uHeart*k*(.35+.65*ao)*.06/(q+.05)*smoothstep(1.3,0.,q); } /* light through the gaps, and through thin cloth */`;
const DRIFT_FLAT = /* glsl */ `{ ivec4 sl=ivec4(vSl+.5); vec4 pt=texture(uPaint,vec3(vUv,vIn.x)); alb+=(uPal[sl.y].rgb*uPal[sl.y].a*pt.r+uPal[sl.z].rgb*uPal[sl.z].a*pt.g+uPal[sl.w].rgb*uPal[sl.w].a*pt.b)*pt.a*.8; }`;
export const drowned = (e: Ember): Ext => ({ defs: { DRIFT: '1' }, uniforms: e as never, vhead: DRIFT_V, wvert: DRIFT_W, fhead: DRIFT_F, frag: DRIFT_FRAG, flat: DRIFT_FLAT, cut: DRIFT_CUT });
