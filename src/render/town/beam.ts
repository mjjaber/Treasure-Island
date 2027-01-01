import * as THREE from 'three';
import { LIGHT_GLSL, rawMat } from '../materials';

/** The two beams of a lighthouse, soft at the edges and fading with distance. Only there after dark. */
export function lightBeam(len = 85, r0 = 0.45, r1 = 6.5): THREE.Mesh {
  const P: number[] = [], N: number[] = [], A: number[] = [], I: number[] = [], seg = 14, rows = 5;
  for (const s of [-1, 1]) for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const t = (j / rows) ** 1.6, a = (i / seg) * Math.PI * 2, r = r0 + (r1 - r0) * t; P.push(s * (0.5 + t * len), Math.cos(a) * r, Math.sin(a) * r); N.push(0, Math.cos(a), Math.sin(a)); A.push(t); }
  for (let b = 0; b < 2; b++) for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const o = b * (rows + 1) * (seg + 1) + j * (seg + 1) + i; I.push(o, o + 1, o + seg + 1, o + 1, o + seg + 2, o + seg + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I);
  const m = new THREE.Mesh(g, rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float a; varying float vA; varying vec3 vN,vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vA=a; vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: LIGHT_GLSL + 'varying float vA; varying vec3 vN,vP; void main(){ vec3 V=normalize(uCam-vP); float f=abs(dot(normalize(vN),V)); float k=f*f*pow(1.-vA,1.6)*smoothstep(.25,.8,uNight)*.3*smoothstep(1.,7.,length(uCam-vP)); gl_FragColor=vec4(vec3(1.,.84,.52)*k,k); }' }));
  m.renderOrder = 8; m.frustumCulled = false; return m;
}
