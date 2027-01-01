/**
 * Fishing, from the first idle moment on a pier to the fish in your hands.
 * This file decides what happens; render/tackle.ts shows it, ui/fishhud.ts tells you about it, and the host
 * (sim/fishing.ts) has the last word on what was really caught.
 */
import { belly, catchFrame, catchSize, shownLength } from '../render/rods';
import * as THREE from 'three';
import type { Game } from '../game';
import type { Player } from './player';
import { Catch, CREEL, castable, clearWay, habitats, heft, possible, pull, RODS, rollFish, Spot, spotAt, spots, worth } from '../world/angling';
import { SPECIES } from '../world/fish';
import { ground } from '../world/world';
import { clamp, damp, dampAngle, fx, fz, hyp, lerp, wrapPi, yawTo } from '../core/math';
import { halfW } from '../world/shipspec';
import { spec } from '../sim/types';
import { toLocal } from '../sim/shipmath';
import { save, store } from '../core/save';
import { sound } from '../core/audio';

const V = new THREE.Vector3(), W = new THREE.Vector3();

/** What a line can be doing. The same numbers travel to the rest of the crew. */
export const LINE = { none: 0, aim: 1, fly: 2, wait: 3, bite: 4, reel: 5, land: 6, show: 7, back: 8, free: 9 } as const;
/** Everything render/tackle.ts needs to draw one line, for you or for a friend. */
export interface LineState {
  st: number; /** float in the world; while aiming, where it would land */ x: number; z: number; /** species and grams of the fish, -1 if none */ s: number; g: number;
  /** aim: power. wait: how close the fish has come. reel: tension. All 0..1 */ k: number; /** rod held over to the left -1 or right 1 */ lean: number;
  /** how far the float is pulled under, 0..1 */ dip: number; /** counts the leaps of a hooked fish */ leaps: number; /** which rod, see RODS */ rod: number;
}
export const noLine = (): LineState => ({ st: 0, x: 0, z: 0, s: -1, g: 0, k: 0, lean: 0, dip: 0, leaps: 0, rod: 0 });
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Small enough to send fifteen times a second. */
export const packLine = (l: LineState): number[] => (l.st ? [l.st, r2(l.x), r2(l.z), l.s, l.g, r2(l.k), r2(l.lean), r2(l.dip), l.leaps, l.rod] : l.rod ? [0, 0, 0, -1, 0, 0, 0, 0, 0, l.rod] : []);
/** Never trust a stranger's numbers. */
export function readLine(a: unknown, o: LineState): LineState {
  const q = Array.isArray(a) ? a.map(Number) : [], n = (i: number, d = 0) => (Number.isFinite(q[i]) ? q[i] : d), s = Math.floor(n(3, -1));
  o.st = clamp(Math.floor(n(0)), 0, 9); o.x = n(1); o.z = n(2); o.s = SPECIES[s] ? s : -1; o.g = clamp(n(4), 0, 2e5); o.k = clamp(n(5), 0, 1); o.lean = clamp(n(6), -1, 1); o.dip = clamp(n(7), 0, 1); o.leaps = n(8) | 0; o.rod = clamp(n(9) | 0, 0, RODS.length - 1); return o;
}
/** Seconds the float is in the air, and the fish on its way to your hands. */
export const flyTime = (d: number) => 0.42 + d * 0.032;
export const LAND_T = 0.85, BACK_T = 0.5;
const STRIKE = 1.6, TAP = 0.2, DRAW = 1.05;

export class Angler {
  line = noLine(); st: number = LINE.none; /** seconds in this state */ t = 0; fish: Catch | null = null; fresh = false; best = false; swap = -1;
  /** Seconds until the fish takes the bait. */
  private bite = 0; private total = 0; private nibbles: number[] = []; private nibT = 9; private cast0 = 0; private run = 0; private runT = 0; private runNext = 0; private surge = 0; private surgeNext = 0; private strain = 0; private ang0 = 0; private ang = 0; private d0 = 1; private prog = 0; private clickT = 0; private bx = 0; private bz = 0; private reelT = 0; private lazy = 0; private idle = 0; private findT = 0; private found: number | null = null; private turn: number | null = null; private leapAt: number[] = []; private sway = 0; private near = 0; /** watch the float until the player looks elsewhere */ private follow = true;
  constructor(private g: Game, private p: Player) {}

