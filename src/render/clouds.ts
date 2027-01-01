import * as THREE from 'three';
import { G } from './materials';
import { sea } from '../world/waves';

/**
 * Real volumetric clouds, cheap enough for a phone.
 *
 * Marching rays through a cloud layer costs hundreds of texture reads per pixel, far too much to do on screen every
 * frame. But clouds are soft and slow, so the march is done into a small map of the whole sky (one narrow strip per
 * frame), and the screen only reads that map. A full map is a "key". The screen blends from key A to key B while key C
 * is being painted, and every key is re-projected each frame for how far the camera and the wind have moved since it was
 * painted. So the drift is exact and continuous in every frame, however seldom a key is finished.
 *
 * A key holds light, not colour: R direct sun, G light from the sky (both as square roots), B distance, A cover, all
 * multiplied by cover. The sky shader turns that into colour, so dusk, moonlight and lightning need no repainting.
 */

/** Everything repeats after this many metres, so offsets can wrap without a seam. */
export const CLOUD_TILE = 9000;
/** Layer: height of the flat bases, depth of the layer, height used to re-project, and the (toy planet) radius that brings far clouds down to the horizon. */
const BASE = 620, DEPTH = 1050, MID = 900, RADIUS = 26000, FAR = 10000;
const num = (v: number) => v.toFixed(1);

/** Azimuth and elevation <-> map coordinates. More rows near the horizon, where players look. */
const MAP_GLSL = /* glsl */ `
#define EL_LO .0262
#define EL_SPAN 1.597
#define EL_POW .7
float elevToV(float e){ return pow(clamp((e+EL_LO)/EL_SPAN,0.,1.),EL_POW); }
float vToElev(float v){ return pow(v,1./EL_POW)*EL_SPAN-EL_LO; }
`;
/** Reading the clouds from any other shader: `cloudsAt(direction)` gives the blended key. Needs the uniforms in CLOUD_U. */
export const CLOUD_READ_GLSL = /* glsl */ `
uniform sampler2D uKeyA,uKeyB; uniform vec4 uKeyO; uniform float uKeyW;
${MAP_GLSL}
/** The layer seen in direction v, as metres from the camera along the ground. */
vec2 cloudFoot(vec3 v){ float h=max(length(v.xz),1e-4); float t=max(v.y,-.03)/h; float r=${num(RADIUS)}*(sqrt(t*t+${num(2 * MID)}/${num(RADIUS)})-t); return v.xz/h*r; }
vec2 footToMap(vec2 p){ float r=max(length(p),.5); float e=atan(${num(MID)}-r*r/${num(2 * RADIUS)},r); return vec2(atan(p.y,p.x)*.15915494,elevToV(e)); }
vec4 cloudsAt(vec3 v){ vec2 p=cloudFoot(v); return mix(texture2D(uKeyA,footToMap(p+uKeyO.xy)),texture2D(uKeyB,footToMap(p+uKeyO.zw)),uKeyW); }
`;
/** Uniforms for CLOUD_READ_GLSL and the noise map (see `layoutFrag`). */
export const CLOUD_U = {
  uKeyA: { value: null as THREE.Texture | null }, uKeyB: { value: null as THREE.Texture | null },
  /** metres travelled through the clouds since A (xy) and B (zw) were painted */ uKeyO: { value: new THREE.Vector4() }, uKeyW: { value: 0 },
  /** R cumulus tops, G high streaks, B soft noise, A fine noise. Tiles. */ uLayout: { value: null as THREE.Texture | null },
};

const HASH = /* glsl */ `
precision highp float;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
`;
/** One slice of the 3D noise: R big billows, G small billows, B wisps. */
const NOISE_FRAG = HASH + /* glsl */ `
varying vec2 vU; uniform float uZ;
// round bumps with sharp creases between them: the cauliflower look
float bil(vec3 p,float P){ p*=P; vec3 i=floor(p),f=fract(p); float d=9.; for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 o=g+h3(mod(i+g,P)+P)*.94+.03-f; d=min(d,dot(o,o)); } return 1.-min(d,1.); }
float vn(vec3 p,float P){ p*=P; vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float r=0.; for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1); vec3 w=mix(1.-f,f,o); r+=w.x*w.y*w.z*h3(mod(i+o,P)+P*3.).x; } return r; }
void main(){ vec3 p=vec3(vU,uZ);
  float a=bil(p,4.)*.6+bil(p,8.)*.28+bil(p+.37,16.)*.12; float b=bil(p+.11,7.)*.62+bil(p+.53,14.)*.38;
  float c=vn(p,4.)*.5+vn(p,8.)*.27+vn(p,16.)*.15+vn(p,32.)*.08; gl_FragColor=vec4(a,b,c,1.); }`;
