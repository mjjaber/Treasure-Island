import * as THREE from 'three';
import { clamp, damp, hyp, smooth, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { CLOUD_U } from './clouds';
import { LIGHT_GLSL, rawMat } from './materials';
import { showerAt, SKY_U } from './sky';
import type { Ctx, Scenery } from './ctx';

/** Size of the three boxes of falling drops around the camera, metres. */
const BOX = [9, 26, 64];
const DROPS = [150, 260, 260];
const FALL = 21, BOLT_SEGS = 220, BOLT_TOP = 360, BOLT_LIFE = 0.62;

/** Rain in three depths, far curtains of rain, and lightning. */
export class Weather implements Scenery {
  group = new THREE.Group();
  /** 0..1 lightning flash, read by the view */ flash = 0;
  private rain: THREE.Mesh; private veil: THREE.Mesh; private bolt: THREE.Mesh;
  private fall = [0, 1, 2].map(() => new THREE.Vector3()); private vel = new THREE.Vector3(0, -FALL, 0);
  private boltT = 9; private sheetT = 2; private sheet = 9; private wet = 0; private scroll = 0; private dir = new THREE.Vector3(0, 1, 0); private sheetDir = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.rain = new THREE.Mesh(rainGeo(), rawMat({ uniforms: { uA: { value: 0 }, uLow: { value: 0 }, uFall: { value: this.fall }, uVel: { value: this.vel } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG }));
    this.rain.renderOrder = 13;
    this.veil = new THREE.Mesh(veilGeo(), rawMat({ uniforms: { uA: { value: 0 }, uScroll: { value: 0 }, uLayout: CLOUD_U.uLayout }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG }));
    this.veil.renderOrder = 12;
    const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['to', 3], ['k', 4]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(BOLT_SEGS * 4 * n), n).setUsage(THREE.DynamicDrawUsage));
    const ix: number[] = []; for (let i = 0; i < BOLT_SEGS; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(ix);
    this.bolt = new THREE.Mesh(g, rawMat({ uniforms: { uI: { value: 0 }, uGrow: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: BOLT_VERT, fragmentShader: BOLT_FRAG }));
    this.bolt.renderOrder = 11; this.bolt.userData = { x: 0, z: 0 };
    for (const m of [this.rain, this.veil, this.bolt]) { m.frustumCulled = false; m.visible = false; this.group.add(m); }
  }
  setTier(tier: number) { const n = tier === 0 ? 190 : tier === 1 ? 420 : 670; this.rain.geometry.setDrawRange(0, n * 6); }

  /** A bolt from the clouds to (x, z). */
  strike(x: number, z: number) {
    const g = this.bolt.geometry, P = g.getAttribute('position') as THREE.BufferAttribute, Q = g.getAttribute('to') as THREE.BufferAttribute, K = g.getAttribute('k') as THREE.BufferAttribute, r = new Rng((Math.random() * 1e9) | 0); let n = 0;
    const seg = (a: number[], b: number[], wa: number, wb: number, ta: number, tb: number) => { if (n >= BOLT_SEGS) return; for (let c = 0; c < 4; c++) { const e = c >> 1; P.setXYZ(n * 4 + c, a[0], a[1], a[2]); Q.setXYZ(n * 4 + c, b[0], b[1], b[2]); K.setXYZW(n * 4 + c, e, c & 1 ? 1 : -1, e ? wb : wa, e ? tb : ta); } n++; };
    // a crooked walk downwards; branches leave it at an angle and die out
    const walk = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, steps: number, w: number, t0: number, t1: number, depth: number) => {
      let p = [x0, y0, z0]; const jag = hyp(x1 - x0, hyp(y1 - y0, z1 - z0)) / steps; let ox = 0, oz = 0;
      for (let i = 1; i <= steps; i++) {
        const k = i / steps, pin = Math.sin(Math.min(1, k * 1.02) * Math.PI) * 0.6 + 0.4 * (1 - k); ox = ox * 0.72 + r.range(-1, 1) * jag * 0.62; oz = oz * 0.72 + r.range(-1, 1) * jag * 0.62;
        const q = [x0 + (x1 - x0) * k + ox * pin, y0 + (y1 - y0) * k + r.range(-0.2, 0.2) * jag * (i < steps ? 1 : 0), z0 + (z1 - z0) * k + oz * pin], fade = depth ? 1 - k : 1;
        const ta = t0 + (t1 - t0) * (k - 1 / steps), tb = t0 + (t1 - t0) * k; seg(p, q, w * (depth ? 1 - (i - 1) / steps : 1), w * fade, ta, tb);
        if (depth < 2 && i > 1 && i < steps - 1 && r.chance(depth ? 0.2 : 0.46)) { const a = r.range(0, TAU), l = jag * r.range(3, 9) * (depth ? 0.5 : 1); walk(q[0], q[1], q[2], q[0] + Math.cos(a) * l, q[1] - l * r.range(0.5, 1.1), q[2] + Math.sin(a) * l, Math.max(3, Math.round(l / jag / 0.8)), w * 0.45, tb, Math.min(1, tb + l / 330), depth + 1); }
        p = q;
      }
    };
    walk(x + r.range(-60, 60), BOLT_TOP, z + r.range(-60, 60), x, -1, z, 26, 1, 0, 1, 0);
    P.needsUpdate = Q.needsUpdate = K.needsUpdate = true; g.setDrawRange(0, n * 6); this.boltT = 0; this.bolt.userData.x = x; this.bolt.userData.z = z;
  }

  update(c: Ctx, indoors = 0) {
    const { dt, cam } = c, E = c.env, open = !c.under && indoors < 0.5;
    // drops: add up the path, so gusts bend the rain without making it jump
    const rain = open ? Math.max(c.storm, showerAt(c.t)) : 0; this.wet = damp(this.wet, rain, indoors > 0.5 ? 9 : 2.5, dt); SKY_U.uRain.value = this.wet; const on = this.wet > 0.02 && !c.under;
    const k = 1.2 + c.storm * 5; this.vel.set(-Math.sin(E.wind) * k, -FALL, -Math.cos(E.wind) * k); this.fall.forEach((f, i) => { f.addScaledVector(this.vel, dt); f.set(f.x % BOX[i], f.y % BOX[i], f.z % BOX[i]); });
    this.rain.visible = this.veil.visible = on; if (c.tier === 0) this.veil.visible = false;
    const set = (m: THREE.Mesh, n: string, v: number) => { (m.material as THREE.ShaderMaterial).uniforms[n].value = v; }; set(this.rain, 'uA', Math.min(1, this.wet)); set(this.rain, 'uLow', -15 * c.storm); /* storm troughs are deep, and the sea itself hides what falls below its surface */ set(this.veil, 'uA', smooth(0.1, 0.9, this.wet)); this.scroll = (this.scroll + dt * 0.42) % 1; set(this.veil, 'uScroll', this.scroll); this.veil.position.set(cam.x, 0, cam.z);

    // lightning: a leader runs down, then two or three strokes light it up
    const T = (this.boltT += dt), live = T < BOLT_LIFE; this.bolt.visible = live && !c.under; const stroke = (a: number, d: number) => (T < a ? 0 : Math.exp(-(T - a) / d)); const I = live ? Math.max(0.25 * smooth(0, 0.05, T) * (T < 0.07 ? 1 : 0), stroke(0.06, 0.07), 0.75 * stroke(0.17, 0.05), 0.5 * stroke(0.27, 0.11)) * smooth(BOLT_LIFE, BOLT_LIFE - 0.2, T) : 0;
    set(this.bolt, 'uI', I); set(this.bolt, 'uGrow', smooth(-0.02, 0.07, T)); this.flash = I * clamp(1.15 - hyp(this.bolt.userData.x - cam.x, this.bolt.userData.z - cam.z) / 900, 0.15, 1);
    // flicker deep inside the clouds, also seen from far away
    this.sheet += dt; if ((this.sheetT -= dt) < 0) { this.sheetT = 1.6 + Math.random() * 4.5; if (E.storm > 0.35) { this.sheet = 0; const a = Math.random() * TAU, d = Math.random() * 420; this.sheetDir.set(E.sx + Math.cos(a) * d - cam.x, 520, E.sz + Math.sin(a) * d - cam.z).normalize(); } }
    const s = this.sheet, sh = s < 1 ? (Math.exp(-s * 9) * smooth(0, 0.04, s) + 0.7 * Math.exp(-(((s - 0.24) / 0.06) ** 2))) * 0.8 * E.storm : 0;
    if (I > sh) { this.dir.set(this.bolt.userData.x - cam.x, 420, this.bolt.userData.z - cam.z).normalize(); SKY_U.uBolt.value.set(this.dir.x, this.dir.y, this.dir.z, I * 1.6); } else SKY_U.uBolt.value.set(this.sheetDir.x, this.sheetDir.y, this.sheetDir.z, sh);
  }
}

