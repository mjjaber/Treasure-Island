import * as THREE from 'three';
import { LIGHT_GLSL, makeMat, rawMat, SHADE_GLSL } from '../../materials';

/** Materials of the atolls and sandbars. Each is made once, when first needed. */
const once = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
/** Light that adds up, without hiding what is behind it. */
const ADD = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
const TURN = 'vec3 face(vec3 o,vec2 q){ vec3 f=normalize(uCam-o),x=normalize(cross(vec3(0.,1.,0.),f)),y=cross(f,x); return o+x*q.x+y*q.y; }';

/** Which lights of the islands burn, 0..1. Filled in every frame by `live`; `slot` hands out the places. */
export const ON = { value: new Array<number>(24).fill(0) };
const slots = new Map<string, number>();
/** The place of a light in `ON`. */
export const slot = (key: string) => { let n = slots.get(key); if (n === undefined) { n = slots.size % 24; slots.set(key, n); } return n; };

/**
 * Silk, wound and woven. sk = (metres around, metres along, light from inside, own number), sv = (how far it swings in metres, holes 0..1).
 */
export const silk = once(() => makeMat('base', {
  side: THREE.DoubleSide, vhead: 'attribute vec4 sk; attribute vec2 sv; varying vec4 vSk; varying float vHo;', fhead: 'varying vec4 vSk; varying float vHo;',
  vert: 'vSk=sk; vHo=sv.y;', wvert: '{ float a=sv.x,g=sin(t*.62+sk.w*6.)*.6+sin(t*1.37+sk.w*11.+wp.y*.3)*.3; wp.xz+=(uWind.xz*(.4*uWind.y+.55*g)+vec2(cos(sk.w*9.),sin(sk.w*9.))*.2*g)*a; }',
  cut: 'if(vHo>.01){ float h=texture2D(uNoise,vSk.xy*vec2(1.1,.055)+vSk.w).g*.72+texture2D(uRip,vSk.xy*vec2(.42,.05)+vSk.w).b*.5; if(h<vHo) discard; }',
  frag: /* glsl */ `{ vec2 q=vSk.xy; float fd=smoothstep(30.,4.,distance(vW,uCam)),a=texture2D(uRip,vec2(q.x*.10+q.y*.045,q.y*.52)).b,b=texture2D(uRip,vec2(q.x*.13-q.y*.06+.3,q.y*.71+.4)).b,c=texture2D(uNoise,vec2(q.x*.22+q.y*.3,q.y*3.7)).r,wd=sin(q.y*6.5+sin(q.x*.8+vSk.w*9.)*1.3+a*2.)*.5+.5,th=mix(.55,max(a,b)*.55+c*.42+wd*.16,.5+.5*fd); if(vHo>.01) th=mix(.35,1.,texture2D(uRip,q*vec2(.9,.06)+vSk.w).b*.7+c*.3);
    alb*=.50+.72*th; vec3 V=normalize(uCam-vW); float nv=abs(dot(gn,V)); n=normalize(gn+vec3(a-b,c-.5,b-a)*.38*fd); gloss=.18+.3*th; trans=.5;
    float beat=.72+.28*sin(t*(.7+.3*fract(vSk.w*7.))+vSk.w*40.); em=mix(vec3(.50,.36,.95),vec3(.98,.80,.92),nv*nv)*vSk.z*(.05+.62*uNight)*beat*(.22+.95*nv*nv)*(.2+1.1*(1.-th)*(1.-th)+.35*th); }`,
}));

/** Where the last big hop on a floating leaf was: x, z, moment. */
export const HOP = { value: new THREE.Vector3(0, 0, -99) };
/** Leaves that float. lf = (middle x, z, radius, how springy). They bob, dip under whoever stands on them, and quiver after a jump. */
export const pad = once(() => makeMat('base', {
  side: THREE.DoubleSide, uniforms: { uHop: HOP }, vhead: 'attribute vec4 lf; varying vec3 vLf; uniform vec3 uHop;', fhead: 'varying vec3 vLf;',
  vert: `vec2 d=p.xz-lf.xy,c=uCam.xz-lf.xy; float R=lf.z,h=t*.9+lf.x*1.7,on=smoothstep(R*1.25,R*.75,length(c))*smoothstep(3.4,1.6,uCam.y-p.y)*step(p.y,uCam.y); vLf=vec3(d/R,lf.w);
    p.y+=.035*sin(h)+dot(d,vec2(sin(h*.7),cos(h*.8)))*.012-on*(.07+dot(d,c)/(R*R)*.10); vec2 q=uHop.xy-lf.xy; float T=t-uHop.z; if(T>=0.&&T<3.&&dot(q,q)<R*R*1.3) p.y+=sin(T*13.-length(p.xz-uHop.xy)*1.6)*exp(-T*2.2)*.26*smoothstep(0.,.06,T);`,
  frag: /* glsl */ `{ vec2 q=vLf.xy; float r=length(q),a=atan(q.y,q.x),k=7.; float s=abs(fract(a/6.2832*k*2.)-.5)*2.,w1=smoothstep(.16/(r*1.3+.12),.0,1.-s)*smoothstep(1.,.7,r); float s2=abs(fract(a/6.2832*k*6.+sin(r*9.)*.08)-.5)*2.,w2=smoothstep(.72,1.,s2)*smoothstep(.3,.6,r); float nf=texture2D(uNoise,vW.xz*.35).g,cell=texture2D(uNoise,q*1.7+vLf.z).r;
    alb*=.66+.5*nf+.26*cell; alb=mix(alb,alb*1.55+vec3(.03,.04,.03),(w1*.75+w2*.3)*smoothstep(.97,.88,r)); alb=mix(alb,vec3(.30,.16,.26),smoothstep(.62,.8,nf)*.35*step(.3,r)); { float in1=smoothstep(.97,.88,r); w1*=in1; w2*=in1; } n=normalize(gn+vec3(q.x,0.,q.y)*(w1*.4-w2*.12)*(gn.y>0.?1.:-1.)+vec3(cell-.5,0.,nf-.5)*.35); gloss=.34-.2*w1; trans=.35; if(vLf.z>0.) em+=vec3(.10,.38,.34)*uNight*(w1*.8+w2*.35)*(.7+.3*sin(t*1.1+vLf.z)); }`,
}));

