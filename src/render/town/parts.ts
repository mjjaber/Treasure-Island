import { lerp, TAU, clamp } from '../../core/math';
import { Mesher, V3 } from './mesher';

/** Wood, paint, rope and metal used all over the villages. */
export const C = {
  oak: 0x8f6642, oakD: 0x5f4230, oakL: 0xb98f60, drift: 0xa89478, deck: 0xb48c64, tar: 0x3d332e, rope: 0xd9c08c, iron: 0x4a4a52, brass: 0xe0a848, stone: 0xa39a90, stoneD: 0x7c766f, cream: 0xf4e6c6,
  leaf: 0x5f9a44, leafD: 0x3f7a3c, leafL: 0x8fbe52, moss: 0x7c9c46, glass: 0xffd38a, flame: 0xffb850, ghost: 0x7affb4, sail: 0xf3e6cb, red: 0xc8553a, teal: 0x2f8f8c, navy: 0x35507c, mustard: 0xe3a838, plum: 0x8a5a8c, coral: 0xee8265,
};
export const mixHex = (a: number, b: number, t: number) => { const q = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t)); return (q(16) << 16) | (q(8) << 8) | q(0); };
export const dark = (a: number, k: number) => mixHex(a, 0x1c1418, 1 - k);

// ---- rope, cloth and greenery ----------------------------------------------------------------------------------------
/** Hanging line from a to b. */
export function sagLine(a: V3, b: V3, sag: number, n = 8): V3[] { const P: V3[] = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]); } return P; }
export function rope(m: Mesher, a: V3, b: V3, sag = 0.1, r = 0.025, n = 6) { m.mat('bark').color(C.rope).tube(sagLine(a, b, sag, n), r, 5); }
/** Coiled rope: a turned shape with one bulge per turn. */
export function coil(m: Mesher, x: number, y: number, z: number, R = 0.3, rows = 3, r = 0.035) {
  // turns of rope lying on each other: round on the outside, with a sharp groove between two turns
  const P: [number, number][] = [[R - r * 0.1, 0]], h = r * 1.8; for (let i = 0; i < rows; i++) { const q = R + Math.sin(i * 2.3 + R * 30) * r * 0.22; P.push([q + r * 0.85, h * (i + 0.28)], [q + r * 0.85, h * (i + 0.72)], [q - r * 0.1, h * (i + 1)]); } P.push([R - r * 1.1, h * rows - r * 0.35], [R - r * 1.3, 0]);
  m.push(x, y, z, m.r.next() * 6).mat('bark').color(C.rope).lathe(P, R > 0.2 ? 12 : 7, 62); m.pop();
}
/** A cluster of leaves; `up` leans them upwards. Goes into the cloth layer so that it moves. */
export function leaves(m: Mesher, x: number, y: number, z: number, R: number, n: number, L = 0.2, cols = [C.leaf, C.leafD, C.leafL], up = 0.35, squash = 0.8, sway = 0.22) {
  m.to('cloth').mat('leaf'); const r = m.r;
  for (let i = 0; i < n; i++) { const a = r.next() * TAU, e = Math.asin(lerp(-0.35, 1, r.next())), q = Math.cos(e), d: V3 = [Math.cos(a) * q, Math.sin(e), Math.sin(a) * q], k = 0.45 + 0.55 * Math.sqrt(r.next()); const dx = d[0] + (r.next() - 0.5) * 0.7, dy = d[1] * 0.5 + up + (r.next() - 0.5) * 0.5, dz = d[2] + (r.next() - 0.5) * 0.7, l = Math.hypot(dx, dy, dz); m.color(r.pick(cols)).leaf(x + d[0] * R * k, y + d[1] * R * k * squash, z + d[2] * R * k, [dx / l, dy / l, dz / l], [d[0] * 0.8, d[1] + 0.55, d[2] * 0.8], L * (0.7 + r.next() * 0.6), L * 0.5, 0.72 + 0.34 * k * (0.5 + 0.5 * d[1]), sway * 0.5, sway); }
}
/** A flower head: petals around a bright eye. */
export function bloom(m: Mesher, x: number, y: number, z: number, s: number, col: number, tx = 0, tz = 0, petals = 5) {
  const n: V3 = [tx, 1, tz]; m.to('cloth').mat('leaf').color(col); for (let i = 0; i < petals; i++) { const a = (i / petals) * TAU + x * 9; m.leaf(x, y, z, [Math.cos(a) * 0.92, 0.3, Math.sin(a) * 0.92], n, s, s * 0.9, 1, 0.2, 0.25); }
  m.color(0xffd858).leaf(x - s * 0.2, y + s * 0.24, z, [1, 0.1, 0], n, s * 0.45, s * 0.45, 1, 0.2, 0.2);
}
export const BLOOMS = [0xff6f61, 0xffc4d6, 0xfff3e0, 0xf7a83c, 0xb67ad6, 0xff8fb0, 0x7fa8ff];
/** Leaves and flowers in a box or pot, centred on x,z with the soil at y. */
export function planting(m: Mesher, x: number, y: number, z: number, w: number, d: number, n: number, h: number, cols: number[]) {
  const r = m.r, k = Math.max(1, Math.round(w / 0.28)); for (let i = 0; i < k; i++) leaves(m, x + ((i + 0.5) / k - 0.5) * w, y + h * 0.35, z, Math.max(0.13, d * 0.75), Math.round(n / k), 0.2, undefined, 0.55, 1.1, 0.16);
  for (let i = 0; i < n * 0.32; i++) { const a = (r.next() - 0.5) * w, b = (r.next() - 0.5) * d * 1.3; bloom(m, x + a, y + h * (0.6 + r.next() * 0.55), z + b, 0.055 + r.next() * 0.035, r.pick(cols), a * 0.8, b * 2); }
}
export function pot(m: Mesher, x: number, z: number, s: number, kind: number, y = 0) {
  const r = m.r; m.to('furn').push(x, y, z, r.next() * 6, 0, 0, s).mat('plaster').color([0xc96f4a, 0x3f8f92, 0xe0c9a0, 0xb8583e][kind % 4]);
  m.lathe([[0, 0], [0.2, 0], [0.27, 0.2], [0.3, 0.38], [0.34, 0.39], [0.34, 0.47], [0.29, 0.47], [0.27, 0.41], [0, 0.4]], 10); if (kind % 2) m.color(C.cream).lathe([[0.262, 0.16], [0.281, 0.17], [0.292, 0.25], [0.279, 0.26]], 10); m.color(0x4a3626).mat('dirt').plate([[-0.2, 0.42, -0.2], [0.2, 0.42, -0.2], [0.2, 0.42, 0.2], [-0.2, 0.42, 0.2]], [0, 1, 0]);
  if (kind % 3 === 0) { // little palm
    m.mat('bark').color(0x9a7850).tube([[0, 0.38, 0], [0.03, 0.7, 0.02], [0.07, 1, 0.02]], [0.07, 0.05, 0.045], 6); m.to('cloth').mat('leaf'); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3, c = Math.cos(a), q = Math.sin(a); for (let j = 0; j < 3; j++) { const t = j * 0.19; m.color(j ? C.leaf : C.leafL).leaf(0.07 + c * t, 1 + t * 0.5 - t * t * 1.2, 0.02 + q * t, [c * 0.9, 0.42 - j * 0.42, q * 0.9], [c * 0.3, 1, q * 0.3], 0.3, 0.13, 0.85 + j * 0.08, 0.05 + j * 0.09, 0.14 + j * 0.09); } }
  } else planting(m, 0, 0.42, 0, 0.3, 0.36, kind % 3 === 1 ? 46 : 34, kind % 3 === 1 ? 0.55 : 0.34, [BLOOMS[(kind * 3) % 7], BLOOMS[(kind + 2) % 7]]);
  m.pop();
}
/** Ivy or vines running over a wall from p along d, hugging the surface with normal n. */
export function creeper(m: Mesher, p: V3, d: V3, n: V3, len: number, spread: number, count: number, cols = [C.leaf, C.leafD, C.leafL], flower = 0, size = 0.2) {
  const r = m.r, s: V3 = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]]; m.to('furn').mat('bark').color(0x6b5238);
  for (let b = 0; b < 2; b++) { const P: V3[] = []; for (let i = 0; i <= 5; i++) { const t = (i / 5) * len * (b ? 0.8 : 1), o = Math.sin(t * 2.1 + b * 2 + p[0]) * spread * 0.4; P.push([p[0] + d[0] * t + s[0] * o + n[0] * 0.03, p[1] + d[1] * t + s[1] * o + n[1] * 0.03, p[2] + d[2] * t + s[2] * o + n[2] * 0.03]); } m.tube(P, [0.045, 0.04, 0.034, 0.028, 0.02, 0.012], 4); }
  m.to('cloth').mat('leaf'); for (let i = 0; i < count; i++) { const t = Math.pow(r.next(), 0.8) * len, w = spread * (1 - 0.55 * (t / len)), o = (r.next() + r.next() - 1) * w + Math.sin(t * 2.1 + p[0]) * spread * 0.3, h = 0.05 + r.next() * 0.12, a = r.next() * TAU, e: V3 = [s[0] * Math.cos(a) * 0.7 + n[0] * 0.35 - d[0] * 0.3, s[1] * Math.cos(a) * 0.7 - 0.6 + n[1] * 0.35, s[2] * Math.cos(a) * 0.7 + n[2] * 0.35 - d[2] * 0.3]; const l = Math.hypot(...e); m.color(r.pick(cols)).leaf(p[0] + d[0] * t + s[0] * o + n[0] * h, p[1] + d[1] * t + s[1] * o + n[1] * h, p[2] + d[2] * t + s[2] * o + n[2] * h, [e[0] / l, e[1] / l, e[2] / l], [n[0] * 0.8 + e[0] * 0.3, n[1] * 0.8 + 0.45, n[2] * 0.8 + e[2] * 0.3], size * (0.7 + r.next() * 0.6), size * 0.72, 0.72 + h * 2.4, 0.06, 0.16); if (flower && r.chance(0.12)) bloom(m, p[0] + d[0] * t + s[0] * o + n[0] * 0.2, p[1] + d[1] * t + s[1] * o + n[1] * 0.2, p[2] + d[2] * t + s[2] * o + n[2] * 0.2, 0.08, flower, n[0], n[2]); m.to('cloth').mat('leaf'); }
}
/** A tuft of grass blades. */
export function tuft(m: Mesher, x: number, y: number, z: number, n: number, h: number, cols = [C.leafL, C.leaf, 0xa8b85a]) { m.to('cloth').mat('leaf'); const r = m.r; for (let i = 0; i < n; i++) { const a = r.next() * TAU, t = 0.25 + r.next() * 0.45, q = r.next() * h * 0.35; m.color(r.pick(cols)).leaf(x + Math.cos(a) * q, y, z + Math.sin(a) * q, [Math.cos(a) * t, 0.9, Math.sin(a) * t], [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], h * (0.6 + r.next() * 0.6), h * 0.16, 0.9, 0.02, 0.3); } }
/** Moss cushion on a stone or roof. */
export function moss(m: Mesher, x: number, y: number, z: number, rx: number, ry: number, rz: number, det = 0.5) { m.mat('grass').color(mixHex(C.moss, C.leafD, m.r.next() * 0.5)).ball(x, y, z, rx, ry, rz, det, 0.22, (_x, Y) => 0.72 + 0.32 * (Y * 0.5 + 0.5)); }

