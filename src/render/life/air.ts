import * as THREE from 'three';
import { clamp, hyp, sat, smooth } from '../../core/math';
import { Rng } from '../../core/rng';
import type { Ctx } from '../ctx';
import { G, LIGHT_GLSL, makeMat, rawMat } from '../materials';
import { Mesher, V3 } from '../town/mesher';
import { ease } from './rig';

/**
 * Tiny life in the air. Each creature owns one place in a pattern that repeats over the whole world, so it is always the
 * same butterfly on the same meadow. Flight paths are smooth functions of time, worked out in the vertex shader.
 */
class Field {
  /** x, y, z, seed */ at: THREE.InstancedBufferAttribute; /** size 0..1, kind */ st: THREE.InstancedBufferAttribute; private bx: number[] = []; private bz: number[] = []; private cell: number[] = []; private ok: number[] = [];
  constructor(readonly n: number, private L: number, seed: number) {
    const r = new Rng(seed); this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.st = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); this.at.setUsage(THREE.DynamicDrawUsage); this.st.setUsage(THREE.DynamicDrawUsage); const k = Math.ceil(Math.sqrt(n));
    for (let i = 0; i < n; i++) { this.bx.push((((i % k) + r.next()) / k) * L); this.bz.push(((Math.floor(i / k) + r.next()) / k) * L); this.cell.push(NaN, NaN); this.ok.push(0); this.at.setW(i, r.next()); }
  }
  /** `fits` gives the height above 0 of the middle of a flight at x, z, or NaN where this creature does not live. `lamps`: gather around lights instead. */
  update(c: Ctx, count: number, amount: number, fits: (x: number, z: number, g: number) => number, lamps?: { x: number; y: number; z: number }[]) {
    const { L, at, st } = this, { x: cx, z: cz } = c.cam; let any = false;
    for (let i = 0; i < this.n; i++) {
      let s = st.getX(i); const kind = st.getY(i), night = lamps ? 1 : 0;
      if (i < count && kind === night) {
        if (!night) { const X = this.bx[i] + Math.round((cx - this.bx[i]) / L) * L, Z = this.bz[i] + Math.round((cz - this.bz[i]) / L) * L; if (X !== this.cell[i * 2] || Z !== this.cell[i * 2 + 1]) { this.cell[i * 2] = X; this.cell[i * 2 + 1] = Z; const y = fits(X, Z, c.ground(X, Z)); this.ok[i] = Number.isNaN(y) ? 0 : 1; at.setXYZ(i, X, y || 0, Z); at.needsUpdate = true; } s = ease(s, this.ok[i] * amount, 1.5, c.dt); }
        else s = ease(s, this.ok[i] * amount, 1.5, c.dt);
      } else s = ease(s, 0, 2.5, c.dt);
      if (kind !== night && s < 0.02) { st.setY(i, night); this.cell[i * 2] = NaN; this.ok[i] = 0; if (lamps) { let best = -1, b = 1e9; const skip = i % 5; const near = lamps.map((l, k) => [hyp(l.x - cx, l.z - cz), k]).sort((p, q) => p[0] - q[0]); if (near.length) { const p = near[Math.min(near.length - 1, skip)]; best = p[1]; b = p[0]; } if (best >= 0 && b < 40) { const l = lamps[best]; at.setXYZ(i, l.x, l.y + 0.05, l.z); at.needsUpdate = true; this.ok[i] = 1; } } }
      if (night && kind === 1 && hyp(at.getX(i) - cx, at.getZ(i) - cz) > 32) { this.ok[i] = 0; if (s < 0.02) st.setY(i, -1); } st.setX(i, s); any ||= s > 0.01;
    }
    st.needsUpdate = true; return any;
  }
}
const PATH_HEAD = 'attribute vec4 aP; attribute vec2 aS; attribute float prt; attribute vec3 aC;';
/** Butterflies by day, moths around the lanterns at night. prt: signed distance from the body (wings) or 0. */
const FLUTTER = /* glsl */ `
  float s=aP.w*6.2832, moth=aS.y, far=1.-smoothstep(15.,22.,distance(aP.xz,uCam.xz)); float up=mix(smoothstep(-.35,.25,sin(t*.21+s*3.)+.35*sin(t*.53+s*7.)),1.,moth);
  tint=mix(mix(vec3(1.),aC,c4.a),vec3(1.1,.95,.75),moth*.8); c4.a=0.;
  float fl=mix(.75+.6*sin(t*1.3+s*9.),.28+1.02*sin(t*(19.+6.*aP.w)+s*9.),up); float sd=sign(prt);
  if(abs(prt)>.0){ float a=fl, c=cos(a), q=sin(a); p=vec3(sd*c*abs(p.x),q*abs(p.x)+p.y,p.z); n=normalize(vec3(-sd*q,c,0.)*sign(n.y+.0001)); }
  #define WAY(T) mix(vec3((sin(T*.47+s*5.)+.55*sin(T*1.21+s*2.)+.25*sin(T*2.7+s))*1.7,.55+.35*sin(T*.9+s)+.22*sin(T*2.3+s*4.),(cos(T*.39+s*4.)+.55*cos(T*1.07+s*3.)+.25*sin(T*2.9+s*6.))*1.7)*up, vec3(sin(T*2.3+s)*(.35+.15*sin(T*.9+s*3.)),.12*sin(T*3.7+s*2.)+.15*sin(T*1.3+s),cos(T*(2.1+aP.w)+s*2.)*(.35+.15*sin(T*.7+s*5.))), moth)
  vec3 w0=WAY(t), w1=WAY((t+.06)); vec2 dr=w1.xz-w0.xz+vec2(cos(s*8.),sin(s*8.))*.012*(1.-.7*moth); dr=normalize(dr); float pi=.5*up;
  p.yz=vec2(p.y*cos(pi)-p.z*sin(pi),p.y*sin(pi)+p.z*cos(pi)); n.yz=vec2(n.y*cos(pi)-n.z*sin(pi),n.y*sin(pi)+n.z*cos(pi));
  mat2 R=mat2(-dr.y,dr.x,-dr.x,-dr.y); p.xz=R*p.xz; n.xz=R*n.xz; p*=aS.x*far*(.8+.5*fract(aP.w*7.))*mix(1.,.62,moth); p+=aP.xyz+w0; p.y+=.045*sin(t*(19.+6.*aP.w)+s*9.-1.3)*up*(1.-.5*moth);`;
