/** Dark shapes of fish gliding just under the surface, drawn on the water itself. */
import * as THREE from 'three';
import { LIGHT_GLSL, rawMat } from './materials';
import { waveHeight } from '../world/waves';
import { SPECIES } from '../world/fish';
import { fx, fz } from '../core/math';

const MAX = 26;
/** width and tail size of each body type, as a share of the length */
const SHAPE: Record<string, [number, number]> = { slim: [0.15, 0.2], round: [0.24, 0.25], tall: [0.2, 0.24], flat: [0.42, 0.14], eel: [0.07, 0.06], puff: [0.32, 0.17], long: [0.115, 0.17], squid: [0.16, 0.24] };
export class FishShadows {
  mesh: THREE.InstancedMesh; private n = 0; private o = new THREE.Object3D(); private sh = new Float32Array(MAX * 4); private as: THREE.InstancedBufferAttribute;
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1, 1, 8).rotateX(-Math.PI / 2); this.as = new THREE.InstancedBufferAttribute(this.sh, 4); this.as.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iS', this.as);
    this.mesh = new THREE.InstancedMesh(g, rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      // position.x across, position.z from nose (-.5) to tail (.5); iS = half width, tail, strength, phase
      vertexShader: LIGHT_GLSL + `attribute vec4 iS; varying vec2 vP; varying vec4 vS; varying vec4 vF; void main(){ vP=position.xz*2.; vS=iS; vec3 p=position; float k=p.z+.35; p.x+=sin(iS.w-p.z*5.5)*max(k,0.)*max(k,0.)*.22; vec3 wp=(modelMatrix*instanceMatrix*vec4(p,1.)).xyz; vF=fogAt(wp); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
      fragmentShader: LIGHT_GLSL + `varying vec2 vP; varying vec4 vS; varying vec4 vF; void main(){ float y=vP.y, x=abs(vP.x); float b=(y+.2)/.78; float w=vS.x*1.9*sqrt(max(0.,1.-b*b))*(1.-.25*smoothstep(-.2,.6,y)); float tl=smoothstep(.42,.98,y); w=max(w,vS.x*.32*step(y,.7)*step(-.3,y)); w=max(w,tl*vS.y*2.1*step(.42,y)); w=max(w,(1.-smoothstep(0.,.16,abs(y+.12-x*.35)))*vS.x*2.5*step(y,.1));
        float e=.07+.05*(1.-vS.z); float a=smoothstep(w+e,w-e,x)*smoothstep(1.,.86,y)*smoothstep(-1.,-.94,y); vec3 c=uDeep*.32+vec3(.0,.006,.012); gl_FragColor=vec4(outc(mix(c,vF.rgb,vF.a)),a*vS.z*.72); }` }), MAX);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.count = 0;
  }
  begin() { this.n = 0; }
  /** `len` in metres, `yaw` is where the nose points, `a` 0..1 how clearly it shows, `ph` the beat of the tail. */
  put(s: number, x: number, z: number, yaw: number, len: number, a: number, ph: number, t: number) {
    if (this.n >= MAX || a < 0.02) return; const o = this.o, q = SHAPE[SPECIES[s]?.body ?? 'round'], h = len * 0.4, a0 = fx(yaw) * h, a1 = fz(yaw) * h, f = waveHeight(x + a0, z + a1, t), b = waveHeight(x - a0, z - a1, t);
    o.position.set(x, (f + b) / 2 + 0.03, z); o.rotation.set(Math.atan2(f - b, 2 * h), yaw, 0, 'YXZ'); o.scale.set(len, 1, len); o.updateMatrix(); this.mesh.setMatrixAt(this.n, o.matrix); this.sh.set([q[0], q[1], a, ph], this.n * 4); this.n++;
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.as.needsUpdate = true; } }
}