// ---- lights ----------------------------------------------------------------------------------------------------------
/** Ship's lantern hanging from its ring at the top; the flame sits at 0,0,0. */
export function lantern(m: Mesher, x: number, y: number, z: number, s = 1, glow = C.glass, lamp = 1) {
  if (m.layer !== 'fine') m.to('trim'); m.push(x, y, z, 0, 0, 0, s).mat('metal').color(C.brass); m.lathe([[0.1, -0.31], [0.19, -0.27], [0.15, -0.2], [0.14, -0.17]], 7, 50).lathe([[0.15, 0.17], [0.21, 0.19], [0.19, 0.24], [0.07, 0.35], [0, 0.41]], 7, 50);
  m.color(0x8a6a3a); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; m.tube([[Math.cos(a) * 0.158, -0.2, Math.sin(a) * 0.158], [Math.cos(a) * 0.175, 0.19, Math.sin(a) * 0.175]], 0.016, 3); } const R: V3[] = []; for (let i = 0; i <= 6; i++) R.push([Math.cos((i / 6) * TAU) * 0.075, 0.47 + Math.sin((i / 6) * TAU) * 0.075, 0]); m.tube(R, 0.015, 3);
  m.mat('plain').color(glow, 0.78).lathe([[0.1, -0.2], [0.145, -0.06], [0.145, 0.07], [0.1, 0.18]], 7); if (lamp) m.lamp(0, 0, 0, 7.5 / s, lamp, glow === C.ghost); m.pop();
}
/** Lamp post with a curled iron arm; the lantern hangs at (0, 2.75, 0) above the foot, the post stands beside it. */
export function lampPost(m: Mesher, h = 2.75, dx = 0.42, col = C.teal) {
  m.to('furn').mat('stone').color(C.stone).lathe([[0.24, -0.3], [0.24, 0.1], [0.17, 0.17], [0, 0.17]], 8); m.mat('wood').color(mixHex(C.oak, col, 0.55)); m.push(dx * 0, 0, 0);
  m.lathe([[0.1, 0.1], [0.085, 0.5], [0.105, 0.55], [0.075, 0.62], [0.06, h + 0.25], [0.1, h + 0.3], [0.09, h + 0.36], [0, h + 0.5]], 8); m.mat('metal').color(C.iron);
  m.tube([[0, h + 0.05, 0], [dx * 0.5, h + 0.42, 0], [dx * 0.95, h + 0.5, 0], [dx * 1.18, h + 0.36, 0], [dx * 1.02, h + 0.26, 0]], [0.032, 0.03, 0.026, 0.02, 0.012], 5); m.tube([[0, h - 0.3, 0], [dx * 0.3, h + 0.05, 0], [dx * 0.55, h + 0.36, 0]], 0.02, 4); m.pop();
  lantern(m, dx, h - 0.06, 0, 1.15); m.to('furn').mat('metal').color(C.iron).tube([[dx, h + 0.45, 0], [dx, h + 0.56, 0]], 0.016, 4);
}
/** String of little lights. */
export function bulbs(m: Mesher, a: V3, b: V3, sag: number, every = 0.75, cols = [0xffd890, 0xffc070, 0xfff0c0, 0xff9a70]) {
  const L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), n = Math.max(4, Math.round(L / every)), P = sagLine(a, b, sag, n); m.to('trim').mat('plain').color(0x4a4038).tube(P, 0.012, 3);
  for (let i = 1; i < n; i++) { m.color(cols[i % cols.length], 1).ball(P[i][0], P[i][1] - 0.085, P[i][2], 0.062, 0.08, 0.062, 0); }
  for (let i = 2; i < n; i += 4) m.lamp(P[i][0], P[i][1] - 0.1, P[i][2], 4.5, 0.2);
}
/** Flags on a line. */
export function bunting(m: Mesher, a: V3, b: V3, sag: number, cols: number[], size = 0.42) {
  const L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), n = Math.round(L / (size * 1.12)), P = sagLine(a, b, sag, n); m.to('cloth').mat('cloth').color(C.cream, 0.1).tube(P, 0.014, 3);
  for (let i = 0; i < n; i++) { const p = P[i], q = P[i + 1], t = 0.08, x0 = lerp(p[0], q[0], t), x1 = lerp(p[0], q[0], 1 - t), y0 = lerp(p[1], q[1], t), y1 = lerp(p[1], q[1], 1 - t), z0 = lerp(p[2], q[2], t), z1 = lerp(p[2], q[2], 1 - t), nx = z1 - z0, nz = -(x1 - x0), b0 = m.room(5, 4); m.color(cols[i % cols.length]); const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, mz = (z0 + z1) / 2, v = (x: number, y: number, z: number, s: number, u: number, w: number) => { m.alpha(s); m.v(x, y, z, nx, 0.15, nz, u, w, 1 - w * 0.25); }; v(x0, y0, z0, 0.1, 0, 0); v(x1, y1, z1, 0.1, size, 0); v(lerp(x1, mx, 0.5), lerp(y1, my, 0.5) - size * 0.58, lerp(z1, mz, 0.5), 0.42, size * 0.75, 0.55); v(mx, my - size * 1.15, mz, 0.85, size / 2, 1); v(lerp(x0, mx, 0.5), lerp(y0, my, 0.5) - size * 0.58, lerp(z0, mz, 0.5), 0.42, size * 0.25, 0.55); m.tri(b0, b0 + 1, b0 + 2); m.tri(b0, b0 + 2, b0 + 4); m.tri(b0 + 4, b0 + 2, b0 + 3); }
  m.alpha(0);
}

