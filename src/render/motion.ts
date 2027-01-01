import * as THREE from 'three';
import { arm, B, Joints, leg, NB, Side } from './rig';
import type { V3 } from './sculpt';
import { sat, smooth } from '../core/math';

/**
 * How bodies move. A pose says where the hips are, how the back bends, and where the hands and feet should be;
 * the solver finds the elbows and knees. That keeps feet planted, hands on the wheel and two hands on one shovel.
 *
 * Right-hand side is +X, forward is -Z. Angles: x > 0 looks up, y > 0 turns left, z > 0 leans left.
 */
const ARM = { /** where the hand should be */ x: 0, y: 0, z: 0, /** which way the elbow points */ qx: 0, qy: 0, qz: 0, /** hold: 1 = the hand keeps the directions below, 0 = it follows the forearm */ a: 0, /** the way the thumb (and a held tool) points */ dx: 0, dy: 0, dz: 0, /** from the fingers to the wrist; 0 = along the forearm */ ux: 0, uy: 0, uz: 0, /** extra bend of the wrist */ wx: 0, wy: 0, wz: 0, /** fingers: -1 open .. 1 fist */ g: 0, /** 0 = given relative to the chest joint, 1 = in body space */ bs: 0 };
const LEG = { /** ankle */ x: 0, y: 0, z: 0, /** foot pitch and turn */ p: 0, w: 0, /** 1 = foot keeps that pitch in the world, 0 = follows the shin */ a: 1, /** knee out to the side */ k: 0 };
const BODY = { /** hip offset */ x: 0, y: 0, z: 0, hx: 0, hy: 0, hz: 0, /** bend of the back */ bx: 0, by: 0, bz: 0, /** head */ nx: 0, ny: 0, nz: 0, /** shoulders up */ sl: 0, sr: 0, jaw: 0, brow: 0, lid: 0, /** where the eyes look */ ex: 0, ey: 0, /** breath */ br: 0, /** mouth: -1 grim .. 1 laughing, and brows: -1 angry .. 1 worried (added to the mood of the face) */ sm: 0, wo: 0 };
type Arm = typeof ARM; type Leg = typeof LEG; type Body = typeof BODY;
const AK = Object.keys(ARM) as (keyof Arm)[], LK = Object.keys(LEG) as (keyof Leg)[], BK = Object.keys(BODY) as (keyof Body)[];
export class Pose {
  b: Body = { ...BODY }; L: Arm = { ...ARM }; R: Arm = { ...ARM }; FL: Leg = { ...LEG }; FR: Leg = { ...LEG };
  arm(s: Side) { return s < 0 ? this.L : this.R; } leg(s: Side) { return s < 0 ? this.FL : this.FR; }
  clear() { Object.assign(this.b, BODY); Object.assign(this.L, ARM); Object.assign(this.R, ARM); Object.assign(this.FL, LEG); Object.assign(this.FR, LEG); return this; }
  copy(o: Pose) { Object.assign(this.b, o.b); Object.assign(this.L, o.L); Object.assign(this.R, o.R); Object.assign(this.FL, o.FL); Object.assign(this.FR, o.FR); return this; }
  /** A hand on its way from low to high (or back) swings out past the shoulder instead of through it. `o`: where it came from, `b`: where it goes, t: how far along. */
  arc(o: Arm, b: Arm, s: Side, t: number) { const k = 4 * t * (1 - t) * smooth(0.3, 0.75, Math.abs(b.y - o.y)), a = this.arm(s); a.x += s * 0.24 * k; a.z -= 0.12 * k; }
  /** Move towards another pose. */
  mix(o: Pose, t: number) { this.mixBody(o, t); this.mixArm(o, -1, t); this.mixArm(o, 1, t); this.mixLegs(o, t); return this; }
  mixBody(o: Pose, t: number) { for (const k of BK) this.b[k] += (o.b[k] - this.b[k]) * t; }
  mixArm(o: Pose, s: Side, t: number) { const a = this.arm(s), b = o.arm(s); for (const k of AK) a[k] += (b[k] - a[k]) * t; }
  mixLegs(o: Pose, t: number) { for (const k of LK) { this.FL[k] += (o.FL[k] - this.FL[k]) * t; this.FR[k] += (o.FR[k] - this.FR[k]) * t; } }
}

