import * as THREE from 'three';
import { AB, armsGeo, FORE, HK, PIVOT, UPPER } from '../render/arms';
import { armsReady, ownArms } from '../render/people/ownarms';
import { dye, newSkin, personMat } from '../render/people/skin';
import { itemGeo } from '../render/items';
import { look as quality, M } from '../render/materials';
import { keys, Spring } from '../render/motion';
import { figureMat } from '../render/rig';
import type { Look } from '../render/sailor';
import { Swoosh } from '../render/swoosh';
import { kindOf, legend } from '../world/legends';
import { clamp, damp, lerp, sat, smooth, TAU } from '../core/math';

/**
 * What you see of yourself in first person: two arms with real fingers, and whatever they hold.
 *
 * Every pose first places the tool in front of the camera (x right, y up, z back, in metres), then the hands take hold
 * of the tool at fixed grips, and elbows follow. So fingers always touch what they hold, however wild the swing.
 * The whole thing is drawn a little smaller and closer than life so that it does not poke into walls.
 */
type V = [number, number, number];
/** Where a hand is: on the tool (grip point, direction of the thumb, from fingers to wrist), or free in front of the camera. */
interface Hold { /** 1 = on the tool */ on: number; g: V; d: V; u: V; /** the same in camera space */ fp: V; fd: V; fu: V; /** bend of fingers, index and thumb: 0 relaxed, 1 fist */ c: number; i: number; t: number; /** how far the wrist gives in to the direction of the forearm */ w: number; }
interface Pose { p: V; /** the way the tool points, and its upper side */ d: V; s: V; k: V; R: Hold; L: Hold; }
/** What the hands want to know about the body. All of it is optional; without it they simply stay calm. */
export interface HandState { swim?: boolean; under?: boolean; ground?: boolean; vy?: number; speed?: number; /** 0..1 looking through the spyglass */ zoom?: number; /** the line is out: waiting, or something pulls */ line?: '' | 'wait' | 'bite' | 'reel'; /** the blade is raised */ guard?: boolean; /** where the palms go under a caught fish: x, y, z, half the gap */ palms?: [number, number, number, number]; }