// ---- containers ------------------------------------------------------------------------------------------------------
export function barrel(m: Mesher, s = 1, col = C.oak, band = C.iron, open = false, seg = 11) {
  m.push(0, 0, 0, m.r.next() * 6, 0, 0, s).mat('wood').color(col).lathe([[0.3, 0], [0.375, 0.2], [0.415, 0.5], [0.375, 0.8], [0.3, 1]], seg, 60); m.color(dark(col, 0.8)).lathe([[0.3, 1], [0.265, 1], [0.255, 0.95], [0, 0.95]], seg);
  if (open) m.mat('plain').color(0x241c18).lathe([[0.25, 0.956], [0, 0.956]], seg); m.mat('metal').color(band); for (const [y, r, q] of [[0.1, 0.348, 0.37], [0.34, 0.408, 0.415], [0.6, 0.414, 0.408], [0.83, 0.378, 0.354]]) m.lathe([[r, y], [q, y + 0.065], [q - 0.022, y + 0.068]], seg, 30); m.pop();
}
/** Lying barrel along z, with a tap at the front end. */
export function keg(m: Mesher, x: number, y: number, z: number, s: number, col = C.oak) { m.push(x, y, z - 0.5 * s, 0, Math.PI / 2, 0); barrel(m, s, col, C.iron); m.pop(); m.mat('metal').color(C.brass).tube([[x, y - 0.18 * s, z - 0.52 * s], [x, y - 0.18 * s, z - 0.68 * s], [x, y - 0.26 * s, z - 0.7 * s]], 0.028 * s, 5, 2).box(x, y - 0.12 * s, z - 0.64 * s, 0.03, 0.1, 0.03); }
export function crate(m: Mesher, x: number, y: number, z: number, s: number, yaw = 0, open = false, col = C.oakL) {
  m.push(x, y, z, yaw, 0, 0, s).mat('wood'); const k = m.r.next() * 0.3; m.color(mixHex(col, C.drift, k)).box(0, 0.4, 0, 0.74, 0.76, 0.74, 0, 1, 1, open ? 'tb' : 'b'); if (open) m.color(0x3a2a20).box(0, 0.66, 0, 0.7, 0.02, 0.7, 0, 1, 1, 'bwens');
  m.color(mixHex(C.oak, C.drift, k)); for (let f = 0; f < 4; f++) { m.push(0, 0, 0, (f * Math.PI) / 2); for (const b of [-1, 1]) m.panel(0, 0.4 + b * 0.345, -0.385, 0.84, 0.11, 0.05, 0); m.panel(0.36, 0.4, -0.38, 0.12, 0.6, 0.05, 0); m.panel(-0.36, 0.4, -0.38, 0.12, 0.6, 0.05, 0); if (f % 2 === 0) m.push(0, 0.4, 0, 0, 0, 0.72).panel(0, 0, -0.375, 0.86, 0.09, 0.04, 0).pop(); m.pop(); } if (!open) m.push(0, 0.79, 0, 0, Math.PI / 2).panel(0, 0, 0, 0.84, 0.84, 0.05, 0.016).pop(); m.pop();
}
export function sack(m: Mesher, x: number, y: number, z: number, s: number, col = 0xd8c094, fill = 0) {
  m.push(x, y, z, m.r.next() * 6, 0, 0, s).mat('cloth').color(col); if (fill) { m.lathe([[0, 0], [0.24, 0.01], [0.3, 0.12], [0.29, 0.3], [0.24, 0.42], [0.29, 0.47], [0.26, 0.5], [0.2, 0.44]], 9, 70); m.mat('dirt').color(fill).ball(0, 0.4, 0, 0.22, 0.12, 0.22, 1, 0.1); } else { m.lathe([[0, 0], [0.25, 0.01], [0.31, 0.14], [0.28, 0.34], [0.13, 0.48], [0.07, 0.52], [0.12, 0.6], [0.1, 0.63], [0, 0.6]], 9, 75); m.mat('bark').color(C.rope).lathe([[0.06, 0.5], [0.095, 0.515], [0.06, 0.53]], 8); } m.pop();
}
export function basket(m: Mesher, x: number, y: number, z: number, r: number, h: number, col = 0xc99a5c) { m.push(x, y, z).mat('thatch').color(col).lathe([[0, 0.01], [r * 0.72, 0.01], [r * 0.92, h * 0.5], [r, h], [r * 1.06, h + 0.02], [r, h + 0.035], [r * 0.9, h * 0.72], [0, h * 0.7]], 10); m.pop(); }
/** A mound of round things in a basket or on a board. */
export function heap(m: Mesher, x: number, y: number, z: number, R: number, r: number, cols: number[], squash = 1, n = 9) { const q = m.r; m.mat('plain'); for (let i = 0; i < n; i++) { const a = i * 2.4, d = R * Math.sqrt(i / n) * 0.95, h = (1 - (d / R) ** 2) * R * 0.5; m.color(q.pick(cols)).ball(x + Math.cos(a) * d, y + h + r * 0.55, z + Math.sin(a) * d, r, r * squash, r, 0.5, 0.05); } }
export function bottle(m: Mesher, x: number, y: number, z: number, s: number, col: number) { m.push(x, y, z, 0, 0, 0, s).mat('metal').color(col).lathe([[0, 0], [0.055, 0], [0.06, 0.02], [0.06, 0.15], [0.02, 0.22], [0.02, 0.29], [0.028, 0.3], [0, 0.3]], 7, 50); m.pop(); }
export function mug(m: Mesher, x: number, y: number, z: number, s: number, yaw = 0, foam = true) { m.push(x, y, z, yaw, 0, 0, s).mat('wood').color(C.oak).lathe([[0, 0], [0.065, 0], [0.058, 0.13], [0.05, 0.13], [0.05, 0.11]], 8); m.mat('metal').color(C.iron).lathe([[0.063, 0.022], [0.07, 0.03], [0.063, 0.042]], 8); m.mat('wood').color(C.oakD).tube([[0.058, 0.11, 0], [0.115, 0.1, 0], [0.115, 0.045, 0], [0.06, 0.03, 0]], 0.012, 4); if (foam) m.mat('plain').color(0xfff6e0).ball(0, 0.128, 0, 0.056, 0.032, 0.056, 1, 0.2); else m.mat('plain').color(0xb06a28).lathe([[0.05, 0.108], [0, 0.108]], 8); m.pop(); }
export function candle(m: Mesher, x: number, y: number, z: number, h = 0.14, lamp = 0.25) { m.mat('metal').color(C.brass); m.push(x, y, z).lathe([[0, 0], [0.06, 0], [0.065, 0.015], [0.03, 0.02]], 7).mat('plain').color(0xfff2d8, 0.12).lathe([[0.024, 0.01], [0.022, h], [0, h]], 6).color(C.flame, 1).ball(0, h + 0.035, 0, 0.014, 0.034, 0.014, 0); if (lamp) m.lamp(0, h + 0.1, 0, 2.6, lamp); m.pop(); }