const e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), L = new THREE.Matrix4(), L2 = new THREE.Matrix4();
const S = new THREE.Vector3(), T = new THREE.Vector3(), E = new THREE.Vector3(), W = new THREE.Vector3(), D = new THREE.Vector3(), U = new THREE.Vector3(), P = new THREE.Vector3(), X = new THREE.Vector3(), N = new THREE.Vector3(), H = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const mk = (o: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) => o.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), one);
/** Matrix from an origin and three axes. */
const axes = (o: THREE.Matrix4, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, p: THREE.Vector3) => o.set(x.x, y.x, z.x, p.x, x.y, y.y, z.y, p.y, x.z, y.z, z.z, p.z, 0, 0, 0, 1);

/** Turns poses into bone matrices. */
export class Solver {
  /** bone to body space (for hanging things on) and the matrices for the skin */
  J: THREE.Matrix4[] = Array.from({ length: NB }, () => new THREE.Matrix4()); skin: THREE.Matrix4[] = Array.from({ length: NB }, () => new THREE.Matrix4()); private ua: number; private fa: number; private th: number; private sh: number;
  /** seconds since the last pose; limits how fast an elbow or a knee can swing round when a pose turns it over */
  dt = 1; private bends = Array.from({ length: 4 }, () => new THREE.Vector3());
  constructor(public j: Joints) { this.ua = j.sho[1] - j.elb[1]; this.fa = j.elb[1] - j.wri[1]; this.th = j.thi[1] - j.kne[1]; this.sh = j.kne[1] - j.ank[1]; }

  /** Hips, back and head. */
  torso(p: Pose, M = this.J) {
    const b = p.b, j = this.j; mk(M[B.hips], j.hips[0] + b.x, j.hips[1] + b.y, j.hips[2] + b.z, b.hx, b.hy, b.hz);
    M[B.waist].multiplyMatrices(M[B.hips], mk(L, j.waist[0] - j.hips[0], j.waist[1] - j.hips[1], j.waist[2] - j.hips[2], b.bx * 0.45, b.by * 0.4, b.bz * 0.5));
    M[B.chest].multiplyMatrices(M[B.waist], mk(L, j.chest[0] - j.waist[0], j.chest[1] - j.waist[1], j.chest[2] - j.waist[2], b.bx * 0.55, b.by * 0.6, b.bz * 0.5));
    M[B.head].multiplyMatrices(M[B.chest], mk(L, j.head[0] - j.chest[0], j.head[1] - j.chest[1], j.head[2] - j.chest[2], b.nx, b.ny, b.nz)); return M;
  }
  /** Turn hands given relative to the chest joint into body space, so poses can be blended. */
  toBody(p: Pose, s: Side) { const a = p.arm(s), C = this.J[B.chest]; if (a.bs > 0.5) return; a.bs = 1; v.set(a.x, a.y, a.z).applyMatrix4(C); a.x = v.x; a.y = v.y; a.z = v.z; const d = (k: 'q' | 'd' | 'u') => { const o = a as unknown as Record<string, number>; v.set(o[k + 'x'], o[k + 'y'], o[k + 'z']); const l = v.length(); if (l < 1e-5) return; v.transformDirection(C).multiplyScalar(l); o[k + 'x'] = v.x; o[k + 'y'] = v.y; o[k + 'z'] = v.z; }; d('q'); d('d'); d('u'); }
  /** Arm by angles, relative to the chest: forward, out to the side, bend of the elbow, inward turn of the forearm. */
  swing(p: Pose, s: Side, fwd: number, out: number, bend: number, turn = 0) {
    const a = p.arm(s), j = this.j; q.setFromEuler(e.set(fwd, 0, s * out, 'ZXY')); U.set(0, -1, 0).applyQuaternion(q); X.set(0, -Math.cos(bend), -Math.sin(bend)); X.applyAxisAngle(v.set(0, 1, 0), s * turn); X.applyQuaternion(q);
    const sx = s * j.sho[0] - j.chest[0], sy = j.sho[1] - j.chest[1], sz = j.sho[2] - j.chest[2]; const ex = sx + U.x * this.ua, ey = sy + U.y * this.ua, ez = sz + U.z * this.ua; a.x = ex + X.x * this.fa; a.y = ey + X.y * this.fa; a.z = ez + X.z * this.fa;
    a.qx = ex - (sx + a.x) / 2; a.qy = ey - (sy + a.y) / 2; a.qz = ez - (sz + a.z) / 2; const l = Math.hypot(a.qx, a.qy, a.qz); if (l < 0.02) { X.set(0, 0, 1).applyQuaternion(q); a.qx = X.x; a.qy = X.y; a.qz = X.z; } else { a.qx /= l; a.qy /= l; a.qz /= l; }
  }
  /** Leg by angles, relative to the hips (call `torso` first): forward, out, knee, foot. */
  kick(p: Pose, s: Side, fwd: number, out: number, knee: number, foot = 0) {
    const f = p.leg(s), j = this.j, H = this.J[B.hips]; q.setFromEuler(e.set(fwd, 0, s * out, 'ZXY')); U.set(0, -1, 0).applyQuaternion(q); X.set(0, -Math.cos(knee), Math.sin(knee)).applyQuaternion(q); v.set(s * j.thi[0] - j.hips[0] + U.x * this.th + X.x * this.sh, j.thi[1] - j.hips[1] + U.y * this.th + X.y * this.sh, j.thi[2] - j.hips[2] + U.z * this.th + X.z * this.sh).applyMatrix4(H); f.x = v.x; f.y = v.y; f.z = v.z; f.a = 0; f.p = foot; f.w = 0; f.k = out * 0.8;
  }

