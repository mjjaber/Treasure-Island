import * as THREE from 'three';
import { G, LIGHT_GLSL, rawMat } from './materials';
import { lerp, smooth, TAU, sat } from '../core/math';
import { Rng } from '../core/rng';

type Key = { t: number; top: number; hor: number; sunF: number; sun: number; si: number; ambS: number; ambG: number; ai: number; deep: number; shal: number; night: number };
/** Authored light for each part of the day (0 = midnight, 0.5 = noon). */
const KEYS: Key[] = [
  { t: 0.0, top: 0x0b1638, hor: 0x2b4470, sunF: 0x4f6f9c, sun: 0x8fb4ff, si: 0.42, ambS: 0x4a68a8, ambG: 0x2c3658, ai: 0.62, deep: 0x0a2540, shal: 0x1f6f86, night: 1 },
  { t: 0.2, top: 0x12204a, hor: 0x44547e, sunF: 0x7a6f98, sun: 0x8fb0f0, si: 0.36, ambS: 0x5068a0, ambG: 0x303a5a, ai: 0.62, deep: 0x0b2a46, shal: 0x237488, night: 0.95 },
  { t: 0.265, top: 0x3b5c9c, hor: 0xf3a98a, sunF: 0xffc98a, sun: 0xffa060, si: 0.85, ambS: 0x8f92c0, ambG: 0x6c5668, ai: 0.72, deep: 0x15486a, shal: 0x3fa39c, night: 0.35 },
  { t: 0.34, top: 0x3f8fd6, hor: 0xcfe6ea, sunF: 0xffe9bd, sun: 0xffe2b0, si: 1.15, ambS: 0x9cc4e6, ambG: 0x8a8268, ai: 0.72, deep: 0x0e5478, shal: 0x42c4b6, night: 0 },
  { t: 0.5, top: 0x2f86d8, hor: 0xbfe2ee, sunF: 0xe9f2e6, sun: 0xfff2d6, si: 1.28, ambS: 0xa4cdf0, ambG: 0x8f8a6e, ai: 0.74, deep: 0x0b5a80, shal: 0x46d2c0, night: 0 },
  { t: 0.66, top: 0x3a80c8, hor: 0xe6dcc4, sunF: 0xffdc9c, sun: 0xffdca0, si: 1.2, ambS: 0xa0bede, ambG: 0x94805e, ai: 0.72, deep: 0x0f5072, shal: 0x48c0aa, night: 0 },
  { t: 0.735, top: 0x3a5a9e, hor: 0xffa56c, sunF: 0xffc168, sun: 0xff9a4a, si: 1.05, ambS: 0x9a8fc0, ambG: 0x80584e, ai: 0.74, deep: 0x17486a, shal: 0x4a9c94, night: 0.25 },
  { t: 0.79, top: 0x24346e, hor: 0xb0688c, sunF: 0xe88a78, sun: 0xd88aa0, si: 0.5, ambS: 0x6a6ca8, ambG: 0x463e5c, ai: 0.66, deep: 0x102f50, shal: 0x2f7c8a, night: 0.75 },
  { t: 0.86, top: 0x0d1a40, hor: 0x33487a, sunF: 0x5a6f9c, sun: 0x8fb4ff, si: 0.4, ambS: 0x4c6aa8, ambG: 0x2e385a, ai: 0.62, deep: 0x0a2744, shal: 0x207088, night: 1 },
];
KEYS.push({ ...KEYS[0], t: 1 });
const A = new THREE.Color(), B = new THREE.Color();
const mixHex = (out: THREE.Color, a: number, b: number, t: number, k = 1, lin = false) => { A.setRGB(((a >> 16) & 255) / 255, ((a >> 8) & 255) / 255, (a & 255) / 255); B.setRGB(((b >> 16) & 255) / 255, ((b >> 8) & 255) / 255, (b & 255) / 255); out.r = lerp(A.r, B.r, t); out.g = lerp(A.g, B.g, t); out.b = lerp(A.b, B.b, t); if (lin) { out.r *= out.r; out.g *= out.g; out.b *= out.b; } out.multiplyScalar(k); return out; };
const STORM = { top: new THREE.Color(0.017, 0.029, 0.048), hor: new THREE.Color(0.109, 0.152, 0.185) };