// ---- furniture -------------------------------------------------------------------------------------------------------
export function roundTable(m: Mesher, r = 0.62, h = 0.78) { m.to('furn').mat('wood').color(C.oakL).lathe([[0, h - 0.07], [r * 0.96, h - 0.07], [r, h - 0.045], [r, h - 0.015], [r * 0.96, h], [0, h]], 14, 50).color(C.oak).lathe([[0.24, 0], [0.22, 0.06], [0.09, 0.14], [0.075, 0.4], [0.1, h - 0.16], [0.2, h - 0.07]], 8); m.mat('metal').color(C.iron).lathe([[r - 0.01, h - 0.055], [r + 0.012, h - 0.05], [r + 0.012, h - 0.02], [r - 0.01, h - 0.012]], 14); }
export function stool(m: Mesher, x: number, z: number, h = 0.45) { m.to('furn').push(x, 0, z, m.r.next() * 6).mat('wood').color(C.oakL).lathe([[0, h - 0.06], [0.17, h - 0.06], [0.19, h - 0.03], [0.17, h], [0, h]], 9, 60).color(C.oak); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; m.tube([[Math.cos(a) * 0.1, h - 0.05, Math.sin(a) * 0.1], [Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19]], [0.026, 0.03], 5); } m.pop(); }
/** Bench along x. */
export function bench(m: Mesher, w = 1.6, back = false) { m.to('furn').mat('wood').color(C.oakL).box(0, 0.44, 0.09, w, 0.055, 0.17, 0.015).box(0, 0.44, -0.1, w, 0.055, 0.17, 0.015).color(C.oak); for (const a of [-1, 1]) { m.box(a * (w / 2 - 0.2), 0.21, 0, 0.08, 0.42, 0.34, 0.015, 1, 0.8); if (back) m.beam([a * (w / 2 - 0.2), 0.4, 0.16], [a * (w / 2 - 0.2), 0.92, 0.26], 0.06, 0.05); } if (back) m.color(C.oakL).box(0, 0.68, 0.2, w, 0.11, 0.04, 0.012).box(0, 0.85, 0.235, w, 0.11, 0.04, 0.012); }
/** Spoked wheel in the xy plane. */
export function wheel(m: Mesher, x: number, y: number, z: number, R: number, spokes = 8, handles = false, col = C.oak) {
  const ring: V3[] = []; for (let i = 0; i <= 14; i++) ring.push([x + Math.cos((i / 14) * TAU) * R, y + Math.sin((i / 14) * TAU) * R, z]); m.mat('wood').color(col).tube(ring, R * 0.085, 6); if (!handles) m.mat('metal').color(C.iron).tube(ring.map((p) => [x + (p[0] - x) * 1.075, y + (p[1] - y) * 1.075, z]), R * 0.03, 3, 0, 2);
  m.mat('wood').color(mixHex(col, C.oakL, 0.5)); for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU, c = Math.cos(a), s = Math.sin(a), e = handles ? 1.28 : 0.97; m.tube([[x + c * R * 0.1, y + s * R * 0.1, z], [x + c * R * e, y + s * R * e, z]], R * 0.05, 4, handles ? 2 : 0); }
  m.mat('metal').color(handles ? C.brass : C.iron).push(x, y, z, 0, Math.PI / 2).lathe([[0, -R * 0.13], [R * 0.12, -R * 0.12], [R * 0.15, 0], [R * 0.12, R * 0.12], [0, R * 0.13]], 8).pop();
}
export function ladder(m: Mesher, h: number, w = 0.44) { m.mat('wood').color(C.oak); for (const a of [-1, 1]) m.tube([[a * w / 2, 0, 0], [a * w / 2, h, 0]], [0.04, 0.032], 6, 2); m.color(C.oakL); for (let y = 0.3; y < h - 0.1; y += 0.32) m.cyl([-w / 2 - 0.03, y, 0], [w / 2 + 0.03, y, 0], 0.022, 0.022, 5); }

