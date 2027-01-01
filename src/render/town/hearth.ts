import * as THREE from 'three';
import { LIGHT_GLSL, rawMat } from '../materials';
import type { Hearth } from './mesher';

/**
 * Chimney smoke, flames and embers of one place, in a single draw call. Nothing is simulated: every puff knows its own
 * phase and the vertex shader works out where it is at any moment, so it costs no JavaScript at all.
 */
const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
let mat: THREE.ShaderMaterial | null = null;
const material = () => (mat ??= rawMat({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: LIGHT_GLSL + /* glsl */ `
attribute vec4 iP; attribute vec4 iK; // place and size; kind, phase, speed, spread
varying vec2 vU; varying vec4 vA; varying float vK,vS; varying vec3 vL;
void main(){
  float t=uFogP.w, u=fract(t*iK.z+iK.y), seed=iK.y*61.; vec3 p=iP.xyz; float s=iP.w, size=1., a=1.; vU=position.xy; vK=iK.x; vS=seed;
  vec3 wind=vec3(uWind.x,0.,uWind.z)*(.35+uWind.y);
  if(iK.x<.5){ // smoke: rises, leans into the wind, widens and thins out
    p+=vec3(sin(seed+u*4.)*.22*u,u*(3.6+sin(seed)*.6),cos(seed*1.7+u*3.5)*.22*u)*s+wind*u*u*4.2; size=s*(.16+u*1.15); a=smoothstep(0.,.12,u)*pow(1.-u,1.5)*.5; p-=normalize(p-uCam)*.3;
  } else if(iK.x<2.5){ // flame: leans and licks
    float f=.86+.14*sin(t*9.+seed)*sin(t*5.3+seed*2.); p+=vec3(cos(seed*3.)*iK.w,.0,sin(seed*3.)*iK.w)*s; size=s*.34; a=f; p.y+=size*(1.25+.2*f);
  } else { // ember
    float k=u; p+=vec3(sin(seed*2.+t*1.3+k*5.)*.3*k+sin(seed)*.12,k*2.4,cos(seed*3.+t*1.1+k*4.)*.3*k+cos(seed)*.12)*s+wind*k*k*1.4; size=s*.022*(1.-k*.6); a=(1.-k)*smoothstep(0.,.06,k); }
  vec4 v=viewMatrix*vec4(p,1.); vec2 q=position.xy;
  if(iK.x>.5&&iK.x<2.5){ // flames stand upright whatever the camera does
    vec3 R=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])+1e-5); vec3 w=p+R*q.x*size+vec3(0.,q.y*size*1.7,0.)+wind*(q.y*.5+.5)*.12*s; v=viewMatrix*vec4(w,1.); v.z+=.1; }
  else { float r=seed+u*1.5; mat2 m=mat2(cos(r),sin(r),-sin(r),cos(r)); v.xy+=m*q*size; }
  gl_Position=projectionMatrix*v; vec4 fg=fogAt(p); vA=vec4(fg.rgb,fg.a);
  float near=smoothstep(.6,2.,length(p-uCam)); vL=vec3(a*near,u,0.);
}`,
  fragmentShader: LIGHT_GLSL + /* glsl */ `
uniform sampler2D uNoise; varying vec2 vU; varying vec4 vA; varying float vK,vS; varying vec3 vL;
void main(){ float t=uFogP.w, d=dot(vU,vU);
  if(vK<.5){ float n=texture2D(uNoise,vU*.16+vS*.37+vec2(0.,-t*.01)).g; float a=smoothstep(1.,.15,d+(n-.5)*1.1)*vL.x; if(a<.004) discard; float side=.62+.38*clamp(vU.y*.5+vU.x*.35*sign(uSunDir.x)+.5,0.,1.); vec3 c=vec3(.78,.76,.74)*(uAmbSky*.75+uSunCol*.62*side)+vec3(.1,.06,.03)*uNight; c=mix(c,vA.rgb,vA.a); gl_FragColor=vec4(outc(c)*a,a); }
  else if(vK<2.5){ vec2 q=vU; float h=q.y*.5+.5; float n=texture2D(uNoise,vec2(q.x*.14+vS*.31,h*.18-t*.42)).g-.5; float n2=texture2D(uNoise,vec2(q.x*.3+vS*.7,h*.34-t*.8)).g-.5; q.x+=(n*1.5+n2*.8)*h*1.1; float w=mix(.62,.05,pow(h,.85))*smoothstep(0.,.14,h); float f=smoothstep(w,w*.25,abs(q.x))*smoothstep(1.,.75,h+n*.3)*vL.x; if(f<.01) discard; float core=smoothstep(w*.7,0.,abs(q.x))*(1.-h);
    vec3 c=vK<1.5?mix(vec3(1.5,.30,.03),vec3(2.6,1.35,.36),clamp(core*1.6,0.,1.)):mix(vec3(.10,1.05,.50),vec3(1.1,2.5,1.7),clamp(core*1.6,0.,1.));
    #ifndef HI
    c=min(c,1.);
    #endif
    gl_FragColor=vec4(c*f*1.5,f*.35); }
  else { if(d>1.) discard; vec3 c=(vK<3.5?vec3(3.2,1.1,.22):vec3(.5,2.8,1.4))*(1.-d)*vL.x; gl_FragColor=vec4(c,0.); }
}` }));

export function hearthMesh(list: Hearth[], low: boolean): THREE.Mesh | null {
  const P: number[] = [], K: number[] = []; let box: THREE.Box3 | null = null; const v = new THREE.Vector3();
  for (const h of list) {
    box = (box ?? new THREE.Box3()).expandByPoint(v.set(h.x - 4, h.y - 1, h.z - 4)).expandByPoint(v.set(h.x + 4, h.y + 5, h.z + 4));
    if (h.kind === 'smoke') { const n = low ? 5 : 13; for (let i = 0; i < n; i++) { P.push(h.x, h.y, h.z, h.s); K.push(0, i / n + h.x * 0.013, 0.085, 0); } }
    else { const g = h.kind === 'ghost' ? 1 : 0, n = low ? 3 : 6; for (let i = 0; i < n; i++) { P.push(h.x, h.y, h.z, h.s * (i ? 0.72 + (i % 3) * 0.12 : 1.15)); K.push(1 + g, (i * 0.618 + h.x) % 1, 0, i ? 0.2 : 0); } if (!low) for (let i = 0; i < 9; i++) { P.push(h.x, h.y + 0.3 * h.s, h.z, h.s); K.push(3 + g, (i * 0.618 + h.z) % 1, 0.22 + (i % 4) * 0.05, 0); } }
  }
  if (!P.length || !box) return null; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array(K), 4)); g.instanceCount = P.length / 4; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const m = new THREE.Mesh(g, material()); m.renderOrder = 9; return m;
}
