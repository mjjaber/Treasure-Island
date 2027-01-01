import * as THREE from 'three';
import { G, LIGHT_GLSL, rawMat } from './materials';
import { CLOUD_READ_GLSL, CLOUD_U, CloudMap } from './clouds';
import type { Tier } from './quality';
import { clamp, lerp, sat, smooth, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { AURORA_FRAG, AURORA_VERT, auroraGeo, COMET_FRAG, COMET_VERT, STARWHALE_VERT, starWhaleGeo, wonders } from './wonders';

/** Authored light for one moment of the day. Colours are written the way they should look on screen (hex). */
interface Key {
  /** time of day: 0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset */ t: number;
  /** sky overhead, a band above the horizon, the horizon (also the haze), the horizon on the sun's side */ top: number; mid: number; hor: number; sunF: number;
  /** sun (or moon) light and its strength */ sun: number; si: number;
  /** light from the sky and from the ground, and their strength */ ambS: number; ambG: number; ai: number;
  /** sea: deep and shallow */ deep: number; shal: number;
  /** clouds: sunlit side with strength, shaded side with strength */ lit: number; li: number; shade: number; shi: number;
  night: number;
}
const MOONLIGHT = { sun: 0x8fb4ff, lit: 0xa8c0ff, shade: 0x46609e };
const KEYS: Key[] = [
  { t: 0.0, top: 0x0a1744, mid: 0x15316e, hor: 0x2b4f86, sunF: 0x4a6ea4, ...MOONLIGHT, si: 0.42, ambS: 0x4a68a8, ambG: 0x2c3658, ai: 0.64, deep: 0x0a2540, shal: 0x1f6f86, li: 0.5, shi: 0.5, night: 1 },
  { t: 0.165, top: 0x0d1c4c, mid: 0x1d3a78, hor: 0x345a8e, sunF: 0x4f6c9e, ...MOONLIGHT, si: 0.34, ambS: 0x4c6aa8, ambG: 0x2e385a, ai: 0.64, deep: 0x0a2744, shal: 0x207088, li: 0.45, shi: 0.5, night: 1 },
  // the light changes from moon to sun here, so it has no strength and no side
  { t: 0.2015, top: 0x1a2f6c, mid: 0x4a4f94, hor: 0x8a7396, sunF: 0x8a7396, sun: 0xe09090, si: 0.0, ambS: 0x6c74b0, ambG: 0x40405e, ai: 0.74, deep: 0x0c2c4c, shal: 0x287890, lit: 0xd890a8, li: 0.35, shade: 0x5c64a4, shi: 0.5, night: 0.8 },
  { t: 0.238, top: 0x2a5cac, mid: 0xb084b8, hor: 0xf4a894, sunF: 0xffb87c, sun: 0xff9a78, si: 0.5, ambS: 0x8c90c8, ambG: 0x64526a, ai: 0.78, deep: 0x12406a, shal: 0x3a98a0, lit: 0xff9e8e, li: 1.1, shade: 0x8478b4, shi: 0.66, night: 0.35 },
  { t: 0.27, top: 0x2a78c8, mid: 0xdcaaa8, hor: 0xf8be8c, sunF: 0xffb858, sun: 0xffb878, si: 0.95, ambS: 0x9cb0d8, ambG: 0x7e6c68, ai: 0.78, deep: 0x124e78, shal: 0x3eb0ac, lit: 0xffc08c, li: 1.4, shade: 0x8c84c4, shi: 0.72, night: 0.06 },
  { t: 0.33, top: 0x2b8cda, mid: 0x6cc6e4, hor: 0xc8ece6, sunF: 0xfff0c4, sun: 0xffe6bc, si: 1.18, ambS: 0x9ccae8, ambG: 0x8a8468, ai: 0.76, deep: 0x0c567c, shal: 0x42ccbc, lit: 0xfff0d4, li: 1.3, shade: 0x94bcea, shi: 0.86, night: 0 },
  { t: 0.5, top: 0x1c6cd0, mid: 0x4ea8ea, hor: 0xb6e0f2, sunF: 0xe0f2f0, sun: 0xfff3da, si: 1.3, ambS: 0xa0ccf2, ambG: 0x8f8a6e, ai: 0.76, deep: 0x0b5a84, shal: 0x46d4c4, lit: 0xfff8ea, li: 1.3, shade: 0x92bcf2, shi: 0.88, night: 0 },
  { t: 0.62, top: 0x2472cc, mid: 0x64aee0, hor: 0xd2e4e0, sunF: 0xffeabc, sun: 0xffe8be, si: 1.26, ambS: 0xa0c4e6, ambG: 0x94845e, ai: 0.75, deep: 0x0d5478, shal: 0x48c8b4, lit: 0xfff0d2, li: 1.32, shade: 0x98b6e6, shi: 0.86, night: 0 },
  { t: 0.69, top: 0x1c62b8, mid: 0xd0a68c, hor: 0xf6b46a, sunF: 0xffaa34, sun: 0xffc47a, si: 1.2, ambS: 0xa4b0d4, ambG: 0x92745a, ai: 0.76, deep: 0x114c70, shal: 0x4ab6a6, lit: 0xffc06c, li: 1.45, shade: 0x7c7cbc, shi: 0.68, night: 0.02 },
  { t: 0.733, top: 0x2c4ca0, mid: 0xcc6c88, hor: 0xf89052, sunF: 0xffa030, sun: 0xff9648, si: 1.05, ambS: 0x9c8cc0, ambG: 0x80584e, ai: 0.78, deep: 0x17486a, shal: 0x4a9c94, lit: 0xff8c44, li: 1.7, shade: 0x6c58a4, shi: 0.58, night: 0.2 },
  { t: 0.762, top: 0x283c86, mid: 0xa85490, hor: 0xe87c78, sunF: 0xff8c48, sun: 0xff7462, si: 0.5, ambS: 0x8878b8, ambG: 0x5e4862, ai: 0.78, deep: 0x133a60, shal: 0x3c8890, lit: 0xff7864, li: 1.15, shade: 0x5c5098, shi: 0.56, night: 0.5 },
  { t: 0.7985, top: 0x17296a, mid: 0x46418c, hor: 0x7c6496, sunF: 0x7c6496, sun: 0xc08aa8, si: 0.0, ambS: 0x666cb0, ambG: 0x3c3c60, ai: 0.74, deep: 0x0d2c50, shal: 0x287890, lit: 0xb070a4, li: 0.35, shade: 0x4c52a0, shi: 0.52, night: 0.8 },
  { t: 0.845, top: 0x0c1b4c, mid: 0x1b367a, hor: 0x35588e, sunF: 0x4e70a4, ...MOONLIGHT, si: 0.4, ambS: 0x4c6aa8, ambG: 0x2e385a, ai: 0.64, deep: 0x0a2744, shal: 0x207088, li: 0.5, shi: 0.5, night: 1 },
];
KEYS.push({ ...KEYS[0], t: 1 });
/** The sun hands over to the moon when it is this far below the horizon (sine of the angle); both keys above have no light then. */
const SWITCH = -0.3;
/** Clouds and their shadows glide this many metres per second with the wind. */
const DRIFT = 8;
const DAY_LENGTH = 960;
const STORM = { top: new THREE.Color(0.013, 0.022, 0.038), mid: new THREE.Color(0.04, 0.062, 0.085), hor: new THREE.Color(0.105, 0.15, 0.175), lit: new THREE.Color(0.36, 0.44, 0.52), shade: new THREE.Color(0.15, 0.2, 0.27) };

/** 0..1: a soft rain shower passes every quarter of an hour or so, the same for every player. */
export function showerAt(t: number) {
  const P = 840, k = Math.floor(t / P), h = Math.abs(Math.sin(k * 12.9898 + 4.1) * 43758.5453) % 1, c = P * (0.45 + h * 0.35), u = Math.abs(t - k * P - c);
  return (0.3 + 0.25 * ((h * 7.3) % 1)) * (1 - smooth(32, 66, u));
}
/** Sky state that weather and others may read or change. */
export const SKY_U = {
  /** where the sun and the moon really are (G.uSunDir is whichever gives light) */ uSunT: { value: new THREE.Vector3(0, 1, 0) }, uMoonT: { value: new THREE.Vector3(0, 1, 0) },
  /** light for clouds (linear) */ uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uBand: { value: new THREE.Color() },
  /** lightning inside the clouds: direction, strength */ uBolt: { value: new THREE.Vector4(0, 1, 0, 0) },
  /** rainbow strength, mist, moon phase (radians, 0 = full), high cloud amount */ uSkyP: { value: new THREE.Vector4(0, 0, 0, 1) },
  /** how much the light has a side: 0 while the sun hands over to the moon */ uSide: { value: 1 }, /** rain at the camera, 0..1 (set by weather.ts) */ uRain: { value: 0 },
  /** drift of the high clouds (0..1 of their tile) */ uHigh: { value: new THREE.Vector2() },
  /** turns the stars around the pole */ uSpin: { value: new THREE.Matrix3() },
  /** shooting star: head direction and brightness, travel direction and tail length. Northern lights: the two colours (b.w: how strong they are) */ uAurA: { value: new THREE.Vector4(0.1, 0.95, 0.52, 0) }, uAurB: { value: new THREE.Vector4(0.42, 0.26, 0.95, 0) }, /** ring around the sun */ uHalo: { value: 0 }, uMetA: { value: new THREE.Vector4(0, 1, 0, 0) }, uMetB: { value: new THREE.Vector4(1, 0, 0, 0.1) },
};
const U = { ...CLOUD_U, ...SKY_U };
/** Add these uniforms and CLOUDY_SKY_GLSL (after LIGHT_GLSL) to any shader that mirrors the sky. */
export const CLOUDY_SKY_U = U;
/** `cloudySky(direction)`: the sky with its clouds, in two texture reads. Meant for reflections; the dome below draws much more. */
export const CLOUDY_SKY_GLSL = CLOUD_READ_GLSL + /* glsl */ `
uniform vec3 uLit,uShade,uBand; uniform vec4 uBolt,uSkyP,uAurA,uAurB; uniform float uSide;
/** Colour of the clouds k seen in direction v. sp: how close v is to the light, band: weight of the coloured band. */
vec3 cloudTint(vec4 k,vec3 v,float sp,float band){
  vec3 q=k.rgb/max(k.a,.004); float sun=q.r*q.r, sky=q.g*q.g, far=q.b*10.;
  float rim=pow(sp,10.); vec3 c=uLit*sun*(.94+rim*(.5+2.2*(1.-k.a*k.a)))+uShade*sky; // silver lining where thin clouds cross the light
  c+=vec3(.62,.72,1.)*uBolt.w*(.1+1.5*pow(max(dot(v,uBolt.xyz),0.),14.))*(.25+sky);
  vec3 hz=mix(skyAt(vec3(v.x,.05,v.z)),uBand,.25*band); return mix(c,hz,1.-exp(-pow(far*(.17+uSkyP.y*.4),1.6))); }
float bandAt(float up){ return smoothstep(0.,.16,up)*smoothstep(.56,.16,up); }
vec3 cloudySky(vec3 v){ float sp=max(dot(v,uSunDir),0.)*uSide, b=bandAt(v.y); vec3 c=mix(skyAt(v),uBand,b*.78*(1.-.5*sp*sp*sp)); if(uAurB.w>.01){ float s=sin(v.x*7.+v.z*3.+uFogP.w*.11)*sin(v.z*9.-v.x*2.-uFogP.w*.07); c+=mix(uAurA.rgb,uAurB.rgb,smoothstep(.25,.75,v.y))*uAurB.w*smoothstep(.08,.35,v.y)*smoothstep(1.,.45,v.y)*(.12+.3*s*s); } vec4 k=cloudsAt(v); return mix(c,cloudTint(k,v,sp,b),smoothstep(.02,.88,k.a)); }
`;

const MOON_R = 0.062;
const DOME_FRAG = LIGHT_GLSL + CLOUDY_SKY_GLSL + /* glsl */ `
uniform sampler2D uLayout; uniform vec3 uSunT,uMoonT; uniform vec4 uMetA,uMetB; uniform vec2 uHigh; uniform mat3 uSpin; uniform float uHalo; varying vec3 vD;
float crater(vec2 q,vec2 c,float r){ float d=length(q-c)/r; return smoothstep(1.,.82,d)*-.24+smoothstep(.25,0.,abs(d-1.05))*.14; }
/** The moon's face: q runs -1..1 over the disc. */
vec3 moonFace(vec2 q,float r2){
  vec3 n=vec3(q,sqrt(max(1.-r2,0.))); vec2 w=q*(1.-.18*n.z);
  float sea=smoothstep(.42,.62,textureLod(uLayout,w*.055+vec2(.31,.64),0.).b); float a=.92-.42*sea;
  a+=crater(w,vec2(.34,-.42),.2)+crater(w,vec2(-.45,-.3),.13)+crater(w,vec2(-.12,.52),.16)+crater(w,vec2(.5,.28),.11)+crater(w,vec2(.06,-.12),.09)+crater(w,vec2(-.55,.22),.08)+crater(w,vec2(.12,-.74),.1);
  vec3 L=vec3(sin(uSkyP.z),-.12,cos(uSkyP.z)); float d=dot(n,L); float lit=smoothstep(-.05,.5,d);
  return vec3(1.,.95,.83)*a*(lit*1.05)+vec3(.05,.075,.13)*a; }
void main(){
  vec3 v=normalize(vD);
  if(uFogP.z>.5){ gl_FragColor=vec4(outc(mix(uFogCol,uFogSun,clamp(v.y*.5+.5,0.,1.))),1.); return; }
  float up=max(v.y,0.), sp=max(dot(v,uSunDir),0.)*uSide;
  // air: the shared gradient (so haze on the sea matches it) plus a coloured band higher up
  vec3 c=skyAt(v); float band=bandAt(up); c=mix(c,uBand,band*.78*(1.-.5*sp*sp*sp));
  float away=1.; // what of the sky behind is still visible
  #ifdef HI
  if(uNight>.3){ // milky way: a soft band with dark lanes
    vec3 g=uSpin*v; float y=g.y*2.6; float b=exp(-y*y*2.2); if(b>.02){ vec2 u=g.xz*.5+g.y*vec2(.3,.2); float n=texture2D(uLayout,u*.62).b, m=texture2D(uLayout,u*.55+.4).a; float lane=smoothstep(.34,.62,n+abs(y)*.35); c+=(vec3(.34,.42,.72)*b*(.35+.9*m)*(.25+.75*lane)+vec3(.5,.3,.42)*b*b*n*.35)*.17*(uNight-.3)/.7*smoothstep(.02,.35,up); } }
  #endif
  // moon
  vec3 mq=v-uMoonT; float md=dot(mq,mq)/${(MOON_R * MOON_R).toFixed(6)}; float mv=smoothstep(-.06,.05,uMoonT.y);
  if(md<1.1&&dot(v,uMoonT)>0.){ vec3 X=normalize(cross(vec3(0.,1.,0.),uMoonT)),Y=cross(uMoonT,X); vec2 q=vec2(dot(mq,X),dot(mq,Y))/${MOON_R.toFixed(4)}; float e=smoothstep(1.03,.95,md); c=mix(c,c*.25+moonFace(q,md)*mix(.55,1.,uNight),e*mv*(.35+.65*uNight)); }
  // sun
  float st=dot(v,uSunT), ss=max(st,0.); float sv=smoothstep(-.09,-.01,uSunT.y); c+=vec3(1.,.86,.62)*smoothstep(.99915,.99955,st)*14.*sv;
  #ifdef HI
  // high ice clouds, lit by whatever shines
  if(up>.02){ vec2 u=v.xz/(up+.16)*.2; float k=texture2D(uLayout,u*vec2(.55,.8)+uHigh).g;
    #ifdef SOFT
    k=max(k,texture2D(uLayout,vec2(u.x+u.y,u.y-u.x)*vec2(.5,.9)+uHigh*2.+.3).g*.8);
    #endif
    k*=smoothstep(.02,.2,up)*uSkyP.w; c=mix(c,uLit*(.62+.9*sp*sp*sp*sp)+uShade*.3,clamp(k*.55,0.,.7)); }
  if(uHalo>.01&&st>.8){ float an=acos(min(st,1.))*57.2958, r=an-22.; vec3 h=exp(-pow((vec3(r)+vec3(.55,0.,-.6))/.8,vec3(2.)))+.1*exp(-max(r,0.)*.25)*step(0.,r); vec3 sd=normalize(cross(vec3(0.,1.,0.),uSunT)); float dog=pow(max(1.-abs(v.y-uSunT.y)*9.,0.),3.)*abs(dot(v-uSunT*st,sd))*2.6; c+=h*(.5+5.*dog)*vec3(1.,.93,.84)*uHalo*.32; }
  // shooting star
  if(uMetA.w>.001){ vec3 d=v-uMetA.xyz; float a=dot(d,uMetB.xyz); vec3 o=d-a*uMetB.xyz; float w=.0016*(1.+smoothstep(0.,-uMetB.w,a)*-.7); c+=vec3(.8,.92,1.)*uMetA.w*exp(-dot(o,o)/(w*w))*smoothstep(-uMetB.w,0.,a)*smoothstep(.003,0.,a)*5.; }
  #endif
  // cumulus
  float glow=pow(ss,420.)*1.1+pow(ss,60.)*.27+pow(ss,9.)*.04;
  if(v.y>-.026){
    vec4 k=cloudsAt(v); float a=smoothstep(.02,.88,k.a); if(a>.003){
      vec3 cc=cloudTint(k,v,sp,band);
      a*=smoothstep(-.026,.012,v.y); c=mix(c,cc,a); away=1.-a; } }
  // mist lies low over the sea
  float mist=min(uSkyP.y*2.4,1.)*exp(-up*6.5); c=mix(c,skyAt(vec3(v.x,0.,v.z)),mist); away*=1.-mist*.6;
  c+=uFogSun*glow*sv*(.28+.72*away)*(1.+.6*smoothstep(.3,0.,uSunT.y));
  { float m=max(dot(v,uMoonT),0.); c+=vec3(.36,.5,.9)*(pow(m,180.)*.30+pow(m,18.)*.075)*mv*uNight*(.4+.6*away)*(.55+.45*cos(uSkyP.z)); }
  // rainbow: opposite the sun, red outside
  if(uSkyP.x>.004){ float an=acos(clamp(-st,-1.,1.))*57.2958; float t=(an-40.2)/2.5; vec3 b=max(1.-pow(abs(vec3(t)-vec3(.86,.5,.16))*2.5,vec3(2.)),0.); float t2=(53.5-an)/3.4; vec3 b2=max(1.-pow(abs(vec3(t2)-vec3(.86,.5,.16))*2.4,vec3(2.)),0.); c+=(b*vec3(1.,.8,1.1)+b2*.22+.07*smoothstep(41.,34.,an))*uSkyP.x*smoothstep(-.01,.12,v.y)*(uFogSun*.5+.2); }
  gl_FragColor=vec4(outc(c),1.);
}`;

/** Sky, clouds, sun, moon and stars, and the light they give to everything else. */
export class Sky {
  group = new THREE.Group(); dome: THREE.Mesh; stars: THREE.Points; aurora: THREE.Mesh; comet: THREE.Mesh; whale: THREE.Points; map = new CloudMap(); night = 0; sunUp = 1; /** how much northern light there is here, 0..1 */ lights = 0; /** a story wants at least this much */ want = 0;
  private tier = 2; private last = { t: -1, day: 0, storm: 0, x: 0, z: 0 }; private drift = { x: 0, z: 0 }; private high = { x: 0, z: 0 }; private wet = 0;
  private mood = { cover: 1, lid: 0, light: G.uSunDir.value }; private at = { x: 0, z: 0, t: 0, dt: 0 };
  constructor() {
    const g = new THREE.SphereGeometry(2300, 32, 24);
    // drawn after the solid world, at the far plane: only sky that is really visible costs anything
    this.dome = new THREE.Mesh(g, rawMat({ uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: DOME_FRAG }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 90;
    this.stars = new THREE.Points(starGeo(1500), rawMat({ uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: STAR_VERT, fragmentShader: 'varying vec4 vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); float k=exp(-d*5.)*(1.-d*.3); gl_FragColor=vec4(vA.rgb*max(k,0.)*vA.a,1.); }' }));
    this.stars.frustumCulled = false; this.stars.renderOrder = -9;
    this.aurora = new THREE.Mesh(auroraGeo(), rawMat({ uniforms: { ...U, uAur: { value: 0 } } as never, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: LIGHT_GLSL + CLOUD_READ_GLSL + AURORA_VERT, fragmentShader: LIGHT_GLSL + AURORA_FRAG }));
    this.aurora.frustumCulled = false; this.aurora.renderOrder = -8; this.aurora.visible = false;
    this.comet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), rawMat({ uniforms: { ...U, uCom: { value: new THREE.Vector4(0, 1, 0, 0) } } as never, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: LIGHT_GLSL + CLOUD_READ_GLSL + COMET_VERT, fragmentShader: LIGHT_GLSL + COMET_FRAG }));
    this.whale = new THREE.Points(starWhaleGeo(), rawMat({ uniforms: { ...U, uPx: { value: 1 }, uSwim: { value: new THREE.Vector4(0, 0, 0, 0) } } as never, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: LIGHT_GLSL + CLOUD_READ_GLSL + STARWHALE_VERT, fragmentShader: 'varying vec4 vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); gl_FragColor=vec4(vA.rgb*exp(-d*4.)*(1.-d*.3)*vA.a,1.); }' }));
    for (const o of [this.comet, this.whale]) { o.frustumCulled = false; o.renderOrder = -8; o.visible = false; }
    this.group.add(this.dome, this.stars, this.aurora, this.comet, this.whale);
  }
  setTier(tier: number, _T: Tier, r: THREE.WebGLRenderer) { this.tier = tier; this.map.setTier(tier, r); this.stars.geometry.setDrawRange(0, [420, 800, 1200, 1500][tier]); }
  /** Paint this frame's share of the clouds. Call before the scene is drawn. */
  prepare(r: THREE.WebGLRenderer) { const a = this.at; this.map.update(r, a.x, a.z, a.t, a.dt, this.mood); }

  update(cam: THREE.Vector3, day: number, t: number, storm: number, fog: number, under: boolean, depth: number) {
    day = ((day % 1) + 1) % 1; const shower = showerAt(t), L = this.last, far = Math.hypot(cam.x - L.x, cam.z - L.z) > 80, turned = Math.abs(day - L.day);
    if (L.t >= 0 && far) { this.drift.x += cam.x - L.x; this.drift.z += cam.z - L.z; } // washed ashore somewhere else: the sky comes along, nothing to repaint
    const dt = this.glide(t); if ((turned > 0.01 && turned < 0.99) || Math.abs(storm - L.storm) > (far ? 2 : 0.3)) this.map.fresh = true; Object.assign(L, { t, day, storm, x: cam.x, z: cam.z });
    this.light(day, storm, shower);
    const up = this.sunUp;
    // haze, cloud shadows, water
    G.uFogP.value.set(lerp(0.00072, 0.0042, Math.max(storm * 0.6, fog, shower * 0.3)), 0.5 * (1 - this.night) * (1 - storm) * smooth(0.02, 0.3, up), under ? 1 : 0, t % 3600);
    if (under) this.water(depth);
    // rain leaves the air wet for a while: with the sun out and not too high that makes a rainbow
    const rain = Math.max(storm, shower * 2); this.wet = rain > this.wet ? Math.min(rain, this.wet + dt * 0.2) : Math.max(rain, this.wet - dt * 0.011);
    const P = SKY_U.uSkyP.value; P.x = sat(this.wet * 1.3) * (1 - storm) * smooth(0.05, 0.16, up) * smooth(0.68, 0.52, up) * 0.34; P.y = Math.max(fog * 0.5, storm * 0.12); P.w = (1 - storm) * (0.55 + 0.45 * Math.sin(t * 0.0031 + 1.2));
    // each night has its own moon, from crescent to full; it is never quite dark
    const nightNo = Math.floor(t / DAY_LENGTH - ((day + 0.5) % 1) + 1), ph = [0.55, 0.2, -0.35, -0.85, -1.35, -1.9, 1.95, 1.45, 0.95]; P.z = ph[((nightNo % 9) + 9) % 9];
    this.nightSky(t, day, nightNo, storm, under, cam);
    this.mood.cover = (1.02 + 0.16 * Math.sin(t * 0.0047 + 0.6)) * (1 - 0.3 * smooth(0.5, 1, this.night)) /* clear nights: there is something to see */ + shower * 0.5; this.mood.lid = clamp(storm + shower * 0.35, 0, 1);
    Object.assign(this.at, { x: cam.x - this.drift.x, z: cam.z - this.drift.z, t, dt });
    this.group.position.copy(cam);
  }

  /** Move the clouds with the wind. Adds up small steps, so a turning wind bends their path instead of throwing them about. Returns the seconds passed. */
  private glide(t: number) {
    const D = this.drift, H = this.high; let dt = t - this.last.t;
    if (this.last.t < 0 || dt < -1 || dt > 20) {
      // work out the whole path since the start, the way the wind turned (see Sim.weather), so that every player sees the same sky
      const w = Math.atan2(-G.uWind.value.x, -G.uWind.value.z), turn = (s: number) => -0.818 * Math.cos(s * 0.011) - 0.243 * Math.cos(s * 0.037), c = w - turn(t), n = Math.ceil(t / 5) || 1, h = t / n; D.x = D.z = 0;
      for (let i = 0; i < n; i++) { const a = c + turn((i + 0.5) * h); D.x -= Math.sin(a) * h * DRIFT; D.z -= Math.cos(a) * h * DRIFT; }
      dt = 0.016; this.map.fresh = true;
    } else { D.x += G.uWind.value.x * dt * DRIFT; D.z += G.uWind.value.z * dt * DRIFT; }
    H.x = -D.x * 0.000016; H.z = -D.z * 0.000016; // wrap where the shadow pattern (cloudLit) repeats
    const wrap = (v: number) => v % (10 / 0.00115);
    G.uCloud.value.set(wrap(D.x), wrap(D.z), 0.45, 0); SKY_U.uHigh.value.set(H.x % 1, H.z % 1); return Math.max(0, dt);
  }

  /** Blend the authored keys, darken for storms and point the light. */
  private light(day: number, storm: number, shower: number) {
    let i = 0; while (KEYS[i + 1].t < day) i++; const a = KEYS[i], b = KEYS[i + 1], f = smooth(0, 1, (day - a.t) / (b.t - a.t)), S = SKY_U, mix = (k: 'si' | 'ai' | 'li' | 'shi' | 'night') => lerp(a[k], b[k], f);
    const night = (this.night = G.uNight.value = mix('night')), dim = (1 - storm * 0.88) * (1 - shower * 0.5), si = mix('si') * dim * 1.12, ai = mix('ai') * (1 + storm * 0.12);
    mixHex(G.uSkyTop.value, a.top, b.top, f); mixHex(S.uBand.value, a.mid, b.mid, f); mixHex(G.uFogCol.value, a.hor, b.hor, f); mixHex(G.uFogSun.value, a.sunF, b.sunF, f);
    mixHex(G.uSunCol.value, a.sun, b.sun, f, si); mixHex(G.uAmbSky.value, a.ambS, b.ambS, f, ai); mixHex(G.uAmbGnd.value, a.ambG, b.ambG, f, ai * 0.9);
    mixHex(G.uDeep.value, a.deep, b.deep, f); mixHex(G.uShallow.value, a.shal, b.shal, f);
    mixHex(S.uLit.value, a.lit, b.lit, f, mix('li')); mixHex(S.uShade.value, a.shade, b.shade, f, mix('shi'));
    const grey = Math.max(storm * 0.92, shower * 0.5); if (grey > 0) {
      const L = lerp(1, 0.3, night) * lerp(1, 2.2, 1 - Math.min(1, storm * 1.4)), to = (c: THREE.Color, s: THREE.Color, k = 1) => c.lerp(A.copy(s).multiplyScalar(L * k), grey);
      to(G.uSkyTop.value, STORM.top); to(S.uBand.value, STORM.mid); to(G.uFogCol.value, STORM.hor); to(G.uFogSun.value, STORM.hor, 1.15); to(S.uLit.value, STORM.lit); to(S.uShade.value, STORM.shade);
      G.uDeep.value.multiplyScalar(1 - storm * 0.45); G.uShallow.value.lerp(A.setRGB(0.05, 0.2, 0.2).multiplyScalar(L), storm * 0.5);
    }
    const sunA = (day - 0.25) * TAU, x = Math.cos(sunA), y = Math.sin(sunA); this.sunUp = y; S.uSunT.value.set(x, y * 0.9, 0.42).normalize(); S.uMoonT.value.set(-x, -y * 0.9, 0.42).normalize();
    S.uSide.value = smooth(0, 0.14, Math.abs(y - SWITCH)); const k = y < SWITCH ? -1 : 1; G.uSunDir.value.set(x * k, Math.max(y * k, 0.045) * 0.9, 0.42).normalize();
  }
  /** Under water the haze is the colour of the sea. */
  private water(depth: number) {
    const k = Math.exp(-depth * 0.05), l = lerp(1, 0.36, this.night); G.uFogP.value.x = 0.024 + 0.01 * (1 - k);
    G.uFogCol.value.setRGB((0.015 * l) ** 2, ((0.085 + 0.215 * k) * l) ** 2, ((0.21 + 0.33 * k) * l) ** 2); G.uFogSun.value.setRGB(((0.03 + 0.26 * k) * l) ** 2, ((0.2 + 0.58 * k) * l) ** 2, ((0.36 + 0.5 * k) * l) ** 2);
  }
  /** Stars, shooting stars and northern lights. */
  private nightSky(t: number, day: number, nightNo: number, storm: number, under: boolean, cam: THREE.Vector3) {
    const n = this.night, W0 = wonders(cam.x, cam.z, nightNo), S = SKY_U; this.stars.visible = n > 0.25 && storm < 0.95 && !under; (this.stars.material as THREE.ShaderMaterial).uniforms.uPx.value = Math.max(this.px, 1);
    // the sky turns once a day around a pole low in the north
    E4.makeRotationAxis(POLE, day * TAU); S.uSpin.value.setFromMatrix4(E4);
    const P = W0.rain > 0.35 ? 1.7 : 26, k = Math.floor(t / P), r = new Rng(k * 7919 + 13), born = P < 9 ? 0.05 : r.range(2, P - 3), life = r.range(0.7, 1.3), u = (t - k * P - born) / life; S.uMetA.value.w = 0;
    if (n > 0.6 && storm < 0.3 && u > 0 && u < 1 && r.chance(0.75)) { const a = r.range(0, TAU), e = r.range(0.35, 0.95); V.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); const s = r.chance(0.5) ? 1 : -1; W.set(-Math.sin(a) * s, -r.range(0.35, 0.8), Math.cos(a) * s).normalize(); V.addScaledVector(W, u * r.range(0.35, 0.6)).normalize(); W.addScaledVector(V, -W.dot(V)).normalize(); S.uMetA.value.set(V.x, V.y, V.z, Math.sin(u * Math.PI) * (n - 0.6) * 2.5); S.uMetB.value.set(W.x, W.y, W.z, 0.16 + 0.1 * u); }
    const dark = smooth(0.82, 1, n) * (1 - storm), un = (o: THREE.Mesh | THREE.Points) => (o.material as THREE.ShaderMaterial).uniforms, a = (this.lights = Math.max(W0.lights, this.want) * dark) * (0.72 + 0.28 * Math.sin(t * 0.021)); this.aurora.visible = a > 0.01 && !under; un(this.aurora).uAur.value = a; this.aurora.geometry.setDrawRange(0, this.aurora.geometry.index!.count * (this.tier === 0 ? 1 / 3 : a > 0.42 ? 1 : 0.5));
    S.uAurA.value.set(W0.a[0], W0.a[1], W0.a[2], 0); S.uAurB.value.set(W0.b[0], W0.b[1], W0.b[2], under ? 0 : a); if (a > 0.01) { G.uAmbSky.value.r += W0.a[0] * a * 0.05; G.uAmbSky.value.g += W0.a[1] * a * 0.05; G.uAmbSky.value.b += W0.a[2] * a * 0.05; }
    // a comet stands in the west for a whole night
    const cm = W0.comet * dark; this.comet.visible = cm > 0.01 && !under; const ca = 2.5 + (nightNo % 3) * 0.5 + day * 0.4; un(this.comet).uCom.value.set(Math.cos(ca) * 0.84, 0.44 + 0.08 * Math.sin(nightNo), Math.sin(ca) * 0.84, cm);
    // and some nights the oldest whale of all comes up to breathe
    const wh = W0.whale * dark; this.whale.visible = wh > 0.01 && !under; un(this.whale).uSwim.value.set((t * 0.0042 + nightNo * 1.3) % TAU, 0.62 + 0.13 * Math.sin(t * 0.017), t % 3600, wh); un(this.whale).uPx.value = Math.max(this.px, 1);
    S.uHalo.value = under || this.tier < 1 ? 0 : W0.halo * (1 - n) * (1 - storm) * smooth(0.12, 0.4, this.sunUp);
  }
  /** Device pixels per CSS pixel, set by the view. */
  px = 1;
}
const A = new THREE.Color(), B = new THREE.Color(), V = new THREE.Vector3(), W = new THREE.Vector3(), E4 = new THREE.Matrix4(), POLE = new THREE.Vector3(0.15, 0.55, -0.82).normalize();
/** Mix two screen colours and turn the result into linear light. */
function mixHex(out: THREE.Color, a: number, b: number, t: number, k = 1) {
  const ch = (h: number, s: number) => ((h >> s) & 255) / 255; A.setRGB(ch(a, 16), ch(a, 8), ch(a, 0)); B.setRGB(ch(b, 16), ch(b, 8), ch(b, 0)); A.lerp(B, t); return out.setRGB(A.r * A.r * k, A.g * A.g * k, A.b * A.b * k);
}

