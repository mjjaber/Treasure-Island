import * as THREE from 'three';
import { B, NB } from '../bones';
import type { Character } from '../character';

/**
 * A beaten drifter: the light flares, the ropes give way, and every bone falls for itself, rolls a little and lies
 * still; then embers eat what is left. Each piece is a stick with two heavy ends, which is enough to make it topple,
 * bounce and come to rest lying down. Works in the space of the body, so it also lies on a deck that moves.
 */
/** Pieces: bones that stay together, the two ends in the modelling pose, thickness. `j` names joints of the wearer. */
type End = THREE.Vector3; const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const GROUPS: { bones: number[]; ends: (j: Character['remains']['j']) => [End, End]; r: number }[] = [
  { bones: [B.hips, B.tailL, B.tailR], ends: () => [V(-0.14, 0.9, 0), V(0.14, 0.9, 0)], r: 0.08 }, { bones: [B.waist], ends: () => [V(0, 0.96, 0.05), V(0, 1.1, 0.07)], r: 0.06 }, { bones: [B.chest], ends: () => [V(0, 1.08, 0), V(0, 1.38, 0.03)], r: 0.13 }, { bones: [B.head, B.brow, B.lid, B.eyeL, B.eyeR, B.plume], ends: () => [V(0, 1.5, -0.01), V(0, 1.74, 0)], r: 0.1 }, { bones: [B.jaw, B.beard], ends: () => [V(0, 1.47, 0), V(0, 1.44, -0.1)], r: 0.035 }, { bones: [B.swing], ends: () => [V(0, 1.05, -0.03), V(0, 1.24, -0.03)], r: 0.065 },
  ...[-1, 1].flatMap((s) => { const L = s < 0, p = (k: 'sho' | 'elb' | 'wri' | 'thi' | 'kne' | 'ank', j: Character['remains']['j'], dy = 0) => V(s * j[k][0], j[k][1] + dy, j[k][2]); return [
    { bones: [L ? B.uarmL : B.uarmR], ends: (j: Character['remains']['j']): [End, End] => [p('sho', j), p('elb', j)], r: 0.05 }, { bones: L ? [B.farmL, B.twistL] : [B.farmR, B.twistR], ends: (j: Character['remains']['j']): [End, End] => [p('elb', j), p('wri', j)], r: 0.04 }, { bones: L ? [B.handL, B.fingL] : [B.handR, B.fingR], ends: (j: Character['remains']['j']): [End, End] => [p('wri', j), p('wri', j, -0.16)], r: 0.035 },
    { bones: [L ? B.thighL : B.thighR], ends: (j: Character['remains']['j']): [End, End] => [p('thi', j), p('kne', j)], r: 0.06 }, { bones: [L ? B.shinL : B.shinR], ends: (j: Character['remains']['j']): [End, End] => [p('kne', j), p('ank', j)], r: 0.045 }, { bones: [L ? B.footL : B.footR], ends: (j: Character['remains']['j']): [End, End] => [p('ank', j, -0.05), V(s * j.ank[0], 0.03, -0.14)], r: 0.03 }]; }),
];
/** For the shader: number of the piece each bone belongs to. */
export const PIECE: number[] = (() => { const a = new Array<number>(NB).fill(0); GROUPS.forEach((g, i) => { for (const b of g.bones) a[b] = i; }); return a; })();

interface Piece { bones: number[]; a: End; b: End; va: End; vb: End; len: number; r: number; /** middle and direction at the start */ m0: End; d0: End; from: THREE.Matrix4[]; wait: number; spin: number; roll: number; held: boolean; }
const M = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), D = V(0, 0, 0), C = V(0, 0, 0), ONE = V(1, 1, 1);
/** How long the pieces lie there, and how long the embers take. */
const LIE = 3.4, BURN = 1.9;

