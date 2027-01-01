import * as THREE from 'three';
import { LIGHT_GLSL, makeMat, rawMat } from '../materials';
import { ShipKind, SHIPS } from '../../world/shipspec';

/** Every plank gets its own tone, and boards look used: this hides the repeat of the wood texture. */
const PLANKS = /* glsl */ `
  if(ly>5.5&&ly<6.5){ float pv=fract(vT.y*2.); float fw=fwidth(vT.y*2.); float seam=(1.-smoothstep(.018,.03+fw,min(pv,1.-pv)))*smoothstep(.34,.1,fw); alb*=1.-.5*seam; float id=floor(vT.y*2.+.002); float h=fract(sin(id*12.9898+floor(vT.x*.5+fract(id*.37)+.03)*4.1414)*43758.547); alb*=.86+.24*h; alb=mix(alb,alb*vec3(1.05,.98,.9),fract(h*7.3)*.6);
    float wear=texture2D(uNoise,vO.xz*.16+vO.y*.21).g; alb*=.86+.28*wear; }
  else if(ly>12.5&&ly<13.5){ alb=mix(alb,vC.rgb,.88); n=normalize(mix(n,gn,.9)); gloss=.52;
    // polished metal mirrors the sky above and the dark deck below, in its own colour
    vec3 mr=reflect(normalize(vW-uCam),n); alb*=mix(.5,1.08,smoothstep(-.35,.3,mr.y))+.6*exp(-pow((mr.y-.38)*5.,2.)); }`;

/** Is this point inside the hull (and so dry, though it may be below the level of the sea)? uDim = half beam, length, floor of the hold. */
const DRY_HEAD = 'uniform vec4 uDim; float inHull(vec3 q){ float u=q.z/uDim.y+.5; float k=max(0.,1.-u/.46),a=max(0.,(u-.6)/.4); return step(uDim.z-.6,q.y)*step(abs(q.z),uDim.y*.5-.02)*step(abs(q.x),uDim.x*(1.-k*k)*(1.-.22*a*a)*.925); }', DRY_VERT = `
  #ifndef HI
  dry=inHull(p);
  #endif`, DRY_FRAG = 'dry=inHull(vO);';
const dims = { cutter: dimOf('cutter'), brig: dimOf('brig') }; function dimOf(k: ShipKind) { const s = SHIPS[k]; return { value: new THREE.Vector4(s.B / 2, s.L, s.holdY, 0) }; }
/** Everything on board that does not move. */
export const shipMat = (k: ShipKind) => (_ship[k] ??= makeMat('base', { uniforms: { uDim: dims[k] }, vhead: DRY_HEAD, vert: DRY_VERT, fhead: DRY_HEAD, cut: DRY_FRAG, frag: PLANKS })); const _ship: Partial<Record<ShipKind, THREE.ShaderMaterial>> = {};

/**
 * Outer planking. Vertex alpha says how much paint covers the wood: paint chips, streaks run down from the
 * gunwale, and weed and barnacles grow at and below the waterline.
 */
