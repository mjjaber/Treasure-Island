import * as THREE from 'three';
import { FU, plantMat } from '../../florashade';
import { LIGHT_GLSL, M, makeMat, rawMat, SHADE_GLSL } from '../../materials';
import { UNPACK } from './mesh';

/** The materials of the island kit. Each is made once, when first needed, and shared by all islands. */
const once = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
/** Light from a flame or a hot stone: colour for a heat of 0..1, bright enough to glow. */
const HEAT = 'vec3 heat(float h){ h=clamp(h,0.,1.); return mix(mix(vec3(.10,.006,.001),vec3(2.1,.34,.03),smoothstep(.0,.5,h)),vec3(5.2,2.7,.75),smoothstep(.45,1.,h)); }';
/** How strongly something that comes and goes is at work. e = (every, lasts, offset). Same as `spout` on the world side. */
const SPOUT = 'float spout(vec3 e,float t){ if(e.x<=0.) return 1.; float q=mod(t+e.z,e.x); return smoothstep(0.,.5,q)*smoothstep(e.y+.6,e.y,q); }';
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

/**
 * Stone: cliffs, boulders and dressed blocks. Uses the same beds, streaks and moss as the cliffs of the terrain, so that both run into each other.
 * uv.x = colour of the moss, uv.y = how much of it; +2 for stones cut by people (finer grain, no beds).
 */
const STONE_VERT = `vMo=vec4(unhex(uv.x+.5),uv.y);
  #ifndef HI
  { float m=mod(uv.y,2.),e=fract(sin(dot(floor(position*1.3),vec3(12.9,78.2,37.7)))*437.5); c4.rgb=mix(c4.rgb*(.9+.2*e),sqrt(vMo.rgb)*(.85+.3*e),smoothstep(.55,.85,n.y+e*.2)*smoothstep(0.,.6,m)*smoothstep(1.,2.4,position.y)); }
  #endif`, STONE = /* glsl */ `{
    float cut=step(1.5,vMo.w),moss=vMo.w-2.*cut,kk=mix(1.,1.55,cut),away=distance(vW,uCam); vec3 W=STONE_AT; vec2 xz=W.xz; vec3 base=vC.rgb,px=dFdx(W),py=dFdy(W),pn=vec3(0.); vec4 s=vec4(0.);
    float mac=texture2D(uNoise,xz*.0131).g,mid=texture2D(uNoise,xz*.083+vec2(.3,.3+W.y*.06)).g,fin=texture2D(uNoise,(xz+W.y*vec2(.7,.43))*.41).g;
    vec3 q=pow(abs(STONE_N),vec3(4.)); q.y*=.8; q/=q.x+q.y+q.z; float side=1.-q.y,L=mix(4.,9.,cut),L2=mix(3.,9.,cut);
    if(q.x>.04){ vec4 t4=surfTex(L,W.zy*kk,px.zy*kk,py.zy*kk); s+=t4*q.x; vec2 r=(t4.ba-.5)*2.; pn+=vec3(0.,r.y,r.x)*q.x; }
    if(q.z>.04){ vec4 t4=surfTex(L,W.xy*kk,px.xy*kk,py.xy*kk); s+=t4*q.z; vec2 r=(t4.ba-.5)*2.; pn+=vec3(r.x,r.y,0.)*q.z; }
    if(q.y>.04){ vec4 t4=surfTex(L2,xz*kk,px.xz*kk,py.xz*kk); s+=t4*q.y; vec2 r=(t4.ba-.5)*2.; pn+=vec3(r.x,0.,r.y)*q.y; } s/=max(q.x*step(.04,q.x)+q.y*step(.04,q.y)+q.z*step(.04,q.z),.01);
    float sy=W.y+(mac-.5)*9.+(texture2D(uNoise,xz*.083+.3).g-.5)*1.5+dot(xz,vec2(.05,.03)); float b0=texture2D(uNoise,vec2(sy*.041,.21)).g,b1=texture2D(uNoise,vec2(sy*.041+.012,.21)).g,b2=texture2D(uNoise,vec2(sy*.17,.63)).g;
    vec3 c=base*mix(mix(.6,1.38,smoothstep(.3,.68,b0))*(.72+.56*b2),.82+.36*mid,cut); c*=mix(mix(vec3(.9,.94,1.08),vec3(1.14,1.02,.84),smoothstep(.4,.62,b0+(fin-.5)*.3)),vec3(1.),cut*.7);
    c*=1.-.3*side*smoothstep(.5,.68,texture2D(uNoise,vec2((xz.x+xz.y)*.11,W.y*.011)).g); c*=mix(.22+s.r*1.75,.4+s.r*1.3,cut)*(.84+.32*fin);
    vec3 rn=normalize(gn+pn*mix(.85,.7,cut)+vec3(0.,(b1-b0)*5.*side*(1.-cut),0.)); ao*=(.68+.38*s.g)*mix(1.,.8+.4*b2,side*(1.-cut));
    vec2 mu=q.x>q.z?W.zy:W.xy; if(q.y>.5) mu=xz; float cl=smoothstep(14.,3.,away);
    if(cl>.01){ vec4 d=surfTex(3.,mu*3.1+.3,dFdx(mu)*3.1,dFdy(mu)*3.1); cl*=1.-.45*cut; c*=mix(1.,.45+d.r*1.15,cl*.75); rn=normalize(rn+(d.b-.5)*cl*vec3(.5,0.,.5)+vec3(0.,(d.a-.5)*cl*.7,0.)); }
    // old stones are stained, and the weather has eaten pits into them
    if(cut>.5){ float st=texture2D(uNoise,mu*.27+base.r*3.1).g,pt=texture2D(uNoise,mu*.71+base.g*2.3).r; c*=.80+.5*smoothstep(.3,.7,st); c*=1.-.22*smoothstep(.45,.8,pt)*cl; }
    // pale rings of lichen, then moss wherever a ledge looks up and in the damp low corners
    float li=texture2D(uNoise,mu*.63+.11).g; c=mix(c,c*1.35+vec3(.05,.055,.035),smoothstep(.62,.7,li)*.55*step(.05,moss)*smoothstep(1.,3.,W.y));
    float cu=mix(texture2D(uTurf,mu*.42).a,texture2D(uTurf,mu*.8+.3).r,.65),m=smoothstep(.36,.64,mix(gn.y,rn.y,.3)*.72+(mid-.5)*1.2+(fin-.5)*.9+(moss-.6)*.55-cut*.26*gn.y)*smoothstep(1.,2.4,W.y)*smoothstep(0.,.25,moss);
    m=clamp(m*1.6-.3+(cu-.35)*.7*step(.01,m),0.,1.); c=mix(c,vMo.rgb*vec3(.62,.7,.52)*(.3+1.25*cu)*(.8+.4*fin),m*.92); rn=normalize(mix(rn,gn+vec3(fin-.5,0.,mid-.5)*.9,m*.7));
    float gl=vC.a; alb=mix(c,base*.5,gl); n=rn; gloss=max(gloss,mix(.05,.12,cut)*(1.-m)*s.g); if(W.y<.55){ float w=smoothstep(.55,.1,W.y); alb*=1.-.35*w; gloss=max(gloss,w*.4); } em*=.75+.25*sin(t*1.3+W.x*2.+W.y*3.); }`;