export class Wreck {
  private p: Piece[] = []; private t = 0; done = false;
  /** push: the way the last blow went, in the space of the body */
  constructor(readonly ch: Character, push: { x: number; z: number }, private ground: (x: number, z: number) => number = () => 0) {
    const R = ch.remains, rnd = () => Math.random() * 2 - 1; ch.wrap(0); if (R.whole) { this.done = true; return; } R.ember.uWreck.value.x = 1;
    const add = (bones: number[], a: End, b: End, r: number, from: THREE.Matrix4[], held = false) => { const m = a.clone().add(b).multiplyScalar(0.5), out = V(m.x, 0, m.z + 0.02); if (out.lengthSq() > 1e-5) out.normalize(); const k = 0.5 + Math.random() * 0.9, v = V(out.x * k + push.x * (0.5 + m.y * 0.9) + rnd() * 0.35, 0.3 + Math.random() * 1.3 * m.y * 0.7, out.z * k + push.z * (0.5 + m.y * 0.9) + rnd() * 0.35), w = V(rnd(), rnd(), rnd()).multiplyScalar(0.9); this.p.push({ bones, a, b, va: v.clone().add(w), vb: v.clone().sub(w), len: a.distanceTo(b), r, m0: m.clone(), d0: b.clone().sub(a).normalize(), from, wait: 0.05 + Math.random() * 0.16 + (held ? 0.05 : 0), spin: rnd() * 5, roll: 0, held }); };
    for (const g of GROUPS) { const [a, b] = g.ends(R.j), m = R.bones[g.bones[0]]; add(g.bones, a.applyMatrix4(m), b.applyMatrix4(m), g.r, g.bones.map((i) => R.bones[i].clone())); }
    if (R.held) { const m = R.held.matrix; add([], V(0, 0.02, 0.04).applyMatrix4(m), V(0, 0.06, -0.7).applyMatrix4(m), 0.025, [m.clone()], true); }
  }
  update(dt: number) {
    if (this.done) return; this.t += dt; const R = this.ch.remains, n = Math.max(1, Math.min(4, Math.ceil(dt / 0.012))), h = Math.min(dt, 0.05) / n, gone = Math.max(0, (this.t - LIE) / BURN);
    for (const p of this.p) { if (this.t < p.wait || this.t > LIE + BURN) continue;
      for (let i = 0; i < n; i++) { let low = false; for (const [e, v] of [[p.a, p.va], [p.b, p.vb]] as const) { v.y -= 9.8 * h; e.addScaledVector(v, h); const f = this.ground(e.x, e.z) + p.r; if (e.y < f) { low = true; e.y = f; if (v.y < 0) v.y = v.y < -0.7 ? v.y * -0.32 : 0; const k = Math.exp(-7 * h); v.x *= k; v.z *= k; } } if (low) p.spin *= Math.exp(-5 * h);
        D.subVectors(p.b, p.a); const l = D.length() || 1e-4, c = ((l - p.len) / l) * 0.5; D.multiplyScalar(c); p.a.add(D); p.b.sub(D); D.multiplyScalar(1 / Math.max(h, 1e-3)); p.va.add(D); p.vb.sub(D); p.roll += p.spin * h; }
      // from where the stick was to where it is
      C.addVectors(p.a, p.b).multiplyScalar(0.5); D.subVectors(p.b, p.a).normalize(); Q.setFromUnitVectors(p.d0, D).premultiply(Q2.setFromAxisAngle(D, p.roll)); M.compose(C, Q, ONE).multiply(T.makeTranslation(-p.m0.x, -p.m0.y, -p.m0.z));
      if (p.held) { R.held!.matrix.multiplyMatrices(M, p.from[0]); if (gone > 0) R.held!.matrix.scale(C.setScalar(Math.max(0.001, 1 - gone))); R.held!.matrixWorldNeedsUpdate = true; } else p.bones.forEach((b, i) => R.bones[b].multiplyMatrices(M, p.from[i])); }
    // the heart flares as it breaks, gutters, and goes out just before the embers begin
    const t = this.t, e = R.ember; this.ch.burn(t < 0.25 ? 1 + 5 * Math.sin((t / 0.25) * Math.PI) : Math.max(gone > 0 ? 0.9 : 0.12, 1 - t / 2.6)); e.uWreck.value.y = Math.min(1.1, gone * 1.1); e.uWreck.value.z = Math.max(0, 1 - t * 0.8); if (gone >= 1) this.done = true; }
  dispose() { this.ch.dispose(); }
}

/** All that lies about. */
export class Wrecks {
  private list: Wreck[] = [];
  /** A drifter was beaten: takes him over from the view. `deck`: the ship he stood on; `land`: height of the ground; `eye`: where the blow came from. */
  take(ch: Character, eye: THREE.Vector3, land: (x: number, z: number) => number, deck?: THREE.Object3D) {
    const r = ch.root, k = r.scale.x || 1, yaw = r.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), x = r.position.x, y = r.position.y, z = r.position.z; let dx = x - eye.x, dz = z - eye.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; r.updateMatrixWorld();
    // on rough ground every piece finds its own level; on decks and floors it is flat
    const rough = !deck && Math.abs(land(x, z) - y) < 0.35; const w = new Wreck(ch, { x: dx * c - dz * s, z: dx * s + dz * c }, rough ? (a, b) => (land(x + (a * c + b * s) * k, z + (b * c - a * s) * k) - y) / k : undefined); if (deck) deck.attach(r); this.list.push(w); while (this.list.length > 6) this.list.shift()!.dispose(); }
  update(dt: number) { for (const w of [...this.list]) { w.update(dt); if (w.done || !w.ch.root.parent) { w.dispose(); this.list.splice(this.list.indexOf(w), 1); } } }
}
