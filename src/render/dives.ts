import * as THREE from 'three';
import { GB } from './geo';
import { DIVES } from '../world/layout';
import { M } from './materials';
import { TAU } from '../core/math';
import { Rng } from '../core/rng';
import type { Plant } from './reefplan';
type V = [number, number, number];
/** Wrecks and ruins on the sea floor, one mesh each, in the order of DIVES. */
export function diveSites(): THREE.Mesh[] {
  return DIVES.map((d) => { const g = new GB(); g.push(d.x, d.floor - 0.2, d.z, d.yaw); g.grad = { y0: d.floor - 1, y1: d.floor + 7, amt: 0.35 };
    if (d.kind === 'wreck') { g.push(0, 0.2, 0, 0, 0.06, 0.16); const r = new Rng(d.x | 0); for (const a of [-1, 1]) for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { if (r.chance(0.26 + (a > 0 && j > 4 ? 0.3 : 0)) || (Math.abs(i - 4.5) < 1.2 && j > 2 && a < 0)) continue; const z = (k: number) => -9 + k * 2, w = (k: number, q: number) => { const u = (z(k) + 9) / 18, e = Math.max(0, 1 - u / 0.46); return 3.4 * (1 - e * e) * Math.pow(Math.min(1, (q + 0.6) / 5), 0.45) * (1 - 0.2 * Math.max(0, u - 0.6)); }, y = j * 0.56; g.color([0x6c6a54, 0x5a5e50, 0x78705a][(i + j) % 3]); const A: V = [a * w(i, j), y, z(i)], B: V = [a * w(i + 1, j), y, z(i + 1)], C: V = [a * w(i + 1, j + 1), y + 0.54, z(i + 1)], D: V = [a * w(i, j + 1), y + 0.54, z(i)]; g.quad(A, B, C, D); g.quad(B, A, D, C, 0.6); }
      for (let i = 1; i < 9; i++) for (const a of [-1, 1]) { const z = -9 + i * 2, u = (z + 9) / 18, e = Math.max(0, 1 - u / 0.46), w = 3.3 * (1 - e * e); g.color(0x4e4a3e).tube([[0, 0, z], [a * w * 0.75, 0.7, z], [a * w, 2.6, z], [a * w * 1.02, 5.4, z]], [0.2, 0.17, 0.14, 0.07], 5); } g.color(0x6a6450); for (let i = 0; i < 6; i++) g.box((i - 2.5) * 0.9, 0.35, 1 + (i % 2), 0.8, 0.12, 9); g.cyl([0.4, 0, 2], [5.6, 3.4, 5.6], 0.34, 0.2, 7); g.color(0x8c8468).cyl([-0.4, 0, -3], [-0.8, 6.4, -3.8], 0.34, 0.26, 7); g.pop(); }
    else { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, h = [7, 7, 3.2, 7, 5, 7, 7, 2][i], x = Math.cos(a) * 11, z = Math.sin(a) * 11; g.color(0xa8b0a4).box(x, 0, z, 2.6, 1.2, 2.6).cyl([x, 0.5, z], [x, h, z], 0.95, 0.8, 8); if (h === 7) g.box(x, 7.2, z, 2.3, 0.7, 2.3); } for (const [i, j] of [[0, 1], [5, 6]]) { const a = (i / 8) * TAU, b = (j / 8) * TAU; g.cyl([Math.cos(a) * 11, 7.9, Math.sin(a) * 11], [Math.cos(b) * 11, 7.9, Math.sin(b) * 11], 0.6, 0.6, 6); } for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i) * 1.9; g.color(i % 3 ? 0x8c988e : 0x6f8a86).push(Math.cos(a) * r, 0.25, Math.sin(a) * r, a * 3).box(0, 0, 0, 1.7, 0.35, 1.7).pop(); } g.color(0xa8b0a4).cyl([0, 0, 0], [0, 1.5, 0], 2.2, 1.8, 8); g.color(0xc89a50).push(0, 4.4, 0, 0, 0.3, 0.2).lathe([[1.5, -1.6], [1.25, -1.2], [1, 0], [0.6, 0.9], [0, 1.1]], 10).pop(); g.color(0x6f8a86); for (const a of [-2.3, 2.3]) g.cyl([a, 0, 0], [a, 6.2, 0], 0.35, 0.3, 6); g.box(0, 6.2, 0, 5.6, 0.6, 0.7); }
    g.pop(); const m = new THREE.Mesh(g.build(), M.two); m.matrixAutoUpdate = false; return m; });
}

/** Builds the models of sites that come into reach. */
export function prepareDives(_x: number, _z: number) { /* */ }
/** Corals and weed on the site, in world space. */
export function diveGrowth(_i: number): Plant[] { return []; }
/** Bubble vents of sites close to a point, with the squared distance. */
export function diveVents(_x: number, _z: number): { x: number; y: number; z: number; d: number }[] { return []; }
