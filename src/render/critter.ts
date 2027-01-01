import * as THREE from 'three';
import { makeMat } from './materials';

/**
 * One material for everything that swims, crawls or flaps, so the whole sea needs only a few shader programs.
 * The geometry comes from Skin (skin.ts). `move` picks how it moves; all movement happens on the graphics card.
 * Per animal: `an` = (beat phase, strength, turn, free), as an instanced attribute `iAn` or the uniform `uAn`.
 */
export const MOVE = { fish: 0, turtle: 1, ray: 2, dolphin: 3, crab: 4, octopus: 5, seahorse: 6, eel: 7, shark: 8, garden: 9, kraken: 10 } as const;
export type Move = keyof typeof MOVE;
const VHEAD = /* glsl */ `
attribute vec4 ani; varying vec4 vK;
#ifdef USE_INSTANCING
attribute vec4 iAn;
#else
uniform vec4 uAn;
#endif
uniform float uMove;
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
`;
/** Turning animals curl towards the inside of the turn. */
const BEND = (k: string) => `{ float q=p.z*${k}; p.x+=an.z*q*q*.5; n.z-=an.z*q*n.x; }`;
const VERT = /* glsl */ `
  #ifdef USE_INSTANCING
  vec4 an=iAn;
  #else
  vec4 an=uAn;
  #endif
  vK=vec4(uv,ani.yx); float w=ani.x;
  if(uMove<.5||(uMove>7.5&&uMove<8.5)){ // fish: a wave runs down the body, small at the head and wide at the tail. Sharks are longer and stiffer.
    float L=uMove>7.5?.31:1.; float z=p.z*L; float e=.16+.84*smoothstep(-.3,.52,z); float k=uMove>7.5?4.6:6.6; float a=an.x-z*k; float A=an.y*e*e/L;
    if(ani.z>.5){ float f=sin(an.x*.5+1.2); p.y+=w*(f*.05+.01)*(.4+an.y*6.)/L; p.x-=ani.w*w*(.5+.5*f)*.035/L; }
    else if(ani.z<-.5) p.y-=w*(.02+.15*an.w+.02*sin(an.x*.6)); // jaw
    else if(w>0.) p.x+=sin(an.x*1.25-z*17.)*w*.016/L;
    p.x+=sin(a)*A; n.z+=n.x*A*L*k*cos(a); ${BEND('L')} }
  else if(uMove<1.5){ // turtle: front flippers fly like wings, the tips follow late; back flippers steer
    float f=an.x-w*1.15; if(ani.z>.5){ float sd=ani.w; float r=sin(f)*.46*w*(.5+an.y)+.08*w; if(ani.z>1.5) r=sin(an.x*.5+1.+sd)*.26*w; vec2 o=vec2(.30*sd,-.02); vec2 q=p.xy-o; q=rot(r*sd)*q; n.xy=rot(r*sd)*n.xy; p.xy=q+o; p.z+=(cos(f)*.16*an.y-.04*an.y)*w*(ani.z>1.5?.3:1.); float tw=cos(f)*.5*w*an.y; n.yz=rot(tw)*n.yz; p.y+=tw*(p.z+.28)*.35*step(ani.z,1.5); }
    if(ani.z<-.5){ float h=sin(an.x*.25)*.12*w; p.x+=h*.5; p.y+=sin(an.x+.6)*.02*w; } p.y+=sin(an.x+2.4)*.022; p.x+=an.z*p.z*p.z*.3; }
  else if(uMove<2.5){ // rays: the beat starts at the head and rolls out to the wing tips
    float x=abs(p.x),c=sqrt(x)*x; float f=an.x-x*2.5+p.z*.9; float h=sin(f)*.62*an.y*c+.12*c; float d=(cos(f)*-2.5*.62*an.y*c+(sin(f)*.62*an.y+.12)*1.5*sqrt(x))*sign(p.x); p.y+=h-sin(an.x)*.05*an.y; p.x*=1.-.16*an.y*abs(sin(f))*x; n=normalize(vec3(n.x-d*n.y,n.y,n.z-cos(f)*.5*an.y*c*n.y)); if(w>0.){ p.x+=sin(an.x*.7-w*3.5)*w*w*.16; p.y+=sin(an.x*.9-w*3.)*w*w*.1; } p.x+=an.z*p.z*p.z*.35; }
  else if(uMove<3.5){ // dolphins and whales: the same wave as a fish, but up and down
    float e=smoothstep(-.42,.5,p.z); float a=an.x-p.z*3.4; float A=an.y*(.1+e*e); if(ani.z>.5){ float r=(sin(an.x*.5)*.22-.05)*w; p.y+=r*.22*length(p.xz-vec2(0.,-.2)); } p.y+=sin(a)*A; n.z+=n.y*A*3.4*cos(a); float q=p.z; p.y+=an.w*q*q*.9; n.z-=n.y*an.w*q*1.8; ${BEND('1.')} }
  else if(uMove<4.5){ // crabs and lobsters: each leg lifts and reaches in turn; claws wave now and then
    if(ani.z>.5&&ani.z<8.5){ float s=ani.w; float f=an.x+ani.z*2.1+(s>0.?1.57:0.); float up=max(0.,sin(f)); p.y+=up*.11*w*w*an.y; p.x+=cos(f)*.07*w*w*an.y*an.z; p.z+=cos(f)*.06*w*w*an.y*(1.-abs(an.z)); }
    else if(ani.z>8.5){ float f=sin(an.x*.31+ani.w*1.3); p.y+=smoothstep(.2,1.,f)*.14*w+.02*w*sin(an.x*.5+ani.w); } p.y+=.012*sin(an.x*2.)*an.y*(1.-w); if(ani.z<-.5){ p.x+=sin(an.x*.4+ani.w*2.)*.06*w*w; p.y+=sin(an.x*.53+ani.w)*.04*w*w; } }
  else if(uMove<5.5){ // octopus: arms creep and curl (an.w = 0), or stream behind when it jets (an.w = 1)
    float j=an.w; if(w>0.){ float a=ani.z,r0=.13+.87*w,c0=.22*w*w; vec2 d=vec2(cos(a),sin(a)),s=vec2(-d.y,d.x); vec3 m=vec3(d.x*r0+s.x*c0,.07+.13*(1.-w)*(1.-w)-.03*w,d.y*r0+s.y*c0); vec3 o=p-m; float al=dot(o.xz,d),sd=dot(o.xz,s);
      float f=an.x*.6+a*1.9-w*3.2; p.xz+=s*(sin(f)*.15+.2*w*sin(an.x*.23+a*3.))*w; p.y+=max(0.,sin(f*.7+1.))*.16*w*w;
      float g=.15+.12*sin(w*2.7)*(1.-.35*sin(an.x*2.))+.02*sin(an.x*2.4+w*5.+a); p=mix(p,vec3(d*g+d*o.y+vec2(-d.y,d.x)*sd,.02+w*.95+al)+vec3(0.,.1,0.),j); float nal=dot(n.xz,d),ns=dot(n.xz,s); n=mix(n,vec3(d*n.y+vec2(-d.y,d.x)*ns,nal),j); }
    else { float b=1.+.05*sin(an.x*.8)*smoothstep(.3,.5,p.y)+j*.1*sin(an.x*2.)*smoothstep(.3,.5,p.y); b*=1.-.3*j*smoothstep(.2,.0,p.y); p*=vec3(b,1.,b); vec3 q=vec3(p.x,-p.z*.8+.1+.14*smoothstep(.3,1.,p.y),.16-p.y*1.05); p=mix(p,q,j); n=mix(n,vec3(n.x,-n.z,-n.y),j); } }
  else if(uMove<6.5){ // seahorse: nods, and the tail curls and uncurls a little
    p.z+=sin(an.x*.5+p.y*2.)*.03*(.4-p.y); if(w>0.){ p.x+=sin(an.x*6.-p.y*30.)*.014*w; } p.x+=sin(an.x*.37+p.y*1.5)*.02; }
  else if(uMove>9.5){ // kraken: the mantle fills and empties, the short arms feel about, the side fins roll
    float br=smoothstep(5.5,9.,p.y); p.xz*=1.+.035*br*sin(an.x*1.1-p.y*.25); p.y+=.12*br*sin(an.x*1.1+1.); if(ani.w*ani.w>.5) { float f=sin(an.x*1.7-p.y*1.1); p.y+=f*.8*w*w; p.z+=cos(an.x*1.7-p.y*1.1)*.5*w*w; } else if(w>0.){ float a=ani.z; p.x+=sin(an.x*1.1+a*2.-w*3.2)*w*w*1.3; p.z+=cos(an.x*.9+a*3.-w*2.8)*w*w*1.; p.y+=(sin(an.x*1.3+a*1.7-w*3.)*1.1+.5)*w*w; } }
  else if(uMove>8.5){ // garden eels: an.w is how far they dare to come out
    float q=w*w; p.y-=(1.-an.w)*1.08; p.z+=(-.12+.07*sin(an.x-w*1.6))*q; p.x+=(.09*sin(an.x*.73+w*1.2)+.03*sin(an.x*2.1-w*4.))*q; }
  else { // eel: ripples along its length; z runs from the head (0) back into the hole
    float e=smoothstep(.95,.1,p.z); p.x+=sin(an.x-p.z*4.5)*.055*e*an.y+an.z*e*e*.35; p.y+=sin(an.x*.7-p.z*3.)*.028*e; if(ani.z>.5) p.y-=(.5+.5*sin(an.x*1.15))*.05*w; }
  n=normalize(n);
`;
const FRAG = /* glsl */ `
  { float kd=vK.z; vec3 V0=normalize(uCam-vW); float nv=clamp(dot(n,V0),0.,1.),q=1.-nv; float deep=smoothstep(-5.,-22.,vW.y); em*=1.+deep*1.6; float wet=smoothstep(.2,-.6,vW.y);
    alb=max(vec3(0.),mix(vec3(dot(alb,vec3(.3,.5,.2))),alb,1.+.3*wet)); em+=alb*uAmbSky*(.42*wet); // under water light comes from everywhere, and colours stay lively
    // small thin things: gn is stretched so that they do not catch their own coarse shadow
    if(kd<.5){ // smooth wet skin
      float m=texture2D(uNoise,vK.xy*vec2(1.3,2.)).g; alb*=.84+.32*m; gloss=max(gloss,.34); em+=uAmbSky*q*q*q*.22; }
    else if(kd<1.5){ // scales: overlapping rows, each with a soft lit edge; a hint of rainbow where the skin turns away
      vec2 u=vK.xy*vec2(30.,26.); float row=floor(u.x); u.y+=.5*mod(row,2.); vec2 f=vec2(fract(u.x),fract(u.y)-.5); float fw=fwidth(vK.x)*30.+abs(dFdy(vK.y))*26.; float k=(1.-smoothstep(.25,.8,fw))*smoothstep(.16,.25,vK.x); float d=length(vec2(f.x*.8,f.y*1.15)); float e=smoothstep(.4,.56,d)-smoothstep(.56,.9,d)*.8;
      alb*=1.+k*((.34-d)*.28-e*.2); vec3 ir=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+nv*1.15+vK.x*.7+f.x*.06*k)); float sil=dot(alb,vec3(.33)); alb=mix(alb,alb*(.45+ir*1.15),.26*(.25+q)); gloss=.46-.1*e*k; alb*=.8; gn*=2.; em+=alb*uAmbSky*q*q*.4*(.4+sil); }
    else if(kd<2.5){ // fins: rays and thin skin that lets the sun through
      float r=abs(fract(vK.x)-.5)*2.; float fw=fwidth(vK.x); float k=1.-smoothstep(.3,.9,fw); alb*=mix(1.,.72+.42*smoothstep(.1,.75,r),k)*(.9+.3*vK.y); trans=.32; gloss=.22; alb*=.64; gn*=2.; }
    else if(kd<3.5) gloss=.94;
    else if(kd<4.5){ float m=texture2D(uNoise,vK.xy*vec2(2.1,3.)).g; alb*=.78+.44*m; gloss=max(gloss,.3); }
    else if(kd<5.5){ // turtle shell: six-sided plates with growth rings, a light middle and dark seams
      vec2 u=vec2(vK.x*6.1,vK.y*6.1); vec2 r=vec2(1.732,1.),h=r*.5; u.y+=.25; vec2 a=mod(u,r)-h,b=mod(u-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 id=u-g; vec2 ag=abs(g); float e=.5-max(ag.y,dot(ag,vec2(.866,.5))); float aa=fwidth(e)*1.5+.01; float seam=smoothstep(.02,.02+aa+.03,e); float ray=texture2D(uNoise,vec2(atan(g.y,g.x)*.9+id.x,id.y*.37)).g; alb*=mix(.34,1.,seam)*(.72+.75*smoothstep(.25,.75,ray)*smoothstep(0.,.3,e))*(1.+.12*sin(e*46.)*(1.-smoothstep(.02,.06,aa-.01))); gloss=.42; n=normalize(n+.0001); }
    else if(kd<6.5){ // mosaic skin: dark plates in a pale net
      float c=texture2D(uNoise,vK.xy*vec2(2.1,1.25)).r; float m=texture2D(uNoise,vK.xy*.8).g; alb=mix(alb*(.74+.36*m),min(alb*1.75+.05,vec3(.9)),c*c*.75); gloss=.32; em+=uAmbSky*q*q*q*.15; }
    else if(kd<7.5){ // pale rings and dots on a dark back
      vec2 u=vK.xy*vec2(15.,15.); float row=floor(u.y); u.x+=.5*mod(row,2.); vec2 c=floor(u); vec2 f=fract(u)-.5; float h1=fract(sin(dot(c,vec2(12.9,78.2)))*437.5); f+=(vec2(h1,fract(h1*17.))-.5)*.34; float d=length(f); float rr=.13+.17*h1; float aa=fwidth(d)+.03; float dot1=smoothstep(rr+aa,rr-aa,d)*(h1>.45?1.:smoothstep(rr*.45-aa,rr*.45+aa,d)); alb=mix(alb,vec3(.78,.88,.9),dot1*.85); gloss=.4; em+=uAmbSky*q*q*q*.2; }
  }
`;
export interface CritterOpt { side?: THREE.Side; uniforms?: Record<string, { value: unknown }>; /** replaces the swimming code, for example with a school */ vert?: string; vhead?: string; frag?: string; fhead?: string; defs?: Record<string, string>; }
/** Material for one kind of animal. Give `an` for single meshes; instanced meshes carry it in the attribute `iAn`. */
export function critterMat(move: Move = 'fish', an: THREE.Vector4 = new THREE.Vector4(0, 0.06, 0, 0), o: CritterOpt = {}) {
  return makeMat('base', { side: o.side, defs: o.defs, uniforms: { uAn: { value: an }, uMove: { value: MOVE[move] }, ...(o.uniforms ?? {}) }, vhead: (o.vhead ?? VHEAD), vert: o.vert ?? VERT, fhead: 'varying vec4 vK;' + (o.fhead ?? ''), frag: FRAG + (o.frag ?? '') });
}
/** A handful of the same animal in one draw call. */
export class Herd {
  mesh: THREE.InstancedMesh; private an: THREE.InstancedBufferAttribute; private o = new THREE.Object3D(); n = 0;
  constructor(geo: THREE.BufferGeometry, move: Move, readonly max: number, mat?: THREE.Material, shadow = true) {
    const g = new THREE.BufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); // own instance data, shared mesh data
    this.an = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.an.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAn', this.an); g.boundingSphere = geo.boundingSphere;
    this.mesh = new THREE.InstancedMesh(g, mat ?? critterMat(move), max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; this.mesh.visible = false; this.o.rotation.order = 'YXZ';
  }
  begin() { this.n = 0; }
  /** scale 0 hides one */
  put(x: number, y: number, z: number, yaw: number, pitch: number, roll: number, scale: number, phase: number, beat: number, turn = 0, free = 0) {
    if (this.n >= this.max || scale < 0.001) return; const o = this.o; o.position.set(x, y, z); o.rotation.set(pitch, yaw, roll); o.scale.setScalar(scale); o.updateMatrix(); this.mesh.setMatrixAt(this.n, o.matrix); this.an.setXYZW(this.n, phase, beat, turn, free); this.n++;
  }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = true; this.an.needsUpdate = true; } }
}