  /** The line is out, or about to be. */
  get active() { return this.st !== LINE.none; }
  /** Feet stay put: both hands are busy. */
  get busy() { return this.st === LINE.reel || this.st === LINE.land || this.st === LINE.show; }
  get showing() { return this.st === LINE.show; }
  /** Holding a fish instead of a rod. */
  get handsFull() { return this.st === LINE.show || this.st === LINE.free; }
  get tension() { return this.st === LINE.reel ? this.line.k : 0; }
  get progress() { return this.prog; }
  get danger() { return this.strain; }
  /** Which way to lean against the fish: -1 left, 1 right, 0 when it does not matter. */
  get against() { const f = this.fish; return this.st === LINE.reel && f && Math.abs(this.run) > 0.3 ? -Math.sign(this.run) * Math.min(1, 0.35 + pull(f)) : 0; }
  get rod() { return RODS[save.rod] ?? RODS[0]; }
  /** What the big button shows right now. */
  get icon() { return this.st === LINE.bite ? 'hook' : this.st === LINE.reel || this.st === LINE.wait ? 'reel' : this.p.tool; }

  /** Busy water seen today, for the chart. */
  seen: Spot[] = []; private scoutT = 0;
  /** Keep an eye out for places where fish gather. */
  scout(dt: number, x: number, z: number) {
    if ((this.scoutT -= dt) > 0) return; this.scoutT = 1; const all = spots(this.g.env); if (this.seen.length && !all.includes(this.seen[0])) this.seen = [];
    for (const s of all) { const d = hyp(s.x - x, s.z - z); if (d < 75 && !this.seen.includes(s)) this.seen.push(s); if (d < 24 && !this.p.swim && (save.stats.fish ?? 0) > 0) this.g.hint('spot'); }
  }
  /** How far the eye narrows on the float, 0..0.2 of the view. */
  focus = 0;
  /** In third person: how far the camera steps aside to see the float, and how far it swings round to see the catch. */
  shoulder = 0; orbit = 0;
  private set(st: number) { this.st = st; this.t = 0; }
  /** Put everything away at once: swimming, stations, a new tool. */
  stop() { if (!this.active) return; this.set(LINE.none); this.fish = null; this.line.dip = this.line.k = this.line.lean = 0; this.g.hud.fish.clear(); }
  /** Wind the empty line in. */
  private back() { this.fish = null; this.line.dip = 0; this.set(LINE.back); sound.play('crank', undefined, undefined, undefined, 0.6); }

