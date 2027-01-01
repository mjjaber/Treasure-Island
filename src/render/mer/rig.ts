import * as THREE from 'three';
import { Joints, Side } from '../rig';
import { Pose, Solver, Spring } from '../motion';
import { MB, NMB, TAIL_Y } from './bones';
import { clamp, sat, smooth } from '../../core/math';

/**
 * The body of a Reefborn: back, arms, hands and face are solved like those of sailors (motion.ts); on top of that come a tail
 * of nine bones, and everything soft (hair, beard, cape, fins), which follows the water instead of gravity.
 *
 * The hips are the middle of the body: they sit at the origin of the root. Angles as in motion.ts; for the tail, which
 * hangs down, x > 0 bends it forward and z > 0 to the right.
 */
export const TAIL = MB.tail.length;
export class MPose {
  p = new Pose(); /** bend of each tail bone, forward and sideways, and a twist along the whole tail */ f = new Float32Array(TAIL); s = new Float32Array(TAIL); tw = 0;
  /** how far the fins at the hips (flap) and ears (fold: -1 laid back .. 1 spread) are moved */ flap = 0; ears = 0;
  /** the thing they carry: where it is from the chest joint, how it is turned, and how much it hangs on the right hand instead (1 = held) */ q = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, hand: 0, size: 1 }; /** how brightly the lights of the body burn */ glow = 1;
  clear() { this.p.clear(); this.f.fill(0); this.s.fill(0); this.tw = this.flap = this.ears = 0; Object.assign(this.q, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, hand: 0, size: 1 }); this.glow = 1; this.p.b.y = -0.9; return this; }
  copy(o: MPose) { this.p.copy(o.p); this.f.set(o.f); this.s.set(o.s); this.tw = o.tw; this.flap = o.flap; this.ears = o.ears; Object.assign(this.q, o.q); this.glow = o.glow; return this; }
  mix(o: MPose, t: number) { this.p.mix(o.p, t); for (let i = 0; i < TAIL; i++) { this.f[i] += (o.f[i] - this.f[i]) * t; this.s[i] += (o.s[i] - this.s[i]) * t; } this.tw += (o.tw - this.tw) * t; this.flap += (o.flap - this.flap) * t; this.ears += (o.ears - this.ears) * t; this.glow += (o.glow - this.glow) * t; for (const k of Object.keys(this.q) as (keyof MPose['q'])[]) this.q[k] += (o.q[k] - this.q[k]) * t; return this; }
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), L = new THREE.Matrix4(), L2 = new THREE.Matrix4();
const mk = (o: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) => o.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE);

/** Something soft that turns into the stream: a chain of bones, each with its own spring. */
interface Chain { bones: number[]; parent: number; at: [number, number, number][]; sp: Spring[]; /** how much the stream takes it along, and how far it may swing: forward, back, sideways in, sideways out (towards `side`) */ k: number; lim: [number, number, number, number]; side: number; /** how it lies when nothing pulls: forward, sideways */ rest: [number, number]; lift: number; }

