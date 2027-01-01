import * as THREE from 'three';
import { makeMat } from '../materials';

/**
 * Materials of everything built by people. On top of the usual lighting they know two things:
 *  - `ext.yz`: warm and ghostly lamplight that was painted into the corners (Mesher.bake); it fades in after sunset;
 *  - `ext.w`: surfaces such as window panes that are dark glass by day and glow only at night.
 */
const VHEAD = 'attribute vec4 ext; varying vec4 vE;';
const VERT = /* glsl */ `vE=ext/255.; vE.x=ext.x;
  #ifndef HI
  tint+=(vec3(1.7,.95,.4)*vE.y+vec3(.4,1.4,.8)*vE.z)*uNight; c4.a*=mix(1.,uNight,vE.w);
  #endif
`;
const FRAG = /* glsl */ `
  { alb=max(alb,vec3(0.)); float fl=.93+.07*sin(t*7.3+vW.x*.7+vW.z*.5)*sin(t*3.1+vW.z*.9);
    float dusk=smoothstep(.02,.75,uNight);
    em=alb*max(vC.a,0.)*(1.05+.75*dusk)*fl;
    if(vE.w>.5){ em=alb*(.03+1.5*dusk)*fl; alb=mix(vec3(.045,.075,.085),alb*.4,dusk); gloss=.62*(1.-dusk); }
    em+=alb*(WARM*vE.y+GHOST*vE.z)*(.22+.78*dusk)*fl*ao; }`;
/** Dissolves grain by grain between uFade.x and uFade.y metres from the eye, so nothing pops. */
const CUT = 'float fd=(distance(vW,uCam)-uFade.x)/(uFade.y-uFade.x); if(fd>0.&&fd>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;';
/** Cloth: awnings, washing, flags, leaves and nets. Vertex alpha says how loosely a corner hangs. */
const CLOTH = /* glsl */ `
  { float sw=c4.a; c4.a=0.; vec3 q=wp; vec2 wd=normalize(uWind.xz+vec2(1e-4)); float ph=q.x*1.35+q.z*1.2+q.y*.8; // not along the wind: that would jump when the wind turns
   
    float g=.55+.45*sin(t*.63+q.x*.05+q.z*.04); float w=(.35+uWind.y)*g;
    wp.xz+=wd*sw*(.10+.17*sin(t*2.6-ph)+.07*sin(t*5.3-ph*2.2+q.x))*(.5+w);
    wp.y+=sw*(.05*sin(t*3.3-ph*1.4)+.03*sin(t*6.1-ph*2.+q.z))*(.5+w);
    wn=normalize(wn+vec3(wd.x,0.,wd.y)*sw*.55*cos(t*2.6-ph)); }`;

export interface TownMats { solid: THREE.ShaderMaterial; cloth: THREE.ShaderMaterial; furn: THREE.ShaderMaterial; fine: THREE.ShaderMaterial; water: THREE.ShaderMaterial; furnFade: { value: THREE.Vector2 }; fineFade: { value: THREE.Vector2 }; /** a place that has just been built dissolves into view: 0 nothing .. 1 all */ born: { value: number }; bornSolid: THREE.ShaderMaterial; bornCloth: THREE.ShaderMaterial; }
let T: TownMats | null = null;
export function townMats(): TownMats {
  if (T) return T;
  const base = { vhead: VHEAD, vert: VERT, fhead: 'varying vec4 vE; const vec3 WARM=vec3(.86,.42,.15), GHOST=vec3(.2,.9,.5);', frag: FRAG };
  const furnFade = { value: new THREE.Vector2(150, 185) }, fineFade = { value: new THREE.Vector2(48, 62) };
  const born = { value: 0 }, GRAIN = 'uniform float uBorn;', SIFT = 'if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>uBorn) discard;';
  const fading = (uFade: { value: THREE.Vector2 }) => makeMat('base', { ...base, uniforms: { uFade }, fhead: base.fhead + 'uniform vec2 uFade;', cut: CUT });
  // fountains: alpha 0 is a still pool, 1 falling water
  const water = makeMat('base', { ...base, side: THREE.DoubleSide, gloss: 0.9, trans: 0.4, vert: VERT + 'vE.w=c4.a; c4.a=0.; n.y+=.0001;', frag: /* glsl */ `
    { vec2 u=vE.w>.5?vec2(vW.x*.7+vW.z*.7,vW.y*.45+t*1.1):vW.xz*.34; float e=vE.w>.5?.5:.22; vec2 a=texture2D(uNoise,u+vec2(t*.03,0.)).ba-.5, b=texture2D(uNoise,u*1.7-vec2(0.,t*.045)).ba-.5; n=normalize(n+vec3(a.x+b.x,0.,a.y+b.y)*e);
      float f=texture2D(uNoise,u*1.3+a*.1).r; alb=mix(alb*(.75+.5*f*f),vec3(.95),vE.w*.55*f+.15*vE.w); em=alb*(vec3(1.6,.8,.3)*vE.y)*smoothstep(.02,.75,uNight); }` });
  const cloth = { ...base, side: THREE.DoubleSide, trans: 0.5, wvert: CLOTH, frag: 'alb=max(alb,vec3(0.)); em=alb*(WARM*vE.y+GHOST*vE.z)*smoothstep(.02,.75,uNight);' };
  return (T = {
    water,
    solid: makeMat('base', base), furn: fading(furnFade), fine: fading(fineFade), furnFade, fineFade, born, bornSolid: makeMat('base', { ...base, uniforms: { uBorn: born }, fhead: base.fhead + GRAIN, cut: SIFT }), bornCloth: makeMat('base', { ...cloth, uniforms: { uBorn: born }, fhead: base.fhead + GRAIN, cut: SIFT }),
    cloth: makeMat('base', cloth),
  });
}