  /** Two bones from S to T with the joint pushed towards P. Returns the joint in E; T is pulled in if it is out of reach. */
  private reach(a: number, b: number, last?: THREE.Vector3) { N.copy(T).sub(S); let d = N.length(); const max = a + b, soft = max * 0.022, near = max * 0.976; if (d > near) { const c = near + soft * (1 - Math.exp((near - d) / soft)); T.copy(S).addScaledVector(N, c / d); d = c; } // softly: a limb that snaps straight looks like a hinge
    d = Math.max(d, 0.02); N.normalize(); const min = (a + b) * 0.33; if (d < min) { d = min; T.copy(S).addScaledVector(N, d); } /* an elbow or knee cannot fold flat */ const k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - k * k)); P.addScaledVector(N, -P.dot(N)); if (P.lengthSq() < 1e-8) P.set(0.01, 0, 1).addScaledVector(N, -N.z); P.normalize(); if (last) this.ease(last); E.copy(S).addScaledVector(N, k).addScaledVector(P, h); }
  /** Let P turn around N no faster than a joint should. */
  private ease(last: THREE.Vector3) { const o = X.copy(last).addScaledVector(N, -last.dot(N)), l = o.length(), most = 17 * this.dt; if (l > 0.1) { o.multiplyScalar(1 / l); const c = o.dot(P); if (c < Math.cos(Math.min(most, Math.PI))) { const y = D.crossVectors(N, o), g = y.dot(P) < 0 ? -1 : 1; P.copy(o).multiplyScalar(Math.cos(most)).addScaledVector(y, Math.sin(most) * g); } } last.copy(P); }
  /** A bone running from `from` to `to` (its -Y axis) that hinges around the axis H. */
  private bone(o: THREE.Matrix4, from: THREE.Vector3, to: THREE.Vector3) { const y = X.copy(from).sub(to).normalize(), x = D.copy(H).addScaledVector(y, -H.dot(y)).normalize(), z = U.crossVectors(x, y); axes(o, x, y, z, from); }

  /** Turn matrix a towards b (same origin as b). */
  private turn(a: THREE.Matrix4, b: THREE.Matrix4, t: number) { if (t > 0.999) { a.copy(b); return; } q1.setFromRotationMatrix(a); q2.setFromRotationMatrix(b); v.setFromMatrixPosition(b); a.compose(v, q1.slerp(q2, t), one); }
  solve(p: Pose) {
    const M = this.torso(p), j = this.j, b = p.b;
    for (const s of [-1, 1] as Side[]) {
      const A = p.arm(s), id = arm(s), up = s < 0 ? b.sl : b.sr; S.set(s * j.sho[0] - j.chest[0], j.sho[1] - j.chest[1] + up, j.sho[2] - j.chest[2]).applyMatrix4(M[B.chest]);
      T.set(A.x, A.y, A.z); P.set(A.qx, A.qy, A.qz); if (P.lengthSq() < 1e-6) P.set(s * 0.35, -0.5, 0.7); const px = P.x, py = P.y, pz = P.z, h = sat(A.a), el0 = this.bends[s < 0 ? 0 : 1]; this.reach(this.ua, this.fa, h > 0.001 ? undefined : el0);
      let hx = 0, hy = 0, hz = 0; if (h > 0.001) { // the palm goes to the target, so the wrist sits behind it
        D.set(A.dx, A.dy, A.dz).normalize(); U.set(A.ux, A.uy, A.uz); if (U.lengthSq() < 0.01) U.copy(E).sub(T); U.addScaledVector(D, -U.dot(D)).normalize(); hx = U.x; hy = U.y; hz = U.z; T.set(A.x, A.y, A.z).addScaledVector(U, 0.062 * h); P.set(px, py, pz); this.reach(this.ua, this.fa, el0); }
      H.crossVectors(P, N); const el = W.copy(E); this.bone(M[id.u], S, el); this.bone(M[id.f], el, T);
      // hand
      mk(L, 0, -(j.elb[1] - j.wri[1]), 0, A.wx, A.wy, s * A.wz); M[id.h].multiplyMatrices(M[id.f], L); if (h > 0.001) { U.set(hx, hy, hz); D.set(A.dx, A.dy, A.dz).normalize(); const z = v.copy(D).negate(), x = X.crossVectors(U, z); axes(L2, x, U, z, T); this.turn(M[id.h], L2, h); }
      { // share the twist of the hand with the forearm
        const F = M[id.f].elements, Q = M[id.h].elements, a = -(Q[0] * F[8] + Q[1] * F[9] + Q[2] * F[10]), c = Q[0] * F[0] + Q[1] * F[1] + Q[2] * F[2]; mk(L, 0, -(j.elb[1] - j.wri[1]), 0, 0, Math.hypot(a, c) > 0.2 ? Math.atan2(a, c) * 0.5 : 0, 0); M[s < 0 ? B.twistL : B.twistR].multiplyMatrices(M[id.f], L); }
      M[id.g].multiplyMatrices(M[id.h], mk(L, 0, j.knu[1] - j.wri[1], 0, 0, 0, -s * A.g * (A.g > 0 ? 1.02 : 0.75)));
      // leg
      const F = p.leg(s), il = leg(s); S.set(s * j.thi[0] - j.hips[0], j.thi[1] - j.hips[1], j.thi[2] - j.hips[2]).applyMatrix4(M[B.hips]); T.set(F.x, F.y, F.z); P.set(s * F.k + Math.sin(-F.w) * 0.7, 0, -1).transformDirection(M[B.hips]); this.reach(this.th, this.sh, this.bends[s < 0 ? 2 : 3]); H.crossVectors(N, P); const kn = W.copy(E); this.bone(M[il.t], S, kn); this.bone(M[il.s], kn, T);
      mk(L, 0, -(j.kne[1] - j.ank[1]), 0, F.p, 0, 0); M[il.f].multiplyMatrices(M[il.s], L); if (F.a > 0.001) { mk(L2, T.x, T.y, T.z, F.p, F.w, 0); this.turn(M[il.f], L2, F.a); }
    }
    // face
    const C = M[B.head], rel = (o: V3, id: number, rx: number, ry = 0, rz = 0, dy = 0, dz = 0) => M[id].multiplyMatrices(C, mk(L, o[0] - j.head[0], o[1] - j.head[1] + dy, o[2] - j.head[2] + dz, rx, ry, rz));
    rel(j.jaw, B.jaw, j.shut - b.jaw * 0.42); rel(j.brow, B.brow, 0, 0, 0, b.brow * 0.014); rel(j.eye.map((c, i) => (i ? c : 0)) as V3, B.lid, -sat(b.lid) * j.blink + b.ey * 0.35 * (1 - sat(b.lid)), 0, 0, 0, -0.0012 * sat(b.lid)) /* a closing lid rides over the bulge of the eye */; rel([-j.eye[0], j.eye[1], j.eye[2]], B.eyeL, b.ey, b.ex); rel(j.eye, B.eyeR, b.ey, b.ex);
  }
  /** Loose parts: angles around X and Z at their joints. */
  loose(id: number, parent: number, at: V3, from: V3, rx: number, rz: number, ry = 0) { this.J[id].multiplyMatrices(this.J[parent], mk(L, at[0] - from[0], at[1] - from[1], at[2] - from[2], rx, ry, rz)); }
  /** Skin matrices: undo the modelling pose, then move. Breathing swells the chest a little. */
  finish(p: Pose) {
    const j = this.j, at = (id: number, o: V3, sx = 1) => { const M = this.skin[id].copy(this.J[id]); M.multiply(L.makeTranslation(-o[0] * sx, -o[1], -o[2])); };
    at(B.hips, j.hips); at(B.waist, j.waist); at(B.head, j.head); { const k = 1 + p.b.br * 0.012, kz = 1 + p.b.br * 0.03; this.skin[B.chest].copy(this.J[B.chest]).multiply(L.makeScale(k, 1, kz)).multiply(L2.makeTranslation(-j.chest[0], -j.chest[1], -j.chest[2])); }
    for (const s of [-1, 1] as Side[]) { const a = arm(s), l = leg(s); at(a.u, j.sho, s); at(a.f, j.elb, s); at(a.h, j.wri, s); at(a.g, j.knu, s); at(s < 0 ? B.twistL : B.twistR, j.wri, s); at(l.t, j.thi, s); at(l.s, j.kne, s); at(l.f, j.ank, s); }
    at(B.tailL, j.tail, -1); at(B.tailR, j.tail); at(B.plume, j.plume); at(B.beard, j.beard); at(B.swing, j.swing); at(B.jaw, j.jaw); at(B.brow, j.brow); at(B.lid, [0, j.eye[1], j.eye[2]]); at(B.eyeL, j.eye, -1); at(B.eyeR, j.eye);
  }
}

