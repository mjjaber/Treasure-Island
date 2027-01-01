import * as THREE from 'three';
import { MAP_HALF, heightMap, MAP_N } from '../world/world';
import { giants, NG, NW, OPEN_N, openMap, sea, SEA_GLSL, sets, waves } from '../world/waves';
import { SURF_GLSL } from './surf';
import { TIDE_GLSL } from './shore';

/** Uniforms shared by every material; updated once per frame. */
export const G = {
  uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3) }, uSunCol: { value: new THREE.Color() },
  uAmbSky: { value: new THREE.Color() }, uAmbGnd: { value: new THREE.Color() },
  uSkyTop: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() },
  /** density, cloud shadow strength 0..1, underwater 0/1, seconds */
  uFogP: { value: new THREE.Vector4(0.001, 1, 0, 0) },
  uNight: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(1, 0, 1) },
  uLp: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 1)) }, uLc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
  uWave: { value: Array.from({ length: NW }, () => new THREE.Vector4()) }, uWaveL: { value: new Float32Array(NW) },
  uGiant: { value: Array.from({ length: NG }, () => new THREE.Vector4()) }, uSetP: { value: new THREE.Vector2() }, uOpen: { value: null as THREE.Texture | null },
  uStorm: { value: new THREE.Vector4(0, 0, 1, 0) }, uSea: { value: 0.5 },
  uMap: { value: null as THREE.Texture | null }, uNoise: { value: null as THREE.Texture | null },
  /** Sea ripples and foam lace, see watertex.ts */ uRip: { value: null as THREE.Texture | null },
  /** The two nearest ships: world to ship, and (half beam, half length, a hand above the deck, draft); half beam 0 = none */
  uHI: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uHD: { value: [new THREE.Vector4(0, 1, 0, 0), new THREE.Vector4(0, 1, 0, 0)] },
  uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() },
  uFlash: { value: 0 },
  /** Clouds and their shadows share this: drift x, drift z (metres), cover 0..1, unused */
  uCloud: { value: new THREE.Vector4(0, 0, 0.45, 0) },
  /** Surface textures, see surf.ts: R brightness, G height, BA normal */
  uSurf: { value: null as THREE.Texture | null },
  /** Sun shadow map: matrix, (texel size in metres, on/off, texel size in uv, unused), map */
  uShM: { value: new THREE.Matrix4() }, uShP: { value: new THREE.Vector4(0.1, 0, 0.001, 0) }, uShadow: { value: null as THREE.Texture | null },
};
export function initTextures() {
  const m = new THREE.DataTexture(heightMap, MAP_N, MAP_N, THREE.RedFormat); m.minFilter = m.magFilter = THREE.LinearFilter; m.needsUpdate = true; G.uMap.value = m; const o = new THREE.DataTexture(openMap, OPEN_N, OPEN_N, THREE.RedFormat); o.minFilter = o.magFilter = THREE.LinearFilter; o.needsUpdate = true; G.uOpen.value = o;
  G.uNoise.value = makeNoiseTex();
}
/** R: foam cells, G: soft noise, BA: normal of the soft noise. Tiles. */
function makeNoiseTex() {
  const N = 256, C = 9, px: number[] = [], py: number[] = [];
  let s = 1234567; const rnd = () => ((s = Math.imul(s, 1103515245) + 12345) >>> 8 & 0xffff) / 65536;
  for (let i = 0; i < C * C; i++) { px.push(rnd()); py.push(rnd()); }
  const H = new Float32Array(N * N), F = new Float32Array(N * N);
  const lat = (p: number) => { const a = new Float32Array(p * p); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const L = [4, 8, 16, 32, 64].map((p) => ({ p, a: lat(p) }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, amp = 0.5;
    for (const { p, a } of L) { const u = (x / N) * p, w = (y / N) * p, i = Math.floor(u), j = Math.floor(w); let fu = u - i, fv = w - j; fu = fu * fu * (3 - 2 * fu); fv = fv * fv * (3 - 2 * fv); const g = (ii: number, jj: number) => a[(jj % p) * p + (ii % p)]; v += amp * ((g(i, j) * (1 - fu) + g(i + 1, j) * fu) * (1 - fv) + (g(i, j + 1) * (1 - fu) + g(i + 1, j + 1) * fu) * fv); amp *= 0.5; }
    H[y * N + x] = v;
    const cx = (x / N) * C, cy = (y / N) * C; let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = Math.floor(cx) + i, gy = Math.floor(cy) + j, k = ((gy + C) % C) * C + ((gx + C) % C), dx = gx + px[k] - cx, dy = gy + py[k] - cy, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    F[y * N + x] = Math.max(0, 1 - (d2 - d1) * 3.2);
  }
  const D = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, r = H[y * N + ((x + 1) % N)], l = H[y * N + ((x + N - 1) % N)], u = H[((y + 1) % N) * N + x], d = H[((y + N - 1) % N) * N + x];
    D[k * 4] = F[k] * 255; D[k * 4 + 1] = H[k] * 255; D[k * 4 + 2] = Math.max(0, Math.min(255, 128 + (l - r) * 1500)); D[k * 4 + 3] = Math.max(0, Math.min(255, 128 + (d - u) * 1500));
  }
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/**
 * Shared shader code. Two looks are built from it:
 *  - without HI (no graphics card): light is worked out per corner and written straight to the screen;
 *  - with HI (every phone or PC with a real GPU): per-pixel light, surface textures, sun shadows, water absorption,
 *    and linear HDR output that post.ts turns into the final picture.
 * All colours in here are linear light. End every shader with `outc(colour)`.
 */
export const LIGHT_GLSL = /* glsl */ `
uniform vec3 uSunDir,uSunCol,uAmbSky,uAmbGnd,uSkyTop,uFogCol,uFogSun,uCam,uWind,uDeep,uShallow; uniform vec4 uFogP,uCloud; uniform float uNight,uFlash;
uniform vec4 uLp[4]; uniform vec3 uLc[4];
#ifndef NL
#define NL 4
#endif
/** Height of the water straight above or below the point being lit: storm waves lift and drop it by many metres. Set it before any of the functions below; 0 in calm seas. */
float SEA=0.;
vec3 tone(vec3 c){ c=c/(1.+max(max(c.r,c.g),c.b)*.22)*1.16; return clamp(c,0.,1.); }
/** Linear light to whatever the current target wants. */
vec3 outc(vec3 c){
#ifdef HI
  return c;
#else
  return sqrt(tone(c));
#endif
}
/** Colour of the clear sky in direction v (linear). */
vec3 skyAt(vec3 v){ float s=max(dot(v,uSunDir),0.); float up=clamp(v.y,0.,1.); float w=1.-up; w*=w; vec3 h=mix(uFogCol,uFogSun,s*s*(.35+.65*s*s)); return mix(uSkyTop,h,w*w*(.6+.4*w)); }
/** Haze colour (linear) and amount between the camera and wp. */
vec4 fogAt(vec3 wp){ vec3 d=wp-uCam; float L=length(d); vec3 v=d/max(L,.01); float s=max(dot(v,uSunDir),0.);
  if(uFogP.z>.5){ float f=1.-exp(-L*uFogP.x); return vec4(mix(uFogCol,uFogSun,clamp(v.y*.5+.5,0.,1.)),f); }
  float x=L*uFogP.x; return vec4(mix(uFogCol,uFogSun,s*s*(.35+.65*s*s)),1.-exp(-x*sqrt(x))); }
vec3 lampsAt(vec3 wp,vec3 n){ vec3 l=vec3(0.); for(int i=0;i<NL;i++){ vec3 d=uLp[i].xyz-wp; float q=dot(d,d); float r=uLp[i].w; float at=clamp(1.-q/(r*r),0.,1.); if(at>0.) l+=uLc[i]*at*at*(.45+.55*max(dot(n,d)/sqrt(q+.01),0.)); } return l; }
/** Cheap light for the no-GPU look: no shadows or textures. */
vec3 lightAt(vec3 wp,vec3 n){
  float nl=dot(n,uSunDir); float w=clamp(nl*.85+.15,0.,1.);
  vec3 l=mix(uAmbGnd,uAmbSky,n.y*.5+.5)+uSunCol*w+vec3(uFlash);
  if(wp.y<SEA){ vec3 a=exp(max(wp.y-SEA,-26.)*vec3(.13,.045,.035)); l=l*a*vec3(.75,1.,1.02)+vec3(.0,.02,.03); }
  return l+lampsAt(wp,n); }
`;
/** Where the nearest ships are. wet() is the sea cut out to the shape of the hull; aboard() says whether something is on or in a ship, and so dry even when a wave stands higher than the deck. */
export const HULL_GLSL = /* glsl */ `
uniform mat4 uHI[2]; uniform vec4 uHD[2];
float halfBeam(float z,vec4 d){ float u=z/d.y*.5+.5; if(u<0.||u>1.) return 0.; float k=max(0.,1.-u/.46),s=max(0.,(u-.6)/.4); return d.x*(1.-k*k)*(1.-.22*s*s); }
bool hull(vec3 p,vec4 d){ if(d.x<=0.||p.y>d.z||p.y<-d.w) return false; return abs(p.x)<halfBeam(p.z,d)*.9*sqrt(clamp(1.+p.y/d.w,0.,1.)); }
bool aboard(vec3 wp){ for(int i=0;i<2;i++){ vec4 d=uHD[i]; if(d.x<=0.) continue; vec3 p=(uHI[i]*vec4(wp,1.)).xyz; float b=halfBeam(p.z,d); if(b<=0.) continue; float a=abs(p.x)/b; if(a<1.02&&p.y>mix(-d.w*.6,d.z-.6,a*a*a*a*a*a)) return true; } return false; }
`;
/** Fragment-only part of the HI look. Needs LIGHT_GLSL first. */
export const SHADE_GLSL = /* glsl */ `
uniform sampler2D uNoise,uRip; uniform highp sampler2DArray uSurf; uniform highp sampler2DShadow uShadow; uniform mat4 uShM; uniform vec4 uShP;
${SURF_GLSL}
/** 0 in the shadow of a drifting cloud, 1 in the sun. */
float cloudLit(vec2 xz){ vec2 u=(xz-uCloud.xy)*.00115; float k=texture2D(uNoise,u).g*.65+texture2D(uNoise,u*2.3+.37).g*.35; return 1.-uFogP.y*smoothstep(.62-uCloud.z*.28,.78-uCloud.z*.2,k); }
/** Sun visibility from the shadow map, 0..1. gn is the flat surface normal. */
float sunLit(vec3 wp,vec3 gn){
  if(uShP.y<.5) return 1.; float sl=1.-clamp(dot(gn,uSunDir),0.,1.); vec3 s=(uShM*vec4(wp+gn*uShP.x*(.8+1.9*sl),1.)).xyz; vec2 e=abs(s.xy-.5)*2.; float f=smoothstep(1.,.82,max(e.x,e.y)); if(f<=0.||s.z>.999) return 1.;
  float v=0.; float p=uShP.z; s.z-=.0006;
  #ifdef SOFT
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; vec2 r=vec2(cos(a),sin(a))*p*1.6; vec2 q=vec2(-r.y,r.x);
  v=texture(uShadow,vec3(s.xy+r,s.z))+texture(uShadow,vec3(s.xy-r,s.z))+texture(uShadow,vec3(s.xy+q,s.z))+texture(uShadow,vec3(s.xy-q,s.z))+texture(uShadow,vec3(s.xy+(r+q)*.35,s.z)); v*=.2;
  #else
  p*=.75; v=(texture(uShadow,vec3(s.xy+vec2(p,p*.4),s.z))+texture(uShadow,vec3(s.xy+vec2(-p*.4,p),s.z))+texture(uShadow,vec3(s.xy+vec2(-p,-p*.4),s.z))+texture(uShadow,vec3(s.xy+vec2(p*.4,-p),s.z)))*.25;
  #endif
  return mix(1.,v,f); }
/** Dancing light nets on anything under water. */
float caustic(vec3 wp){ vec2 u=(wp.xz+uSunDir.xz/max(uSunDir.y,.3)*(-wp.y))*.105; float t=uFogP.w*.022; vec2 w=(texture2D(uNoise,u*.5+t*.6).ba-.5)*.16; float a=texture2D(uRip,u+w+vec2(t,t*.6)).b, b=texture2D(uRip,u.yx*1.27-w-vec2(t*.7,-t)).b; float k=min(a,b)*1.3+.2*a*b; k*=k; return k*k*3.1; }
/**
 * Light a surface. wp: world position, n: shading normal, gn: true surface normal, alb: colour,
 * gloss 0..1, ao 0..1, trans: how much sun glows through from behind (leaves, sails, fins).
 */
vec3 shade(vec3 wp,vec3 n,vec3 gn,vec3 alb,float gloss,float ao,float trans){
  vec3 V=normalize(uCam-wp); float nl=dot(n,uSunDir); float sh=cloudLit(wp.xz); if(nl>-.2||trans>0.) sh*=sunLit(wp,trans>0.&&dot(gn,uSunDir)<0.?-gn:gn);
  vec3 sun=uSunCol*sh*1.32; float w=clamp(nl*.95+.05,0.,1.); vec3 amb=mix(uAmbGnd,uAmbSky,n.y*.5+.5)*.84;
  vec3 wa=vec3(1.); if(wp.y<SEA){ float d=min(SEA-wp.y,30.); wa=exp(-d*vec3(.115,.036,.027)); float cf=exp(-d*.07)*smoothstep(0.,1.2,d)*max(gn.y*.75+.35,0.); sun*=wa*(.72+cf*caustic(wp)*3.4); amb=amb*mix(wa,vec3(1.),.12)*vec3(.8,1.05,1.1); }
  vec3 l=amb*ao+sun*w*mix(ao,1.,.55)+vec3(uFlash);
  l+=sun*trans*(pow(clamp(dot(-V,uSunDir)*.5+.5,0.,1.),4.)*.9+clamp(-nl,0.,1.)*.55);
  float fr=1.-max(dot(n,V),0.); fr*=fr; l+=uAmbSky*fr*fr*.45*ao; l+=lampsAt(wp,n)*mix(ao,1.,.5); vec3 c=alb*l;
  if(gloss>.01){ vec3 H=normalize(V+uSunDir); float e=mix(12.,160.,gloss*gloss); c+=sun*pow(max(dot(n,H),0.),e)*gloss*(.25+e*.006)*step(0.,nl); if(gloss>.3){ vec3 R=reflect(-V,n); R.y=abs(R.y); c=mix(c,skyAt(R)*(.4+.6*ao),(gloss-.3)*(.12+.88*fr*fr)); } }
  return c; }
/** Everything between the surface and the eye: haze, or water. */
vec3 veil(vec3 c,vec3 wp){
  vec3 d=wp-uCam; float L=length(d);
  if(uFogP.z>.5){ vec3 T=exp(-L*uFogP.x*vec3(2.1,.95,.8)); vec3 v=d/max(L,.01); return c*T+mix(uFogCol,uFogSun,clamp(v.y*.5+.5,0.,1.))*(1.-T); }
  // light bends down as it enters the sea, so even far away you look steeply into the shallows: they stay clear and turquoise
  if(wp.y<SEA-.02){ float vy=d.y/max(L,.01),k=min(L,(SEA-wp.y)/sqrt(1.-(1.-vy*vy)*.565)); vec3 T=exp(-k*vec3(.34,.075,.06)); c=c*T+mix(uShallow,uDeep,1.-exp(-k*.085))*(uAmbSky*.6+uSunCol*.5*max(uSunDir.y,.15))*(1.-exp(-k*vec3(.10,.15,.14))); }
  vec4 f=fogAt(wp); return mix(c,f.rgb,f.a); }
/** One surface texture with its own scale; d1,d2 are the screen derivatives of uv. */
vec4 surfTex(float l,vec2 uv,vec2 d1,vec2 d2){ float k=surfInfo(l).x; return textureGrad(uSurf,vec3(uv*k,l),d1*k,d2*k); }
`;
export type Kind = 'base' | 'sway' | 'rig' | 'sail' | 'fish' | 'tentacle' | 'terrain';
const mats: THREE.ShaderMaterial[] = [];
/** What the current quality level switches on in every shader. */
export const look = { hi: false, soft: false, detail: true, nl: 4 };
const flags = (d: Record<string, unknown>) => { const s = (k: string, on: boolean, v = '1') => { if (on) d[k] = v; else delete d[k]; }; s('HI', look.hi); s('SOFT', look.hi && look.soft); s('DETAIL', look.detail); s('NL', look.nl !== 4, String(look.nl)); };
export function setLook(o: Partial<typeof look>) { Object.assign(look, o); for (const m of mats) for (const q of [m, m.userData.depth as THREE.ShaderMaterial | undefined]) if (q) { flags(q.defines); q.needsUpdate = true; } }
const keep = (m: THREE.ShaderMaterial) => { mats.push(m); m.addEventListener('dispose', () => { const i = mats.indexOf(m); if (i >= 0) mats.splice(i, 1); (m.userData.depth as THREE.Material | undefined)?.dispose(); }); };
/** A hand-written material that follows the quality level (defines HI, SOFT, DETAIL) and shares the world uniforms. Begin both shaders with LIGHT_GLSL, and the fragment shader with SHADE_GLSL too if it lights surfaces. */
export function rawMat(o: THREE.ShaderMaterialParameters) { const m = new THREE.ShaderMaterial({ ...o, uniforms: { ...G, ...(o.uniforms ?? {}) } as never, defines: { ...(o.defines ?? {}) } }); flags(m.defines); keep(m); return m; }

export interface MatOpt {
  side?: THREE.Side; uniforms?: Record<string, { value: unknown }>; defs?: Record<string, string>; bones?: number; transparent?: boolean;
  /** GLSL before `main` in the vertex / fragment shader. */
  vhead?: string; fhead?: string;
  /** GLSL that may move `p` and turn `n` (object space; `t` is the time in seconds, `c4` the vertex colour with alpha). */
  vert?: string;
  /** GLSL that may move `wp` and turn `wn` (world space; `M` is the full model matrix, origin = M[3].xyz). */
  wvert?: string;
  /** GLSL that may change `alb`, `n`, `gloss`, `ao`, `trans`, `em` (light it gives off). Only runs in the HI look. */
  frag?: string;
  /** GLSL that may `discard` (leaf cards). Runs in both looks and in the shadow pass. `vC`, `vT`, `vW` are available. */
  cut?: string;
  /** Fixed shine and see-through-to-sun amounts for the whole material. */
  gloss?: number; trans?: number;
}
const KIND_VHEAD: Partial<Record<Kind, string>> = { rig: 'uniform mat4 uB[NB]; attribute float bone;', sail: 'attribute vec2 suv; uniform vec4 uSail; uniform vec4 uSailC; varying vec2 vS;', fish: 'uniform float uRate,uAmp,uPhase,uBend,uTail;', tentacle: 'uniform vec3 uP[4]; uniform float uRad,uHurt;', terrain: 'attribute vec4 spl; varying vec4 vSpl;' };
const KIND_VERT: Partial<Record<Kind, string>> = {
  rig: 'mat4 b=uB[int(bone+.5)]; p=(b*vec4(p,1.)).xyz; n=mat3(b)*n;',
  sail: `
   // suv.x across (-1..1), suv.y 0 at the yard .. 1 at the boom. uSail: x=lowered, y=belly, z=flutter; battens fold like a fan
   float lo=uSail.x; vS=suv; float top=uSailC.x+suv.x*1.1-abs(suv.x)*.15; float fold=(1.-lo);
   p.y=top+(position.y-top)*max(lo,.07);
   float pan=fract(suv.y*6.); float zig=abs(pan-.5)*2.; p.z+=fold*(zig-.5)*.9;
   float bel=(1.-suv.x*suv.x)*(.35+.65*sin(3.14159*clamp(suv.y,0.,1.)))*(1.-zig*zig*.22);
   float fl=sin(t*7.+suv.x*5.+suv.y*9.)*uSail.z*(.25+abs(suv.x))*.3;
   p.z-=lo*(bel*uSail.y+fl); n=normalize(vec3(suv.x*uSail.y*.5,-.12-.35*cos(3.14159*suv.y)*uSail.y*.3+(pan-.5)*.5*(.3+fold),1.));`,
  tentacle: `
   float tt=position.y; float it=1.-tt; vec3 c=uP[0]*it*it*it+3.*uP[1]*it*it*tt+3.*uP[2]*it*tt*tt+uP[3]*tt*tt*tt;
   vec3 tg=normalize(3.*(uP[1]-uP[0])*it*it+6.*(uP[2]-uP[1])*it*tt+3.*(uP[3]-uP[2])*tt*tt+vec3(0.,.001,0.));
   vec3 sd=normalize(cross(tg,vec3(.31,.1,.94))); vec3 ud=cross(sd,tg); float rr=uRad*(.12+pow(it,.8)*.88);
   n=sd*normal.x+ud*normal.z; p=c+(sd*position.x+ud*position.z)*rr; tint=mix(vec3(1.),vec3(2.2,.7,.7),uHurt);`,
  fish: 'p.x+=sin(t*uRate+position.z*uBend+uPhase)*uAmp*(.15+max(0.,position.z*uTail+.2));',
  terrain: 'vSpl=spl;',
};
const KIND_WVERT: Partial<Record<Kind, string>> = { sway: 'float sw=color.a; float ph=M[3].x*.13+M[3].z*.17; float gust=sin(t*1.3+ph)*.6+sin(t*2.9+ph*2.3+position.y)*.28; wp.xz+=uWind.xz*(gust+.55*uWind.y)*sw*sw*(wp.y<-.5?1.6:.75);' };
const EMIT = (k: Kind) => k === 'base' || k === 'rig' || k === 'tentacle' || k === 'terrain';
/**
 * A lit material for geometry made with GB (or anything with a 4-part `color` attribute).
 * It gets light, shadows, haze, water, textures and instancing for free, in both looks, plus a matching shadow-caster in `userData.depth`.
 * Mark meshes with `castShadow = true` to have them drawn into the sun's shadow map.
 */
export function makeMat(kind: Kind, o: MatOpt = {}) {
  const defines: Record<string, string> = { ...(o.defs ?? {}) }; if (kind === 'rig') defines.NB = String(o.bones ?? 13);
  const two = o.side === THREE.DoubleSide, uniforms = { ...G, ...(o.uniforms ?? {}) } as never;
  const vertexShader = LIGHT_GLSL + SURF_GLSL + SEA_GLSL + HULL_GLSL + (KIND_VHEAD[kind] ?? '') + (o.vhead ?? '') + /* glsl */ `
attribute vec4 color; attribute float lay; varying vec4 vC; varying vec3 vW,vN,vO,vOn; varying vec4 vT; varying float vSea;
#ifndef HI
varying vec4 vF;
#endif
#ifdef TINT
uniform vec3 uTint;
#endif
void main(){
  vec3 p=position; vec3 n=normal; vec3 tint=vec3(1.); float t=uFogP.w; vec4 c4=color;
  ${KIND_VERT[kind] ?? ''}
  ${o.vert ?? ''}
  #ifdef USE_INSTANCING
  mat4 M=modelMatrix*instanceMatrix;
  #else
  mat4 M=modelMatrix;
  #endif
  vec3 wp=(M*vec4(p,1.)).xyz; vec3 wn=normalize(mat3(M)*n);
  #ifdef USE_INSTANCING_COLOR
  tint*=instanceColor;
  #endif
  #ifdef TINT
  tint*=uTint;
  #endif
  ${KIND_WVERT[kind] ?? ''}
  ${o.wvert ?? ''}
  vW=wp; if(uStorm.w>.002) SEA=giantsAt(wp.xz,rageAt(wp.xz),0.).x; ${kind === 'base' || kind === 'rig' ? 'if(aboard(wp)) SEA=min(SEA,wp.y-.8);' : ''} vSea=SEA; vC=vec4(c4.rgb*c4.rgb*tint,c4.a); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  float sc=length(M[1].xyz); vT=vec4(uv.x<-900.?uv:uv*sc,lay,0.);
  #ifndef SHADOW
  vN=wn; vO=p*sc; vOn=n;
  #ifndef HI
  ${two ? 'if(dot(wn,uCam-wp)<0.) wn=-wn;' : ''}
  vec3 a=vC.rgb; vec3 l=lightAt(wp,wn);
  ${o.trans || kind === 'sail' ? `l+=uSunCol*${(o.trans ?? 0.35).toFixed(2)}*clamp(-dot(wn,uSunDir),0.,1.);` : ''}
  ${kind === 'sway' ? 'l+=uSunCol*.18*pow(clamp(dot(normalize(wp-uCam),uSunDir),0.,1.),3.);' : ''}
  ${EMIT(kind) ? 'float rim=1.-abs(dot(wn,normalize(uCam-wp))); l+=uAmbSky*rim*rim*rim*.5; vec3 em=a*c4.a*(.5+1.6*uNight);' : 'vec3 em=vec3(0.);'}
  vC.rgb=outc(a*l+em); vF=fogAt(wp); vF.rgb=sqrt(vF.rgb);
  #endif
  #endif
}`;
  const fragmentShader = LIGHT_GLSL + SHADE_GLSL + /* glsl */ `
varying vec4 vC; varying vec3 vW,vN,vO,vOn; varying vec4 vT; varying float vSea;
#ifndef HI
varying vec4 vF;
#endif
${kind === 'terrain' ? TIDE_GLSL : ''}
${kind === 'sail' ? 'varying vec2 vS; uniform sampler2D uEmb; uniform vec3 uEmbC; uniform vec4 uSail;' : ''}${kind === 'terrain' ? 'varying vec4 vSpl;' : ''}
${o.fhead ?? ''}
void main(){
  ${o.cut ?? ''}
  #ifdef SHADOW
  gl_FragColor=vec4(1.); return;
  #else
  vec3 alb=vC.rgb; float emb=0.; SEA=vSea;
  ${kind === 'sail' ? 'vec2 sq=vec2(vS.x*.86+.57,1.5-vS.y*2.); emb=texture2D(uEmb,clamp(sq,0.,1.)).r*.92*step(.35,uSail.x);' : ''}
  #ifndef HI
  ${kind === 'sail' ? 'alb=mix(alb,uEmbC*(.25+.3*(alb.r+alb.g+alb.b)),emb);' : ''}
  #ifdef DETAIL
  ${kind === 'terrain' ? `float d=texture2D(uNoise,vW.xz*.11+vW.y*.05).g; float d2=texture2D(uNoise,vW.xz*.021).g; alb*=.74+d*.34+d2*.26;
  if(vW.y<.3){ vec2 u=vW.xz*.085; float t=uFogP.w*.035; float k=min(texture2D(uNoise,u+t).r,texture2D(uNoise,u*1.2-t).r); alb+=k*k*uSunCol*.55*smoothstep(.3,-1.5,vW.y)*smoothstep(-19.,-3.,vW.y)*vec3(.7,1.,.9); }`
    : kind === 'base' ? 'alb*=.88+.24*texture2D(uNoise,vec2(vW.x+vW.z,vW.y*1.7+vW.x*.3)*.23).g;' : ''}
  #endif
  gl_FragColor=vec4(mix(alb,vF.rgb,vF.a),1.);
  #else
  float t=uFogP.w; vec3 gn=normalize(vN); ${two ? 'if(dot(gn,uCam-vW)<0.) gn=-gn;' : ''} vec3 n=gn; float gloss=${(o.gloss ?? 0).toFixed(3)}, ao=1., trans=${(o.trans ?? (kind === 'sail' ? 0.75 : kind === 'sway' ? 0.5 : 0)).toFixed(3)}; vec3 em=${EMIT(kind) ? 'alb*vC.a*(1.1+2.6*uNight)' : 'vec3(0.)'};
  ${kind === 'sail' ? 'alb=mix(alb,uEmbC*uEmbC,emb);' : ''}
  ${kind === 'terrain' ? TERRAIN_FRAG : SURFACE_FRAG}
  ${o.frag ?? ''}
  gl_FragColor=vec4(outc(veil(shade(vW,n,gn,alb,gloss,ao,trans)+em,vW)),1.);
  #endif
  #endif
}`;
  const m = new THREE.ShaderMaterial({ uniforms, defines, side: o.side ?? THREE.FrontSide, transparent: o.transparent ?? false, vertexShader, fragmentShader });
  const d = new THREE.ShaderMaterial({ uniforms, defines: { ...defines, SHADOW: '1' }, side: two ? THREE.DoubleSide : THREE.FrontSide, vertexShader, fragmentShader, colorWrite: false }); m.userData.depth = d;
  flags(m.defines); flags(d.defines); keep(m); return m;
}
/** Textured surfaces: the texture number and its coordinates come with the geometry (see GB.mat). */
const SURFACE_FRAG = /* glsl */ `
  float ly=floor(vT.z+.5); vec3 ox=dFdx(vO),oy=dFdy(vO);
  if(ly>.5){ vec2 uv,d1,d2; if(vT.x<-900.){ vec3 q=abs(vOn); if(q.y>q.x&&q.y>q.z){ uv=vO.xz; d1=ox.xz; d2=oy.xz; } else if(q.x>q.z){ uv=vO.zy; d1=ox.zy; d2=oy.zy; } else { uv=vO.xy; d1=ox.xy; d2=oy.xy; } } else { uv=vT.xy; d1=dFdx(uv); d2=dFdy(uv); }
    vec4 s=surfTex(ly,uv,d1,d2); alb*=s.r*2.15; ao*=.72+.34*s.g; vec2 g=(s.ba-.5)*2.; gloss=max(gloss,surfInfo(ly).y*(.5+s.g));
    vec3 a=dFdx(vW),b=dFdy(vW); vec3 bp=cross(b,gn),ap=cross(gn,a); vec3 T=bp*d1.x+ap*d2.x,B=bp*d1.y+ap*d2.y; float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); n=normalize(gn+(T*g.x+B*g.y)*im*.8); }
  else { vec2 q=vO.xz+vO.y*vec2(.7,.43); alb*=.93+.14*texture2D(uNoise,q*.31).g; }
  float ys=vW.y-SEA; if(ys<.55&&ys>-.6){ float wet=smoothstep(.55,.15,ys); alb*=1.-.3*wet; gloss=max(gloss,wet*.3); }`;
/** Ground: sand, grass, rock and dirt blended by weight and by the height in each texture. spl = (sand, grass, rock, dirt). */
const TERRAIN_FRAG = /* glsl */ `
  vec2 g=vec2(0.); float h=.5; { vec2 w0=vW.xz,dx=dFdx(w0),dy=dFdy(w0); float mac=texture2D(uNoise,w0*.017).g,mid=texture2D(uNoise,w0*.085).g; vec4 w=vSpl; w.xy=max(w.xy+vec2(-1.,1.)*(mid-.5)*.5*step(.02,w.x)*step(.02,w.y),0.);
    vec4 a=vec4(0.); float tw=0.; vec3 sg=vec3(0.);
    if(w.x>.02){ vec4 s=surfTex(1.,w0,dx,dy); float k=w.x*(.3+s.g); a+=s*k; tw+=k; }
    if(w.y>.02){ vec4 s=mix(surfTex(2.,w0,dx,dy),surfTex(2.,w0.yx*.31,dx.yx*.31,dy.yx*.31),.4); float k=w.y*(.35+s.g); a+=s*k; tw+=k; }
    if(w.w>.02){ vec4 s=surfTex(5.,w0,dx,dy); float k=w.w*(.35+s.g); a+=s*k; tw+=k; }
    a/=max(tw,.001); g=(a.ba-.5)*2.*step(.001,tw); n=normalize(gn+vec3(g.x,0.,g.y)*.55);
    if(w.z>.02){ vec3 q=abs(gn); vec4 s; vec2 r; if(q.y>.8){ s=surfTex(3.,w0,dx,dy); r=(s.ba-.5)*2.; s.ba=r; n=mix(n,normalize(gn+vec3(r.x,0.,r.y)*.8),w.z); } else { vec3 px=dFdx(vW),py=dFdy(vW); if(q.x>q.z){ s=surfTex(4.,vW.zy,px.zy,py.zy); r=(s.ba-.5)*2.; n=mix(n,normalize(gn+vec3(0.,r.y,r.x)*.9),w.z); } else { s=surfTex(4.,vW.xy,px.xy,py.xy); r=(s.ba-.5)*2.; n=mix(n,normalize(gn+vec3(r.x,r.y,0.)*.9),w.z); } } float k=smoothstep(.25,.75,w.z+(s.g-.5)*.5); a=mix(a,s,k); }
    alb*=a.r*2.15*(.8+.24*mac+.18*mid); ao*=.7+.36*a.g; h=a.g; }
  if(vW.y<.9&&vW.y>-1.){ // wet sand, in step with the surf (see shore.ts): dark and shining where the last wave has been, with a little lace left at its highest point
    float b=beat(vW.xz,t),pb=fract(b),y=vW.y+(h-.5)*.05; vec2 sw=swash(b)*RUNUP-.04; float wet=smoothstep(.15,-.01,y-sw.y),shine=wet*smoothstep(-.35,-.02,vW.y); alb*=1.-.42*wet; n=normalize(mix(n,gn,wet*.65)); gloss=max(gloss,shine*.62);
    float lace=smoothstep(.5,.68,texture2D(uRip,vW.xz*.36).b)*smoothstep(.055,.0,abs(y-sw.y+.03))*smoothstep(.3,.5,pb)*smoothstep(1.,.6,pb); alb=mix(alb,vec3(.9,.93,.92),lace*.75); }`;
/** The workhorse materials. */
export const M = { base: null as never as THREE.ShaderMaterial, two: null as never as THREE.ShaderMaterial, sway: null as never as THREE.ShaderMaterial, terrain: null as never as THREE.ShaderMaterial };
export function initMaterials() { M.base = makeMat('base'); M.two = makeMat('base', { side: THREE.DoubleSide }); M.sway = makeMat('sway', { side: THREE.DoubleSide }); M.terrain = makeMat('terrain'); }

/** Hands the state of the sea (world/waves.ts) to the shaders, once per frame. Phases are wrapped here, where numbers are exact. */
export function setSeaUniforms(t: number) {
  const P = Math.PI * 2; waves.forEach((w, i) => { G.uWave.value[i].set(w.kx, w.kz, w.A, -((w.w * t) % P)); G.uWaveL.value[i] = w.L; }); giants.forEach((w, i) => G.uGiant.value[i].set(w.kx, w.kz, w.A, -((w.w * t) % P)));
  G.uSetP.value.set((sets[0].w * t) % P, (sets[1].w * t) % P); G.uStorm.value.set(sea.sx, sea.sz, sea.sr, sea.si); G.uSea.value = sea.base;
}