/** Dragonflies hang still and then shoot to the next place. */
const DART = /* glsl */ `
  float s=aP.w*6.2832, far=1.-smoothstep(16.,23.,distance(aP.xz,uCam.xz)); tint=mix(vec3(1.),aC,c4.a); c4.a=0.; float T=t*(.5+.25*aP.w)+s*4., i=floor(T), f=T-i;
  #define HOP(k) vec3(fract(sin((k)*12.9+s*78.2)*437.5)-.5,(fract(sin((k)*39.3+s*11.1)*214.1)-.5)*.35,fract(sin((k)*26.7+s*35.7)*853.3)-.5)*5.
  vec3 h0=HOP(i-1.), h1=HOP(i), h2=HOP(i+1.); float g=smoothstep(.0,.34,f); vec3 w0=mix(h1,h2,g); w0.y+=.05*sin(t*2.3+s); float e=smoothstep(0.,.1,f); vec2 dr=normalize(mix(normalize((h1-h0).xz),normalize((h2-h1).xz),e)+vec2(.013,.007));
  if(abs(prt)>0.){ float q=sin(t*58.+s+step(0.,p.z)*2.)*.42, x=abs(p.x); p.y+=x*q; n.x-=sign(p.x)*q; } float pi=-.25*sin(smoothstep(0.,.34,f)*3.1416); p.yz=vec2(p.y*cos(pi)-p.z*sin(pi),p.y*sin(pi)+p.z*cos(pi));
  mat2 R=mat2(-dr.y,dr.x,-dr.x,-dr.y); p.xz=R*p.xz; n.xz=R*n.xz; p*=aS.x*far; p+=aP.xyz+w0;`;

