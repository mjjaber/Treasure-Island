import * as THREE from 'three';
import { LIGHT_GLSL, rawMat, SHADE_GLSL } from './materials';

/**
 * Shaders for everything that grows: plants, rocks, grass, and the flat pictures of trees on the horizon.
 * Instances carry iA = (x, y, z, scale) and iB = (yaw, tilt, tint, colour of the flowers or of the moss); colours are packed in one number.
 */
export const pack = (r: number, g: number, b: number) => { const q = (v: number) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 180))); return q(r) + q(g) * 256 + q(b) * 65536; };
/** Uniforms of the plant world, set once per frame by PropsView. */
export const FU = {
  uLeaf: { value: null as THREE.Texture | null }, uLeafN: { value: 1024 }, uFarA: { value: null as THREE.Texture | null }, uFarN: { value: null as THREE.Texture | null },
  /** picture size (m), foot, bend, sideways offset of every far picture */ uFarX: { value: Array.from({ length: 16 }, () => new THREE.Vector4(1, 0, 1, 0)) },
  /** how far the wind has carried the gusts (noise coordinates) */ uGust: { value: new THREE.Vector2() }, /** <1 when looking through the spyglass */ uZoom: { value: 1 }, /** 0..1: everything grows out of the ground once, when the models are ready */ uGrow: { value: 0 },
};
const WIND = /* glsl */ `
uniform vec2 uGust; uniform float uZoom,uGrow; uniform sampler2D uNoise;
vec3 unpk(float f){ vec3 c=vec3(mod(f,256.),mod(floor(f/256.),256.),floor(f/65536.))/180.; return c*c; }
/** Gusts rolling over the land, 0..1. */
float gustAt(vec2 xz){ return smoothstep(.36,.66,textureLod(uNoise,xz*.0042-uGust,0.).g); }
/** Pushes a point that is h metres above its root. */
vec2 bendAt(vec2 o,float h,float g,float k){ float t=uFogP.w,ph=o.x*.21+o.y*.27; float lean=.3*uWind.y+(.3+.6*uWind.y)*g+(.1+.24*g)*sin(t*1.05+ph)+.05*sin(t*2.3+ph*1.7); return uWind.xz*lean*h*h*.0034*k; }
`;
const HEAD = /* glsl */ `
attribute vec4 iA,iB,off,nrm,color; uniform vec4 uBand,uSp; uniform float uShrink;
varying vec3 vW,vN,vTint,vE; varying vec4 vC,vU;
#ifndef HI
varying vec4 vF;
#endif
`;
const PLANT_VERT = LIGHT_GLSL + WIND + HEAD + /* glsl */ `
void main(){
  float s=iA.w,t=uFogP.w,r=nrm.w,kd=off.w,plain=step(31.5,kd); kd-=plain*32.; bool leafy=kd>15.5&&kd<17.5; vec3 o=iA.xyz;
  #ifdef BAKE
  float k=1.;
  #else
  float d=distance(o.xz,uCam.xz)*uZoom, ki=smoothstep(uBand.x,uBand.y,d), ko=1.-smoothstep(uBand.z,uBand.w,d);
  s*=uGrow*mix(1.,ko,uShrink); float k=mix(min(ki,ko),ki,uShrink);
  #endif
  // leaves grow and shrink one by one while two levels of detail change over; solid parts just swap half way
  #ifdef ROCK
  float kn=smoothstep(.0,.9,ko); if(ki<.999||ko<=0.||s<.001) kn=-1.;
  #else
  float kn=leafy?smoothstep(r*.55,r*.55+.45,k):(k<.5?-1.:1.); if(s<.001) kn=-1.;
  #endif
  vec3 p=position+off.xyz*max(kn,0.),n=nrm.xyz; float cp=cos(iB.y),sp=sin(iB.y),cy=cos(iB.x),sy=sin(iB.x);
  p=vec3(p.x,p.y*cp-p.z*sp,p.y*sp+p.z*cp); n=vec3(n.x,n.y*cp-n.z*sp,n.y*sp+n.z*cp); p=vec3(p.x*cy+p.z*sy,p.y,p.z*cy-p.x*sy)*s; n=vec3(n.x*cy+n.z*sy,n.y,n.z*cy-n.x*sy);
  #if !defined(BAKE) && !defined(ROCK)
  { float g=gustAt(o.xz),W=uWind.y,a=color.a*color.a*s,ph=o.x*.21+o.z*.27; p.xz+=bendAt(o.xz,max(p.y,0.),g,uSp.x);
    p.xz+=uWind.xz*a*(.12*W+.3*g+.1*sin(t*1.9+ph+r*6.3)); p.y+=a*(.11*sin(t*1.45+ph+r*6.3)*(.45+g)+.05*sin(t*3.3+r*19.+color.a*3.)*(.3+g));
    if(leafy) p+=n*sin(t*(2.3+r*2.)+r*50.+ph+dot(off.xyz,vec3(3.1,2.3,2.7)))*.03*(.35+.4*W+g)*s;
    // small plants make way for the player
    if(uSp.w>.5){ vec2 q=o.xz+p.xz-uCam.xz; float q1=length(q); p.xz+=q/max(q1,.05)*smoothstep(1.,.15,q1)*.35*min(1.,max(p.y,0.)*1.6)*smoothstep(3.,1.8,uCam.y-o.y); } }
  #endif
  vTint=unpk(iB.w); vC=vec4(color.rgb*color.rgb*mix(unpk(iB.z),vec3(1.),plain),color.a); vW=o+p; vE=(o-uCam)+p; vN=n; vU=vec4(uv,kd,p.y/max(s,.01));
  if(kn<0.) gl_Position=vec4(2.,2.,2.,1.); else gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
  #if !defined(HI) && !defined(SHADOW) && !defined(BAKE)
  vec3 l=lightAt(vW,normalize(n*vec3(1.,.9,1.))); if(leafy) l+=uSunCol*.12; vF=fogAt(vW); vF.rgb=sqrt(vF.rgb); vN=l;
  #endif
}`;
/** Light for leaves: wrapped round the soft volume, glowing when the sun is behind them. */
const LEAFLIGHT = /* glsl */ `
vec3 leafLit(vec3 wp,vec3 n,vec3 alb,float bias,float trans){
  vec3 V=normalize(uCam-wp); float nl=dot(n,uSunDir); float sh=cloudLit(wp.xz)*sunLit(wp+uSunDir*bias,uSunDir);
  vec3 sun=uSunCol*sh*1.16; float w=clamp(nl*.78+.22,0.,1.); w*=.55+.45*w; vec3 amb=mix(uAmbGnd,uAmbSky,n.y*.5+.5)*.86;
  float back=pow(clamp(dot(-V,uSunDir)*.5+.5,0.,1.),5.); vec3 l=amb+sun*w+vec3(uFlash)+lampsAt(wp,n);
  float fr=1.-max(dot(n,V),0.); fr*=fr; l+=uAmbSky*fr*fr*.3;
  return alb*l+alb*vec3(1.12,1.1,.55)*sun*trans*(back*.95+.2*clamp(.25-nl,0.,1.)); }
`;
const PLANT_FRAG = LIGHT_GLSL + SHADE_GLSL + LEAFLIGHT + /* glsl */ `
uniform sampler2D uLeaf; uniform float uLeafN; uniform vec4 uSp; uniform float uBk;
varying vec3 vW,vN,vTint,vE; varying vec4 vC,vU;
#ifndef HI
varying vec4 vF;
#endif
void main(){
  float kd=floor(vU.z+.5),a=1.,flo=0.; vec3 alb=max(vC.rgb,vec3(0.)); bool leafy=kd>15.5&&kd<17.5; vec3 X=dFdx(vE),Y=dFdy(vE);
  if(leafy){
    vec4 s=texture2D(uLeaf,vU.xy); a=s.a;
    #ifndef BAKE
    // keep leaves from thinning out in the small mip levels, and hide cards that are seen edge-on
    vec2 q=vU.xy*uLeafN,dx=dFdx(q),dy=dFdy(q); a*=1.+max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))))*.24;
    #ifndef SHADOW
    if(kd<16.5){ vec3 cn=cross(X,Y); a*=smoothstep(.02,.2,abs(dot(cn,vE))/max(length(cn)*length(vE),1e-9)); }
    #endif
    #endif
    #if defined(SOFT) && !defined(SHADOW) && !defined(BAKE)
    a=clamp((a-.45)/max(fwidth(a),.0001)+.5,0.,1.); if(a<.02) discard;
    #else
    if(a<.42) discard; a=1.;
    #endif
    flo=s.g; alb=mix(alb,vTint,s.g)*s.r*2.1; alb*=mix(vec3(.8,.94,1.25),vec3(1.24,1.06,.68),s.b); if(s.g>.5) alb=mix(alb,vec3(1.,.66,.14)*s.r*2.,smoothstep(.7,.95,s.b));
  }
  #ifdef SHADOW
  gl_FragColor=vec4(1.); return;
  #elif defined(BAKE)
  gl_FragColor=uBk>.5?vec4(normalize(vN)*.5+.5,flo):vec4(sqrt(clamp(alb,0.,1.)),1.);
  #elif !defined(HI)
  alb*=vN; gl_FragColor=vec4(mix(sqrt(tone(alb)),vF.rgb,vF.a),1.);
  #else
  vec3 n=normalize(vN),c;
  if(leafy) c=leafLit(vW,n,alb,uSp.y,uSp.z);
  else { vec3 gn=n; float gloss=0.,ao=1.;
    if(kd>19.5){ // rings left by old palm fronds
      float q=vU.x*5.2+.12*sin(vU.y*9.); float f=fract(q); alb*=.68+.42*smoothstep(0.,.3,f)*(1.-.3*smoothstep(.75,1.,f)); alb*=.86+.28*texture2D(uNoise,vU.xy*vec2(.5,1.1)).g; n=normalize(n+vec3(0.,-.5,0.)*(1.-smoothstep(0.,.16,f))+vec3(0.,.22,0.)*smoothstep(.5,1.,f)); ao=.7+.3*smoothstep(0.,.2,f); }
    else if(kd>.5){ bool bark=kd>6.5&&kd<7.5; vec2 uv=vU.xy*(bark?1.7:1.),d1=dFdx(uv),d2=dFdy(uv); vec4 s=surfTex(kd,uv,d1,d2); if(bark){ vec4 e=surfTex(7.,uv*vec2(2.3,3.1)+.4,d1*vec2(2.3,3.1),d2*vec2(2.3,3.1)); alb*=(.66+s.r*.62)*(.5+e.r*1.15)*(.86+.28*texture2D(uNoise,uv*vec2(.3,.4)).g); s.ba=mix(s.ba,e.ba,.6); } else alb*=s.r*2.15; ao=.72+.34*s.g; gloss=surfInfo(kd).y*(.5+s.g); vec2 g=(s.ba-.5)*2.; vec3 bp=cross(Y,gn),ap=cross(gn,X),T=bp*d1.x+ap*d2.x,B=bp*d1.y+ap*d2.y; n=normalize(gn+(T*g.x+B*g.y)*inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12))*.85);
      if(bark){ float m=smoothstep(.56,.8,texture2D(uNoise,vW.xz*.31+vW.y*.17).g+gn.y*.35-.05*vU.w); alb=mix(alb,vec3(.105,.17,.035)*(1.+s.g),m*.75); } }
    if(vW.y<.5) { float wet=smoothstep(.5,.1,vW.y); alb*=1.-.3*wet; gloss=max(gloss,wet*.3); }
    c=shade(vW,n,gn,alb,gloss,ao,0.); }
  gl_FragColor=vec4(outc(veil(c,vW)),a);
  #endif
}`;
const ROCK_FRAG = LIGHT_GLSL + SHADE_GLSL + /* glsl */ `
uniform sampler2D uTurf; varying vec3 vW,vN,vTint,vE; varying vec4 vC,vU;
#ifndef HI
varying vec4 vF;
#endif
void main(){
  vec3 alb=max(vC.rgb,vec3(0.));
  #ifdef SHADOW
  gl_FragColor=vec4(1.);
  #elif !defined(HI)
  alb*=vC.a; gl_FragColor=vec4(mix(sqrt(tone(alb*vN)),vF.rgb,vF.a),1.);
  #else
  vec3 gn=normalize(vN),n=gn,X=dFdx(vW),Y=dFdy(vW); vec3 b=pow(abs(gn),vec3(5.)); b/=b.x+b.y+b.z; vec4 s=vec4(0.); vec3 pn=vec3(0.);
  // three-way projected stone, only where a side counts
  if(b.x>.03){ vec4 q=surfTex(3.,vW.zy,X.zy,Y.zy); s+=q*b.x; vec2 g=(q.ba-.5)*2.; pn+=vec3(0.,g.y,g.x)*b.x; }
  if(b.y>.03){ vec4 q=surfTex(3.,vW.xz,X.xz,Y.xz); s+=q*b.y; vec2 g=(q.ba-.5)*2.; pn+=vec3(g.x,0.,g.y)*b.y; }
  if(b.z>.03){ vec4 q=surfTex(3.,vW.xy,X.xy,Y.xy); s+=q*b.z; vec2 g=(q.ba-.5)*2.; pn+=vec3(g.x,g.y,0.)*b.z; }
  float big=texture2D(uNoise,vW.xz*.09+vW.y*.06).g,fine=texture2D(uNoise,(vW.xz+vW.y*.7)*.43).g;
  // bedding: thin layers of slightly different colour that run through the whole boulder
  float bed=texture2D(uNoise,vec2(vW.y*.34+big*.22+dot(vW.xz,vec2(.02,.013)),.37)).g; alb*=.6+.8*bed; alb=mix(alb,alb*vec3(1.16,1.02,.86),smoothstep(.45,.62,big));
  vec2 fu=b.x>b.z?vW.zy:vW.xy; if(b.y>.5) fu=vW.xz; vec4 f=surfTex(3.,fu*2.9+.37,dFdx(fu)*2.9,dFdy(fu)*2.9); float pit=texture2D(uNoise,fu*.9).g;
  alb*=(.5+s.r*1.05)*(.62+.8*f.r)*(.78+.44*pit); float ao=vC.a*(.76+.28*s.g); alb*=.7+.3*vC.a; n=normalize(gn+pn*.42+(b.y>.5?vec3(f.b-.5,0.,f.a-.5):b.x>b.z?vec3(0.,f.a-.5,f.b-.5):vec3(f.b-.5,f.a-.5,0.))*.75);
  // moss and lichen from above, sea wear below
  float dry=smoothstep(.9,2.6,vW.y),cush=texture2D(uTurf,vW.xz*.9+vW.y*.2).a,m=smoothstep(.5,.66,gn.y*.62+(fine-.5)*.8+(big-.5)*.7+(cush-.4)*.35+.1*s.g)*dry; vec3 mc=vTint*(.3+.95*cush)*(.75+.5*fine); alb=mix(alb,mc,m*.94); n=normalize(mix(n,gn+(texture2D(uNoise,vW.xz*1.3).bga-.5)*.9,m*.8));
  alb=mix(alb,alb*1.5+.03,smoothstep(.66,.74,texture2D(uNoise,(vW.xy+vW.zz)*.9).g)*(1.-m)*.35*dry);
  float wet=smoothstep(.7+(big-.5)*.8,.15,vW.y); alb*=1.-.42*wet; float gloss=max(.05,wet*.45)*(1.-m);
  gl_FragColor=vec4(outc(veil(shade(vW,n,gn,alb,gloss,ao,0.),vW)),1.);
  #endif
}`;
export interface PlantOpt { /** x..y fade in, z..w fade out, metres from the camera */ band: THREE.Vector4; /** the fade-out is the end of the plant, not a change of detail: shrink it */ shrink?: boolean; bend?: number; /** how far leaves look past their neighbours for the sun */ bias?: number; trans?: number; /** gives way to the player */ soft?: boolean; cast?: boolean; }
export function plantMat(rock: boolean, o: PlantOpt) {
  const uniforms = { ...FU, uBand: { value: o.band }, uShrink: { value: o.shrink ? 1 : 0 }, uSp: { value: new THREE.Vector4(o.bend ?? 1, o.bias ?? 0.5, o.trans ?? 0.6, o.soft ? 1 : 0) }, uBk: { value: 0 } } as never, defines: Record<string, string> = rock ? { ROCK: '1' } : {};
  const fragmentShader = rock ? ROCK_FRAG : PLANT_FRAG, side = rock ? THREE.FrontSide : THREE.DoubleSide, m = rawMat({ uniforms, defines, side, vertexShader: PLANT_VERT, fragmentShader }); m.alphaToCoverage = !rock;
  if (o.cast) m.userData.depth = rawMat({ uniforms, defines: { ...defines, SHADOW: '1' }, side, vertexShader: PLANT_VERT, fragmentShader, colorWrite: false }); return m;
}
export const bakeMat = () => rawMat({ uniforms: { ...FU, uBand: { value: new THREE.Vector4() }, uShrink: { value: 0 }, uSp: { value: new THREE.Vector4() }, uBk: { value: 0 } } as never, defines: { BAKE: '1' }, side: THREE.DoubleSide, vertexShader: PLANT_VERT, fragmentShader: PLANT_FRAG });

