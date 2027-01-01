import * as THREE from 'three';
import { makeMat, type MatOpt } from './materials';
import { Rng } from '../core/rng';
import { TAU } from '../core/math';

/**
 * Materials and textures of the reef. Every coral, sponge and anemone shares one material, so that a whole garden is a
 * handful of draw calls: the geometry says which palette slot a vertex uses, the instance says which palette row.
 *
 * Geometry attribute `aux` (4 bytes):  x = palette slot + 8 * distance class,  y = how much it sways,  z = towards the tip colour,  w = relief pattern.
 * Instance colour (3 floats):          r = palette row * 8 + slot shift + random fraction,  g = plant height (kelp),  b = grown 0..1.
 */

/** Distance classes: how a thing comes and goes with distance, so that nothing pops. */
export const CLS = { rock: 0, near: 1, far: 2, small: 3, tiny: 4 } as const;
/** Relief patterns. */
export const PAT = { none: 0, brain: 1, polyp: 2, fuzz: 3, spots: 4 } as const;

/** Patterns of the sunken places: mosaic floor, fluted columns, bronze, iron. */
export const SITE = { mosaic: 5, flute: 6, bronze: 7, iron: 8 } as const;

// ---------------------------------------------------------------- colours
const lin = (h: number) => new THREE.Vector3((((h >> 16) & 255) / 255) ** 2, (((h >> 8) & 255) / 255) ** 2, ((h & 255) / 255) ** 2);
/** Six colour stories. A garden keeps to one or two of them. Slots: 1 branching and table, 2 fans and soft corals, 3 brain and leather, 4 sponges, 5 lips, whips and anemones, then the colour of the tips. */
const STORIES = [
  [0xff7f6e, 0xe0449a, 0xffc14a, 0xff8a35, 0x8d5fe0, 0xfff0d8], // sunset
  [0x35cfc0, 0xff86b4, 0xb9e04a, 0xffd84f, 0xb08cff, 0xeafff0], // lagoon
  [0x8a58dc, 0xe6399b, 0xc8a2ff, 0xff9440, 0x46dff0, 0xffe6fa], // royal
  [0xe6ad35, 0xee4f45, 0xa6cc4a, 0xffb27a, 0x25b5a5, 0xfff4c8], // gold
  [0xff6f95, 0xa24fd0, 0xffb894, 0xffd058, 0x6fe3b4, 0xfff2f2], // rose
  [0x4a7dff, 0xff4fc0, 0x3fe8f5, 0x8f5bff, 0x5cffa8, 0xe0ffff], // deep: glows the most
];
export const ROWS = STORIES.length, DEEP_ROW = 5;
export const palette = STORIES.flat().map(lin);

// ---------------------------------------------------------------- shared by every reef material
export const reefU = {
  uPal: { value: palette },
  /** near models end here, small things end here, everything ends here, width of the cross-fade (metres) */
  uReef: { value: new THREE.Vector4(16, 24, 46, 4) },
  uPat: { value: null as THREE.Texture | null }, uPatN: { value: null as THREE.Texture | null }, uLace: { value: null as THREE.Texture | null },
};
const SURGE = /* glsl */ `
/** The slow push and pull of the swell: everything soft leans with it, in waves that travel across the garden. */
vec2 surge(vec3 q,float t){ float a=dot(q.xz,vec2(.21,.15)); float s=sin(t*.85-a)*.62+sin(t*1.6-a*2.1+q.y*.5)*.22; float c=sin(t*.6+a*1.3+q.z*.2)*.3; return vec2(.83,.55)*s+vec2(-.55,.83)*c; }`;
const VHEAD = /* glsl */ `
attribute vec4 aux; uniform vec3 uPal[${ROWS * 6}]; uniform vec4 uReef; varying vec4 vAux; varying vec2 vDz;
${SURGE}`;
/** Decodes the instance, picks the colour, and grows things in with distance. Leaves `org`, `rnd` and `sz` for later code. */
const INST = /* glsl */ `
  float cd=floor(aux.x*255.+.5), cls=floor(cd/8.), slot=cd-cls*8.; vec3 org=M[3].xyz; float row=0.,shf=0.,rnd=.5,grow=1.;
  #ifdef USE_INSTANCING_COLOR
  { float ic=instanceColor.r; row=floor(ic/8.); shf=floor(ic-row*8.); rnd=fract(ic); grow=instanceColor.b; }
  #endif
  tint=vec3(.88+.24*rnd);
  if(slot>.5){ int b=int(row+.5)*6; tint=uPal[b+int(mod(slot-1.+shf,5.)+.5)]*(.8+.4*rnd); tint=mix(tint,uPal[b+5],aux.z*.8); }
  float dd=distance(uCam,org); float lim=cls<.5?uReef.z:cls<2.5?uReef.z*(.6+.4*rnd):cls<3.5?uReef.y*(.8+.2*rnd):uReef.y*.62;
  float sz=smoothstep(lim,lim*.76,dd)*grow; vAux=aux; vDz=vec2(1.-smoothstep(uReef.x-uReef.w,uReef.x,dd),cls);`;
