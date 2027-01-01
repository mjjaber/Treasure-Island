import { lerp, TAU } from '../../core/math';
import { Mesher, V3 } from './mesher';
import { block, C, creeper, lantern, mixHex, planting, pot, tuft } from './parts';
import { hull } from './hull';
import { porthole } from './house';

/**
 * Each haven has a tower behind its houses that can be seen from far out at sea: a windmill, a fire tower, a lighthouse.
 * All of them look to -z. The turning parts are separate meshes, see millSails and lightBeam.
 */
export const TOWER_TOP = [8.5, 11.4, 12.6], MILL_AXLE: V3 = [0, 8.15, -2.35];

/** Round wall from radius r0 to r1 with a little unevenness; `paint` gives the colour by height (0..1) and angle. */
export function roundWall(m: Mesher, r0: number, r1: number, y0: number, y1: number, paint: (v: number, a: number) => number, rows = 8, seg = 18, bulge = 0) {
  m.grid(seg, rows, (u, v) => { const a = u * TAU, r = lerp(r0, r1, v) + Math.sin(v * Math.PI) * bulge + Math.sin(a * 5 + v * 9) * 0.025; return [Math.cos(a) * r, lerp(y0, y1, v), Math.sin(a) * r]; }, -1, (u, v) => { m.color(paint(v, u * TAU)); return 0.9 + 0.12 * Math.sin(u * 23 + v * 17) * Math.sin(v * 11); });
}
/** Window or door in a round wall: everything drawn in `f` stands at angle a (0 = front) and distance r. */
const onWall = (m: Mesher, a: number, r: number, y: number, f: () => void) => { m.push(-Math.sin(a) * r, y, -Math.cos(a) * r, a); f(); m.pop(); };
function smallWindow(m: Mesher, w: number, h: number, trim: number, shut: number) {
  m.to('trim').mat('plain').color(0xffc870, 0.95, true).panel(0, 0, -0.03, w, h, 0.06, 0.01).mat('wood').color(trim).panel(0, h / 2 + 0.05, -0.08, w + 0.26, 0.12, 0.2, 0.02).panel(0, -h / 2 - 0.06, -0.11, w + 0.32, 0.11, 0.26, 0.02); for (const s of [-1, 1]) m.panel(s * (w / 2 + 0.04), 0, -0.07, 0.1, h, 0.16, 0.02); m.panel(0, 0, -0.08, 0.04, h, 0.04, 0.008).panel(0, 0.05, -0.08, w, 0.04, 0.04, 0.008); m.color(shut); for (const s of [-1, 1]) m.push(s * (w / 2 + 0.1), 0, -0.1, s * 0.5).panel(s * w * 0.26, 0, 0, w * 0.5, h + 0.05, 0.04, 0.01).pop(); m.lamp(0, 0, -0.5, 3.4, 0.5);
}
function roundDoor(m: Mesher, col: number, trim: number) {
  m.to('trim').mat('wood').color(col); for (let i = 0; i < 4; i++) m.panel(-0.36 + i * 0.24, 1.02 + (i === 1 || i === 2 ? 0.1 : 0), -0.06, 0.23, 2.05 + (i === 1 || i === 2 ? 0.2 : 0), 0.08, 0.015); m.mat('rock').color(trim); for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; m.push(Math.cos(a) * 0.62, 1.7 + Math.sin(a) * 0.62, -0.08, 0, 0, a).panel(0, 0, 0, 0.24, 0.26, 0.24, 0.03).pop(); } for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.panel(s * 0.62, 0.2 + i * 0.42, -0.08, 0.24, 0.39, 0.24, 0.03); m.mat('metal').color(C.brass).ball(0.28, 1, -0.14, 0.045, 0.045, 0.045, 0); block(m, 0, 0.05, -0.4, 1.4, 0.18, 0.6, 0, 0.05, 0xb8ab98);
}
const footStones = (m: Mesher, R: number, n: number, col: number) => { m.to('trim'); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; m.push(Math.cos(a) * R, 0.12, Math.sin(a) * R, -a - Math.PI / 2); block(m, 0, 0, 0, ((TAU * R) / n) * 0.96, 0.4 + (i % 3) * 0.1, 0.34, 0, 0.06, col, true); m.pop(); } };