const STONE_HEAD = { vhead: 'varying vec4 vMo; ' + UNPACK, fhead: 'varying vec4 vMo; uniform sampler2D uTurf;\n#define STONE_AT vW\n#define STONE_N gn\n' };
const rock = () => makeMat('base', { ...STONE_HEAD, vert: STONE_VERT, frag: STONE });
/** Stone, wood and metal that move (see move.ts): `n` parts, each with its own matrix in uB and its own light in uGl. */
export const moving = (n: number, uB: THREE.Matrix4[], uGl: number[]) => makeMat('rig', {
  bones: n, uniforms: { uB: { value: uB }, uGl: { value: uGl } }, vhead: STONE_HEAD.vhead + ` uniform float uGl[${n}]; varying vec3 vRest,vRn;`, fhead: 'varying vec3 vRest,vRn; varying vec4 vMo; uniform sampler2D uTurf;\n#define STONE_AT vRest\n#define STONE_N vRn\n',
  vert: `vRest=position; vRn=normal; c4.a*=uGl[int(bone+.5)]; if(lay<.5){ ${STONE_VERT}
 }`, frag: `if(vT.z<.5) ${STONE}`,
});

/**
 * Things that hang and sway: cloth, rope, planks of a bridge, roots. sw = (how far it may move in metres, its own phase, how much it flutters, how much sun shines through).
 */
const hung = () => makeMat('base', {
  side: THREE.DoubleSide, vhead: 'attribute vec4 sw; varying float vTr;', fhead: 'varying float vTr;',
  wvert: `{ float a=sw.x,W=uWind.y,ph=sw.y+dot(M[3].xz,vec2(.3)); float g=sin(t*1.15+ph)*.5+sin(t*2.3+ph*1.7+wp.y*.4)*.25; wp.xz+=uWind.xz*a*(.55*W+g*(.35+.5*W)); wp.y+=a*.18*sin(t*1.7+ph*2.);
    float f=sw.z; if(f>0.){ float q=t*(4.2+3.*W)+ph*3.-wp.y*2.1+(wp.x+wp.z)*1.3,k=f*(.35+.65*min(W*1.4,1.))*(.6+.4*sin(t*.7+ph)); wp+=wn*sin(q)*k*.16; wn=normalize(wn+vec3(.35,.5,.35)*cos(q)*k*.55); } vTr=sw.w; }`,
  frag: 'trans=vTr;',
});

const WATER_HEAD = `attribute vec4 wa,wb; attribute vec3 wd; attribute vec4 color; varying vec4 vA,vB; varying vec3 vW,vN,vD; varying vec4 vC; varying vec2 vU;
#ifndef HI
varying vec4 vF;
#endif
`;
/**
 * Pools and streams. wa = (metres to the edge, depth, flow m/s, glow), wb = (x, z, radius of something falling in, strength), wd = (flow direction x, z, along the water 0..1), colour = tint.
 */
