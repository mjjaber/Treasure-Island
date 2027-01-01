import * as THREE from 'three';
import { fx, fz } from '../core/math';
import { shipMat } from './shipmath';
import type { Mob, ShipS } from './types';
import { spec } from './types';

/** From nose to tail, in metres. A brig has 27. */
export const WHALE_L = 46;
export const HARP_V = 54, HARP_G = 10;
const m = new THREE.Matrix4();
/** Tip and direction of a harpoon gun in world space. yaw 0 looks along the ship, positive to port. */
export function harpAim(s: ShipS, i: number, yaw: number, pitch: number, pos: THREE.Vector3, dir: THREE.Vector3) { const c = spec(s).harps[i], a = yaw - c.side * 0.5; dir.set(-Math.sin(a) * Math.cos(pitch), Math.sin(pitch), -Math.cos(a) * Math.cos(pitch)); pos.set(c.x, c.y, c.z).addScaledVector(dir, 1.1); pos.applyMatrix4(shipMat(s, m)); dir.transformDirection(m); }
/** A point as the whale feels it: metres to its right, up, and behind its middle. */
export function along(w: Mob, x: number, y: number, z: number): [number, number, number] { const dx = x - w.x, dy = y - w.y, dz = z - w.z, f = dx * fx(w.yaw) + dz * fz(w.yaw), r = dx * -fz(w.yaw) + dz * fx(w.yaw), c = Math.cos(w.tx || 0), s = Math.sin(w.tx || 0); return [r, dy * c - f * s, -(f * c + dy * s)]; }
/** How thick it is there. q: metres behind the middle. */
export const girth = (q: number) => { const u = q / WHALE_L + 0.5; return u < 0 || u > 1 ? 0 : 5 * Math.min(1, Math.sqrt(u / 0.18)) * (u < 0.5 ? 1 : 1 - ((u - 0.5) / 0.5) ** 1.3 * 0.85); };
export const whaleHit = (w: Mob, x: number, y: number, z: number, more = 0) => { const [r, u, q] = along(w, x, y, z), g = girth(q); return g > 0 && Math.hypot(r, u) < g + more; };