/** A mesh made of `build`, repeated for every creature of a field. */
function swarm(F: Field, build: (m: Mesher, part: (v: (p: V3) => number, f: () => void) => void) => void, vert: string, cols: [number, number, number][]) {
  const m = new Mesher(61), P: number[] = []; m.to('furn').mat('plain'); m.mottle = 0; m.jit = 0; build(m, (v, f) => { const b = m.bufs[1], a = b.nv; f(); for (let i = a; i < b.nv; i++) P.push(v([b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]])); });
  const src = m.geo('furn')!, g = new THREE.InstancedBufferGeometry(); g.setIndex(src.index); for (const k of ['position', 'normal', 'color', 'uv', 'lay']) g.setAttribute(k, src.getAttribute(k)); g.setAttribute('prt', new THREE.BufferAttribute(new Float32Array(P), 1)); g.setAttribute('aP', F.at); g.setAttribute('aS', F.st); const C = new Float32Array(F.n * 3); for (let i = 0; i < F.n; i++) C.set(cols[i % cols.length], i * 3); g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 3)); g.instanceCount = F.n;
  const o = new THREE.Mesh(g, makeMat('base', { side: THREE.DoubleSide, trans: 0.5, frag: 'alb=max(alb,vec3(0.));' /* corners of tiny triangles can come out below zero */, vhead: PATH_HEAD, vert })); o.frustumCulled = false; return o;
}
const QUAD = (n: number) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; };

