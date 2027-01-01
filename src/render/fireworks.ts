import * as THREE from 'three';
import { sound, voices } from '../core/audio';
import { hyp, TAU } from '../core/math';
import { islands } from '../world/world';
import type { Ctx, Scenery } from './ctx';
import { rawMat } from './materials';

voices({
  rocket: (v) => { v.tone(0, 'sine', 620, 1900, 0.06, 0.95, 0.05); v.air(0, 1, 0.07, 1800, 4200, 'bandpass', 2); },
  crackle: (v) => { for (let i = 0; i < 14; i++) v.air(0.12 + i * 0.055 + Math.random() * 0.05, 0.03, 0.09 * (1 - i / 16), 3200 + Math.random() * 2600, 2400, 'highpass', 1); },
});
/** Shells in the air at once, and sparks in each. */
const SHELLS = 9, EACH = 190, TAIL = 5, RISE = 1.15, LIFE = 3.4;
const COL: [number, number, number][] = [[1, 0.3, 0.25], [1, 0.72, 0.2], [0.35, 1, 0.5], [0.3, 0.75, 1], [0.75, 0.4, 1], [1, 0.42, 0.8], [0.35, 1, 0.95], [1, 0.9, 0.7]];
export const SHAPES = ['ball', 'ring', 'heart', 'fish', 'willow', 'star', 'two balls'];
const VERT = /* glsl */ `attribute vec4 k; attribute vec2 sh; uniform vec4 uS[${SHELLS}],uA[${SHELLS}],uB[${SHELLS}]; uniform float uT,uPx; uniform vec3 uEye; varying vec3 vC; varying float vF;
void main(){ int i=int(sh.x+.5); vec4 S=uS[i],A=uA[i],B=uB[i]; float t=uT-S.w,kind=A.w,a=k.x*6.2832; vec3 p=S.xyz; vF=0.; float size=1.-sh.y*.13; vC=A.rgb;
  if(t<0.||t>${(RISE + LIFE).toFixed(2)}){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; return; }
  float top=B.w; if(t<${RISE.toFixed(2)}){ if(k.w>.2){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; return; } float q=t-k.w*2.2; float u=clamp(q/${RISE.toFixed(2)},0.,1.); p.y+=top*(1.-(1.-u)*(1.-u)); p.x+=sin(u*19.+i_())*.5*u; vF=step(0.,q)*(1.-k.w*4.6)*.9; vC=vec3(1.,.75,.4); size=.9; }
  else { float q=max(0.,t-${RISE.toFixed(2)}-sh.y*.055),e=1.-exp(-q*2.1); vec3 d; float cz=k.y*2.-1.,sr=sqrt(1.-cz*cz),R=13.; vec3 ball=vec3(cos(a)*sr,cz,sin(a)*sr); vec2 f=normalize(uEye.xz-S.xz+1e-4); vec3 rt=vec3(f.y,0.,-f.x);
    if(kind<.5) d=ball*(.82+.18*k.z); else if(kind<1.5){ d=k.w>.62?ball*.34:normalize(vec3(cos(a),.35*sin(a+1.),sin(a))); vC=k.w>.62?B.rgb:vC; }
    else if(kind<2.5){ float h=sin(a); d=(rt*(h*h*h)+vec3(0.,(13.*cos(a)-5.*cos(2.*a)-2.*cos(3.*a)-cos(4.*a))/16.,0.))*(k.w>.75?.55:1.)+ball*.03; }
    else if(kind<3.5){ float s=k.x; vec2 w=s<.7?vec2(cos(s/.7*6.2832)*.72-.12,sin(s/.7*6.2832)*.36):s<.93?vec2(.6+.42*fract((s-.7)*13.),(s<.815?1.:-1.)*.4*fract((s-.7)*13.)):vec2(-.5,.1); d=rt*w.x*1.25+vec3(0.,w.y*1.25,0.)+ball*.03; if(s>.93){ vC=B.rgb; size=1.5; } }
    else if(kind<4.5){ d=ball*vec3(.9,.75,.9)+vec3(0.,.25,0.); vC=vec3(1.,.7,.28); }
    else if(kind<5.5){ float s=fract(k.x*5.)*2.-1.,m=(floor(k.x*5.)+.5*s+.5)*1.25664,r=mix(1.,.45,abs(s)); d=rt*sin(m)*r+vec3(0.,cos(m)*r,0.)+ball*.03; }
    else { d=ball*(k.w>.5?1.:.5); if(k.w<=.5) vC=B.rgb; }
    float will=step(3.5,kind)*step(kind,4.5); p.y+=top; p+=d*R*e*(1.-.15*will); p.y-=(1.3+2.6*will)*q*q*.5; float end=${LIFE.toFixed(2)}*(.62+.3*k.z)+will*.3; vF=smoothstep(end,end*.45,q)*(q<.12?2.2:1.); vC=mix(vec3(1.),vC,smoothstep(0.,.22,q)); vC*=vC*.55+.55; float tw=q>end*.5?.5+.5*sin(q*38.+k.w*90.):1.; vF*=mix(1.,tw,.75)*exp(-sh.y*.55); size*=1.+.8*exp(-q*3.); }
  vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*.78*size/max(1.,-v.z),1.8,34.); vF*=min(1.,3.+v.z*-.0+1.); }`.replace('i_()', 'sh.x*2.');
