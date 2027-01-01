import * as THREE from 'three';
import { Rng } from '../core/rng';
import { clamp, hyp, smooth, TAU } from '../core/math';
import { islands } from '../world/world';

/** What the night sky does where you are. Every night has its own wonder; some parts of the sea have one of their own every night. */
export interface Wonders { /** northern lights, 0..1, and their two colours */ lights: number; a: [number, number, number]; b: [number, number, number]; /** star rain */ rain: number; comet: number; /** the whale of stars */ whale: number; /** ring around the sun, by day */ halo: number; }
type RGB = [number, number, number];
const GREEN: [RGB, RGB] = [[0.1, 0.95, 0.52], [0.42, 0.26, 0.95]];
/** Islands with a light of their own: name, how far it reaches, colours. */
const OWN: [string, number, RGB, RGB][] = [['Shatterglass', 420, [0.1, 0.85, 1], [1, 0.25, 0.85]], ['Mothwing Atoll', 330, [1, 0.45, 0.62], [1, 0.8, 0.35]], ['Candlewood', 260, [1, 0.62, 0.2], [0.95, 0.25, 0.4]], ['The Ninth Lamp', 380, [0.35, 0.75, 1], [1, 0.9, 0.55]]];
const RAIN: [string, number][] = [['Hushwater', 420], ['Pearl Nape', 300]], WHALE: [string, number][] = [['Marrow Beach', 420], ['Thornback', 260]];
const W: Wonders = { lights: 0, a: [...GREEN[0]], b: [...GREEN[1]], rain: 0, comet: 0, whale: 0, halo: 0 };
/** One object, reused. Night numbers count from the start of the voyage. */
export function wonders(x: number, z: number, night: number): Wonders {
  const k = ((night % 6) + 6) % 6, near = (n: string, r: number) => { const i = islands.find((q) => q.name === n); return i ? smooth(r, r * 0.5, hyp(i.x - x, i.z - z)) : 0; };
  let north = smooth(-180, -560, z), best = 0; for (let j = 0; j < 3; j++) { W.a[j] = GREEN[0][j]; W.b[j] = GREEN[1][j]; }
  for (const [n, r, a, b] of OWN) { const w = near(n, r); if (w <= 0) continue; best = Math.max(best, w); for (let j = 0; j < 3; j++) { W.a[j] += (a[j] - W.a[j]) * w; W.b[j] += (b[j] - W.b[j]) * w; } }
  W.lights = clamp(Math.max(north, best, k === 1 ? 0.62 : k === 4 ? 0.4 : 0), 0, 1); W.rain = Math.max(k === 3 ? 1 : 0, ...RAIN.map(([n, r]) => near(n, r))); W.comet = k === 2 || k === 5 ? 1 : 0; W.whale = Math.max(k === 0 || k === 3 ? 1 : 0, ...WHALE.map(([n, r]) => near(n, r))); W.halo = k % 2 ? 0.9 : 0; return W;
}