const STAR_VERT = LIGHT_GLSL + CLOUD_READ_GLSL + /* glsl */ `
attribute vec4 look; attribute vec3 tint; uniform float uPx; uniform mat3 uSpin; uniform vec3 uMoonT; varying vec4 vA;
void main(){ vec3 d=position*uSpin; // the inverse turn: a star stays at its place in the spinning sky
  // twinkle with whole periods per hour, because the clock wraps there
  float w=6.2831853/3600.*uFogP.w; float tw=.72+.2*sin(w*floor(look.y*1900.+500.)+look.z*40.)+.16*sin(w*floor(look.z*3100.+900.)+look.y*70.); tw=mix(tw,1.,clamp(d.y*.6,0.,.6));
  float a=smoothstep(.35,.95,uNight)*smoothstep(.0,.2,d.y)*(1.-smoothstep(.02,.6,texture2D(uKeyB,footToMap(cloudFoot(d)+uKeyO.zw)).a)); a*=smoothstep(${(MOON_R * 0.95).toFixed(4)},${(MOON_R * 2.2).toFixed(4)},length(d-uMoonT));
  vA=vec4(tint,a*tw*look.w); gl_Position=a<.01?vec4(2.,2.,2.,1.):(projectionMatrix*viewMatrix*modelMatrix*vec4(d*2200.,1.)).xyww; gl_PointSize=uPx*look.x; }`;
/** Many faint stars, a few bright ones, more of them along the milky way. look: size, two random numbers, brightness. */
function starGeo(n: number) {
  const r = new Rng(4021), pos: number[] = [], look: number[] = [], tint: number[] = [], T = [[0.72, 0.84, 1], [0.9, 0.95, 1], [1, 1, 1], [1, 0.93, 0.78], [1, 0.8, 0.6]];
  for (let i = 0; i < n; i++) {
    const a = r.range(0, TAU), band = r.chance(0.42), y = band ? (r.next() + r.next() + r.next() - 1.5) * 0.34 : r.range(-1, 1), q = Math.sqrt(Math.max(0, 1 - y * y)); pos.push(Math.cos(a) * q, y, Math.sin(a) * q);
    const m = Math.pow(r.next(), 7), c = T[Math.min(4, Math.floor(r.next() * 5))]; look.push(2.6 + m * 5.5, r.next(), r.next(), 0.45 + 0.7 * r.next() + m * 2.6); tint.push(...c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('look', new THREE.Float32BufferAttribute(look, 4)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); return g;
}