/** Rockets over the harbour on feast nights, and over your ship when something has been won. */
export class Fireworks implements Scenery {
  group = new THREE.Group(); private S = Array.from({ length: SHELLS }, () => new THREE.Vector4(0, 0, 0, -99)); private A = this.S.map(() => new THREE.Vector4()); private B = this.S.map(() => new THREE.Vector4()); private t = 0; private n = 0; private due: { at: number; x: number; y: number; z: number }[] = []; private pops: { at: number; i: number }[] = []; private feast = 2; private u = { uK: { value: 1 }, uS: { value: this.S }, uA: { value: this.A }, uB: { value: this.B }, uT: { value: 0 }, uPx: { value: 400 }, uEye: { value: new THREE.Vector3() } }; private pts: THREE.Points;
  /** Light on everything around, lent by the view. */ flash: ((x: number, y: number, z: number, r: number, g: number, b: number, k: number) => void) | null = null;
  constructor() {
    const N = SHELLS * EACH * TAIL, k = new Float32Array(N * 4), sh = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const q = i % EACH; k.set([q / EACH, (q * 0.61803) % 1, (q * 0.7548) % 1, (q * 0.5698) % 1], i * 4); sh.set([Math.floor(i / EACH) % SHELLS, Math.floor(i / EACH / SHELLS)], i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 4)); g.setAttribute('sh', new THREE.BufferAttribute(sh, 2));
    this.pts = new THREE.Points(g, rawMat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: VERT, fragmentShader: 'uniform float uK; varying vec3 vC; varying float vF; void main(){ vec2 q=gl_PointCoord-.5; float d=dot(q,q)*4.; if(d>1.||vF<.01) discard; float a=(1.-d)*(1.-d); gl_FragColor=vec4((vC*a*1.5+vec3(a*a*a*a)*.35)*vF*uK,1.); }' })); this.pts.frustumCulled = false; const sz = new THREE.Vector2(); /* as large as the picture is sharp */ this.pts.onBeforeRender = (r) => { this.u.uPx.value = (r.getRenderTarget()?.height ?? r.getDrawingBufferSize(sz).y) * 1.1; (this.pts.material as THREE.ShaderMaterial).uniformsNeedUpdate = true; }; this.pts.renderOrder = 9; this.group.add(this.pts);
  }
  setTier(t: number) { this.u.uK.value = t === 0 ? 0.5 : 1; /* no glow is added there, so nothing may burn out */ }
  /** `n` rockets, one after the other, from around this place. */
  show(x: number, z: number, n = 7, r = 26) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = r * (0.5 + Math.random() * 0.5); this.due.push({ at: this.t + 0.2 + i * (0.45 + Math.random() * 0.25), x: x + Math.cos(a) * d, y: 1, z: z + Math.sin(a) * d }); } }
  launch(x: number, y: number, z: number, kind = Math.floor(Math.random() * SHAPES.length), c = Math.floor(Math.random() * COL.length)) { const i = this.n++ % SHELLS, a = COL[c % COL.length], b = COL[(c + 1 + Math.floor(Math.random() * 6)) % COL.length]; this.S[i].set(x, y, z, this.t); this.A[i].set(...a, kind); this.B[i].set(...b, 30 + Math.random() * 16); this.pops = this.pops.filter((q) => q.i !== i); this.pops.push({ at: this.t + RISE, i }); sound.play('rocket', x, y + 10, z, 0.6); }
  /** Every third night is a feast. */ static feast(t: number, day: number) { return (day > 0.84 || day < 0.1) && Math.floor((t + 240) / 1200) % 3 === 0; }
  get busy() { return this.t - Math.max(...this.S.map((s) => s.w)) < RISE + LIFE; }
  update(c: Ctx) {
    this.t += c.dt; this.u.uT.value = this.t; this.u.uEye.value.copy(c.cam); for (const q of this.due.filter((d) => d.at <= this.t)) { this.launch(q.x, q.y, q.z); this.due.splice(this.due.indexOf(q), 1); }
    for (const q of this.pops.filter((d) => d.at <= this.t)) { this.pops.splice(this.pops.indexOf(q), 1); const s = this.S[q.i], a = this.A[q.i], y = s.y + this.B[q.i].w; sound.play('boom', s.x, y * 0.5, s.z, 0.45); sound.play('crackle', s.x, y * 0.4, s.z, 0.8); this.flash?.(s.x, y * 0.7, s.z, a.x, a.y, a.z, 2.4); }
    this.feast -= c.dt; if (this.feast < 0) { this.feast = 1; if (!c.under && c.storm < 0.3 && Fireworks.feast(c.env.t, c.day)) { const h = islands.find((i) => i.type === 'haven' && hyp(i.x - c.cam.x, i.z - c.cam.z) < 420); if (h) { const D = h.dock, e = D.len + 34 + Math.random() * 30, o = (Math.random() - 0.5) * 80; this.launch(D.x + D.dx * e - D.dz * o, 1, D.z + D.dz * e + D.dx * o); this.feast = 1.1 + Math.random() * 2.8; } } }
    this.group.visible = this.busy;
  }
}
