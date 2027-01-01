import * as THREE from 'three';
import { Ext, personMat, Skin } from '../people/skin';

/**
 * What the skin of the Reefborn does beyond that of sailors. Kinds of surface (fourth row of a part, see PartHead.kind):
 * 0 as usual, 1 eye, 3 fin (thin, seen through, glowing at the rim). Everywhere: colours whose third FEEL number is
 * below 0 shimmer, and paint brighter than 1.8 is a light of its own. Long soft things wave by `sway` (info.w).
 */
export interface MerSkin { /** phase and strength of the waves, how brightly the lights burn (0..1.5), pulse along the tail */ uFlow: { value: THREE.Vector4 }; }
export const newFlow = (): MerSkin => ({ uFlow: { value: new THREE.Vector4(0, 1, 1, 0) } });

const VHEAD = /* glsl */ `uniform vec4 uFlow;`;
const VERT = /* glsl */ `
  if(info.w>.5){ float sw=info.w/255.,a=uFlow.x*1.9+position.y*6.5; vec3 w=vec3(sin(a+position.x*5.),.35*sin(a*.7+position.x*9.),cos(a*.83+position.x*7.+position.z*4.)); p+=w*sw*uFlow.y*.058; n=normalize(n+w.zyx*sw*.25*sign(dot(n,n))); }`;
const FHEAD = /* glsl */ `
uniform vec4 uFlow; float fa=1.;
/** How much the lights of the body show: a little by day, more in the deep and at night. */
float lamps(){ return uFlow.z*(.16+1.25*uNight+.55*smoothstep(5.,18.,SEA-vW.y)*(1.-uNight)); }`;
const FRAG = /* glsl */ `
  { float kd=floor(vIn.y+.5),gk=lamps(); vec3 V=normalize(uCam-vW);
  em+=alb*vec3(.5,.74,.72)*gk*(eyeK>.5?.1:.2); /* the marks on their faces light them a little, so that they look kind in the dark */
  if(eyeK>.5){ // light comes back out of their eyes, as it does with seals and cats
    vec2 e=vUv*2.-1.; float r=length(e)*1.96,b=pow(max(dot(gn,V),0.),3.); em+=mix(uPal[int(vSl.y+.5)].rgb,vec3(.25,1.,.85),.45)*smoothstep(1.05,.55,r)*smoothstep(.34,.56,r)*b*(.015+.5*uNight)*uFlow.z; em+=vec3(.5,1.,.9)*smoothstep(.34,.0,r)*b*uNight*.1; }
  else {
    if(kd>2.5){ if(!gl_FrontFacing){ n=-n; gn=-gn; } fa=raw.x; feel.x=.4; if(fa<.02) discard; float back=clamp(-dot(gn,uSunDir),0.,1.); em+=alb*uSunCol*back*.5*exp(-max(SEA-vW.y,0.)*vec3(.068,.027,.021)); // the sun shines through
      vec3 rc=uPal[int(vSl.y+.5)].rgb; float ed=mixW.y*mixW.y*(.35+.65*fa),pu=.75+.25*sin(uFlow.x*1.3-vUv.y*19.+uFlow.w); em+=(rc+.06)*ed*gk*.55*pu+rc*pow(1.-abs(dot(gn,V)),3.)*gk*.3; fa=clamp(fa+.25*pow(1.-abs(dot(gn,V)),2.)+ed*gk*.15,0.,1.); }
    float iri=max(-feel.z,0.); feel.z=max(feel.z,0.);
    if(iri>.01){ // thin layers: the colour slides towards its neighbours as the surface turns away
      float c=max(dot(n,V),0.),h=c*5.2+raw.y*1.7+uFlow.w*.0+vW.y*.35; vec3 s=mix(alb.gbr,alb.brg,.5+.5*sin(h*1.9)); float l=dot(alb,vec3(.3,.5,.2)),k=iri*(.18+.42*(1.-c))*smoothstep(1.9,1.5,raw.y); alb=mix(alb,s*(.55+.65*c)+l*.12,k*(.55+.45*sin(h*3.1+1.))); alb*=1.+.35*iri*pow(1.-c,2.); feel.y=max(feel.y,.42*iri); }
    float li=smoothstep(1.78,1.96,raw.y); if(li>0.&&kd<2.5||li>0.&&kd>2.5){ vec3 lc=mix(vec3(.35,1.,.86),uPal[int(vSl.w+.5)].rgb*1.6,kd<2.5&&uMat[int(vSl.w+.5)].z<-.5?.35:.1); alb=mix(alb,alb*.5+lc*.25,li); em+=lc*li*gk*1.5*(.8+.2*sin(uFlow.x*1.7+vW.y*5.)); }
  } }`;
/** The simple look: no angles to play with, but the lights still burn. */
const FLAT = /* glsl */ `if(raw.y>1.8&&vIn.y<2.5) alb=mix(alb,vec3(.4,.95,.85),.35+.5*uNight); if(vIn.y>2.5){ fa=.72; alb=min(alb*1.7,vec3(.45)); }`;
const ext = (f: MerSkin): Ext => ({ uniforms: f as never, vhead: VHEAD, vert: VERT, fhead: FHEAD, frag: FRAG, flat: FLAT, alpha: 'fa', cut: '#ifdef SHADOW\n if(vIn.y>2.5) discard;\n #endif' });
export const merMat = (bones: THREE.Matrix4[], tint: { value: THREE.Color }, s: Skin, f: MerSkin) => personMat(bones, tint, s, ext(f));