const AWAY: V = [0.36, -0.72, -0.3], hold = (): Hold => ({ on: 1, g: [0, 0, 0], d: [0, 0, -1], u: [0, 1, 0], fp: [0, 0, 0], fd: [0, 1, 0], fu: [0, 0, 1], c: 1, i: 1, t: 0.5, w: 0.5 });
/** Two-handed loads: half width where the hands are, height and distance of the middle, height of the hands on it. */
const LOAD: Record<string, [number, number, number, number]> = { chest0: [0.372, -0.36, -0.8, 0.075], chest1: [0.372, -0.36, -0.8, 0.075], chest2: [0.372, -0.36, -0.8, 0.075], chest3: [0.372, -0.37, -0.8, 0.075], chest4: [0.372, -0.38, -0.8, 0.075], crate: [0.315, -0.41, -0.8, 0.14], goose: [0.3, -0.5, -0.8, 0.14], keg: [0.285, -0.46, -0.72, 0.17], maw: [0.35, -0.3, -0.68, 0], ambergris: [0.3, -0.46, -0.72, 0.05], pearl: [0.225, -0.36, -0.64, 0], relic: [0.205, -0.38, -0.62, 0.03], relic2: [0.205, -0.34, -0.62, -0.02], idol: [0.15, -0.38, -0.62, -0.07], core: [0.132, -0.32, -0.56, 0], bosscore: [0.178, -0.42, -0.68, 0], bottle: [0.096, -0.26, -0.5, -0.02], fish: [0.07, -0.27, -0.5, 0] };
/** Sword cuts: time, place, direction of the blade, direction of its back. The edge always leads. */
const CUTS: { len: number; a: number; b: number; K: number[][] }[] = [
  { len: 0.56, a: 0.07, b: 0.27, K: [[0, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6], [0.07, 0.43, -0.07, -0.42, 0.66, 0.62, 0.1, 0.5, -0.55, 0.3], [0.11, 0.41, -0.05, -0.5, 0.75, 0.32, -0.5, 0.6, -0.1, 0.7], [0.16, 0.18, -0.11, -0.64, 0.05, 0.12, -1, 1, 0.1, 0], [0.21, -0.14, -0.18, -0.58, -0.82, -0.05, -0.5, 0.6, 0.15, -0.8], [0.28, -0.3, -0.24, -0.44, -0.97, -0.12, 0.12, 0.1, 0.25, -1], [0.38, -0.27, -0.26, -0.43, -0.9, 0.05, 0.1, 0.1, 0.4, -0.9], [0.56, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6]] },
  { len: 0.56, a: 0.07, b: 0.27, K: [[0, 0.1, -0.24, -0.46, -0.5, 0.5, -0.6, 0.2, 0.7, 0.4], [0.07, -0.24, -0.22, -0.4, -0.85, -0.1, 0.1, -0.3, 0.1, 0.9], [0.11, -0.22, -0.2, -0.5, -0.85, -0.18, -0.5, -0.6, -0.1, 0.9], [0.16, 0.06, -0.14, -0.64, -0.08, 0.06, -1, -1, -0.25, 0], [0.21, 0.32, -0.05, -0.56, 0.78, 0.34, -0.5, -0.5, -0.4, -0.75], [0.28, 0.44, 0.0, -0.42, 0.9, 0.55, 0.1, -0.2, -0.3, -1], [0.38, 0.43, -0.05, -0.42, 0.75, 0.7, 0, 0.1, 0, -1], [0.56, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6]] },
  { len: 0.78, a: 0.17, b: 0.34, K: [[0, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6], [0.1, 0.2, 0.02, -0.46, 0.02, 0.97, 0.05, 0.1, 0, 1], [0.17, 0.17, 0.12, -0.42, 0.05, 0.7, 0.7, 0, -0.6, 0.7], [0.21, 0.15, 0.09, -0.52, 0.02, 0.9, -0.35, 0, 0.35, 0.9], [0.25, 0.1, -0.08, -0.66, -0.03, 0.15, -1, 0, 1, 0.15], [0.3, 0.05, -0.28, -0.6, -0.08, -0.72, -0.7, 0, 0.7, -0.7], [0.38, 0.03, -0.36, -0.5, -0.1, -0.92, -0.3, 0, 0.3, -0.95], [0.5, 0.05, -0.35, -0.5, -0.12, -0.85, -0.45, 0, 0.45, -0.9], [0.78, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6]] },
  // thrust: drawn back to the hip, then straight out
  { len: 0.58, a: 9, b: 9, K: [[0, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6], [0.09, 0.3, -0.2, -0.3, 0.02, 0.16, -1, 0.35, 0.9, 0.15], [0.13, 0.22, -0.22, -0.48, -0.08, 0.2, -1, 0.3, 0.95, 0.1], [0.18, 0.13, -0.21, -0.74, -0.16, 0.24, -1, 0.5, 0.9, 0.1], [0.27, 0.13, -0.22, -0.73, -0.16, 0.23, -1, 0.5, 0.9, 0.1], [0.4, 0.24, -0.22, -0.52, 0, 0.35, -0.95, 0.4, 0.8, 0.3], [0.58, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6]] },
  // rising: from the left knee over the right shoulder, edge up
  { len: 0.6, a: 0.08, b: 0.28, K: [[0, -0.2, -0.3, -0.46, -0.8, -0.1, -0.5, -0.2, -0.8, 0.4], [0.08, -0.26, -0.34, -0.42, -0.8, -0.55, -0.15, 0.35, -0.75, 0.5], [0.12, -0.14, -0.27, -0.56, -0.66, -0.4, -0.62, 0.1, -0.85, 0.5], [0.17, 0.08, -0.14, -0.66, 0.02, 0.08, -1, -0.55, -0.8, -0.1], [0.22, 0.28, 0.02, -0.54, 0.62, 0.62, -0.48, -0.75, -0.25, -0.6], [0.29, 0.38, 0.1, -0.42, 0.72, 0.86, 0.05, -0.5, 0.35, -0.8], [0.4, 0.36, 0.0, -0.44, 0.45, 0.85, -0.15, -0.1, 0.25, -0.9], [0.6, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6]] },
  // sweep: level, from far right to far left
  { len: 0.82, a: 0.14, b: 0.38, K: [[0, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6], [0.09, 0.46, -0.14, -0.36, 0.9, 0.3, 0.1, 0.2, 0.2, 0.95], [0.14, 0.48, -0.12, -0.36, 0.95, 0.12, 0.2, 0.15, 0.1, 1], [0.2, 0.32, -0.12, -0.58, 0.62, 0.05, -0.8, 0.8, 0.12, 0.6], [0.25, 0.04, -0.13, -0.68, -0.08, 0.02, -1, 1, 0.14, -0.05], [0.3, -0.24, -0.15, -0.58, -0.8, 0, -0.6, 0.6, 0.12, -0.8], [0.37, -0.38, -0.17, -0.4, -0.97, 0, 0.25, -0.2, 0.12, -1], [0.5, -0.35, -0.2, -0.38, -0.95, 0.08, 0.2, -0.1, 0.3, -0.95], [0.82, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6]] },
  // lunge: a thrust with the whole run behind it
  { len: 0.76, a: 9, b: 9, K: [[0, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6], [0.08, 0.32, -0.16, -0.26, 0.0, 0.1, -1, 0.7, 0.7, 0.1], [0.16, 0.1, -0.19, -0.78, -0.14, 0.24, -1, 0.7, 0.75, 0.1], [0.36, 0.1, -0.21, -0.76, -0.14, 0.22, -1, 0.7, 0.75, 0.1], [0.52, 0.22, -0.22, -0.55, 0, 0.3, -0.95, 0.5, 0.8, 0.3], [0.76, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6]] },
  // plunge: both hands over the head, down with the fall
  { len: 0.84, a: 0.12, b: 0.32, K: [[0, 0.2, -0.08, -0.48, 0.05, 0.9, -0.3, 0.2, 0.4, 0.9], [0.1, 0.16, 0.05, -0.44, 0.02, 0.5, 0.86, 0, -0.85, 0.5], [0.15, 0.12, 0.03, -0.55, 0.02, 0.95, -0.2, 0, 0.2, 0.95], [0.2, 0.05, -0.06, -0.68, -0.02, 0.1, -1, 0, 1, 0.1], [0.26, 0.02, -0.32, -0.6, -0.04, -0.8, -0.6, 0, 0.6, -0.8], [0.46, 0.02, -0.36, -0.54, -0.05, -0.88, -0.45, 0, 0.45, -0.9], [0.84, 0.27, -0.25, -0.5, 0.05, 0.72, -0.69, 0.6, 0.5, 0.6]] },
];
/** Where the raised blade waits: across the view, edge towards the foe. */
const GUARD = [0.24, -0.13, -0.5, -0.9, 0.42, -0.2, 0.15, 0.1, 1];
/** Digging: plunge, lever, throw. */
const SH: number[] = [0.03, -0.2, -0.7, -0.5, 0.42, -0.75, 0.25, 0.9, 0.3], DIG: number[][] = [[0, ...SH], [0.09, 0.08, -0.04, -0.78, -0.12, -0.45, -0.88, 0.05, 0.88, -0.45], [0.19, 0.02, -0.24, -0.86, -0.04, -0.95, -0.3, 0, 0.3, -0.95], [0.25, 0.02, -0.27, -0.86, -0.04, -0.95, -0.32, 0, 0.3, -0.95], [0.35, 0.05, -0.33, -0.86, -0.06, -0.68, -0.73, 0, 0.73, -0.68], [0.46, 0.0, -0.12, -0.78, -0.4, 0.2, -0.88, 0.45, 0.85, 0], [0.54, -0.02, -0.08, -0.76, -0.66, 0.42, -0.6, 0.75, 0.35, -0.5], [0.72, ...SH]];
const SCOOP: number[][] = [[0, 0.16, -0.14, -0.6, -1, 0, 0, 0, 1, 0], [0.12, 0.08, -0.2, -0.68, -1, -0.1, 0, 0, 0.5, -0.85], [0.2, 0.05, -0.3, -0.58, -1, -0.1, 0, 0, 0.93, -0.3], [0.3, 0.06, 0.02, -0.55, -1, 0.05, 0, 0, 1, 0.2], [0.37, 0.1, 0.17, -0.68, -1, 0.1, 0.1, 0, 0.45, -0.9], [0.43, 0.14, 0.13, -0.76, -1, 0.1, 0.2, 0, -0.1, -1], [0.56, 0.16, -0.14, -0.6, -1, 0, 0, 0, 1, 0]];
const CAST: number[][] = [[0, 0.2, -0.26, -0.5, -0.1, 0.5, -0.85, 0, 0.85, 0.5], [0.13, 0.24, -0.06, -0.38, 0.12, 0.85, 0.5, 0, 0.5, -0.85], [0.2, 0.22, 0.0, -0.42, 0.06, 0.98, 0.1, 0, 0.1, -1], [0.28, 0.12, -0.12, -0.62, -0.04, 0.16, -1, 0, 1, 0.15], [0.36, 0.11, -0.2, -0.62, -0.05, 0.08, -1, 0, 1, 0.1], [0.62, 0.16, -0.26, -0.52, -0.07, 0.36, -0.93, 0, 0.93, 0.36]];
const CRAWL: number[][] = [[0, 0.36, -0.5, -0.2], [0.2, 0.42, -0.1, -0.36], [0.36, 0.27, -0.005, -0.62], [0.5, 0.12, -0.1, -0.84], [0.66, 0.13, -0.3, -0.74], [0.84, 0.27, -0.48, -0.45], [1, 0.36, -0.5, -0.2]], BREAST: number[][] = [[0, 0.07, -0.13, -0.86], [0.16, 0.1, -0.13, -0.86], [0.36, 0.42, -0.14, -0.72], [0.52, 0.44, -0.27, -0.5], [0.66, 0.16, -0.33, -0.4], [0.8, 0.07, -0.25, -0.52], [1, 0.07, -0.13, -0.86]];