const IGN = 'fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))';
/** Cross-fade between the near and the far model with a fine dither. */
const DITHER = /* glsl */ `if(vDz.y>.5&&vDz.y<2.5){ float ig=${IGN}; if(vDz.y<1.5?ig>=vDz.x:ig<vDz.x) discard; }`;
const FHEAD = /* glsl */ `
varying vec4 vAux; varying vec2 vDz; uniform sampler2D uPat,uPatN;
/** Tilt a normal by a slope that is stored along the texture directions. */
vec3 relief(vec3 n,vec2 g,vec2 uv){ vec3 a=dFdx(vW),b=dFdy(vW); vec2 p=dFdx(uv),q=dFdy(uv); vec3 bp=cross(b,n),ap=cross(n,a); vec3 T=bp*p.x+ap*q.x,B=bp*p.y+ap*q.y; float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); return normalize(n+(T*g.x+B*g.y)*im); }`;
/** Things glow a little by themselves, more at night and in the deep, so that colours never drown in the blue. */
const GLOW = /* glsl */ `em=alb*vC.a*(1.+2.3*uNight+.05*clamp(-vW.y-6.,0.,24.));`;

export interface ReefMats { solid: THREE.ShaderMaterial; lace: THREE.ShaderMaterial; grass: THREE.ShaderMaterial; kelp: THREE.ShaderMaterial; rock: THREE.ShaderMaterial; /** wrecks and ruins */ site: THREE.ShaderMaterial; /** the detailed sea floor by the camera, and the plain one beyond it */ floor: THREE.ShaderMaterial; coarse: THREE.ShaderMaterial; }
let mats: ReefMats | null = null;
export function reefMats(): ReefMats {
  if (mats) return mats;
  [reefU.uPat.value, reefU.uPatN.value] = patternTex(); reefU.uLace.value = laceTex();
  const solid = makeMat('base', {
    uniforms: reefU, vhead: VHEAD, fhead: FHEAD, cut: DITHER, trans: 0.16,
    wvert: INST + /* glsl */ `
  wp=org+(wp-org)*sz;
  if(aux.y>0.){ vec2 s=surge(wp,t); float f=aux.y*length(M[1].xyz); wp.xz+=s*f*.42; wp.y-=dot(s,s)*f*.14; float w=dot(position,vec3(23.,11.,19.)); wp.xz+=vec2(sin(t*1.7+w),cos(t*1.45+w*1.3))*f*.05; }
  c4.a=max(c4.a,slot>.5?.13:0.);`,
    frag: /* glsl */ `
  { float pid=floor(vAux.w*255.+.5); if(pid>.5){ vec2 pu=vT.xy*(pid<1.5?.95:pid<2.5?1.35:pid<3.5?2.2:1.7); vec4 pt=texture2D(uPat,pu),pn=(texture2D(uPatN,pu)-.5)*2.; float h;
      if(pid<1.5){ h=pt.r; alb*=mix(vec3(.34,.42,.36),vec3(1.22),h); ao*=.55+.5*h; n=relief(n,pn.rg*.85,pu); }
      else if(pid<2.5){ h=pt.g; alb*=.6+.72*h; n=relief(n,pn.ba*.6,pu); }
      else if(pid<3.5){ h=pt.b; alb*=.6+.7*h; n=relief(n,pn.ba*.3,pu); }
      else { h=smoothstep(.45,.62,pt.a); alb=mix(alb*.75,mix(alb,vec3(.75,1.,.55),.55)*1.25,h); } gloss=max(gloss,.1); } }
  alb*=mix(.36,1.,uFogP.z); ${GLOW}`,
  });
  const lace = makeMat('base', {
    side: THREE.DoubleSide, uniforms: reefU, vhead: VHEAD + 'varying vec2 vL;', fhead: FHEAD + 'uniform sampler2D uLace; varying vec2 vL;', trans: 0.75,
    // thin lines would dissolve in the smaller mip levels: thicken them with distance
    cut: /* glsl */ `${DITHER} vec4 lc=texture2D(uLace,vL); { vec2 a=dFdx(vL)*1024.,b=dFdy(vL)*512.; float m=.5*log2(max(max(dot(a,a),dot(b,b)),1.)); if(lc.a*(1.+m*.2)<.5) discard; }`,
    wvert: INST + /* glsl */ `
  vL=uv; wp=org+(wp-org)*sz; if(aux.y>0.){ vec2 s=surge(wp,t); float f=aux.y*length(M[1].xyz); wp.xz+=s*f*.34; wp.xz+=vec2(sin(t*1.9+wp.y*3.+org.x),cos(t*1.5+wp.y*2.6))*f*.03; }
  c4.a=max(c4.a,.15);`,
    frag: `alb*=(.22+1.25*lc.r*lc.r)*mix(.6,1.,uFogP.z); ${GLOW}`,
  });
  const grass = makeMat('base', {
    side: THREE.DoubleSide, uniforms: reefU, vhead: VHEAD, trans: 0.5, fhead: 'varying vec4 vAux; varying vec2 vDz;',
    wvert: INST + /* glsl */ `
  sz*=smoothstep(uReef.y*1.3*(.7+.3*rnd),uReef.y*.95*(.7+.3*rnd),dd)/max(smoothstep(lim,lim*.76,dd),.001); wp=org+(wp-org)*sz; tint=mix(vec3(1.12,1.02,.6),vec3(.7,1.,.95),rnd);
  { vec2 s=surge(org,t)+.35*vec2(sin(t*.37+org.x*.05),.3); float f=aux.y*aux.y*sz; wp.xz+=s*f*.62; wp.y-=dot(s,s)*f*.2; float w=position.x*17.+position.z*13.; wp.xz+=vec2(sin(t*1.5+w),cos(t*1.3+w))*f*.05; }
  c4.a=.05*aux.y;`,
    frag: 'ao*=.45+.55*vAux.y; em=alb*vC.a*(1.+uNight);',
  });
  const kelp = makeMat('base', {
    side: THREE.DoubleSide, uniforms: reefU, cut: DITHER, vhead: VHEAD, trans: 0.42, fhead: 'varying vec4 vAux; varying vec2 vDz;',
    // `position` is the offset from the stalk in metres, aux.y how far up the stalk, aux.z how far along the leaf
    wvert: INST + /* glsl */ `
  { float H=3.; 
  #ifdef USE_INSTANCING_COLOR
  H=instanceColor.g;
  #endif
  float h=aux.y; vec3 q=mat3(M)*p*sz; q*=mix(.3,1.,smoothstep(.35,1.5,distance(uCam,org+vec3(0.,h*H*sz,0.)))); vec2 s=surge(org+vec3(0.,h*3.,0.),t-h*.9); vec2 lean=vec2(sin(rnd*40.),cos(rnd*57.))*.5;
  wp=org+vec3(0.,h*H*sz,0.)+q; wp.xz+=(s*1.15+lean)*h*h*H*.11; float w=h*23.+rnd*20.; float l=aux.z*sz; wp.xz+=vec2(sin(t*1.25+w),cos(t*1.05+w*1.7))*l*.16; wp.y+=sin(t*1.1+w*2.)*l*.12; }
  vDz.x=1.-smoothstep(uReef.x-.8,uReef.x,dd); tint=mix(vec3(.80,.72,.55),vec3(.62,.84,.62),rnd); c4.a=.05+.07*aux.z;`,
    frag: 'gloss=.22; em=alb*vC.a*(1.+uNight);',
  });
  const CRUST = /* glsl */ `
/** Flat texture coordinates for ground and rock. On walls the height counts too, along the one of four directions that points up the slope: any other would smear the pattern. */
vec2 wallUV(vec3 w,bool all){ vec3 f=normalize(cross(dFdx(w),dFdy(w))); if(!all&&f.y>.74) return w.xz; vec2 k=vec2(.63,.49),m=f.y<-.1?f.xz:-f.xz; float a=dot(k,m),b=dot(vec2(-k.y,k.x),m); k=abs(a)>abs(b)?k*(a<0.?-1.:1.):vec2(-k.y,k.x)*(b<0.?-1.:1.); return w.xz+w.y*k; }
/** Old coral rock, pitted and lumpy, with living crust on it: patches of pink, orange, green and cream. Also turns the normal. */
vec3 crust(vec3 alb,vec3 gn,inout vec3 n,out float h){ vec2 q=wallUV(vW,true); vec4 A=texture2D(uNoise,q*.13),B=texture2D(uNoise,q.yx*.33+.31),C=texture2D(uNoise,q*1.1+.7),K=texture(uSurf,vec3(q*.62,12.)),D=texture2D(uNoise,q.yx*3.1+.17); float a=A.g,b=B.g,c=C.g*.8+K.g*.2; vec4 pt=texture2D(uPat,q*1.3),pn=(texture2D(uPatN,q*1.3)-.5)*2.;
  float up=clamp(gn.y,0.,1.); h=clamp(K.g*.55+(a*.4+b*.6+C.g*.7-.62)*1.1+(D.g-.5)*.5,0.,1.); float pit=smoothstep(.40,.33,D.g*.55+b*.45); h*=1.-.75*pit; alb*=.22+1.7*h*h;
  float g=smoothstep(.47,.55,a*.6+c*.45)*(.3+.7*up); alb=mix(alb,vec3(.10,.16,.03)*(.2+1.9*h),g*.8);
  // colonies with a dark seam around them and little cups on top
  float pv=b*.68+c*.34,p=smoothstep(.566,.580,pv); alb*=1.-.55*smoothstep(.535,.566,pv); alb=mix(alb,mix(vec3(.46,.07,.17),vec3(.24,.07,.36),smoothstep(.4,.6,a))*(.12+.9*pt.g+.5*h),p);
  float ov=c*.66+b*.42,o=smoothstep(.640,.652,ov); alb*=1.-.55*smoothstep(.612,.640,ov); alb=mix(alb,vec3(.78,.20,.035)*(.2+1.1*pt.b),o);
  float wv=texture2D(uNoise,q*.71+.13).g*.72+K.g*.1+a*.25,w=smoothstep(.655,.668,wv); alb=mix(alb,vec3(.50,.42,.27)*(.15+1.*pt.g),w*.8);
  vec2 s=(C.ba-.5)*1.1+(B.ab-.5)*.9+(K.ba-.5)*2.1+(D.ba-.5)*1.1+pn.ba*.5*max(p,w); vec3 t=s.x*vec3(1.,.5,0.)+s.y*vec3(0.,.5,1.); n=normalize(n+t-gn*dot(t,gn));
  return alb; }`;
  const rock = makeMat('base', {
    uniforms: reefU, vhead: VHEAD, fhead: FHEAD + CRUST, wvert: INST + /* glsl */ `wp=org+(wp-org)*sz; c4.a=0.;
  #ifndef HI
  // without the crust: patches of weed and pink in the vertex colours
  { float v=sin(wp.x*1.7+sin(wp.y*2.1)*1.3)*sin(wp.z*1.9+sin(wp.y*1.6+1.)); c4.rgb*=v>0.?mix(vec3(1.05,1.,.95),vec3(1.35,.78,1.15),min(v*1.6,1.)):mix(vec3(1.05,1.,.95),vec3(.86,1.14,.72),min(-v*1.6,1.)); }
  #endif
`,
    frag: 'ao*=clamp(vAux.z*1.15,0.,1.); { float h; alb=crust(alb,gn,n,h); ao*=.6+.5*h; } em=alb*(.03+.05*uNight);',
  });
  // wrecks and ruins: wood, stone and metal with what has grown over them. aux.z = how much may grow there
  const site = makeMat('base', {
    side: THREE.DoubleSide, uniforms: reefU, vhead: VHEAD, fhead: FHEAD + MOSAIC,
    wvert: 'vAux=aux; vDz=vec2(0.); if(aux.y>0.){ vec2 s=surge(wp,t); wp.xz+=s*aux.y*1.2; wp.y+=sin(t*1.3+wp.x*2.)*aux.y*.12; }',
    frag: /* glsl */ `
  { float pid=floor(vAux.w*255.+.5),gr=vAux.z; vec2 q=vW.xz+vW.y*vec2(.63,.49); float a=texture2D(uNoise,q*.11).g,b=texture2D(uNoise,q.yx*.33+.3).g,c=texture2D(uNoise,q*1.2+.7).g;
    if(pid>4.5){ if(pid<5.5) alb=mosaic(vT.xy,alb,n,gloss,a,b,c);
      else if(pid<6.5){ float k=1.-smoothstep(.15,.5,fwidth(vT.x*2.55)); float h=abs(sin(vT.x*8.)); alb*=mix(.92,.62+.45*h,k); ao*=mix(1.,.6+.4*h,k); n=relief(n,vec2(-cos(vT.x*8.)*sign(sin(vT.x*8.))*.75*k,0.),vT.xy); }
      else if(pid<7.5){ float v=smoothstep(.36,.62,texture2D(uNoise,vec2(q.x*.9,vW.y*.22)).g*.6+c*.45); alb=mix(alb*1.15,vec3(.10,.36,.29)*(.6+.8*c),v*.8); gloss=mix(.6,.12,v); }
      else { float v=smoothstep(.4,.6,b*.55+c*.5); alb=mix(alb,vec3(.30,.115,.045)*(.5+c),v*.75); gloss=mix(.35,.05,v); } }
    float up=gn.y*.5+.5; if(pid<4.5||pid>5.5){ float m=smoothstep(.50,.64,a*.42+b*.36+c*.28+(up-.55)*.3)*gr; alb=mix(alb,mix(vec3(.075,.125,.03),vec3(.21,.18,.055),c)*(.45+1.3*c),m*.82); gloss*=1.-m;
      // crusts are small, lumpy islands, not paint
      vec4 pt=texture2D(uPat,q*1.5); float p=smoothstep(.60,.64,b*.44+c*.50+pt.g*.10)*gr; alb=mix(alb,mix(vec3(.50,.15,.20),vec3(.34,.16,.36),smoothstep(.4,.6,a))*(.25+.9*pt.g),p*.85); float o=smoothstep(.69,.72,c*.60+a*.34+pt.b*.10)*gr; alb=mix(alb,vec3(.80,.34,.10)*(.35+.9*pt.b),o*.85); ao*=mix(1.,.7+.4*pt.g,max(p,o)); }
    em=alb*vC.a*(1.3+2.6*uNight+.05*clamp(-vW.y-6.,0.,24.)); }`,
  });
  const floorOpt: MatOpt = {
    uniforms: reefU, fhead: FHEAD + CRUST,
    vhead: 'attribute vec4 aux; uniform vec4 uReef; varying vec4 vAux; varying vec2 vDz;',
    // aux: y reef rock, z meadow, w rubble. The sheet dips under the coarse ground at the end of its range.
    wvert: /* glsl */ `
  { float d=distance(uCam.xz,wp.xz); float k=smoothstep(uReef.z*.78,uReef.z*.98,d); vAux=aux; vDz=vec2(k,0.);
  #ifdef COARSE
  wp.y-=.7*(1.-smoothstep(uReef.z*.7,uReef.z*.92,d))+.04;
  #else
  wp.y-=.8*k;
  #endif
  c4.a=0.;
  #ifndef HI
  { float v=sin(wp.x*1.9+sin(wp.z*1.3)*1.7)*sin(wp.z*2.3+sin(wp.x*.9)); c4.rgb=mix(mix(c4.rgb,vec3(.42,.56,.34)*(1.+.14*v),aux.z*.55),mix(vec3(.45,.33,.42),v>0.?vec3(.62,.34,.46):vec3(.34,.40,.30),abs(v)*.7),smoothstep(.25,.7,aux.y)); }
  #endif
  }`,
    frag: /* glsl */ `
  { vec2 u=wallUV(vW,false),dx=dFdx(u),dy=dFdy(u); float mac=texture2D(uNoise,u*.019).g,mid=texture2D(uNoise,u*.083+.2).g,fin=texture2D(uNoise,u*.9).g;
    // ripples in two directions, each ruling its own stretches of sand: no visible repeat
    mat2 R=mat2(.79,.61,-.61,.79)*.83; vec4 s=surfTex(1.,u,dx,dy),s2=surfTex(1.,R*u,R*dx,R*dy); float w=smoothstep(.44,.56,mac+(mid-.5)*.3); s2.ba=(transpose(R)*(s2.ba-.5))+.5; s=mix(s,s2,w); vec2 g=(s.ba-.5)*2.4; float h=s.g; vec4 gr=texture2D(uNoise,u*3.7+.4); g+=(gr.ba-.5)*.35; s.r=.5+(s.r-.5)*1.7+(gr.g-.5)*.10;
    vec3 sand=alb*s.r*2.1*(.84+.2*mac+.16*mid); float fleck=smoothstep(.70,.74,fin*.6+mid*.5); sand=mix(sand,vec3(.92,.84,.76),fleck*.45);
    // broken coral and small stones
    if(vAux.w>.02){ vec4 d=surfTex(5.,u*1.7,dx*1.7,dy*1.7); float k=smoothstep(.55,.8,vAux.w*.8+d.g*.5-.1); sand=mix(sand,mix(vec3(.62,.50,.44),vec3(.72,.44,.46),step(.5,mid))*d.r*2.1,k*.85); g=mix(g,(d.ba-.5)*2.,k); h=mix(h,d.g,k); }
    sand=mix(sand,vec3(.13,.21,.08)*(.35+fin*1.1+mid*.5),smoothstep(.05,.75,vAux.z+(fin-.5)*.4)*.85);
    alb=sand; ao=.74+.32*h; n=normalize(gn+vec3(g.x,0.,g.y)*.6);
    float r=vAux.y; if(r>.02){ float e=smoothstep(.34,.52,r+(fin-.5)*.35+(mid-.5)*.45); if(e>0.){ float ch; vec3 rn=gn; vec3 rk=crust(vec3(.25,.165,.215),gn,rn,ch); rk=mix(rk,vec3(.19,.13,.15)*(.3+1.5*ch),.34); alb=mix(alb*mix(1.,.6,smoothstep(0.,.5,e)),rk,e); n=normalize(mix(n,rn,e)); ao=mix(ao,.5+.5*ch,e); } }
    // melt into the coarse ground beyond
    alb=mix(alb,vC.rgb*(.84+.2*mac+.16*mid)*.95*mix(vec3(1.),vec3(.55,.5,.55),smoothstep(.4,.7,vAux.y)),vDz.x); n=normalize(mix(n,gn,vDz.x*.7)); em=alb*.02; }`,
  };
  mats = { solid, lace, grass, kelp, rock, site, floor: makeMat('base', floorOpt), coarse: makeMat('base', { ...floorOpt, defs: { COARSE: '1' } }) };
  return mats;
}
/** The floor of the bell temple, laid in rings of small stones: a sun, scales of the sea, waves and shells. */
const MOSAIC = /* glsl */ `
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 mosaic(vec2 p,vec3 alb,inout vec3 n,inout float gloss,float a,float b,float c){
  float r=length(p),A=atan(p.y,p.x)/6.28318+.5; float S=.125; float row=floor(r/S); float rc=(row+.5)*S; float N=floor(6.28318*rc/S+.5); float ac=floor(A*N); float at=(ac+.5)/N; vec2 f=vec2(fract(r/S),fract(A*N)); float h=h21(vec2(row,ac));
  float fw=length(fwidth(p))/S; float k=1.-smoothstep(.35,1.1,fw); float line=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); float gap=smoothstep(.02,.16,line);
  const vec3 NAVY=vec3(.025,.06,.16),TEAL=vec3(.03,.30,.34),SEA=vec3(.10,.50,.52),CREAM=vec3(.74,.68,.52),RED=vec3(.56,.14,.07),GOLD=vec3(.86,.52,.12); vec3 m; float g=0.;
  if(rc<4.1){ float q=abs(fract(at*16.)-.5)*2.; float e=(rc-1.7)/2.4; m=q>e*1.05?GOLD:(rc<3.1+.5*q?RED:CREAM); g=step(e*1.05,q); } else if(rc<4.35) m=NAVY;
  else if(rc<6.9){ float R=(rc-4.35)/.64,i=floor(R); float s=fract(at*26.+i*.5)-.5; float d=length(vec2(s*1.15,fract(R)-.05)); m=d<.34?TEAL:d<.50?CREAM:SEA; if(d<.16){ m=GOLD; g=1.; } } else if(rc<7.15) m=CREAM; else if(rc<7.3) m=NAVY;
  else if(rc<8.9){ float s=at*18.,x=fract(s)-.5; float w=8.05+.42*sin(6.283*s)+.16*sin(12.566*s+.9); m=rc<w-.1?TEAL:rc<w+.12?CREAM:NAVY; if(length(vec2(x*2.6-.3,rc-8.55))<.16){ m=GOLD; g=1.; } } else if(rc<9.1) m=GOLD;
  else { float z=abs(fract(at*48.)-.5)*2.; m=z*.85>(rc-9.1)?RED:CREAM; }
  m*=mix(.95,.68+.55*h,k); m*=mix(.9,.42+.58*gap,k); gloss=mix(.1,.3+.25*g,gap*k); n=normalize(n+vec3(h-.5,0.,h21(vec2(ac,row+9.))-.5)*.22*k);
  // sand has drifted over it, and some of the stones are gone
  float s=smoothstep(.50,.60,a*.5+b*.35+c*.2+smoothstep(8.6,10.1,r)*.05); vec3 sand=vec3(.60,.53,.41)*(.72+.5*c); gloss*=1.-s; float lost=step(.90,h21(vec2(row,ac)+3.7)*.45+b*.72)*k; m=mix(m,vec3(.20,.18,.15),lost*.8); return mix(m,sand,s*.93)*(.82+.3*b); }`;
