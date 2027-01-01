/** Rings on the water, and the glowing mark where a cast will land. Both follow the swell. */
import * as THREE from 'three';
import { LIGHT_GLSL, rawMat } from './materials';
import { waveHeight } from '../world/waves';
import { TAU } from '../core/math';

const SEG = 22, MAX = 22, ROW = 3;
const COS = Float32Array.from({ length: SEG }, (_, i) => Math.cos((i / SEG) * TAU)), SIN = Float32Array.from({ length: SEG }, (_, i) => Math.sin((i / SEG) * TAU));
interface Ring { x: number; z: number; r: number; v: number; w: number; a: number; t: number; life: number; }

export class Rings {
  mesh: THREE.Mesh; private L: Ring[] = []; private pos = new Float32Array(MAX * SEG * ROW * 3); private al = new Float32Array(MAX * SEG * ROW); private ap: THREE.BufferAttribute; private aa: THREE.BufferAttribute;
  constructor() {
    const g = new THREE.BufferGeometry(), ix: number[] = []; g.setAttribute('position', (this.ap = new THREE.BufferAttribute(this.pos, 3))); g.setAttribute('al', (this.aa = new THREE.BufferAttribute(this.al, 1)));
    for (let k = 0; k < MAX; k++) for (let j = 0; j < ROW - 1; j++) for (let i = 0; i < SEG; i++) { const o = (k * ROW + j) * SEG, a = o + i, b = o + ((i + 1) % SEG); ix.push(a, a + SEG, b, b, a + SEG, b + SEG); }
    g.setIndex(ix); this.ap.setUsage(THREE.DynamicDrawUsage); this.aa.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Mesh(g, rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: LIGHT_GLSL + 'attribute float al; varying float vA; varying vec4 vF; void main(){ vA=al; vF=fogAt(position); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: LIGHT_GLSL + 'varying float vA; varying vec4 vF; void main(){ vec3 c=min(uAmbSky*1.05+uSunCol*.62,vec3(1.15)); gl_FragColor=vec4(outc(mix(c,vF.rgb,vF.a)),vA*vA*(3.-2.*vA)); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  /** A ring that grows to about `size` metres and fades away. */
  add(x: number, z: number, size = 1, a = 0.6) { if (this.L.length >= MAX) this.L.shift(); this.L.push({ x, z, r: 0.08 * size, v: size * 0.9, w: 0.05 + 0.05 * size, a, t: 0, life: 1.5 + size * 0.5 }); }
  update(dt: number, t: number) {
    const L = this.L; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t > q.life) L.splice(i, 1); } this.mesh.visible = L.length > 0; if (!L.length) return;
    L.forEach((q, k) => { const u = q.t / q.life, r = q.r + q.v * (1 - (1 - u) * (1 - u)) * 1.25, w = q.w * (1 + u * 1.6), a = q.a * Math.min(1, q.t * 12) * (1 - u) * (1 - u * 0.5); for (let i = 0; i < SEG; i++) { const c = COS[i], s = SIN[i], h = waveHeight(q.x + c * r, q.z + s * r, t) + 0.045; for (let j = 0; j < ROW; j++) { const o = (k * ROW + j) * SEG + i, R = Math.max(0, r + (j - 1) * w); this.pos[o * 3] = q.x + c * R; this.pos[o * 3 + 1] = h; this.pos[o * 3 + 2] = q.z + s * R; this.al[o] = j === 1 ? a : 0; } } });
    this.mesh.geometry.setDrawRange(0, L.length * (ROW - 1) * SEG * 6); this.ap.needsUpdate = this.aa.needsUpdate = true;
  }
}

/** Where the cast will land: a soft pool of light with a turning ring. */
export class Mark {
  mesh: THREE.Mesh; private pos = new Float32Array((SEG + 1) * 4 * 3); private ap: THREE.BufferAttribute; private u = { uK: { value: 0 }, uOk: { value: 1 }, uPow: { value: 0 } }; private k = 0;
  constructor() {
    const g = new THREE.BufferGeometry(), q: number[] = [], ix: number[] = []; g.setAttribute('position', (this.ap = new THREE.BufferAttribute(this.pos, 3)));
    for (let j = 0; j < 4; j++) for (let i = 0; i <= SEG; i++) { q.push(i / SEG, j / 3); if (j < 3 && i < SEG) { const a = j * (SEG + 1) + i; ix.push(a, a + SEG + 1, a + 1, a + 1, a + SEG + 1, a + SEG + 2); } } g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, rawMat({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'attribute vec2 q; varying vec2 vQ; void main(){ vQ=q; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: LIGHT_GLSL + `uniform float uK,uOk,uPow; varying vec2 vQ; void main(){ float t=uFogP.w, r=vQ.y; float rim=smoothstep(.09,.0,abs(r-.86)); float dash=smoothstep(.28,.36,abs(fract(vQ.x*8.+t*.12)-.5)*1.3); float pulse=fract(t*.55); float in2=smoothstep(.07,.0,abs(r-.8*(1.-pulse)))*pulse*.55; float pool=(1.-r*r)*.2+smoothstep(.12,.04,r)*.9;
        vec3 c=mix(vec3(.95,.3,.2),vec3(1.,.83,.46),uOk); c=mix(c,vec3(1.,.95,.8),uPow*.4); float a=(rim*(.35+.65*dash)+in2+pool)*uK*(1.-smoothstep(.95,1.,r));
        #ifdef HI
        c=c*c*(.8+.5*uNight);
        #endif
        gl_FragColor=vec4(c,clamp(a,0.,.95)); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false;
  }
  update(dt: number, t: number, on: boolean, x: number, z: number, ok: boolean, power: number) {
    this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 11); this.mesh.visible = this.k > 0.02; if (!this.mesh.visible) return; this.u.uK.value = this.k; this.u.uOk.value += ((ok ? 1 : 0) - this.u.uOk.value) * Math.min(1, dt * 9); this.u.uPow.value = power; if (!on) return; const R = 1.05 + power * 0.15;
    for (let j = 0; j < 4; j++) for (let i = 0; i <= SEG; i++) { const r = (j / 3) * R, a = (i / SEG) * TAU, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, o = (j * (SEG + 1) + i) * 3; this.pos[o] = X; this.pos[o + 1] = waveHeight(X, Z, t) + 0.05; this.pos[o + 2] = Z; } this.ap.needsUpdate = true;
  }
}

/** Simmering water over a shoal: hundreds of little bubbles that open and close, on up to three round patches at once. */
export class Boil {
  mesh: THREE.Mesh; private pos = new Float32Array(3 * (SEG + 1) * 5 * 3); private al = new Float32Array(3 * (SEG + 1) * 5); private ap: THREE.BufferAttribute; private aa: THREE.BufferAttribute; private n = 0;
  constructor() {
    const g = new THREE.BufferGeometry(), ix: number[] = []; g.setAttribute('position', (this.ap = new THREE.BufferAttribute(this.pos, 3))); g.setAttribute('al', (this.aa = new THREE.BufferAttribute(this.al, 1)));
    for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) for (let i = 0; i < SEG; i++) { const a = (k * 5 + j) * (SEG + 1) + i; ix.push(a, a + SEG + 1, a + 1, a + 1, a + SEG + 1, a + SEG + 2); } g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      vertexShader: LIGHT_GLSL + 'attribute float al; varying float vA; varying vec2 vP; varying vec4 vF; void main(){ vA=al; vP=position.xz; vF=fogAt(position); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: LIGHT_GLSL + `varying float vA; varying vec2 vP; varying vec4 vF;
        vec3 hsh(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
        float pop(vec2 p,float t){ float o=0.; vec2 g=floor(p), f=fract(p); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=vec2(float(x),float(y)); vec3 h=hsh(g+c); float u=fract(t*(.45+.4*h.z)+h.z*7.), r=u*.5; float d=length(c+.2+h.xy*.6-f); o=max(o,(smoothstep(.1,.0,abs(d-r))*.8+smoothstep(.12,.02,d)*(1.-smoothstep(.0,.3,u)))*(1.-u)*(1.-u)); } return o; }
        void main(){ float t=uFogP.w; float far=smoothstep(70.,25.,length(vec3(vP.x,0.,vP.y)-uCam)); float b=mix(.16,max(pop(vP*1.25,t),pop(vP*2.3+9.,t*1.2)*.8),far); float a=vA*(b*.95+.13*vA);
        vec3 c=min(uAmbSky*1.05+uSunCol*.62,vec3(1.15)); gl_FragColor=vec4(outc(mix(c,vF.rgb,vF.a)),clamp(a,0.,.9)*(1.-vF.a)); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  put(x: number, z: number, r: number, a: number, t: number) { if (this.n > 2 || a < 0.01) return; const k = this.n++; for (let j = 0; j < 5; j++) { const q = (j / 4) * r, al = a * (1 - (j / 4) ** 2); for (let i = 0; i <= SEG; i++) { const c = COS[i % SEG], s = SIN[i % SEG], R = q * (1 + 0.16 * Math.sin(i * 1.9 + x) * (j / 4)), X = x + c * R, Z = z + s * R, o = (k * 5 + j) * (SEG + 1) + i; this.pos[o * 3] = X; this.pos[o * 3 + 1] = waveHeight(X, Z, t) + 0.035; this.pos[o * 3 + 2] = Z; this.al[o] = al; } } }
  end() { this.mesh.visible = this.n > 0; if (!this.n) return; this.mesh.geometry.setDrawRange(0, this.n * 4 * SEG * 6); this.ap.needsUpdate = this.aa.needsUpdate = true; }
}
