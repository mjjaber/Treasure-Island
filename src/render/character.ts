import * as THREE from 'three';
import { G, look as quality, M } from './materials';
import { arm, B, Figure, figureMat, NB } from './rig';
import { Look, Role, sailor } from './sailor';
import { drifter, driftRecipe, glowOf, isCaptain } from './drifter';
import { drift, Pose, Solver, Spring } from './motion';
import * as V from './moves';
import { folkRecipe } from './people/folk';
import { HABITS } from './people/habits';
import * as H from './haunt';
import { gripOf, itemGeo } from './items';
import { kindOf, legend } from '../world/legends';
import { Swoosh } from './swoosh';
import { assemble, Recipe } from './people/assemble';
import { part as baked, ready, seen, unwant, want } from './people/pages';
import { drowned, dye, Ember, ink, SLOT, newSkin, personMat } from './people/skin';
import { PIECE } from './people/wreck';
import { personJoints, recipe } from './people/wardrobe';
import { standIn } from './people/standin';
import { clamp, damp, hyp, lerp, sat, smooth, wrapPi } from '../core/math';

import { Cloak } from './cloak';
export { COATS, HAIRS, SKINS } from './sailor';
export type { Look, Role } from './sailor';
export const HATS = [{ name: 'Bare head', cost: 0 }, { name: 'Headscarf', cost: 0 }, { name: 'Wool cap', cost: 120 }, { name: 'Straw brim', cost: 200 }, { name: "Captain's hat", cost: 600 }, { name: 'Lantern helm', cost: 1100 }, { name: 'Crab crown', cost: 1800 }];
export type Anim = 'idle' | 'walk' | 'air' | 'swim' | 'helm' | 'cannon' | 'carry' | 'dig' | 'attack' | 'dead' | 'dance' | 'wave' | 'play' | 'fish' | 'hoist' | 'eat' | 'aim' | 'cheer' | 'sit' | 'cast' | 'reel' | 'show' | 'climb' | 'tow';

type Move = (p: Pose, m: V.Mood, k: Solver) => void;
/** What a body is doing: the movement, how long it takes to get into it, and for one-off actions when it ends. */
interface Act { f: Move; in: number; len?: number; }
const A = (f: Move, into = 0.2, len?: number): Act => ({ f, in: into, len });
const SAILOR: Record<string, Act> = {
  idle: A(V.idle, 0.24), air: A(V.air, 0.1), swim: A(V.swim, 0.3), helm: A(V.helm, 0.3), cannon: A(V.cannon, 0.3), dig: A(V.dig, 0.12), bail: A(V.bail, 0.14), dead: A(V.dead, 0.1), dance: A(V.dance, 0.2), wave: A(V.wave, 0.22), play: A(V.play, 0.25), fish: A(V.fish, 0.35), hoist: A(V.hoist, 0.2), climb: A(V.climb, 0.2), eat: A(V.eat, 0.12), cheer: A(V.cheer, 0.14), sit: A(V.sit, 0.45), cast: A(V.cast, 0.12), reel: A(V.reel, 0.25), show: A(V.show, 0.25), tow: A(V.tow, 0.35), getup: A(V.getup, 0.06, V.GETUP),
  aim: A(V.aim(false, false), 0.16), aim2: A(V.aim(true, false), 0.16), shot: A(V.aim(false, true), 0.07), shot2: A(V.aim(true, true), 0.07), carryS: A(V.carry(0.12), 0.2), carryM: A(V.carry(0.24), 0.2), carryL: A(V.carry(0.34), 0.24),
  ...HABITS,
  ...Object.fromEntries(V.CUTS.map((c, i) => ['cut' + i, A(V.cut(i), 0.05, c.len)])), block: A(V.block, 0.09),
};
const DRIFTER: Record<string, Act> = { idle: A(H.shamble, 0.3), attack: A(H.wind(false), 0.1), attackB: A(H.wind(true), 0.14), slam: A(H.slam, 0.05, H.SLAM_LEN), aim: A(H.level, 0.16), dead: A(V.dead, 0.12) };
const CARRY: Record<string, string> = { crate: 'carryL', goose: 'carryL', keg: 'carryL', maw: 'carryL', ambergris: 'carryL', chest0: 'carryL', chest1: 'carryL', chest2: 'carryL', chest3: 'carryL', chest4: 'carryL', relic: 'carryM', relic2: 'carryM', idol: 'carryM', pearl: 'carryM', core: 'carryS', bosscore: 'carryS', bottle: 'carryS', fruit: 'carryS', fish: 'carryS' };

