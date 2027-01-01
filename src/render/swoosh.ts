import * as THREE from 'three';
import { rawMat } from './materials';

const N = 18;
/** The bright sheet a fast blade leaves in the air. Feed it the two ends of the blade every frame; it fades by itself. */
export class Swoosh {
  mesh: THREE.Mesh; private pos = new Float32Array(N * 6); private col = new Float32Array(N * 2); private age = new Float32Array(N).fill(9); private n = 0; private g = new THREE.BufferGeometry();
  constructor(tint: [number, number, number] = [0.75, 0.9, 1], private life = 0.16, power = 0.8) {
    const g = this.g; g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('fade', new THREE.BufferAttribute(this.col, 1).setUsage(THREE.DynamicDrawUsage)); const e = new Float32Array(N * 2); for (let i = 0; i < N; i++) e[i * 2 + 1] = 1; g.setAttribute('edge', new THREE.BufferAttribute(e, 1)); const I: number[] = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(I);
    this.mesh = new THREE.Mesh(g, rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Vector3(...tint) } }, vertexShader: 'attribute float fade,edge; varying float vF,vE; void main(){ vF=fade; vE=edge; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying float vF,vE; uniform vec3 uC; void main(){ float a=vF*(.24*vE*vE+.76*pow(vE,6.)); gl_FragColor=vec4(uC,min(a*${power.toFixed(2)},1.)); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.visible = false;
  }
  private c = ''; /** Another colour. */ tint(r: number, g: number, b: number) { const k = `${r},${g},${b}`; if (k !== this.c) { this.c = k; ((this.mesh.material as THREE.ShaderMaterial).uniforms.uC.value as THREE.Vector3).set(r, g, b); } }
  /** a: near the guard, b: the point, in the space of the parent; null when the blade is not cutting. */
  update(dt: number, a: THREE.Vector3 | null, b?: THREE.Vector3) {
    const { pos, col, age } = this; if (a && b) { if (this.n === 0) for (let i = 0; i < N; i++) { age[i] = 9; a.toArray(pos, i * 6); b.toArray(pos, i * 6 + 3); } pos.copyWithin(6, 0, (N - 1) * 6); age.copyWithin(1, 0, N - 1); a.toArray(pos, 0); b.toArray(pos, 3); age[0] = -dt; this.n = N; }
    if (!this.n) return; let any = false; for (let i = 0; i < N; i++) { age[i] += dt; const f = Math.max(0, 1 - age[i] / this.life) * (i === 0 && !a ? 0.6 : 1); col[i * 2] = col[i * 2 + 1] = f; any ||= f > 0; } if (!any) this.n = 0; this.mesh.visible = any; if (any) { this.g.attributes.position.needsUpdate = true; this.g.attributes.fade.needsUpdate = true; }
  }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