export class MerRig extends Solver {
  private chains: Chain[]; /** the stream in the space of the root: against the way we move, plus a slow current */ flow = new THREE.Vector3(); private first = true;
  constructor(j: Joints, private girth: number, private armth: number) {
    super(j); while (this.J.length < NMB) this.J.push(new THREE.Matrix4()); while (this.skin.length < NMB) this.skin.push(new THREE.Matrix4());
    const sp = (n: number, k: number, d: number) => Array.from({ length: n }, () => new Spring(k, d, 2.2)), h = MB.hair; this.chains = [
      { bones: [h[0], h[1]], parent: MB.head, at: [[0, 1.6, 0.1], [0, 1.36, 0.155]], sp: sp(2, 26, 5), k: 0.75, lim: [0.05, 1.7, 0.5, 0.5], side: 0, rest: [-0.05, 0], lift: 0.16 },
      { bones: [h[2], h[3]], parent: MB.head, at: [[-0.085, 1.6, 0.01], [-0.115, 1.38, 0.05]], sp: sp(2, 28, 5), k: 0.7, lim: [0.15, 1.8, 0.04, 1.0], side: -1, rest: [-0.05, 0.03], lift: 0.16 },
      { bones: [h[4], h[5]], parent: MB.head, at: [[0.085, 1.6, 0.01], [0.115, 1.38, 0.05]], sp: sp(2, 28, 5), k: 0.7, lim: [0.15, 1.8, 0.04, 1.0], side: 1, rest: [-0.05, 0.03], lift: 0.16 },
      { bones: [MB.beard, MB.beard2], parent: MB.jaw, at: [j.beard, [j.beard[0], j.beard[1] - 0.13, j.beard[2] - 0.01]], sp: sp(2, 34, 6), k: 0.4, lim: [1.1, 0.02, 0.5, 0.5], side: 0, rest: [0.06, 0], lift: 0.12 },
      { bones: [...MB.cape], parent: MB.chest, at: [[0, 1.42, 0.115], [0, 1.12, 0.17], [0, 0.82, 0.18]], sp: sp(3, 18, 4.5), k: 0.65, lim: [0.02, 1.7, 0.5, 0.5], side: 0, rest: [-0.05, 0], lift: 0.07 }];
  }
  /** Tail, fins, soft things and what is carried; call after `solve`. T: seconds, stream: in the space of the root, metres per second. */
  soft(p: MPose, T: number, dt: number) {
    const J = this.J; let up: THREE.Matrix4 = J[MB.hips], y = this.j.hips[1]; for (let i = 0; i < TAIL; i++) { const b = MB.tail[i]; J[b].multiplyMatrices(up, mk(L, 0, TAIL_Y[i] - y, 0, p.f[i], p.tw / TAIL, p.s[i])); y = TAIL_Y[i]; up = J[b]; }
    for (const c of this.chains) { let par = c.parent, o = c.parent === MB.head ? this.j.head : c.parent === MB.jaw ? this.j.jaw : this.j.chest; c.bones.forEach((b, i) => { // where would a loose thread point, seen from the bone it hangs on?
      const e = J[par].elements, fx = this.flow.x * c.k, fy = this.flow.y * c.k + c.lift * (1 + 0.35 * Math.sin(T * 0.9 + i)), fz = this.flow.z * c.k, wob = 0.1 * (i + 1); let dx = e[0] * fx + e[1] * fy + e[2] * fz + Math.sin(T * 1.1 + i * 1.3 + c.side * 2) * wob, dy = e[4] * fx + e[5] * fy + e[6] * fz - 0.75, dz = e[8] * fx + e[9] * fy + e[10] * fz + Math.cos(T * 0.83 + i * 1.1 + c.side) * wob; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; if (dy > -0.15) dy = -0.15;
      const s = c.side || 1, tx = clamp(Math.atan2(-dz, -dy) + c.rest[0], -c.lim[1], c.lim[0]), tz = clamp(Math.asin(clamp(dx, -0.99, 0.99)) * s + c.rest[1], -c.lim[2], c.lim[3]) * s, S = c.sp[i]; if (this.first) { S.x = tx; S.z = tz; } S.step(dt, tx, tz); S.x = clamp(S.x, -c.lim[1] - 0.1, c.lim[0] + 0.05); this.loose(b, par, c.at[i], o, S.x, S.z); par = b; o = c.at[i]; }); }
    for (const s of [-1, 1] as Side[]) { const e = p.ears; this.loose(s < 0 ? MB.earL : MB.earR, MB.head, [s * 0.0735, 1.645, 0.013], this.j.head, 0.05 * Math.sin(T * 2.1 + s), 0, s * (0.42 * e + 0.05 * Math.sin(T * 1.3 + s * 2))); this.loose(s < 0 ? MB.hipL : MB.hipR, MB.tail[0], [s * 0.155, 0.75, 0], [0, TAIL_Y[0], 0], -0.15 * p.flap, s * (0.34 * p.flap + 0.08 * Math.sin(T * 1.4 + s)), s * -0.2 * p.flap); }
    // the thing they carry
    const q = p.q; mk(L, q.x, q.y, q.z, q.rx, q.ry, q.rz); L2.multiplyMatrices(J[MB.chest], L); if (q.hand > 0.001) { L.multiplyMatrices(J[MB.handR], mk(L, -0.024, -0.08, -0.004, -Math.PI / 2, 0, 0)); if (q.hand > 0.999) L2.copy(L); else { Q2.setFromRotationMatrix(L2); Q.setFromRotationMatrix(L); V.setFromMatrixPosition(L2); W.setFromMatrixPosition(L); L2.compose(V.lerp(W, q.hand), Q2.slerp(Q, q.hand), ONE); } } J[MB.prop].copy(L2); this.first = false;
  }
  /** Skin matrices of everything that sailors do not have. */
  finishMer(p: MPose) {
    this.finish(p.p); const at = (b: number, o: ArrayLike<number>, g = 1) => { const M = this.skin[b].copy(this.J[b]); if (g !== 1) M.multiply(L.makeScale(g, 1, g)); M.multiply(L.makeTranslation(-o[0], -o[1], -o[2])); };
    for (let i = 0; i < TAIL; i++) at(MB.tail[i], [0, TAIL_Y[i], 0], 1 + (this.girth - 1) * sat(1 - i / 7)); for (const c of this.chains) c.bones.forEach((b, i) => at(b, c.at[i])); for (const s of [-1, 1]) { at(s < 0 ? MB.earL : MB.earR, [s * 0.0735, 1.645, 0.013]); at(s < 0 ? MB.hipL : MB.hipR, [s * 0.155, 0.75, 0]); }
    const a = this.armth, j = this.j; if (a !== 1) for (const s of [-1, 1] as Side[]) for (const [b, o] of s < 0 ? ([[MB.uarmL, j.sho], [MB.farmL, j.elb], [MB.twistL, j.wri]] as const) : ([[MB.uarmR, j.sho], [MB.farmR, j.elb], [MB.twistR, j.wri]] as const)) at(b, [o[0] * s, o[1], o[2]], a);
    // a closing lid is stretched flat over the eye: the eye gives way, or it would show through
    { const d = 0.006 * smooth(0.25, 0.9, p.p.b.lid), h = this.J[MB.head].elements; if (d > 0) for (const b of [MB.eyeL, MB.eyeR]) { const e = this.skin[b].elements; e[12] += h[8] * d; e[13] += h[9] * d; e[14] += h[10] * d; } }
    { const M = this.skin[MB.prop].copy(this.J[MB.prop]); if (p.q.size !== 1) M.scale(W.setScalar(Math.max(0.001, p.q.size))); }
  }
}