// Bodies are built the first time they are needed and shared by everyone with the same look.
const near = new Map<string, THREE.BufferGeometry>(), far = new Map<string, THREE.BufferGeometry>();
const bound = (g: THREE.BufferGeometry) => { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2); return g; };
/** One body at a time, with a rest after each that grows with the time it took, so a crowd never makes a long frame. Null: not yet. */
const workshop = { next: 0, eager: false };
const body = (map: Map<string, THREE.BufferGeometry>, key: string, make: () => THREE.BufferGeometry) => { let g = map.get(key); if (g) return g; const t = performance.now(); if (t < workshop.next && !workshop.eager) return null; map.set(key, (g = bound(make()))); const e = performance.now(); workshop.next = e + 20 + (e - t) * 3; return g; };
/** Build every body at once when it is asked for (for pictures). */
export const buildAtOnce = (on: boolean) => { workshop.eager = on; };
/** Baked people, by level of detail. */
const PEOPLE = [0, 1, 2].map(() => new Map<string, THREE.BufferGeometry>());
const EMPTY = bound(new THREE.BufferGeometry());
/** Where on the pages a picture for the skin lies. */
const sheet = (n: string) => { const p = baked(n); if (!p) return null; const U = p.d.uv; let a = 1, b = 1, c = 0, d = 0; for (let i = 0; i < U.length; i += 2) { a = Math.min(a, U[i]); c = Math.max(c, U[i]); b = Math.min(b, U[i + 1]); d = Math.max(d, U[i + 1]); } return { page: p.page, uv: [a, b, c, d] }; };
let born = 0;
const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), MX = new THREE.Matrix4(), MY = new THREE.Matrix4();

/** The looks of strangers, worn by nobody: kept so that their shaders are made in the quiet start and not thrown away, or whoever turns up first would cost a stutter. */
const lot = () => ({ value: new THREE.Color(1, 1, 1) }), mats4 = () => Array.from({ length: NB }, () => new THREE.Matrix4());
export const strangers = () => [figureMat(mats4(), lot()), personMat(mats4(), lot(), newSkin()), personMat(mats4(), lot(), newSkin(), drowned({ uHeart: lot(), uWreck: { value: new THREE.Vector3() }, uPc: { value: PIECE } }))];

export class Character {
  root = new THREE.Group(); mesh: THREE.Mesh; held: THREE.Mesh | null = null; readonly uTint = { value: new THREE.Color(1, 1, 1) };
  private fig: Figure; private key: string; private ghoul: boolean; private boss: boolean; private bones: THREE.Matrix4[]; private k: Solver; private heldK = ''; private trader: boolean; private sway = 1; private size = 1;
  // pose: where we are, where we came from, where the action wants us
  private cur = new Pose(); private from = new Pose(); private tgt = new Pose(); private act = ''; private t = 0; private mixT = 1; private mixIn = 0.2; private mood: V.Mood; private one = ''; private oneT = 0; private combo = 0; private comboT = 9; private hurtT = 0; private lastA = ''; private deadT = 0;
  // movement
  private px = NaN; private py = 0; private pz = 0; private yaw = 0; private lv = 0; private lx = NaN; private lz = 0; private lyaw = 0; private stray = 0; private fresh = true;
  // loose parts, face, blade
  private tail = [new Spring(70, 7, 1.8), new Spring(70, 7, 1.8)]; private plume = new Spring(90, 7, 0.8); private chin = new Spring(110, 8, 0.7); private belt = new Spring(60, 3.2, 0.9); private hp = new THREE.Vector3(); private hv = new THREE.Vector3(); private cp = new THREE.Vector3(); private cv = new THREE.Vector3(); private blinkT = 1; private attend = 0; private ay = 0; private ap = 0; /** what to look at: null = whoever comes by, false = the work in hand, or a place */ regard: THREE.Vector3 | null | false = null; private trail: Swoosh | null = null;
  /** Direction the body travels, for callers that know it better than we can guess: position and heading on whatever it stands on. */
  via(x: number, z: number, yaw: number) { this.lx = x; this.lz = z; this.lyaw = yaw; }

  /** Baked people: what they are made of, and the uniforms of their skin. Null for the older models. */
  private rec: Recipe | null = null; private face3 = newSkin(); private baked = false; /** wears the real clothes, not the stand-in's */ get dressed() { return this.baked; } private lod = -1; private sayT = 0; /** the face, gliding after what it should show */ private mien = { smile: 0, worry: 0, strain: 0, puff: 0, crook: 0, brows: 0, squint: 0, wow: 0 }; private wowT = 0; private gazeT = 1; private gaze = [0, 0]; private readonly arrive = () => { const n = this.rec!.sets.filter((s) => !ready(s)); if (n.length) for (const s of n) want(s, this.arrive); /* all at once: each is a second of waiting */ else this.dress(); }; /** the lantern in a drifter */ ember: Ember | undefined; private glow0 = new THREE.Color();

