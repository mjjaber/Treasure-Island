/** Fishing rods you can see bend, the float, and the fish you hold up. Models only: render/tackle.ts moves them. */
import * as THREE from 'three';
import { GB } from './geo';
import { makeMat } from './materials';
import { speciesGeo } from './fishes';
import { SPECIES } from '../world/fish';
import { cmOf } from '../world/angling';
import { clamp, TAU } from '../core/math';

/** The rod points along -z from the hand. It starts to bend at BEND0 and ends at TIP. */
export const TIP = 2.05;
const BEND0 = 0.3;
type V3 = [number, number, number];

interface RodLook { blank: number; node: number; tip: number; cork: number; metal: number; wrap: number; line: number; lamp: boolean; node_: number; }
const LOOKS: RodLook[] = [
  { blank: 0xc9974e, node: 0x8a5c2c, tip: 0xe6c27c, cork: 0xd8a876, metal: 0xe2b04e, wrap: 0xb8483a, line: 0xf0e6d0, lamp: false, node_: 0.24 },
  { blank: 0x6a3524, node: 0xe2b04e, tip: 0x8a4a30, cork: 0xe0b68a, metal: 0xd8dde2, wrap: 0x2f9a94, line: 0xbfeee6, lamp: false, node_: 0.46 },
  { blank: 0x27375e, node: 0xf0c45a, tip: 0x3f5590, cork: 0xf0e2c8, metal: 0xf0c45a, wrap: 0xf0c45a, line: 0xffe2a0, lamp: true, node_: 0.34 },
];
/** Where the reel sits under the rod; its handle turns about this axis. */
const REEL: V3 = [0, -0.078, -0.13];
const ring = (g: GB, x: number, y: number, z: number, r: number, thick: number) => { const P: V3[] = [], R: number[] = []; for (let i = 0; i <= 9; i++) { const a = (i / 9) * TAU; P.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]); R.push(thick); } g.tube(P, R, 4); };

