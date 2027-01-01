import * as THREE from 'three';
import { G } from './materials';
import { ground, islands } from '../world/world';

/**
 * Everything that stirs the sea (ships, rocks, posts, splashes, swimmers) is painted from above into one small picture that follows
 * the camera, and the water shader reads it. So foam lies in the surface instead of floating over it: no gaps, no flicker, one sample.
 *   R  white foam, 0..1 and over      G  air stirred into the water (milky turquoise)      BA  slope of the ripples
 * The left half of the picture is sharp and covers the near water, the right half is coarse and reaches far.
 */
const FAR = 260;
/** Shader for something that paints into the map: give `p` (world x, z) in the vertex shader, write gl_FragColor in the other. */
export function stirMat(vertex: string, fragment: string, uniforms: Record<string, { value: unknown }> = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uView: foam.view, uFogP: G.uFogP, uClock: foam.clock, ...uniforms } as never, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `uniform vec4 uView,uFogP; uniform float uClock; ${vertex.replace('/*end*/', 'gl_Position=vec4((p-uView.xy)*uView.z,0.,1.);')}`, fragmentShader: `uniform vec4 uView,uFogP; uniform float uClock; ${fragment}`,
  });
}
const CLOCK = 1000, RINGS = 48;
class FoamMap {
  scene = new THREE.Scene(); private cam = new THREE.Camera(); private rt: THREE.WebGLRenderTarget | null = null; private size = 512; private half = 48; private posts: THREE.Mesh | null = null;
  /** centre x, z, 1 / half width, metres per texel: of the half being painted */ view = { value: new THREE.Vector4(0, 0, 1, 1) }; clock = { value: 0 };
  /** For the water shader: the picture, and where its two halves are (centre x, z, half width, on). */
  tex = { value: null as THREE.Texture | null }; near = { value: new THREE.Vector4(0, 0, 1, 0) }; far = { value: new THREE.Vector4(0, 0, 1, 0) };
  private ring = new Float32Array(RINGS * 4).fill(-9999); private kind = new Float32Array(RINGS * 2); private at = 0; private ra!: THREE.InstancedBufferAttribute; private rk!: THREE.InstancedBufferAttribute; private rings: THREE.Mesh | null = null; private until = -1; private old = new THREE.Color();
  setSize(size: number, half: number) { if (size === this.size && half === this.half && this.rt) return; this.size = size; this.half = half; this.rt?.dispose(); this.rt = null; }
  /** A splash or a ripple spreading from a point. `size` is about the width of the thing in metres, `white` how much foam it leaves. */
  addRing(x: number, z: number, size: number, white = 1) { const i = this.at; this.at = (i + 1) % RINGS; const t = this.clock.value, life = 1.6 + Math.min(4, size * 1.3); this.ring.set([x, z, size, t], i * 4); this.kind.set([white, life], i * 2); this.until = this.total + life; if (this.ra) this.ra.needsUpdate = this.rk.needsUpdate = true; }
  private total = 0;
  tick(t: number) { const c = ((t % CLOCK) + CLOCK) % CLOCK; let d = c - this.clock.value; if (d < 0) d += CLOCK; this.total += Math.min(d, 1); this.clock.value = c; }
  /** Paint the map. (x, z) is the spot that matters most, a little ahead of the camera. */
  draw(r: THREE.WebGLRenderer, x: number, z: number, fx: number, fz: number, hdr: boolean) {
    const S = this.size; if (!this.posts) this.build();
    if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(S * 2, S, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.tex.value = this.rt.texture; }
    this.rings!.visible = this.total < this.until;
    const ac = r.autoClear, al = r.getClearAlpha(); r.getClearColor(this.old); r.setClearColor(0, 0); r.autoClear = false; this.rt.viewport.set(0, 0, S * 2, S); r.setRenderTarget(this.rt); r.clear(true, false, false);
    const half = (i: number, h: number, v: THREE.Vector4, ahead: number) => { // moved in whole texels, or the picture would crawl
      const q = (h * 2) / S, cx = Math.round((x + fx * h * ahead) / q) * q, cz = Math.round((z + fz * h * ahead) / q) * q; v.set(cx, cz, h, 1); this.view.value.set(cx, cz, 1 / h, q); this.rt!.viewport.set(i * S, 0, S, S); this.rt!.scissor.set(i * S, 0, S, S); this.rt!.scissorTest = true; r.setRenderTarget(this.rt); r.render(this.scene, this.cam);
    };
    half(0, this.half, this.near.value, 0.6); half(1, FAR, this.far.value, 0.6);
    this.rt.scissorTest = false; r.setRenderTarget(null); r.setClearColor(this.old, al); r.autoClear = ac;
    for (const o of this.scene.children) if (o.userData.once) o.visible = false; // ships ask again every frame
  }
  private build() {
    const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    const add = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.scene.add(o); return o; };
    const P = standing(), g = quad(); g.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(P.flat()), 4)); g.instanceCount = P.length;
    // water slapping round rocks and posts: a collar that swells and shrinks, and faint ripples walking away from it
    this.posts = add(g, stirMat('attribute vec4 iR; varying vec2 vU; varying vec3 vR; void main(){ float e=iR.z*1.25+1.6; vU=position.xy*e; vR=vec3(iR.z,iR.w,e); vec2 p=iR.xy+vU; /*end*/ }', `varying vec2 vU; varying vec3 vR; void main(){
      float r=length(vU),a=atan(vU.y,vU.x),rad=vR.x,s=vR.y,t=uFogP.w; float big=smoothstep(.2,2.5,rad); float ed=r-rad*(1.+.09*big*sin(a*3.+s*6.)+.06*big*sin(a*5.-s*9.));
      float beat=sin(t*.9+s*17.+a*1.3)*.5+.5; float w=mix(.2,.75,big)*(.55+.75*beat)+uView.w*.5; float c=smoothstep(-.5*w-.25,0.,ed)*smoothstep(w,w*.1,ed);
      float lace=smoothstep(w*2.6+.3,0.,ed)*smoothstep(-.6,0.,ed)*.4; float fade=1.-smoothstep(vR.z*.8,vR.z,r); float fine=smoothstep(rad*2.+1.,rad*.8+.4,uView.w);
      float rip=cos(ed*mix(9.,5.,big)-t*2.4+s*9.)*exp(-max(ed,0.)*1.1)*.16*fade*step(-.3,ed)*fine; vec2 d=vU/max(r,.01);
      gl_FragColor=vec4(max(c*(.55+.4*beat),lace)*fade*fine,(c*.5+lace*.6)*fade*fine,d*rip); }`));
    const h = quad(); h.setAttribute('iR', (this.ra = new THREE.InstancedBufferAttribute(this.ring, 4))); h.setAttribute('iK', (this.rk = new THREE.InstancedBufferAttribute(this.kind, 2))); h.instanceCount = RINGS;
    this.rings = add(h, stirMat(`attribute vec4 iR; attribute vec2 iK; varying vec2 vU; varying vec4 vR; void main(){ float age=uClock-iR.w; age+=age<0.?${CLOCK}.:0.; float q=age/iK.y; float e=iR.z*(.5+1.5*sqrt(iK.y))+.5; if(q>=1.||iR.x<-9000.) e=0.; vU=position.xy*e; vR=vec4(iR.z,age,q,iK.x); vec2 p=iR.xy+vU; /*end*/ }`, `varying vec2 vU; varying vec4 vR; void main(){
      float r=length(vU),s=vR.x,age=vR.y,q=vR.z,a=atan(vU.y,vU.x); float R=s*(.35+1.35*sqrt(age)),w=s*(.16+.2*age)+.05+uView.w*.5; float x=(r-R*(1.+.05*sin(a*5.+s*40.)))/w; float band=exp(-x*x); float k=(1.-q)*(1.-q);
      float mid=smoothstep(s*(.8+age*.5),0.,r)*exp(-age*.7)*(1.-q); vec2 d=vU/max(r,.01); float rip=(-x*band*1.1+sin((r-R)*6.28/max(w*1.6,.2))*exp(-abs(x)*.8)*.35)*k*min(.34,.16+s*.1);
      gl_FragColor=vec4((band*k*.66+mid*.80)*vR.w,(band*k*.4+mid)*vR.w*.7,d*rip); }`));
    this.ra.setUsage(THREE.DynamicDrawUsage); this.rk.setUsage(THREE.DynamicDrawUsage);
  }
}
/** Things that stand in the sea: x, z, radius, a number of its own. */
function standing() {
  const out: number[][] = [], seed = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 437.585) % 1, put = (x: number, z: number, r: number) => { if (ground(x, z) < -0.05) out.push([x, z, r, seed(x, z)]); };
  for (const i of islands) {
    for (const s of i.solids) if (!s.hw && s.y0 < 0 && s.y1 > 0.15 && ground(s.x, s.z) < -0.1) out.push([s.x, s.z, s.hd * 0.96, seed(s.x, s.z)]);
    // the piles under the pier, in the same places as buildings.ts puts them
    for (const b of i.buildings) if (b.kind === 'dock') { const c = Math.cos(b.yaw), q = Math.sin(b.yaw), at = (x: number, z: number, r: number) => put(b.x + x * c + z * q, b.z - x * q + z * c, r); for (let z = 1; z <= b.s; z += 5.5) for (const x of [-2.05, 2.05]) at(x, -z, 0.2); for (const x of [-6.8, 6.8]) for (const z of [0.3, 5.7]) at(x, -b.s + z, 0.22); }
  }
  return out;
}
export const foam = new FoamMap();