export const hullMat = () => (_hull ??= makeMat('base', {
  vert: `
  #ifndef HI
  c4.a=0.;
  #endif`,
  frag: PLANKS + /* glsl */ `
  em=vec3(0.); { float y=vO.y; vec2 w=vec2(vO.z+vO.x*.6,y); float broad=texture2D(uNoise,w*vec2(.09,.16)).g, fine=texture2D(uNoise,w*vec2(.55,.8)).g, run=texture2D(uNoise,w*vec2(.62,.035)+.4).g;
    // sun-bleached and streaked planks
    alb*=1.-.34*smoothstep(.5,.78,run)*(.35+.65*fine); alb*=.9+.2*broad;
    // chipped paint shows pale wood
    float chip=vC.a*smoothstep(.625,.685,fine*.62+texture2D(uNoise,vT.xy*vec2(.5,2.1)).g*.42); alb=mix(alb,vec3(.36,.22,.12)*(.6+.8*fine),chip*.7);
    // a pale tide mark, then weed, then barnacles
    float edge=y+(broad-.5)*.55+(fine-.5)*.2; float weed=smoothstep(.34,-.12,edge); alb=mix(alb,alb*1.25+.02,smoothstep(.5,.3,edge)*(1.-weed)*.5);
    vec3 green=mix(vec3(.035,.085,.03),vec3(.12,.17,.05),fine); alb=mix(alb,green*(.5+ao),weed*(.55+.35*run));
    vec2 bq=w*1.9; vec4 cell=texture2D(uNoise,bq*.5); float bar=smoothstep(.2,.02,cell.r)*smoothstep(.44,.6,texture2D(uNoise,w*.31+.7).g)*smoothstep(.25,-.05,edge)*smoothstep(.45,.6,cell.g+.12); alb=mix(alb,vec3(.56,.54,.46)*(.7+.5*fine),bar*.85); n=normalize(n+vec3(0.,cell.a-.5,cell.b-.5)*bar*.9);
    gloss=mix(gloss,.25,vC.a*.3*(1.-weed)); ao*=mix(1.,.82,weed); }`,
})); let _hull: THREE.ShaderMaterial;

/** Ropes never get thinner than about a pixel, so that far rigging does not sparkle. `ext.x` is the rope radius. */
export const ropeMat = () => (_rope ??= makeMat('base', {
  vhead: 'attribute vec4 ext;', wvert: 'float rd=distance(wp,uCam); \n#ifdef HI\nwp+=wn*clamp(rd*.0011-ext.x,0.,.05);\n#else\nwp+=wn*clamp(rd*.0036-ext.x,0.,.1);\n#endif\n',
  frag: 'vec2 rq=vT.xy; float tw=abs(fract((rq.x*9.+rq.y*5.))-.5)*2.; alb*=.62+.5*tw; ao*=.7+.3*tw;',
})); let _rope: THREE.ShaderMaterial;

/** Motion of everything on board that turns, slides or swings, in one draw call. See `PART` in movers.ts for the codes. */
export const MOVE_GLSL = /* glsl */ `
attribute vec4 ext,ext2; uniform vec4 uGear; uniform vec4 uGear2; uniform vec4 uHang; uniform vec4 uGun[6];
void spin(inout vec3 v,inout vec3 n,vec3 c,vec3 ax,float a){ float s=sin(a),k=cos(a); v-=c; v=v*k+cross(ax,v)*s+ax*dot(ax,v)*(1.-k)+c; n=n*k+cross(ax,n)*s+ax*dot(ax,n)*(1.-k); }`;
export const MOVE_VERT = /* glsl */ `
  { float code=floor(ext.w+.5); vec3 c=ext.xyz;
  if(code<.5){}
  else if(code<1.5){ float am=ext2.x, ph=ext2.y; float sw=sin(t*1.7+ph)*.35+sin(t*2.63+ph*1.7)*.2; spin(p,n,c,vec3(0.,0.,1.),am*(uHang.x+sw*uHang.z)); spin(p,n,c,vec3(1.,0.,0.),am*(uHang.y+cos(t*1.43+ph)*.3*uHang.z)); }
  else if(code<2.5) spin(p,n,c,vec3(0.,0.,1.),uGear.x);
  else if(code<3.5){ vec2 d=p.xz-c.xz; float r=length(d); if(r>.3&&ext2.x>.5){ p.xz=c.xz+d/r*(.3+(r-.3)*uGear2.x); } spin(p,n,c,vec3(0.,1.,0.),ext2.x>1.5?uGear2.z:uGear.y); }
  else if(code<4.5) spin(p,n,c,vec3(0.,1.,0.),uGear.z);
  else if(code<5.5){ p.y-=uGear.w*ext2.x; p.z-=uGear.w*ext2.x*.22; spin(p,n,c-vec3(0.,uGear.w*ext2.x,0.),vec3(1.,0.,0.),sin(t*1.3)*.06*(1.-uGear2.y)*ext2.x); }
  else { int g=int(ext2.x+.5); vec4 G=uGun[g]; float side=ext2.y;
    if(code<6.5){ spin(p,n,c,vec3(1.,0.,0.),G.y); } // barrel
    if(code<7.5){ float yaw=side>0.?-1.570796+G.x:1.570796+G.x; spin(p,n,vec3(0.),vec3(0.,1.,0.),yaw); p+=vec3(ext2.z-side*G.z,0.,ext2.w); } // barrel and carriage run in and out
    else if(code<8.5) spin(p,n,c,vec3(0.,0.,1.),-side*G.w); // port lid
    else { float k=ext2.z; p.x-=side*G.z*k; p.y-=(1.-k)*k*.0; } } // gun tackle
  }`;
