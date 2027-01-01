import * as THREE from 'three';
import { GB } from './geo';
import { M, makeMat } from './materials';
import { damp, lerp, TAU } from '../core/math';
import { itemGeo } from './items';
type V = [number, number, number];
export const SKINS = [0xf2c8a0, 0xd9a070, 0xb07848, 0x80502f, 0x5a3824, 0xe8b08c];
export const COATS = [0x2f7f86, 0xc0503c, 0x6a4a8c, 0xd99a36, 0x3f6a48, 0x34406c, 0xa8456c, 0x7a5a40];
export const HAIRS = [0x3a2a24, 0x7a4a2c, 0xc8803c, 0xe8d8b0, 0x8a8a90, 0xb0402c];
export const HATS = [{ name: 'Bare head', cost: 0 }, { name: 'Headscarf', cost: 0 }, { name: 'Wool cap', cost: 120 }, { name: 'Straw brim', cost: 200 }, { name: "Captain's hat", cost: 600 }, { name: 'Lantern helm', cost: 1100 }, { name: 'Crab crown', cost: 1800 }];
/** [skin, coat, hair, hat, beard, build] */
export type Look = [number, number, number, number, number, number];
export type Anim = 'idle' | 'walk' | 'air' | 'swim' | 'helm' | 'cannon' | 'carry' | 'dig' | 'attack' | 'dead' | 'dance' | 'wave' | 'play' | 'fish' | 'hoist' | 'eat' | 'aim' | 'cheer' | 'sit' | 'cast' | 'reel' | 'show';
const NB = 11;
const J = { hip: 0.9, sh: 0.45, shx: 0.255, ua: 0.27, th: 0.43, thx: 0.11, hd: 0.55 };