const A = new THREE.Vector3(), W1 = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Vector3(), P = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), T = new THREE.Vector3(), H = new THREE.Vector3();
const I = new THREE.Matrix4(), K = new THREE.Matrix4(), O = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler(), qu = new THREE.Quaternion(), out: number[] = [];
const basis = (o: THREE.Matrix4, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, p: THREE.Vector3) => o.set(x.x, y.x, z.x, p.x, x.y, y.y, z.y, p.y, x.z, y.z, z.z, p.z, 0, 0, 0, 1);
const set = (v: V, x: number, y: number, z: number) => { v[0] = x; v[1] = y; v[2] = z; };
const turnZ = (o: THREE.Matrix4, p: V, s: number, rx: number, ry: number, rz: number) => o.compose(A.set(-s * p[0], p[1], p[2]), qu.setFromEuler(eu.set(rx, ry, rz, 'XYZ')), ONE);

export class Hands {
  root = new THREE.Group();
  /** Filled in by the game: tells the hands what the body is doing. */
  watch: (() => HandState) | null = null;
  /** Direct override, used by the test studio. */
  state: HandState | null = null;
  private ho = new THREE.Group(); private skin: ReturnType<typeof newSkin> | null = null; private item: THREE.Mesh | null = null; private extra: THREE.Mesh | null = null; private arms: THREE.Mesh | null = null; private bones = Array.from({ length: AB.n * 2 }, () => new THREE.Matrix4()); private lookNow: Look = [0, 0, 1, 1, 0, 0]; private lookKey = ''; private builtKey = '';
  private kind = ''; private want = ''; private low = 1; private o: Pose = { p: [0, 0, 0], d: [0, 0, -1], s: [0, 1, 0], k: [1, 1, 1], R: hold(), L: hold() }; private from: number[] | null = null; private fromT = 0; private shift: V[] = [[0, 0, 0], [0, 0, 0]]; private at: V[] = [[...AWAY], [-AWAY[0], AWAY[1], AWAY[2]]]; private ori = [new THREE.Quaternion(), new THREE.Quaternion()];
  private t = 0; private act = ''; private actT = 9; private guardK = 0; private clashT = 9; private clashHow = ''; private job = ''; private jobT = 9; private eatT = 9; private shotT = 9; private phase = 0; private walk = 0; private stroke = 0; private swimK = 0; private drawT = 0; private aimK = 0; private zoomK = 0; private squeeze = 0; private run = 0; private dash = 0; private air = 0;
  private sway = new Spring(190, 20, 0.3); private dip = new Spring(170, 15, 0.4); private kick = new Spring(210, 17, 1); private dangle = new Spring(70, 5, 0.8); private fell = 0; private trail = new Swoosh([0.93, 0.98, 1], 0.2, 1.15); private cutN = 0; private cutS = 1; private fan = new THREE.Vector3(); private tipWas = new THREE.Vector3();

  constructor(cam: THREE.Camera) { this.root.add(this.ho); this.ho.add(this.trail.mesh); cam.add(this.root); this.root.scale.setScalar(0.62); }
  look(l: Look) { const k = l.join(); if (k !== this.lookKey) { this.lookKey = k; this.lookNow = [...l]; } }
  /** Use what is in the hand: a cut, a dig, a cast. The job of bailing brings its own bucket (see `busy`). */
  swing(stroke = 0) { if (this.jobT < 0.3) { if (this.job === 'bucket') this.start('bail'); return; } this.drawT = 1.5; const k = this.want; if (k === 'sword') this.start('cut' + stroke); else this.start(k === 'shovel' ? 'dig' : k === 'bucket' ? 'bail' : k === 'rod' ? 'cast' : 'jab'); }
  /** A blow lands on the raised blade: it shakes, flicks the other blade away, or is beaten down. */
  clash(how: string) { this.clashT = 0; this.clashHow = how; this.kick.kick(how === 'block' ? 9 : 5, how === 'block' ? -3 : 4); this.drawT = 2; }
  recoil() { this.shotT = 0; this.drawT = 2; this.kick.kick(this.kind === 'scatter' ? 19 : 15, this.kind === 'scatter' ? 5 : 3.4); }
  doUse() { this.eatT = 0; }
  /** Called while the player holds the button for a job by hand; `what` is the icon of that job. */
  busy(what: string) { if (what !== 'bucket' && what !== 'plank' && what !== 'anchor') return; if (this.jobT > 0.3) this.t = 0; this.job = what; this.jobT = 0; }
  /** A cut passes so close to the eye that its sheet of light would be seen edge-on, so it is fanned out across the view. */
  private slash(dt: number, near: THREE.Vector3, tip: THREE.Vector3) {
    if (this.cutN++) { W1.copy(tip).sub(this.tipWas); if (W1.lengthSq() > 1e-6) this.fan.crossVectors(W1, tip).normalize(); } else this.fan.set(0, 0, 0);
    this.tipWas.copy(tip); W1.copy(near).sub(tip); const d = W1.dot(this.fan), want = 0.2; if (this.cutN === 2) this.cutS = d < 0 ? -1 : 1; const have = d * this.cutS; if (have < want) near.addScaledVector(this.fan, this.cutS * (want - have)); this.trail.update(dt, near, tip);
  }
  dispose() { this.trail.dispose(); this.arms?.geometry.dispose(); this.root.removeFromParent(); }

  /** Puts on the arms of the chosen look: the baked ones, or a plainer pair until their files are here. */
  private dress() {
    const l = this.lookNow, key = (this.lookKey || '-') + quality.hi; if (key === this.builtKey) return; const q = armsReady(l) ? ownArms(l, quality.hi) : null; if (!q && (this.baked || this.plainKey === key)) return; // still loading: go on with the pair we have
    if (this.arms) { this.ho.remove(this.arms); this.arms.geometry.dispose(); (this.arms.material as THREE.Material).dispose(); } const tint = { value: new THREE.Color(1, 1, 1) };
    if (q) { const s = (this.skin = newSkin()); dye(s, q.dyes); this.arms = new THREE.Mesh(q.g, personMat(this.bones, tint, s)); this.baked = true; this.builtKey = key; } else { this.arms = new THREE.Mesh(armsGeo(l, quality.hi ? 1 : 0.62), figureMat(this.bones, tint)); this.plainKey = key; }
    this.arms.frustumCulled = false; this.ho.add(this.arms);
  }
  private baked = false; private plainKey = '';
  private start(a: string) { const o = this.o; this.from = [...o.p, ...o.d, ...o.s]; this.fromT = 0; this.act = a; this.actT = 0; }
  private mesh(k: string) { const g = k ? itemGeo(k, !quality.hi) : null; if (!g) return null; const m = new THREE.Mesh(g, M.base); m.frustumCulled = false; m.matrixAutoUpdate = false; this.ho.add(m); return m; }
  private tool(row: number[]) { const o = this.o; for (let i = 0; i < 3; i++) { o.p[i] = row[i]; o.d[i] = row[i + 3]; o.s[i] = row[i + 6]; } }

