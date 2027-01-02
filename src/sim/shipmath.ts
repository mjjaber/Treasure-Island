import * as THREE from 'three';
import type { ShipS, Mob } from './types';
import { spec } from './types';
import { clamp, lerp, sat, smooth, TAU } from '../core/math';
import { halfW, railTop } from '../world/shipspec';
import { heave } from '../world/waves';
const e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
export const shipMat = (s: ShipS, out: THREE.Matrix4) => out.compose(p.set(s.x, s.y, s.z), q.setFromEuler(e.set(s.pitch, s.yaw, s.roll, 'YXZ')), one);
const m = new THREE.Matrix4(), mi = new THREE.Matrix4();
export const toWorld = (s: ShipS, x: number, y: number, z: number, o = new THREE.Vector3()) => o.set(x, y, z).applyMatrix4(shipMat(s, m));
export const toLocal = (s: ShipS, x: number, y: number, z: number, o = new THREE.Vector3()) => o.set(x, y, z).applyMatrix4(mi.copy(shipMat(s, m)).invert());
export const BALL_V = 62, BALL_G = 13;
/** Muzzle position and direction of a ship's gun in world space. */
export function muzzle(s: ShipS, i: number, yaw: number, pitch: number, pos: THREE.Vector3, dir: THREE.Vector3) {
  const c = spec(s).cannons[i], a = (c.side > 0 ? -Math.PI / 2 : Math.PI / 2) + yaw; dir.set(-Math.sin(a) * Math.cos(pitch), Math.sin(pitch), -Math.cos(a) * Math.cos(pitch)); pos.set(c.x, c.y + 0.1, c.z).addScaledVector(dir, 1.2); pos.applyMatrix4(shipMat(s, m)); dir.transformDirection(m);
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
/** The curve of a kraken arm, from its state alone, so that every player sees the same arm and the host can test hits on it. */
export function tentacle(mob: Mob, ship: ShipS | undefined, t: number, o: THREE.Vector3[]) {
  const ph = mob.v * 1.7, s = mob.t, bx = mob.x, bz = mob.z; const rise = mob.st === 'sink' ? 1 - sat(s / 2.5) : mob.st === 'rise' ? smooth(0, 2.2, s) : 1;
  const sw = (k: number, a: number) => Math.sin(t * k + ph) * a; const H = 15; const ca = Math.cos(mob.yaw), sa = Math.sin(mob.yaw); // yaw faces the ship
  const w = heave(bx, bz, t), fx = -sa, fz = -ca; o[0].set(bx, w - 5, bz); o[1].set(bx - fx * 2, w + 5, bz - fz * 2); o[2].set(bx + fx * 1 + sw(0.9, 2), w + 11.5, bz + fz * 1 + sw(0.7, 2)); o[3].set(bx + fx * 5.5 + sw(1.3, 2.4), w + 12 + sw(1.1, 2), bz + fz * 5.5 + sw(1.6, 2.4)); // the arm rides the storm waves; what touches the ship below comes from the ship
  if (mob.st === 'slam' && ship) { toWorld(ship, mob.tx, spec(ship).deckY + 0.4, mob.tz, A); const up = sat(s / 1.3), dn = smooth(1.5, 1.72, s), back = smooth(4, 5.2, s), k = dn * (1 - back); B.set(bx - fx * 6, w + H + 5, bz - fz * 6); o[2].lerp(C.set(bx - fx * 4, w + 15, bz - fz * 4), up * (1 - dn)); o[3].lerp(B, up * (1 - dn)); o[2].lerp(C.copy(A).lerp(o[0], 0.45).setY(w + 6.5), k); o[1].lerp(C.copy(A).lerp(o[0], 0.8).setY(w + 5), k); o[3].lerp(A, k); }
  // down to the deck, a pause, and up again with something in its grip
  if (mob.st === 'sip' && ship) { toWorld(ship, mob.tx, spec(ship).deckY + 1, mob.tz, A); const k = smooth(0.3, 2.6, s) * (1 - smooth(3.2, 5.2, s)); o[1].lerp(C.copy(A).lerp(o[0], 0.75).setY(w + 7), k); o[2].lerp(C.copy(A).lerp(o[0], 0.3).setY(A.y + 7.5), k); o[3].lerp(A, k); }
  if (mob.st === 'wrap' && ship) { const k = smooth(0, 1.6, s), sp = spec(ship), sd = mob.tx > 0 ? 1 : -1; toWorld(ship, -sd * 1.5, sp.deckY + 3.4, mob.tz, A); o[3].lerp(toWorld(ship, -sd * 3, sp.deckY + 0.5 + sw(2, 0.4), mob.tz, B), k); o[2].lerp(A.setY(A.y + 3), k); o[1].lerp(toWorld(ship, sd * 6.5, sp.deckY + 3.5, mob.tz, C), k); }
  if (ship && (mob.st === 'slam' || mob.st === 'sip' || mob.st === 'wrap')) overRail(o, ship);
  if (rise < 1) { const k = sat((1 - rise) * 1.6); for (const i of [2, 3]) { o[i].x = lerp(o[i].x, bx - fx * i * 0.7, k); o[i].z = lerp(o[i].z, bz - fz * i * 0.7, k); } /* straight up beside the ship, not through her */ for (const v of o) v.y -= (1 - rise) * 21; } return o;
}
const Q = new THREE.Vector3();
/** Bends an arm so that it lies over the rail and on the decks, and does not cut through them. */
function overRail(o: THREE.Vector3[], ship: ShipS) {
  const sp = spec(ship); for (let n = 0; n < 4; n++) { let up1 = 0, up2 = 0; shipMat(ship, m); mi.copy(m).invert(); for (let k = 2; k < 17; k++) { const u = k / 18, w = 1 - u; bezier(o, u, Q).applyMatrix4(mi); if (Math.abs(Q.z) > sp.L / 2 || Q.y < -3) continue; const hw = halfW(sp, Q.z), ax = Math.abs(Q.x); if (ax > hw + 0.3) continue; const floor = ax > hw - 0.5 || Math.abs(Q.z) > sp.L / 2 - 0.5 ? railTop(sp, Q.z) : Q.z > sp.zq ? sp.qdY : sp.deckY, r = (0.12 + Math.pow(w, 0.8) * 0.88) * 0.8, need = floor + r - Q.y; if (need <= 0.03) continue; const a = 3 * w * w * u, b = 3 * w * u * u, f = Math.min(need, 5) / (a * a + b * b); up1 = Math.max(up1, f * a); up2 = Math.max(up2, f * b); } if (!up1 && !up2) return; o[1].y += Math.min(up1, 7); o[2].y += Math.min(up2, 7); }
}
export const bezier = (P: THREE.Vector3[], t: number, o: THREE.Vector3) => { const i = 1 - t; return o.set(0, 0, 0).addScaledVector(P[0], i * i * i).addScaledVector(P[1], 3 * i * i * t).addScaledVector(P[2], 3 * i * t * t).addScaledVector(P[3], t * t * t); };
/** Pitch needed to drop a ball at a horizontal distance. */
export const lob = (d: number, dy: number) => { const v2 = BALL_V * BALL_V, k = v2 * v2 - BALL_G * (BALL_G * d * d + 2 * dy * v2); return k < 0 ? 0.6 : clamp(Math.atan((v2 - Math.sqrt(k)) / (BALL_G * d)), -0.15, 0.6); };
export { lerp, TAU };