function person(l: Look) {
  const g = new GB(); g.jit = 0.02; const skin = SKINS[l[0] % SKINS.length], coat = COATS[l[1] % COATS.length], hair = HAIRS[l[2] % HAIRS.length], fat = [1, 1.16, 0.92][l[5] % 3]; const dk = (h: number, k: number) => (((((h >> 16) & 255) * k) | 0) << 16) | ((((h >> 8) & 255) * k) << 8) | (((h & 255) * k) | 0);
  g.b = 0; g.color(0x4a3c38).ball(0, 0.02, 0, 0.19 * fat, 0.14, 0.15 * fat, 1); g.color(0x8a5c34).cyl([0, 0.06, 0], [0, 0.13, 0], 0.2 * fat, 0.2 * fat, 9); g.color(0xe8c060).box(0, 0.095, -0.2 * fat, 0.09, 0.08, 0.04);
  g.b = 1; g.color(coat).cyl([0, 0.08, 0], [0, 0.47, 0], 0.2 * fat, 0.235 * Math.sqrt(fat), 9); g.ball(0, 0.46, 0, 0.25 * Math.sqrt(fat), 0.09, 0.17, 1); g.color(0xf3e6c8); g.quad([-0.07, 0.5, -0.175], [0.07, 0.5, -0.175], [0.045, 0.12, -0.215 * fat], [-0.045, 0.12, -0.215 * fat]); g.quad([0.07, 0.5, -0.176], [-0.07, 0.5, -0.176], [-0.045, 0.12, -0.216 * fat], [0.045, 0.12, -0.216 * fat]); g.color(dk(coat, 0.72)).cyl([0, -0.16, 0.02], [0, 0.1, 0], 0.27 * fat, 0.2 * fat, 9, false); g.color(0xe8c060); for (const y of [0.18, 0.28, 0.38]) for (const a of [-1, 1]) g.ball(a * 0.1, y, -0.2 * fat, 0.02, 0.02, 0.02, 0); g.color(0x7a4c30).push(0, 0.28, 0, 0, 0, 0.75).cyl([0, -0.02, 0], [0, 0.04, 0], 0.25 * fat, 0.25 * fat, 9, false).pop(); g.color(skin).cyl([0, 0.46, 0], [0, 0.6, 0], 0.08, 0.075, 7);
  // head
  g.b = 2; g.color(skin).ball(0, 0.17, 0, 0.165, 0.185, 0.165, 2); g.ball(0, 0.15, -0.175, 0.035, 0.045, 0.05, 1); for (const a of [-1, 1]) g.ball(a * 0.165, 0.16, 0.01, 0.03, 0.05, 0.035, 0); g.color(0xffffff); for (const a of [-1, 1]) g.ball(a * 0.062, 0.2, -0.143, 0.032, 0.036, 0.022, 1); g.color(0x26222c); for (const a of [-1, 1]) g.ball(a * 0.06, 0.2, -0.162, 0.016, 0.02, 0.012, 0); g.color(hair); for (const a of [-1, 1]) g.push(a * 0.065, 0.25, -0.15, 0, 0, a * 0.2).box(0, 0, 0, 0.07, 0.018, 0.03).pop();
  const bd = l[4] % 4; if (bd === 1) { g.ball(0, 0.05, -0.1, 0.13, 0.12, 0.09, 1); } else if (bd === 2) { for (const a of [-1, 1]) g.push(a * 0.055, 0.1, -0.165, 0, 0, a * -0.35).box(0, 0, 0, 0.1, 0.03, 0.035, 0.6).pop(); } else if (bd === 3) { g.ball(0, 0.05, -0.1, 0.14, 0.14, 0.1, 1); g.cyl([0, 0, -0.12], [0, -0.22, -0.14], 0.08, 0.01, 6); }
  const ht = l[3] % HATS.length; if (ht === 0 || ht === 3) g.ball(0, 0.25, 0.035, 0.175, 0.13, 0.165, 1);
  else if (ht === 4 || ht === 1) g.ball(0, 0.16, 0.1, 0.16, 0.16, 0.1, 1);
  if (ht === 1) { g.color(0xd8483c).ball(0, 0.265, 0.01, 0.178, 0.11, 0.178, 1); g.cyl([0.05, 0.22, 0.17], [0.1, 0.05, 0.27], 0.04, 0.02, 4); } else if (ht === 2) { g.color(0x3f6a8c).cyl([0, 0.22, 0], [0, 0.4, 0.02], 0.182, 0.13, 9); g.color(0xf3e6c8).cyl([0, 0.21, 0], [0, 0.27, 0], 0.192, 0.19, 9); g.ball(0, 0.43, 0.02, 0.055, 0.055, 0.055, 1); } else if (ht === 3) { g.color(0xe8c878).cyl([0, 0.27, 0], [0, 0.295, 0], 0.36, 0.34, 11); g.cyl([0, 0.29, 0], [0, 0.42, 0], 0.18, 0.13, 9); g.color(0xc0503c).cyl([0, 0.295, 0], [0, 0.335, 0], 0.185, 0.178, 9, false); } else if (ht === 4) { g.color(0x3a3244).cyl([0, 0.26, 0], [0, 0.42, 0], 0.185, 0.17, 9); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.PI / 6 + Math.PI / 3, x = Math.cos(a), z = Math.sin(a); g.push(x * 0.2, 0.35, z * 0.2, -a + Math.PI / 2, -0.25, 0).box(0, 0, 0, 0.44, 0.17, 0.035, 0.7).pop(); } g.color(0xe8c060).push(0, 0.38, -0.24).ball(0, 0, 0, 0.045, 0.05, 0.02, 0).pop(); g.color(0xf2a03c); g.cyl([0.16, 0.38, 0.05], [0.32, 0.62, 0.2], 0.05, 0.01, 4); } else if (ht === 5) { g.color(0xc08a48).cyl([0, 0.24, 0], [0, 0.36, 0], 0.19, 0.16, 9).ball(0, 0.36, 0, 0.16, 0.07, 0.16, 1); g.color(0xffd070, 1).ball(0, 0.34, -0.2, 0.065, 0.065, 0.05, 1); } else if (ht === 6) { g.color(0xe8604a).ball(0, 0.35, 0, 0.2, 0.1, 0.17, 1); for (const a of [-1, 1]) { g.cyl([a * 0.15, 0.37, -0.04], [a * 0.28, 0.5, -0.1], 0.03, 0.03, 4); g.ball(a * 0.29, 0.55, -0.12, 0.08, 0.06, 0.05, 1); for (let i = 0; i < 3; i++) g.cyl([a * 0.16, 0.32, 0.06 * (i - 0.5)], [a * 0.27, 0.22, 0.08 * (i - 0.5)], 0.018, 0.01, 3); } g.color(0x22242c); for (const a of [-1, 1]) g.ball(a * 0.06, 0.46, -0.1, 0.022, 0.03, 0.022, 0); }
  for (const s of [-1, 1]) { const ub = s < 0 ? 3 : 5; g.b = ub; g.color(coat).ball(0, 0, 0, 0.095, 0.09, 0.095, 1).cyl([0, 0.02, 0], [0, -J.ua, 0], 0.085, 0.075, 7); g.b = ub + 1; g.cyl([0, 0.03, 0], [0, -0.19, 0], 0.075, 0.085, 7); g.color(0xf3e6c8).cyl([0, -0.17, 0], [0, -0.215, 0], 0.092, 0.088, 7); g.color(skin).ball(0, -0.27, -0.005, 0.06, 0.07, 0.065, 1); g.cyl([s * -0.03, -0.25, -0.03], [s * -0.05, -0.29, -0.085], 0.02, 0.018, 4);
    const tb = s < 0 ? 7 : 9; g.b = tb; g.color(0x5a5060).cyl([0, 0.02, 0], [0, -J.th, 0], 0.105 * Math.sqrt(fat), 0.085, 7); g.b = tb + 1; g.ball(0, 0, 0, 0.085, 0.08, 0.085, 0); g.color(0x5c4030).cyl([0, -0.03, 0], [0, -0.36, 0], 0.105, 0.085, 7); g.color(0x7a5840).cyl([0, 0, 0], [0, -0.07, 0], 0.115, 0.11, 7); g.color(0x4a342a).box(0, -0.415, -0.045, 0.15, 0.09, 0.3, 0.9); }
  return g.build({ bone: true });
}
/** Driftwood sailors with a stolen lantern burning in the ribs. v: 0..2 rank and file, 3 gunner, 4 captain */
function drifter(v: number) {
  const g = new GB(); g.jit = 0.1; const wood = [0xa89a84, 0x948a7c, 0xb5a288, 0x8f9488, 0x7f7a86][v % 5], dark = 0x5f564c, glow = v === 4 ? 0xff8a5a : 0x7affb0; const limb = (L: number, r: number) => { g.color(wood).tube([[0, 0.02, 0], [0.02, -L * 0.5, -0.02], [0, -L, 0]], [r, r * 0.72, r * 0.95], 5); g.color(dark).ball(0, 0, 0, r * 1.25, r * 1.2, r * 1.25, 0, 0.2); };
  g.b = 0; g.color(wood).ball(0, 0, 0, 0.17, 0.1, 0.12, 0, 0.2); g.color(0x6a4438); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; g.tri([Math.cos(a) * 0.17, 0.02, Math.sin(a) * 0.13], [Math.cos(a + 0.9) * 0.17, 0.02, Math.sin(a + 0.9) * 0.13], [Math.cos(a + 0.45) * 0.24, -0.3, Math.sin(a + 0.45) * 0.2]); g.tri([Math.cos(a + 0.9) * 0.17, 0.02, Math.sin(a + 0.9) * 0.13], [Math.cos(a) * 0.17, 0.02, Math.sin(a) * 0.13], [Math.cos(a + 0.45) * 0.24, -0.3, Math.sin(a + 0.45) * 0.2]); }
  g.b = 1; g.color(dark).tube([[0, 0, 0.1], [0, 0.25, 0.13], [0, 0.52, 0.05]], [0.06, 0.05, 0.06], 5); for (let i = 0; i < 4; i++) { const y = 0.14 + i * 0.1, w = 0.2 + Math.sin(i * 0.9 + 0.4) * 0.05; for (const a of [-1, 1]) g.color(wood).tube([[0, y + 0.03, 0.12], [a * w, y, 0.06], [a * w * 0.9, y - 0.03, -0.12], [a * 0.05, y - 0.05, -0.19]], [0.032, 0.03, 0.026, 0.016], 4); } g.color(wood).tube([[-0.27, 0.47, 0], [0, 0.5, 0.03], [0.27, 0.47, 0]], [0.06, 0.07, 0.06], 5); g.color(glow, 1).ball(0, 0.27, -0.02, 0.085, 0.11, 0.085, 1); g.color(0x3a3a3c).cyl([0, 0.37, -0.02], [0, 0.42, -0.02], 0.09, 0.03, 5).cyl([0, 0.13, -0.02], [0, 0.17, -0.02], 0.07, 0.09, 5);
  g.b = 2; g.color(wood).tube([[0, -0.02, 0], [0, 0.14, 0], [0.02, 0.3, 0.02], [0.06, 0.4, 0.05]], [0.09, 0.17, 0.15, 0.07], 7); g.color(0x2c2826); for (const a of [-1, 1]) g.ball(a * 0.07, 0.2, -0.135, 0.05, 0.055, 0.03, 0); g.color(glow, 1); for (const a of [-1, 1]) g.ball(a * 0.07, 0.2, -0.155, 0.026, 0.03, 0.02, 0); g.color(0x2c2826).push(0, 0.07, -0.15, 0, 0, 0.1).box(0, 0, 0, 0.15, 0.035, 0.03).pop(); g.color(0xe8dcc8); for (let i = 0; i < 4; i++) g.cyl([-0.1 + (i * 0.37) % 0.2, 0.28 + (i % 2) * 0.05, 0.1 - i * 0.05], [-0.13 + (i * 0.4) % 0.26, 0.32 + (i % 2) * 0.05, 0.12 - i * 0.05], 0.04, 0.02, 5);
  if (v === 1) g.color(0x3f5c5c).ball(0, 0.33, 0.01, 0.18, 0.09, 0.18, 1); if (v === 2 || v === 3) { g.color(0x5c4438).cyl([0, 0.3, 0], [0, 0.33, 0], 0.3, 0.28, 8).cyl([0, 0.32, 0], [0, 0.46, 0], 0.16, 0.12, 8); } if (v === 4) { g.color(0xff7a5c); for (const a of [-1, 1]) { g.tube([[a * 0.08, 0.33, 0], [a * 0.22, 0.5, 0.02], [a * 0.2, 0.72, 0]], [0.045, 0.035, 0.012], 5); g.cyl([a * 0.21, 0.5, 0], [a * 0.38, 0.62, 0.03], 0.03, 0.01, 4); } g.cyl([0, 0.38, 0], [0.02, 0.66, 0.05], 0.045, 0.01, 5); }
  for (const s of [-1, 1]) { const ub = s < 0 ? 3 : 5; g.b = ub; limb(J.ua, 0.055); g.b = ub + 1; limb(0.24, 0.05); g.color(dark); for (let i = -1; i <= 1; i++) g.cyl([i * 0.025, -0.23, 0], [i * 0.045, -0.35, -0.03], 0.02, 0.008, 4); const tb = s < 0 ? 7 : 9; g.b = tb; limb(J.th, 0.07); g.b = tb + 1; limb(0.38, 0.06); g.color(dark).box(0, -0.42, -0.05, 0.12, 0.08, 0.26, 0.8); }
  return g.build({ bone: true });
}
const cache = new Map<string, THREE.BufferGeometry>();
const P = () => ({ y: 0, hx: 0, hz: 0, tx: 0, ty: 0, tz: 0, nx: 0, ny: 0, lx: 0, lz: 0, le: 0.15, rx: 0, rz: 0, re: 0.15, llx: 0, lk: 0, rlx: 0, rk: 0, lls: 0.03 });
type Pose = ReturnType<typeof P>;
const KEYS = Object.keys(P()) as (keyof Pose)[];
const e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
const mk = (out: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) => out.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), one);