/**
 * Halos and pools of light that can be switched. iA = (place, size), iB = (colour, kind), iC = (place in ON or -1 = always, strength, only at night, flat on the ground).
 */
export const halo = once(() => rawMat({ ...ADD, uniforms: { uOn: ON }, vertexShader: LIGHT_GLSL + TURN + /* glsl */ `
attribute vec4 iA,iB,iC; uniform float uOn[24]; varying vec2 vQ; varying vec3 vC; varying float vK;
void main(){ float on=iC.x<-.5?1.:uOn[int(iC.x+.5)]; on*=iC.y*mix(1.,uNight,iC.z); float t=uFogP.w; on*=.88+.12*sin(t*2.1+iA.x)*sin(t*3.7+iA.z); vQ=position.xy; vK=iB.w; vec4 f=fogAt(iA.xyz); vC=iB.rgb*iB.rgb*on*(1.-f.a*.8); vec3 p=iC.w>.5?iA.xyz+vec3(position.x,0.,position.y)*iA.w:face(iA.xyz,position.xy*iA.w); if(iC.w<.5) p+=normalize(uCam-p)*min(.5,iA.w*.3); gl_Position=on<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
varying vec2 vQ; varying vec3 vC; varying float vK; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; float m=vK<.5?e*e*(.22+2.6*exp(-r*22.)):vK<1.5?e*e*.5:smoothstep(.0,.3,e)*smoothstep(1.,.55,e)*.5; gl_FragColor=vec4(outc(vC*m),0.); }` }));

/**
 * Moths that glow. iA = (where one sits by day, own number), iB = (x, z of the middle of its rounds, radius, height), iC = (colour, size), iD = lamp it prefers (place in ON, x, y, z).
 */
export const swarm = once(() => rawMat({ ...ADD, uniforms: { uOn: ON }, vertexShader: LIGHT_GLSL + TURN + /* glsl */ `
attribute vec4 iA,iB,iC,iD; uniform float uOn[24]; varying vec2 vQ; varying vec4 vC;
void main(){ float t=uFogP.w,s=iA.w,s2=fract(s*57.31),s3=fract(s*113.7),k=smoothstep(s*.55+.05,s*.55+.4,uNight); if(k<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float lit=iD.x<-.5?0.:uOn[int(iD.x+.5)]*step(s2,.8); vec2 c=mix(iB.xy,iD.yw,lit); float R=mix(iB.z*(.55+.45*sin(t*.09+s*50.)),.8+2.6*s3,lit),a=t*(.16+.3*s2)*(s3>.35?1.:-1.)*(1.+2.2*lit)+s*6.283*19.;
  vec3 o=vec3(c.x+cos(a)*R,mix(.5+iB.w*pow(.5+.5*sin(t*(.05+.05*s3)+s*61.),1.5),iD.z+sin(t*.8+s*40.)*1.6,lit),c.y+sin(a)*R*(.8+.2*s2)); o+=vec3(sin(t*2.3+s*70.),sin(t*3.1+s*90.)*.8,cos(t*2.7+s*80.))*.22+vec3(sin(t*.7+s*30.),0.,cos(t*.6+s*20.))*.7;
  vec3 p=mix(iA.xyz,o,k*k*(3.-2.*k)); float d=distance(p,uCam),z=max(iC.w*(.7+.7*s3),d*.0019),fl=.28+.72*abs(sin(t*(9.+5.*s2)+s*60.)),b=sin(t*2.3+s*9.)*.7; vec2 q=vec2(position.x*fl,position.y); q=vec2(q.x*cos(b)-q.y*sin(b),q.x*sin(b)+q.y*cos(b)); vec4 f=fogAt(p); vQ=position.xy; vC=vec4(iC.rgb*iC.rgb*(.75+.5*sin(t*1.3+s*77.))*k*(1.-f.a)*smoothstep(.9,3.2,d),smoothstep(22.,7.,d)); gl_Position=projectionMatrix*viewMatrix*vec4(face(p,q*z*1.9),1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
varying vec2 vQ; varying vec4 vC; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; vec2 q=vec2(abs(vQ.x),vQ.y)*1.9; float w=max(smoothstep(1.,.75,length((q-vec2(.50+q.y*.12,.26))/vec2(.46,.42))),smoothstep(1.,.75,length((q-vec2(.34,-.28))/vec2(.34,.42)))),e=1.-r; float m=e*e*(.16+1.5*exp(-r*26.))*(1.-.5*vC.a)+w*.95*vC.a; gl_FragColor=vec4(outc(vC.rgb*m*1.9),0.); }` }));