  // ───────────── finding water ─────────────
  /** Open water that is not under a ship. */
  private open(x: number, z: number) {
    if (!castable(x, z, 0.85, 1.4)) return false;
    for (const s of this.g.ships) { if (hyp(s.x - x, s.z - z) > 20) continue; const sp = spec(s); toLocal(s, x, 0, z, V); if (Math.abs(V.z) < sp.L / 2 + 0.6 && Math.abs(V.x) < halfW(sp, clamp(V.z, -sp.L / 2, sp.L / 2)) + 0.6) return false; }
    return true;
  }
  /** Where a cast in this direction would land: the distance asked for, or the nearest good water to it. */
  private landing(yaw: number, want: number): boolean {
    this.p.wpos(W); const a = fx(yaw), b = fz(yaw);
    for (let i = 0; i < 13; i++) for (const s of i ? [1, -1] : [1]) {
      const d = want + s * i * 0.95; if (d < 3.4 || d > this.rod.reach + 0.5) continue; const x = W.x + a * d, z = W.z + b * d;
      if (this.open(x, z) && clearWay(W.x, W.y + 1.6, W.z, x, z)) { this.line.x = x; this.line.z = z; return true; }
    }
    return false;
  }
  private get easy() { return this.rod.reach * 0.62; }
  private get ashore() { const p = this.p, s = p.ship; return !p.swim && !p.dead && !p.carry && !p.st && p.b.ground && !(s && p.b.y < spec(s).deckY - 0.6) && !(s && s.team !== 0); }
  /** Called a few times a second by the prompt scanner. Gives the way to turn for water, or null. */
  water(dt: number): number | null {
    const p = this.p; this.idle = p.speed < 0.4 && this.ashore ? this.idle + dt : 0; if (this.idle < 0.9) { this.found = null; this.findT = 0; return null; }
    this.findT -= dt; if (this.findT > 0) return this.found; this.findT = 0.45; this.found = null; const keep = { x: this.line.x, z: this.line.z };
    for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 2.8, -2.8]) if (this.landing(p.worldYaw() + a, this.easy)) { this.found = a; break; }
    this.line.x = keep.x; this.line.z = keep.z; return this.found;
  }
  /** The "Cast a line" button: rod out, turn to the water, and cast. */
  begin() { const p = this.p, a = this.found; if (a === null) return; p.setTool('rod'); this.turn = wrapPi(p.yaw + a); }

  // ───────────── every frame ─────────────
  /** Thumb or mouse movement, before it turns the head. Returns what is left for looking around. */
  look(dx: number, dy: number): [number, number] {
    if (this.st === LINE.reel) { this.sway = clamp(this.sway + dx * 2.6, -1.15, 1.15); return [0, 0]; }
    if (this.st === LINE.land || this.st === LINE.show) return [dx * 0.25, dy * 0.25];
    if (dx || dy) { this.turn = null; if (this.st !== LINE.aim) this.follow = false; } return [dx, dy];
  }
  update(dt: number, press: boolean, held: boolean) {
    const p = this.p, L = this.line; this.t += dt; L.rod = save.rod; if (this.active && (p.swim || p.carry || p.tool !== 'rod')) { this.stop(); return; }
    if (this.turn !== null) { p.yaw = dampAngle(p.yaw, this.turn, 7, dt); if (Math.abs(wrapPi(p.yaw - this.turn)) < 0.06 && p.cool < 0) { this.turn = null; if (this.landing(p.worldYaw(), this.easy)) this.throw(); } }
    switch (this.st) {
      case LINE.none: if (p.tool === 'rod') this.ready(press, dt); break;
      case LINE.aim: this.aim(held, dt); break;
      case LINE.fly: p.anim = 'cast'; if (this.follow) this.face(dt, 2); if (this.t >= this.total) this.splashdown(); break;
      case LINE.wait: case LINE.bite: this.waiting(dt, press); break;
      case LINE.reel: this.reeling(dt, held); break;
      case LINE.land: p.anim = 'reel'; p.pitch = damp(p.pitch, -0.06, 3.2, dt); if (this.t >= LAND_T) this.show(); break;
      case LINE.show: p.anim = 'show'; p.pitch = damp(p.pitch, -0.03, 2.6, dt); break;
      case LINE.back: case LINE.free: p.anim = this.st === LINE.free ? 'show' : 'reel'; if (this.t >= (this.st === LINE.free ? 0.95 : BACK_T)) { this.set(LINE.none); this.fish = null; p.cool = Math.max(p.cool, 0.25); } break;
    }
    L.st = this.st; L.s = this.fish?.s ?? -1; L.g = this.fish?.g ?? 0; if (this.st !== LINE.reel) { L.lean = damp(L.lean, 0, 5, dt); this.sway = 0; }
  }
  /** Turn gently toward the float, so the fish stays in view. */
  private face(dt: number, k: number, off = 0) { const p = this.p; p.wpos(W); const d = Math.max(1.5, hyp(this.line.x - W.x, this.line.z - W.z)), want = yawTo(this.line.x - W.x, this.line.z - W.z) + off - (p.ship?.yaw ?? 0); p.yaw = dampAngle(p.yaw, want, k, dt); p.pitch = damp(p.pitch, clamp(-Math.atan2(W.y + 1.5, d) + 0.13, -0.75, 0), k * 0.8, dt); }

  private eager = 0;
  private ready(press: boolean, dt: number) {
    // a press that comes a moment too early still counts
    const p = this.p, g = this.g; p.anim = p.speed > 0.4 ? p.anim : 'fish'; if (press) this.eager = 0.5; this.eager -= dt; if (this.eager <= 0 || p.cool > 0) return; this.eager = 0;
    if (!this.ashore) { p.cool = 0.5; g.hud.toast(p.ship ? 'Not from down here. Try the rail.' : 'You need dry feet to fish.'); return; }
    this.line.k = 0; this.set(LINE.aim);
  }
  private aim(held: boolean, _dt: number) {
    const p = this.p, L = this.line; p.anim = 'aim'; const tap = this.t < TAP, k = clamp((this.t - TAP) / DRAW, 0, 1), want = tap ? this.easy : lerp(4.5, this.rod.reach, k * (2 - k)); L.k = tap ? 0 : Math.max(0.04, k); const ok = this.landing(p.worldYaw(), want); L.dip = ok ? 0 : 1;
    if (held) return; if (!ok) { this.set(LINE.none); p.cool = 0.4; this.g.hud.toast('No room to cast there. Turn toward open water.'); return; } this.throw();
  }
  private throw() {
    const p = this.p, L = this.line; p.wpos(W); this.cast0 = hyp(L.x - W.x, L.z - W.z); this.total = flyTime(this.cast0); L.dip = 0; this.follow = true; this.set(LINE.fly); p.playing = false; p.emote = ''; sound.play('swing', undefined, undefined, undefined, 0.8); p.cool = 0.35; save.stats.casts = (save.stats.casts ?? 0) + 1;
  }
  private splashdown() { const first = (save.stats.fish ?? 0) < 1; this.set(LINE.wait); this.near = 0; this.bait(first ? [2.6, 4.2] : [3.2, 8.8]); this.g.hint('fwait'); }
  /** Decide what is coming to the bait, and when. */
  private bait([a, b]: [number, number]) {
    const g = this.g, L = this.line, spot = spotAt(g.env, L.x, L.z), luck = save.luck + save.rod * 0.5 + (spot ? 2.5 : 0); this.fish = rollFish(Math.random, L.x, L.z, g.env, luck);
    if (this.fish && (save.stats.fish ?? 0) < 2 && SPECIES[this.fish.s].rarity > 1) this.fish = rollFish(Math.random, L.x, L.z, g.env, 0); // learn on something small
    this.total = this.bite = lerp(a, b, Math.random()) * (spot ? 0.55 : 1) * (1 - Math.min(0.2, save.luck * 0.04)); if (this.fish) this.total = this.bite = Math.max(2.2, this.bite); else this.bite = 14;
    const n = this.bite > 5 ? 2 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2); this.nibbles = Array.from({ length: n }, (_, i) => this.bite * (0.62 - (i / n) * 0.45 - Math.random() * 0.08)); this.nibT = 9;
  }
  /** On a moving ship the line trails behind; on foot you can only walk so far. Returns false if the line had to come in. */
  private tow(dt: number): boolean {
    const p = this.p, L = this.line, s = p.ship, reach = this.cast0 + 3; p.wpos(W); const d = hyp(L.x - W.x, L.z - W.z);
    if (s && Math.abs(s.v) > 6.2) { this.g.hud.toast('Too fast for fishing. Ease the sails.'); this.back(); return false; }
    if (d > reach) { if (!s) { if (d > reach + 4) { this.back(); return false; } } else { const k = Math.min(1, ((d - reach) / d) * Math.min(1, dt * 6)); L.x += (W.x - L.x) * k; L.z += (W.z - L.z) * k; } }
    if (ground(L.x, L.z) > -0.3) { this.back(); return false; } return true;
  }
  private waiting(dt: number, press: boolean) {
    const p = this.p, L = this.line, g = this.g; p.anim = 'fish'; if (!this.tow(dt)) return; if (this.follow) this.face(dt, 1.1);
    if (this.st === LINE.wait) {
      this.bite -= dt; this.nibT += dt; this.near = damp(this.near, this.fish ? clamp(1 - (this.bite - 0.4) / Math.max(2.5, this.total - 0.6), 0, 1) : 0, 3, dt); L.k = this.near;
      if (this.nibbles.length && this.bite < this.nibbles[0]) { this.nibbles.shift(); this.nibT = 0; sound.play('bubble', L.x, 0, L.z, 0.5); }
      L.dip = this.nibT < 0.5 ? Math.sin((this.nibT / 0.5) * Math.PI) * 0.42 : 0;
      if (press) { if (this.nibT < 0.75) { g.hud.toast('Only a nibble. Wait until the float dives.'); this.bite = Math.max(this.bite, 1.6) + 0.8; } else this.back(); return; }
      if (this.bite > 0) return; if (!this.fish) { g.hud.toast('Nothing lives here. Try by the rocks, a reef, or deeper water.'); this.bait([6, 12]); return; }
      if (!possible(SPECIES[this.fish.s], habitats(L.x, L.z, g.env), g.env.day)) { this.bait([2, 4]); return; }
      this.set(LINE.bite); L.k = 1; sound.play('splash', L.x, 0, L.z, 0.9); sound.play('ui', undefined, undefined, undefined, 1); navigator.vibrate?.([70, 50, 90]); return;
    }
    L.dip = Math.min(1, this.t * 7) * (0.8 + 0.2 * Math.sin(this.t * 17));
    if (press) this.hook(); else if (this.t > STRIKE + (g.input.touch ? 0.2 : 0)) { g.hud.toast('It ate the bait and left no tip.'); L.dip = 0; this.set(LINE.wait); this.near = 0.3; this.bait([3, 6.5]); }
  }
  private hook() {
    const L = this.line, f = this.fish!, k = pull(f); this.p.wpos(W); this.bx = L.x; this.bz = L.z; this.d0 = Math.max(3, hyp(L.x - W.x, L.z - W.z)); this.ang0 = this.ang = yawTo(L.x - W.x, L.z - W.z); this.prog = this.strain = this.run = this.runT = this.sway = this.lazy = 0; this.runNext = 0.7; this.surge = 0; this.surgeNext = 3 + Math.random() * 2; L.k = 0.35; L.dip = 0.5;
    this.reelT = 2.5 + 3.2 * k + 13.5 * Math.pow(k, 2.3); const hops = k < 0.35 ? (Math.random() < 0.4 ? 1 : 0) : k < 0.7 ? 1 : 2 + (Math.random() < 0.5 ? 1 : 0); this.leapAt = Array.from({ length: hops }, (_, i) => 0.18 + ((i + Math.random() * 0.7) / Math.max(1, hops)) * 0.62); this.set(LINE.reel); sound.play('rope', undefined, undefined, undefined, 1); navigator.vibrate?.(40); this.g.hint('freel');
  }
  /** The contest: hold to wind in, lean against the fish, ease off when the line sings. */
  private reeling(dt: number, held: boolean) {
    const p = this.p, L = this.line, g = this.g, f = this.fish!, k = pull(f), calm = this.rod.calm; p.anim = 'reel'; p.wpos(W);
    // the fish picks a side, and sometimes throws its weight about
    this.runNext -= dt; if (this.runNext < 0) { const side = Math.random() < 0.72 ? -Math.sign(this.runT || (Math.random() - 0.5)) : Math.sign(this.runT || 1); this.runT = side * lerp(0.45, 0.75 + 0.25 * k, Math.random()); this.runNext = lerp(2.3, 1.4, k) + Math.random() * 1.3; }
    this.run = damp(this.run, this.runT, 2.4, dt); this.surgeNext -= dt; if (this.surge > 0) this.surge -= dt; else if (k > 0.36 && this.surgeNext < 0) { this.surge = 1.15; this.surgeNext = lerp(7, 3.6, k) + Math.random() * 2; g.view.tackle.thrash(L.x, L.z, 0.5 + k * 0.6); sound.play('splash', L.x, 0, L.z, 0.5); }
    // the thumb (or the stick, or A and D) leans the rod
    const stick = g.input.mx; if (Math.abs(stick) > 0.15) this.sway = damp(this.sway, stick * 1.05, 7, dt); else this.sway = damp(this.sway, 0, 0.55, dt); L.lean = damp(L.lean, clamp(this.sway, -1, 1), 10, dt);
    const match = clamp(-L.lean * Math.sign(this.run) * 1.25, -0.5, 1), stray = Math.abs(this.run) * (1 - match);
    const want = held ? 0.2 + 0.32 * k + 0.6 * stray * (0.35 + 0.65 * k) + (this.surge > 0 ? 0.24 : 0) : 0.07 + 0.14 * k + 0.22 * stray * k; L.k = clamp(damp(L.k, want * calm, held ? 3 : 4.5, dt), 0, 1.15);
    if (L.k > 0.9) { this.strain += dt / 1.5; if (Math.random() < dt * 9) sound.play('rope', undefined, undefined, undefined, 0.5); } else this.strain = Math.max(0, this.strain - dt / 1.1);
    if (this.strain >= 1) { g.hud.toast('Slipped the hook. It will tell this story for years.'); navigator.vibrate?.(30); this.back(); return; }
    if (held) { this.prog += (dt / this.reelT) * (1 - 0.5 * Math.min(1, stray) * k) * (L.k > 0.9 ? 0.35 : 1); this.lazy = 0; this.clickT -= dt; if (this.clickT < 0) { this.clickT = 0.13 + L.k * 0.12; sound.play('crank', undefined, undefined, undefined, 0.35); } }
    else { this.prog = Math.max(0, this.prog - dt * 0.035 * (0.3 + k)); this.lazy += dt; if (this.lazy > 30) { g.hud.toast('It got bored and left.'); this.back(); return; } }
    if (this.leapAt.length && this.prog > this.leapAt[0]) { this.leapAt.shift(); L.leaps++; this.surge = Math.max(this.surge, 0.5); }
    // where that puts the float: closer with every turn of the reel, swinging from side to side
    this.ang = wrapPi(this.ang - this.run * (0.16 + 0.3 * k) * (1 - 0.6 * Math.max(0, match)) * dt); this.ang += wrapPi(this.ang0 - this.ang) * (1 - Math.exp(-0.35 * dt)); let d = lerp(this.d0, 2.2, Math.min(1, this.prog)), x = 0, z = 0, n = 0;
    for (; n < 40; n++, d += 0.4) { x = W.x + fx(this.ang) * d; z = W.z + fz(this.ang) * d; if (this.wet(x, z)) break; } if (n === 40) { x = L.x; z = L.z; this.runT = -this.runT; }
    L.x = damp(L.x, x, 7, dt); L.z = damp(L.z, z, 7, dt); L.dip = damp(L.dip, 0.3 + 0.35 * L.k, 5, dt); this.face(dt, 2.2, -L.lean * 0.05);
    if (this.prog >= 1) this.land();
  }
  private wet(x: number, z: number) { if (!castable(x, z, 0.35, 0.2)) return false; const s = this.p.ship; if (!s) return true; const sp = spec(s); toLocal(s, x, 0, z, V); return !(Math.abs(V.z) < sp.L / 2 + 0.3 && Math.abs(V.x) < halfW(sp, clamp(V.z, -sp.L / 2, sp.L / 2)) + 0.3); }
  private land() { this.set(LINE.land); this.line.lean = 0; sound.play('splash', this.line.x, 0, this.line.z, 1); navigator.vibrate?.([30, 40, 30]); }

  /** The use and alt buttons while the line is out. */
  keys(use: boolean, alt: boolean) {
    const out = this.st === LINE.wait || this.st === LINE.reel; this.g.hud.prompt(null, out ? (this.st === LINE.wait ? 'Reel in' : 'Let it go') : null);
    if (this.st === LINE.show) { if (use) this.choose(true); else if (alt) this.choose(false); } else if (out && alt) this.back();
  }
  /** What the hands are busy with, for poses of their own. */
  get grip(): '' | 'wait' | 'bite' | 'reel' { const s = this.st; return s === LINE.wait ? 'wait' : s === LINE.bite ? 'bite' : s === LINE.reel || s === LINE.land || s === LINE.back ? 'reel' : ''; }
  /** Where the two palms belong under a fish that is being shown, in front of the camera: x, y, z and half the gap between them. */
  get palms(): [number, number, number, number] { const f = catchFrame(this.g.view.cam), up = this.st === LINE.free ? 0.05 * Math.sin(Math.min(1, this.t * 2) * Math.PI) : 0; const c = this.fish; return [f.x, f.y + (c ? belly(c.s) * catchSize(f, shownLength(c.s, c.g)) : -0.07) - 0.012 + up, 0.05 - f.d, Math.min(0.1, f.max * 0.13)]; }
  /** Set by hands that reach for `palms` themselves. Without it the whole pair is moved there. */
  reach = false;
  /** Move the hands in first person: drawn back to cast, flicked forward, leaning against the fish. */
  pose(root: THREE.Object3D, dt: number) {
    // camera moves ease here, because this runs every frame, rod or no rod
    this.focus = damp(this.focus, this.st === LINE.wait ? 0.15 : this.st === LINE.bite ? 0.2 : this.st === LINE.reel ? 0.1 : 0, this.st === LINE.bite ? 5 : 1.6, dt); this.shoulder = damp(this.shoulder, this.active ? 1 : 0, 2.6, dt); this.orbit = damp(this.orbit, this.st === LINE.show ? 2.75 : 0, this.st === LINE.show ? 2.4 : 4, dt);
    const L = this.line, t = this.t, P = this.ph; let rx = 0, ry = 0, rz = 0, x = 0, y = 0, k = 9, near = 0;
    switch (this.st) {
      case LINE.aim: { const b = t < TAP ? (t / TAP) * 0.3 : Math.max(0.3, L.k); rx = 0.1 + 0.62 * b; rz = -0.3 - 0.35 * b; ry = -0.1; y = 0.02; break; }
      case LINE.fly: rx = t < 0.16 ? -0.5 : 0; ry = t < 0.16 ? 0 : -0.1; k = t < 0.16 ? 22 : 5; break;
      case LINE.wait: rx = 0.1 - 0.12 * L.dip + Math.sin(t * 0.8) * 0.012; ry = -0.17; k = 4; break;
      case LINE.bite: rx = -0.06 + Math.sin(t * 24) * 0.03; ry = -0.13; k = 14; break;
      case LINE.reel: rx = 0.42 + 0.14 * L.k + Math.sin(t * 19) * 0.01 * L.k; ry = -L.lean * 0.5; rz = -L.lean * 0.42; x = L.lean * 0.06; break;
      case LINE.land: rx = 0.75; k = 7; break;
      case LINE.show: case LINE.free: { if (this.reach) { k = 8; break; } const c = this.g.view.cam, w = c.aspect > 1; x = w ? -Math.tan((c.fov * Math.PI) / 360) * c.aspect * 0.34 * 0.447 : 0; y = w ? 0.17 : 0.33; near = w ? 0.14 : 0.42; /* hands come together under the fish */ if (this.st === LINE.free) y += 0.06 * Math.sin(Math.min(1, t * 2) * Math.PI); k = 8; break; }
    }
    const f = 1 - Math.exp(-k * dt); P[0] += (rx - P[0]) * f; P[1] += (ry - P[1]) * f; P[2] += (rz - P[2]) * f; P[3] += (x - P[3]) * f; P[4] += (y - P[4]) * f; P[5] += (near - P[5]) * f; this.wide ||= root.scale.x; root.scale.x = this.wide * (1 - P[5]);
    // turn about the fist, not about the eye
    root.rotation.set(P[0], P[1], P[2], 'YXZ'); V.set(0.136, -0.161, -0.31); W.copy(V).applyEuler(root.rotation); root.position.set(V.x - W.x + P[3], V.y - W.y + P[4], V.z - W.z);
  }
  private ph = [0, 0, 0, 0, 0, 0]; private wide = 0;

  // ───────────── the catch ─────────────
  private show() {
    const f = this.fish!, old = save.log[f.s]; this.fresh = !old; this.best = !!old && f.g > old[1]; this.swap = -1; if (save.creel.length >= CREEL * 2) { let low = Infinity; for (let i = 0; i < save.creel.length; i += 2) { const c = { s: save.creel[i], g: save.creel[i + 1] }, w = worth(c); if (w < low) { low = w; this.swap = c.s; } } }
    this.set(LINE.show); this.g.hud.tip(''); sound.play(this.fresh || SPECIES[f.s].rarity > 2 ? 'win' : 'coin', undefined, undefined, undefined, 0.8); this.g.hud.fish.card({ fish: f, heft: heft(f), fresh: this.fresh, best: this.best, swap: this.swap, touch: this.g.input.touch }, (keep) => this.choose(keep));
  }
  /** Keep it or let it go. */
  choose(keep: boolean) {
    if (this.st !== LINE.show || this.t < 0.35) return; const f = this.fish!, g = this.g; g.hud.fish.card(null); const L = this.line; g.act(['catch', f.s, f.g, r2(this.bx), r2(this.bz), keep ? 1 : 0]); // where it took the hook, not where it was lifted out
    if (keep) { sound.play('clack'); save.luck = Math.max(0, save.luck - 0.34); this.set(LINE.none); this.fish = null; this.p.cool = 0.45; } else { save.luck = Math.min(4, save.luck + 1); this.set(LINE.free); g.hud.toast('Back it goes. The tide remembers a kindness.'); setTimeout(() => sound.play('splash', L.x, 0, L.z, 0.6), 620); } store();
  }
}