  /** dx, dy: how far the view turned this frame. speed: on foot. */
  update(dt: number, kind: string, vis: boolean, speed: number, dx: number, dy: number, aim: boolean, playing: boolean) { const id = kind; kind = kindOf(id);
    this.root.visible = vis; if (!vis) { this.low = 1; return; } dt = Math.min(dt, 0.05); const w = this.state ?? this.watch?.() ?? {}, job = this.jobT < 0.3; this.jobT += dt; this.t += dt; this.actT += dt; this.clashT += dt; this.eatT += dt; this.shotT += dt; this.drawT -= dt;
    this.dress();
    // ── which tool: lower the old one, raise the new one ──
    const wet = !!w.swim && this.drawT < 0 && !(kind in LOAD); this.want = kind; const full = id; const next = job ? (this.job === 'bucket' ? 'bucket' : this.job === 'plank' ? 'plank' : '') : wet ? '' : kind;
    const nid = next && next === kind ? full : next; if (nid !== this.itemId) { this.low = Math.min(1, this.low + dt * 6.5); if (this.low >= 1 || !this.item) { this.kind = next; this.itemId = nid; this.low = 1; this.from = null; if (!job) this.act = ''; for (const k of ['item', 'extra'] as const) if (this[k]) { this.ho.remove(this[k]!); this[k] = null; } this.item = this.mesh(nid); { const l = legend(nid); this.trail.tint(...(l ? l.c : ([0.93, 0.98, 1] as [number, number, number]))); } if (next === 'plank' && job) this.extra = this.mesh('hammer'); this.aimK = 0; } } else this.low = Math.max(0, this.low - dt * 4.2);
    // ── the body underneath: steps, breath, falls and turns of the head ──
    const sp = w.swim ? w.speed ?? speed : speed, ground = w.ground ?? true; this.walk = damp(this.walk, w.swim ? 0 : sat(speed / 3.5), 7, dt); this.run = damp(this.run, w.swim ? 0 : smooth(3.9, 4.8, speed), 5, dt); this.dash = damp(this.dash, w.swim || this.act ? 0 : smooth(5.6, 7.2, speed), 8, dt); this.phase += dt * Math.PI * (speed > 0.3 ? 0.92 + 0.175 * speed : 0); this.swimK = damp(this.swimK, w.swim ? 1 : 0, 6, dt); this.air = damp(this.air, ground || w.swim ? 0 : 1, 8, dt); if (!ground) this.fell = Math.max(this.fell, -(w.vy ?? 0)); else if (this.fell > 0) { this.dip.kick(-Math.min(3.4, 0.5 + this.fell * 0.3)); this.fell = 0; }
    const inv = 1 / Math.max(dt, 0.008); this.sway.step(dt, clamp(-dx * inv * 0.03, -0.16, 0.16), clamp(-dy * inv * 0.028, -0.13, 0.13)); this.dip.step(dt, ground || w.swim ? 0 : clamp(-(w.vy ?? 0) * 0.008, -0.05, 0.06), 0); this.kick.step(dt, 0, 0); this.dangle.step(dt, clamp(speed * 0.02 + dy * inv * 0.05, -0.4, 0.4), clamp(dx * inv * 0.07, -0.5, 0.5));
    this.guardK = damp(this.guardK, w.guard && this.kind === 'sword' ? 1 : 0, w.guard ? 20 : 11, dt); this.aimK = damp(this.aimK, aim && (this.kind === 'pistol' || this.kind === 'scatter') && (this.shotT < 0.3 || !this.loading()) ? 1 : 0, 13, dt); this.zoomK = damp(this.zoomK, this.kind === 'spyglass' ? Math.max(w.zoom ?? 0, aim ? 1 : 0) : 0, 14, dt);
    const o = this.o; for (const h of [o.R, o.L]) { h.on = 1; h.c = h.i = 1; h.t = 0.5; h.w = 0.5; } set(o.k, 1, 1, 1); this.rest(o.L, -1); this.pose(dt, playing, job); if (this.swimK > 0.02 && !this.kind) this.strokes(dt, sp, !!w.under);
    // a new move starts from wherever the tool was
    if (this.from) { this.fromT += dt; const k = smooth(0, 0.09, this.fromT), f = this.from; if (k >= 1) this.from = null; else for (let i = 0; i < 3; i++) { o.p[i] = lerp(f[i], o.p[i], k); o.d[i] = lerp(f[i + 3], o.d[i], k); o.s[i] = lerp(f[i + 6], o.s[i], k); } }
    const ph = this.phase, st = this.walk * (1 - this.aimK * 0.75), br = Math.sin(this.t * 1.5), lo = this.low * this.low * (3 - 2 * this.low), heavy = this.kind in LOAD ? 1.5 : 1, stepped = Math.abs(Math.sin(ph));
    this.ho.position.set(Math.cos(ph) * 0.013 * st * heavy + this.sway.x * 0.22, -lo * 0.46 + (stepped - 0.6) * 0.016 * st * heavy + br * 0.0028 + this.dip.x * 0.3 - this.run * 0.012, this.run * 0.02); this.ho.rotation.set(this.sway.z * 0.5 - lo * 0.45 + br * 0.003 + (stepped - 0.5) * 0.012 * st, this.sway.x * 0.55 + Math.cos(ph) * 0.008 * st, this.sway.x * 0.35 - Math.cos(ph) * 0.014 * st, 'YXZ');
    if (this.dash > 0.01) { const q = this.dash, c = Math.cos(ph); this.ho.position.x += (c * 0.05 - 0.02) * q; this.ho.position.y += (-0.05 + 0.028 * Math.cos(ph * 2)) * q; this.ho.position.z += 0.04 * q * Math.sin(ph); this.ho.rotation.x += (-0.16 + 0.07 * Math.cos(ph * 2)) * q; this.ho.rotation.y += (0.2 + c * 0.07) * q; this.ho.rotation.z += (0.12 - c * 0.1) * q; } // running: the tool swings low across the body
    // ── the tool, then hands, then elbows ──
    P.set(...o.p); Z.set(-o.d[0], -o.d[1], -o.d[2]).normalize(); Y.set(...o.s); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z); basis(I, X, Y, Z, P);
    if (this.item) { this.item.matrix.copy(I).scale(A.set(...o.k)); if ((this.kind === 'bucket' && (this.act !== 'bail' || this.actT > 0.56)) || this.kind === 'lantern') { K.makeRotationFromEuler(eu.set(this.dangle.x * 0.6, 0, this.dangle.z * 0.6)); this.item.matrix.multiply(K); } this.item.matrixWorldNeedsUpdate = true; }
    this.solve(0, o.L, dt); this.solve(1, o.R, dt); if (this.extra) { this.extra.matrix.copy(this.bones2).multiply(K.makeTranslation(-0.034 * HK, -0.064 * HK, 0)); this.extra.matrixWorldNeedsUpdate = true; }
    // the blade leaves a trail while it cuts
    const cut = this.act.startsWith('cut') && this.kind === 'sword' ? CUTS[+this.act[3]] : null; if (cut && this.actT > cut.a && this.actT < cut.b + 0.03) this.slash(dt, A.set(0, 0.03, -0.38).applyMatrix4(I), C.set(0, 0.125, -0.8).applyMatrix4(I)); else { this.cutN = 0; this.trail.update(dt, null); }
  }
  /** A place on the blade, 0 at the guard .. 1 at the tip, in the world. */
  along(t: number, out: THREE.Vector3) { if (!this.item || !this.root.visible || this.low > 0.3) return false; this.ho.updateWorldMatrix(true, false); out.set((Math.random() - 0.5) * 0.02, 0.05 * t + (Math.random() - 0.5) * 0.05, -0.08 - 0.72 * t).applyMatrix4(this.item.matrix).applyMatrix4(this.ho.matrixWorld); return true; }
  private itemId = '';
  private loading() { return this.kind === 'pistol' ? this.shotT < 1.35 : this.kind === 'scatter' ? this.shotT < 2 : false; }
  private bones2 = new THREE.Matrix4();

  /** Arm out of the way; when running, fists pump in and out of view. */
  private rest(h: Hold, s: number) { const q = Math.sin(this.phase) * s, r = this.run, a = this.air; h.on = 0; set(h.fp, s * (0.34 - 0.05 * r), lerp(AWAY[1], -0.37 + 0.07 * q, Math.max(r, a * 0.9)) + a * 0.07, -0.36 - 0.12 * q * r - a * 0.12); set(h.fd, -s * 0.35, 1, -0.1 - a * 0.3); set(h.fu, s * 0.1 + s * a * 0.3, -0.25 - 0.4 * q * r + a * 0.2, 1); h.c = 1 - a * 0.85; h.i = 1 - a * 0.9; h.t = 0.8 - a * 0.7; h.w = 0.2; }

  /** Where the tool and both hands are for the thing in hand. */
  private pose(dt: number, playing: boolean, job: boolean) {
    const { o, t, act, actT } = this, { R, L } = o, r = this.run, k = this.kind;
    if (k in LOAD) { // a heavy load in both arms: it lags and tips with every step
      const [wd, y, z, hy] = LOAD[k], sw = Math.cos(this.phase) * this.walk; set(o.p, sw * 0.012 - this.sway.x * 0.1, y + 0.02 * Math.sin(this.phase * 2) * this.walk, z); set(o.d, 0.02 * sw, 0.16, -1); set(o.s, sw * 0.045 + this.sway.x * 0.3, 1, 0.16);
      for (const [h, s] of [[R, 1], [L, -1]] as [Hold, number][]) { const big = wd > 0.25; h.on = 1; set(h.g, s * (wd + 0.002), hy, big ? 0.1 : 0.05); set(h.d, -s * 0.25, 1, -0.15); set(h.u, s * 0.1, -0.1, 1); h.c = big ? -0.35 : 0.02; h.i = big ? -0.4 : -0.05; h.t = big ? 0.25 : 0; h.w = 0.12; } return; }
    if (k === 'catch') { // a fish lying across both palms; render/tackle.ts draws the fish itself
      const q = (this.state ?? this.watch?.() ?? {}).palms ?? [0, -0.2, -0.55, 0.1], z = this.root.scale.z; set(o.p, q[0] / z, q[1] / z, q[2] / z); set(o.d, 0, 0, -1); set(o.s, 0, 1, 0);
      for (const [h, s] of [[R, 1], [L, -1]] as [Hold, number][]) { h.on = 1; set(h.g, s * q[3] / z, 0.01 * Math.sin(t * 1.7), 0); set(h.d, s, 0.35, -0.1); set(h.u, s * 0.45, -0.5, 1); h.c = h.i = 0.3; h.t = 0.05; h.w = 0.2; } return; }
    if (k === 'fin') { // both hands on a dolphin's back fin; render/pals.ts draws the animal
      const pull = 0.012 * Math.sin(t * 5.2); set(o.p, 0.02, -0.2 + pull, -0.62); set(o.d, 0, 0.3, -1); set(o.s, 0, 1, 0.3);
      for (const [h, s] of [[R, 1], [L, -1]] as [Hold, number][]) { h.on = 1; set(h.g, s * 0.035, s > 0 ? 0.05 : -0.03, s > 0 ? 0 : 0.07); set(h.d, -s * 0.2, 0.9, 0.3); set(h.u, s * 0.7, -0.35, 0.75); h.c = h.i = 0.75; h.t = 0.5; h.w = 0.4; } return; }
    switch (k) {
      case 'sword': { set(R.g, 0, 0, 0.006); set(R.d, 0, 0.36, -0.93); set(R.u, 0, 0.93, 0.36); R.c = 1.12; R.i = 1.05; R.t = 0.75; R.w = 0.7; const c = act.startsWith('cut') ? CUTS[+act[3]] : null; if (c && actT < c.len) this.tool(keys(c.K, actT, out)); else this.tool([0.3 + 0.004 * Math.sin(t * 0.9) - r * 0.03, -0.275 - r * 0.02, -0.5 + r * 0.04, 0.14 - r * 0.5, 0.66, -0.73 + r * 0.25, 0.6, 0.5, 0.6]); const q = this.guardK * (c && actT < c.len ? 0 : 1); if (q > 0.01) { // the left hand lies behind the blade and holds against it
          for (let i = 0; i < 3; i++) { o.p[i] = lerp(o.p[i], GUARD[i], q); o.d[i] = lerp(o.d[i], GUARD[i + 3], q); o.s[i] = lerp(o.s[i], GUARD[i + 6], q); } const e = this.clashT, kx = this.kick.x; o.p[2] += kx * 0.16; o.p[1] -= kx * 0.05; o.d[0] += this.kick.z * 0.2; if (this.clashHow === 'parry' && e < 0.34) { const u = smooth(0, 0.07, e) * (1 - smooth(0.14, 0.34, e)); o.p[0] += 0.1 * u; o.p[1] += 0.13 * u; o.p[2] -= 0.14 * u; o.d[0] += 0.9 * u; o.d[1] += 0.7 * u; } if (this.clashHow === 'break' && e < 0.5) { const u = smooth(0, 0.08, e) * (1 - smooth(0.25, 0.5, e)); o.p[1] -= 0.3 * u; o.p[0] += 0.12 * u; }
          A.set(-0.006, 0.075, -0.46); this.ghost(A); L.on = 0; L.fp[0] = lerp(L.fp[0], A.x, q); L.fp[1] = lerp(L.fp[1], A.y, q); L.fp[2] = lerp(L.fp[2], A.z + 0.02, q); set(L.fd, lerp(L.fd[0], -0.25, q), lerp(L.fd[1], 1, q), lerp(L.fd[2], 0.1, q)); set(L.fu, lerp(L.fu[0], -0.35, q), lerp(L.fu[1], -0.5, q), lerp(L.fu[2], 0.85, q)); L.c = L.i = lerp(L.c, 0.08, q); L.t = lerp(L.t, 0.05, q); L.w = 0.3; } break; }
      case 'pistol': case 'scatter': this.gun(k === 'scatter', r); break;
      case 'shovel': { if (act === 'dig' && actT < 0.72) this.tool(keys(DIG, actT, out)); else { this.tool(SH); o.p[1] -= r * 0.03; } set(R.g, 0, 0, 0.3); set(R.d, 0, 0, -1); set(R.u, 0.75, 0.6, 0); R.w = 0.85; R.c = R.i = 1.08; R.t = 0.8; L.on = 1; set(L.g, 0, 0, -0.16); set(L.d, 0, 0, -1); set(L.u, -0.9, -0.1, 0); L.c = L.i = 1.08; L.t = 0.8; L.w = 0.8; break; }
      case 'spyglass': { const z = this.zoomK; this.tool([lerp(0.2, 0.035, z), lerp(-0.2, -0.03, z) - r * 0.03, lerp(-0.46, -0.34, z), lerp(-0.28, 0, z), lerp(0.42, 0, z), -0.9, 0.05, 1, 0.3]); set(R.g, 0.012, -0.012, -0.03); set(R.d, 0, 0, -1); set(R.u, 0.7, 0.6, 0); R.c = R.i = 0.66; R.t = 0.35; R.w = 0.8; if (z > 0.05) { L.on = 0; L.fp[0] = lerp(L.fp[0], -0.03, z); L.fp[1] = lerp(L.fp[1], -0.075, z); L.fp[2] = lerp(L.fp[2], -0.5, z); set(L.fd, 0.3, 0.1, -1); set(L.fu, -0.8, -0.6, 0.2); L.c = L.i = 0.66; L.t = 0.3; } break; }
      case 'bucket': { set(R.g, 0, 0, 0); set(R.d, 0, 0, -1); set(R.u, -0.8, 0.6, 0); R.c = R.i = 1.2; R.t = 0.8; R.w = 0.35; if (job || (act === 'bail' && actT < 0.56)) { const q = act === 'bail' && actT < 0.56 ? actT : 0; this.tool(keys(SCOOP, q, out)); L.on = q < 0.33 ? 1 : 0; if (L.on) { set(L.g, -0.05, -0.44, -0.03); set(L.d, 0.1, 0.1, -1); set(L.u, -1, -0.1, -0.1); L.c = L.i = -0.3; L.t = 0; L.w = 0.25; } } else this.tool([0.24, -0.1 - r * 0.03, -0.66, -1, 0, 0.1, 0, 1, 0]); break; }
      case 'plank': if (job) { // hold it over the hole and hit it with a hammer
        const q = (t * 2.6) % 1, hit = smooth(0.5, 0.62, q) * (1 - smooth(0.66, 1, q)), up = smooth(0, 0.5, q) * (1 - smooth(0.5, 0.62, q)); set(o.p, -0.02, -0.06 - hit * 0.004, -0.7 - hit * 0.008); set(o.d, -1, 0.04, 0.05); set(o.s, 0.05, 0.02, 1); L.on = 1; set(L.g, 0.03, 0.022, -0.34); set(L.d, -0.3, 0, 1); set(L.u, -0.8, 0.5, 0); L.c = L.i = 0; L.t = 0; L.w = 0.5; R.on = 0; set(R.fp, 0.25 + up * 0.05, -0.09 + up * 0.13, -0.56 + up * 0.13); set(R.fd, -0.62 + up * 0.35, 0.35 + up * 0.75, -0.55 + up * 0.5); set(R.fu, 0.3, -0.7, 0.75); R.c = R.i = 1.15; R.t = 0.8; R.w = 0.3; }
        else { this.tool([0.06, -0.27, -0.6, -0.55, 0.3, -0.75, 0.3, 0.9, 0.2]); set(R.g, 0.045, -0.021, 0.1); set(R.d, 0, 0.1, -1); set(R.u, 1, -0.1, 0.1); R.c = R.i = -0.2; R.w = 0.25; L.on = 1; set(L.g, -0.045, -0.021, -0.3); set(L.d, 0, 0.1, -1); set(L.u, -1, -0.1, 0); L.c = L.i = -0.2; L.t = 0.1; L.w = 0.25; } break;
      case 'squeezebox': { if (playing) this.squeeze += dt * 4.3; const q = Math.sin(this.squeeze), x = 1 + (playing ? 0.38 * q + 0.22 : 0.05); set(o.p, 0.012 * q, -0.24 + (playing ? 0.012 * Math.abs(q) : 0), -0.56); set(o.d, 0, 0.12, -1); set(o.s, 0.03 * q, 1, 0.12); set(o.k, x, 1, 1); for (const [h, s] of [[R, 1], [L, -1]] as [Hold, number][]) { h.on = 1; const a = s * (q * 0.5 + 0.5) * (playing ? 0.3 : 0.06); set(h.g, s * 0.2, -0.005, 0.02); set(h.d, a, 1, -0.35); set(h.u, s * 0.25, 0.3, 1); const tap = (n: number) => (playing ? 0.32 * Math.max(0, Math.sin(this.squeeze * n + s)) : 0); h.c = 0.25 + tap(3.1); h.i = 0.2 + tap(2.3); h.t = 0.2; h.w = 0.25; } break; }
      case 'rod': this.fishing(); break;
      case 'fruit': { const e = this.eatT, q = e < 1.05 ? 1 : 0, up = q * smooth(0, 0.16, e) * (1 - smooth(0.62, 0.78, e)), bite = q * (Math.exp(-(((e - 0.24) / 0.05) ** 2)) + Math.exp(-(((e - 0.48) / 0.05) ** 2))); const left = e > 0.74 ? 1 : 1 - 0.2 * smooth(0.22, 0.27, e) * q - 0.3 * smooth(0.46, 0.51, e) * q, fresh = q ? 1 - smooth(0.6, 0.72, e) + smooth(0.8, 1.05, e) : 1;
        this.tool([lerp(0.21, 0.035, up), lerp(-0.17, -0.115, up) - (1 - fresh) * 0.34 + bite * 0.016, lerp(-0.47, -0.25, up), -0.1, 0.1 + 0.55 * up + bite * 0.25, -1, -0.15, 1, 0.1 + 0.5 * up]); set(o.k, left, left, left); set(R.g, 0.032, -0.036, 0.0); set(R.d, -0.2, 0.45, -0.85); set(R.u, 0.75, -0.25, 0.5); R.c = 0.42; R.i = 0.34; R.t = 0.05; R.w = 0.55; break; }
      case 'lantern': this.tool([0.27, -0.03 - r * 0.03, -0.62, -1, 0, 0.1, 0, 1, 0]); set(R.g, 0, 0, 0); set(R.d, 0, 0, -1); set(R.u, -0.8, 0.6, 0); R.c = R.i = 1.15; R.w = 0.5; break;
      default: // empty hands
        this.rest(R, 1); if (job && this.job === 'anchor') for (const [h, s] of [[R, 1], [L, -1]] as [Hold, number][]) { const q = (t * 1.5 + (s > 0 ? 0 : 0.5)) % 1, pull = smooth(0, 0.5, q) * (1 - smooth(0.55, 0.98, q)), let_ = smooth(0.55, 0.65, q) * (1 - smooth(0.9, 1, q)); set(h.fp, s * 0.1 + 0.02, -0.02 - pull * 0.3 + let_ * 0.02, -0.66 + pull * 0.26 - let_ * 0.05); set(h.fd, -s * 0.2, 0.95, -0.3); set(h.fu, s * 0.35, -0.35, 0.95); h.c = h.i = 1.1 - let_ * 0.9; h.t = 0.8 - let_ * 0.6; h.w = 0.3; }
    }
  }
  /** Pistol and blunderbuss: carry, aim, recoil and the small ceremony of loading. */
  private gun(big: boolean, r: number) {
    const { o, aimK: a, shotT: q } = this, { R, L } = o, kx = this.kick.x, kz = this.kick.z, len = big ? 2 : 1.35, load = smooth(0.34, 0.55, q) * (1 - smooth(len - 0.24, len - 0.02, q)), ram = load > 0.3 ? Math.sin(((q - 0.55) / (len - 0.85)) * TAU * 2 - 1.2) : 0;
    this.tool(big ? [lerp(0.17, 0.0, a), lerp(-0.2, -0.125, a) - r * 0.03, lerp(-0.5, -0.46, a), lerp(-0.1 - r * 0.3, 0, a), lerp(0.1 + r * 0.25, 0.03, a), -1, -0.12 * (1 - a), 1, 0.05] : [lerp(0.2, 0.0, a), lerp(-0.18, -0.1, a) - r * 0.02, lerp(-0.5, -0.5, a), lerp(-0.08 - r * 0.2, 0, a), lerp(0.12 + r * 0.5, 0.015, a), -1, lerp(-0.2, 0, a), 1, 0.1]);
    const L0 = big ? [0.1, -0.3, -0.58, -0.42, 0.72, -0.55, 0.3, 0.5, 0.6] : [0.1, -0.24, -0.46, -0.5, 0.62, -0.6, 0.35, 0.6, 0.5]; for (let i = 0; i < 3; i++) { o.p[i] = lerp(o.p[i], L0[i], load); o.d[i] = lerp(o.d[i], L0[i + 3], load); o.s[i] = lerp(o.s[i], L0[i + 6], load); } // muzzle up while loading
    o.p[2] += kx * 0.22; o.p[1] += kx * 0.07; o.d[1] += kx * 1.35; o.d[0] += kz * 0.18; o.s[2] += kx * 1.35; o.p[1] -= load * Math.abs(ram) * 0.006;
    if (big) { set(R.g, 0.0, -0.014, 0.075); set(R.d, 0, 0.62, -0.78); set(R.u, 0.45, 0.35, 0.75); } else { set(R.g, 0, -0.045, 0.032); set(R.d, 0, 0.85, -0.52); set(R.u, 0.05, 0.52, 0.85); } R.c = 1.02; R.i = 0.5 + (q < 0.12 ? 0.3 : 0); R.t = 0.55; R.w = 0.45;
    // left hand: under the barrel of the big gun; with the ramrod when loading
    const mz = big ? -0.62 : -0.35; if (big) { L.on = 1; set(L.g, 0, 0.0, lerp(-0.27, mz - 0.05 - 0.07 * ram, load)); set(L.d, 0, 0.15 * load, -1); set(L.u, -0.95, lerp(-0.25, 0.3, load), 0.1); L.c = L.i = lerp(0.62, 1, load); L.t = 0.15 + load * 0.4; L.w = 0.55; if (load > 0) L.g[1] = lerp(0, 0.05, load); }
    else if (load > 0.001) { A.set(0, 0.05, mz - 0.05 - 0.05 * ram); this.ghost(A); L.fp[0] = lerp(L.fp[0], A.x, load); L.fp[1] = lerp(L.fp[1], A.y, load); L.fp[2] = lerp(L.fp[2], A.z, load); set(L.fd, lerp(L.fd[0], -0.35, load), lerp(L.fd[1], 0.75, load), lerp(L.fd[2], -0.5, load)); set(L.fu, lerp(L.fu[0], -0.75, load), -0.35, lerp(L.fu[2], 0.5, load)); L.c = L.i = 0.95; L.t = 0.5; L.w = 0.35; }
  }
  /** A point of the tool, in front of the camera, for a hand that is only visiting. */
  private ghost(v: THREE.Vector3) { const o = this.o; Z.set(-o.d[0], -o.d[1], -o.d[2]).normalize(); Y.set(...o.s); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z); basis(K, X, Y, Z, P.set(...o.p)); v.applyMatrix4(K); }
  private fishing() {
    const { o, t, act, actT } = this, { R, L } = o, line = (this.state ?? this.watch?.() ?? {}).line ?? ''; set(R.g, 0, 0, 0.06); set(R.d, 0, 0.25, -0.97); set(R.u, 0.1, 0.97, 0.25); R.c = R.i = 1.1; R.t = 0.6; R.w = 0.75;
    if (act === 'cast' && actT < 0.62) this.tool(keys(CAST, actT, out)); else if (!line) this.tool([0.2, -0.26 - this.run * 0.03, -0.5, -0.1, 0.5, -0.85, 0, 0.85, 0.5]); else { const pull = line === 'wait' ? 0 : line === 'bite' ? 0.5 + 0.5 * Math.sin(t * 23) * Math.sin(t * 7) : 0.6 + 0.25 * Math.sin(t * 5); this.tool([0.15, -0.26 + pull * 0.02, -0.52 + pull * 0.03, -0.07, 0.36 + (line === 'reel' ? 0.35 : -0.1) * pull + 0.01 * Math.sin(t * 1.3), -0.93, 0, 0.93, 0.36]); }
    if (line || act === 'cast') { const k = act === 'cast' && actT < 0.62 ? smooth(0.3, 0.6, actT) : 1, a = line === 'reel' ? t * 11 : 0.6; A.set(-0.055, -0.05 + Math.sin(a) * 0.032, -0.035 + Math.cos(a) * 0.032); this.ghost(A); L.on = 0; for (let i = 0; i < 3; i++) L.fp[i] = lerp(L.fp[i], A.getComponent(i), k); set(L.fd, 0.45, 0.45, -0.75); set(L.fu, -0.75, -0.35, 0.55); L.c = 0.95; L.i = 0.8; L.t = 0.7; L.w = 0.35; }
  }
  /** Swimming: a crawl on the surface, wide breast strokes below it, calm sculling when still. */
  private strokes(dt: number, speed: number, under: boolean) {
    const go = smooth(0.6, 2, speed), { R, L } = this.o, k = this.swimK; this.stroke = (this.stroke + dt * lerp(0.32, under ? 0.62 : 0.72, go)) % 1;
    for (const [h, s] of [[R, 1], [L, -1]] as [Hold, number][]) { h.on = 0; const f = under ? this.stroke : (this.stroke + (s > 0 ? 0 : 0.5)) % 1, v = keys(under ? BREAST : CRAWL, f, out), q = this.stroke * TAU, cx = 0.3 + 0.07 * Math.sin(q), cy = -0.33 + 0.02 * Math.cos(q * 2), cz = -0.56 + 0.05 * Math.cos(q);
      const press = under ? smooth(0.14, 0.3, f) * (1 - smooth(0.58, 0.74, f)) : smooth(0.48, 0.66, f) * (1 - smooth(0.86, 1, f)), lift = under ? 0 : smooth(0.02, 0.2, f) * (1 - smooth(0.34, 0.5, f)); set(h.fp, s * lerp(h.fp[0] * s, lerp(cx, v[0], go), k), lerp(h.fp[1], lerp(cy, v[1], go), k), lerp(h.fp[2], lerp(cz, v[2], go), k));
      set(h.fd, -s * 1, under ? -0.75 * press * go + 0.1 : 0.15 + 0.25 * lift * go, under ? 0.2 - 0.5 * press * go : -0.15); set(h.fu, s * lerp(0.25 + 0.2 * Math.sin(q), under ? 0.55 * press : 0.12, go), lerp(0.05, 1.05 * press - 0.45 * lift - 0.22, go), 1 - 0.3 * press * go); h.c = h.i = lerp(0.12, 0.02 + lift * 0.35 * go, k); h.t = -0.1; h.w = 0.2; }
  }

  /** From grip to fingers: place the hand, then bend the arm towards it. */
  private solve(i: number, h: Hold, dt: number) {
    const s = i ? 1 : -1, B = this.bones, b = i * AB.n; if (h.on > 0.5) { T.set(...h.g).multiply(A.set(...this.o.k)).applyMatrix4(I); D.set(...h.d).transformDirection(I); U.set(...h.u).transformDirection(I); } else { T.set(...h.fp); D.set(...h.fd).normalize(); U.set(...h.fu).normalize(); }
    // shoulder below the picture; the elbow hangs out to the side
    S.set(s * (i && (this.kind === 'lantern' || this.kind === 'bucket') ? 0.46 : 0.24), -0.34, 0.1); /* what hangs from the hand should not hang behind the sleeve */ W.copy(S).add(T).multiplyScalar(0.5); W.x += s * 0.14; W.y -= 0.2; W.z += 0.05; W.sub(T).normalize(); U.addScaledVector(W, h.w).normalize(); D.addScaledVector(U, -D.dot(U)).normalize();
    Z.copy(D).negate(); X.crossVectors(U, Z); P.copy(T).addScaledVector(U, 0.064 * HK).addScaledVector(X, s * (this.kind in LOAD ? 0.026 : 0.034) * HK);
    // hands glide to a new hold instead of jumping there; on a moving tool they stay put
    basis(K, X, U, Z, P); qu.setFromRotationMatrix(K); const at = this.at[i], sh = this.shift[i], was = this.grip[i], now = h.on > 0.5 ? 1 : 0; if (now !== was && this.low < 0.98) for (let c = 0; c < 3; c++) sh[c] = at[c] - P.getComponent(c); else if (this.low >= 0.98) set(sh, 0, 0, 0); this.grip[i] = now; const de = Math.exp(-13 * dt); for (let c = 0; c < 3; c++) { sh[c] *= de; P.setComponent(c, P.getComponent(c) + sh[c]); at[c] = P.getComponent(c); } const far = Math.hypot(...sh); if (far > 0.004) { this.ori[i].slerp(qu, 1 - Math.exp(-16 * dt)); K.compose(P, this.ori[i], ONE); } else { this.ori[i].copy(qu); K.setPosition(P); }
    B[b + AB.hand].copy(K); if (i) this.bones2.copy(K);
    // two bones; if the reach is too long the shoulder comes along
    W.copy(P).sub(S); let l = W.length(); const mx = (UPPER + FORE) * 0.985; if (l > mx) { S.addScaledVector(W, (l - mx) / l); W.copy(P).sub(S); l = mx; } W.normalize(); const a = (UPPER * UPPER - FORE * FORE + l * l) / (2 * l), hh = Math.sqrt(Math.max(0, UPPER * UPPER - a * a)); H.set(s * 0.75, -0.8, 0.25); H.addScaledVector(W, -H.dot(W)).normalize(); E.copy(S).addScaledVector(W, a).addScaledVector(H, hh); H.cross(W).normalize();
    const bone = (o: THREE.Matrix4, from: THREE.Vector3, to: THREE.Vector3) => { Y.copy(from).sub(to).normalize(); X.copy(H).addScaledVector(Y, -H.dot(Y)).normalize(); Z.crossVectors(X, Y); basis(o, X, Y, Z, to); }; // origin at the lower end, as modelled
    bone(B[b + AB.upper], S, E); B[b + AB.upper].multiply(K.makeTranslation(0, -FORE, 0)); bone(B[b + AB.fore], E, P); // the sleeve turns half way with the hand
    { U.setFromMatrixColumn(B[b + AB.hand], 2); Y.setFromMatrixColumn(B[b + AB.fore], 1); U.addScaledVector(Y, -U.dot(Y)); if (U.lengthSq() > 0.02) { U.normalize(); X.setFromMatrixColumn(B[b + AB.fore], 0); Z.setFromMatrixColumn(B[b + AB.fore], 2); const an = Math.atan2(U.dot(X), U.dot(Z)); B[b + AB.fore].multiply(K.makeRotationY(an * 0.8)); } }
    // fingers: knuckles and middle joints
    const M4 = B[b + AB.hand], f = (id: number, par: number, rx: number, ry: number, rz: number) => { const p = PIVOT[id], q = par === AB.hand ? [0, 0, 0] : PIVOT[par]; turnZ(O, [p[0] - q[0], p[1] - q[1], p[2] - q[2]], s, rx, ry, rz); B[b + id].multiplyMatrices(par === AB.hand ? M4 : this.raw[b + par], O); this.raw[b + id].copy(B[b + id]); };
    f(AB.fing, AB.hand, 0, 0, -s * h.c * 0.78); f(AB.tip, AB.fing, 0, 0, -s * h.c * 0.82); f(AB.ring, AB.hand, 0, 0, -s * (h.c * 0.8 + 0.02)); f(AB.ringTip, AB.ring, 0, 0, -s * h.c * 0.84); f(AB.little, AB.hand, 0, 0, -s * (h.c * 0.82 + 0.04)); f(AB.littleTip, AB.little, 0, 0, -s * h.c * 0.86); f(AB.index, AB.hand, 0, 0, -s * h.i * 0.78); f(AB.indexTip, AB.index, 0, 0, -s * h.i * 0.82); f(AB.thumb, AB.hand, -h.t * 0.18, 0, -s * h.t * 0.42); f(AB.thumbTip, AB.thumb, 0, 0, -s * h.t * 0.75);
    for (let id: number = AB.fing; id < AB.n; id++) { const p = PIVOT[id]; B[b + id].multiply(K.makeTranslation(s * p[0], -p[1], -p[2])); }
  }
  private raw = Array.from({ length: AB.n * 2 }, () => new THREE.Matrix4()); private grip = [1, 1];
}