export type MoveU = { uGear: { value: THREE.Vector4 }; uGear2: { value: THREE.Vector4 }; uHang: { value: THREE.Vector4 }; uGun: { value: THREE.Vector4[] } };
export const moverMat = (k: ShipKind, u: MoveU) => makeMat('base', { vhead: MOVE_GLSL + DRY_HEAD, vert: MOVE_VERT + DRY_VERT, fhead: DRY_HEAD, cut: DRY_FRAG, frag: PLANKS, uniforms: { ...u, uDim: dims[k] } as never });

/** Flags and streamers: several waves run along the cloth. `ext` = pole x, y, z and which mast's yard it hangs on (-1 = none); `ext2` = along (m), across (m), length (m), weight. */
export const flagMat = (u: Record<string, { value: unknown }>, ghost: boolean) => makeMat('base', {
  side: THREE.DoubleSide, trans: 0.7, uniforms: u, vhead: 'attribute vec4 ext,ext2; uniform vec4 uFlag; uniform vec4 uTrim; varying vec4 vFl;',
  vert: /* glsl */ `
  { vec3 pole=ext.xyz; if(ext.w>-.5){ float a=uTrim.x; vec2 q=pole.xz-vec2(0.,ext.w); float cs=cos(a),sn=sin(a); pole.xz=vec2(q.x*cs+q.y*sn,-q.x*sn+q.y*cs)+vec2(0.,ext.w); }
    float s=ext2.x,h=ext2.y,L=ext2.z,wg=ext2.w; float str=uFlag.y; vec2 dir=vec2(sin(uFlag.x),cos(uFlag.x)); vec2 nrm=vec2(dir.y,-dir.x); float fr=s/L; float w1=5.2/L*3.1; float ph=pole.x*1.7+pole.y*.9;
    // three waves of different length and speed, growing away from the pole
    float gr=smoothstep(0.,.55,fr)*(.35+.65*fr); float A=L*.085*gr*(.55+.45*str);
    float a1=s*w1-t*5.1+ph+h*.9, a2=s*w1*1.9-t*8.3+ph*1.3-h*1.4, a3=s*w1*.55-t*2.6+ph;
    float o=A*(sin(a1)*.62+sin(a2)*.26+sin(a3)*.5); float dn_=A*(cos(a1)*w1*.62+cos(a2)*w1*1.9*.26+cos(a3)*w1*.55*.5);
    float lift=sin(a3+.9)*A*.35; float drop=s*fr*(1.-str)*(.55+wg*.3); float back=1.-.28*(1.-str)*fr;
    p=pole+vec3(dir.x*s*back+nrm.x*o,h+lift-drop,dir.y*s*back+nrm.y*o); n=normalize(vec3(nrm.x-dir.x*dn_,.25*cos(a2)*gr,nrm.y-dir.y*dn_)); vFl=vec4(fr,h,wg,s); }`,
  fhead: 'varying vec4 vFl; uniform sampler2D uEmb;', frag: 'em=vec3(0.); if(vFl.z>.9){ float e=texture2D(uEmb,clamp(vec2(vFl.w-1.12,vFl.y)/1.05+.5,0.,1.)).r; alb=mix(alb,vec3(.9,.82,.64),e*.95); alb*=1.-.35*(1.-smoothstep(.0,.03,abs(abs(vFl.y)-.6))); }', cut: ghost ? '{ float h=texture2D(uNoise,vFl.xy*vec2(.5,.33)+.2).g; if(h<.3+.28*vFl.x*vFl.x) discard; }' : '',
});