export class Sky {
  private cg: THREE.BufferGeometry[] = []; setLow(lo: boolean) { this.clouds.geometry = this.cg[lo ? 1 : 0]; }
  group = new THREE.Group(); dome: THREE.Mesh; clouds: THREE.InstancedMesh; stars: THREE.Points; night = 0; sunUp = 1;
  private cd: { a: number; d: number; y: number; s: number; r: number; sp: number }[] = []; private dummy = new THREE.Object3D();
  constructor(cloudN = 34) {
    const g = new THREE.SphereGeometry(2300, 24, 14, 0, TAU, 0, Math.PI * 0.56);
    this.dome = new THREE.Mesh(g, rawMat({ side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: LIGHT_GLSL + `uniform sampler2D uNoise; varying vec3 vD; void main(){ vec3 v=normalize(vD); vec3 c=skyAt(v); float s=max(dot(v,uSunDir),0.);
        float disc=smoothstep(.99935,.99955,s); float halo=pow(s,300.)*.5+pow(s,24.)*.16; c=mix(c,mix(vec3(1.,.97,.85),vec3(.9,.95,1.),uNight),disc)+ (uFogSun*.9+.1)*halo*(1.-.5*uNight);
        #ifndef LOW
        if(v.y>.04){ vec2 u=v.xz/(v.y+.18)*.1+uFogP.w*.0006; float k=texture2D(uNoise,u).g*.6+texture2D(uNoise,u*2.7).g*.4; k=smoothstep(.5,.78,k)*smoothstep(.04,.3,v.y); c=mix(c,mix(uFogCol,uFogSun,.35+.5*s)*1.04,k*.5*(1.-.6*uNight)); }
        #endif
        if(uFogP.z>.5) c=mix(uFogCol,uFogSun,clamp(v.y*.5+.5,0.,1.)); gl_FragColor=vec4(outc(c),1.); }` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    this.clouds = new THREE.InstancedMesh(cloudGeo(), rawMat({ 
      vertexShader: LIGHT_GLSL + `varying vec4 vC; void main(){ mat4 M=modelMatrix*instanceMatrix; vec3 wp=(M*vec4(position,1.)).xyz; vec3 n=normalize(mat3(M)*normal); float w=dot(n,uSunDir)*.5+.5; w*=w; float u=n.y*.5+.5;
        vec3 v=normalize(wp-uCam); vec3 base=skyAt(vec3(v.x,.06,v.z)); vec3 lit=clamp(uSunCol*.8+uAmbSky*.75,0.,1.); vec3 sh=mix(base*.86,lit,.25); vec3 c=mix(sh,lit,w*.75+u*.2); float s=max(dot(v,uSunDir),0.); c+=uFogSun*pow(1.-abs(dot(n,v)),3.)*s*s*.45; float d=length(wp.xz-uCam.xz); vC=vec4(mix(c,base,smoothstep(900.,2150.,d)*.85),1.); vC.rgb=outc(vC.rgb); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
      fragmentShader: 'varying vec4 vC; void main(){ gl_FragColor=vC; }' }), cloudN);
    const r = new Rng(77); for (let i = 0; i < cloudN; i++) this.cd.push({ a: r.range(0, TAU), d: Math.sqrt(r.range(0.16, 1)) * 2050, y: r.range(210, 400), s: r.range(0.7, 1.9), r: r.range(0, TAU), sp: r.range(0.6, 1.4) });
    this.clouds.frustumCulled = false; this.clouds.renderOrder = -5;
    const sp: number[] = []; for (let i = 0; i < 520; i++) { const a = r.range(0, TAU), y = r.range(0.06, 1), q = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * q * 2200, y * 2200, Math.sin(a) * q * 2200); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, rawMat({ uniforms: { uPx: { value: 1 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: `uniform float uPx,uNight; uniform vec4 uFogP; varying float vA; void main(){ float h=fract(sin(dot(position.xz,vec2(12.9,78.2)))*437.5); vA=uNight*uNight*(.35+.65*h)*(.7+.3*sin(uFogP.w*(1.+h*2.)+h*60.))*(1.-step(.5,uFogP.z)); gl_Position=(projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.)).xyww; gl_PointSize=uPx*(1.+h*h*1.8); }`, fragmentShader: 'varying float vA; void main(){ gl_FragColor=vec4(vec3(.85,.92,1.)*vA,1.); }' })); this.stars.frustumCulled = false; this.stars.renderOrder = -9;
    this.cg = [this.clouds.geometry, cloudGeo(true)]; this.group.add(this.dome, this.stars, this.clouds);
  }
  private k = 0;
  update(cam: THREE.Vector3, day: number, t: number, storm: number, fog: number, under: boolean, depth: number) {
    day = ((day % 1) + 1) % 1; let i = 0; while (KEYS[i + 1].t < day) i++; const a = KEYS[i], b = KEYS[i + 1], f = smooth(0, 1, (day - a.t) / (b.t - a.t));
    mixHex(G.uSkyTop.value, a.top, b.top, f, 1, true); mixHex(G.uFogCol.value, a.hor, b.hor, f, 1, true); mixHex(G.uFogSun.value, a.sunF, b.sunF, f, 1, true); const si = lerp(a.si, b.si, f) * (1 - storm * 0.75) * 1.12, ai = lerp(a.ai, b.ai, f);
    mixHex(G.uSunCol.value, a.sun, b.sun, f, si, true); mixHex(G.uAmbSky.value, a.ambS, b.ambS, f, ai, true); mixHex(G.uAmbGnd.value, a.ambG, b.ambG, f, ai * 0.9, true); mixHex(G.uDeep.value, a.deep, b.deep, f, 1, true); mixHex(G.uShallow.value, a.shal, b.shal, f, 1, true);
    this.night = G.uNight.value = lerp(a.night, b.night, f);
    const L = lerp(1, 0.18, this.night); if (storm > 0) { G.uSkyTop.value.lerp(A.copy(STORM.top).multiplyScalar(L), storm * 0.9); G.uFogCol.value.lerp(A.copy(STORM.hor).multiplyScalar(L), storm * 0.9); G.uFogSun.value.lerp(A.copy(STORM.hor).multiplyScalar(L * 1.1), storm * 0.9); G.uDeep.value.multiplyScalar(1 - storm * 0.45); G.uShallow.value.lerp(A.setRGB(0.05, 0.2, 0.2).multiplyScalar(L), storm * 0.5); }
    // the sun by day, the moon by night
    const sunA = (day - 0.25) * TAU, up = Math.sin(sunA); let x = Math.cos(sunA), y = up; this.sunUp = up; if (up < -0.08) { x = -x; y = -up; } y = Math.max(y, 0.045); G.uSunDir.value.set(x, y * 0.9, 0.42).normalize();
    G.uFogP.value.set(lerp(0.00072, 0.0042, Math.max(storm * 0.6, fog)), 0.5 * (1 - this.night) * (1 - storm), under ? 1 : 0, t % 3600); G.uCloud.value.set(t * 1.6 * G.uWind.value.x, t * 1.6 * G.uWind.value.z, 0.45, 0);
    if (under) { const k = Math.exp(-depth * 0.05), l = lerp(1, 0.36, this.night); G.uFogCol.value.setRGB((0.015 * l) ** 2, ((0.085 + 0.215 * k) * l) ** 2, ((0.21 + 0.33 * k) * l) ** 2); G.uFogSun.value.setRGB(((0.03 + 0.26 * k) * l) ** 2, ((0.2 + 0.58 * k) * l) ** 2, ((0.36 + 0.5 * k) * l) ** 2); G.uFogP.value.x = 0.024 + 0.01 * (1 - k); }
    this.dome.position.copy(cam); this.stars.position.copy(cam); this.stars.visible = this.night > 0.15 && !under; this.clouds.visible = !under;
    { const d = this.dummy; this.cd.forEach((c, n) => { const ang = c.a + t * 0.0006 * c.sp; d.position.set(cam.x * 0.85 + Math.cos(ang) * c.d, c.y, cam.z * 0.85 + Math.sin(ang) * c.d); d.rotation.y = c.r; d.scale.set(c.s, c.s * (0.55 + 0.2 * sat(c.s - 1)), c.s * 0.8); d.updateMatrix(); this.clouds.setMatrixAt(n, d.matrix); }); this.clouds.instanceMatrix.needsUpdate = true; }
  }
}
/** `lo` keeps the big puffs round and makes the small ones coarse. */
function cloudGeo(lo = false) {
  const r = new Rng(5), pos: number[] = [], nor: number[] = []; const P = new THREE.Vector3();
  const blobs = [[0, 0, 0, 62], [58, -8, 12, 46], [-62, -10, -8, 44], [24, 26, -14, 40], [-28, 22, 12, 38], [104, -18, 4, 30], [-106, -18, 6, 28], [6, -6, 44, 36], [-16, -8, -44, 34]];
  for (const [x, y, z, s] of lo ? blobs.slice(0, 7) : blobs) { const g = new THREE.IcosahedronGeometry(s, lo && s < 60 ? 0 : 1), p = g.getAttribute('position'); const o = r.range(0, 9); for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p as THREE.BufferAttribute, i); const n = P.clone().normalize(); const l = 1 + 0.12 * Math.sin(n.x * 4 + o) * Math.cos(n.z * 5 + o); pos.push(x + P.x * l, Math.max(-22, y + P.y * l), z + P.z * l); const m = new THREE.Vector3(x + P.x, (y + P.y) * 1.2, z + P.z).normalize().multiplyScalar(0.5).add(n).normalize(); nor.push(m.x, m.y, m.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