// ---------------------------------------------------------------- textures
/** First: R the winding ridges of brain coral, G cups of coral polyps, B fine fuzz, A soft blots. Second: slopes of R (in RG) and of G (in BA). Both tile. */
function patternTex() {
  const N = 128, r = new Rng(4711), M = N - 1, L = N * N; let a = new Float32Array(L), b = new Float32Array(L), c = new Float32Array(L); const t = new Float32Array(L);
  for (let i = 0; i < L; i++) a[i] = r.next();
  const blur = (src: Float32Array, dst: Float32Array, R: number) => { // box blur along both axes, wrapped, by running sums
    const k = 1 / (2 * R + 1); for (let y = 0; y < N; y++) { let s = 0; for (let x = -R; x <= R; x++) s += src[y * N + (x & M)]; for (let x = 0; x < N; x++) { t[y * N + x] = s * k; s += src[y * N + ((x + R + 1) & M)] - src[y * N + ((x - R) & M)]; } }
    for (let x = 0; x < N; x++) { let s = 0; for (let y = -R; y <= R; y++) s += t[(y & M) * N + x]; for (let y = 0; y < N; y++) { dst[y * N + x] = s * k; s += t[((y + R + 1) & M) * N + x] - t[((y - R) & M) * N + x]; } } };
  // blur little, blur much, take the difference, sharpen: after a few rounds noise turns into a labyrinth
  for (let q = 0; q < 16; q++) { blur(a, b, 2); blur(a, c, 4); for (let i = 0; i < L; i++) { const v = (b[i] - c[i]) * (q < 3 ? 14 : 7) + 0.5; a[i] = v < 0 ? 0 : v > 1 ? 1 : v; } } blur(a, b, 1); blur(b, a, 1);
  const cups = (C: number, seed: number) => { const q = new Rng(seed), px: number[] = [], py: number[] = [], ps: number[] = [], out = new Float32Array(L * 2); for (let i = 0; i < C * C; i++) { px.push(0.15 + q.next() * 0.7); py.push(0.15 + q.next() * 0.7); ps.push(q.next()); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * C, v = (y / N) * C, iu = Math.floor(u), iv = Math.floor(v); let d = 9, id = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = ((iv + j + C) % C) * C + ((iu + i + C) % C), dx = iu + i + px[k] - u, dy = iv + j + py[k] - v, e = dx * dx + dy * dy; if (e < d) { d = e; id = k; } } out[(y * N + x) * 2] = Math.sqrt(d); out[(y * N + x) * 2 + 1] = ps[id]; } return out; };
  const P = cups(13, 5), F = cups(26, 9), B = cups(7, 21), D = new Uint8Array(L * 4); const sm = (x: number, y: number, v: number) => { const k = Math.max(0, Math.min(1, (v - x) / (y - x))); return k * k * (3 - 2 * k); };
  let lo = 1, hi = 0; for (let i = 0; i < L; i++) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); }
  for (let i = 0; i < L; i++) { const d = P[i * 2], ring = sm(0.1, 0.3, d) * sm(0.62, 0.38, d); D[i * 4] = ((a[i] - lo) / (hi - lo)) * 255; D[i * 4 + 1] = (0.25 + 0.75 * ring) * 255; D[i * 4 + 2] = sm(0.62, 0.05, F[i * 2]) * 255; D[i * 4 + 3] = (1 - B[i * 2]) * (0.7 + 0.3 * B[i * 2 + 1]) * 255; }
  const tex = (d: Uint8Array) => { const x = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 4; x.needsUpdate = true; return x; };
  const E = new Uint8Array(L * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const ch of [0, 1]) { const at = (i: number, j: number) => D[((y + j) & M) * N * 4 + ((x + i) & M) * 4 + ch], i = (y * N + x) * 4 + ch * 2; E[i] = Math.max(0, Math.min(255, 128 + (at(-1, 0) - at(1, 0)) * 0.7)); E[i + 1] = Math.max(0, Math.min(255, 128 + (at(0, -1) - at(0, 1)) * 0.7)); }
  return [tex(D), tex(E)];
}
/** Where things are in the lace texture: [u0, v0, u1, v1]. */
export const LACE = { fan: [0, 0, 0.5, 1], plume: [0.5, 0, 0.75, 1], weed: [0.75, 0, 1, 1] } as const;
/** Cut-out drawings: a sea fan, a feather and a tuft of weed. Alpha is the shape, red the brightness. */
function laceTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d')!, r = new Rng(88); x.lineCap = x.lineJoin = 'round'; const g = (v: number) => `rgb(${v | 0},${v | 0},${v | 0})`;
  const edge = (a: number) => 470 * (0.9 + 0.03 * Math.sin(a * 5 + 0.4) + 0.028 * Math.sin(a * 13 + 2) + 0.03 * Math.sin(a * 29 + 1)); // outline of the fan by angle
  const at = (a: number, d: number): [number, number] => [256 + Math.sin(a) * d * 0.56, 506 - Math.cos(a) * d];
  // the net: fine rays that meander and little bridges between them
  const W = 1.28, rays = 32; x.strokeStyle = g(158); const jit: number[][] = []; for (let i = 0; i <= rays; i++) { jit.push([]); for (let k = 0; k < 60; k++) jit[i].push((r.next() - 0.5) * 0.03 * (22 / (k + 8))); }
  const ray = (i: number, k: number) => at(-W + (i / rays) * 2 * W + jit[i][k], 30 + k * 8);
  for (let i = 0; i <= rays; i++) { const a = -W + (i / rays) * 2 * W, E = edge(a); x.lineWidth = 2.9; x.beginPath(); for (let k = 0; k < 59 && 30 + k * 8 < E; k++) { const [p, q] = ray(i, k); if (k) x.lineTo(p, q); else x.moveTo(p, q); } x.stroke(); if (i < rays) { x.lineWidth = 2.4; x.beginPath(); for (let k = (i % 2) + 1; k < 58 && 30 + k * 8 < Math.min(E, edge(a + 0.03)); k += 2) { const [p, q] = ray(i, k), [s, t] = ray(i + 1, Math.min(58, k + (r.chance(0.5) ? 1 : 0))); x.moveTo(p, q); x.lineTo(s, t); } x.stroke(); } }
  // branching ribs, bright and thick at the foot
  const rib = (a: number, d: number, w: number, n: number) => { const L = (n ? 0.2 + r.next() * 0.16 : 0.42) * 452; let p = at(a, d); for (let k = 0; k < 7; k++) { if (d > edge(a) * 0.97) return; const a2 = a + (r.next() - 0.5) * 0.07, d2 = d + L / 7, q = at(a2, d2); x.strokeStyle = g(238 - n * 8); x.lineWidth = Math.max(2, w * (1 - k * 0.06)); x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.stroke(); p = q; a = a2; d = d2; if (n < 3 && k > 0 && k % 2 === 0) rib(a + (r.chance(0.5) ? 1 : -1) * r.range(0.12, 0.34), d, w * 0.5, n + 1); } if (n < 3) { rib(a - r.range(0.05, 0.16), d, w * 0.72, n + 1); rib(a + r.range(0.05, 0.16), d, w * 0.72, n + 1); } };
  for (const a of [-0.9, -0.3, 0.22, 0.85]) rib(a, 0, 12, 0); x.fillStyle = g(215); x.beginPath(); x.ellipse(256, 508, 26, 16, 0, 0, TAU); x.fill();
  // a feather: a stem with close side arms
  { const X = (y: number) => 640 + Math.sin(y * 0.011) * 9; for (let y = 498; y > 12; y -= 10.5) { const f = (498 - y) / 486, l = 108 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + f * 0.9)), 0.62); for (const s of [-1, 1]) { x.strokeStyle = g(150 + 70 * f + r.range(-18, 18)); x.lineWidth = 4; x.beginPath(); x.moveTo(X(y), y); x.quadraticCurveTo(X(y) + s * l * 0.5, y - 10, X(y) + s * l, y - 34 - r.range(0, 10)); x.stroke(); } } x.strokeStyle = g(230); x.lineWidth = 7; x.beginPath(); x.moveTo(640, 511); for (let y = 500; y > 10; y -= 12) x.lineTo(X(y), y); x.stroke(); }
  // weed: curly fronds from one foot
  for (let i = 0; i < 15; i++) { let a = -0.85 + (i / 14) * 1.7 + r.range(-0.05, 0.05), px = 896 + a * 12, py = 510; const n = 15, L = r.range(0.62, 1) * 490 / n, v = 130 + r.next() * 90; for (let k = 0; k < n; k++) { const nx = px + Math.sin(a) * L * 0.62, ny = py - Math.cos(a) * L; x.strokeStyle = g(v + k * 4); x.lineWidth = 9 * (1 - k / n) + 3; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); if (k > 2) for (const s of [-1, 1]) { x.lineWidth = 4; x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx + s * r.range(7, 15), ny - r.range(5, 14)); x.stroke(); } px = Math.max(782, Math.min(1010, nx)); py = ny; a = a * 0.94 + r.range(-0.16, 0.16); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
