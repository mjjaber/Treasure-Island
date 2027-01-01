import * as THREE from 'three';
import { makeMat } from '../materials';
import { B } from '../bones';
import { PAGES } from './pages';

/**
 * The surface of baked people. One material draws skin, eyes, hair, cloth, leather and metal in a single go:
 * each corner names four colours of the wearer's palette, and the paint page says how much of each is at a pixel.
 * Every palette colour also carries what it is made of (see FEEL).
 */
export const PALETTE = ['skin', 'blush', 'hair', 'white', 'iris', 'dark', 'shirt', 'main', 'lining', 'trim', 'metal', 'leather', 'leather2', 'pants', 'boots', 'sash', 'thread', 'extra1', 'extra2', 'glow',
  // the Reefborn (src/render/mer)
  'scale', 'belly', 'dapple', 'fin', 'rim', 'hair2', 'pearl', 'coral', 'kelp', 'kelp2', 'cord', 'nacre', 'gold', 'silk', 'net', 'knit', 'knit2', 'shell'] as const;
export type Tint = (typeof PALETTE)[number];
export const SLOT: Record<string, number> = Object.fromEntries(PALETTE.map((n, i) => [n, i]));
/** What a colour is made of: shine, metal, fuzz of cloth, and flesh (1 = skin that light bleeds through, -1 = hair). */
export const FEEL = { skin: [0.34, 0, 0, 1], hair: [0.3, 0, 0, -1], cloth: [0.06, 0, 1, 0], silk: [0.4, 0, 0.5, 0], leather: [0.42, 0, 0.05, 0], metal: [0.62, 1, 0, 0], /** small metal things: a plain mirror would only show them black and white */ brass: [0.46, 0.4, 0, 0], shell: [0.6, 0, 0, 0.3], dull: [0.1, 0, 0, 0],
  /* shimmering: the third number below 0 says how strongly (only understood by src/render/mer/surface.ts) */ scale: [0.5, 0, -1, 0], nacre: [0.46, 0, -0.8, 0], fin: [0.4, 0, -0.6, 0], sheen: [0.45, 0, -0.35, 0] } as const;
export type Feel = keyof typeof FEEL;
export interface Dye { c: THREE.Color; feel: Feel; /** light it gives off */ glow?: number; }

const HEAD_V = /* glsl */ `
uniform mat4 uB[NB]; uniform vec4 uFace; attribute vec4 tang,slot,info,skin; attribute vec3 shapA,shapB; varying vec4 vTg; varying vec2 vUv; flat varying vec4 vSl; varying vec3 vIn; vec3 tgo;`;
const VERT = /* glsl */ `
  c4=vec4(1.,1.,1.,0.); p+=(shapA*uFace.x+shapB*uFace.y)*.03175; float wb=skin.z/255.;
  #ifdef DRIFT
  if(uWreck.x>.5) wb=step(.5,wb); vPc=uPc[int((wb>.5?skin.y:skin.x)+.5)]; fPc=vPc;
  #endif
  mat4 b=uB[int(skin.x+.5)]; if(wb>.002) b=b*(1.-wb)+uB[int(skin.y+.5)]*wb;
  p=(b*vec4(p,1.)).xyz; mat3 b3=mat3(b); n=normalize(b3*n); tgo=b3*tang.xyz; vUv=uv; vSl=slot; vIn=vec3(info.x,info.y,info.z/255.);
  #ifndef HI
  tint*=info.y<.5?.35+.65*info.z/255.:1.;
  #endif`;
const WVERT = 'vTg=vec4(normalize(mat3(M)*tgo),tang.w);';