// ---- the sea's things ------------------------------------------------------------------------------------------------
export function fish(m: Mesher, x: number, y: number, z: number, L: number, col: number, yaw = 0, pitch = 0, roll = 0) {
  m.push(x, y, z, yaw, pitch, roll, L).mat('coral'); const belly = mixHex(col, 0xfff6e8, 0.75), up = mixHex(col, 0x1c2c3c, 0.2); const P: V3[] = [[0, 0, -0.5], [0, 0.01, -0.42], [0, 0.02, -0.22], [0, 0.01, 0.02], [0, 0, 0.24], [0, 0, 0.36]], R = [0.02, 0.085, 0.15, 0.14, 0.06, 0.03];
  m.color(col).tube(P, R, 7, 3, 0.55); void belly; m.color(up); for (const s of [-1, 1]) { const b = m.room(3, 1); m.v(s * 0.002, 0, 0.33, s, 0, 0, 0, 0); m.v(s * 0.002, 0.15, 0.52, s, 0, 0, 0.2, 0.1); m.v(s * 0.002, -0.13, 0.5, s, 0, 0, 0.2, -0.1); m.tri(b, b + 1, b + 2); const c = m.room(3, 1); m.v(s * 0.002, 0.13, -0.2, s, 0, 0, 0, 0); m.v(s * 0.002, 0.25, 0.02, s, 0, 0, 0.2, 0.1); m.v(s * 0.002, 0.11, 0.14, s, 0, 0, 0.3, 0); m.tri(c, c + 1, c + 2); } m.mat('plain').color(0xfff8e8); for (const s of [-1, 1]) m.ball(s * 0.06, 0.05, -0.36, 0.016, 0.026, 0.026, -1); m.color(0x1a1820); for (const s of [-1, 1]) m.ball(s * 0.074, 0.05, -0.362, 0.008, 0.014, 0.014, -1); m.pop();
}
export function float(m: Mesher, x: number, y: number, z: number, s: number, col: number) { m.push(x, y, z, 0, 0, 0, s).mat('wood').color(col).lathe([[0, -0.16], [0.06, -0.15], [0.1, -0.06], [0.1, 0]], 8, 70).color(C.cream).lathe([[0.1, 0], [0.1, 0.06], [0.06, 0.15], [0, 0.16]], 8, 70).pop(); }
/** Net drawn as rows of thin knotted lines: f gives the sheet. */
export function net(m: Mesher, nu: number, nv: number, f: (u: number, v: number) => V3, col = 0xb8a888, r = 0.011) {
  m.to('cloth').mat('cloth').color(col); const line = (p: (t: number) => V3, n: number) => { const P: V3[] = []; for (let i = 0; i <= n; i++) P.push(p(i / n)); m.tube(P, r, 3); };
  for (let i = 0; i <= nu; i++) { const a = i / nu; line((t) => f(clamp(a + (t - 0.5) * 0.3, 0, 1), t), 5); line((t) => f(clamp(a - (t - 0.5) * 0.3, 0, 1), t), 5); } for (let j = 0; j <= nv; j += 2) line((t) => f(t, j / nv), 6);
}
export function lobsterPot(m: Mesher, x: number, y: number, z: number, yaw: number, s = 1) {
  m.push(x, y, z, yaw, 0, 0, s).mat('wood').color(C.drift).box(0, 0.03, 0, 0.78, 0.05, 0.5, 0.01); const hoop = (X: number) => { const P: V3[] = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; P.push([X, 0.05 + Math.sin(a) * 0.36, Math.cos(a) * 0.23]); } m.tube(P, 0.02, 4); }; for (const X of [-0.36, 0, 0.36]) hoop(X); m.color(C.oakL); for (let i = 1; i < 8; i++) { const a = (i / 8) * Math.PI; m.beam([-0.38, 0.05 + Math.sin(a) * 0.37, Math.cos(a) * 0.24], [0.38, 0.05 + Math.sin(a) * 0.37, Math.cos(a) * 0.24], 0.035, 0.018, 0); } m.mat('cloth').color(0x6f9a94); for (const a of [-1, 1]) m.push(a * 0.375, 0.2, 0, 0, 0, Math.PI / 2).lathe([[0.08, a * 0.06], [0.2, 0]], 8).pop(); m.pop();
}
/** Admiralty anchor standing upright, ring at the top, about 1 unit tall. */
export function anchorShape(m: Mesher, s: number, col = C.iron) {
  m.push(0, 0, 0, 0, 0, 0, s).mat('metal').color(col).tube([[0, 0.05, 0], [0, 0.5, 0], [0, 0.95, 0]], [0.06, 0.048, 0.042], 8, 3); m.tube([[-0.42, 0.34, 0], [-0.36, 0.2, 0], [-0.22, 0.07, 0], [0, 0.02, 0], [0.22, 0.07, 0], [0.36, 0.2, 0], [0.42, 0.34, 0]], [0.02, 0.045, 0.056, 0.066, 0.056, 0.045, 0.02], 7); for (const a of [-1, 1]) { m.push(a * 0.38, 0.27, 0, 0, 0, a * -0.5).box(0, 0, 0, 0.05, 0.19, 0.2, 0.015, 1, 0.1).pop(); }
  m.mat('wood').color(C.oakD).tube([[0, 0.83, -0.36], [0, 0.83, 0], [0, 0.83, 0.36]], [0.03, 0.05, 0.03], 6, 3); m.mat('metal').color(col); const R: V3[] = []; for (let i = 0; i <= 12; i++) R.push([Math.cos((i / 12) * TAU) * 0.095, 1.03 + Math.sin((i / 12) * TAU) * 0.095, 0]); m.tube(R, 0.022, 6); m.pop();
}
/** Boulder that looks cut by weather. */
export function rock(m: Mesher, x: number, y: number, z: number, rx: number, ry: number, rz: number, col = C.stone, det = 2, lump = 0.2) { m.mat('rock').color(col).ball(x, y, z, rx, ry, rz, det, lump, (_x, Y) => 0.66 + 0.36 * clamp(Y * 0.7 + 0.55, 0, 1)); }
/** One hewn stone, a little uneven. `flat`: part of a wall that looks to -z, without the back. */
export function block(m: Mesher, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0, bev = 0.05, col = C.stone, flat = false) { const r = m.r; m.push(x, y, z, yaw + (r.next() - 0.5) * 0.06, (r.next() - 0.5) * 0.03, (r.next() - 0.5) * 0.03).mat('rock').color(mixHex(col, r.chance(0.5) ? 0xc8b8a0 : 0x6a6a70, r.next() * 0.28)); if (flat) m.panel(0, 0, 0, sx, sy, sz, bev); else m.box(0, 0, 0, sx, sy, sz, bev); m.pop(); }
