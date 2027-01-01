import { TAU, smooth, clamp } from '../core/math';

/**
 * The sea. One formula of place and time, used by the processor (ships, swimmers, sharks, loot) and repeated in the
 * shaders (the picture), so that everybody in a crew sees and feels the same wave at the same moment.
 *
 * Every wave is one component of a wind sea: [direction, length, size]. A wave of length L runs at the speed real
 * deep-water waves have, sqrt(g L / 2 pi), so long ones overtake short ones and no two crests ever look alike.
 * There are two banks: the friendly everyday swell, and the storm, with waves of 15 to 20 m that arrive in sets.
 */
type Row = [number, number, number];
const CALM: Row[] = [[0.35, 92, 2.7], [-0.55, 54, 1.9], [1.2, 31, 1.15], [-1.3, 19, 0.62], [2.3, 11.5, 0.34]];
const STORM: Row[] = [[0.18, 226, 10.6], [-0.27, 163, 7.9], [0.62, 118, 5.1], [-0.74, 83, 3.1], [0.05, 57, 1.8]];
const GRAV = 9.8;
const make = ([a, L, A]: Row) => { const k = TAU / L; return { kx: Math.cos(a) * k, kz: Math.sin(a) * k, A, w: Math.sqrt(GRAV * k), L }; };
/** Everyday swell. */
export const waves = CALM.map(make);
/** Storm waves. */
export const giants = STORM.map(make);
export const NW = CALM.length, NG = STORM.length;
/** Average of exp(sin(a) - 1): sharp crests and long troughs, moved down so that the sea level stays at 0. */
export const MEAN = 0.46576;
/** How far a storm wave leans forward: the face towards its travel is steeper than its back. */
export const LEAN = 0.34;
/** Slow swells of energy that turn the storm waves into sets: [direction, length, strength]; they run at half the wave speed. */
const SETS: Row[] = [[0.1, 760, 0.27], [-0.5, 1130, 0.2]];
export const sets = SETS.map(([a, L, A]) => { const k = TAU / L; return { kx: Math.cos(a) * k, kz: Math.sin(a) * k, A, w: k * 8.6 }; });
export const SET_BASE = 0.82;

/** base: everyday swell. sx, sz, sr: middle and reach of the storm. si: its strength, 0 to about 1. */
export const sea = { base: 0.5, sx: 0, sz: 0, sr: 1, si: 0 };
/** How far a storm reaches, and the share of that where it is at its worst. */
export const STORM_R = 470; const CORE = 0.42;
/** Call when the weather changed. */
export const setStorm = (e: { storm: number; sx: number; sz: number }) => { sea.sx = e.sx; sea.sz = e.sz; sea.sr = STORM_R; sea.si = e.storm; };
/** Storm strength at a point, 0 outside. */
export const stormAt = (x: number, z: number) => (sea.si <= 0 ? 0 : sea.si * (1 - smooth(sea.sr * CORE, sea.sr, Math.hypot(x - sea.sx, z - sea.sz))));

let depthFn: (x: number, z: number) => number = () => 30;
export const setDepthFn = (f: typeof depthFn) => { depthFn = f; };
export const shoal = (x: number, z: number) => clamp(depthFn(x, z) / 11, 0.05, 1);