const HEAD_F = /* glsl */ `
uniform highp sampler2DArray uRelief,uPaint; uniform vec4 uPal[NPAL],uMat[NPAL]; uniform vec4 uFace; varying vec4 vTg; varying vec2 vUv; flat varying vec4 vSl; varying vec3 vIn;
vec4 feel; vec4 mixW; float eyeK; vec3 strand; /* as painted: gloss, shade */ vec2 raw=vec2(.5,1.);
/** Iris, pupil and white of an eye, seen through a clear dome. */
vec3 eyeball(vec2 e,vec3 v,vec3 iris,vec3 white,out float wet){
  vec2 q=e; float r0=length(e); if(r0<.56) q-=v.xy/max(v.z,.35)*.2*(1.-r0*r0*3.1); float r=length(q)*1.96,a=atan(q.y,q.x); // look into the depth of the iris
  float fib=texture2D(uNoise,vec2(a*.95,r*.16)).g*.6+texture2D(uNoise,vec2(a*2.1+.3,r*.1)).g*.4, pup=.41+.1*uNight;
  vec3 i=iris*(.45+1.5*fib*fib*1.6)*(.75+.75*smoothstep(.35,-.9,q.y*1.96))+iris.grb*.25*smoothstep(.62,.4,r)*fib; i*=smoothstep(1.02,.8,r)*.92+.08; i*=smoothstep(pup-.03,pup+.05,r);
  float vein=texture2D(uNoise,e*vec2(1.1,2.6)+.2).r*smoothstep(.55,1.,abs(e.x)); vec3 w=white*mix(vec3(1.),vec3(1.,.72,.62),smoothstep(.5,1.,abs(e.x))*.5+vein*.35); wet=1.; return mix(i,w,smoothstep(.96,1.06,r)); }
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
  vec3 R=reflect(-V,n); vec3 env=mix(uAmbGnd*.8,skyAt(vec3(R.x,abs(R.y),R.z)),smoothstep(-.25,.2,R.y)); sp+=env*(f0+(max(vec3(gl),f0)-f0)*fr*fr)*mix(.25,1.,gl)*ao*mix(1.,1.3,metal)*(1.-hair);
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
    vec4 pt=texture(uPaint,pg),rl=texture(uRelief,pg); mixW=vec4(max(0.,1.-pt.r-pt.g-pt.b),pt.rgb); mixW/=dot(mixW,vec4(1.)); float sd=pt.a*2.; raw=vec2(rl.a,sd);
    vec4 c0=uPal[sl.x],c1=uPal[sl.y],c2=uPal[sl.z],c3=uPal[sl.w]; vec3 base=c0.rgb*mixW.x+c1.rgb*mixW.y+c2.rgb*mixW.z+c3.rgb*mixW.w; float gw=dot(vec4(c0.a,c1.a,c2.a,c3.a),mixW); feel=uMat[sl.x]*mixW.x+uMat[sl.y]*mixW.y+uMat[sl.z]*mixW.z+uMat[sl.w]*mixW.w; red=mixW.y*step(.5,uMat[sl.y].w);
    vec2 g=(rl.rg*2.-1.)*(feel.w<-.4?.8:1.); feel.x=clamp(feel.x*(.55+1.1*rl.a)+.25*(rl.a-.4)*(feel.x>.2?1.:.4),0.02,1.);
    #ifdef SOFT
    if(feel.z>.4){ vec2 q=vUv*52.; vec4 w=textureGrad(uSurf,vec3(q,11.),dFdx(q),dFdy(q)); g+=(w.ba-.5)*.18*feel.z; sd*=1.+(w.g-.5)*.16*feel.z; } else if(feel.w>.4||feel.x>.25&&feel.y<.5){ vec2 q=vUv*(feel.w>.4?17.:9.); vec4 w=texture2D(uNoise,q); g+=(w.ba-.5)*(feel.w>.4?.17:.3); sd*=.97+.06*w.g; }
    #endif
    n=normalize(T*g.x+B*g.y+gn*sqrt(max(.04,1.-dot(g,g)))); ao=mix(1.,rl.b,.85)*mix(1.,vIn.z,.9); alb=base*mix(sd,1.,.0); strand=T; em=base*gw*(1.1+2.6*uNight);
    #ifdef TINT
    alb*=vC.rgb;
    #endif
  }
  if(!gl_FrontFacing&&vIn.y<2.5){ n=-gn; gn=-gn; ao*=.3; red=0.; feel=vec4(.05,0.,.3,0.); } /* the inside of a cuff, an armhole or a collar: a dark lining, so that no gap ever shows the sky */ }`;
const FLAT = /* glsl */ `
  { ivec4 sl=ivec4(vSl+.5); vec3 base; if(vIn.y>.5&&vIn.y<1.5){ float r=length(vUv*2.-1.); base=r<.2?vec3(.01):r<.5?uPal[sl.y].rgb:uPal[sl.x].rgb*.8; } else { vec4 pt=texture(uPaint,vec3(vUv,vIn.x)); raw=vec2(.5,pt.a*2.); base=(uPal[sl.x].rgb*max(0.,1.-pt.r-pt.g-pt.b)+uPal[sl.y].rgb*pt.r+uPal[sl.z].rgb*pt.g+uPal[sl.w].rgb*pt.b)*pt.a*2.; } alb*=sqrt(base)*(gl_FrontFacing?1.:.5); }`;

/** Uniforms of one person: palette, and the face (smile -1..1, brows -1 angry .. 1 worried). */
export interface Skin { uPal: { value: THREE.Vector4[] }; uMat: { value: THREE.Vector4[] }; uFace: { value: THREE.Vector4 }; }
export const newSkin = (): Skin => ({ uPal: { value: PALETTE.map(() => new THREE.Vector4(0.5, 0.5, 0.5, 0)) }, uMat: { value: PALETTE.map(() => new THREE.Vector4(0.1, 0, 0, 0)) }, uFace: { value: new THREE.Vector4() } });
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