/** Trees on the horizon: one picture each, taken from the real model at boot, always turned to the camera and lit with the model's normals. */
export function farMat(band: THREE.Vector4) {
  const m = rawMat({ uniforms: { ...FU, uBand: { value: band } } as never, side: THREE.DoubleSide, vertexShader: LIGHT_GLSL + WIND + /* glsl */ `
attribute vec4 iA,iB; uniform vec4 uBand,uFarX[16]; varying vec3 vW,vR,vZ,vL; varying vec2 vU; varying vec3 vTint,vFlo;
#ifndef HI
varying vec4 vF;
#endif
void main(){ vec3 o=iA.xyz; float d=distance(o.xz,uCam.xz)*uZoom,k=smoothstep(uBand.x,uBand.y,d)*(1.-smoothstep(uBand.z,uBand.w,d)),s=iA.w*uGrow; int i=int(iB.x+.5); vec4 e=uFarX[i];
  vec3 z=vec3(uCam.x-o.x,0.,uCam.z-o.z); z/=max(length(z),.01); vec3 x=vec3(z.z,0.,-z.x); float h=(e.y+uv.y*e.x)*s; float gr=smoothstep(.0,.6,k); vec3 p=x*((uv.x-.5)*e.x+e.w)*s*gr+vec3(0.,h*gr,0.); p.xz+=bendAt(o.xz,max(h,0.),gustAt(o.xz),e.z);
  vW=o+p; vR=x; vZ=z; vU=(vec2(mod(float(i),4.),floor(float(i)/4.))+mix(vec2(.006),vec2(.994),uv))*.25; vTint=unpk(iB.z); vFlo=unpk(iB.w); vL=vec3(0.); gl_Position=k<=.001?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vW,1.);
  #ifndef HI
  vL=lightAt(vW,normalize(z*.5+vec3(0.,.25+uv.y*.8,0.)))+uSunCol*.1; vF=fogAt(vW); vF.rgb=sqrt(vF.rgb);
  #endif
}`, fragmentShader: LIGHT_GLSL + SHADE_GLSL + LEAFLIGHT + /* glsl */ `
uniform sampler2D uFarA,uFarN; varying vec3 vW,vR,vZ,vL,vTint,vFlo; varying vec2 vU;
#ifndef HI
varying vec4 vF;
#endif
void main(){ vec4 s=texture2D(uFarA,vU); float a=s.a; vec2 q=vU*1024.,dx=dFdx(q),dy=dFdy(q); a*=1.+max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))))*.3;
  #ifdef SOFT
  a=clamp((a-.45)/max(fwidth(a),.0001)+.5,0.,1.); if(a<.02) discard;
  #else
  if(a<.42) discard; a=1.;
  #endif
  vec4 b=texture2D(uFarN,vU); float k=1./max(s.a,.04); s.rgb*=k; b*=k; // empty texels are black: undo their share
  vec3 alb=s.rgb*s.rgb*mix(vTint,vFlo,clamp(b.a,0.,1.)); b.xyz=b.xyz*2.-1.;
  #ifdef HI
  vec3 n=normalize(vR*b.x+vec3(0.,b.y,0.)+vZ*b.z); vec3 c=leafLit(vW,n,alb,6.,.5); gl_FragColor=vec4(outc(veil(c,vW)),a);
  #else
  gl_FragColor=vec4(mix(sqrt(tone(alb*vL)),vF.rgb,vF.a),1.);
  #endif
}` }); m.alphaToCoverage = true; return m;
}