  /** `who`: somebody from people/folk.ts; `shift` turns the colours of their clothes. */
  constructor(look: Look | number, scale = 1, role: Role = '', who = '', shift?: number) {
    this.ghoul = typeof look === 'number'; this.boss = this.ghoul && isCaptain(look as number); this.trader = !!role || !!who; this.rec = typeof look === 'number' ? driftRecipe(look) : folkRecipe(who, shift) ?? recipe(look); if (typeof look === 'number') this.ember = { uHeart: { value: new THREE.Color() }, uWreck: { value: new THREE.Vector3() }, uPc: { value: PIECE } }, this.glow0.set(glowOf(look)); this.fig = typeof look === 'number' ? drifter(look) : this.rec ? standIn(this.rec, personJoints(this.rec.shape)) : sailor(look, role); this.key = typeof look === 'number' ? 'd' + (look % 5) : look.join() + role; this.k = new Solver(this.fig.j); this.bones = this.k.skin;
    this.mesh = new THREE.Mesh(EMPTY, figureMat(this.bones, this.uTint)); this.mesh.castShadow = true; this.root.add(this.mesh); this.root.scale.setScalar(scale); this.size = scale; if (this.rec) { this.key = 'p' + this.rec.parts.join() + Object.values(this.rec.shape).join(); dye(this.face3, this.rec.dyes); }
    const s = (++born * 0.618034) % 1; this.mood = { t: 0, T: s * 50, dt: 0, seed: s * 9 + 1, v: 0, dx: 0, dz: -1, ph: s, turn: 0, acc: 0, vy: 0, look: 0, wheel: 0, deep: 0, held: '', habit: Math.floor(s * 97), land: 0, stroke: s, rest: 1 }; if (role === 'keeper') this.hold('mug'); else if (role === 'harbour') this.hold('ledger');
  }
  /** The baked parts have arrived: put them on. */
  private asked = false;
  private dress() { if (this.baked || !this.rec || !this.rec.sets.every(ready)) return; this.baked = true; this.lod = -1; (this.mesh.material as THREE.Material).dispose(); this.mesh.material = personMat(this.bones, this.uTint, this.face3, this.ember && drowned(this.ember)); ink(this.face3, this.rec.ink ?? [], sheet); this.mesh.geometry = EMPTY; this.detail(); }
  /** Move the mouth for a while, as if talking. */
  say(seconds: number) { this.sayT = Math.max(this.sayT, seconds); }
  /** Brows up, eyes wide, mouth open: something big has just happened. */
  startle() { if (this.wowT < 0.3) this.wowT = 1.1; }
  /** Fix the personal quirks (way of standing, rhythm of blinking). */
  seed(n: number) { const s = (n * 0.618034) % 1; Object.assign(this.mood, { seed: s * 9 + 1, habit: n, T: s * 50, ph: s }); }

  hold(kind: string) {
    if (kind === this.heldK) return; this.heldK = kind; if (!this.fresh) { this.from.copy(this.cur); this.mixT = 0; } // the hand glides to its new grip
    if (this.held) { this.root.remove(this.held); this.held = null; } const g = kind ? itemGeo(kind, !this.mesh.userData.near) : null;
    if (g) { this.held = new THREE.Mesh(g, M.base); this.held.matrixAutoUpdate = false; this.held.castShadow = true; this.root.add(this.held); } this.sway = 0;
  }
  /** Cut with whatever is in the hand. Cuts that follow each other quickly alternate. */
  swing(stroke = -1) {
    if (this.ghoul) { this.one = 'slam'; this.oneT = 0; return; } if (this.comboT > 1.1) this.combo = 0; this.one = 'cut' + (stroke >= 0 ? stroke % V.CUTS.length : this.combo++ % 3); this.oneT = 0; this.comboT = 0; if (this.act.startsWith('cut')) this.act = '';
  }
  hurt() { this.hurtT = 1; }
  private cloak: Cloak | null = null;
  /** Hangs a cloak on the shoulders, or takes it off (0). */
  wrap(n: number) { if ((this.cloak?.kind ?? 0) === n) return; this.cloak?.dispose(); this.cloak = null; if (n) { this.cloak = new Cloak(n, !!this.rec?.parts.some((p) => /^(coat|oilskin|drift\.coat)$/.test(p))); this.root.add(this.cloak.group); } }
  /** For the tests. */ get cape() { return this.cloak?.state; }

