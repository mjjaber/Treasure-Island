import * as THREE from 'three';
import { LIGHT_GLSL, rawMat, setSeaUniforms } from './materials';
import { MAP_HALF } from '../world/world';
import { SEA_GLSL } from '../world/waves';

/** One camera-centred radial sheet: dense in front of the camera, sparse behind it. */
export class Ocean {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  hullInv = [new THREE.Matrix4(), new THREE.Matrix4()]; hullDim = [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)];
  /** x, z, radius, strength of the kraken's ink */
  ink = new THREE.Vector4(0, 0, 1, 0);
  constructor(front = 84, rows = 62) {
    this.mat = rawMat({
      uniforms: { uHI: { value: this.hullInv }, uHD: { value: this.hullDim }, uInk: { value: this.ink } }, transparent: true, depthWrite: true, side: THREE.DoubleSide, defines: { HQ: '1' },
      vertexShader: LIGHT_GLSL + /* glsl */ `
${SEA_GLSL} uniform sampler2D uMap; uniform mat4 uHI[2];
varying vec3 vW; varying vec3 vN; varying vec4 vF; varying vec3 vQ; varying vec3 vH0,vH1;
void main(){
  vec3 wp=(modelMatrix*vec4(position,1.)).xyz; float dist=length(position.xz);
  float dep=24.-texture2D(uMap,wp.xz*${(0.5 / MAP_HALF).toFixed(9)}+.5).r*32.;
  float r=rageAt(wp.xz), amp=calmAt(wp.xz,dep,r); vec3 big=giantsAt(wp.xz,r,dist), sw=swellAt(wp.xz,dist)*amp;
  float h=sw.x+big.x; vec2 g=sw.yz+big.yz; wp.y=h; vN=vec3(-g.x,1.,-g.y); vQ=vec3(mix(sw.x/max(amp*3.2,.3),big.x/9.,min(1.,r*1.6)),dep,amp+r*.4); vW=wp; vF=fogAt(wp);
  vH0=(uHI[0]*vec4(wp,1.)).xyz; vH1=(uHI[1]*vec4(wp,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
      fragmentShader: LIGHT_GLSL + /* glsl */ `
uniform vec4 uInk; uniform sampler2D uNoise,uMap; uniform vec4 uHD[2];
varying vec3 vW; varying vec3 vN; varying vec4 vF; varying vec3 vQ; varying vec3 vH0,vH1;
bool hull(vec3 p,vec4 d){ if(d.x<=0.||p.y>d.z||p.y<-3.5) return false; float u=p.z/d.y*.5+.5; if(u<0.||u>1.) return false; float k=max(0.,1.-u/.46), s=max(0.,(u-.6)/.4); return abs(p.x)<d.x*(1.-k*k)*(1.-.22*s*s)*.9; }
void main(){
  if(hull(vH0,uHD[0])||hull(vH1,uHD[1])) discard;
  float t=uFogP.w; vec3 V=uCam-vW; float L=length(V); V/=L;
  vec4 a=texture2D(uNoise,vW.xz*.045+vec2(t*.011,t*.007));
  #ifdef HQ
  vec4 b=texture2D(uNoise,vW.xz*.13-vec2(t*.021,-t*.013)); vec2 dn=(a.ba-.5)*.55+(b.ba-.5)*.42; float foamT=a.r*.62+b.r*.5; float dep=24.-texture2D(uMap,vW.xz*${(0.5 / MAP_HALF).toFixed(9)}+.5).r*32.;
  #else
  vec2 dn=(a.ba-.5)*.8; float foamT=a.r*smoothstep(.34,.72,a.g); float dep=vQ.y;
  #endif
  vec3 n=normalize(vN+vec3(dn.x,0.,dn.y)*(.75/(1.+L*.006)));
  float sh=exp(-max(dep,0.)*.22); vec3 body=mix(uDeep,uShallow,sh);
  float crest=clamp(vQ.x*.9+.25,0.,1.);
  vec3 col; float al;
  if(uFogP.z>.5){ // seen from below
    float w=abs(dot(n,V)); float win=smoothstep(.5,.78,w); col=mix(uFogCol*1.15,uFogSun*1.25+uSunCol*.12,win); col+=uSunCol*.5*pow(max(dot(-V,uSunDir),0.),24.)*win; col+=foamT*foamT*.1; al=1.; vec3 o=mix(col,mix(uFogCol,uFogSun,.6),clamp(vF.a,0.,1.)*.8); gl_FragColor=vec4(outc(o),al); return; }
  float nv=max(dot(n,V),0.); float q=1.-nv; float q2=q*q; float F=.03+.62*q2*q2*q;
  vec3 R=reflect(-V,n); R.y=abs(R.y)+.02; vec3 sky=skyAt(R);
  // light coming through the back of the waves
  float back=max(dot(normalize(vec3(-V.x,.15,-V.z)),uSunDir),0.); 
  body+=uShallow*(crest*crest*(.3+.85*back*back))*(.3+uSunCol*.7); body*=.62+.85*crest;
  float ink=uInk.w*(1.-smoothstep(uInk.z*.55,uInk.z,length(vW.xz-uInk.xy))); body=mix(body,vec3(.012,.006,.022),ink*.93);
  col=mix(body,sky,F);
  float sp=max(dot(R,uSunDir),0.); float s2=sp*sp; s2*=s2; s2*=s2; float s4=s2*s2; s4*=s4; col+=uSunCol*(s2*.07+s4*s4*1.5*(.4+a.r*.9));
  float shore=smoothstep(2.6,.1,dep+sin(t*.9+a.g*9.)*.45); float band=smoothstep(.35,0.,abs(fract(dep*.42+t*.16+a.g*.5)-.5))*smoothstep(4.2,.8,dep);
  float fo=smoothstep(.62,.95,foamT*.8+crest*.62*min(vQ.z,1.2)+shore*.72-.22)+band*.35*foamT; fo=clamp(fo,0.,1.);
  vec3 fc=(uAmbSky+uSunCol*.75); col=mix(col,min(fc,vec3(1.1)),fo*.85*(1./(1.+L*.0025)));
  al=mix(.34,.985,smoothstep(.1,7.5,dep)); al=max(al,max(F*1.1,fo)); al=max(al,1.-exp(-L*.009));
  gl_FragColor=vec4(outc(mix(col,vF.rgb,vF.a)),clamp(al,0.,1.)); }`,
    });
    this.mesh = new THREE.Mesh(this.geo(front, rows), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.matrixAutoUpdate = false;
  }
  private geo(front: number, rows: number) {
    const ang: number[] = [], half = 1.22; for (let i = 0; i <= front; i++) ang.push(-half + (i / front) * half * 2); const bk = 15; for (let i = 1; i < bk; i++) ang.push(half + (i / bk) * (Math.PI * 2 - half * 2)); ang.push(Math.PI * 2 - half);
    const rad = [0.01]; let r = 0.9; for (let i = 1; i < rows; i++) { rad.push(r); r *= 1 + 0.045 + 0.085 * Math.min(1, i / rows * 1.3); } const k = 2600 / rad[rows - 1]; for (let i = 1; i < rows; i++) rad[i] *= Math.pow(k, Math.pow(i / (rows - 1), 2));
    rad.splice(1, 0, 0.14, 0.36); // short triangles by the camera: long ones crack when the near plane cuts them
    rows = rad.length;
    const p: number[] = [], ix: number[] = [], W = ang.length; for (const q of rad) for (const a of ang) p.push(-Math.sin(a) * q, 0, -Math.cos(a) * q);
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; if (j > 0) ix.push(a, a + 1, a + W + 1); ix.push(a, a + W + 1, a + W); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
  }
  setQuality(front: number, rows: number, hq: boolean) { this.mesh.geometry.dispose(); this.mesh.geometry = this.geo(front, rows); if (hq) this.mat.defines.HQ = '1'; else delete this.mat.defines.HQ; this.mat.needsUpdate = true; }
  update(cam: THREE.Camera, yaw: number, t: number) {
    setSeaUniforms(t);
    this.mesh.matrix.makeRotationY(yaw).setPosition(cam.position.x, 0, cam.position.z); this.mesh.matrixWorldNeedsUpdate = true;
  }
}