/**
 * Grass. Lit per corner and per blade (one shadow look-up each, slightly scattered, so that shadow edges on the meadow are soft),
 * which keeps the many small pixels cheap. Colours start from the ground colour under each clump and its large-scale patches.
 * uR = (near clumps fade out from, to; all grass fades out from, to). iB = (turn, ground colour, rank 0..1, slope).
 */
export const GRASS = {
  vertexShader: LIGHT_GLSL + WIND + /* glsl */ `
attribute vec4 iA,iB,blade,root; uniform vec4 uR,uShP; uniform mat4 uShM; uniform highp sampler2DShadow uShadow; centroid varying vec3 vW,vA,vS;
#ifndef HI
varying vec4 vF;
#endif
void main(){
  vec3 o=iA.xyz; float t=uFogP.w,H=iA.w*blade.z*1.25,h=blade.y,r=blade.w,d=distance(o.xz,uCam.xz),q=clamp(d/uR.w,0.,1.);
  // fewer clumps with distance; each one shrinks away when its turn comes
  float live=smoothstep(0.,.1,max(.16,1.-.95*pow(q,.55))+.04-iB.z)*(1.-smoothstep(uR.z,uR.w,d)),near=1.-smoothstep(uR.x,uR.y,d);
  #ifdef NEAR
  live*=near;
  #else
  live*=1.-near;
  #endif
  live*=uGrow; if(live<=.001){ gl_Position=vec4(2.,2.,2.,1.); return; } H*=live; float cy=cos(iB.x),sy=sin(iB.x); mat2 R=mat2(cy,-sy,sy,cy); vec2 e=R*root.zw,rt=R*root.xy*(.75+.25*live); vec3 gn=vec3(mod(iB.w,256.)/127.5-1.,0.,floor(iB.w/256.)/127.5-1.); gn.y=sqrt(max(.05,1.-dot(gn.xz,gn.xz)));
  vec3 b=o+vec3(rt.x,-dot(gn.xz,rt)/gn.y,rt.y); float g=gustAt(b.xz),W=uWind.y,ph=b.x*.9+b.z*1.1;
  // the blade: leans out, bows in the wind, steps aside for the player
  vec2 push=e*(.28+.5*r)*h*h+uWind.xz*(.16*W+(.28+.5*W)*g+(.05+.12*g)*sin(t*2.4+ph*.5+r*3.)+.045*(.4+g)*sin(t*6.5+ph+r*30.))*h*h*1.15;
  vec2 c=b.xz-uCam.xz; float cl=length(c),tr=smoothstep(.85,.1,cl)*smoothstep(2.7,1.9,uCam.y-b.y); push+=c/max(cl,.03)*tr*.9*h;
  vec3 p=vec3(push.x,h/sqrt(1.+dot(push,push)*.9)*(1.-.45*tr),push.y)*H; vec2 v=normalize(c+vec2(1e-4)),sd=vec2(-e.y,e.x),vp=vec2(-v.y,v.x); sd=normalize(mix(sd*sign(dot(sd,vp)+1e-4),vp,.5));
  p.xz+=sd*blade.x*(.0125+.011*H)*(1.-h*h*.72)*(1.+d*.032); vW=b+p;
  vec3 n=normalize(gn*1.25+vec3(e.x,0.,e.y)*(.5*h)+vec3(sd.x,0.,sd.y)*blade.x*.22);
  // the same dry and lush patches as the ground shader
  float mac=textureLod(uNoise,b.xz*.0131,0.).g,mid=textureLod(uNoise,b.xz*.083+.3,0.).g; vec3 base=unpk(iB.y); base*=mix(vec3(1.),vec3(1.1,1.01,.86),smoothstep(.46,.64,mac)*.55); base=mix(base,base*vec3(.72,.93,.8),smoothstep(.5,.66,mid)*.4);
  vec3 tip=mix(base*vec3(1.3,1.26,1.1),base*vec3(1.6,1.4,.98),r*r); vec3 col=mix(base*.5,mix(base*1.02,tip,smoothstep(.35,1.,h)),smoothstep(-.05,.62,h)); col*=1.+.22*g*h+(r-.5)*.24; float ao=.5+.5*h;
  #ifndef HI
  vec3 L=lightAt(vW,n); vA=sqrt(tone(col*L*(.7+.3*ao))); vS=vec3(0.); vF=fogAt(vW); vF.rgb=sqrt(vF.rgb);
  #else
  float sh=1.; if(uShP.y>.5){ vec3 s=(uShM*vec4(b+vec3(0.,.12,0.)+uSunDir*.12,1.)).xyz; vec2 j=abs(s.xy-.5)*2.; float f=smoothstep(1.,.82,max(j.x,j.y)); if(f>0.&&s.z<.999){ s.xy+=vec2(cos(r*40.),sin(r*40.))*uShP.z*1.8*r; sh=mix(1.,texture(uShadow,vec3(s.xy,s.z-.0012)),f); } }
  vec3 V=normalize(uCam-vW); float nl=dot(n,uSunDir),back=pow(clamp(dot(-V,uSunDir)*.5+.5,0.,1.),5.);
  vA=col*(mix(uAmbGnd,uAmbSky,n.y*.5+.5)*.84*ao+lampsAt(vW,n)*ao+vec3(uFlash)); vS=uSunCol*1.06*sh*(col*clamp(nl*.9+.1,0.,1.)*mix(ao,1.,.5)+col*vec3(1.12,1.1,.55)*back*h*.55+vec3(.05)*h*pow(max(dot(n,normalize(V+uSunDir)),0.),24.));
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`,
  fragmentShader: LIGHT_GLSL + SHADE_GLSL + /* glsl */ `
centroid varying vec3 vW,vA,vS; // centroid, and never below zero: thin blades would otherwise give wild values at their edges
#ifndef HI
varying vec4 vF;
#endif
void main(){
  #ifdef HI
  gl_FragColor=vec4(outc(veil(max(vA,vec3(0.))+max(vS,vec3(0.))*cloudLit(vW.xz),vW)),1.);
  #else
  gl_FragColor=vec4(mix(vA,vF.rgb,vF.a),1.);
  #endif
}` };