/** Open water, 0 (at a coast) to 1 (far out): storm waves lose their height long before they reach a harbour. */
export const OPEN_N = 128;
export const openMap = new Uint8Array(OPEN_N * OPEN_N).fill(255);
let openHalf = 1400;
export function setOpen(half: number, f: (x: number, z: number) => number) {
  openHalf = half; const c = (half * 2) / OPEN_N;
  for (let j = 0; j < OPEN_N; j++) for (let i = 0; i < OPEN_N; i++) openMap[j * OPEN_N + i] = clamp(Math.round(f((i + 0.5) * c - half, (j + 0.5) * c - half) * 255), 0, 255);
}
export function openAt(x: number, z: number) {
  const u = clamp(((x + openHalf) / (openHalf * 2)) * OPEN_N - 0.5, 0, OPEN_N - 1.001), v = clamp(((z + openHalf) / (openHalf * 2)) * OPEN_N - 0.5, 0, OPEN_N - 1.001);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * OPEN_N + i, m = openMap;
  return ((m[k] * (1 - a) + m[k + 1] * a) * (1 - b) + (m[k + OPEN_N] * (1 - a) + m[k + OPEN_N + 1] * a) * b) / 255;
}
/** Size of the storm waves at a point and moment: storm, shelter and sets together. */
export function rage(x: number, z: number, t: number) {
  const s = stormAt(x, z); if (s < 0.002) return 0;
  let e = SET_BASE; for (const q of sets) e += q.A * Math.sin(x * q.kx + z * q.kz - q.w * t);
  return s * e * openAt(x, z);
}
/** Strength of the everyday swell: gentle in harbours and bays, lively far out, rougher in a storm. */
export const calm = (x: number, z: number, r: number) => (sea.base * (0.4 + 0.6 * openAt(x, z)) + r * 0.35) * shoal(x, z);
export function waveHeight(x: number, z: number, t: number) {
  let h = 0;
  for (let i = 0; i < NW; i++) { const w = waves[i]; h += w.A * (Math.exp(Math.sin(x * w.kx + z * w.kz - w.w * t) - 1) - MEAN); }
  const r = rage(x, z, t); h *= calm(x, z, r);
  if (r > 0) { let g = 0; for (let i = 0; i < NG; i++) { const w = giants[i], a = x * w.kx + z * w.kz - w.w * t; g += w.A * (Math.exp(Math.sin(a - LEAN * Math.sin(a)) - 1) - MEAN); } h += g * r; }
  return h;
}
/** How far a storm lifts something that hangs in the water at a place, like a kraken's arm. 0 in fair weather, where it keeps its own height. */
export const heave = (x: number, z: number, t: number) => { const s = stormAt(x, z); return s > 0 ? waveHeight(x, z, t) * Math.min(1, s * 12) : 0; };

const f = (n: number) => { const s = n.toFixed(7); return s.includes('.') ? s : s + '.'; };
/**
 * The same sea for shaders. Needs the uniforms of waveUniforms() in render/materials.ts.
 *   float rageAt(vec2 p)                 size of the storm waves here (0 in fair weather)
 *   vec3 giantsAt(vec2 p, float r, float dist)   height and slope (x, z) of the storm waves
 *   vec3 swellAt(vec2 p, float dist)     height and slope of the everyday swell, to be multiplied by
 *   float calmAt(vec2 p, float depth, float r)   its strength here
 * dist fades out waves that are too short for the mesh at that distance from the camera.
 */
export const SEA_GLSL = /* glsl */ `
uniform vec4 uWave[${NW}]; uniform float uWaveL[${NW}]; uniform vec4 uGiant[${NG}]; uniform vec2 uSetP; uniform vec4 uStorm; uniform float uSea; uniform sampler2D uOpen;
float rageAt(vec2 p){ if(uStorm.w<=.002) return 0.; float s=uStorm.w*(1.-smoothstep(uStorm.z*${f(CORE)},uStorm.z,length(p-uStorm.xy))); if(s<.002) return 0.;
  return s*(${f(SET_BASE)}${sets.map((q, i) => `+${f(q.A)}*sin(dot(p,vec2(${f(q.kx)},${f(q.kz)}))-uSetP.${'xy'[i]})`).join('')})*texture2D(uOpen,p*${(0.5 / 1400).toFixed(9)}+.5).r; }
float calmAt(vec2 p,float dep,float r){ return (uSea*(.4+.6*texture2D(uOpen,p*${(0.5 / 1400).toFixed(9)}+.5).r)+r*.35)*clamp(dep/11.,.05,1.); }
vec3 giantsAt(vec2 p,float r,float dist){ vec3 o=vec3(0.); if(r<=0.) return o;
  for(int i=0;i<${NG};i++){ vec4 w=uGiant[i]; float a=dot(p,w.xy)+w.w,s=sin(a),b=a-${f(LEAN)}*s,e=exp(sin(b)-1.); o+=w.z*vec3(e-${MEAN},w.xy*(e*cos(b)*(1.-${f(LEAN)}*cos(a)))); } return o*r; }
vec3 swellAt(vec2 p,float dist){ vec3 o=vec3(0.);
  for(int i=0;i<${NW};i++){ vec4 w=uWave[i]; float k=1.-smoothstep(uWaveL[i]*5.,uWaveL[i]*11.,dist); if(k<=0.) continue; float a=dot(p,w.xy)+w.w,e=exp(sin(a)-1.)*k; o+=w.z*vec3(e-${MEAN}*k,w.xy*(e*cos(a))); } return o; }
`;