const water = () => { const m = rawMat({ ...PRE, side: THREE.DoubleSide, vertexShader: LIGHT_GLSL + WATER_HEAD + /* glsl */ `
void main(){ vA=wa; vB=wb; vD=wd; vC=vec4(color.rgb*color.rgb,color.a); vU=uv; vN=normal; vW=position;
  #ifndef HI
  vF=fogAt(vW); vF.rgb=sqrt(vF.rgb);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, fragmentShader: LIGHT_GLSL + SHADE_GLSL + /* glsl */ `
varying vec4 vA,vB; varying vec3 vW,vN,vD; varying vec4 vC; varying vec2 vU;
#ifndef HI
varying vec4 vF;
#endif
void main(){ float t=uFogP.w; vec3 V=uCam-vW; float L=length(V); V/=L; float e=max(vA.x,0.),sp=vA.z; vec2 dir=vD.xy,sd=vec2(-dir.y,dir.x); vec2 u=vU; float run=t*sp;
  float r=length(vW.xz-vB.xy),rs=vB.w>0.?smoothstep(vB.z*2.6,vB.z*.4,r)*vB.w:0.;
  #ifdef HI
  vec2 ru=vec2(u.x*.55,u.y*.34-run*.34); vec2 g1=texture2D(uRip,ru).rg*2.-1.,g2=texture2D(uRip,vec2(u.x*.9+.4+t*.02,u.y*.7-run*.62)).rg*2.-1.; vec2 g=(g1*.55+g2*.45)*(.16+.5*min(sp,1.4)+rs*.5); g=sd*g.x+dir*g.y;
  // rings that spread from where the water falls in, and a slow breath in still water
  if(vB.w>0.){ vec2 o=(vW.xz-vB.xy)/max(r,.05); g+=o*sin(r*8.5-t*8.)*exp(-r/max(vB.z*1.5,.3))*.55*vB.w; } g+=(texture2D(uRip,vW.xz*.21+t*.021).rg*2.-1.)*.06+(texture2D(uRip,vW.zx*.37-t*.017).rg*2.-1.)*.05;
  vec3 n=normalize(vN+vec3(g.x,0.,g.y)); float sh=cloudLit(vW.xz)*sunLit(vW+vec3(0.,.05,0.),vec3(0.,1.,0.));
  float dep=vA.y*(1.-exp(-e*1.1/max(vA.y,.1))),k=dep*(1.+.6*(1.-max(V.y,0.))); vec3 T=exp(-k*vec3(2.7,1.15,1.0)); vec3 light=uAmbSky*.75+uSunCol*sh*.75*max(uSunDir.y,.15);
  vec3 body=vC.rgb*light*(1.-T)*.82+vC.rgb*vA.w*(.6+1.5*uNight)*(1.-T.b); float fr=.03+.97*pow(1.-max(dot(n,V),0.),4.2); vec3 R=reflect(-V,n); R.y=abs(R.y)+.02; vec3 sky=skyAt(normalize(R)); sky=mix(sky,sky*vC.rgb*1.6,.25);
  float a=1.-dot(T,vec3(.3,.4,.3)); vec3 col=body*(1.-fr)+sky*fr; vec3 H=normalize(V+uSunDir); float nh=max(dot(n,H),0.); col+=uSunCol*sh*(pow(nh,420.)*7.+pow(nh,60.)*.25);
  // dancing light in the shallow part
  float ca=texture2D(uRip,vW.xz*.33+g*.12+t*.03).b*texture2D(uRip,vW.zx*.41-t*.024).b; col+=uSunCol*sh*ca*ca*.9*exp(-dep*1.2)*(1.-fr);
  #else
  float sh=1.; vec3 n=vN; float dep=min(e,vA.y),fr=.06+.7*pow(1.-max(V.y,0.),4.),a=.35+.5*(1.-exp(-dep*1.5)); vec3 col=vC.rgb*(uAmbSky*.8+uSunCol*.5)*a+vC.rgb*vA.w*.8+uSkyTop*fr; 
  #endif
  float lace=texture2D(uRip,vec2(u.x*.5,u.y*.3-run*.3)).b,l2=texture2D(uRip,vec2(u.x*1.15+.3,u.y*.8-run*.7+.1)).b; float lc=lace*.65+l2*.45;
  float rim=exp(-e*(5.5-3.*min(sp,1.))),rough=clamp((sp-.7)*.3,0.,.42)+rs*.95+rim*(.42+.25*min(sp,1.)); float fo=smoothstep(.78-rough*.75,1.02-rough*.55,lc+rough*.25);
  vec3 wh=min(uAmbSky*1.05+uSunCol*sh*.7,vec3(1.3)); col=mix(col,wh,fo*.9); a=max(max(a,fr),fo*.92);
  float ed=smoothstep(0.,.05,e)*vC.a; a*=ed; col*=ed;
  #ifdef HI
  vec4 f=fogAt(vW); gl_FragColor=vec4(outc(mix(col,f.rgb*a,f.a)),a);
  #else
  gl_FragColor=vec4(mix(outc(col/max(a,.01)),vF.rgb,vF.a)*a,a);
  #endif
}` }); return m; };

/** Falling water, and jets that shoot up. uv = (metres across, seconds on the way), wa = (across -1..1, way along 0..1, layer, own number), wb = (every, lasts, offset) for jets or 0, colour = tint. */
const fall = () => rawMat({ ...PRE, side: THREE.DoubleSide, vertexShader: LIGHT_GLSL + WATER_HEAD.replace('attribute vec3 wd;', '') + SPOUT + /* glsl */ `
uniform sampler2D uNoise;
void main(){ vA=wa; vC=vec4(color.rgb*color.rgb,1.); vU=uv; vN=normal; vec3 wp=position; float t=uFogP.w; wp+=normal*(textureLod(uNoise,vec2(uv.x*.13+wa.w,uv.y*.35-t*.35),0.).g-.5)*.5*wa.y*(1.+wa.z); wp.xz+=uWind.xz*wa.y*wa.y*.12*uWind.y; vW=wp; vB=vec4(0.); vD=vec3(wb.x>0.?spout(wb.xyz,t-uv.y*.5):1.,wb.x>0.?1.:0.,0.);
  #ifndef HI
  vF=fogAt(vW); vF.rgb=sqrt(vF.rgb);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`, fragmentShader: LIGHT_GLSL + SHADE_GLSL + /* glsl */ `
varying vec4 vA,vB; varying vec3 vW,vN,vD; varying vec4 vC; varying vec2 vU;
#ifndef HI
varying vec4 vF;
#endif
void main(){ float t=uFogP.w,x=abs(vA.x),y=vA.y,ly=vA.z,sd=vA.w; vec2 u=vec2(vU.x,vU.y-t);
  float a1=texture2D(uNoise,vec2(u.x*.34+sd,u.y*.21)).g,a2=texture2D(uNoise,vec2(u.x*1.05+sd*3.,u.y*.37+.3)).g,lace=texture2D(uRip,vec2(u.x*.5+sd,u.y*.62)).b;
  // long ropes of water that tear into lace lower down
  float st=a1*.55+a2*.55; float thick=smoothstep(.36,.66,st+.06-.10*y); float br=smoothstep(.15,.75,lace*.9+a2*.5+y*.25-.1);
  float wh=clamp(thick*(.12+.5*y)+br*(.12+.62*y)+smoothstep(.8,1.,y)*.5,0.,1.2); float tear=x+(a2-.5)*.75*(.35+.65*y)+(a1-.5)*.5; float edge=smoothstep(1.,.72,tear);
  float a=ly<.5?(.50+.5*wh)*edge:smoothstep(.56,.74,st+.12*lace)*smoothstep(1.06,.8,tear)*.85*smoothstep(0.,.12,y); a*=smoothstep(1.,.93,y+(lace-.5)*.1)*.35+.65; a*=mix(smoothstep(1.,.985,y),smoothstep(1.,.45,y+(a2-.5)*.5)*.9,vD.y)*smoothstep(.02,.5,vD.x);
  vec3 n=normalize(vN+vec3(a1-.5,0.,a2-.5)*1.6); vec3 V=normalize(uCam-vW); if(dot(vN,V)<0.) n=-n;
  #ifdef HI
  float sh=cloudLit(vW.xz)*sunLit(vW+V*.6,V);
  #else
  float sh=1.;
  #endif
  float nl=clamp(dot(n,uSunDir)*.5+.5,0.,1.),back=pow(clamp(dot(-V,uSunDir)*.5+.5,0.,1.),5.); vec3 amb=mix(uAmbGnd,uAmbSky,.72)+lampsAt(vW,n)+uFlash;
  vec3 deep=vC.rgb*(amb*.8+uSunCol*sh*(.3+.7*back)*.9),foam=(amb*.95+uSunCol*sh*(nl*nl*.85+.35*back))*vec3(.94,1.,1.03)*mix(.50,.88,smoothstep(.34,.72,a1*.45+a2*.6)); vec3 col=mix(deep,foam,clamp(wh,0.,.94)); col+=uSunCol*sh*pow(max(dot(n,normalize(V+uSunDir)),0.),40.)*.5;
  #ifdef HI
  vec4 f=fogAt(vW); col=mix(col,f.rgb,f.a); gl_FragColor=vec4(outc(col)*a,a);
  #else
  col=mix(outc(col),vF.rgb,vF.a); gl_FragColor=vec4(col*a,a);
  #endif
}` });

/** Lava. wa = (metres to the edge, flow m/s, crust 0..1, kind: 0 the lava itself, 1 its glow on the ground), uv = (across, along). */
const lava = () => rawMat({ transparent: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: LIGHT_GLSL + 'attribute vec4 wa; varying vec4 vA; varying vec3 vW,vN; varying vec2 vU; uniform sampler2D uNoise; void main(){ vA=wa; vU=uv; vW=position; vW.y+=(textureLod(uNoise,vec2(uv.x*.11,uv.y*.11-uFogP.w*wa.y*.11),0.).g-.5)*.22*smoothstep(.0,.8,wa.x); vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: LIGHT_GLSL + SHADE_GLSL + HEAT + /* glsl */ `
varying vec4 vA; varying vec3 vW,vN; varying vec2 vU;
/** x: cracks between the plates (1 = in the crack), y: soft noise of the plate */
vec3 crust(vec2 u){ vec4 a=texture2D(uNoise,u*.085),b=texture2D(uNoise,u*.21+.3); return vec3(max(a.r,b.r*.62),a.g*.6+b.g*.4,b.r); }
void main(){ float t=uFogP.w,e=max(vA.x,0.),sp=vA.y; vec2 w=(vec2(texture2D(uNoise,vU*.05+t*.006).g,texture2D(uNoise,vU.yx*.05-t*.005).g)-.5)*2.4; vec2 u=vU+w; float fast=smoothstep(.1,1.6,e);
  // plates in the middle travel faster than those at the banks
  vec3 c0=crust(u-vec2(0.,t*sp*.45)),c1=crust(u*1.13+vec2(4.1,-t*sp)); vec3 c=mix(c0,c1,fast);
  float big=texture2D(uNoise,(u-vec2(0.,t*sp*.8))*.031+.17).g,open=smoothstep(.52,.66,big+(1.-vA.z)*.22-.10)*fast; float hot=pow(c.x,3.4)*(1.05+.4*open)+pow(c.z,5.)*.30+open*(.42+.3*c.y); hot+=exp(-e*7.)*.30; hot=clamp(hot,0.,1.12)*(.9+.1*sin(t*1.7+c.y*20.));
  vec3 em=heat(hot*hot*.35+hot*.65)*smoothstep(.06,.3,hot)*(.62+.5*uNight+.3*hot);
  #ifdef HI
  vec4 s=surfTex(3.,(u-vec2(0.,t*sp*mix(.45,1.,fast)))*.9,dFdx(u)*.9,dFdy(u)*.9); vec3 n=normalize(vec3((s.b-.5)*1.3,1.,(s.a-.5)*1.3)); vec3 alb=vec3(.045,.036,.040)*(.5+s.r*1.5); vec3 col=shade(vW,n,vN,alb,.28*(1.-hot),.6+.4*s.g,0.)+em*smoothstep(.05,.35,hot+s.g*.12); gl_FragColor=vec4(outc(veil(col,vW)),1.);
  #else
  vec3 col=vec3(.05,.04,.045)*lightAt(vW,vec3(0.,1.,0.))+em; vec4 f=fogAt(vW); gl_FragColor=vec4(outc(mix(col,f.rgb,f.a)),1.);
  #endif
}` });
/** Glow on the ground around hot things: additive. wa = (strength 0..1, flicker, -, -), colour = tint. */
const spill = () => rawMat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -6, side: THREE.DoubleSide, vertexShader: LIGHT_GLSL + 'attribute vec4 wa,color; varying vec3 vC; varying float vA; void main(){ float t=uFogP.w; vA=wa.x; vec4 f=fogAt(position); vC=color.rgb*color.rgb*(.03+.75*uNight)*(1.-wa.y*.25*(.5+.5*sin(t*7.+position.x)*sin(t*4.3+position.z)))*(1.-f.a); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: LIGHT_GLSL + 'varying vec3 vC; varying float vA; void main(){ gl_FragColor=vec4(outc(vC*vA*vA*1.6),1.); }' });

const QUAD_VERT = `
/** A sheet that turns to the camera: middle, half size, its own turn; keeps upright when up = 1. */
vec3 turn(vec3 c,vec2 q,float a,float up){ vec3 f=normalize(uCam-c); if(up>.5) f=normalize(vec3(f.x,0.,f.z)+1e-4); vec3 x=normalize(vec3(f.z,0.,-f.x)),y=up>.5?vec3(0.,1.,0.):cross(f,x); float s=sin(a),k=cos(a); q=vec2(q.x*k-q.y*s,q.x*s+q.y*k); return c+x*q.x+y*q.y; }
`;
/** Mist, steam and smoke. iA = (place, size), iB = (rise m, speed 1/s, own number, spread m), iC = (colour, strength), iD = (every, lasts, offset, drift in the wind). */
const puff = () => rawMat({ ...PRE, vertexShader: LIGHT_GLSL + QUAD_VERT + SPOUT + /* glsl */ `
attribute vec4 iA,iB,iC,iD; varying vec2 vQ; varying vec4 vC; varying vec3 vW,vS; varying float vR;
void main(){ float t=uFogP.w,q=fract(iB.z*7.13+t*iB.y),born=t-q/iB.y; float h1=fract(iB.z*91.7+floor(iB.z*7.13+t*iB.y)*.37),h2=fract(iB.z*47.3+floor(iB.z*7.13+t*iB.y)*.61); float on=spout(iD.xyz,born+.0001);
  vec3 c=iA.xyz+vec3((h1-.5)*iB.w,0.,(h2-.5)*iB.w)*(1.+q*.6); c.y+=iB.x*q*(1.3-.3*q); c.xz+=uWind.xz*iD.w*q*q*(.5+uWind.y)*iB.x*.35+vec2(sin(t*.6+iB.z*30.),cos(t*.5+iB.z*20.))*.12*q*iB.x*.3; float R=iA.w*(.45+.9*pow(q,.6))*(.75+.5*h2);
  vR=iB.z*6.28+t*.12*(h1-.5); vW=turn(c,position.xy*R,vR,0.); vQ=position.xy; vC=vec4(iC.rgb,iC.a*smoothstep(0.,.14,q)*pow(1.-q,1.2)*on*smoothstep(R*.5,R*1.6,distance(c,uCam))); vec3 V=normalize(uCam-c),x=normalize(vec3(V.z,0.,-V.x)); vS=vec3(dot(uSunDir,x),dot(uSunDir,cross(V,x)),dot(uSunDir,V)); gl_Position=vC.a<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vW,1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
uniform sampler2D uNoise; varying vec2 vQ; varying vec4 vC; varying vec3 vW,vS; varying float vR;
void main(){ float d=dot(vQ,vQ); if(d>1.) discard; vec2 u=vQ*.11+vR*1.7; vec4 a=texture2D(uNoise,u),b=texture2D(uNoise,u*2.3+.3-uFogP.w*.006); float n=a.g*.6+b.g*.4; float al=smoothstep(.0,.85,(1.-d)*(.35+1.3*(n-.15)))*vC.a; if(al<.004) discard;
  float s=sin(vR),c=cos(vR); vec2 w=vec2(vQ.x*c-vQ.y*s,vQ.x*s+vQ.y*c); vec3 N=normalize(vec3(w+(vec2(a.b,a.a)-.5)*1.1,sqrt(max(0.,1.-d))*.8+.2)); float l=dot(N,vS)*.5+.5; vec3 col=vC.rgb*(mix(uAmbGnd,uAmbSky,w.y*.35+.6)*1.02+uSunCol*(l*l*.62+.12)+lampsAt(vW,normalize(uCam-vW))*.8+uFlash); vec4 f=fogAt(vW); gl_FragColor=vec4(outc(mix(col,f.rgb,f.a))*al,al); }` });

/** Flames and their halo. iA = (place of the foot, height), iB = (own number, width / height, kind: 0 candle 1 flame 2 halo, strength), iC = (colour, 1 = own colour instead of fire). */
const flame = () => rawMat({ ...PRE, vertexShader: LIGHT_GLSL + QUAD_VERT + /* glsl */ `
attribute vec4 iA,iB,iC; varying vec2 vQ; varying vec4 vB,vC; varying float vF;
void main(){ float t=uFogP.w,h=iA.w,k=iB.z; float fl=.86+.14*sin(t*11.+iB.x*50.)*sin(t*6.3+iB.x*91.)+.06*sin(t*23.+iB.x*17.); vec3 c=iA.xyz; vB=iB; vC=vec4(iC.rgb*iC.rgb,iC.a); vF=fl; vQ=position.xy; vec4 f=fogAt(c);
  if(k>1.5){ vec3 d=normalize(uCam-c); c+=d*min(h*.35,.4); gl_Position=projectionMatrix*viewMatrix*vec4(turn(c,position.xy*h*(.94+.06*fl),0.,0.),1.); vB.w*=fl*(.05+.95*uNight)*(1.-f.a); }
  else { float y=position.y*.5+.5; vec2 q=vec2(position.x*h*iB.y*.5,y*h*(k<.5?.9+.1*fl:fl)); vec3 w=turn(c,q,0.,1.); w.xz+=uWind.xz*(.25+.6*uWind.y)*y*y*h*(k<.5?.14:.3); w.x+=sin(t*3.1+iB.x*40.)*y*y*h*.05; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); vB.w*=1.-f.a; } }`, fragmentShader: LIGHT_GLSL + HEAT + /* glsl */ `
uniform sampler2D uNoise; varying vec2 vQ; varying vec4 vB,vC; varying float vF;
void main(){ float t=uFogP.w,k=vB.z; if(k>1.5){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; vec3 c=mix(vec3(1.,.42,.10),vC.rgb,vC.a)*e*e*(.09+.22*exp(-r*9.)+.12*exp(-r*40.))*vB.w; gl_FragColor=vec4(outc(c),0.); return; }
  float y=vQ.y*.5+.5,x=vQ.x; float h; float al;
  if(k<.5){ float w=.62*sin(pow(y,.62)*3.1416)*(1.-y*.35)+.02; float d=abs(x)/max(w,.02); h=smoothstep(1.,.1,d)*smoothstep(1.,.75,y); vec3 c=mix(vec3(.25,.35,1.2)*.5,vec3(4.6,2.5,.75),smoothstep(.05,.32,y)); c=mix(c,vC.rgb*4.5+.3,vC.a); float core=smoothstep(.9,.2,d)*smoothstep(.08,.3,y); gl_FragColor=vec4(outc(c*h*(.35+.9*core)*vB.w*(.45+.55*uNight)),h*mix(.85,.35,uNight)); return; }
  // tongues: noise that rises through a soft drop shape
  float s=vB.x*7.; vec2 u=vec2(x*.17+s,y*.20*max(1.,1./vB.y*.6)-t*.62); float n=texture2D(uNoise,u).g*.62+texture2D(uNoise,u*2.2+vec2(.3,-t*.35)).g*.38; x+=(texture2D(uNoise,vec2(s+.5,y*.14-t*.5)).g-.5)*.9*y; float w=(1.-pow(y,1.5))*(.28+.72*smoothstep(0.,.22,y)); float b=smoothstep(1.,.0,abs(x)/max(w,.03));
  h=b*(1.28-y*.7)+(n-.5)*(1.3+2.3*y)-y*.26; h*=smoothstep(0.,.08,y); al=smoothstep(.16,.34,h); float f=clamp((h-.16)*1.15,0.,1.); vec3 c=mix(heat(.24+f*.9)*mix(vec3(.72,.40,.30),vec3(1.),uNight),vC.rgb*(1.2+5.*f*f)+vec3(f*f*f)*1.6,vC.a); gl_FragColor=vec4(outc(c*al*vB.w*(.8+.2*vF)),al*(.9-.45*uNight)); }` });

/**
 * Small things in the air. iA = (middle of the box, kind), iB = (half sizes, size), iS = four random numbers, iC = (colour, strength).
 * Kinds: 0 dust 1 spores 2 fireflies 3 moths 4 embers 5 drips 6 glints 7 ash.
 */
const mote = () => rawMat({ ...PRE, side: THREE.DoubleSide, vertexShader: LIGHT_GLSL + QUAD_VERT + /* glsl */ `
attribute vec4 iA,iB,iS,iC; varying vec2 vQ; varying vec4 vC; varying float vK;
void main(){ float t=uFogP.w,k=iA.w; vec3 h=iB.xyz,r=iS.xyz*2.-1.,p; float s=iB.w*(.6+.8*iS.w),a=iC.a,ang=0.,glow=1.; vec2 q=position.xy; vec3 wob=vec3(sin(t*.43+iS.x*40.)+.5*sin(t*1.1+iS.y*30.),sin(t*.37+iS.y*50.),cos(t*.39+iS.z*40.)+.5*cos(t*.9+iS.x*20.)); vec3 c=iC.rgb*iC.rgb;
  if(k<1.5){ p=r; p.y=fract(iS.y+t*(k<.5?-.012:.035)*(.5+iS.w))*2.-1.; p=iA.xyz+p*h+wob*.25+vec3(uWind.x,0.,uWind.z)*.4*sin(t*.2+iS.z*9.); float e=1.-pow(abs(fract(iS.y+t*(k<.5?-.012:.035)*(.5+iS.w))*2.-1.),4.); a*=e*(k<.5?.35+.65*sin(t*(.5+iS.x)+iS.z*40.):.6+.4*sin(t*1.3+iS.x*50.)); if(k<.5) c*=uSunCol*.8+uAmbSky*.5; else c*=.5+1.7*uNight; }
  else if(k<2.5){ p=iA.xyz+r*h+wob*vec3(.9,.5,.9)+vec3(sin(t*.21+iS.w*30.),0.,cos(t*.17+iS.x*30.))*1.1; float b=sin(t*(1.1+iS.x*.9)+iS.y*60.); a*=smoothstep(.15,.8,b)*smoothstep(.25,.7,uNight); c*=3.2; }
  else if(k<3.5){ float w=t*(.7+iS.x*.9)+iS.y*40.; p=iA.xyz+vec3(cos(w)*(.35+.65*iS.z),.5*sin(w*1.7+iS.x*9.),sin(w*1.13)*(.35+.65*iS.w))*h; q.x*=.25+.75*abs(sin(t*17.+iS.x*50.)); ang=sin(w*2.3)*.7; c*=uAmbSky*.9+uSunCol*.6+lampsAt(p,vec3(0.,1.,0.)); glow=0.; a*=smoothstep(.05,.3,uNight+iC.a-1.); }
  else if(k<4.5){ float v=fract(iS.y+t*(.16+.2*iS.w)); p=iA.xyz+vec3(r.x,0.,r.z)*h*(.3+.9*v)+vec3(sin(v*9.+iS.x*40.+t),0.,cos(v*8.+iS.z*40.+t))*h.x*.35*v; p.y+=(v*2.-1.)*h.y; p.xz+=uWind.xz*v*v*h.y*(.3+.8*uWind.y); s*=1.-v*.6; a*=smoothstep(0.,.05,v)*(1.-v)*(.6+.4*sin(t*19.+iS.x*50.)); c*=5.; }
  else if(k<5.5){ float per=1.6+iS.w*3.,v=fract(iS.y+t/per)*per,f=4.9*v*v; p=iA.xyz+vec3(r.x*h.x,h.y-f,r.z*h.z); a*=step(f,h.y*2.)*smoothstep(0.,.03,v); q*=vec2(.35,1.+min(v*9.,5.)); c*=uAmbSky*1.2+uSunCol*.6; }
  else if(k<6.5){ p=iA.xyz+r*h; float b=max(0.,sin(t*(.6+iS.x)+iS.y*60.)); b*=b; b*=b; a*=b; s*=.6+.6*b; c*=2.2; ang=iS.w*.6; }
  else { p=r; float v=fract(iS.y-t*(.05+.05*iS.w)); p.y=v*2.-1.; p=iA.xyz+p*h+wob*.4; ang=t*(iS.x*3.-1.5)+iS.y*6.; q.x*=.4+.6*abs(sin(t*2.*iS.w+iS.z*9.)); c*=uAmbSky*.9+uSunCol*.6; glow=0.; a*=1.-pow(abs(v*2.-1.),6.); }
  float d=distance(p,uCam); s=max(s,d*.0011); a*=smoothstep(.25,.9,d); vec4 f=fogAt(p); a*=1.-f.a; vQ=position.xy; vC=vec4(c*a,glow>.5?0.:a); vK=k; gl_Position=a<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(turn(p,q*s,ang,k>4.5&&k<5.5?1.:0.),1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
varying vec2 vQ; varying vec4 vC; varying float vK;
void main(){ float r=dot(vQ,vQ),m; if(vK>2.5&&vK<3.5){ vec2 q=vec2(abs(vQ.x),vQ.y); m=max(smoothstep(1.,.8,length((q-vec2(.52+q.y*.12,.26))/vec2(.44,.40))),smoothstep(1.,.8,length((q-vec2(.34,-.28))/vec2(.32,.40))))*(.62+.38*smoothstep(.1,.6,q.x)); m=max(m,smoothstep(.12,.06,q.x)*smoothstep(.66,.5,abs(q.y))*.45); gl_FragColor=vec4(outc(vC.rgb)*m,vC.a*m); return; }
  if(vK>6.5){ m=smoothstep(1.,.7,abs(vQ.x)*1.1+vQ.y*vQ.y*.6); gl_FragColor=vec4(outc(vC.rgb)*m,vC.a*m); return; } if(r>1.) discard; float e=1.-r; m=vK>5.5&&vK<6.5?e*e*(exp(-r*26.)*2.+exp(-abs(vQ.x*vQ.y)*130.)*e*.9):e*e*(.35+1.4*exp(-r*12.)); gl_FragColor=vec4(outc(vC.rgb*m),0.); }` });

/** Shafts of light. iA = (top, length), iB = (width, own number, colour), iC = (direction, 1) or (0,0,0,0) = with the sun. */
const beam = () => rawMat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: LIGHT_GLSL + UNPACK + /* glsl */ `
attribute vec4 iA,iC; attribute vec3 iB; varying vec2 vQ; varying vec3 vC; varying float vS,vL;
void main(){ vec3 d=iC.w>.5?normalize(iC.xyz):-uSunDir; float w=iB.x; vec3 top=iA.xyz,mid=top+d*iA.w*.5; float y=position.y*.5+.5; vec3 p=top+d*iA.w*(1.-y); vec3 x=normalize(cross(d,uCam-mid)); w*=1.+(1.-y)*.45; p+=x*position.x*w*.5; vQ=vec2(position.x,y); vS=iB.y; vL=iA.w/iB.x;
  float on=iC.w>.5?.8:smoothstep(.02,.25,uSunDir.y); vec4 f=fogAt(p); float away=distance(mid,uCam); vC=unhex(iB.z+.5)*(iC.w>.5?uAmbSky*.5+uSunCol*.35:uSunCol*.55)*on*(1.-f.a)*smoothstep(w*.3,w*1.6,distance(p,uCam))*(.35+.65*abs(dot(x,normalize(vec3(-uSunDir.z,.001,uSunDir.x))))); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: LIGHT_GLSL + 'uniform sampler2D uNoise; varying vec2 vQ; varying vec3 vC; varying float vS,vL; void main(){ float t=uFogP.w,x=abs(vQ.x); float s=texture2D(uNoise,vec2(vQ.x*.10+vS,t*.006+vS*3.)).g*.6+texture2D(uNoise,vec2(vQ.x*.31+vS*5.,t*.011)).g*.4; float d=texture2D(uNoise,vec2(vQ.x*.3+t*.01,vQ.y*vL*.12-t*.02)+vS).g; float a=smoothstep(1.,.15,x)*smoothstep(.3,.66,s)*smoothstep(0.,.45,vQ.y)*smoothstep(1.,.9,vQ.y)*(.55+.8*d); gl_FragColor=vec4(outc(vC*a*.55),1.); }' });

/** Crystal: flat glassy faces, with cracks and light further in. uv = (way up the shard 0..1, own number), wa = (foot of the shard, glow), colour = tint. */
const glass = () => { const m = rawMat({ vertexShader: LIGHT_GLSL + 'attribute vec4 wa,wb,color; varying vec3 vW,vN,vO,vC,vE; varying vec3 vU; void main(){ vW=position; vE=wb.xyz; vN=normal; vO=position-wa.xyz; vC=color.rgb*color.rgb; vU=vec3(uv,wa.w); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: LIGHT_GLSL + SHADE_GLSL + /* glsl */ `
varying vec3 vW,vN,vO,vC,vE; varying vec3 vU;
float fac(vec3 v){ return fract(sin(dot(floor(v),vec3(12.9898,78.233,37.719)))*43758.5453); }
void main(){ vec3 n=normalize(vN),V=normalize(uCam-vW); if(dot(n,V)<0.) n=-n; float h=vU.x,t=uFogP.w,nv=max(dot(n,V),0.),fr=pow(1.-nv,3.); vec3 L=mix(uAmbGnd,uAmbSky,n.y*.5+.5);
  vec3 T=refract(-V,n,.68),R=reflect(-V,n); R.y=abs(R.y); float ed=min(vE.x,min(vE.y,vE.z)),lw=.003+length(uCam-vW)*.0013,line=smoothstep(lw*1.6,lw*.3,ed); // edges are ground a little flat and catch the light
  #ifdef HI
  float sh=cloudLit(vW.xz)*sunLit(vW,n); vec3 p1=vO+T*.10,p2=vO+T*.34; float c1=texture2D(uNoise,p1.xy*.55+p1.z*.37+vU.y).r,c2=texture2D(uNoise,p2.zy*.33+p2.x*.21+vU.y*2.).r,cl=texture2D(uNoise,p2.xz*.4+p2.y*.3).g;
  // the far faces, seen through the near one: they flash as you walk past
  float f1=fac(T*3.1+n*4.3+vU.y*7.),f2=fac(T*5.3+n*2.7+vU.y*3.),ax=dot(p2,normalize(vec3(.8,.0,.6))),pl=texture2D(uNoise,vec2(ax*.9+vU.y*5.,p2.y*.10+f1)).g,pv=texture2D(uNoise,vec2(dot(p1,normalize(vec3(-.6,.1,.8)))*.6+vU.y*9.,p1.y*.07)).g; vec3 thru=skyAt(normalize(vec3(T.x,abs(T.y)*.8+.1,T.z))); vec3 rich=vC*vC*1.35+vC*.10,tip=mix(rich,mix(vC,vec3(1.),.25),h*h);
  float nl=dot(n,uSunDir); vec3 lit=(L*.7+uSunCol*sh*(.12+.75*max(nl,0.)+.25*max(-nl,0.)*h))*(.35+.85*smoothstep(0.,.75,h)); vec3 col=rich*lit*(.14+.8*f1+1.15*smoothstep(.42,.66,pl)+.5*smoothstep(.5,.62,pv)); col+=thru*tip*(.10+.42*h)*(.35+.8*f2)+uSunCol*sh*vC*pow(max(dot(T,uSunDir),0.),6.)*1.7; col+=vC*(smoothstep(.7,1.,c1)*.22+smoothstep(.7,1.,c2)*.2)*lit*(.4+.6*cl)+mix(vC,vec3(1.),.45)*lit*line*(.5+.5*h);
  float spark=step(.93,fac(vO*9.+n*3.))*smoothstep(.5,.12,length(fract(vO*9.+n*3.)-.5))*pow(max(dot(normalize(n+(vec3(fac(vO*9.),fac(vO*9.+5.),fac(vO*9.+9.))-.5)*.9),normalize(V+uSunDir)),0.),48.); vec3 H=normalize(V+uSunDir); col+=uSunCol*sh*(pow(max(dot(n,H),0.),130.)*2.6+spark*5.); col=mix(col,skyAt(R)*.9,clamp(fr*.6+.04,0.,1.)); col+=lampsAt(vW,n)*tip*.45;
  float g=vU.z*(.22+2.2*uNight)*(.82+.18*sin(t*.9+vU.y*40.)); col+=vC*g*(pow(1.-h,1.6)*1.1+.28+.7*c1*c1*(1.-h)+.35*fr+.25*f1+.5*line); gl_FragColor=vec4(outc(veil(col,vW)),1.);
  #else
  float f1=fac(T*3.1+n*4.3+vU.y*7.); vec3 col=(vC*vC*1.3+vC*.12)*(L+uSunCol*(.3+.7*max(dot(n,uSunDir),0.)))*(.5+.8*f1+.5*h)+skyAt(R)*(fr*.5+.05)+mix(vC,vec3(1.),.4)*L*line*.7+vC*vU.z*(.25+1.75*uNight)*(1.15-h*.6); vec4 f=fogAt(vW); gl_FragColor=vec4(outc(mix(col,f.rgb,f.a)),1.);
  #endif
}` }); m.userData.depth = M.base.userData.depth; return m; };

/** Painted leaves (see leafart.ts) for vines, ivy and tufts at the foot of walls. */
const leaf = () => plantMat(false, { band: new THREE.Vector4(-2, -1, 1e5, 1e5 + 1), bend: 0, bias: 0.25, trans: 0.6, cast: true });

export const MAT = { rock: once(rock), hung: once(hung), water: once(water), fall: once(fall), lava: once(lava), spill: once(spill), puff: once(puff), flame: once(flame), mote: once(mote), beam: once(beam), glass: once(glass), leaf: once(leaf) };
export { FU };