/** The plan of the sky from above. */
const LAYOUT_FRAG = HASH + /* glsl */ `
varying vec2 vU;
float vn(vec2 u,float P){ u*=P; vec2 i=floor(u),f=fract(u); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,P),b=mod(i+1.,P); return mix(mix(h1(a+P),h1(vec2(b.x,a.y)+P),f.x),mix(h1(vec2(a.x,b.y)+P),h1(b+P),f.x),f.y); }
float fb(vec2 u,float P,int n){ float s=0.,a=.5,w=0.; for(int i=0;i<n;i++){ s+=a*vn(u,P); w+=a; P*=2.; a*=.5; } return s/w; }
// domes of many sizes that grow into each other; bank (0..1) decides where they gather
float domes(vec2 u,float P,float seed,float lo,float bank){ vec2 p=u*P,i=floor(p),f=fract(p); float s=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 g=vec2(x,y),c=mod(i+g,P); vec2 o=g+h2(c+seed)-f; float k=h1(c+seed*1.7); float R=(lo+(1.15-lo)*k*k)*bank; float h=sqrt(max(1.-dot(o,o)/(R*R),0.))*R*.74; s=log2(exp2(s*9.)+exp2(h*9.)-1.)/9.; } return s; }
void main(){
  vec2 w=vec2(fb(vU,9.,4),fb(vU+.41,9.,4))-.5; vec2 u=vU+w*.035;
  float bank=smoothstep(.49,.68,fb(u+.17,4.,3)); float big=domes(u,20.,3.,.3,bank), small=domes(u+.13,40.,8.,.35,smoothstep(.0,.6,bank))*.46; float top=max(big,small); top=clamp(top,0.,1.);
  // high ice clouds: thin combed hairs gathered in loose feathers
  vec2 c=vU+(vec2(fb(vU+.2,3.,3),fb(vU+.7,3.,3))-.5)*.16+(vec2(fb(vU+.11,11.,3),fb(vU+.83,11.,3))-.5)*.05; float hair=0.,am=.5; vec2 P=vec2(5.,34.); for(int k=0;k<5;k++){ vec2 q=c*P+vec2(0.,(fb(c,6.,2)-.5)*P.y*.05),ii=floor(q),f=fract(q); f=f*f*(3.-2.*f); vec2 A=mod(ii,P),B=mod(ii+1.,P); hair+=am*mix(mix(h1(A+P.y),h1(vec2(B.x,A.y)+P.y),f.x),mix(h1(vec2(A.x,B.y)+P.y),h1(B+P.y),f.x),f.y); P*=2.; am*=.55; }
  float ci=smoothstep(.46,.78,fb(c+.3,5.,4))*smoothstep(.34,.95,hair);
  gl_FragColor=vec4(top,ci,fb(vU+.3,5.,5),fb(vU+.6,24.,4)); }`;

