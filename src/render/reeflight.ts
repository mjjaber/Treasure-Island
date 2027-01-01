import * as THREE from 'three';
import type { Ctx } from './ctx';
import { G, LIGHT_GLSL, rawMat } from './materials';
import { MAP_HALF } from '../world/world';
import { Rng } from '../core/rng';

/** Light and small floating things under water: sun shafts, plankton and bubbles. One draw call each, moved by the graphics card alone. */
const corners = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const strip = (n: number) => { const g = new THREE.InstancedBufferGeometry(), p: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { p.push(-1, i / n, 0, 1, i / n, 0); if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
const MAPUV = (0.5 / MAP_HALF).toFixed(9);

export class ReefLight {
  group = new THREE.Group(); private shafts: THREE.Mesh; private snow: THREE.Mesh; private bub: THREE.Mesh; private gs = strip(7); private gp = corners(); private gb = corners(); private bp: THREE.InstancedBufferAttribute; private uOn = { value: 0 }; private nS = 20; private nP = 420; static readonly STREAMS = 14; static readonly PER = 16;
  constructor() {
    const r = new Rng(17);
    // sun shafts: tall cards that always turn their flat side to the eye, on a grid that wraps around the camera
    { const N = 34, a = new Float32Array(N * 4); for (let i = 0; i < N; i++) a.set([r.next(), r.next(), r.range(0.35, 1.5), r.next()], i * 4); this.gs.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
      this.shafts = new THREE.Mesh(this.gs, rawMat({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uOn: this.uOn },
        vertexShader: LIGHT_GLSL + /* glsl */ `attribute vec4 iA; uniform sampler2D uMap; uniform float uOn; varying vec3 vS; varying float vA,vSeed; void main(){ const float B=58.; vec2 rel=mod(iA.xy*B-uCam.xz+B*.5,B)-B*.5; vec3 top=vec3(uCam.x+rel.x,0.,uCam.z+rel.y);
          // light bends towards straight down as it enters the water
          vec3 dir=-normalize(vec3(uSunDir.x*.62,max(uSunDir.y,.35),uSunDir.z*.62)); float s=position.y; float len=24./max(-dir.y,.4); vec3 c=top+dir*len*s; vec3 mid=top+dir*clamp(dot(uCam-top,dir),0.,len); vec3 side=normalize(cross(dir,mid-uCam+vec3(.001))); float w=iA.z*(.55+.75*s);
          vec3 p=c+side*position.x*w; float d=length(mid-uCam); float fl=p.y-max(texture2D(uMap,p.xz*${MAPUV}+.5).r*32.-24.,-28.);
          vA=uOn*smoothstep(1.2,6.,d)*smoothstep(B*.5,B*.5-11.,length(rel))*smoothstep(-.3,3.5,fl)*exp(-d*uFogP.x*.8); vS=vec3(position.x,s,w); vSeed=iA.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: LIGHT_GLSL + /* glsl */ `uniform sampler2D uNoise; varying vec3 vS; varying float vA,vSeed; void main(){ float t=uFogP.w; float e=1.-vS.x*vS.x; e*=e; float a=texture2D(uNoise,vec2(vS.x*vS.z*.085+vSeed*7.,t*.012+vSeed*3.)).g; float b=texture2D(uNoise,vec2(vS.x*vS.z*.27+vSeed*5.,t*.021+vSeed)).g; float k=smoothstep(.40,.72,a)*(.45+1.1*smoothstep(.38,.66,b));
          float l=smoothstep(0.,.16,vS.y)*pow(1.-vS.y,1.2); vec3 c=(uFogSun*.55+uSunCol*.16+vec3(0.,.02,.02))*k*e*l*vA; 
          #ifdef HI
          gl_FragColor=vec4(c*.5,1.);
          #else
          gl_FragColor=vec4(c*.38,1.);
          #endif
          }` })); }
    // plankton and marine snow: a cloud that wraps around the camera; tiny bright grains, a few big soft ones close by
    { const N = 620, a = new Float32Array(N * 4); for (let i = 0; i < N; i++) a.set([r.next(), r.next(), r.next(), r.next()], i * 4); this.gp.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
      this.snow = new THREE.Mesh(this.gp, rawMat({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: LIGHT_GLSL + /* glsl */ `attribute vec4 iA; varying vec2 vU; varying vec4 vC; void main(){ const float B=19.; float t=uFogP.w, h=iA.w; vec3 q=iA.xyz*B+vec3(t*.16+sin(t*.5+h*40.)*.3,-t*(.03+.07*h)+sin(t*.35+h*70.)*.22,t*.11+cos(t*.43+h*50.)*.3); vec3 rel=mod(q-uCam+B*.5,B)-B*.5; vec3 wp=uCam+rel; float d=length(rel);
          float big=step(.94,fract(h*91.7)); float sz=mix(.006+.012*fract(h*37.),.045,big); float need=d*.0017; float k=min(1.,sz/need); sz=max(sz,need); vec4 p=viewMatrix*vec4(wp,1.); p.xy+=(position.xy*vec2(1.,2.)-vec2(0.,1.))*sz; vU=position.xy*vec2(1.,2.)-vec2(0.,1.);
          float tw=.6+.4*sin(t*(1.+h*2.)+h*90.); float a=smoothstep(.35,1.1,d)*smoothstep(B*.5,B*.5-3.,d)*k*k*(wp.y<-.15?1.:0.); float glow=step(.72,fract(h*53.3))*(uNight*.9+.35*smoothstep(8.,20.,-wp.y));
          vec3 lit=(uFogSun*1.5+uSunCol*.28)*exp(wp.y*.05)+vec3(.03); vC=vec4(mix(lit,vec3(.25,1.3,1.05)*tw,glow)*mix(1.,.16,big),a*(.55+.45*tw)); gl_Position=projectionMatrix*p; }`,
        fragmentShader: LIGHT_GLSL + 'varying vec2 vU; varying vec4 vC; void main(){ float d=1.-dot(vU,vU); if(d<0.) discard; gl_FragColor=vec4(outc(vC.rgb)*vC.a*d*d*.8,1.); }' })); }
    // bubbles: strings of beads from vents, clams and hollows
    { const N = ReefLight.STREAMS * ReefLight.PER, b = new Float32Array(N * 4); this.bp = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.bp.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < N; i++) b.set([r.next(), r.next(), r.next(), (i % ReefLight.PER) / ReefLight.PER], i * 4); this.gb.setAttribute('iA', this.bp); this.gb.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); this.gb.instanceCount = 0;
      this.bub = new THREE.Mesh(this.gb, rawMat({
        transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: LIGHT_GLSL + /* glsl */ `attribute vec4 iA,iB; varying vec2 vU; varying vec3 vC; varying float vA; void main(){ float t=uFogP.w; float H=min(-iA.y-.1,11.); float f=fract(t*(1.05+.25*iB.x)/max(H,1.)+iB.w+iB.y*.05); float beat=.5+.5*sin(t*.5+iA.w*40.+floor(t*.11+iA.w*7.)); vec3 wp=iA.xyz+vec3(sin(t*2.1+iB.x*40.+f*9.)*.1+(iB.y-.5)*.5*f+f*.5,f*H,cos(t*1.8+iB.z*40.+f*8.)*.1+(iB.z-.5)*.5*f);
          float d=distance(wp,uCam); float sz=(.014+.034*iB.z*iB.z)*(.7+.8*f); vU=position.xy*vec2(1.,2.)-vec2(0.,1.); vec4 p=viewMatrix*vec4(wp,1.); p.xy+=vU*sz*vec2(1.,.82+.18*sin(t*9.+iB.x*30.)); vA=smoothstep(0.,.05,f)*smoothstep(1.,.9,f)*exp(-d*uFogP.x)*smoothstep(28.,20.,d)*smoothstep(.15,.5,beat+iB.y*.4); vC=mix(uFogCol,uFogSun,.8)+uSunCol*.25*exp(wp.y*.06); gl_Position=projectionMatrix*p; }`,
        fragmentShader: LIGHT_GLSL + 'varying vec2 vU; varying vec3 vC; varying float vA; void main(){ float q=dot(vU,vU); if(q>1.) discard; float rim=smoothstep(.45,.95,q)*smoothstep(1.,.93,q); float hi=smoothstep(.3,.05,length(vU-vec2(-.35,.4))); float a=(.10+.6*rim)*vA; gl_FragColor=vec4(outc(vC*1.5)*(a+hi*.9*vA),a*.5); }' })); }
    for (const [m, o] of [[this.shafts, 9], [this.snow, 10], [this.bub, 10]] as const) { m.frustumCulled = false; m.renderOrder = o; this.group.add(m); }
  }
  setTier(tier: number) { this.nS = [6, 12, 20, 30][tier]; this.nP = [110, 240, 420, 620][tier]; this.gs.instanceCount = this.nS; this.gp.instanceCount = this.nP; }
  /** Where bubbles rise now, closest first. */
  setVents(v: { x: number; y: number; z: number }[]) { const S = Math.min(v.length, ReefLight.STREAMS), P = ReefLight.PER, a = this.bp.array as Float32Array; for (let i = 0; i < S; i++) { const q = v[i], id = (((q.x * 7.3 + q.z * 3.1) % 1) + 1) % 1; for (let k = 0; k < P; k++) { const o = (i * P + k) * 4; a[o] = q.x; a[o + 1] = q.y; a[o + 2] = q.z; a[o + 3] = id; } } this.gb.instanceCount = S * P; this.bub.visible = S > 0; this.bp.needsUpdate = true; }
  update(c: Ctx) { this.group.visible = c.under; if (!c.under) return; const up = Math.max(0, G.uSunDir.value.y); this.uOn.value = (1 - 0.6 * c.storm) * (1 - 0.72 * c.night) * Math.min(1, 0.35 + up); }
}
