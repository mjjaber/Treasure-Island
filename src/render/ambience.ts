import * as THREE from 'three';
import { Rng } from '../core/rng';
import { ISLES } from '../world/isle';
import { Island, islands } from '../world/world';
import { FU } from './florashade';
import { tileUV } from './leafart';
import { G, LIGHT_GLSL, look, rawMat, SHADE_GLSL } from './materials';

const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const BOX = [26, 11, 26], MOST = 150;

/**
 * Petals that sail down from the blossom trees, a leaf now and then on green islands, and the smoke of the volcano.
 * Petals live in a box that travels with the camera: each one falls along its own path through the world and re-enters on the
 * opposite side, where it is too small to be seen, so that walking never makes them jump.
 */
export class Ambience {
  group = new THREE.Group(); private petals: THREE.Mesh; private smoke = new Map<Island, THREE.Mesh>(); private smokeM: THREE.ShaderMaterial; private how = { value: 0 }; private cols = { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] }; private off = { value: new THREE.Vector3() };
  constructor() {
    const g = quad(), r = new Rng(611), a = new Float32Array(MOST * 4); for (let i = 0; i < a.length; i++) a[i] = r.next(); g.setAttribute('iS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = MOST; const t = tileUV('petal');
    this.petals = new THREE.Mesh(g, rawMat({ uniforms: { ...FU, uHow: this.how, uCols: this.cols, uOff: this.off, uT: { value: new THREE.Vector4(t.u0, t.v0, t.u1 - t.u0, t.v1 - t.v0) } } as never, side: THREE.DoubleSide, vertexShader: LIGHT_GLSL + /* glsl */ `
attribute vec4 iS; uniform float uHow; uniform vec3 uCols[3],uOff; uniform vec4 uT; varying vec2 vU; varying vec3 vL,vW; varying vec4 vF;
void main(){ float t=uFogP.w; const vec3 B=vec3(${BOX[0]}.,${BOX[1]}.,${BOX[2]}.); vec3 p=iS.xyz*B+uOff*(.75+.5*iS.w); p.y-=t*(.42+.3*iS.w); p.xz+=vec2(sin(t*(.7+iS.x)+iS.y*40.),cos(t*(.6+iS.y)+iS.x*40.))*(.35+.5*iS.z);
  vec3 q=fract((p-uCam)/B+.5)-.5; vec3 e=smoothstep(.5,.36,abs(q)); float s=(.05+.04*iS.w)*e.x*e.y*e.z*smoothstep(iS.w*.85,iS.w*.85+.15,uHow)*smoothstep(.02,.05,length(q)); vW=uCam+q*B; s*=smoothstep(.2,.7,vW.y);
  float a=t*(1.6+2.*iS.z)+iS.x*50.,b=t*(1.1+1.7*iS.x)+iS.y*50.; vec3 X=vec3(cos(a),.35*sin(b),sin(a)),Y=normalize(vec3(-sin(a)*cos(b),sin(b)+.3,cos(a)*cos(b)))*.72; vU=uT.xy+(position.xy*.5+.5)*uT.zw; vec3 n=normalize(cross(X,Y)); vec3 pos=vW+(X*position.x+Y*position.y)*s;
  vec3 c=iS.z<.45?uCols[0]:iS.z<.8?uCols[1]:uCols[2]; float l=abs(dot(n,uSunDir)); vL=c*(mix(uAmbGnd,uAmbSky,.7)*.9+uSunCol*(.35+.75*l)+lampsAt(vW,n)); vF=fogAt(vW); gl_Position=s<.0005?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(pos,1.); }`, fragmentShader: LIGHT_GLSL + /* glsl */ `
uniform sampler2D uLeaf; varying vec2 vU; varying vec3 vL,vW; varying vec4 vF; void main(){ vec4 s=texture2D(uLeaf,vU); if(s.a<.4) discard; gl_FragColor=vec4(outc(mix(vL*s.r*2.,vF.rgb,vF.a)),1.); }` }));
    this.petals.frustumCulled = false; this.petals.matrixAutoUpdate = false; this.petals.visible = false; this.group.add(this.petals);
    this.smokeM = rawMat({ transparent: true, depthWrite: false, vertexShader: LIGHT_GLSL + /* glsl */ `
attribute vec4 iS; varying vec2 vQ; varying vec4 vA; varying vec3 vW; varying float vR;
void main(){ float q=fract(iS.x+uFogP.w*.011),t=uFogP.w; float up=q*(1.25-.25*q); vec3 o=modelMatrix[3].xyz; vec3 c=o+vec3(iS.y-.5,0.,iS.z-.5)*7.*(1.+q)+vec3(0.,up*96.,0.)+vec3(uWind.x,0.,uWind.z)*(q*q*(26.+46.*uWind.y))+vec3(sin(q*9.+iS.y*6.),0.,cos(q*8.+iS.z*6.))*3.*q; float R=mix(6.5,34.,pow(q,.7))*(.8+.4*iS.w);
  vec3 f=normalize(uCam-c),x=normalize(vec3(f.z,0.,-f.x)),y=cross(f,x); float a=iS.w*6.28+t*.03*(iS.y-.5); vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy; vQ=position.xy; vR=a; vW=c+(x*p.x+y*p.y)*R; vA=vec4(q,smoothstep(0.,.08,q)*pow(1.-q,1.3),iS.w,1.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, fragmentShader: LIGHT_GLSL + SHADE_GLSL + /* glsl */ `
varying vec2 vQ; varying vec4 vA; varying vec3 vW; varying float vR;
void main(){ float d=length(vQ); if(d>1.) discard; vec2 u=vQ*.17+vA.z*7.3; float n=texture2D(uNoise,u+uFogP.w*.002).g*.6+texture2D(uNoise,u*2.7-uFogP.w*.003).g*.4; float a=smoothstep(1.,.25,d+(.5-n)*1.5)*vA.y*.85; if(a<.004) discard;
  // soft light: each puff is a lump that is brighter towards the sun, and glows red just above the crater
  vec2 w=mat2(cos(vR),sin(vR),-sin(vR),cos(vR))*vQ; vec3 V=normalize(uCam-vW),x=normalize(vec3(V.z,0.,-V.x)),y=cross(V,x); vec3 N=normalize(x*w.x+y*w.y+V*sqrt(max(0.,1.-d*d))+vec3(0.,(n-.5)*1.2,0.)); float l=dot(N,uSunDir)*.5+.5;
  vec3 c=mix(vec3(.3,.26,.28),vec3(.72,.68,.7),sqrt(vA.x))*(mix(uAmbGnd,uAmbSky,N.y*.5+.5)*.9+uSunCol*l*l*.95*(.6+.8*n)); c+=vec3(2.2,.5,.08)*pow(1.-vA.x,9.)*(.35+.65*uNight)*clamp(.5-N.y,0.,1.); gl_FragColor=vec4(outc(veil(c,vW)),a); }` });
  }
  private plume(isl: Island) {
    let m = this.smoke.get(isl); if (m) return m; const n = look.hi ? 20 : 9, g = quad(), r = new Rng(77), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([i / n, r.next(), r.next(), r.next()], i * 4); g.setAttribute('iS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    m = new THREE.Mesh(g, this.smokeM); m.position.set(isl.x, ISLES[isl.name]?.plume ?? isl.height(isl.x, isl.z) + 1, isl.z); m.updateMatrix(); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 3; this.smoke.set(isl, m); this.group.add(m); return m;
  }
  update(x: number, z: number, dt: number, density: number, under: boolean) {
    let want = 0; const w = G.uWind.value, o = this.off.value; o.x += w.x * (0.5 + 1.6 * w.y) * dt; o.z += w.z * (0.5 + 1.6 * w.y) * dt;
    for (const i of islands) {
      const d = Math.hypot(i.x - x, i.z - z); if (i.type === 'volcano') { const s = this.smoke.get(i); if (d < 1300 && !under) this.plume(i).visible = true; else if (s) s.visible = false; }
      if (d > i.r * 1.15 || under || i.type === 'bar' || i.type === 'atoll' || i.type === 'mesa') continue; const e = Math.min(1, (i.r * 1.15 - d) / (i.r * 0.4)), pink = i.def.seed % 2 === 0; want = e * (i.type === 'bloom' ? 1 : 0.16);
      const c = i.type === 'bloom' ? (pink ? [0xffc2da, 0xf59ac2, 0xe3c2f4] : [0xffb04a, 0xf58a35, 0xe8603a]) : [0x9fae4c, 0x7d9a48, 0xc9a048]; this.cols.value.forEach((q, k) => q.set(c[k]));
    }
    this.how.value += (want - this.how.value) * Math.min(1, dt * 1.5); this.petals.visible = this.how.value > 0.01; (this.petals.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(MOST * (look.hi ? 0.5 + density * 0.5 : 0.3));
  }
}