/** Paints one strip of a key. */
const MARCH_FRAG = /* glsl */ `
precision highp float; precision highp sampler3D;
uniform sampler3D uVol; uniform sampler2D uPlan; uniform vec2 uAt; uniform vec3 uL; uniform vec4 uMood; uniform vec4 uCell; uniform vec2 uGrow;
varying vec2 vU;
${MAP_GLSL}
// uMood: how much the domes swell, overcast, darkness, unused. uCell: storm centre, radius, strength
float gTop,gLid,gPit; // cloud top here (0..1 of the layer), how overcast it is, how deep in a crease between billows
/** Cloud top before detail. p is in metres in cloud space. */
float topAt(vec2 p){ vec2 u=p/${num(CLOUD_TILE)}; float k=textureLod(uPlan,u,0.).r, g=textureLod(uPlan,u+uGrow,2.).b-.5; float s=uCell.w*(1.-smoothstep(uCell.z*.35,uCell.z,length(p-uCell.xy))); float o=max(uMood.y,s); gLid=o; return max(k*(uMood.x+g*1.1)+g*.22-.06,0.)*(1.-.4*o)+o*(.64+g*.5+k*.5); }
/** Density 0..1. h is height in the layer 0..1; fine adds the small billows. */
float dens(vec3 p,float h,float fine){
  float top=gTop; float s=top-h; if(s<-.02||top<.02) return 0.;
  vec3 q=vec3(p.x,p.y*1.15,p.z)/1500.; q.y-=uMood.w; vec3 n=textureLod(uVol,q,0.).rgb;
  float e=clamp((.86-n.r)*2.1,0.,1.); gPit=e*.55; float up=smoothstep(0.,.3,h);
  // sides and tops are eaten into billows, the base stays flat and a little ragged
  float d=min(s*2.9,top*3.4)-e*mix(.3,.72,up)*(.35+.65*min(1.,top*2.))*(1.-.75*gLid);
  if(fine>0.&&d>-.25&&d<.5){ vec3 m=textureLod(uVol,q*4.+vec3(.3,-uMood.w*2.,.1),0.).rgb; float c=mix(1.-m.b,1.5-m.g*1.5,up)-.3; d-=c*.42*fine; gPit=e*.55+c*1.3*fine; }
  return clamp(d*mix(2.,3.8,up),0.,1.)*smoothstep(0.,.05,h-.075*n.b-.05*e-gLid*.22*e)*smoothstep(.02,.16,top); }
void main(){
  float el=vToElev(vU.y), az=vU.x*6.2831853; float se=sin(el),ce=cos(el); vec3 D=vec3(cos(az)*ce,se,sin(az)*ce);
  float a=ce*ce/${num(2 * RADIUS)}; float s0=2.*${num(BASE)}/(se+sqrt(se*se+4.*a*${num(BASE)})), s1=min(2.*${num(BASE + DEPTH)}/(se+sqrt(se*se+4.*a*${num(BASE + DEPTH)})),${num(FAR)});
  // long strides through clear air; on meeting a cloud step back and go on in short ones, so that no layers show
  float s=s0, stride=(s1-s0)/float(STRIDES), inch=min(mix(15.,42.,smoothstep(900.,7000.,s0)),stride); int gap=9; float T=1.,back=0.; vec4 acc=vec4(0.);
  for(int i=0;i<STEPS;i++){
    if(s>s1||T<.015) break; vec3 p=D*s; float r=s*ce; float h=(p.y+r*r/${num(2 * RADIUS)}-${num(BASE)})/${num(DEPTH)}; vec3 w=vec3(p.x+uAt.x,h*${num(DEPTH)},p.z+uAt.y);
    gTop=topAt(w.xz); float top=gTop,lidH=gLid; float d=dens(w,h,1.-smoothstep(3500.,8500.,s)),pit=clamp(gPit,0.,1.);
    if(d<=.003){ if(gap<5){ gap++; s+=inch; } else { back=h-top>.1&&h-textureLod(uPlan,w.xz/${num(CLOUD_TILE)},3.).r*uMood.x>.1?stride:min(inch*1.7,stride); s+=back; } continue; } // short steps along the flanks too, or thin edges are missed
    if(gap>=5){ gap=0; if(s>s0+.5&&back>inch){ s=max(s-back+inch,s0); continue; } } gap=0;
    // how much sun gets here: a few ever longer steps towards it
    float od=0.,l=26.,x=0.; for(int j=0;j<LSTEPS;j++){ x+=l*.5; vec3 o=w+uL*x; float oh=o.y/${num(DEPTH)}; x+=l*.5; if(oh>1.) break; gTop=topAt(o.xz); od+=dens(o,max(oh,.06),0.)*l; l*=1.8; }
    float sun=exp(-od*.0165)*.8+exp(-od*.0036)*.2; sun*=.5+.5*(1.-exp(-d*3.-od*.02)); // thin edges scatter less
    sun*=1.-.5*pit; 
    float lid=max(top*top*1.25-h,0.); float sky=mix(.36,1.,exp(-lid*2.6))*(.74+.26*d)*(1.-.3*pit);
    if(lidH>.01){ vec3 b=textureLod(uVol,vec3(w.x,w.y*1.15,w.z)/3000.-vec3(0.,uMood.w,0.),0.).rgb; sky*=mix(1.,clamp(.3+h*2.6,0.,1.3)*(.2+.72*smoothstep(.45,.85,b.r)),lidH); sun*=1.-.88*lidH; } // storm: low rolls are dark, the gaps between them let light in
    float t=exp(-d*inch*.034); float k=T*(1.-t); acc+=k*vec4(sun,sky,s/${num(FAR)},1.); T*=t; s+=inch;
  }
  float cover=1.-T; acc/=max(acc.a,1e-4); gl_FragColor=vec4(sqrt(acc.rg),acc.b,1.)*cover; }`;