function rod(g: GB, L: RodLook) {
  g.jit = 0.02;
  // butt cap, cork grip with turned grooves, and a metal collar
  g.color(L.metal).ball(0, 0, 0.27, 0.027, 0.027, 0.022, 1);
  const grip: [number, number][] = [[0.255, 0.024], [0.235, 0.031], [0.19, 0.029], [0.13, 0.026], [0.07, 0.028], [0.01, 0.031], [-0.03, 0.027]];
  g.color(L.cork); for (let i = 0; i < grip.length - 1; i++) g.cyl([0, 0, grip[i][0]], [0, 0, grip[i + 1][0]], grip[i][1], grip[i + 1][1], 12, i === 0);
  g.color(0x8a5c3a); for (const z of [0.215, 0.1, 0.035]) g.cyl([0, 0, z], [0, 0, z - 0.006], 0.0295, 0.0295, 12);
  g.color(L.metal).cyl([0, 0, -0.03], [0, 0, -0.055], 0.027, 0.024, 12).cyl([0, 0, -0.175], [0, 0, -0.2], 0.022, 0.02, 12);
  g.color(0x4a3026).cyl([0, 0, -0.055], [0, 0, -0.175], 0.021, 0.02, 10);
  g.color(L.cork).cyl([0, 0, -0.2], [0, 0, -0.29], 0.023, 0.015, 12);
  // the blank: many short pieces, so that it can bend smoothly
  const N = 17, rad = (z: number) => 0.0125 * (1 - (z / TIP) * 0.78); let a = 0.28;
  for (let i = 0; i < N; i++) { const b = 0.28 + ((TIP - 0.28) * (i + 1)) / N, k = i / (N - 1); g.color(k > 0.72 ? L.tip : L.blank).cyl([0, 0, -a], [0, 0, -b], rad(a), rad(b), 7, i === N - 1); a = b; }
  g.color(L.node); for (let z = 0.34; z < TIP - 0.1; z += L.node_) { const r = rad(z); g.cyl([0, 0, -z + 0.008], [0, 0, -z - 0.008], r + 0.0025, r + 0.0025, 7); }
  // guides, each tied on with thread
  for (const [z, r] of [[0.52, 0.019], [0.86, 0.016], [1.18, 0.013], [1.48, 0.0105], [1.76, 0.0085]] as const) { const q = rad(z); g.color(L.wrap).cyl([0, 0, -z + 0.022], [0, 0, -z - 0.022], q + 0.0018, q + 0.0018, 7); g.color(L.metal); ring(g, 0, -q - r, -z, r, 0.0026); }
  g.color(L.metal); ring(g, 0, -0.006, -TIP, 0.0065, 0.0024);
  // the reel: a drum of line between two plates, on a little foot
  const [, ry, rz] = REEL; g.color(L.metal).cyl([0, -0.018, rz], [0, ry + 0.03, rz], 0.009, 0.012, 6);
  for (const s of [-1, 1]) { g.color(L.metal).cyl([s * 0.019, ry, rz], [s * 0.026, ry, rz], 0.053, 0.05, 16); g.color(s > 0 ? L.wrap : 0x5c3c2a).cyl([s * 0.026, ry, rz], [s * 0.0285, ry, rz], 0.034, 0.03, 12); }
  g.color(L.line).cyl([-0.02, ry, rz], [0.02, ry, rz], 0.04, 0.04, 14, false);
  // everything further left than x = -0.03 belongs to the handle, and turns
  g.color(L.metal).cyl([-0.03, ry, rz], [-0.046, ry, rz], 0.009, 0.009, 7).cyl([-0.041, ry - 0.046, rz], [-0.041, ry + 0.046, rz], 0.0065, 0.0065, 6);
  g.color(L.cork).cyl([-0.04, ry + 0.042, rz], [-0.078, ry + 0.042, rz], 0.0095, 0.0125, 8); g.color(L.metal).ball(-0.041, ry - 0.046, rz, 0.01, 0.01, 0.01, 1);
  if (L.lamp) { g.color(L.metal).cyl([0, 0.006, -TIP + 0.07], [0, 0.03, -TIP + 0.07], 0.003, 0.003, 4); g.color(0xffd070, 1).ball(0, 0.045, -TIP + 0.07, 0.014, 0.018, 0.014, 1); g.color(L.metal).cyl([0, 0.06, -TIP + 0.07], [0, 0.068, -TIP + 0.07], 0.012, 0.003, 6); }
}
const cache = new Map<string, THREE.BufferGeometry>();
const made = (k: string, f: () => THREE.BufferGeometry) => { let g = cache.get(k); if (!g) { g = f(); g.userData.tackle = k.split(':')[0]; cache.set(k, g); } return g; };
export const rodGeo = (i: number) => made(`rod:${i}`, () => { const g = new GB(); rod(g, LOOKS[i] ?? LOOKS[0]); return g.build({ smooth: 50 }); });

/** A float worth watching: a brass pin, a red cap you can see from far off, a cream band and a dark belly. */
export const floatGeo = () => made('float', () => {
  const g = new GB(); g.jit = 0.01; const turn = (c: number, p: [number, number][], glow = 0) => g.color(c, glow).lathe(p, 14);
  turn(0x1f5f66, [[0, -0.17], [0.022, -0.165], [0.06, -0.115], [0.084, -0.05], [0.09, 0]]); turn(0xfff2d8, [[0.09, 0], [0.091, 0.032]]); turn(0xf0442c, [[0.091, 0.032], [0.084, 0.075], [0.064, 0.115], [0.03, 0.142], [0.016, 0.15]], 0.12); turn(0xfff2d8, [[0.016, 0.15], [0.014, 0.235]]); turn(0xf0442c, [[0.014, 0.235], [0.021, 0.245], [0.021, 0.275], [0, 0.285]], 0.25); turn(0xe2b04e, [[0.0, -0.215], [0.007, -0.21], [0.007, -0.165]]);
  return g.build({ smooth: 60 });
});