  /** speed: metres per second over ground; look: head pitch; wheel: helm -1..1, or seconds left to load at a gun */
  update(dt: number, a: Anim | (string & {}), speed: number, look = 0, wheel = 0) {
    dt = Math.min(dt, 0.1); this.detail(); const m = this.mood; m.dt = dt; m.T += dt; this.comboT += dt; this.motion(dt, a, speed); m.look = damp(m.look, look, 12, dt); m.wheel = a === 'helm' ? damp(m.wheel, wheel, 14, dt) : wheel; m.held = kindOf(this.heldK); m.say = damp(m.say ?? 0, this.sayT > 0 ? 1 : 0, 4, dt);
    // which action?
    if (a.startsWith('cut') && this.lastA !== a && !this.ghoul && this.one !== a) this.swing(+a[3]); // others are only told which stroke
    if (this.lastA === 'dead' && a !== 'dead' && this.deadT > 0.9 && !this.ghoul) { this.one = 'getup'; this.oneT = 0; } this.deadT = a === 'dead' ? this.deadT + dt : 0; if (a === 'dead') this.one = ''; if (this.one === 'getup' && speed > 0.6) this.one = ''; this.lastA = a;
    const set = this.ghoul ? DRIFTER : SAILOR; let n: string = a; const hk = kindOf(this.heldK), two = hk === 'scatter';
    if (this.ghoul) n = a === 'attack' ? (this.boss ? 'attackB' : 'attack') : a === 'aim' || a === 'dead' ? a : 'idle';
    else if (a === 'walk' || a === 'attack' || a === 'idle' || a.startsWith('cut')) n = 'idle'; else if (a === 'carry') n = CARRY[hk] ?? 'carryM'; else if (a === 'dig' && hk === 'bucket') n = 'bail'; else if (a === 'aim') n = hk === 'pistol' ? 'shot' : two ? 'shot2' : 'aim'; if (!set[n]) n = 'idle';
    if (this.one) { this.oneT += dt; const o = set[this.one]; if (!o || this.oneT > o.len! || (a === 'swim' && this.one.startsWith('cut'))) this.one = ''; else n = this.one; }
    if (n !== this.act) { this.from.copy(this.cur); this.act = n; this.t = this.one === n ? this.oneT - dt : 0; this.mixT = this.fresh ? 1 : 0; }
    this.t += dt; m.t = this.t; const act = set[n], p = this.tgt.clear(); act.f(p, m, this.k); this.hurtT = Math.max(0, this.hurtT - dt * 4); m.land = Math.max(0, m.land - dt * 4.2); V.absorb(p, { ...m, land: Math.sin(Math.min(1, m.land) * Math.PI * 0.5) * m.land }, this.hurtT * this.hurtT);
    this.k.torso(p); this.k.toBody(p, -1); this.k.toBody(p, 1); this.face(p, dt, n);
    // glide from the pose we had when the action began into the new one, which keeps moving meanwhile
    if (this.mixT === 0) this.mixIn = Math.max(act.in, this.way(p) / (this.one.startsWith('cut') ? 14 : 8)); // a long way takes longer
    if (this.mixT < 1) { this.mixT = Math.min(1, this.mixT + dt / this.mixIn); const e = this.mixT * this.mixT * (3 - 2 * this.mixT); this.cur.copy(this.from).mix(p, e); this.cur.arc(this.from.L, p.L, -1, e); this.cur.arc(this.from.R, p.R, 1, e); } else this.cur.copy(p);
    this.k.dt = this.fresh ? 9 : dt; this.k.solve(this.cur); this.dangle(dt); this.k.finish(this.cur); this.carry(dt, n); this.fresh = false;
    if (this.rec) { const e = this.mien; this.face3.uFace.value.set(clamp(this.rec.mood + this.cur.b.sm + e.smile, -0.9, 1.15), clamp(this.cur.b.wo + e.worry, -1, 1.1), this.cur.b.lid, sat(e.strain)); this.face3.uFace2.value.set(sat(e.puff), e.crook, e.brows, this.rec.shadow ?? 0); }
    if (this.ember) this.burn(1); if (this.cloak) { const c = G.uCam.value, r = this.root.position, on = hyp(c.x - r.x, c.z - r.z) < 90; this.cloak.group.visible = on; if (on) this.cloak.update(dt, this.k.J, m, a === 'swim', this.root.rotation.y); }
    const q = this.hurtT; this.uTint.value.setRGB(1 + q * 1.6, 1 + q * 0.25, 1 + q * 0.2);
  }