const QUAD = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
/** Map size, long strides and total steps per ray, steps towards the sun, seconds and strips per key. */
const QUALITY = [
  { w: 640, h: 160, strides: 24, steps: 54, sun: 3, every: 8, strips: 80 },
  { w: 1280, h: 288, strides: 40, steps: 96, sun: 4, every: 6, strips: 160 },
  { w: 2048, h: 432, strides: 60, steps: 140, sun: 5, every: 5, strips: 160 },
  { w: 2560, h: 576, strides: 72, steps: 170, sun: 5, every: 5, strips: 160 },
];
interface Key { rt: THREE.WebGLRenderTarget; x: number; z: number; }
export interface CloudMood { /** swelling of the fair-weather clouds: 0.6 few, 1 normal, 1.3 many */ cover: number; /** closed grey lid, 0..1 */ lid: number; /** sun or moon */ light: THREE.Vector3; }

export class CloudMap {
  private vol: THREE.WebGL3DRenderTarget | null = null; private plan: THREE.WebGLRenderTarget | null = null;
  private keys: Key[] = []; private q = QUALITY[2]; private done = 0; private clock = 0; /** set to paint the whole sky at once in the next frame */ fresh = false;
  private scene = new THREE.Scene(); private cam = new THREE.Camera(); private quad: THREE.Mesh; private march: THREE.ShaderMaterial; private marches: THREE.ShaderMaterial[] = []; /** the size and care the next picture of the sky is painted with */ private next: (typeof QUALITY)[0] | null = null;
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const uniforms = { uVol: { value: null }, uPlan: { value: null }, uAt: { value: new THREE.Vector2() }, uL: { value: new THREE.Vector3() }, uMood: { value: new THREE.Vector4() }, uCell: { value: new THREE.Vector4() }, uGrow: { value: new THREE.Vector2() } };
    this.marches = QUALITY.map((q) => new THREE.ShaderMaterial({ uniforms, vertexShader: QUAD, fragmentShader: MARCH_FRAG, depthTest: false, depthWrite: false, defines: { STRIDES: q.strides, STEPS: q.steps, LSTEPS: q.sun } })); this.march = this.marches[2];
  }
  /** The sky that is up stays as it is: the next picture of it is painted at the new size, and they melt into each other. */
  setTier(tier: number, r: THREE.WebGLRenderer) {
    if (!this.vol) this.bakeNoise(r);
    this.next = QUALITY[tier]; if (this.keys.length) return; this.q = this.next; this.keys = [0, 1, 2].map(() => ({ rt: this.sheet(), x: 0, z: 0 })); this.fresh = true;
  }
  /** Compile the painter for another level. */
  ahead(tier: number, r: THREE.WebGLRenderer) { const was = this.quad.material; this.quad.material = this.marches[tier]; r.compile(this.scene, this.cam); this.quad.material = was; }
  private sheet() { return new THREE.WebGLRenderTarget(this.q.w, this.q.h, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }); }
  /** Noise that never changes, painted once by the graphics card. */
  private bakeNoise(r: THREE.WebGLRenderer) {
    const N = 64, vol = (this.vol = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })); vol.texture.wrapR = THREE.RepeatWrapping;
    const mk = (fragmentShader: string) => new THREE.ShaderMaterial({ uniforms: { uZ: { value: 0 } }, vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false });
    const a = mk(NOISE_FRAG); this.quad.material = a; for (let i = 0; i < N; i++) { a.uniforms.uZ.value = (i + 0.5) / N; r.setRenderTarget(vol, i); r.render(this.scene, this.cam); }
    const plan = (this.plan = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(4, r.capabilities.getMaxAnisotropy()) }));
    const b = mk(LAYOUT_FRAG); this.quad.material = b; r.setRenderTarget(plan); r.render(this.scene, this.cam); r.setRenderTarget(null); a.dispose(); b.dispose();
    this.march.uniforms.uVol.value = vol.texture; this.march.uniforms.uPlan.value = plan.texture; CLOUD_U.uLayout.value = plan.texture;
  }
  /** Freeze the sky as it is now: the next key is painted from this moment. */
  private begin(k: Key, x: number, z: number, t: number, m: CloudMood) {
    if (this.next) { this.q = this.next; this.march = this.marches[QUALITY.indexOf(this.q)]; this.next = null; } if (k.rt.width !== this.q.w) { k.rt.dispose(); k.rt = this.sheet(); }
    const u = this.march.uniforms, w = (v: number) => ((v % CLOUD_TILE) + CLOUD_TILE) % CLOUD_TILE; k.x = x; k.z = z; u.uAt.value.set(w(x), w(z));
    u.uL.value.copy(m.light); if (u.uL.value.y < 0.1) { u.uL.value.y = 0.1; } u.uL.value.normalize();
    // billows rise slowly through the clouds, and whole clouds swell and shrink
    u.uMood.value.set(m.cover, m.lid, m.lid, (t * 0.00105) % 1); u.uGrow.value.set((t * 0.000085) % 1, (t * 0.00006) % 1);
    // the roaming storm has its own towers, seen from far away
    const c = G.uCam.value; u.uCell.value.set(w(x) + sea.sx - c.x, w(z) + sea.sz - c.z, 900, sat01(sea.si / 1.15));
  }
  private paint(r: THREE.WebGLRenderer, k: Key, from: number, to: number) {
    const { w, h, strips } = this.q, a = Math.round((from / strips) * w), b = Math.round((to / strips) * w), ac = r.autoClear; r.autoClear = false; this.quad.material = this.march;
    k.rt.scissorTest = true; k.rt.scissor.set(a, 0, b - a, h); r.setRenderTarget(k.rt); r.render(this.scene, this.cam); r.setRenderTarget(null); r.autoClear = ac;
  }
  /**
   * Call once per frame before the scene is drawn.
   * x, z: where the camera is over the moving cloud layer (its position minus the drift), not wrapped.
   */
  update(r: THREE.WebGLRenderer, x: number, z: number, t: number, dt: number, m: CloudMood) {
    const K = this.keys; if (!K.length) return; let n = this.q.strips;
    // a leap in time needs a whole new sky at once; otherwise paint a strip per frame
    if (this.fresh) { this.fresh = false; this.begin(K[0], x, z, t, m); n = this.q.strips; for (let i = 0; i < n; i += 16) this.paint(r, K[0], i, Math.min(n, i + 16)); const o = K[1]; K[1] = K[0]; K[0] = o; this.copyKey = true; this.done = 0; this.clock = 0; this.begin(K[2], x, z, t, m); }
    else {
      this.clock += Math.min(dt, 0.1); const want = Math.min(n, Math.floor((this.clock / this.q.every) * n)), to = Math.min(want, this.done + 6);
      if (to > this.done) { this.paint(r, K[2], this.done, to); this.done = to; }
      if (this.done >= n) { K.push(K.shift()!); this.copyKey = false; this.done = 0; this.clock = 0; this.begin(K[2], x, z, t, m); }
    }
    // right after a jump there is only one good key: show it alone
    const A = this.copyKey ? K[1] : K[0], B = K[1]; CLOUD_U.uKeyA.value = A.rt.texture; CLOUD_U.uKeyB.value = B.rt.texture; CLOUD_U.uKeyW.value = this.done / n; CLOUD_U.uKeyO.value.set(x - A.x, z - A.z, x - B.x, z - B.z);
  }
  private copyKey = false;
}
const sat01 = (v: number) => Math.max(0, Math.min(1, v));