/** Bends along its length toward `uPull` (in the rod's own space), and turns the reel handle by `uTurn`. Set per mesh, see dressRod. */
let rodM: THREE.ShaderMaterial | null = null;
const rodMat = () => (rodM ??= makeMat('base', {
  gloss: 0.34, uniforms: { uPull: { value: new THREE.Vector3() }, uTurn: { value: 0 } }, vhead: 'uniform vec3 uPull; uniform float uTurn;',
  vert: `if(p.x<-.029&&p.z>-.25&&p.z<.1){ vec2 q=p.yz-vec2(${REEL[1].toFixed(3)},${REEL[2].toFixed(3)}); float a=uTurn,c=cos(a),s=sin(a); p.yz=vec2(c*q.x-s*q.y,s*q.x+c*q.y)+vec2(${REEL[1].toFixed(3)},${REEL[2].toFixed(3)}); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); }
  float u=clamp((-p.z-${BEND0.toFixed(2)})/${(TIP - BEND0).toFixed(2)},0.,1.); p+=uPull*u*u; n.z+=dot(n.xy,uPull.xy)*2.*u/${(TIP - BEND0).toFixed(2)}; n=normalize(n);`,
}));
export interface RodPose { pull: THREE.Vector3; turn: number; }
/** Find the rod that a character or the first-person hands are holding, and make it the right one, able to bend. */
export function dressRod(root: THREE.Object3D, kind: number, pose: RodPose): THREE.Mesh | null {
  const m = held(root, 'rod'); if (!m) return null; const g = rodGeo(kind); if (m.geometry !== g) m.geometry = g;
  if (m.material !== rodMat()) { m.material = rodMat(); m.castShadow = root.type !== 'PerspectiveCamera'; }
  m.onBeforeRender = (_r, _s, _c, _g, mat) => { const q = mat as THREE.ShaderMaterial; q.uniforms.uPull.value.copy(pose.pull); q.uniforms.uTurn.value = pose.turn; q.uniformsNeedUpdate = true; };
  return m;
}
/** The mesh of a held item, wherever in the figure it hangs. Item models carry their kind in `userData.tackle`. */
export function held(root: THREE.Object3D, kind: string): THREE.Mesh | null { let hit: THREE.Mesh | null = null; root.traverse((o) => { if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.userData.tackle === kind) hit = o as THREE.Mesh; }); return hit; }

// ───────────── fish out of water ─────────────
/** Metres, as shown: small fish are made a little bigger, and giants a little smaller, so both read well. */
export const shownLength = (s: number, g: number) => { const L = cmOf({ s, g }) / 100; return Math.min(1.5, 0.16 + L * 0.82); };
/** How a caught fish is framed in first person: to the left of its card on a wide screen, above it on a tall one. */
export function catchFrame(cam: THREE.PerspectiveCamera) { const d = 0.6, hh = Math.tan((cam.fov * Math.PI) / 360) * d, hw = hh * cam.aspect, wide = cam.aspect > 1; return { d, x: wide ? -hw * 0.34 : 0, y: wide ? -hh * 0.13 : hh * 0.34, max: wide ? hw * 0.84 : hw * 1.66 }; }
/** How long a fish is drawn when you hold it up yourself. */
export const catchSize = (f: { max: number }, len: number) => clamp(0.34 + len * 0.46, 0.42, 0.92) * Math.min(1, f.max / 0.92);
/** Lowest point of the body in the middle, for a fish one metre long. Fins are flat and do not count. */
const bellies = new Map<number, number>();
export function belly(s: number) { let b = bellies.get(s); if (b === undefined) { b = 0; const P = speciesGeo(s).getAttribute('position'); for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i)) < 0.13 && Math.abs(P.getX(i)) > 0.012) b = Math.min(b, P.getY(i)); bellies.set(s, b); } return b; }
let wetM: THREE.ShaderMaterial | null = null; export const flap = { value: 1 };
/** Wet, shiny and wriggling. `flap` says how much. */
export const wetFish = () => (wetM ??= makeMat('base', { side: THREE.DoubleSide, gloss: 0.27, uniforms: { uFlap: flap }, vhead: 'uniform float uFlap;', vert: 'float w=p.z+.5; p.x+=sin(t*(7.+9.*uFlap)-p.z*4.2)*(.012+.15*w*w)*uFlap;', frag: 'alb*=.8; em+=alb*(.05+.1*uNight);' }));
/** The plain fish of the items list, before anyone knows what it is. */
export const anyFish = () => made('fish', () => { const k = shownLength(7, SPECIES[7].kg[0] * 1000); return speciesGeo(7).clone().scale(k, k, k); });