function windmill(m: Mesher) {
  m.to('shell').mat('plaster'); roundWall(m, 2.05, 1.42, -0.6, 6.9, (v) => mixHex(0xf8ead0, 0xa08c68, Math.max(0, 0.3 - v) * 1.6), 9, 18); footStones(m, 2.08, 15, 0xa89e90); m.to('trim'); for (let i = 0; i < 3; i++) m.mat('wood').color(0x6f4c34).lathe2(0, [0.9, 3.9, 6.75][i], 0, [[[2, 1.72, 1.47][i], 0], [[2.04, 1.76, 1.52][i], 0.08], [[1.99, 1.71, 1.46][i], 0.17]], 18);
  // gallery with a rail half way up
  m.to('shell').mat('wood').color(0xa07c54).lathe([[1.7, 2.85], [2.62, 2.95], [2.66, 3.02], [2.62, 3.06], [1.7, 3.06]], 16, 30); m.to('trim'); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, c = Math.cos(a), s = Math.sin(a); m.mat('wood').color(0x2f8f8c).tube([[c * 2.52, 3.05, s * 2.52], [c * 2.52, 3.75, s * 2.52]], 0.04, 5); if (i % 2) m.color(0x6f4c34).beam([c * 1.85, 2.1, s * 1.85], [c * 2.45, 2.88, s * 2.45], 0.09, 0.1, 0.015); } const R: V3[] = []; for (let i = 0; i <= 20; i++) R.push([Math.cos((i / 20) * TAU) * 2.52, 3.78, Math.sin((i / 20) * TAU) * 2.52]); m.color(0xe8c070).tube(R, 0.055, 5);
  onWall(m, 0, 2, 0, () => roundDoor(m, 0x2f8f8c, 0xb8a68e)); onWall(m, 0.02, 1.66, 4.95, () => smallWindow(m, 0.62, 0.8, 0xe8c070, 0xc0563c)); onWall(m, 1.9, 1.86, 1.9, () => smallWindow(m, 0.6, 0.75, 0xe8c070, 0xc0563c)); onWall(m, -1.9, 1.64, 5, () => smallWindow(m, 0.55, 0.7, 0xe8c070, 0xc0563c)); onWall(m, 3.1, 1.86, 1.9, () => smallWindow(m, 0.6, 0.75, 0xe8c070, 0xc0563c));
  // the cap is a little upturned boat with the axle through its bow
  m.to('shell').mat('wood').color(0x6f4c34).lathe([[1.56, 6.86], [1.66, 6.95], [1.66, 7.12], [1.5, 7.16], [0, 7.16]], 18); m.push(0, 7.1, 0, Math.PI); const h = hull(m, { z0: -2.15, z1: 2.15, B: 1.85, H: 1.85, N: 7, st: 12, start: 'transom', sheer: 0.16, rake: 0.5, wear: 0.5, moss: 0.7, paint: 0xb8503c, stripe: 0xfff2d8, bottom: 0x8a6a50, trim: 0xe8c070 }); m.to('trim'); h.moss(4, 0.26); m.pop(); m.to('shell').mat('wood').color(0x5a3c2a).tube([[0, 8.15, -1.2], [0, 8.15, -2.45]], [0.2, 0.15], 8, 2);
  creeper(m, [1.3, 0.1, -1.62], [-0.05, 0.99, 0.06], [0.62, 0.1, -0.78], 4.4, 1, 120, undefined, 0xffc4d6, 0.2); planting(m, -1.5, 0.08, -2.05, 1.4, 0.5, 40, 0.42, [0xff8fb0, 0xfff3e0, 0xf7a83c]); planting(m, 1.9, 0.08, -1.75, 0.8, 0.5, 26, 0.36, [0xb67ad6, 0xfff3e0]); for (let i = 0; i < 14; i++) { const a = m.r.next() * TAU; tuft(m, Math.cos(a) * 2.3, 0, Math.sin(a) * 2.3, 6, 0.36); }
}
/** Four lattice arms with patched cloth, turning about the z axis. */
export function millSails(m: Mesher) {
  m.to('furn').mat('wood').color(0x5a3c2a).push(0, 0, 0, 0, Math.PI / 2).lathe([[0, -0.22], [0.24, -0.2], [0.27, 0], [0.2, 0.2], [0, 0.24]], 9).pop();
  for (let k = 0; k < 4; k++) {
    m.push(0, 0, -0.08, 0, 0, (k * Math.PI) / 2); m.mat('wood').color(0x7a5840).tube([[0, 0.1, 0], [0, 4.5, 0]], [0.085, 0.05], 6, 2); m.color(0x9a7850); for (const x of [0.22, 0.98]) m.beam([x, 0.95, 0.02], [x, 4.4, 0.09], 0.04, 0.05, 0); for (let i = 0; i < 8; i++) m.beam([-0.06, 0.98 + i * 0.48, 0.03], [1.02, 0.98 + i * 0.48, 0.1], 0.035, 0.045, 0);
    m.mat('cloth'); for (let i = 0; i < 7; i++) { m.color((i * 3 + k) % 9 === 4 ? 0xd8603c : (i + k * 2) % 8 === 5 ? 0x8fb8c0 : 0xfbeed2); for (const s of [1, -1]) m.grid(2, 1, (u, v) => [0.06 + u * 0.9, 0.99 + (i + v) * 0.478, -0.03 + u * 0.05 - Math.sin(u * Math.PI) * 0.05 + (s > 0 ? 0 : 0.006)], -s); } m.pop();
  }
}
/** Brick stack with a bell under a boat-shaped hood and an iron basket of fire on top. */
function fireTower(m: Mesher) {
  const brick = (v: number, a: number) => mixHex(mixHex(0xc07850, 0x9c5840, 0.5 + 0.5 * Math.sin(a * 9 + v * 31)), 0x54403a, Math.max(0, v - 0.7) * 1.9 + Math.max(0, 0.1 - v) * 3); m.to('shell').mat('stone'); roundWall(m, 1.95, 1.2, -0.6, 9.2, brick, 11, 18); footStones(m, 2, 14, 0x8f8078); m.to('shell').mat('stone').color(0xd8a878); for (const [y, r] of [[2.9, 1.72], [5.9, 1.49]]) m.lathe([[r - 0.08, y], [r + 0.1, y + 0.08], [r + 0.1, y + 0.26], [r - 0.1, y + 0.34]], 18, 30);
  m.color(0xa86a4c).lathe([[1.15, 8.9], [1.3, 9.2], [1.72, 9.55], [1.78, 9.7], [1.78, 10.0], [1.5, 10.02], [1.45, 9.75], [0, 9.72]], 18, 34); m.to('trim').mat('rock'); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; m.push(Math.cos(a) * 1.5, 9.3, Math.sin(a) * 1.5, -a - Math.PI / 2).color(0xe0b080).panel(0, 0, 0, 0.24, 0.5, 0.42, 0.04).pop(); if (i % 2) m.push(Math.cos(a) * 1.64, 10.2, Math.sin(a) * 1.64, -a - Math.PI / 2).color(0xa86a4c).box(0, 0, 0, 0.5, 0.42, 0.3, 0.04).pop(); }
  m.to('furn').mat('metal').color(0x3c3a40); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, c = Math.cos(a), s = Math.sin(a); m.tube([[c * 0.95, 9.7, s * 0.95], [c * 0.34, 10.5, s * 0.34], [c * 0.62, 11.1, s * 0.62], [c * 0.78, 11.55, s * 0.78]], 0.05, 5, 2); } for (const [y, r] of [[10.75, 0.44], [11.2, 0.68]]) m.lathe([[r - 0.03, y], [r + 0.04, y + 0.01], [r + 0.04, y + 0.1], [r - 0.03, y + 0.11]], 12); m.mat('rock').color(0x4a342c).lathe([[0.3, 10.6], [0.6, 11.02], [0, 11.16]], 10); m.hearth('fire', 0, 11.05, 0, 2.3).hearth('smoke', 0, 12.2, 0, 1.5).lamp(0, 11.6, 0, 7, 1.5);
  onWall(m, 0, 1.9, 0, () => roundDoor(m, 0x8f3f30, 0xd8a878)); onWall(m, 0.05, 1.62, 4.4, () => smallWindow(m, 0.55, 0.8, 0xe0a050, 0x2f7f7c)); onWall(m, 1.7, 1.78, 2, () => smallWindow(m, 0.55, 0.8, 0xe0a050, 0x2f7f7c)); onWall(m, -1.8, 1.42, 7, () => smallWindow(m, 0.5, 0.7, 0xe0a050, 0x2f7f7c));
  // the bell and its hood
  m.push(0, 6.85, -1.25); m.to('furn').mat('wood').color(0x4f3426); for (const s of [-1, 1]) m.beam([s * 0.52, 0.5, 0.1], [s * 0.52, 0.5, -1.15], 0.1, 0.12, 0.02).beam([s * 0.52, -0.35, 0.05], [s * 0.52, 0.45, -0.95], 0.09, 0.1, 0.02); m.beam([-0.62, 0.52, -0.72], [0.62, 0.52, -0.72], 0.1, 0.12, 0.02); m.mat('metal').color(0xd89a3c).push(0, -0.32, -0.72).lathe([[0.36, 0], [0.33, 0.06], [0.24, 0.24], [0.2, 0.48], [0.12, 0.6], [0, 0.63]], 12, 50).color(0x7a5a2c).ball(0, -0.02, 0, 0.07, 0.09, 0.07, 0).pop(); m.mat('bark').color(C.rope).tube([[0, -0.38, -0.72], [0.02, -2.2, -0.68], [0, -4.6, -0.7]], 0.022, 4); m.to('shell').push(0, 0.58, 0); hull(m, { z0: -1.35, z1: 0.35, B: 0.82, H: 0.66, N: 4, st: 7, start: 'cut', sheer: 0.05, rake: 0.1, wear: 0.4, paint: 0x2f7f7c, stripe: 0xf0c070, bottom: 0x54423c, trim: 0xe0a050 }); m.pop(); m.pop();
  pot(m, -1.05, -2.35, 1.1, 0); pot(m, 1.1, -2.3, 0.95, 5); creeper(m, [-1.35, 0.1, -1.4], [0.05, 0.99, 0.05], [-0.7, 0.08, -0.7], 3.6, 0.9, 90, undefined, 0xff9a6a, 0.2); for (let i = 0; i < 12; i++) { const a = m.r.next() * TAU; tuft(m, Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2, 6, 0.34); }
}
function lighthouse(m: Mesher) {
  const band = (v: number) => mixHex([0xfaf6ea, 0x3f7fa0][Math.floor(v * 5.99) % 2], 0x9a8f78, Math.max(0, 0.16 - v) * 2.4); m.to('shell').mat('plaster'); roundWall(m, 2, 1.12, -0.6, 10, band, 12, 20); footStones(m, 2.05, 15, 0xa8aca8); m.to('shell').mat('rock').color(0xe8e4d8).lathe([[1.1, 9.7], [1.26, 9.95], [1.66, 10.1], [1.7, 10.22], [1.66, 10.3], [0, 10.3]], 18, 30);
  m.to('trim').mat('metal').color(0x3f5f74); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; m.tube([[Math.cos(a) * 1.56, 10.3, Math.sin(a) * 1.56], [Math.cos(a) * 1.56, 11, Math.sin(a) * 1.56]], 0.026, 4); } for (const y of [10.65, 11]) { const R: V3[] = []; for (let i = 0; i <= 18; i++) R.push([Math.cos((i / 18) * TAU) * 1.56, y, Math.sin((i / 18) * TAU) * 1.56]); m.tube(R, 0.032, 4); }
  // lantern room
  m.to('furn').mat('plain').color(0xfff0c0, 0.95).lathe([[0.32, 10.45], [0.42, 11.2], [0.42, 11.9], [0.32, 12.3]], 10); m.mat('metal').color(0xd8a848).lathe([[0.95, 10.3], [0.97, 10.48], [0.9, 10.52], [0.3, 10.52]], 12, 30); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; m.tube([[Math.cos(a) * 0.9, 10.5, Math.sin(a) * 0.9], [Math.cos(a) * 0.9, 12.2, Math.sin(a) * 0.9]], 0.035, 4); } m.to('shell').mat('metal').color(0xb8603c).lathe([[0.98, 12.14], [1.14, 12.2], [1.02, 12.36], [0.72, 12.72], [0.34, 12.98], [0.1, 13.08], [0.08, 13.3], [0.13, 13.4], [0.05, 13.55], [0.02, 14.1], [0, 14.1]], 14, 40); m.lamp(0, 11.3, 0, 5, 1.2);
  const col = 0x3a5f98; onWall(m, 0, 1.94, 0, () => roundDoor(m, col, 0xd8d4c8)); for (const [a, r, y] of [[0.03, 1.67, 3.6], [0.1, 1.42, 6.6], [2, 1.67, 3.4], [-2, 1.52, 5.2]]) onWall(m, a, r, y, () => porthole(m, 0, 0, -0.04, 0.3)); pot(m, -1, -2.35, 1, 1); pot(m, 1.05, -2.35, 0.9, 3); lantern(m, 0.95, 2.3, -2.1, 0.95); for (let i = 0; i < 14; i++) { const a = m.r.next() * TAU; tuft(m, Math.cos(a) * 2.25, 0, Math.sin(a) * 2.25, 6, 0.36); } creeper(m, [-1.45, 0.1, -1.35], [0.06, 0.99, 0.05], [-0.73, 0.08, -0.68], 2.8, 0.9, 80, undefined, 0xffffff, 0.19);
}
export const tower = (m: Mesher, hv: number) => [windmill, fireTower, lighthouse][hv % 3](m);