/** Water that has come into the hold. */
export const floodMat = () => (_flood ??= rawMat({
  transparent: true, side: THREE.DoubleSide, depthWrite: false,
  vertexShader: LIGHT_GLSL + 'varying vec3 vW; varying vec3 vO; void main(){ vec3 p=position; float t=uFogP.w; p.y+=sin(t*1.7+p.x*1.3+p.z*.8)*.035+sin(t*2.6-p.z*1.7)*.02; vO=p; vW=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
  fragmentShader: LIGHT_GLSL + /* glsl */ `uniform sampler2D uNoise; varying vec3 vW,vO;
  void main(){ float t=uFogP.w; vec4 a=texture2D(uNoise,vO.xz*.16+vec2(t*.021,t*.013)), b=texture2D(uNoise,vO.zx*.31-vec2(t*.017,-t*.024)); vec3 n=normalize(vec3((a.b-.5)*.5+(b.b-.5)*.4,1.,(a.a-.5)*.5+(b.a-.5)*.4)); vec3 V=normalize(uCam-vW); float f=1.-max(dot(n,V),0.); f*=f;
    vec3 l=uAmbSky*.7+lampsAt(vW,n); vec3 c=mix(vec3(.02,.1,.13),vec3(.06,.27,.28),.3+.6*a.g)*l*1.2; c+=l*f*f*.35; float net=min(a.r,b.r); c+=l*net*net*net*.5; vec3 h=normalize(V+normalize(vec3(.1,1.,.2))); c+=l*pow(max(dot(n,h),0.),90.)*.9; gl_FragColor=vec4(outc(c),.8+.15*f); }`,
})); let _flood: THREE.ShaderMaterial;

/** Jets of water pressing in through a breach. uv.x runs along the jet, uv.y across; uLevel is the height of the water in the hold, where they end. */
export const jetMat = (u: { uLevel: THREE.IUniform<number> }) => rawMat({
  transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: u as never,
  vertexShader: LIGHT_GLSL + 'uniform float uLevel; varying float vH; varying vec2 vU; varying vec3 vW; void main(){ vec3 p=position; float t=uFogP.w; float w=sin(t*9.+uv.x*7.)*.03*uv.x; p.y+=w; p.z+=sin(t*7.+uv.x*5.)*.03*uv.x; vU=uv; vec4 q=instanceMatrix*vec4(p,1.); vH=q.y-uLevel; vW=(modelMatrix*q).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
  fragmentShader: LIGHT_GLSL + /* glsl */ `uniform sampler2D uNoise; varying float vH; varying vec2 vU; varying vec3 vW;
  void main(){ float t=uFogP.w; float a=texture2D(uNoise,vec2(vU.x*.5-t*1.3,vU.y*.35)).g, b=texture2D(uNoise,vec2(vU.x*1.1-t*2.1,vU.y*.7+.3)).g; float body=smoothstep(.34,.62,a*.6+b*.55-vU.x*.16); float al=body*smoothstep(1.,.72,vU.x)*.85*smoothstep(-.05,.16,vH); if(al<.02) discard; vec3 l=uAmbSky*.9+uSunCol*.25+lampsAt(vW,vec3(0.,1.,0.)); gl_FragColor=vec4(outc(mix(vec3(.3,.62,.68),vec3(.95,1.,1.),smoothstep(.5,.72,b))*l),al); }`,
});