const CURTAINS = 6;
/** Curtains of light, the first ones in the north, the others overhead and behind. position: along 0..1, height 0..1, which curtain. */
export function auroraGeo() {
  const p: number[] = [], ix: number[] = [], N = 72; for (let c = 0; c < CURTAINS; c++) for (let i = 0; i <= N; i++) for (let j = 0; j < 2; j++) p.push(i / N, j, c); for (let c = 0; c < CURTAINS; c++) for (let i = 0; i < N; i++) { const a = (c * (N + 1) + i) * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
export const AURORA_VERT = /* glsl */ `
varying vec3 vP; varying float vK;
void main(){ float c=position.z, x=position.x, w=6.2831853/3600.*uFogP.w; vP=position; vec3 d;
  float wv=.16*sin(x*9.+c*2.+w*36.)+.08*sin(x*23.-w*61.+c)+.035*sin(x*51.+w*90.);
  if(c<2.5){ float a=(x-.5)*(1.7+c*.3)-1.5708+c*.35-.2; float r=1.+c*.22+wv; float y=.2+c*.07+.05*sin(x*7.+w*29.+c*3.)+position.y*(.56+.16*sin(x*13.+c*5.-w*44.)); d=vec3(cos(a)*r,y,sin(a)*r); }
  else { float q=c-3.; // rivers of light that run across the top of the sky
    float u=(x-.5)*5.2, s=(q-1.)*.85+.55*sin(x*5.+q*2.1+w*25.)+wv*1.6; vec3 f=vec3(u,1.15,s-.15); d=normalize(f)+vec3(.05*q-.05,1.,-.25)*position.y*(.42+.14*sin(x*11.+q*4.-w*38.)); d.y=max(d.y,.03); }
  d=normalize(d); vK=(1.-texture2D(uKeyB,footToMap(cloudFoot(d)+uKeyO.zw)).a)*smoothstep(.02,.2,d.y); gl_Position=(projectionMatrix*viewMatrix*modelMatrix*vec4(d*2100.,1.)).xyww; }`;
export const AURORA_FRAG = /* glsl */ `
uniform sampler2D uLayout; uniform float uAur; uniform vec4 uAurA,uAurB; varying vec3 vP; varying float vK;
void main(){ float w=uFogP.w/3600.; float ray=texture2D(uLayout,vec2(vP.x*.9+vP.z*.37+w*3.,vP.z*.3+.1+w*2.)).a, broad=texture2D(uLayout,vec2(vP.x*.22-w*4.,vP.z*.41+.6)).b;
  float h=vP.y, k=smoothstep(0.,.07,h)*exp(-h*(2.2+2.5*ray))*smoothstep(1.,.7,h); k*=.25+1.5*smoothstep(.34,.72,ray); k*=smoothstep(.28-.16*uAur,.66-.2*uAur,broad)*smoothstep(0.,.14,vP.x)*smoothstep(1.,.86,vP.x);
  vec3 c=mix(uAurA.rgb,uAurB.rgb,smoothstep(.1,.62,h)); c=mix(c,vec3(.95,.3,.6),smoothstep(.09,.0,h)*.35); float far=vP.z<2.5?.66-.12*vP.z:.62*smoothstep(.42,.75,uAur); gl_FragColor=vec4(c*k*uAur*vK*far*1.5,1.); }`;

/** A comet: a small hard head, a straight blue tail and a wide curved one. uCom: where it stands, how bright. */
export const COMET_VERT = /* glsl */ `
uniform vec4 uCom; varying vec2 vQ; varying float vK;
void main(){ vec3 d=normalize(uCom.xyz), r=normalize(cross(vec3(0.,1.,0.),d)), u=cross(d,r); vec3 t=normalize(u*.72+r*.55), s=cross(d,t); float x=position.x, y=position.y*.5+.5; vQ=vec2(x,y); vec3 p=normalize(d+t*(y*.95-.12)+s*x*.26); vK=1.-.85*texture2D(uKeyB,footToMap(cloudFoot(p)+uKeyO.zw)).a; gl_Position=(projectionMatrix*viewMatrix*modelMatrix*vec4(p*2100.,1.)).xyww; }`;
export const COMET_FRAG = /* glsl */ `
uniform vec4 uCom; uniform sampler2D uLayout; varying vec2 vQ; varying float vK;
void main(){ float y=(vQ.y-.1263)*1.25, x=vQ.x*1.3; float n=texture2D(uLayout,vec2(x*.35+.2,y*.9-uFogP.w*.0011)).a; float t=max(y,0.);
  float b=exp(-pow(x/(.025+.1*t),2.))*exp(-t*2.6)*step(0.,y); float cx=x-.9*t*t, w=.05+.42*t; float dust=exp(-pow(cx/w,2.))*exp(-t*2.3)*(.45+.9*n)*step(0.,y); vec2 h=vec2(vQ.x*.26,vQ.y*.95-.12); float l=dot(h,h); float head=exp(-l*26000.)*3.+exp(-l*2600.)*.9+exp(-l*420.)*.25;
  gl_FragColor=vec4((vec3(.45,.75,1.)*b*.95+vec3(1.,.86,.62)*dust*.7+vec3(.85,1.,.96)*head)*uCom.w*vK*smoothstep(1.,.6,vQ.y)*smoothstep(1.,.7,abs(x)),1.); }`;

/** A whale drawn in stars. position: along the body (-1 tail .. 1 nose), up, sideways; look: size, two numbers of its own. */
export function starWhaleGeo() {
  const r = new Rng(77), P: number[] = [], L: number[] = []; const put = (x: number, y: number, z: number, s: number) => { P.push(x, y, z); L.push(s, r.next(), r.next(), 1); };
  const top = (x: number) => 0.2 * Math.sqrt(Math.max(0, 1 - ((x - 0.25) / 0.78) ** 2)) * (x < 0.25 ? 1 - 0.55 * smooth(0.25, -0.6, x) : 1), low = (x: number) => -0.17 * Math.sqrt(Math.max(0, 1 - ((x - 0.3) / 0.72) ** 2)) * (x < 0.3 ? 1 - 0.7 * smooth(0.3, -0.5, x) : 1);
  for (let i = 0; i < 90; i++) { const x = -0.5 + 1.48 * r.next(); put(x, top(x), 0, r.range(2, 4)); put(x, low(x), 0, r.range(2, 3.6)); } for (let i = 0; i < 190; i++) { const x = -0.45 + 1.4 * r.next(), k = r.next(); put(x, low(x) + (top(x) - low(x)) * k, r.range(-0.12, 0.12), r.range(1.2, 2.4)); }
  for (let i = 0; i < 46; i++) { const q = i / 45, s = i % 2 ? 1 : -1; put(-0.52 - 0.34 * q ** 0.8, 0.02 + s * (0.02 + 0.2 * q ** 1.3), 0, r.range(2, 3.8)); put(-0.86 + 0.2 * (1 - q), s * 0.22 * q, 0, r.range(1.6, 3)); } // flukes
  for (let i = 0; i < 44; i++) { const q = i / 43; put(0.42 - 0.34 * q - 0.05 * Math.sin(q * 3), -0.12 - 0.3 * q, 0.1 + 0.16 * q, r.range(1.8, 3.4)); } // flipper
  for (let i = 0; i < 24; i++) { const q = i / 23; put(0.98 - 0.52 * q, -0.045 - 0.03 * Math.sin(q * 3), 0.02, r.range(1.4, 2.2)); } put(0.66, 0.0, 0.05, 8); for (const [x, s] of [[1.02, 6], [-0.5, 6], [-0.86, 7], [0.1, 6.5], [0.42, 6]]) put(x, x === 0.1 ? 0.19 : x === 0.42 ? -0.15 : 0.01, 0, s);
  for (let i = 0; i < 60; i++) { const q = r.next(), a = r.range(-0.6, 0.6); put(0.55 + a * 0.28 * q, 0.19 + 0.34 * q - 0.16 * q * q * Math.abs(a) * 2, 0, r.range(1.2, 2.6)); } // its breath
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('look', new THREE.Float32BufferAttribute(L, 4)); return g;
}
/** uSwim: where on its way round the sky, how high, the clock, how bright. */
export const STARWHALE_VERT = /* glsl */ `
attribute vec4 look; uniform float uPx; uniform vec4 uSwim; varying vec4 vA;
void main(){ vec3 p=position; float w=uSwim.z*.5; float back=smoothstep(.5,-.9,p.x); p.y+=.11*back*sin(w-p.x*2.2)+.02*sin(w*.5); p.x+=.01*sin(look.y*40.+w);
  float br=.5+.5*sin(w*.25); float spray=step(.2,position.y)*step(.3,position.x); float al=mix(1.,br*br,spray);
  float a=uSwim.x+p.x*.44, e=uSwim.y+p.y*.5+.07*sin(uSwim.x*3.); vec3 d=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e));
  float tw=.75+.25*sin(w*(3.+4.*look.y)+look.z*40.); vA=vec4(mix(vec3(.45,.75,1.),vec3(.75,1.,.95),look.z),al*tw*uSwim.w*(.9+.22*look.x)*(1.-.7*texture2D(uKeyB,footToMap(cloudFoot(d)+uKeyO.zw)).a));
  gl_Position=(projectionMatrix*viewMatrix*modelMatrix*vec4(d*2150.,1.)).xyww; gl_PointSize=uPx*(look.x*1.5+.8); }`;
void TAU;
