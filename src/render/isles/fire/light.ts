import * as THREE from 'three';
import { Rng } from '../../../core/rng';
import { LIGHT_GLSL, rawMat } from '../../materials';
import type { V3 } from '../../sculpt';
import type { Kit } from '../kit';

/**
 * Light one can see: rays from one place to another, flares, and strokes of lightning. All of an island are one draw.
 * iA = (from, width), iB = (to, strength), iC = (colour, kind: 0 ray, 1 flare, 2 lightning, 3 a tongue of flame).
 */
let mat: THREE.Material | null = null;
const material = () => (mat ??= rawMat({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, vertexShader: LIGHT_GLSL + /* glsl */ `
attribute vec4 iA,iB,iC; varying vec2 vQ; varying vec4 vC; varying vec2 vL; varying float vK;
void main(){ vec3 a=iA.xyz,b=iB.xyz,p; float k=iC.w; vK=k; vQ=position.xy; vC=vec4(iC.rgb*iC.rgb,iB.w); vL=vec2(distance(a,b),a.x+a.z);
  if(k>.5&&k<1.5){ vec3 f=normalize(uCam-a),x=normalize(vec3(f.z,0.,-f.x)+1e-5),y=cross(f,x); p=a+(x*position.x+y*position.y)*iA.w+f*min(iA.w*.2,.6); }
  else if(k>2.5){ vec3 f=normalize(uCam-a),x=normalize(vec3(f.z,0.,-f.x)+1e-5); p=a+x*position.x*iA.w+vec3(0.,(position.y*.5+.42)*iA.w*3.1,0.)+f*.2; }
  else { float u=position.y*.5+.5; p=mix(a,b,u); vec3 x=cross(b-a,uCam-p); x/=max(length(x),1e-4); float d=distance(p,uCam); p+=x*position.x*max(iA.w,d*.0016); }
  vec4 f=fogAt(p); vC.a*=1.-f.a*.8; gl_Position=iB.w<.003?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
uniform sampler2D uNoise; varying vec2 vQ; varying vec4 vC; varying vec2 vL; varying float vK;
void main(){ float t=uFogP.w,x=abs(vQ.x),m; vec3 c=vC.rgb;
  if(vK<.5){ float y=(vQ.y*.5+.5)*vL.x; float n=texture2D(uNoise,vec2(y*.045-t*.03,vQ.x*.16+vL.y)).g*.65+texture2D(uNoise,vec2(y*.16+t*.05,vQ.x*.3-vL.y)).g*.35; float core=exp(-x*x*90.),halo=exp(-x*x*9.)-exp(-9.); m=halo*(.18+.62*n)+core*(.75+.35*n); c=mix(c,vec3(1.),core*.75); float sp=texture2D(uNoise,vec2(y*.9-t*.11,vQ.x*1.7+vL.y)).r; m+=smoothstep(.86,1.,sp)*halo*1.1; }
  else if(vK<1.5){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; m=e*e*(.22+.5*exp(-r*14.)+1.6*exp(-r*90.))+exp(-abs(vQ.x*vQ.y)*160.)*e*e*e*.35; c=mix(c,vec3(1.),exp(-r*40.)*.8); }
  else if(vK>2.5){ float y=vQ.y*.5+.5,n=texture2D(uNoise,vec2(vQ.x*.22+vL.y,y*.42-t*.62)).g*.65+texture2D(uNoise,vec2(vQ.x*.5-vL.y,y*.9-t*1.05)).g*.35,w=sqrt(clamp(y*5.,0.,1.))*pow(1.-y,.75)*.85,e=1.-abs(vQ.x+(n-.5)*y*1.3)/max(w,.02)+(n-.5)*1.5*y; m=smoothstep(0.,.45,e)*1.5*smoothstep(1.,.8,y)*smoothstep(0.,.08,y); c=mix(mix(vec3(1.,.16,.02),vC.rgb,smoothstep(.0,.6,e)),vec3(1.,.93,.72),smoothstep(.45,1.1,e-y*.3)); }
  else { float core=exp(-x*x*120.),halo=exp(-x*x*7.)-exp(-7.); m=core*3.+halo*.45; c=mix(c,vec3(1.),core); }
  float q=clamp(m*vC.a,0.,1.); // light is added to what is behind it; a flame also hides it, or it would be white by day
#ifdef HI
  gl_FragColor=vec4(outc(c*m*vC.a),vK>2.5?q*.75:0.);
#else
  gl_FragColor=vec4(outc(c)*q,q*.9); // no room above white here: lay the colour over the picture
#endif
  }` }));
export class Rays {
  readonly a: Float32Array; readonly b: Float32Array; readonly c: Float32Array; private g = new THREE.InstancedBufferGeometry(); dirty = true;
  constructor(k: Kit, readonly n: number) {
    this.a = new Float32Array(n * 4); this.b = new Float32Array(n * 4); this.c = new Float32Array(n * 4); const g = this.g; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [q, d] of [['iA', this.a], ['iB', this.b], ['iC', this.c]] as const) { const e = new THREE.InstancedBufferAttribute(d, 4); e.setUsage(THREE.DynamicDrawUsage); g.setAttribute(q, e); } g.instanceCount = n;
    const m = new THREE.Mesh(g, material()); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 10; material().userData.eye = 'skip'; k.add(m, false);
  }
  /** kind: 0 ray, 1 flare (only `from` counts), 2 lightning, 3 flame (its foot is `from`) */
  set(i: number, kind: number, from: V3, to: V3, width: number, strength: number, col: number) { this.a.set([...from, width], i * 4); this.b.set([...to, strength], i * 4); this.c.set([((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255, kind], i * 4); this.dirty = true; }
  power(i: number, v: number) { if (Math.abs(this.b[i * 4 + 3] - v) < 0.002) return; this.b[i * 4 + 3] = v; this.dirty = true; }
  flush() { if (!this.dirty) return; this.dirty = false; for (const q of ['iA', 'iB', 'iC']) this.g.getAttribute(q).needsUpdate = true; }
}
/** A stroke of lightning from the sky to `to`, as pieces for `Rays`: [from, to, width]. */
export function bolt(seed: number, to: V3, h: number): [V3, V3, number][] { const R = new Rng(seed), L: [V3, V3, number][] = [], n = 11; let p: V3 = [to[0] + R.range(-9, 9), to[1] + h, to[2] + R.range(-9, 9)]; for (let k = 1; k <= n; k++) { const u = k / n, q: V3 = k === n ? to : [p[0] + (to[0] - p[0]) * (1 / (n - k + 1)) + R.range(-1, 1) * 3.4 * (1 - u * 0.6), to[1] + h * (1 - u) + R.range(-0.8, 0.8), p[2] + (to[2] - p[2]) * (1 / (n - k + 1)) + R.range(-1, 1) * 3.4 * (1 - u * 0.6)]; L.push([p, q, 0.5]); if (k > 2 && k < n - 1 && R.chance(0.5)) { let s = q; const a = R.range(0, 6.28); for (let j = 0; j < 3; j++) { const e: V3 = [s[0] + Math.cos(a) * R.range(1.5, 4), s[1] - R.range(2, 4.5), s[2] + Math.sin(a) * R.range(1.5, 4)]; L.push([s, e, 0.26 - j * 0.06]); s = e; } } p = q; } return L; }
