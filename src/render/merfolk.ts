import * as THREE from 'three';
import { G, look as quality } from './materials';
import { merMesh } from './mer';
import { assemble } from './people/assemble';
import { ready, seen, unwant, want } from './people/pages';
import { dye, newSkin } from './people/skin';
import { MPose, MerRig } from './mer/rig';
import * as V from './mer/moves';
import { merJoints, recipeOf, Who, WHO } from './mer/people';
import { merMat, newFlow } from './mer/surface';
import { NMB } from './mer/bones';
import { MB } from './mer/bones';
import { drift } from './motion';
import { clamp, damp, hyp, lerp, smooth, wrapPi } from '../core/math';
import type { Mob } from '../sim/types';

/** What the Reefborn can do. `swim` covers everything from a glide to a sprint; the speed decides. */
export type MerAnim = 'idle' | 'swim' | 'lead' | 'dart' | 'greet' | 'beckon' | 'point' | 'give' | 'sing' | 'laugh' | 'fear' | 'sit' | 'sleep';
const ACTS: Record<MerAnim, { f: V.Move; /** seconds to get into it */ in: number }> = { idle: { f: V.idle, in: 0.7 }, swim: { f: V.swim, in: 0.6 }, lead: { f: V.lead, in: 0.5 }, dart: { f: V.dart, in: 0.14 }, greet: { f: V.greet, in: 0.4 }, beckon: { f: V.beckon, in: 0.45 }, point: { f: V.point, in: 0.5 }, give: { f: V.offer, in: 0.5 }, sing: { f: V.sing, in: 0.8 }, laugh: { f: V.laugh, in: 0.3 }, fear: { f: V.fear, in: 0.25 }, sit: { f: V.sit, in: 0.9 }, sleep: { f: V.sleep, in: 1.6 } };

// Bodies are put together once and shared (there is normally only one of each).
const made = [0, 1, 2].map(() => new Map<string, THREE.BufferGeometry>()); let rest = 0;
const A = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();

/** As `strangers` in character.ts: the skin of the merfolk, worn by nobody. */
export const merStranger = () => merMat(Array.from({ length: NMB }, () => new THREE.Matrix4()), { value: new THREE.Color(1, 1, 1) }, newSkin(), newFlow());

/**
 * One of the Reefborn. The root is where the hips are (the middle of the body), nose towards -z, upright when it hovers.
 * Use: `new Merfolk(v)`, put `root` into the scene and move it, call `update` every frame.
 */
export class Merfolk {
  root = new THREE.Group(); readonly who: Who; private mesh: THREE.Mesh | null = null; private stand: THREE.Object3D | null; private k: MerRig; private skin = newSkin(); private flow = newFlow(); private tint = { value: new THREE.Color(1, 1, 1) }; private lod = -1; private asked = false;
  private cur = new MPose(); private from = new MPose(); private tgt = new MPose(); private act: MerAnim | '' = ''; private mixT = 1; private m: V.MerMood; private sayT = 0; private blinkT = 2; private lit = 1;
  private at = new THREE.Vector3(NaN, 0, 0); private vel = new THREE.Vector3(); private yaw = 0; private roll = 0; private goal: THREE.Vector3 | null = null; private see = new THREE.Vector3(); private attend = 0;
  private readonly arrive = () => { if (ready('mer')) this.dress(); else want('mer', this.arrive); };

