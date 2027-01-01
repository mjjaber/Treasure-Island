import * as THREE from 'three';
import { TAU } from '../core/math';
import { M } from './materials';
import { mixHex, Sculpt } from './sculpt';
/** A simple body for the Reefborn, used until the detailed one is there. Nose towards -z. */
export function merMesh(v: number) {
  const g = new Sculpt(), c = [0x3fb8ae, 0x6a4a9c, 0x4a6a8a, 0xe08a6a][v % 4], skin = [0x8a6048, 0xc89878, 0xa8b0b8, 0x6a4a3a][v % 4], o = new THREE.Group();
  g.mat('coral', 2, 'skin').tube(Array.from({ length: 12 }, (_, i) => [0, 0.5 - i * 0.05, 0.15 + i * 0.13]), Array.from({ length: 12 }, (_, i) => 0.19 * (1 - i / 13) + 0.02), 14, { col: (i) => mixHex(c, 0x9ff0e0, i / 14) }); for (const s of [-1, 1]) g.color(mixHex(c, 0xffffff, 0.4)).patch((a, b) => [s * b * 0.42, -0.05 - b * 0.1 + Math.sin(a * 3) * 0.03, 1.55 + a * 0.35 * (0.4 + b)], 6, 8, { thick: 0.01 });
  g.mat('cloth', 2).color(c).ball(0, 0.78, 0.02, 0.2, 0.3, 0.14, 16); g.mat('plain', 1, 'skin').color(skin).ball(0, 1.24, 0, 0.12, 0.15, 0.13, 16).tube([[0, 1, 0], [0, 1.14, 0]], [0.06], 10); for (const s of [-1, 1]) g.tube([[s * 0.19, 0.98, 0], [s * 0.34, 0.74, -0.05], [s * 0.3, 0.55, -0.2]], [0.055, 0.045, 0.035], 10); g.mat('leaf', 1).color(mixHex(c, 0x201830, 0.5)).ball(0, 1.3, 0.07, 0.15, 0.17, 0.17, 14); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; g.tube([[Math.sin(a) * 0.08, 1.35, 0.1], [Math.sin(a) * 0.16, 1.3, 0.3], [Math.sin(a) * 0.2, 1.1, 0.5]], [0.04, 0.03, 0.01], 7); }
  const m = new THREE.Mesh(g.build(), M.base); m.position.y = -0.9; o.add(m); return o;
}
