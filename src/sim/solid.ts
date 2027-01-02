import * as THREE from 'three';
import { clamp, damp, dampAngle, fx, fz, hyp, lerp, sat, wrapPi, yawTo } from '../core/math';
import { halfW, railTop } from '../world/shipspec';
import { shipMat } from './shipmath';
import type { Mob, ShipS } from './types';
import { spec } from './types';
import { girth } from './whalemath';

/**
 * Nothing goes through anything else. A body in the sea is a row of balls; a ship is the shape of her hull, from the keel to the rail.
 * Whatever overlaps is pushed apart along the shortest way out, and the two share the push by weight.
 */
export interface Ball3 { x: number; y: number; z: number; r: number; }
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), L = new THREE.Vector3(), OUT = new THREE.Vector3();
/** Sets up a ship for `press`. */
const face = (s: ShipS) => { shipMat(s, M); I.copy(M).invert(); };
/** How deep a ball sits in the hull that `face` set up; OUT is the push that frees it, in the world. `wall`: how far the sides go on above the rail, for beasts that have no business on deck. */
function press(s: ShipS, x: number, y: number, z: number, r: number, wall = 0): number {
  const sp = spec(s), H = sp.L / 2; L.set(x, y, z).applyMatrix4(I); if (Math.abs(L.z) > H + r || Math.abs(L.x) > sp.B / 2 + r || L.y < -sp.draft - r) return 0;
  const q = clamp(L.z, -H, H), top = railTop(sp, q), w = halfW(sp, q) * lerp(0.62, 1, sat((L.y + sp.draft) / (sp.draft + 0.4))), side = w + r - Math.abs(L.x), end = H + r - Math.abs(L.z), up = top + wall + r - L.y; if (side <= 0 || end <= 0 || up <= 0) return 0;
  const down = L.y < -sp.draft * 0.55 ? L.y + r + sp.draft : 99, over = !wall && L.y > top - 0.2 ? up : 99, m = Math.min(side, end, down, over);
  if (m === side) OUT.set(L.x < 0 ? -m : m, 0, 0); else if (m === end) OUT.set(0, 0, L.z < 0 ? -m : m); else if (m === down) OUT.set(0, -m, 0); else OUT.set(0, m, 0); OUT.transformDirection(M).multiplyScalar(m); return m;
}
/** Frees a ball from every hull near it. Returns the ship it touched. */
export function offHulls(ships: readonly ShipS[], b: { x: number; y: number; z: number }, dy: number, r: number): ShipS | null {
  let hit: ShipS | null = null; for (const s of ships) { if (s.sink > 0.5 || hyp(s.x - b.x, s.z - b.z) > 16 + r) continue; face(s); if (press(s, b.x, b.y + dy, b.z, r) > 0) { b.x += OUT.x; b.y += OUT.y; b.z += OUT.z; hit = s; } } return hit;
}
/** The coils of the serpent lie round a ship, over her or under her, never in her. `from`: the first joint that minds. */
export function offCoil(C: number[], ships: readonly ShipS[], from = 1, wall = 0) {
  for (const s of ships) { if (s.sink > 0.5 || !C.length || hyp(s.x - C[0], s.z - C[2]) > 75) continue; face(s); for (let i = from * 3; i < C.length; i += 3) if (hyp(s.x - C[i], s.z - C[i + 2]) < 17 && press(s, C[i], C[i + 1], C[i + 2], 1.15, wall) > 0) { C[i] += OUT.x; C[i + 1] += OUT.y; C[i + 2] += OUT.z; } }
}