  /** v: which of them (order of FOLK): 0 Ondri the scout, 1 Kessrin the warden, 2 old Sellin the singer, 3 Pim the gatherer. */
  constructor(readonly v: number, scale = 1) {
    this.who = WHO[((v % 4) + 4) % 4]; this.k = new MerRig(merJoints(this.who), this.who.girth, this.who.arm); this.root.scale.setScalar(this.who.size * scale); this.root.rotation.order = 'YXZ'; this.stand = merMesh(v); this.root.add(this.stand); dye(this.skin, this.who.dyes);
    this.m = { t: 0, T: v * 17.3 + 3, seed: v * 2.1 + 0.4, v: 0, turn: 0, vy: 0, ph: v, who: WHO.indexOf(this.who), shy: this.who.shy, tempo: this.who.tempo, pitch: 0, armed: !!this.who.prop };
  }
  private dress() { if (this.mesh) return; const g = this.body(quality.hi ? 1 : 2, true); if (!g) return; this.mesh = new THREE.Mesh(g, merMat(this.k.skin, this.tint, this.skin, this.flow)); this.mesh.castShadow = true; this.mesh.renderOrder = -1; /* their fins are see-through, and the sea must come after them */ this.root.add(this.mesh); this.stand?.removeFromParent(); this.stand = null; this.lod = quality.hi ? 1 : 2; }
  private body(lod: 0 | 1 | 2, now = false) { const key = this.who.key + lod, had = made[lod].get(key); if (had) return had; const t = performance.now(); if (t < rest && !now) return null; const g = assemble(recipeOf(this.who), lod); if (!g) return null; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.6); made[lod].set(key, g); const e = performance.now(); rest = e + 20 + (e - t) * 3; return g; }
  /** Close up, across a reef, and far away. */
  private detail() { if (!this.asked) { this.asked = true; want('mer', this.arrive); } if (!this.mesh) return; this.mesh.visible = seen(['mer']); const c = G.uCam.value, d = A.setFromMatrixPosition(this.root.matrixWorld).distanceTo(c) / this.root.scale.x, q = quality.hi ? [6, 22] : [0, 7], w = d < q[0] * (this.lod === 0 ? 1.1 : 1) ? 0 : d < q[1] * (this.lod === 1 ? 1.08 : 1) ? 1 : 2; if (w === this.lod) return; const g = this.body(w as 0 | 1 | 2); if (!g) return; this.lod = w; this.mesh.geometry = g; }

  /** Look at a place in the world (null: nowhere in particular). */
  lookAt(x: number | null, y = 0, z = 0) { if (x === null) this.goal = null; else (this.goal ??= new THREE.Vector3()).set(x, y, z); }
  /** Move the mouth for a while, as if talking. */
  say(seconds: number) { this.sayT = Math.max(this.sayT, seconds); }
  /** Put the spear, harp or jellyfish away, or take it out again. */
  arm(on: boolean) { this.m.armed = on && !!this.who.prop; }

  /** speed: metres per second through the water; pitch: nose up (> 0) or down while swimming, radians. */
  update(dt: number, a: MerAnim, speed: number, pitch = 0) {
    dt = Math.min(dt, 0.1); this.detail(); const m = this.m, r = this.root; m.T += dt; this.motion(dt, speed, pitch); if (!this.mesh) return; // the stand-in swims by itself
    if (a !== this.act) { this.from.copy(this.cur); this.mixT = this.act ? 0 : 1; this.act = a; m.t = 0; } else m.t += dt; const act = ACTS[a] ?? ACTS.idle, p = this.tgt.clear(), b = p.p.b; act.f(p, m, this.k); this.k.torso(p.p); this.k.toBody(p.p, -1); this.k.toBody(p.p, 1); this.face(p, dt, a);
    if (this.mixT < 1) { this.mixT = Math.min(1, this.mixT + dt / act.in); const e = this.mixT * this.mixT * (3 - 2 * this.mixT); this.cur.copy(this.from).mix(p, e); } else this.cur.copy(p); void b;
    this.k.dt = dt; this.k.solve(this.cur.p); this.k.soft(this.cur, m.T, dt); this.k.finishMer(this.cur);
    const s = this.cur.p.b, f = this.flow.uFlow.value; this.skin.uFace.value.set(clamp(this.who.mood + s.sm, -0.8, 1.15), clamp(s.wo, -1, 1), s.lid, 0); this.lit = damp(this.lit, this.cur.glow, 3, dt); f.x += dt * (1 + 0.55 * m.v); f.y = damp(f.y, 1 + 0.25 * m.v, 3, dt); f.z = this.lit; f.w = m.ph; void r;
  }
  /** How we move through the water, worked out from where we were last time. */
  private motion(dt: number, speed: number, pitch: number) {
    const m = this.m, r = this.root, h = Math.max(dt, 0.001), yaw = r.rotation.y; if (Number.isNaN(this.at.x)) { this.at.copy(r.position); this.yaw = yaw; } A.copy(r.position).sub(this.at).divideScalar(h); if (A.length() > 14) A.set(0, 0, 0); this.at.copy(r.position); this.vel.lerp(A, 1 - Math.exp(-6 * dt)); const turn = wrapPi(yaw - this.yaw) / h; this.yaw = yaw;
    m.turn = damp(m.turn, clamp(turn, -4, 4), 5, dt); m.v = damp(m.v, speed, speed > m.v ? 5 : 2.2, dt); m.vy = damp(m.vy, this.vel.y, 4, dt); m.pitch = damp(m.pitch, clamp(pitch, -1, 1), 4, dt); m.ph += dt * (2.1 + 1.05 * m.v) * m.tempo;
    this.roll = damp(this.roll, clamp(-m.turn * 0.22 * smooth(0.5, 2.5, m.v), -0.7, 0.7), 4, dt); if (this.mesh) this.mesh.rotation.z = -this.roll;
    // the stream past the body, seen from the body: where hair and capes point
    const q = this.k.flow.set(-this.vel.x + 0.1 * Math.sin(m.T * 0.31), -this.vel.y, -this.vel.z + 0.1 * Math.cos(m.T * 0.23)); const f = this.vel.length(); if (f < speed * 0.5) q.add(A.set(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(speed - f)); /* told to swim on the spot, as in the studio */ q.applyQuaternion(Q.setFromEuler(E.set(r.rotation.x, yaw, r.rotation.z, 'YXZ')).invert()).multiplyScalar(0.8);
  }
  /** Blinking, glances, looking at somebody, talking. */
  private face(p: MPose, dt: number, a: string) {
    const m = this.m, b = p.p.b, r = this.root; this.blinkT -= dt; if (this.blinkT < -0.2) this.blinkT = 2.4 + ((m.T * 7.13 + m.seed) % 1) * 4.2; if (this.blinkT < 0 && a !== 'sleep') b.lid = Math.max(b.lid, Math.sin((-this.blinkT / 0.2) * Math.PI)); b.ex += 0.06 * Math.round(drift(m.T * 1.7, m.seed + 3) * 1.6); b.sm += 0.14 * drift(m.T * 0.5, m.seed + 9); b.wo += 0.2 * drift(m.T * 0.4, m.seed + 12);
    if (this.sayT > 0) { this.sayT -= dt; const t = m.T, syl = Math.abs(Math.sin(t * 8.1 + Math.sin(t * 2.9) * 1.4)) * (0.55 + 0.45 * Math.sin(t * 2.1 + 1)), on = smooth(0, 0.15, this.sayT); b.jaw = Math.max(b.jaw, syl * 0.5 * on); b.sm += (0.2 * Math.sin(t * 4.7) - 0.1) * on; b.brow += 0.35 * Math.sin(t * 1.9) * on; b.nx += 0.04 * Math.sin(t * 3.7) * on; b.nz += 0.04 * Math.sin(t * 1.7) * on; }
    let want = 0, yaw = 0, pit = 0; if (this.goal && a !== 'sleep' && a !== 'dart') { const S = r.scale.x, c = this.see.copy(this.goal).sub(r.position); yaw = wrapPi(Math.atan2(-c.x, -c.z) - r.rotation.y); pit = Math.atan2(c.y - 0.72 * S, hyp(c.x, c.z)); want = Math.abs(yaw) < 2.1 && c.length() < 14 ? (a === 'sing' ? 0.45 : a === 'point' ? 0 : a === 'swim' || a === 'lead' ? 0.5 : 0.95) : 0; } this.attend = damp(this.attend, want, 3.5, dt); const w = this.attend; if (w < 0.01) return;
    const y = clamp(yaw, -1.15, 1.15), q = clamp(pit, -0.7, 0.7); if (a === 'swim' || a === 'lead') { b.ny = lerp(b.ny, y * 0.7, w); b.ex = lerp(b.ex, y * 0.25, w); return; } const shy = m.shy * (0.5 + 0.5 * Math.sin(m.T * 0.37)); b.ny = lerp(b.ny, y * 0.78 * (1 - 0.4 * shy) - b.hy - b.by, w); b.nx = lerp(b.nx, q * 0.75 - b.hx - b.bx - 0.14 * shy, w * 0.9); b.ex = lerp(b.ex, y * 0.25 + 0.1 * shy, w); b.ey = lerp(b.ey, q * 0.22 + 0.08 * shy, w);
  }
  /** The light they bring to a dark night: where it is (the lantern jellyfish, or else the glowing marks of the chest), and how strong. */
  lamp(o: THREE.Vector3) { const j = this.who.prop === 'jelly' && this.m.armed; if (this.mesh) o.setFromMatrixPosition(this.k.J[j ? MB.prop : MB.chest]).applyMatrix4(this.root.matrixWorld); else o.copy(this.root.position); return (j ? 1.4 : 0.26) * this.lit * (o.y > -0.9 ? 0.45 : 1); /* in the air it would only whiten the waves */ }
  private was = ''; private y = NaN; private climb = 0; private pace = 0;
  /** Live as the world says (src/sim/folk.ts): takes place, heading and state from `m`, and looks at whoever is near. */
  live(m: Mob, dt: number, folk: Iterable<{ x: number; y: number; z: number; space: number }>) {
    const r = this.root, st = m.st; this.pace = m.sp ?? (Number.isNaN(this.y) ? 0 : damp(this.pace, Math.min(8, hyp(m.x - r.position.x, m.z - r.position.z) / Math.max(dt, 0.001)), 4, dt)); /* guests are not told the speed */ const v = this.pace; if (Number.isNaN(this.y)) this.y = m.y; this.climb = damp(this.climb, (m.y - this.y) / Math.max(dt, 0.001), 5, dt); this.y = m.y; r.position.set(m.x, m.y, m.z); r.rotation.set(0, m.yaw, 0);
    let p = null as { x: number; y: number; z: number } | null, d = 13; for (const q of folk) { if (q.space) continue; const k = Math.hypot(q.x - m.x, q.y + 0.9 - m.y, q.z - m.z); if (k < d) { d = k; p = q; } } if (p && st !== 'show' && st !== 'flee' && st !== 'sleep') this.lookAt(p.x, p.y + 1.55, p.z); else this.lookAt(null);
    if (st !== this.was) { const s = { greet: 2.1, give: 2.4, lead: 1.8, show: 1.9 }[st]; if (s && this.was) this.say(s); this.was = st; }
    const merry = this.who === WHO[0] || this.who === WHO[3], a: MerAnim = st === 'greet' ? (this.who === WHO[0] && m.t > 1.9 ? 'laugh' : 'greet') : st === 'give' ? (merry && m.t > 1.9 ? 'laugh' : 'give') : st === 'sing' ? 'sing' : st === 'show' ? 'point' : st === 'lead' ? (v > 0.7 ? 'lead' : 'beckon') : st === 'flee' ? (v > 1.6 ? 'dart' : 'fear') : st === 'sit' || st === 'sleep' || st === 'fear' ? st /* the game does not use these yet: it only has to set the state */ : v > 0.35 ? 'swim' : 'idle';
    this.update(dt, a, v, Math.atan2(this.climb, Math.max(v, 1.2)));
  }
  /** Triangles drawn right now (for the studio). */
  get triangles() { return (this.mesh?.geometry.index?.count ?? 0) / 3; }
  dispose() { unwant(this.arrive); (this.mesh?.material as THREE.Material | undefined)?.dispose(); this.root.removeFromParent(); }
}
