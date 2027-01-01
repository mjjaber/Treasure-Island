import * as THREE from 'three';
import { lerp } from '../core/math';
import { rawMat } from './materials';
import type { Ctx, Scenery } from './ctx';
/** Rain and lightning. */
export class Weather implements Scenery {
  group = new THREE.Group(); /** 0..1 lightning flash, read by the view */ flash = 0; private rain: THREE.LineSegments; private bolt: THREE.Line; private boltT = 0;
  constructor() {
    const n = 260, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random() * 30, y = Math.random() * 20, z = Math.random() * 30; for (let k = 0; k < 2; k++) { p.set([x, y, z], (i * 2 + k) * 3); e[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.rain = new THREE.LineSegments(g, rawMat({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: 'attribute float e; uniform vec3 uCam,uWind; uniform vec4 uFogP; void main(){ vec3 v=vec3(uWind.x*5.,-26.,uWind.z*5.); vec3 b=vec3(30.,20.,30.); vec3 q=position+v*uFogP.w; vec3 w=mod(q-uCam,b)-b*.5+uCam; w+=v*e*.028; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: 'uniform float uA; void main(){ gl_FragColor=vec4(.72,.82,.9,uA*.38); }' })); this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 13;
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3)); this.bolt = new THREE.Line(bg, new THREE.LineBasicMaterial({ color: 0xf0f6ff })); this.bolt.frustumCulled = false; this.bolt.visible = false; this.group.add(this.rain, this.bolt);
  }
  setTier() { /* same everywhere */ }
  strike(x: number, z: number) { const a = this.bolt.geometry.getAttribute('position') as THREE.BufferAttribute; const px = x + 30, pz = z; for (let i = 0; i < 14; i++) { const k = i / 13; a.setXYZ(i, lerp(px, x, k) + (Math.random() - 0.5) * 22 * (1 - k), lerp(330, 0, k), lerp(pz, z, k) + (Math.random() - 0.5) * 22 * (1 - k)); } a.needsUpdate = true; this.bolt.visible = true; this.boltT = 0.2; this.flash = 1; }
  update(c: Ctx, indoors = 0) { this.flash = Math.max(0, this.flash - c.dt * 5); if (this.boltT > 0 && (this.boltT -= c.dt) <= 0) this.bolt.visible = false; this.rain.visible = c.storm > 0.15 && !c.under && indoors < 0.5; (this.rain.material as THREE.ShaderMaterial).uniforms.uA.value = c.storm; }
}