/** position: place in the unit box; k: end of the streak, side, layer, random. */
function rainGeo() {
  const r = new Rng(91), p: number[] = [], k: number[] = [], ix: number[] = [], L: number[] = []; DROPS.forEach((n, i) => { for (let j = 0; j < n; j++) L.push(i); }); for (let i = L.length - 1; i > 0; i--) { const j = r.int(0, i); [L[i], L[j]] = [L[j], L[i]]; } // mixed, so a cheaper level can draw the first few
  L.forEach((l, i) => { const x = r.next(), y = r.next(), z = r.next(), h = r.next(); for (let c = 0; c < 4; c++) { p.push(x, y, z); k.push(c >> 1, c & 1 ? 1 : -1, l, h); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 4)); g.setIndex(ix); return g;
}
const RAIN_VERT = LIGHT_GLSL + /* glsl */ `
attribute vec4 k; uniform vec3 uFall[3]; uniform vec3 uVel; uniform float uA,uLow; varying vec3 vR;
void main(){ int l=int(k.z+.5); float B=l==0?${BOX[0].toFixed(1)}:l==1?${BOX[1].toFixed(1)}:${BOX[2].toFixed(1)};
  vec3 o=mod(position*B+uFall[l]-uCam,B)-B*.5; float d=length(o); vec3 dir=normalize(uVel); vec3 side=normalize(cross(dir,o)+1e-4);
  float len=(.32+.3*k.w)*(l==0?1.:l==1?1.5:2.4), w=(l==0?.0045:l==1?.013:.034)*(.7+.6*k.w);
  // gone before it reaches the wall of the box, and when it is about to hit the lens
  vec3 e=abs(o)/(B*.5); float f=smoothstep(1.,.7,max(e.x,max(e.y,e.z)))*smoothstep(.5,1.4,d)*smoothstep(k.w*.9,k.w*.9+.25,uA*1.3);
  vec3 wp=uCam+o+dir*len*(k.x-.5)+side*w*k.y; vR=vec3(k.y,k.x,f*(l==0?.34:l==1?.3:.24)*step(uLow,wp.y+.6)); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`;
const RAIN_FRAG = LIGHT_GLSL + /* glsl */ `
varying vec3 vR; void main(){ float a=vR.z*max(1.-vR.x*vR.x,0.)*smoothstep(0.,.35,vR.y)*smoothstep(1.,.75,vR.y); gl_FragColor=vec4(outc(uFogCol*1.5+uAmbSky*.5+uSunCol*.12+uFlash*.6),a); }`;

/** Two nested walls of soft streaks: rain you see falling far away. */
function veilGeo() {
  const p: number[] = [], ix: number[] = [], N = 32; for (let c = 0; c < 2; c++) { const b = p.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j < 2; j++) p.push(i / N, j, c); for (let i = 0; i < N; i++) { const a = b + i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
const VEIL_VERT = LIGHT_GLSL + 'varying vec3 vP; void main(){ vP=position; float a=position.x*6.2831853, r=mix(150.,70.,position.z), y=mix(-3.,r*1.5,position.y); vec3 wp=modelMatrix[3].xyz+vec3(cos(a)*r,y,sin(a)*r); wp.xz-=uWind.xz*y*.2; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }';
const VEIL_FRAG = LIGHT_GLSL + /* glsl */ `
uniform float uA,uScroll; uniform sampler2D uLayout; varying vec3 vP;
void main(){ float n=texture2D(uLayout,vec2(vP.x*mix(15.,11.,vP.z)+vP.z*.3,vP.y*.1+uScroll*(1.+vP.z))).a, gusts=texture2D(uLayout,vec2(vP.x*2.+vP.z*.5,vP.y*.05+.3+uScroll)).b;
  float a=smoothstep(.36,.9,n)*smoothstep(.40,.74,gusts)*uA*.125*smoothstep(0.,.05,vP.y)*smoothstep(1.,.45,vP.y); gl_FragColor=vec4(outc(uFogCol*1.25+uAmbSky*.25+uFlash*.35),a); }`;

const BOLT_VERT = LIGHT_GLSL + /* glsl */ `
attribute vec3 to; attribute vec4 k; uniform float uGrow; varying vec3 vB;
void main(){ vec3 a=position,b=to; vec3 p=mix(a,b,k.x); vec3 ax=normalize(b-a); vec3 s=normalize(cross(ax,p-uCam)); float d=length(p-uCam); float w=(2.+d*.02)*(.3+.7*k.z); p+=s*k.y*w+ax*(k.x-.5)*w*.35; vB=vec3(k.y,k.z,smoothstep(uGrow+.03,uGrow-.03,k.w)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const BOLT_FRAG = LIGHT_GLSL + /* glsl */ `
uniform float uI; varying vec3 vB; void main(){ float x=vB.x*vB.x; float core=exp(-x*70.),halo=exp(-x*6.)*max(1.-x,0.); gl_FragColor=vec4((vec3(1.,1.,1.)*core*12.+vec3(.42,.5,1.)*halo*1.1)*uI*vB.z*(.25+.75*vB.y),1.); }`;