const B: Ball3[] = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, r: 0 })); let n = 0;
/** One ball of a long body: `f` metres ahead of its middle, `u` above it. */
const put = (m: Mob, f: number, u: number, r: number, tilt = 0) => { const b = B[n++], c = Math.cos(tilt); b.x = m.x + fx(m.yaw) * f * c; b.y = m.y + u + f * Math.sin(tilt); b.z = m.z + fz(m.yaw) * f * c; b.r = r; };
/** What a creature of the sea is made of, as far as others bump into it. Returns how many balls of `B` are in use. */
export function balls(m: Mob): readonly Ball3[] {
  n = 0; switch (m.type) {
    case 's': put(m, 1, 0.1, 0.45); put(m, -0.6, 0.1, 0.45); break;
    case 'm': put(m, 6.2, 0.1, 1.2); put(m, 3.4, 0.4, 2.1); put(m, 0.4, 0.7, 2.6); put(m, -3, 0.6, 1.8); put(m, -6.5, 0.3, 0.9); break;
    case 'w': for (const f of m.st === 'tail' ? [20, 13, 6, -2] : [20, 13, 6, -2, -10, -17]) put(m, f, 0, girth(-f) * 0.94, m.tx || 0); break;
    case 'k': put(m, 0, 2.5, 5.4); break;
    case 't': if (m.t >= 0) put(m, 0, 0.5, 2); break;
    case 'f': put(m, 0, 0, 0.6); break;
    case 'v': if (m.v === 6 && m.st !== 'bite') put(m, 0, 0, 2.1); break;
  } return B;
}
export const count = () => n;
/** What share of a push the creature takes; the ship takes the rest. */
const SHARE: Record<string, number> = { w: 0.45, m: 0.75, k: 0.25 };
export interface Bump { s: ShipS; /** how hard, in metres a second */ v: number; x: number; y: number; z: number; }
/** Keeps one creature out of every hull. Gives back the hardest knock, if there was one. */
export function shoulder(m: Mob, ships: readonly ShipS[], dt: number): Bump | null {
  if (m.st === 'dead' && m.type === 'w') return null; let hit: Bump | null = null;
  for (const s of ships) {
    if (s.sink > 0.5 || hyp(s.x - m.x, s.z - m.z) > (m.type === 'w' ? 42 : 27)) continue; const k0 = (balls(m), n), ride = s.anchor > 0.3 ? 1 : SHARE[m.type] ?? 1; let best = 0, nx = 0, nz = 0, px = 0, py = 0, pz = 0, turn = 0;
    for (let i = 0; i < k0; i++) { balls(m); const b = B[i]; face(s); const d = press(s, b.x, b.y, b.z, b.r, 4); if (d <= 0) continue; const x = OUT.x, y = OUT.y, z = OUT.z; m.x += x * ride; m.z += z * ride; m.y += y; if (ride < 1) { s.x -= x * (1 - ride); s.z -= z * (1 - ride); } const ax = b.x - m.x, az = b.z - m.z; turn += (az * x - ax * z) / (ax * ax + az * az + 20); if (d > best) { best = d; const l = hyp(x, z) || 1; nx = x / l; nz = z / l; px = b.x - nx * b.r; pz = b.z - nz * b.r; py = b.y; } }
    if (!best) continue; const into = -(fx(m.yaw) * nx + fz(m.yaw) * nz), v = Math.max(0, into) * (m.sp ?? 0) + Math.max(0, (fx(s.yaw) * nx + fz(s.yaw) * nz) * s.v);
    if (!hit || v > hit.v) hit = { s, v, x: px, y: py, z: pz };
    if (m.type === 't' || m.type === 'k') { if (ride < 1) s.v *= Math.exp(-2.5 * dt); continue; }
    m.yaw = wrapPi(m.yaw + clamp(turn, -1.2 * dt, 1.2 * dt)); // a blow on the nose turns it, one on the tail turns it the other way
    if (into > 0) { m.sp = damp(m.sp ?? 0, (m.sp ?? 0) * (1 - into), 9, dt); const a = yawTo(nz, -nx), b = yawTo(-nz, nx); m.yaw = dampAngle(m.yaw, Math.abs(wrapPi(a - m.yaw)) < Math.abs(wrapPi(b - m.yaw)) ? a : b, 2.2, dt); } // it slides along the planks
    const head = fx(s.yaw) * nx + fz(s.yaw) * nz; if (ride < 1 && head > 0.3) s.v *= Math.exp(-3 * head * dt);
  } return hit;
}

// ───────────── people ─────────────
/** Somebody in the way. */
export interface Post { x: number; y: number; z: number; r: number; h: number; /** a name for somebody who steps aside when one keeps pushing */ soft?: string; }
/** How wide those who walk are. 0: one can go through it. */
export function girthOf(m: Mob) { if (m.hp <= 0 && m.type !== 'c') return 0; if (m.type === 'd') return m.st === 'rise' ? 0 : m.v === 4 ? 0.5 : 0.36; if (m.type !== 'v') return 0; return [0.5, 1.7, 0, 0, 1.15, m.st === 'fade' ? 0 : 0.45, m.st === 'bite' ? 1.4 : 0][m.v] ?? 0; }
/** How deep a point with some room round it is inside a ship. For the tests. */
export const inside = (s: ShipS, x: number, y: number, z: number, r: number) => { face(s); return press(s, x, y, z, r); };
