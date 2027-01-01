import * as THREE from 'three';
import { MAP_HALF, heightMap, MAP_N } from '../world/world';
import { NW } from '../world/waves';

/** Uniforms shared by every material; updated once per frame. */
export const G = {
  uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3) }, uSunCol: { value: new THREE.Color() },
  uAmbSky: { value: new THREE.Color() }, uAmbGnd: { value: new THREE.Color() },
  uSkyTop: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() },
  /** density, unused, underwater 0/1, seconds */
  uFogP: { value: new THREE.Vector4(0.001, 1, 0, 0) },
  uNight: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(1, 0, 1) },
  uLp: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 1)) }, uLc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
  uWave: { value: Array.from({ length: NW }, () => new THREE.Vector4()) }, uWaveL: { value: new Float32Array(NW) },
  uStorm: { value: new THREE.Vector4(0, 0, 1, 0) }, uSea: { value: 0.5 },
  uMap: { value: null as THREE.Texture | null }, uNoise: { value: null as THREE.Texture | null },
  uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() },
  uFlash: { value: 0 },
};
export function initTextures() {
  const m = new THREE.DataTexture(heightMap, MAP_N, MAP_N, THREE.RedFormat); m.minFilter = m.magFilter = THREE.LinearFilter; m.needsUpdate = true; G.uMap.value = m;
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

export const LIGHT_GLSL = /* glsl */ `
uniform vec3 uSunDir,uSunCol,uAmbSky,uAmbGnd,uSkyTop,uFogCol,uFogSun,uCam,uWind; uniform vec4 uFogP; uniform float uNight,uFlash;
uniform vec4 uLp[4]; uniform vec3 uLc[4];
vec3 skyAt(vec3 v){ float s=max(dot(v,uSunDir),0.); float up=clamp(v.y,0.,1.); float w=1.-up; w*=w; vec3 h=mix(uFogCol,uFogSun,s*s*(.35+.65*s*s)); return mix(uSkyTop,h,w*w*(.6+.4*w)+.0); }
vec4 fogAt(vec3 wp){ vec3 d=wp-uCam; float L=length(d); vec3 v=d/max(L,.01); float s=max(dot(v,uSunDir),0.);
  if(uFogP.z>.5){ float f=1.-exp(-L*uFogP.x); return vec4(mix(uFogCol,uFogSun,clamp(v.y*.5+.5,0.,1.)),f); }
  float x=L*uFogP.x; return vec4(mix(uFogCol,uFogSun,s*s*(.35+.65*s*s)),1.-exp(-x*sqrt(x))); }
vec3 lightAt(vec3 wp,vec3 n){
  float nl=dot(n,uSunDir); float w=clamp(nl*.85+.15,0.,1.);
  vec3 l=mix(uAmbGnd,uAmbSky,n.y*.5+.5)+uSunCol*w+vec3(uFlash);
  if(wp.y<0.){ vec3 a=exp(max(wp.y,-26.)*vec3(.13,.045,.035)); l=l*a*vec3(.75,1.,1.02)+vec3(.0,.02,.03); }
  
#ifndef NL
#define NL 4
#endif
  for(int i=0;i<NL;i++){ vec3 d=uLp[i].xyz-wp; float q=dot(d,d); float r=uLp[i].w; float at=clamp(1.-q/(r*r),0.,1.); if(at>0.) l+=uLc[i]*at*at*(.45+.55*max(dot(n,d)/sqrt(q+.01),0.)); }
  return l; }
`;
export type Kind = 'base' | 'sway' | 'rig' | 'sail' | 'fish' | 'tentacle' | 'terrain';
const VERT: Record<Kind, string> = {
  base: '', terrain: '',
  sway: `float sw=color.a; vec3 q=(M*vec4(0.,0.,0.,1.)).xyz; float ph=q.x*.13+q.z*.17; float gust=sin(uFogP.w*1.3+ph)*.6+sin(uFogP.w*2.9+ph*2.3+position.y)*.28; wp.xz+=uWind.xz*(gust+.55*uWind.y)*sw*sw*(wp.y<-.5?1.6:.75);`,
  rig: '', sail: '',
  fish: `p.x+=sin(uFogP.w*uRate+position.z*uBend+uPhase)*uAmp*(.15+max(0.,position.z*uTail+.2));`,
  tentacle: '',
};
const mats: THREE.ShaderMaterial[] = [];
export const detail = { on: true };
export interface MatOpt { side?: THREE.Side; uniforms?: Record<string, { value: unknown }>; defs?: Record<string, string>; bones?: number; transparent?: boolean; emblem?: boolean; }
export function makeMat(kind: Kind, o: MatOpt = {}) {
  const defines: Record<string, string> = { ...(o.defs ?? {}) };
  if (kind === 'rig') defines.NB = String(o.bones ?? 13);
  if (detail.on) defines.DETAIL = '1'; if (nl !== 4) defines.NL = String(nl);
  const head = { base: '', terrain: '', sway: '', rig: 'uniform mat4 uB[NB]; attribute float bone;', sail: 'attribute vec2 suv; uniform vec4 uSail; uniform vec4 uSailC; varying vec2 vS;', fish: 'uniform float uRate,uAmp,uPhase,uBend,uTail;', tentacle: 'uniform vec3 uP[4]; uniform float uRad,uHurt; ' }[kind];
  const m = new THREE.ShaderMaterial({
    uniforms: { ...G, ...(o.uniforms ?? {}) } as never, defines, side: o.side ?? THREE.FrontSide, vertexColors: false, transparent: o.transparent ?? false,
    vertexShader: LIGHT_GLSL + head + /* glsl */ `
attribute vec4 color; varying vec3 vC; varying vec4 vF; varying vec3 vW;
#ifdef TINT
uniform vec3 uTint; 
#endif
void main(){
  vec3 p=position; vec3 n=normal; vec3 tint=vec3(1.);
  ${kind === 'rig' ? 'mat4 b=uB[int(bone+.5)]; p=(b*vec4(p,1.)).xyz; n=mat3(b)*n;' : ''}
  ${kind === 'sail' ? `
   // suv.x across (-1..1), suv.y 0 at the yard .. 1 at the boom. uSail: x=lowered, y=belly, z=flutter; battens fold like a fan
   float lo=uSail.x; vS=suv; float top=uSailC.x+suv.x*1.1-abs(suv.x)*.15; float fold=(1.-lo);
   p.y=top+(position.y-top)*max(lo,.07);
   float pan=fract(suv.y*6.); float zig=abs(pan-.5)*2.; p.z+=fold*(zig-.5)*.9;
   float bel=(1.-suv.x*suv.x)*(.35+.65*sin(3.14159*clamp(suv.y,0.,1.)))*(1.-zig*zig*.22);
   float fl=sin(uFogP.w*7.+suv.x*5.+suv.y*9.)*uSail.z*(.25+abs(suv.x))*.3;
   p.z-=lo*(bel*uSail.y+fl); n=normalize(vec3(suv.x*uSail.y*.5,-.12-.35*cos(3.14159*suv.y)*uSail.y*.3+(pan-.5)*.5*(.3+fold),1.)); ` : ''}
  ${kind === 'tentacle' ? `
   float t=position.y; float it=1.-t; vec3 c=uP[0]*it*it*it+3.*uP[1]*it*it*t+3.*uP[2]*it*t*t+uP[3]*t*t*t;
   vec3 tg=normalize(3.*(uP[1]-uP[0])*it*it+6.*(uP[2]-uP[1])*it*t+3.*(uP[3]-uP[2])*t*t+vec3(0.,.001,0.));
   vec3 sd=normalize(cross(tg,vec3(.31,.1,.94))); vec3 ud=cross(sd,tg); float rr=uRad*(.12+pow(it,.8)*.88);
   n=sd*normal.x+ud*normal.z; p=c+(sd*position.x+ud*position.z)*rr; tint=mix(vec3(1.),vec3(2.2,.7,.7),uHurt);` : ''}
  #ifdef USE_INSTANCING
  mat4 M=modelMatrix*instanceMatrix;
  #else
  mat4 M=modelMatrix;
  #endif
  ${kind === 'fish' ? VERT.fish : ''}
  vec3 wp=(M*vec4(p,1.)).xyz; vec3 wn=normalize(mat3(M)*n);
  #ifdef USE_INSTANCING_COLOR
  tint*=instanceColor;
  #endif
  #ifdef TINT
  tint*=uTint;
  #endif
  ${kind === 'sway' ? VERT.sway : ''}
  ${o.side === THREE.DoubleSide ? 'if(dot(wn,uCam-wp)<0.) wn=-wn;' : ''}
  vec3 a=color.rgb*color.rgb*tint; vec3 l=lightAt(wp,wn);
  ${kind === 'sail' ? 'l+=uSunCol*.35*clamp(-dot(wn,uSunDir),0.,1.);' : ''}
  ${kind === 'sway' ? 'l+=uSunCol*.18*pow(clamp(dot(normalize(wp-uCam),uSunDir),0.,1.),3.);' : ''}
  #ifdef GLOWS
  l+=vec3(color.a*(GLOWS));
  #endif
  ${kind === 'base' || kind === 'rig' || kind === 'tentacle' ? 'float rim=1.-abs(dot(wn,normalize(uCam-wp))); l+=uAmbSky*rim*rim*rim*.5; vec3 em=a*color.a*(.5+1.6*uNight);' : 'vec3 em=vec3(0.);'}
  vec3 c0=a*l+em; c0=c0/(1.+max(max(c0.r,c0.g),c0.b)*.22)*1.16;
  vC=sqrt(clamp(c0,0.,1.)); vF=fogAt(wp); vW=wp; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,
    fragmentShader: /* glsl */ `
varying vec3 vC; varying vec4 vF; varying vec3 vW; uniform sampler2D uNoise; uniform vec4 uFogP; uniform vec3 uSunCol;
${kind === 'sail' ? 'varying vec2 vS; uniform sampler2D uEmb; uniform vec3 uEmbC; uniform vec4 uSail;' : ''}
void main(){ vec3 c=vC;
  ${kind === 'sail' ? 'vec2 q=vec2(vS.x*.86+.57,1.5-vS.y*2.); float e=texture2D(uEmb,clamp(q,0.,1.)).r; c=mix(c,uEmbC*(.25+.3*(c.r+c.g+c.b)),e*.92*step(.35,uSail.x));' : ''}
  #ifdef DETAIL
  ${kind === 'terrain' ? `float d=texture2D(uNoise,vW.xz*.11+vW.y*.05).g; float d2=texture2D(uNoise,vW.xz*.021).g; c*=.74+d*.34+d2*.26;
  if(vW.y<.3){ vec2 u=vW.xz*.085; float t=uFogP.w*.035; float k=min(texture2D(uNoise,u+t).r,texture2D(uNoise,u*1.2-t).r); c+=k*k*uSunCol*.55*smoothstep(.3,-1.5,vW.y)*smoothstep(-19.,-3.,vW.y)*vec3(.7,1.,.9); }`
  : kind === 'base' ? 'c*=.88+.24*texture2D(uNoise,vec2(vW.x+vW.z,vW.y*1.7+vW.x*.3)*.23).g;' : ''}
  #endif
  gl_FragColor=vec4(mix(c,vF.rgb,vF.a),1.); }`,
  });
  if (kind === 'terrain') m.defines.GLOWS = '1.6';
  mats.push(m); return m;
}
let nl = 4; /** How many lanterns light each vertex. */
export function setLights(n: number) { if (n === nl) return; nl = n; for (const m of mats) { m.defines.NL = String(n); m.needsUpdate = true; } }
export function setDetail(on: boolean) { if (detail.on === on) return; detail.on = on; for (const m of mats) { if (on) m.defines.DETAIL = '1'; else delete m.defines.DETAIL; m.needsUpdate = true; } }
/** The workhorse materials. */
export const M = { base: null as never as THREE.ShaderMaterial, two: null as never as THREE.ShaderMaterial, sway: null as never as THREE.ShaderMaterial, terrain: null as never as THREE.ShaderMaterial };
export function initMaterials() { M.base = makeMat('base'); M.two = makeMat('base', { side: THREE.DoubleSide }); M.sway = makeMat('sway', { side: THREE.DoubleSide }); M.terrain = makeMat('terrain'); }