export class Character {
  root = new THREE.Group(); mesh: THREE.Mesh; private B: THREE.Matrix4[] = Array.from({ length: NB }, () => new THREE.Matrix4()); private cur = P(); private tgt = P(); private L = new THREE.Matrix4(); private phase = Math.random() * 6; held: THREE.Mesh | null = null; private heldK = ''; private atk = 0; private glowT = 0; readonly uTint = { value: new THREE.Color(1, 1, 1) };
  constructor(look: Look | number, scale = 1) {
    const key = typeof look === 'number' ? 'd' + look : look.join(); let g = cache.get(key); if (!g) { g = typeof look === 'number' ? drifter(look) : person(look); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2); cache.set(key, g); }
    this.mesh = new THREE.Mesh(g, makeMat('rig', { bones: NB, defs: { TINT: '1' }, uniforms: { uB: { value: this.B }, uTint: this.uTint } })); this.mesh.castShadow = true; this.root.add(this.mesh); this.root.scale.setScalar(scale);
  }
  hold(kind: string) { if (kind === this.heldK) return; this.heldK = kind; if (this.held) { this.root.remove(this.held); this.held = null; } const g = kind ? itemGeo(kind) : null; if (g) { this.held = new THREE.Mesh(g, M.base); this.held.matrixAutoUpdate = false; this.root.add(this.held); } }
  swing() { this.atk = 1; }
  hurt() { this.glowT = 1; }
  /** speed: metres per second over ground; look: head pitch */
  update(dt: number, a: Anim, speed: number, look = 0, wheel = 0) {
    const p = this.tgt; Object.assign(p, BASE); this.phase += dt * (a === 'swim' ? 4 : 3.2 + speed * 1.75); const t = this.phase, s = Math.sin(t), c = Math.cos(t), w = Math.min(1, speed / 3), slow = Math.sin(t * 0.55);
    p.nx = -look * 0.6; p.tx = -look * 0.15; p.lz = 0.14; p.rz = 0.14;
    if (a === 'walk' || ((a === 'carry' || a === 'aim' || a === 'attack' || a === 'eat' || a === 'play') && speed > 0.4)) { p.llx = s * 0.75 * w; p.rlx = -s * 0.75 * w; p.lk = -Math.max(0, -c) * 1.1 * w; p.rk = -Math.max(0, c) * 1.1 * w; p.lx = -s * 0.65 * w; p.rx = s * 0.65 * w; p.le = 0.35 + 0.3 * w; p.re = 0.35 + 0.3 * w; p.y = Math.abs(c) * 0.05 * w; p.tx -= 0.08 * w; p.ty = s * 0.12 * w; }
    else { p.y = slow * 0.008; p.lz = p.rz = 0.14 + slow * 0.02; p.lls = 0.07; }
    if (a === 'air') { p.llx = 0.7; p.lk = -0.9; p.rlx = 0.1; p.rk = -0.5; p.lx = p.rx = 0.5; p.lz = p.rz = 0.9; }
    if (a === 'swim') { p.hx = -1.15 + Math.min(0.5, speed * -0.05); p.llx = s * 0.5; p.rlx = -s * 0.5; p.lk = -0.3; p.rk = -0.3; p.lx = 2.2 + Math.sin(t * 0.5) * 0.9; p.rx = 2.2 + Math.sin(t * 0.5) * 0.9; p.lz = p.rz = 0.5 + Math.cos(t * 0.5) * 0.5; p.nx = 0.9; p.le = p.re = 0.3; }
    if (a === 'helm') { p.lx = 1.25 + wheel * 0.35; p.rx = 1.25 - wheel * 0.35; p.lz = -0.1; p.rz = -0.1; p.le = p.re = 0.35; p.tz = wheel * 0.12; }
    if (a === 'cannon') { p.lx = p.rx = 1; p.le = p.re = 0.5; p.tx = -0.35; p.llx = 0.3; p.rlx = -0.3; }
    if (a === 'hoist') { p.lx = 1.9 + s * 0.6; p.rx = 1.9 - s * 0.6; p.le = p.re = 0.6; p.tx = 0.1 + s * 0.06; }
    if (a === 'carry') { p.lx = p.rx = 1.05; p.lz = p.rz = -0.05; p.le = p.re = 0.55; p.tx = 0.12; }
    if (a === 'dig') { const k = Math.sin(t * 1.1); p.tx = -0.55 + k * 0.3; p.lx = 1 + k * 0.5; p.rx = 0.8 + k * 0.6; p.llx = 0.35; p.lk = -0.4; p.rlx = -0.25; p.le = p.re = 0.4; }
    if (a === 'aim' || a === 'fish' || a === 'cast' || a === 'reel' || a === 'show') { p.rx = 1.45 + look * 0.8; p.re = 0.12; p.rz = 0; p.ty = 0.12; } if (a === 'eat') { p.rx = 1.1; p.re = 1.7; p.rz = -0.3; }
    if (a === 'attack') { p.rx = 0.8; p.re = 0.9; p.lx = 0.4; } if (a === 'wave') { p.rx = 2.7; p.rz = 0.35 + Math.sin(t * 2.6) * 0.35; p.re = 0.25; } if (a === 'cheer') { p.lx = p.rx = 2.8; p.lz = p.rz = 0.25 + s * 0.15; p.y = Math.abs(s) * 0.16; }
    if (a === 'dance') { const b = t * 1.5; p.y = Math.abs(Math.sin(b)) * 0.1; p.hz = Math.sin(b) * 0.1; p.ty = Math.sin(b * 0.5) * 0.5; p.llx = Math.max(0, Math.sin(b)) * 1; p.lk = -p.llx * 1.1; p.rlx = Math.max(0, -Math.sin(b)) * 1; p.rk = -p.rlx * 1.1; p.lx = 0.5 + Math.sin(b) * 0.4; p.rx = 0.5 - Math.sin(b) * 0.4; p.lz = p.rz = 0.9; p.le = p.re = 1.1; }
    if (a === 'play') { const k = Math.sin(t * 1.3); p.lx = p.rx = 0.75; p.le = p.re = 1.05; p.lz = -0.1 + k * 0.22; p.rz = -0.1 + k * 0.22; p.tz = k * 0.06; p.nx = 0.1; } if (a === 'sit') { p.y = -0.42; p.llx = p.rlx = 1.5; p.lk = p.rk = -1.5; p.lx = p.rx = 0.5; p.le = p.re = 0.6; }
    if (a === 'dead') { p.hx = 1.5; p.y = -0.78; p.lz = p.rz = 1.1; p.llx = 0.1; p.rlx = -0.1; p.nx = 0; p.tx = 0; }
    if (this.atk > 0) { this.atk = Math.max(0, this.atk - dt * 2.9); const k = 1 - this.atk, sw = k < 0.28 ? k / 0.28 : 1 - (k - 0.28) / 0.72; p.rx = k < 0.28 ? 2.5 * sw + 0.5 : lerp(0.3, 2.6, Math.pow(sw, 2.5)); p.re = 0.35; p.rz = k < 0.28 ? 0.5 : -0.35; p.ty = k < 0.28 ? -0.5 : 0.55; }
    const C = this.cur, k = this.atk > 0 ? 26 : 13; for (const n of KEYS) C[n] = damp(C[n], p[n], k, dt);
    if (this.glowT > 0) { this.glowT = Math.max(0, this.glowT - dt * 5); this.uTint.value.setRGB(1 + this.glowT * 2.5, 1 + this.glowT * 0.4, 1 + this.glowT * 0.4); }
    this.solve();
  }
  private solve() {
    const C = this.cur, B = this.B, L = this.L; mk(B[0], 0, J.hip + C.y, 0, C.hx, 0, C.hz); B[1].multiplyMatrices(B[0], mk(L, 0, 0, 0, C.tx, C.ty, C.tz)); B[2].multiplyMatrices(B[1], mk(L, 0, J.hd, 0, C.nx, C.ny, 0));
    B[3].multiplyMatrices(B[1], mk(L, -J.shx, J.sh, 0, C.lx, 0, -C.lz)); B[4].multiplyMatrices(B[3], mk(L, 0, -J.ua, 0, C.le, 0, 0)); B[5].multiplyMatrices(B[1], mk(L, J.shx, J.sh, 0, C.rx, 0, C.rz)); B[6].multiplyMatrices(B[5], mk(L, 0, -J.ua, 0, C.re, 0, 0));
    B[7].multiplyMatrices(B[0], mk(L, -J.thx, 0, 0, C.llx, 0, -C.lls)); B[8].multiplyMatrices(B[7], mk(L, 0, -J.th, 0, C.lk, 0, 0)); B[9].multiplyMatrices(B[0], mk(L, J.thx, 0, 0, C.rlx, 0, C.lls)); B[10].multiplyMatrices(B[9], mk(L, 0, -J.th, 0, C.rk, 0, 0));
    if (this.held) { const k = this.heldK, fwd = k === 'pistol' || k === 'scatter' || k === 'spyglass' || k === 'rod'; if (BOTH.has(k)) this.held.matrix.multiplyMatrices(B[1], mk(L, 0, 0.18, -0.5, 0, 0, 0)); else this.held.matrix.multiplyMatrices(B[6], mk(L, 0, -0.27, -0.02, fwd ? -Math.PI / 2 : k === 'shovel' ? -2.3 : -0.35, 0, 0)); this.held.matrixWorldNeedsUpdate = true; }
  }
  dispose() { (this.mesh.material as THREE.Material).dispose(); this.root.removeFromParent(); }
}
const BASE = P();
const BOTH = new Set(['chest0', 'chest1', 'chest2', 'chest3', 'chest4', 'core', 'bosscore', 'relic', 'relic2', 'crate', 'keg', 'pearl', 'maw', 'squeezebox', 'bottle', 'idol']);
export type { V };
