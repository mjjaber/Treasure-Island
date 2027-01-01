import * as THREE from 'three';
import { G } from './materials';
import { Pin } from './pin';
/** Turns the 3D scene into the finished picture: sun shadow map, HDR target, glow, sun rays, colour grading. */
const QUAD = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export interface PostOpt { shadow: number; radius: number; msaa: number; rays: boolean; every: number; }
export class Pipeline {
  on = false; private main: THREE.WebGLRenderTarget | null = null; private down: THREE.WebGLRenderTarget[] = []; private rays: THREE.WebGLRenderTarget | null = null; private rays0: THREE.WebGLRenderTarget | null = null; private shadow: THREE.WebGLRenderTarget | null = null; private opt: PostOpt = { shadow: 0, radius: 40, msaa: 0, rays: false, every: 2 };
  private scene = new THREE.Scene(); private cam = new THREE.Camera(); private quad: THREE.Mesh; private sc = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400); private frame = 0; private swap: { m: THREE.Mesh; mat: THREE.Material }[] = []; private v = new THREE.Vector3(); private R = new THREE.Vector3(); private U = new THREE.Vector3();
  private mBright: THREE.ShaderMaterial; private mDown: THREE.ShaderMaterial; private mUp: THREE.ShaderMaterial; private mRays: THREE.ShaderMaterial; private mOut: THREE.ShaderMaterial;
  /** Grading the game can change: exposure, saturation, glow, vignette. */
  grade = { exposure: 1.05, sat: 1.16, bloom: 0.55, vig: 0.22, rays: 0.5 };
  static ok(r: THREE.WebGLRenderer) { const g = r.getContext() as WebGL2RenderingContext; return !!g.getExtension('EXT_color_buffer_float') || !!g.getExtension('EXT_color_buffer_half_float'); }
  constructor(private r: THREE.WebGLRenderer) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad); this.sc.layers.set(1);
    const mk = (fs: string, u: Record<string, { value: unknown }>, add = false) => new THREE.ShaderMaterial({ uniforms: { tA: { value: null }, uPx: { value: new THREE.Vector2() }, ...u } as never, depthTest: false, depthWrite: false, vertexShader: QUAD, fragmentShader: 'varying vec2 vU; uniform sampler2D tA; uniform vec2 uPx;' + fs, blending: add ? THREE.AdditiveBlending : THREE.NoBlending, transparent: add });
    // 4 bilinear taps, each limited so that one hot pixel cannot flicker
    this.mBright = mk('vec3 f(vec2 o){ vec3 c=min(texture2D(tA,vU+o*uPx).rgb,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.85,1.7,l)*.9+.06; return c/(1.+l*.25); } void main(){ gl_FragColor=vec4((f(vec2(-1.,-1.))+f(vec2(1.,-1.))+f(vec2(-1.,1.))+f(vec2(1.,1.)))*.25,1.); }', {});
    this.mDown = mk('void main(){ vec3 c=texture2D(tA,vU).rgb*4.; c+=texture2D(tA,vU+vec2(1.,1.)*uPx).rgb+texture2D(tA,vU+vec2(-1.,1.)*uPx).rgb+texture2D(tA,vU+vec2(1.,-1.)*uPx).rgb+texture2D(tA,vU+vec2(-1.,-1.)*uPx).rgb; gl_FragColor=vec4(c*.125,1.); }', {});
    this.mUp = mk('void main(){ vec3 c=(texture2D(tA,vU+vec2(1.,1.)*uPx).rgb+texture2D(tA,vU+vec2(-1.,1.)*uPx).rgb+texture2D(tA,vU+vec2(1.,-1.)*uPx).rgb+texture2D(tA,vU+vec2(-1.,-1.)*uPx).rgb)*2.; c+=texture2D(tA,vU+vec2(2.,0.)*uPx).rgb+texture2D(tA,vU-vec2(2.,0.)*uPx).rgb+texture2D(tA,vU+vec2(0.,2.)*uPx).rgb+texture2D(tA,vU-vec2(0.,2.)*uPx).rgb; gl_FragColor=vec4(c/12.*.85,1.); }', {}, true);
    // Two smearing passes towards the sun, the second between the steps of the first: smooth beams without grain or ghosts.
    // Only light from around the sun itself counts, so a bright sail or beach does not spill over the picture.
    this.mRays = mk('uniform vec3 uS; uniform vec2 uP; void main(){ vec2 d=(uS.xy-vU)*uP.x/8.; vec2 u=vU; vec3 c=vec3(0.); float w=1.; for(int i=0;i<8;i++){ vec3 q=texture2D(tA,u).rgb; if(uP.y>.5){ vec2 e=(u-uS.xy)*vec2(uS.z,1.); q=max(q-.1,0.)*exp(-dot(e,e)*14.); } c+=q*w; w*=uP.y>.5?.86:1.; u+=d; } gl_FragColor=vec4(c/(uP.y>.5?5.:8.),1.); }', { uS: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector2() } });
    this.mOut = mk(/* glsl */ `uniform sampler2D tB,tR; uniform vec4 uGr; uniform vec3 uK; uniform vec4 uFogP; uniform float uNight; 
vec3 film(vec3 x){ return clamp((x*(2.43*x+.1))/(x*(2.25*x+.72)+.17),0.,1.); }
vec3 px(vec2 u){ return texture2D(tA,u).rgb; }
float lu(vec3 c){ c=min(c,vec3(4.)); return dot(c/(1.+c),vec3(.3,.59,.11)); }
void main(){ vec2 u=vU; if(uFogP.z>.5){ u+=vec2(sin(u.y*13.+uFogP.w*1.1),cos(u.x*11.+uFogP.w*.9))*.0022*(1.-abs(u*2.-1.)); }
  vec3 c=px(u);
  #ifdef FXAA
  { vec3 nw=px(u+vec2(-1.,-1.)*uPx),ne=px(u+vec2(1.,-1.)*uPx),sw=px(u+vec2(-1.,1.)*uPx),se=px(u+vec2(1.,1.)*uPx); float a=lu(nw),b=lu(ne),d=lu(sw),e=lu(se),m=lu(c); float mn=min(m,min(min(a,b),min(d,e))),mx=max(m,max(max(a,b),max(d,e))); vec2 q=vec2(-((a+b)-(d+e)),(a+d)-(b+e)); float rd=max((a+b+d+e)*.03,.004); float k=1./(min(abs(q.x),abs(q.y))+rd); q=clamp(q*k,-6.,6.)*uPx; vec3 A=.5*(px(u+q*-.1667)+px(u+q*.1667)); vec3 B=A*.5+.25*(px(u+q*-.5)+px(u+q*.5)); float lb=lu(B); if(mx-mn>.02) c=(lb<mn||lb>mx)?A:B; }
  #endif
  c=min(c,vec3(40.)); c+=texture2D(tB,u).rgb*uGr.z; 
  #ifdef RAYS
  c+=texture2D(tR,u).rgb*uK.x;
  #endif
  vec2 q=vU-.5; c*=1.-uGr.w*smoothstep(.25,1.05,dot(q,q)*2.6); c*=uGr.x; float l=dot(c,vec3(.25,.65,.1)); c=max(mix(vec3(l),c,uGr.y),0.);
  // keep hue while rolling off the highlights
  float m=max(c.r,max(c.g,c.b)); vec3 a=film(c), b=c*(film(vec3(m)).r/max(m,1e-4)); c=mix(a,b,.45);
  c=pow(c,vec3(.4545)); c=mix(c,c*c*(3.-2.*c),.16); c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/200.; gl_FragColor=vec4(c,1.); }`, { tB: { value: null }, tR: { value: null }, uGr: { value: new THREE.Vector4() }, uK: { value: new THREE.Vector3() }, uFogP: G.uFogP, uNight: G.uNight });
  }
  private size: [number, number] = [0, 0];
  private finish(o: PostOpt) { const d = this.mOut.defines; if (o.msaa) delete d.FXAA; else d.FXAA = '1'; if (o.rays) d.RAYS = '1'; else delete d.RAYS; this.mOut.needsUpdate = true; }
  /** Compile the finishing passes as they will be with other settings. */
  ahead(o: PostOpt) { const was = this.quad.material; this.finish(o); for (const m of [this.mBright, this.mDown, this.mUp, this.mOut, ...(o.rays ? [this.mRays] : [])]) { this.quad.material = m; this.r.compile(this.scene, this.cam); } this.finish(this.opt); this.quad.material = was; }
  configure(on: boolean, o: PostOpt) {
    this.on = on; const same = o.shadow === this.opt.shadow; this.opt = o; this.finish(o);
    if (!on || !same || !o.shadow) { this.shadow?.depthTexture?.dispose(); this.shadow?.dispose(); this.shadow = null; G.uShP.value.y = 0; }
    if (on && o.shadow && !this.shadow) { const t = (this.shadow = new THREE.WebGLRenderTarget(o.shadow, o.shadow, { depthBuffer: true, generateMipmaps: false })); const z = new THREE.DepthTexture(o.shadow, o.shadow, THREE.UnsignedIntType); z.compareFunction = THREE.LessEqualCompare; z.minFilter = z.magFilter = THREE.LinearFilter; t.depthTexture = z; G.uShadow.value = z; }
    if (!this.shadow && !G.uShadow.value) { const z = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); z.compareFunction = THREE.LessEqualCompare; z.minFilter = z.magFilter = THREE.LinearFilter; G.uShadow.value = z; }
    this.frame = 0; if (!on) this.free(); else if (this.size[0] && !this.main) this.resize(...this.size);
  }
  private free() { this.main?.dispose(); this.down.forEach((d) => d.dispose()); this.rays?.dispose(); this.rays0?.dispose(); this.main = this.rays = this.rays0 = null; this.down = []; }
  /** w, h in device pixels. */
  resize(w: number, h: number) {
    this.size = [w, h]; this.free(); if (!this.on) return; const H = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const; w = Math.max(8, Math.floor(w)); h = Math.max(8, Math.floor(h));
    this.main = new THREE.WebGLRenderTarget(w, h, { ...H, depthBuffer: true, resolveDepthBuffer: false, samples: this.opt.msaa }); for (let i = 0, k = 4; i < 4; i++, k *= 2) this.down.push(new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)), { ...H, depthBuffer: false })); if (this.opt.rays) { const o = { ...H, depthBuffer: false }, rw = Math.max(2, w >> 3), rh = Math.max(2, h >> 3); this.rays = new THREE.WebGLRenderTarget(rw, rh, o); this.rays0 = new THREE.WebGLRenderTarget(rw, rh, o); }
  }
  private pass(m: THREE.ShaderMaterial, src: THREE.Texture, w: number, h: number, to: THREE.WebGLRenderTarget | null, k = 1) { m.uniforms.tA.value = src; m.uniforms.uPx.value.set(k / w, k / h); this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  /** Draw everything marked castShadow as seen from the sun. */
  private castShadows(scene: THREE.Scene, cam: THREE.Camera) {
    const S = this.shadow!, n = this.opt.shadow, L = this.sc, half = this.opt.radius, sun = G.uSunDir.value, tx = (half * 2) / n; cam.getWorldDirection(this.v); this.v.y = 0; this.v.normalize(); const fx = cam.position.x + this.v.x * half * 0.55, fz = cam.position.z + this.v.z * half * 0.55, fy = Math.max(-16, Math.min(cam.position.y, 30));
    this.R.set(sun.z, 0, -sun.x).normalize(); this.U.crossVectors(sun, this.R); const a = Math.round((fx * this.R.x + fy * this.R.y + fz * this.R.z) / tx) * tx, b = Math.round((fx * this.U.x + fy * this.U.y + fz * this.U.z) / tx) * tx, c = fx * sun.x + fy * sun.y + fz * sun.z + 190; L.position.set(0, 0, 0).addScaledVector(this.R, a).addScaledVector(this.U, b).addScaledVector(sun, c);
    L.up.copy(this.U); L.lookAt(this.v.copy(L.position).sub(sun)); L.left = -half; L.right = half; L.top = half; L.bottom = -half; L.near = 1; L.far = 380; L.updateProjectionMatrix(); L.updateMatrixWorld(); L.matrixWorldInverse.copy(L.matrixWorld).invert();
    const W = this.swap; W.length = 0; scene.traverseVisible((o) => { const m = o as THREE.Mesh; if (m.castShadow && m.isMesh) { const d = (m.material as THREE.Material).userData.depth as THREE.Material | undefined; if (d) { W.push({ m, mat: m.material as THREE.Material }); m.material = d; m.layers.enable(1); } } });
    this.r.setRenderTarget(S); this.r.clear(true, true, false); this.r.render(scene, L); for (const s of W) { s.m.material = s.mat; s.m.layers.disable(1); } // off again: what casts no more on a plainer level must not be drawn into the map it reads from
    G.uShM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(L.projectionMatrix).multiply(L.matrixWorldInverse); G.uShP.value.set(tx, 1, 1 / n, 0);
  }
  /** Prepare every shader before play starts, so that nothing stutters the first time it comes into view. */
  async warm(scene: THREE.Scene, cam: THREE.Camera, step: (k: number) => void = () => {}) {
    const r = this.r, wait = async (s: THREE.Scene, c: THREE.Camera) => { if (!r.extensions.has('KHR_parallel_shader_compile')) { r.compile(s, c); await new Promise((q) => setTimeout(q, 0)); return; } await Promise.race([r.compileAsync(s, c), new Promise((q) => setTimeout(q, 12000))]); };
    if (this.main) r.setRenderTarget(this.main); await wait(scene, cam); step(0.6); if (!this.on) return;
    if (this.shadow) { const W: [THREE.Mesh, THREE.Material][] = []; scene.traverse((o) => { const m = o as THREE.Mesh, d = m.castShadow && m.isMesh ? ((m.material as THREE.Material).userData.depth as THREE.Material | undefined) : undefined; if (d) { W.push([m, m.material as THREE.Material]); m.material = d; } }); r.setRenderTarget(this.shadow); const p = wait(scene, this.sc); for (const [m, q] of W) m.material = q; await p; } step(0.9);
    for (const m of [this.mBright, this.mDown, this.mUp, this.mOut, ...(this.rays ? [this.mRays] : [])]) { this.quad.material = m; r.compile(this.scene, this.cam); } r.setRenderTarget(null); step(1);
  }
  private pin = new Pin();
  /** `deck`: where the ship we stand on is, if we stand on one. */
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, under: boolean, deck: THREE.Matrix4 | null = null) {
    const r = this.r; if (!this.on || !this.main) { r.setRenderTarget(null); r.render(scene, cam); return; }
    if (this.shadow) { if (this.frame++ % this.opt.every === 0) { this.castShadows(scene, cam); this.pin.cast(G.uShM.value, deck); } else this.pin.hold(G.uShM.value, deck); G.uShP.value.y = 1; } r.setRenderTarget(this.main); r.render(scene, cam); const M = this.main, D = this.down;
    this.pass(this.mBright, M.texture, M.width, M.height, D[0]); for (let i = 1; i < D.length; i++) this.pass(this.mDown, D[i - 1].texture, D[i - 1].width, D[i - 1].height, D[i]);
    let rk = 0;
    if (this.rays && this.rays0 && !under) {
      const p = this.v.copy(G.uSunDir.value).multiplyScalar(1000).add(cam.position); cam.getWorldDirection(this.U); const f = this.U.dot(G.uSunDir.value);
      if (f > 0.15) {
        p.project(cam); const out = Math.max(Math.abs(p.x), Math.abs(p.y)) - 1; // fade away once the sun has left the picture
        rk = Math.min(1, (f - 0.15) * 1.8) * (1 - Math.min(1, Math.max(0, out / 0.5))) * this.grade.rays;
        if (rk > 0.001) { const q = this.mRays.uniforms; q.uS.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, M.width / M.height); q.uP.value.set(1, 1); this.pass(this.mRays, D[1].texture, D[1].width, D[1].height, this.rays0); q.uP.value.set(1 / 8, 0); this.pass(this.mRays, this.rays0.texture, D[1].width, D[1].height, this.rays); }
      }
    }
    const ac = r.autoClear; r.autoClear = false; for (let i = D.length - 1; i > 0; i--) this.pass(this.mUp, D[i].texture, D[i].width, D[i].height, D[i - 1]); r.autoClear = ac;
    const u = this.mOut.uniforms, g = this.grade; u.tB.value = D[0].texture; u.tR.value = this.rays?.texture ?? null; u.uGr.value.set(g.exposure, g.sat, g.bloom, g.vig); u.uK.value.set(rk, 0, 0); this.pass(this.mOut, M.texture, M.width, M.height, null);
  }
}