export class AirLife {
  group = new THREE.Group(); private bf = new Field(40, 38, 5); private dg = new Field(10, 46, 6); private ff = new Field(70, 38, 7); private butter: THREE.Mesh; private dragon: THREE.Mesh; private fire: THREE.Mesh; private motes: THREE.Mesh; private off = { uOff: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uAmt: { value: new THREE.Vector4() }, uPet: { value: new THREE.Color(0xffb8cc) } };
  constructor() {
    // wings with dark veins and edges and a pale spot, drawn with corner colours
    this.butter = swarm(this.bf, (m, part) => {
      part(() => 0, () => { m.color(0x2a2220).tube([[0, 0.006, -0.03], [0, 0.008, 0], [0, 0.002, 0.045]], [0.006, 0.0075, 0.004], 6, 3); m.ball(0, 0.008, -0.036, 0.007, 0.007, 0.007, 0); for (const s of [-1, 1]) m.tube([[s * 0.003, 0.012, -0.04], [s * 0.012, 0.022, -0.062], [s * 0.018, 0.024, -0.07]], [0.0012, 0.001, 0.002], 3); });
      for (const s of [-1, 1]) part((p) => s * Math.max(0.01, Math.abs(p[0])), () => { const wing = (x: number, z: number, L: number, a0: number, a1: number, N: number, shape: (k: number) => number) => m.grid(N, 3, (u, v) => { const a = a0 + (a1 - a0) * u, d = v * L * shape(u); return [s * (x + Math.cos(a) * d), 0.004, z + Math.sin(a) * d]; }, s, (u, v) => { const e = v > 0.95 || u < 0.03 || u > 0.97; if (e) m.color(0x241c1c); else if (v > 0.6 && Math.round(u * N) % 2) m.color(0xfff2d0); else m.color(0xffffff, 1); return v < 0.1 ? 0.6 : 1; }); wing(0.004, -0.012, 0.1, -1.15, 0.22, 9, (k) => 0.72 + 0.34 * Math.sin(k * 2.4 + 0.3) - 0.1 * k); wing(0.004, 0.006, 0.078, 0.12, 1.42, 8, (k) => 0.82 + 0.22 * Math.sin(k * 3.1) + (k > 0.55 && k < 0.75 ? 0.12 : 0)); });
    }, FLUTTER, [[1, 0.42, 0.08], [0.2, 0.55, 1], [1, 0.82, 0.22], [1, 0.95, 0.9], [0.95, 0.35, 0.55], [0.3, 0.85, 0.75]]);
    this.dragon = swarm(this.dg, (m, part) => { part(() => 0, () => { m.color(0xffffff, 1).tube([[0, 0, -0.03], [0, 0.004, 0.0], [0, 0, 0.03], [0, -0.004, 0.13]], [0.009, 0.011, 0.006, 0.0045], 6, 3); m.ball(0, 0.004, -0.04, 0.012, 0.01, 0.01, 1); m.color(0x5a2a1c); for (const s of [-1, 1]) m.ball(s * 0.008, 0.007, -0.043, 0.007, 0.008, 0.007, 0); }); for (const s of [-1, 1]) for (const [z, a] of [[-0.012, -0.12], [0.012, 0.16]]) part((p) => s * Math.max(0.01, Math.abs(p[0])), () => m.grid(5, 1, (u, v) => { const x = 0.006 + u * 0.11, w = 0.012 + 0.014 * Math.sin(Math.min(1, u * 1.2) * 2.8); return [s * x, 0.01, z + x * a + (v - 0.35) * w]; }, s, (u) => { m.color(u > 0.85 ? 0x6a5a58 : 0xe4f2f8); return 1; })); }, DART, [[0.15, 0.6, 0.85], [0.85, 0.2, 0.15], [0.2, 0.7, 0.35]]);
    const fg = QUAD(this.ff.n); fg.setAttribute('aP', this.ff.at); fg.setAttribute('aS', this.ff.st);
    this.fire = new THREE.Mesh(fg, rawMat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: LIGHT_GLSL + /* glsl */ `attribute vec4 aP; attribute vec2 aS; varying vec2 vU; varying float vB;
      void main(){ float t=uFogP.w, s=aP.w*6.2832; vU=position.xy; vec3 w=aP.xyz+vec3(sin(t*.31+s*5.)*1.6+.5*sin(t*.83+s),.35*sin(t*.47+s*3.)+.25*sin(t*.9+s*8.),cos(t*.27+s*7.)*1.6+.5*cos(t*.71+s*2.)); float d=distance(w,uCam); vB=pow(max(0.,.5+.5*sin(t*(.9+.5*aP.w)+s*6.)),1.8)*aS.x*(1.-smoothstep(17.,23.,distance(aP.xz,uCam.xz)))*smoothstep(.5,1.6,d); vec4 p=viewMatrix*vec4(w,1.); p.xy+=position.xy*(.075+.0055*d)*(.65+.5*vB); gl_Position=projectionMatrix*p; }`,
      fragmentShader: 'varying vec2 vU; varying float vB; void main(){ float d=length(vU); if(d>1.||vB<.004) discard; float k=(exp(-d*d*26.)*2.4+exp(-d*d*5.)*.4*(1.-d))*vB; gl_FragColor=vec4(vec3(.75,1.,.28)*k,1.); }' })); this.fire.frustumCulled = false; this.fire.renderOrder = 7;
    // pollen, petals and leaves drifting through a box around the eye; they fade at its walls
    const N = 150, mg = QUAD(N), D = new Float32Array(N * 4), K = new Float32Array(N * 2), r = new Rng(13); for (let i = 0; i < N; i++) { D.set([r.next(), r.next(), r.next(), r.next()], i * 4); K.set([i % 5 < 3 ? 0 : i % 5 === 3 ? 1 : 2, r.next()], i * 2); } mg.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 4)); mg.setAttribute('aK', new THREE.InstancedBufferAttribute(K, 2));
    this.motes = new THREE.Mesh(mg, rawMat({ uniforms: this.off as never, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: LIGHT_GLSL + /* glsl */ `attribute vec4 aD; attribute vec2 aK; uniform vec3 uOff[3]; uniform vec4 uAmt; uniform vec3 uPet; varying vec2 vU; varying vec4 vC; varying float vK;
      void main(){ float t=uFogP.w, s=aD.w*6.2832; vU=position.xy; vK=aK.x; vec3 L=aK.x<.5?vec3(15.,8.,15.):vec3(26.,13.,26.); vec3 o=aK.x<.5?uOff[0]:aK.x<1.5?uOff[1]:uOff[2]; float am=aK.x<.5?uAmt.x:aK.x<1.5?uAmt.y:uAmt.z;
        vec3 q=aD.xyz*L+o; q.xz+=vec2(sin(t*.7+s*3.),cos(t*.57+s*5.))*(aK.x<.5?.35:.6); q.y+=sin(t*.9+s*7.)*.18; vec3 c=uCam+vec3(0.,1.2,0.); q=mod(q-c,L)-L*.5; vec3 e=abs(q)/(L*.5); float a=am*(1.-smoothstep(.72,1.,max(e.x,max(e.y,e.z))))*smoothstep(.35,1.3,length(q)); vec3 w=c+q;
        if(aK.x<.5){ vec4 p=viewMatrix*vec4(w,1.); p.xy+=position.xy*(.011+.011*aK.y); gl_Position=projectionMatrix*p; vec3 V=normalize(w-uCam); float g=.3+1.5*pow(max(dot(V,uSunDir),0.),6.); a*=.5+.5*sin(t*.8+s*9.); vC=vec4(outc(vec3(1.,.93,.66)*(uSunCol*g+uAmbSky*.5))*a,a*.35); }
        else { float x=t*(.9+aK.y)+s*5., y=t*(.5+.5*aK.y)+s*3.; vec3 U=vec3(cos(y),0.,sin(y)), W=vec3(-sin(y)*sin(x),cos(x),cos(y)*sin(x)), n=cross(U,W); float z=aK.x<1.5?.035+.02*aK.y:.06+.045*aK.y; w+=(U*position.x*(aK.x<1.5?.8:.5)+W*position.y+n*position.x*position.x*.3)*z; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
          vec3 col=aK.x<1.5?mix(uPet,vec3(1.),aK.y*.4):mix(vec3(.5,.52,.1),vec3(.75,.33,.08),aK.y); col*=col*.4+.6; vC=vec4(outc(col*(uAmbSky*.8+uSunCol*(.3+.7*abs(dot(n,uSunDir))))),1.)*a; } }`,
      fragmentShader: /* glsl */ `varying vec2 vU; varying vec4 vC; varying float vK; void main(){ float a; if(vK<.5){ float d=dot(vU,vU); a=max(0.,1.-d); a*=a; } else { float w=vK<1.5?sqrt(max(0.,1.-vU.y*vU.y))*(.75+.25*vU.y):(1.-vU.y*vU.y)*(.95-.25*vU.y); a=smoothstep(w,w-.18,abs(vU.x)); a*=vK>1.5?1.-.35*smoothstep(.1,.03,abs(vU.x)):1.; } if(a<.01) discard; gl_FragColor=vC*a; }` })); this.motes.frustumCulled = false; this.motes.renderOrder = 6;
    this.group.add(this.butter, this.dragon, this.fire, this.motes);
  }
  update(c: Ctx, tier: number) {
    for (const [m, n] of [[this.butter, [8, 18, 32, 40]], [this.dragon, [1, 4, 8, 10]], [this.fire, [12, 30, 54, 70]]] as const) (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n[tier]; // the rest would be drawn as dots of no size
    const day = 1 - smooth(0.35, 0.7, c.night), calm = 1 - sat(c.storm * 1.6), land = c.shore < 40, i = c.isl, w = G.uWind.value, night = c.night > 0.55, green = (x: number, z: number, g: number) => (g > 1.75 && Math.abs(c.ground(x + 1, z) - g) + Math.abs(c.ground(x, z + 1) - g) < 1.5 ? g + 0.42 : NaN);
    this.butter.visible = this.bf.update(c, land ? [8, 18, 32, 40][tier] : 0, (night ? 1 : day) * calm, green, night ? i.lanterns : undefined); this.dragon.visible = this.dg.update(c, land && tier ? [0, 4, 8, 10][tier] : 0, day * calm, (_x, _z, g) => (g > 0.3 && g < 7 ? g + 1.5 : NaN)); this.fire.visible = this.ff.update(c, land ? [12, 30, 54, 70][tier] : 0, sat(c.night * 2.4 - 1.1) * calm, (x, z, g) => (g > 1.6 ? g + 0.95 + ((x * 7 + z * 3) % 1) * 0.6 : NaN));
    // wind carries everything along; offsets are kept small so that the numbers stay exact
    const o = this.off.uOff.value, dt = Math.min(c.dt, 0.05), L = [[15, 8], [26, 13], [26, 13]]; for (let k = 0; k < 3; k++) { const v = [0.35, 0.75, 0.95][k] * (0.4 + w.y); o[k].x = (o[k].x + w.x * v * dt) % L[k][0]; o[k].z = (o[k].z + w.z * v * dt) % L[k][0]; o[k].y = (o[k].y - [0.03, 0.34, 0.5][k] * dt + L[k][1]) % L[k][1]; }
    const over = smooth(12, -4, c.shore) * calm * (c.under ? 0 : 1); this.off.uAmt.value.set(over * clamp(day * 1.2, 0.15, 1), over * 0.95, over * (i.type === 'haven' ? 0.7 : 1), 0); (this.off.uPet.value as THREE.Color).setHex([0xff9cb8, 0xffb050, 0xfff0e0, 0xff8a98][i.id % 4]); this.motes.visible = tier > 0 && over > 0.01; (this.motes.geometry as THREE.InstancedBufferGeometry).instanceCount = [0, 60, 110, 150][tier];
  }
}