  /** How far hands, feet and head have to travel from where they are to the pose p. */
  private way(p: Pose) { const f = this.from, g = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); return Math.max(g(f.L, p.L), g(f.R, p.R), g(f.FL, p.FL), g(f.FR, p.FR), Math.abs(f.b.y - p.b.y) + Math.abs(f.b.hx + f.b.bx - p.b.hx - p.b.bx)); }

  /** Near or far model. The far one is also all that the lowest quality level draws. The near one is made in good time, well before it is needed. */
  private detail() {
    const c = G.uCam.value, r = this.root.position, d = Math.hypot(c.x - r.x, c.y - r.y - 1, c.z - r.z) / this.size, u = this.mesh.userData; if (this.trader) this.root.scale.setScalar(this.size * Math.max(0.001, smooth(74, 66, d))); // traders grow in at the edge of sight
    if (this.rec && !this.asked) { this.asked = true; this.arrive(); }
    if (this.baked) { // three baked models: close up, across a deck, and far away
      this.mesh.visible = seen(this.rec!.sets); // false for a moment when their pages had to make room for others
      const q = quality.hi ? [6, 25] : [0, 5], lod = d < q[0] * (this.lod === 0 ? 1.1 : 1) ? 0 : d < q[1] * (this.lod === 1 ? 1.08 : 1) ? 1 : 2; if (lod === this.lod) return; const g = body(PEOPLE[lod], this.key, () => assemble(this.rec!, lod as 0 | 1 | 2) ?? EMPTY); if (!g) return; this.lod = lod; u.near = lod === 0; this.mesh.geometry = g; if (this.held) this.held.geometry = itemGeo(this.heldK, lod > 0)!; return; }
    const fine = quality.hi && d < 45 && u.far ? body(near, this.key, this.fig.near) : null, n = !!fine && d < (u.near ? 21 : 18); if (u.far && n === u.near) return;
    const g = n ? fine : body(far, this.key, this.fig.far); if (!g) return; u.far = true; u.near = n; this.mesh.geometry = g; if (this.held) this.held.geometry = itemGeo(this.heldK, !n)!;
  }

  /** Speed, direction, turning and falling, worked out from where the body was last time. */
  private motion(dt: number, a: string, speed: number) {
    const m = this.mood, r = this.root.position, h = Math.max(dt, 0.001), own = !Number.isNaN(this.lx), x = own ? this.lx : r.x, z = own ? this.lz : r.z, yaw = own ? this.lyaw : this.root.rotation.y; if (Number.isNaN(this.px)) { this.px = x; this.py = r.y; this.pz = z; this.yaw = yaw; }
    let dx = x - this.px, dz = z - this.pz; const d = hyp(dx, dz), vy = (r.y - this.py) / h, turn = wrapPi(yaw - this.yaw) / h; this.px = x; this.py = r.y; this.pz = z; this.yaw = yaw;
    const most = (this.ghoul ? 11 : 24) * dt, v = m.v + clamp(damp(m.v, speed, speed > m.v ? 12 : 10, dt) - m.v, -most, most); m.acc = damp(m.acc, clamp((v - m.v) / h, -14, 14), 10, dt); m.v = v < 0.02 ? 0 : v; m.turn = damp(m.turn, clamp(turn, -7, 7), 9, dt);
    // the way we travel, seen from the body; if the numbers do not add up (a moving deck, a jump cut) assume ahead
    let bx = 0, bz = -1; if (speed > 0.4 && d / h > speed * 0.5 && d / h < speed * 1.8) { const c = Math.cos(yaw), s = Math.sin(yaw); dx /= d; dz /= d; bx = dx * c - dz * s; bz = dx * s + dz * c; } m.dx = damp(m.dx, bx, 10, dt); m.dz = damp(m.dz, bz, 10, dt); const l = hyp(m.dx, m.dz); if (l > 0.3) { m.dx /= l; m.dz /= l; }
    const step = Math.abs(m.turn) > 0.5 ? Math.min(1.1, Math.abs(m.turn) * 0.3) : 0, go = Math.max(m.v, step); if (go > 0.1) m.ph = (m.ph + dt * (this.ghoul ? 0.62 + 0.24 * go : V.cadence(go))) % 1;
    if (a === 'air') m.vy = Math.abs(vy) < 30 ? damp(m.vy, vy, 18, dt) : m.vy; else { if (this.act === 'air') m.land = sat(-m.vy / 9) * 0.9 + 0.12; m.vy = 0; } m.rest = sat(m.rest + (Math.max(m.v, Math.abs(m.turn) * 0.4) < 0.3 ? 3 : -4.5) * dt); m.stroke += dt * (1 + 0.08 * m.v); m.deep = a === 'swim' ? damp(m.deep, Math.max(0, -r.y), 4, dt) : 0;
  }

  /** Blinking, glances, and for traders a look at whoever comes by. */
  private face(p: Pose, dt: number, n: string) {
    const m = this.mood, b = p.b; this.blinkT -= dt; if (this.blinkT < -0.16) this.blinkT = 1.6 + ((m.T * 7.13 + m.seed) % 1) * 3.6; if (this.blinkT < 0) b.lid = Math.max(b.lid, Math.sin((-this.blinkT / 0.16) * Math.PI)); if (!this.rec) b.ex += 0.07 * Math.round(drift(m.T * 2.1, m.seed + 3) * 1.6); b.brow += 0.2 * drift(m.T * 0.7, m.seed + 6);
    if (this.rec && !this.ghoul) this.expression(b, dt, n);
    if (!this.trader && !this.ghoul) return; const g = this.regard, c = g || G.uCam.value, r = this.root.position, x = c.x - r.x, z = c.z - r.z, d = hyp(x, z), yaw = wrapPi(Math.atan2(-x, -z) - this.root.rotation.y), see = g !== false && d < 7 && d > 0.4 && Math.abs(yaw) < 1.9 && n !== 'dead' ? 1 : 0; this.attend = damp(this.attend, see, 4, dt); if (this.attend < 0.01) return;
    if (see) { this.ay = damp(this.ay, clamp(yaw, -1.05, 1.05), 7, dt); this.ap = damp(this.ap, clamp(Math.atan2(c.y - r.y - (1.58 + this.cur.b.y) * this.size, d), -0.5, 0.5), 7, dt); } const w = this.attend, y = this.ay, pit = this.ap; /* from one face to the next without a jump */ b.ny = lerp(b.ny, y * 0.82 - b.hy - b.by, w); b.nx = lerp(b.nx, pit * 0.8 - b.hx - b.bx, w * (this.ghoul ? 0.5 : 1)); b.ex = lerp(b.ex, (y * 0.25), w); b.ey = lerp(b.ey, pit * 0.2, w); if (!this.ghoul && !g) { b.sm += 0.22 * w * smooth(3.5, 2, d); b.brow += 0.12 * w * smooth(4, 2.5, d); } /* a friendly face, mouth closed: open it shows teeth and looks like a threat */
  }

  /** What the face does: effort, pain, joy, surprise, talking, and what sun, rain and salt water do to it. Everything glides, nothing snaps. */
  private expression(b: Pose['b'], dt: number, n: string) {
    const m = this.mood, e = this.mien, r = this.root.position, T = m.T, hurt = this.hurtT, hit = n.startsWith('cut') || n === 'attack', aims = n.startsWith('aim') || n.startsWith('shot'), work = n === 'hoist' || n === 'dig' || n === 'bail' || n === 'reel' || n === 'climb' ? 1 : 0, dead = n === 'dead' ? 1 : 0, wave = 0.5 + 0.5 * Math.sin(T * 4.1 + m.seed);
    const glad = n === 'cheer' || n === 'dance' || n === 'show' ? 0.85 : n === 'wave' || n === 'play' ? 0.6 : 0, under = n === 'swim' ? smooth(1.55, 2.0, m.deep) : 0;
    // squinting: into the low sun, and into spray and rain
    const S = G.uSunDir.value, a = this.root.rotation.y + b.hy + b.by + b.ny, sun = G.uSunCol.value, toSun = (-Math.sin(a) * S.x - Math.cos(a) * S.z) * smooth(0.95, 0.5, S.y) * smooth(0.02, 0.12, S.y), W = G.uStorm.value, storm = W.w * smooth(W.z * 1.1, W.z * 0.6, hyp(r.x - W.x, r.z - W.y)), bright = smooth(0.45, 0.95, toSun) * smooth(0.6, 2, sun.r) * (1 - storm) * (1 - under), wet = storm * (0.55 + 0.45 * Math.sin(T * 1.7 + m.seed) * Math.sin(T * 0.9));
    const fast = smooth(4.5, 7, m.v) * (n === 'idle' ? 1 : 0), fall = n === 'air' ? smooth(-6, -11, m.vy) : 0; if (fall > 0.5) this.wowT = Math.max(this.wowT, 0.3); if (G.uFlash.value > 0.5) this.wowT = Math.max(this.wowT, 0.45); /* lightning */ this.wowT = Math.max(0, this.wowT - dt); const wow = this.wowT > 0 && !dead ? 1 : 0;
    const go = (k: keyof typeof e, v: number, up: number, down = up) => { e[k] = this.fresh ? v : damp(e[k], v, v > e[k] ? up : down, dt); };
    go('wow', wow, 18, 4); go('squint', Math.max(bright * 0.5, wet * 0.45, aims ? 0.42 : 0, under * 0.22) * (1 - wow), 5, 3);
    go('strain', Math.max(hurt * 1.0, hit ? 0.85 : 0, work * (0.35 + 0.35 * wave), fast * 0.25, bright * 0.4, wet * 0.5, aims ? 0.3 : 0) * (1 - dead) * (1 - under), 14, 4);
    go('smile', glad + 0.16 * drift(T * 0.5, m.seed + 9) - (hit ? 0.55 : 0) - work * 0.3 - wet * 0.3 - e.wow * 0.45 - hurt * 0.7 - under * 0.3, 7, 4); go('worry', 0.28 * drift(T * 0.4, m.seed + 12) + hurt * 0.9 + e.wow * 0.55 + wet * 0.25 - (hit ? 0.9 : 0) - (aims ? 0.5 : 0) - work * 0.2, 9, 4);
    go('puff', under * (0.8 + 0.2 * Math.sin(T * 1.3 + m.seed)) + work * 0.25 * smooth(0.7, 1, Math.sin(T * 0.8 + m.seed * 3)), 5, 7); go('crook', 0.5 * drift(T * 0.23, m.seed + 21) + 0.25 * Math.sin(m.seed * 5), 2); go('brows', 0.6 * drift(T * 0.31, m.seed + 27), 2);
    // where the eyes rest: short looks aside, then back; a blink goes with the longer ones
    this.gazeT -= dt; if (this.gazeT < 0) { const q = drift(T * 3.7, m.seed + 31), v = drift(T * 2.9, m.seed + 37); if (this.gaze[0] || this.gaze[1]) { this.gaze = [0, 0]; this.gazeT = 1.2 + 2.6 * Math.abs(v); } else { this.gaze = [clamp(q * 0.9, -0.24, 0.24), clamp(v * 0.25, -0.07, 0.07)]; this.gazeT = 0.5 + 1.1 * Math.abs(q); } if (Math.abs(q) > 0.2 && this.blinkT > 0.3) this.blinkT = 0; } const calm = (1 - e.wow) * (n === 'idle' || n === 'sit' || n === 'swim' || n === 'helm' ? 1 : 0.3); b.ex += this.gaze[0] * calm; b.ey += this.gaze[1] * calm; b.ny += this.gaze[0] * 0.25 * calm;
    b.lid = Math.max(b.lid, lerp(this.rec!.lid ?? 0.1, 0, e.wow), e.squint, hurt * 0.65); b.brow += e.wow * 1.4 - e.squint * 0.8 - (hit ? 0.5 : 0); b.jaw = Math.max(b.jaw, hurt * 0.5, glad * 0.2, e.wow * 0.55, hit ? 0.16 : 0, work * 0.1 * wave) * (1 - under);
    if (this.sayT > 0) { // syllables, with a breath between the words; brows and head go along with what is said
      this.sayT -= dt; const on = smooth(0, 0.15, this.sayT) * smooth(-0.55, -0.25, Math.sin(T * 2.6 + Math.sin(T * 1.1) * 2)), syl = Math.abs(Math.sin(T * 9.3 + Math.sin(T * 3.1) * 1.4)) * (0.55 + 0.45 * Math.sin(T * 2.3 + 1)), lips = Math.sin(T * 7.1 + Math.sin(T * 2.7)); b.jaw = Math.max(b.jaw, syl * 0.42 * on); b.sm += (0.3 * lips - 0.12) * on; b.brow += 0.5 * Math.sin(T * 1.9) * on; b.nx += 0.035 * syl * on; b.ny += 0.05 * Math.sin(T * 1.3) * on; }
  }

  /** Coat tails, hair, beard and whatever swings from the belt. */
  private dangle(dt: number) {
    const m = this.mood, J = this.k.J, j = this.fig.j, b = this.cur.b, h = Math.max(dt, 0.008), t = m.T, wind = G.uWind.value, w0 = 0.05 + 0.05 * Math.min(2, wind.y), flat = Math.abs(b.hx) > 0.7, acc = (o: THREE.Vector3, v: THREE.Vector3, id: number): [number, number, number] => { P0.setFromMatrixPosition(J[id]); const nx = (P0.x - o.x) / h, ny = (P0.y - o.y) / h, nz = (P0.z - o.z) / h, ax = (nx - v.x) / h, ay = (ny - v.y) / h, az = (nz - v.z) / h; o.copy(P0); v.set(nx, ny, nz); return this.fresh ? [0, 0, 0] : [clamp(ax, -25, 25), clamp(ay, -25, 25), clamp(az, -25, 25)]; };
    const hA = acc(this.hp, this.hv, B.hips), cA = acc(this.cp, this.cv, B.head), fwd = m.v * -m.dz, side = m.v * m.dx, drag = clamp(fwd * 0.085, -0.3, 0.6), gust = Math.sin(t * 2.3 + m.seed) * 0.6 + Math.sin(t * 3.7 + m.seed * 2) * 0.4;
    const reach = (F: { z: number; y: number }) => Math.atan2(F.z - b.z, Math.max(0.2, j.hips[1] + b.y - F.y)); // how far a leg is behind us
    for (const i of [0, 1]) { const F = i ? this.cur.FR : this.cur.FL, s = i ? 1 : -1, back = Math.max(0, reach(F)) * 0.55, lift = Math.max(0, this.k.J[i ? B.thighR : B.thighL].elements[6]), tx = flat ? -0.1 + 0.16 * Math.sin(t * 2.1 + i) : b.y < -0.5 ? -1.2 - b.hx /* sitting: spread on the ground */ : -drag - back - 0.05 - b.hx * 0.7 + hA[2] * 0.02 + lift * 0.5 + w0 * gust * 0.5 - Math.max(0, hA[1]) * 0.012, tz = flat ? 0 : side * -0.04 * 1 + s * (0.03 + lift * 0.14 + Math.abs(m.turn) * 0.03) - b.hz * 0.6 - hA[0] * 0.02 + w0 * 0.5 * Math.sin(t * 1.9 + i); this.tail[i].step(dt, clamp(tx, b.y < -0.5 ? -1.8 : -1.3, 0.25), clamp(tz, -0.5, 0.5)); const S = this.tail[i]; this.k.loose(i ? B.tailR : B.tailL, B.hips, [s * j.tail[0], j.tail[1], j.tail[2]], j.hips, S.x, S.z); }
    const up = this.fig.plumeUp ? -1 : 1; this.plume.step(dt, clamp(up * (-drag * 0.55 + cA[2] * 0.022 + w0 * gust) - (up > 0 && !flat ? (b.hx + b.bx + b.nx) * 0.8 : 0), -0.9, 0.9), clamp(up * (-cA[0] * 0.022 - m.turn * 0.05) + w0 * Math.sin(t * 2.9), -0.6, 0.6)); this.k.loose(B.plume, B.head, j.plume, j.head, this.plume.x, this.plume.z);
    const chest = this.fig.beardOn !== 'jaw'; this.chin.step(dt, clamp(-drag * 0.5 + cA[2] * 0.02 + w0 * gust * 0.7 - (chest ? b.hx + b.bx : b.hx + b.bx + b.nx) * 0.7 * (flat ? 0 : 1), -0.1, 0.7), clamp(-cA[0] * 0.02 + w0 * Math.sin(t * 2.2 + 1), -0.5, 0.5)); if (chest) this.k.loose(B.beard, B.chest, j.beard, j.chest, this.chin.x, this.chin.z); else this.k.loose(B.beard, B.jaw, j.beard, j.jaw, this.chin.x, this.chin.z);
    const on = this.fig.swingOn === 'chest'; this.belt.step(dt, flat ? 0 : clamp(-drag * 0.5 + hA[2] * 0.03 - (on ? b.hx + b.bx : b.hx), -0.9, 0.9), flat ? 0 : clamp(-hA[0] * 0.03 - (on ? b.hz + b.bz : b.hz), -0.7, 0.7)); this.k.loose(B.swing, on ? B.chest : B.hips, j.swing, on ? j.chest : j.hips, this.belt.x, this.belt.z);
  }

  /** Put the thing we hold into the hand, or between both of them. */
  private carry(dt: number, n: string) {
    const o = this.held, J = this.k.J; if (o) {
      const g = gripOf(this.heldK), r = arm(1); this.sway = Math.min(1, this.sway + dt * 7); const pop = 0.6 + 0.4 * this.sway * (2 - this.sway);
      if (g.two) { // centre between the palms, upright like the chest
        for (const s of [-1, 1] as const) { (s < 0 ? P1 : P2).set(-s * 0.02, -0.075, 0).applyMatrix4(J[arm(s).h]); } P0.copy(P1).add(P2).multiplyScalar(0.5); Q.setFromRotationMatrix(J[B.chest]); const w = P1.distanceTo(P2); MX.compose(P0, Q, ONE); const sx = g.stretch ? clamp(w / g.stretch, 0.7, 1.6) : 1; o.matrix.multiplyMatrices(MX, MY.makeTranslation(0, g.y, g.z)); o.matrix.scale(P1.set(pop * sx, pop, pop));
      } else { MX.makeTranslation(-0.024, -0.08, -0.004); o.matrix.multiplyMatrices(J[r.h], MX); if (g.rx) o.matrix.multiply(MY.makeRotationX(g.rx)); o.matrix.multiply(MY.makeTranslation(0, g.y, g.z)); o.matrix.scale(P1.set(pop, pop, pop)); }
      o.matrixWorldNeedsUpdate = true; o.visible = n !== 'swim' || !!g.two;
      if (g.blade) { const c = n.startsWith('cut') ? V.CUTS[+n[3] % V.CUTS.length] : null, on = c ? this.t > c.from * 0.8 && this.t < c.to : n === 'slam' && this.t > 0.03 && this.t < 0.2; if (on && !this.trail) { this.trail = new Swoosh(this.ghoul ? (this.boss ? [1, 0.5, 0.25] : [0.35, 0.9, 0.6]) : [0.75, 0.88, 1]); this.root.add(this.trail.mesh); } if (on) { const l = legend(this.heldK); if (l) this.trail!.tint(...l.c); else if (!this.ghoul) this.trail!.tint(0.75, 0.88, 1); P1.set(0, 0.03, -g.blade * 0.48).applyMatrix4(o.matrix); P2.set(0, 0.13, -g.blade * 0.97).applyMatrix4(o.matrix); this.trail!.update(dt, P1, P2); return; } }
    } this.trail?.update(dt, null);
  }
  /** Light of the lantern in a drifter's chest: it gutters like a flame in a draught, and flares when he is struck or strikes. */
  burn(k: number) { const t = this.mood.T, f = 0.8 + 0.16 * Math.sin(t * 9.1 + this.mood.seed) * Math.sin(t * 5.3) + 0.12 * Math.sin(t * 23.7) * Math.sin(t * 3.1) - 0.35 * Math.max(0, Math.sin(t * 1.7 + this.mood.seed * 3) * Math.sin(t * 0.9) * 4 - 3), up = 1 + this.hurtT * 1.2 + (this.act === 'attack' || this.act === 'attackB' || this.act === 'aim' ? 0.5 * Math.min(1, this.t * 2) : 0); const e = this.ember!, v = f * up * k; e.uHeart.value.copy(this.glow0).multiplyScalar(v * 1.1); this.face3.uPal.value[SLOT.glow].w = 1.7 * v; }
  /** 0 whole .. 1 about to fall apart: light breaks out of more and more cracks. */
  wear(k: number) { if (this.ember) this.ember.uWreck.value.z = damp(this.ember.uWreck.value.z, k, 8, this.mood.dt); }
  /** Top of the left shoulder, in the world. */
  shoulder(out: THREE.Vector3) { this.root.updateWorldMatrix(true, false); return out.set(-0.205, 0.315, 0.0).applyMatrix4(this.k.J[B.chest]).applyMatrix4(this.root.matrixWorld); }
  /** What wreck.ts needs to take the body apart. */
  get remains() { return { bones: this.bones, j: this.fig.j, held: this.held, ember: this.ember!, whole: !this.baked }; }
  /** A place on the held blade, 0 near the hand .. 1 at the tip, in the world. */
  along(t: number, out: THREE.Vector3) { if (!this.held?.visible) return false; out.set(0, 0.04 * t, -0.1 - 0.7 * t).applyMatrix4(this.held.matrix).applyMatrix4(this.root.matrixWorld); return true; }
  /** Where the tip of the held thing is, in the world (for smoke, lines and sparks). */
  tip(out: THREE.Vector3) { const g = gripOf(this.heldK); this.root.updateWorldMatrix(true, false); return this.held ? out.set(0, 0, -(g.blade ?? g.tip ?? 0.3)).applyMatrix4(this.held.matrix).applyMatrix4(this.root.matrixWorld) : out.setFromMatrixPosition(this.k.J[B.handR]).applyMatrix4(this.root.matrixWorld); }
  dispose() { unwant(this.arrive); this.cloak?.dispose(); (this.mesh.material as THREE.Material).dispose(); this.trail?.dispose(); this.root.removeFromParent(); }
}