/** A swinging thing: two angles pulled back to rest, pushed by the movement of the body. */
export class Spring { x = 0; z = 0; private vx = 0; private vz = 0; constructor(private k: number, private d: number, private lim = 1.2) {} step(dt: number, tx: number, tz: number) { const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for (let i = 0; i < n; i++) { this.vx += ((tx - this.x) * this.k - this.vx * this.d) * h; this.vz += ((tz - this.z) * this.k - this.vz * this.d) * h; this.x += this.vx * h; this.z += this.vz * h; } this.x = Math.max(-this.lim, Math.min(this.lim, this.x)); this.z = Math.max(-this.lim, Math.min(this.lim, this.z)); } kick(x: number, z = 0) { this.vx += x; this.vz += z; } }

/** Smooth curve through rows of [time, value, value...]; `out` gets the values. */
export function keys(K: number[][], t: number, out: number[]) { const n = K.length; if (t <= K[0][0]) { for (let c = 1; c < K[0].length; c++) out[c - 1] = K[0][c]; return out; } if (t >= K[n - 1][0]) { for (let c = 1; c < K[0].length; c++) out[c - 1] = K[n - 1][c]; return out; } let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], p = K[Math.max(0, i - 1)], r = K[Math.min(n - 1, i + 2)], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u; for (let c = 1; c < a.length; c++) { const m0 = i ? ((b[c] - p[c]) / (b[0] - p[0])) * h : 0, m1 = i < n - 2 ? ((r[c] - a[c]) / (r[0] - a[0])) * h : 0; out[c - 1] = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * m1; } return out; }
/** Slow, smooth wandering between -1 and 1. */
export const drift = (t: number, s: number) => (Math.sin(t * 0.61 + s * 7.1) + Math.sin(t * 0.37 + s * 3.3) * 0.8 + Math.sin(t * 1.07 + s * 11.7) * 0.4) / 2.2;