/** The light that wakes in the lagoon at night. wa = depth here 0..1. It gathers in threads, and rings run through it from whoever moves. */
export const glimmer = once(() => rawMat({ ...ADD, vertexShader: LIGHT_GLSL + 'attribute float wa; varying vec3 vW; varying float vA,vF; void main(){ vW=position; vA=wa; vec4 f=fogAt(vW); vF=(1.-f.a)*uNight; gl_Position=uNight<.03?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: LIGHT_GLSL + /* glsl */ `
uniform sampler2D uNoise,uRip; varying vec3 vW; varying float vA,vF;
void main(){ float t=uFogP.w; vec2 p=vW.xz; vec2 w=(texture2D(uNoise,p*.011+t*.0021).ga-.5)*7.; float big=texture2D(uNoise,(p+w)*.017-t*.0013).g,cl=smoothstep(.40,.66,big),th=texture2D(uRip,(p+w)*.045+vec2(t*.004,-t*.003)).b,fi=texture2D(uRip,(p-w)*.16-t*.006).b; vec2 d=p-uCam.xz; float L=length(d),near=exp(-L*.16)*smoothstep(5.,1.2,uCam.y),ring=pow(.5+.5*sin(L*2.3-t*4.2),6.)*near;
  float a=cl*(.10+.55*th*th+.5*fi*fi*fi)+.10*th*fi+ring*(.25+.6*fi)+near*.16; float sp=step(.965,texture2D(uNoise,p*.71+floor(t*1.6)*.37).r)*cl; vec3 c=mix(vec3(.02,.42,.55),vec3(.34,.34,.95),smoothstep(.35,.75,texture2D(uNoise,p*.008+.4).g+w.x*.03)); gl_FragColor=vec4(outc(c*(a*1.35+sp*.8)*vA*vF),0.); }` }));

/** The moon that fills the gate: uOn[slot] = how much. uv = -1..1 across. */
export const moonglass = once(() => rawMat({ ...ADD, uniforms: { uOn: ON, uWho: { value: slot('moth/gate') } }, vertexShader: LIGHT_GLSL + 'uniform float uOn[24]; uniform int uWho; varying vec2 vU; varying vec3 vW; varying float vA; void main(){ vU=uv; vW=position; vA=uOn[uWho]; gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: LIGHT_GLSL + /* glsl */ `
uniform sampler2D uNoise,uRip; varying vec2 vU; varying vec3 vW; varying float vA;
void main(){ float t=uFogP.w,r=length(vU); if(r>1.) discard; float op=smoothstep(r-.25,r+.05,vA*1.3),z=sqrt(max(0.,1.-r*r)); vec2 q=vU/(1.+z*.6); float sea=texture2D(uNoise,q*.33+.17).g,cr=texture2D(uNoise,q*1.3+.4).r,wob=texture2D(uRip,vU*.35+vec2(t*.02,-t*.016)).b; float m=.15+.46*smoothstep(.40,.60,sea+.12*(cr-.5))+.12*cr; m*=.62+.38*z; float rim=smoothstep(.86,1.,r)*(.8+.4*wob)+pow(.5+.5*sin(r*16.-t*2.4),8.)*.12; float al=op*(.55+.25*z); gl_FragColor=vec4(outc(mix(vec3(.55,.70,1.),vec3(1.,.95,.80),m*1.2)*(m*.92+rim*.9)*op),al*.95); }` }));

/**
 * The great moth. mw = (side -1..1 (0 = body), metres from the shoulder, which part: 0 body 1 front wing 2 back wing 3 feeler, place across the wing 0..1).
 * uWg = (wing beat, strength of the beat, folded 0..1, light 0..1).
 */
export const WG = { value: new THREE.Vector4(0, 0, 1, 0) };
export const moth = once(() => makeMat('base', {
  side: THREE.DoubleSide, uniforms: { uWg: WG }, vhead: 'attribute vec4 mw; uniform vec4 uWg; varying vec4 vMw; varying vec2 vMu;', fhead: 'varying vec4 vMw; varying vec2 vMu; uniform vec4 uWg;',
  vert: /* glsl */ `vMw=mw; vMu=uv; if(mw.z>.5&&mw.z<2.5){ float e=mw.x,back=step(1.5,mw.z),s=mw.y; vec3 o=vec3(e*.34,.16-.06*back,back*.55-.28); vec3 q=p-o; float fo=uWg.z; 
      float f=(back>.5?-.5:-1.42)*fo*e; { float c=cos(f),z=sin(f); q=vec3(q.x*c+q.z*z,q.y,q.z*c-q.x*z); n=vec3(n.x*c+n.z*z,n.y,n.z*c-n.x*z); } q.y+=(back>.5?.02:.10)*fo;
      float b=sin(uWg.x-s*.30-back*.35)*uWg.y*(1.-fo*.94)+.10*(1.-fo)-fo*.10; b+=s*.045*cos(uWg.x-s*.3)*uWg.y; { float c=cos(b),z=sin(b); q=vec3(q.x*c-e*q.y*z,q.y*c+e*q.x*z,q.z); n=vec3(n.x*c-e*n.y*z,n.y*c+e*n.x*z,n.z); } p=o+q; }
    else if(mw.z>2.5){ p.y+=.05*mw.y*sin(t*1.9+mw.x*2.)*(1.+uWg.y); p.x+=.03*mw.y*sin(t*1.3+mw.x); } else p.y+=.02*sin(t*1.1)*smoothstep(0.,1.5,p.z);`,
  cut: 'if(vMw.z>.5&&vMw.z<2.5){ float e=vMu.y+.035*sin(vMu.x*38.)*smoothstep(.5,1.,vMu.y)+.05*texture2D(uNoise,vMu*vec2(2.3,.9)).g; if(e>1.015) discard; }',
  frag: /* glsl */ `{ float d=length(uCam-vW); if(vMw.z>.5&&vMw.z<2.5){ float u=vMu.x,v=vMu.y,bk=step(1.5,vMw.z); float fan=abs(fract(u*9.+v*.7)-.5)*2.,ve=smoothstep(.13,.0,1.-fan)*smoothstep(.06,.3,v),sc=texture2D(uNoise,vMu*vec2(7.,5.)).r,so=texture2D(uNoise,vMu*vec2(1.3,1.1)+.3).g;
      // bands: dark at the shoulder, silver, a dark wave, a pale hem with moons
      float w=v+.05*sin(u*9.+bk*2.)+.05*(so-.5); vec3 c=mix(vec3(.20,.15,.22),vec3(.62,.56,.66),smoothstep(.10,.42,w)); c=mix(c,vec3(.24,.19,.33),smoothstep(.55,.61,w)*smoothstep(.72,.66,w)); c=mix(c,vec3(.80,.74,.76),smoothstep(.74,.80,w)); c=mix(c,vec3(.17,.14,.25),smoothstep(.925,.955,w));
      vec2 ey=(vMu-vec2(bk>.5?.50:.40,bk>.5?.50:.52))*vec2(bk>.5?2.9:2.7,bk>.5?4.8:5.6); float er=length(ey); vec3 eye=mix(vec3(.05,.04,.09),vec3(.07,.24,.30),smoothstep(.16,.58,er+.18*ey.y)); eye=mix(eye,vec3(.30,.52,.55),smoothstep(.30,.36,er)*smoothstep(.56,.40,er)*smoothstep(-.1,.5,ey.y)*.8); eye=mix(eye,vec3(.72,.56,.34),smoothstep(.60,.66,er)); eye=mix(eye,vec3(.13,.09,.16),smoothstep(.76,.86,er)); float ek=smoothstep(1.04,.98,er); c=mix(c,eye,ek);
      alb=c*(.70+.5*sc)*(1.-.25*ve); trans=.55; gloss=.12; float gl=uWg.w; em=(vec3(.10,.62,.72)*(ve*.9+smoothstep(.28,.40,er)*smoothstep(.72,.5,er)*1.5)+vec3(.95,.72,.42)*smoothstep(.60,.66,er)*smoothstep(.9,.8,er)*.9+vec3(.5,.45,.85)*smoothstep(.80,.9,w)*.35)*gl*(.8+.2*sin(t*1.7+v*5.)); }
    else { float fu=texture2D(uNoise,vW.xz*2.3+vW.y*1.9).r; alb*=.62+.75*fu; n=normalize(n+(vec3(fu,texture2D(uNoise,vW.zy*3.1).r,texture2D(uNoise,vW.xy*3.3).r)-.5)*.9); trans=.25; em=alb*uWg.w*(.20+.9*pow(1.-abs(dot(gn,normalize(uCam-vW))),2.))+vC.rgb*vC.a*(.3+2.*uWg.w); } }`,
}));

/** Nets, lace and wool. nt = (metres across, metres along, how far it swings, kind: 0 = net, 1 = knitted with stripes). */
export const net = once(() => makeMat('base', {
  side: THREE.DoubleSide, vhead: 'attribute vec4 nt; varying vec4 vNt;', fhead: 'varying vec4 vNt;', vert: 'vNt=nt;',
  wvert: '{ float g=sin(t*.8+wp.x*.7+wp.z*.5)*.6+sin(t*1.9+wp.y*1.3)*.3; wp.xz+=(uWind.xz*(.5*uWind.y+.5*g)+vec2(.3,.2)*g)*nt.z; }',
  cut: 'if(vNt.w<.5){ vec2 q=vec2(vNt.x+vNt.y,vNt.x-vNt.y)*7.2; float w=clamp(max(fwidth(q.x),fwidth(q.y))*.62,.075,.36); vec2 f=abs(fract(q+.06*sin(q.yx*.7))-.5); if(max(f.x,f.y)<.5-w) discard; }',
  frag: /* glsl */ `if(vNt.w<.5){ float c=texture2D(uNoise,vNt.xy*.8).g; alb*=.6+.8*c; } else { vec2 q=vNt.xy*vec2(26.,30.); float k=abs(fract(q.x+abs(fract(q.y)-.5)*.9)-.5)*2.,fd=smoothstep(16.,3.,distance(vW,uCam)); alb*=mix(.85,.55+.55*k,fd); n=normalize(gn+vec3(k-.5,abs(fract(q.y)-.5)-.25,0.)*.5*fd); }`,
}));

/** The late boats: middle x, z, turn, and how much they are here (0 = gone). */
export const LATE = { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)) };
/** Things that float. af = (middle x, z, own number, who: -1 = drifts on the spot, 0..2 = a late boat, built around 0, 0). Their lamps shine through the colour's fourth number. */
export const afloat = once(() => makeMat('base', {
  side: THREE.DoubleSide, uniforms: { uLate: LATE }, vhead: 'attribute vec4 af; uniform vec4 uLate[3]; varying float vGo;', fhead: 'varying float vGo;',
  vert: /* glsl */ `{ float s=af.z*6.283,big=af.w>-.5?1.:0.; vec2 o=af.xy; vec3 q=p; vGo=1.; float a; if(big<.5){ q.xz-=o; a=.5*sin(t*.13+s)+.2*sin(t*.31+s*2.); o+=vec2(sin(t*.10+s*3.),cos(t*.085+s*5.))*.55; } else { vec4 L=uLate[int(af.w+.5)]; o=L.xy; a=L.z+.05*sin(t*.5+s); vGo=L.w; }
    float r=.035*sin(t*1.1+s*2.)+.02*sin(t*1.9+s),h=.045*sin(t*.9+s*4.)+.02*sin(t*1.7+s); q.y+=q.x*r+q.z*r*.6; float c=cos(a),z=sin(a); q=vec3(q.x*c+q.z*z,q.y+h,q.z*c-q.x*z); n=vec3(n.x*c+n.z*z,n.y,n.z*c-n.x*z); p=q+vec3(o.x,0.,o.y); if(vGo<.01) p=vec3(0.,-60.,0.); c4.a*=.8+.2*sin(t*2.3+s*9.)*sin(t*3.9+s); }`,
  cut: 'if(vGo<.99&&fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.99,78.2)))*43758.5)>vGo) discard;', frag: 'em*=.75+.6*texture2D(uNoise,vW.xz*.9+vW.y).g; trans=max(trans,vC.a*.6);',
}));

/** Mist over the water. iA = (place, half its width), iB = (own number, strength, height to width, metres it wanders). */
export const mist = once(() => rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: LIGHT_GLSL + TURN + /* glsl */ `
attribute vec4 iA,iB; varying vec2 vQ; varying vec4 vF; varying float vS,vA;
void main(){ float t=uFogP.w,s=iB.x; vec3 o=iA.xyz+vec3(sin(t*.031+s*40.),0.,cos(t*.026+s*70.))*iB.w; vec3 f=uCam-o; f.y*=.25; f=normalize(f+vec3(0.,1e-4,0.)); vec3 x=normalize(cross(vec3(0.,1.,0.),f)); vec3 p=o+x*position.x*iA.w+vec3(0.,1.,0.)*(position.y*.5+.42)*iA.w*iB.z; float d=distance(o.xz,uCam.xz); vQ=position.xy; vS=s; vF=fogAt(p); vA=iB.y*smoothstep(iA.w*.55,iA.w*1.5,d)*smoothstep(170.,90.,d)*mix(1.,.62,uNight)*(.8+.2*sin(t*.11+s*30.)); vF.rgb=mix(vF.rgb,uAmbSky*.8+uSunCol*.16,.45); gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
uniform sampler2D uNoise; varying vec2 vQ; varying vec4 vF; varying float vS,vA;
void main(){ float t=uFogP.w; vec2 u=vec2(vQ.x*.34,vQ.y*.13)+vS*vec2(7.3,3.1); float n=texture2D(uNoise,u+vec2(t*.0028,0.)).g*.62+texture2D(uNoise,u*2.7-vec2(t*.0042,t*.001)).g*.38; float e=(1.-vQ.x*vQ.x)*smoothstep(-1.,-.55,vQ.y)*smoothstep(1.,-.35,vQ.y); float al=smoothstep(.20,.78,n+e*.42-.22)*e*vA; if(al<.004) discard; gl_FragColor=vec4(outc(vF.rgb)*al,al); }` }));

/** The mist over the whole place: a bell that hides the sky and what lies beyond, thick at the water, thin above. Its middle is the island; it clears as you leave. */
export const veil = once(() => rawMat({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: LIGHT_GLSL + /* glsl */ `
varying vec3 vP; varying float vA; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; float R=length(modelMatrix[0].xyz); vA=smoothstep(R*1.02,R*.52,distance(uCam.xz,modelMatrix[3].xz))*(uFogP.z>.5?0.:1.); gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w; }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
uniform sampler2D uNoise; varying vec3 vP; varying float vA; void main(){ vec3 v=normalize(vP-uCam); float t=uFogP.w,h=max(v.y,0.),s=max(dot(v,uSunDir),0.),q=0.;
#ifdef HI
 vec2 u=v.xz/(h+.35); q=texture2D(uNoise,u*.21+vec2(t*.0011,0.)).g*.65+texture2D(uNoise,u*.57-vec2(0.,t*.0019)).g*.35-.5;
#endif
 vec3 f=mix(uFogCol,uFogSun,s*s*.5); f=mix(f,(uAmbSky*.95+uSunCol*.10)*mix(1.,.55,uNight),smoothstep(.02,.7,h)*.75)*(1.+q*.35); f+=uSunCol*(smoothstep(.9988,.9994,s)*.55+.16*pow(s,40.))*(1.-uNight*.3);
 float a=(mix(.985,mix(.86,.52,uNight),smoothstep(.03,.75,h+q*.22)))*vA; gl_FragColor=vec4(outc(f)*a,a); }` }));

/** Rings on still water under something that drips. iA = (place, widest), iB = (seconds between two drops, own number, strength, 0). */
export const rings = once(() => rawMat({ ...ADD, vertexShader: LIGHT_GLSL + /* glsl */ `
attribute vec4 iA,iB; varying vec2 vQ; varying float vU,vA,vR; void main(){ float t=uFogP.w/iB.x+iB.y*17.; vU=fract(t); float R=iA.w*(.25+.75*vU); vec3 p=iA.xyz+vec3(position.x*R,0.,position.y*R); vQ=position.xy; vR=R; float d=distance(p,uCam); vA=iB.z*(1.-vU)*(1.-fogAt(p).a)*smoothstep(46.,20.,d); gl_Position=vA<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
varying vec2 vQ; varying float vU,vA,vR; void main(){ float r=length(vQ); if(r>1.) discard; float w=.05/vR,a=exp(-pow((r-.94)/w*.6,2.))+.6*exp(-pow((r-.94+2.6*w)/w*.6,2.)); float s=.55+.45*dot(vQ/max(r,.01),vec2(.6,-.8)); gl_FragColor=vec4(outc((uAmbSky*.5+uSunCol*.25)*a*s*vA),0.); }` }));

/** Clear glass: only its edges and the sun in it can be seen. */
export const glass = once(() => rawMat({ ...ADD, vertexShader: LIGHT_GLSL + 'varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: LIGHT_GLSL + /* glsl */ `
varying vec3 vW,vN; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vW); float f=pow(1.-abs(dot(n,v)),2.4),s=pow(abs(dot(n,normalize(v+uSunDir))),160.)*3.,w=smoothstep(.02,0.,abs(fract(atan(n.x,n.z)*.955+.2)-.5)-.07)*smoothstep(.1,.5,n.y+.4)*.16; gl_FragColor=vec4(outc((uAmbSky*.95+uSunCol*.16)*(f*.95+.03+w)+uSunCol*s)*(1.-fogAt(vW).a),f*.22); }` }));

/** The tea party: x = how many things have been done well, y = seconds since the last of them, z = seconds since a mistake, w = asleep 0..1. uGuest: how far the one with the borrowed hat has got. */
export const TEA = { value: new THREE.Vector4(0, 999, 999, 0) }, GUEST = { value: 0 };
/**
 * Crabs with manners. Each is built around its own seat and looks to -z. cb = (seat, turn), cp = (joint, part + 8 * own number).
 * Parts: 0 body, 1 left claw, 2 right claw (with a cup), 3 eyes, 4 hat, 5 cup, 6 legs.
 */
export const crabs = once(() => makeMat('base', {
  uniforms: { uTea: TEA, uGuest: GUEST }, vhead: /* glsl */ `attribute vec4 cb,cp; uniform vec4 uTea; uniform float uGuest; void rX(inout vec3 v,float a){ float c=cos(a),s=sin(a); v.yz=vec2(v.y*c-v.z*s,v.y*s+v.z*c); } void rY(inout vec3 v,float a){ float c=cos(a),s=sin(a); v.xz=vec2(v.x*c+v.z*s,v.z*c-v.x*s); } void rZ(inout vec3 v,float a){ float c=cos(a),s=sin(a); v.xy=vec2(v.x*c-v.y*s,v.x*s+v.y*c); }`,
  vert: /* glsl */ `{ float id=floor(cp.w/8.+.01),pt=cp.w-id*8.,s=fract(sin(id*12.9898+3.)*43758.5)*6.283,sl=uTea.w,bad=smoothstep(6.,4.6,uTea.z),tt=t*(.9+.16*sin(s)),calm=(1.-bad)*(1.-sl),clap=step(3.5,uTea.x)*smoothstep(9.,6.5,uTea.y)*smoothstep(.0,.3,uTea.y-.12*fract(s*3.)),e=sign(cp.x); vec3 q=p-cp.xyz,m=n,d=uCam-cb.xyz; float cy=cos(cb.w),sy=sin(cb.w); d=vec3(d.x*cy-d.z*sy,d.y-.5,d.x*sy+d.z*cy); float near=smoothstep(15.,10.,length(d)),want=max(near*max(smoothstep(.1,.35,sin(tt*.33+s*3.)),step(.5,uTea.x)*step(uTea.y,3.)),bad),look=clamp(mix(.7*sin(tt*.41+s)*sin(tt*.13+s*2.),atan(-d.x,-d.z),want),-1.3,1.3)*(1.-sl),up=clamp(atan(d.y,length(d.xz)),-.3,.6)*want*(1.-sl);
    if(pt>2.5&&pt<3.5){ q.y*=1.-.62*sl-.08*smoothstep(.985,1.,sin(tt*1.3+s*5.)); rX(q,up*.55-.9*sl); rX(m,up*.55-.9*sl); rY(q,look*.9); rY(m,look*.9); }
    if(pt<2.5&&pt>.5){ float u=fract(tt*.055+s*.37),sip=pt>1.5&&id<7.5?smoothstep(0.,.07,u)*smoothstep(.30,.2,u)*calm*(1.-clap):0.,wv=(.06*sin(tt*1.1+s+pt*2.)+.10*max(0.,sin(tt*.6+s*2.+pt))*sin(tt*3.1))*calm,c=clap*(.34+.38*sin(t*17.+s+id)); float a=.55*sip+wv+.45*clap-.25*sl+.3*bad,b=-e*(.62*sip+c); rX(q,a); rX(m,a); rY(q,-b); rY(m,-b); }
    if(pt>4.5&&pt<5.5){ float u=fract(tt*.055+s*.37),sip=smoothstep(0.,.07,u)*smoothstep(.30,.2,u)*calm*(1.-clap),wv=(.06*sin(tt*1.1+s+4.)+.10*max(0.,sin(tt*.6+s*2.+2.))*sin(tt*3.1))*calm,a=.55*sip+wv-.25*sl+.3*bad; rX(q,a); rX(m,a); rY(q,e*.62*sip); rY(m,e*.62*sip); q=mix(q,vec3(0.,-.25,.1),step(.1,clap+sl)); if(clap+sl>.1) q*=.0; }
    if(pt>3.5&&pt<4.5){ float k=step(.5,uTea.x)*step(uTea.x,1.5)*smoothstep(.1,.45,uTea.y-fract(s*7.)*.5)*smoothstep(2.1,1.5,uTea.y-fract(s*7.)*.5); k=max(k,.9*step(3.5,uTea.x)*max(0.,sin(t*3.+s))*smoothstep(12.,8.,uTea.y)); q.y+=k*.20; rZ(q,k*.35); rX(q,.22*sl); rX(m,.22*sl); if(id>7.5&&id<8.5) q*=smoothstep(0.,.08,uGuest); }
    if(pt>5.5){ rX(q,.10*sin(tt*.8+s+cp.x*9.+cp.z*20.)*calm*step(id,7.5)); } q+=cp.xyz;
    if(pt<5.5){ float by=look*.20,br=.008*sin(tt*(sl>.5?.9:1.8)+s)*(1.+2.*sl)-.035*sl+.07*exp(-uTea.z*5.); q.y+=br+.03*clap*abs(sin(t*8.5+s)); rY(q,by); rY(m,by); rZ(q,.03*sin(tt*.7+s)*calm+.10*sl*sin(s*3.)); q.z-=.02*bad; } if(id>7.5){ q.y+=.02*abs(sin(tt*5.+s))*step(.9,sin(tt*.5+s)); if(id<8.5) q.z-=uGuest*1.1+.02*sin(t*14.)*smoothstep(0.,.2,uGuest)*smoothstep(1.,.8,uGuest); }
    n=vec3(m.x*cy+m.z*sy,m.y,m.z*cy-m.x*sy); p=vec3(q.x*cy+q.z*sy,q.y,q.z*cy-q.x*sy)+cb.xyz; }`,
}));

/** Letters in bottles on long strings. iA = (where it hangs, own number), iB = (colour of its glass, size); ak = 1 on the letter inside. At night they shine, and the wind runs through them as light. */
export const bottles = once(() => rawMat({ ...ADD, side: THREE.FrontSide, vertexShader: LIGHT_GLSL + /* glsl */ `
attribute vec4 iA,iB; attribute float ak; varying vec3 vW,vN,vC,vL; varying float vK,vG;
void main(){ float t=uFogP.w,s=iA.w*6.283,g=sin(t*.8-iA.x*.35-iA.z*.3)*.55+sin(t*2.3+s)*.2,a=s+.7*sin(t*.6+s*3.),c=cos(a),d=sin(a); vec3 p=position*iB.w,n=normal; p.xz=vec2(p.x*c+p.z*d,p.z*c-p.x*d); n.xz=vec2(n.x*c+n.z*d,n.z*c-n.x*d); vec2 w=uWind.xz*(.25+.6*uWind.y)*(g+.35)+.12*vec2(sin(t*1.7+s*2.),cos(t*1.4+s*5.)); p.xz-=w*p.y; p+=iA.xyz+vec3(0.,.05*g,0.); vW=p; vN=n; vC=iB.rgb*iB.rgb; vL=lightAt(p,n); vK=ak; vG=uNight*(.45+.75*pow(.5+.5*sin(t*.7-iA.x*.33-iA.z*.27),3.)+.12*sin(t*3.1+s*7.)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
varying vec3 vW,vN,vC,vL; varying float vK,vG; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vW); vec4 f=fogAt(vW); float e=pow(1.-clamp(dot(n,v),0.,1.),2.),s=pow(max(dot(n,normalize(v+uSunDir)),0.),90.); vec3 c; float a=1.;
  if(vK>.5) c=(vK>1.5?vec3(.24,.13,.07):vec3(.82,.70,.48))*vL+vec3(1.25,.78,.30)*vG*(vK>1.5?.1:1.); else { a=.26+.5*e; c=vC*vL*(.35+.9*e)+uAmbSky*e*.35+uSunCol*s*1.6+(vC*.9+vec3(.25,.14,.04))*vG*(.35+.6*e); }
  gl_FragColor=vec4(outc(mix(c,f.rgb*a,f.a)),a); }` }));

/** The brass gentleman. uGa = (head: turn, nod, awake 0..1, eyes shut 0..1), uGb = (key, wheels, needle, fingers: all angles), uGp = (his neck, which way he looks). */
export const GENT = { uGa: { value: new THREE.Vector4() }, uGb: { value: new THREE.Vector4() }, uGp: { value: new THREE.Vector4() } };
// old brass: the sky in it, worn bright where it bulges, green where the rain stands
const BRASS = /* glsl */ `{ float g1=texture2D(uNoise,vB.xz*.11+vB.y*vec2(.07,.15)).g,g2=texture2D(uNoise,vB.xy*.43+vB.z*vec2(.31,.17)).g,g3=texture2D(uNoise,vec2(vB.x+vB.z,vB.y*.09)*.6).g,metal=smoothstep(.02,.10,vC.r-vC.b);
  float pat=smoothstep(.60,.74,g1*.5+g2*.2+g3*.42+.05*gn.y)*metal; vec3 m=normalize(mix(gn,n,.22)),v=normalize(vW-uCam),r=reflect(v,m); alb=mix(alb,vC.rgb*(.86+.28*g2),.72*metal); n=mix(n,m,.7*metal);
  float h=r.y+(.5-g2)*.10,f=pow(1.-clamp(-dot(v,m),0.,1.),4.); vec3 env=mix(uAmbGnd*.75+uSunCol*.10,uAmbSky*1.5,smoothstep(.02,.24,h)); env*=1.-.72*exp(-h*h*46.); env=mix(env,uAmbSky*.62,smoothstep(.45,.98,h)); env+=uSunCol*(1.1*smoothstep(.93,.99,dot(r,uSunDir))+.20*smoothstep(.25,.9,dot(r,uSunDir)));
  em+=mix(alb*alb*2.6+alb*.35,vec3(1.),f*.45)*env*(.50+.5*f)*(1.-.94*pat)*metal; gloss=mix(mix(gloss,.55,metal),.05,pat); alb=mix(alb*mix(1.,.50,metal),vec3(.13,.33,.27)*(.55+.9*g2),pat*.62); }`;
export const gent = once(() => makeMat('base', { uniforms: GENT, vhead: 'attribute vec4 gr; uniform vec4 uGa,uGb,uGp; varying vec3 vB; vec3 spin(vec3 v,vec3 a,float w){ float c=cos(w),s=sin(w); return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c); }', fhead: 'varying vec3 vB;',
  // gr = (middle of what turns, kind): 0 fixed, 1..49 wheel (25 = still), 99 needle, -1 key, -2 head, -3 eyes
  vert: /* glsl */ `vB=position; { vec3 ax,rt=vec3(cos(uGp.w),0.,-sin(uGp.w)),up=vec3(0.,1.,0.); float w=gr.w; if(w>.5||(w<-.5&&w>-1.5)){ float a=w<0.?uGb.x:w>50.?uGb.z:uGb.y*(w-25.); vec3 o=gr.xyz-uGp.xyz; ax=normalize(vec3(o.x,0.,o.z))*(w<0.?1.:-1.); p=gr.xyz+spin(p-gr.xyz,ax,a); n=spin(n,ax,a); } else if(w<-1.5){ if(w<-2.5){ p.y=mix(p.y,gr.y,uGa.w*.93); c4.a*=uGa.z; } p=spin(spin(p-uGp.xyz,rt,uGa.y),up,uGa.x)+uGp.xyz; n=spin(spin(n,rt,uGa.y),up,uGa.x); } }`, frag: BRASS }));
/** His hand, built around its palm with the fingers towards -z. fj = (first joint y, z, second y, z), fk = (third y, z, how many joints move this part, own number). */
export const palm = once(() => makeMat('base', { uniforms: GENT, vhead: 'attribute vec4 fj,fk; uniform vec4 uGa,uGb; varying vec3 vB; void hinge(inout vec3 p,inout vec3 n,vec2 o,float a){ float c=cos(a),s=sin(a); p.yz=o+vec2((p.y-o.x)*c-(p.z-o.y)*s,(p.y-o.x)*s+(p.z-o.y)*c); n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); }', fhead: 'varying vec3 vB;',
  vert: 'vB=position; { float a=uGb.w*(1.+.16*sin(fk.w*9.))+(.025*sin(t*.8+fk.w*4.)+.02*sin(t*2.1+fk.w*7.))*(.25+uGa.z); if(fk.z>2.5) hinge(p,n,fk.xy,a*1.05); if(fk.z>1.5) hinge(p,n,fj.zw,a*1.15); if(fk.z>.5) hinge(p,n,fj.xy,a*.85); }', frag: BRASS }));
