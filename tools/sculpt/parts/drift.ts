import { bell, bump, dice, egg, fbm, len, mix, noise, rod, sat, Sdf, slab, smax, smin, smooth, strokes, turn, V3 } from '../kit';
import type { Paint, Part } from '../part';
import { around, flat, sixWays } from '../unwrap';
import { B } from '../../../src/render/bones';
import { barnacles, braid, grown, lashing, lit, log, Log, rope, scatter, track, woodPaint } from '../wood';

/**
 * Drifters: what the sea makes of a wreck. Roots for a spine, branches for ribs, a stolen lantern where the heart should be,
 * and a face that was once a figurehead. This file holds the body they all share; driftwear.ts dresses the five kinds.
 * Centimetres; the numbers belong to `driftJoints` in src/render/people/drifters.ts.
 */
export const D = { hips: [0, 88, 0], waist: [0, 98, 2], chest: [0, 114, 5], head: [0, 140, 3], sho: [21.5, 133.5, 2], elb: [21.5, 105, 2], wri: [21.5, 78.5, 2], knu: [21.5, 70, 2], kne: [9.2, 47.5, 0], ank: [9.2, 10.5, 1] } as const;
/** Middle of the lantern: everything that faces it glows a little. */
export const HEART: V3 = [0, 114, -3];
type Bind = [number, number, number];
export const spineD = (y: number): Bind => (y < 102 ? [B.hips, B.waist, smooth(89, 101, y)] : [B.waist, B.chest, smooth(102, 115, y)]);
const both2 = (P: V3[]): V3[][] => [P, P.map(([x, y, z]): V3 => [-x, y, z])];
/** Box that holds all of it, with room to spare. */
const room = (L: Log[], m = 1.6): { lo: V3; hi: V3 } => ({ lo: [0, 1, 2].map((k) => Math.min(...L.map((l) => l.lo[k])) - m) as V3, hi: [0, 1, 2].map((k) => Math.max(...L.map((l) => l.hi[k])) + m) as V3 });

// ───────── trunk: spine, pelvis, shoulders, ribs ─────────
const trunkLogs = (() => {
  const L: Log[] = []; L.push(...braid([0, 83, 6.5], [0, 135, 7.5], 3, 1.1, [3.2, 2.6, 2.9, 2.9, 3.4], [3.5, 3.0, 2.7, 2.6, 2.9, 3.4], { seed: 2, splits: 1, knots: 1 }));
  // pelvis: a bowl of knotted wood
  L.push(log([[-16.5, 95, -1], [-12, 89.5, 3.5], [-4, 86.5, 6.5], [4, 86, 6.5], [11.5, 89, 3.5], [16.5, 94, -1.5]], [3.2, 5.0, 4.6, 4.7, 5.0, 3.0], { seed: 5, gnarl: 0.7, knots: 3, splits: 3, ends: [3, 2], cut: [0, -1, 0.4] }));
  L.push(log([[15.5, 93.5, -1], [13.5, 89.5, -7.5], [7, 85.5, -9.5], [0.5, 84, -7]], [3.1, 2.7, 2.3, 2.0], { seed: 6.2, gnarl: 0.6, cut: [0, -0.6, 1] }), log([[-15.5, 94, -0.5], [-13.5, 90, -7.5], [-7, 86.5, -9.5], [0, 83.2, -6.5]], [3.1, 2.8, 2.4, 2.1], { seed: 7.7, gnarl: 0.6, cut: [0, -0.6, 1] }));
  L.push(log([[0, 90, 4.5], [0.4, 84, 3], [-0.3, 77.5, 2.5]], [4.6, 4.0, 1.4], { seed: 8.1, gnarl: 0.8, ends: [0, 3] }));
  // shoulders: one heavy bough, two collar bones, and the stumps of lost branches
  L.push(log([[-25, 132.8, 1], [-16.5, 136.5, 4], [-5, 137.2, 6.5], [6, 136.6, 6.5], [16.5, 136.8, 4], [25, 132.6, 1]], [4.6, 4.7, 4.3, 4.3, 4.8, 4.6], { seed: 11, gnarl: 0.75, knots: 4, splits: 4, ends: [2.5, 2.5], cut: [0, -1, 0.5], twist: 0.9 }));
  L.push(log([[2.0, 131.2, -7.5], [9, 134.2, -6.5], [18, 134.6, -2.2], [22.5, 133, 0.5]], [1.9, 1.8, 2.1, 2.4], { seed: 12.4, ends: [2, 0], cut: [0, 0, 1] }), log([[-3.0, 130.6, -7.5], [-9, 133.8, -6.8], [-17, 134.8, -2.6], [-22.5, 133, 0.5]], [1.8, 1.9, 2.2, 2.4], { seed: 13.4, ends: [2, 0], cut: [0, 0, 1] }));
  L.push(log([[-17, 138, 4.5], [-19.5, 145.5, 6.5], [-24, 151, 7.5]], [3.0, 2.0, 1.0], { seed: 14, ends: [0, 5], splits: 1 }), log([[-10, 138.5, 5.5], [-11, 145, 8]], [2.2, 1.4], { seed: 15, ends: [0, 3], splits: 1 }), log([[17, 138.5, 4.5], [20.5, 145, 7.5], [21.5, 153, 9.5]], [2.8, 2.1, 1.1], { seed: 16, ends: [0, 6], splits: 1 }));
  L.push(...braid([0, 134, 6.5], [0, 149, 2.5], 3, 0.6, [2.6, 2.1, 2.4], [2.5, 2.1, 2.3], { seed: 17, splits: 1, knots: 0 }));
  // ribs: flat branches that leave a gap in front, some of them broken
  const R: [number, number, number, number, number, number][] = [/* height, width, drop, gap in front, how far it reaches (1 = all the way), side */ [131, 14.2, 3.5, 4.5, 1, 1], [131, 14.2, 3.5, 5, 1, -1], [124.5, 17.2, 5, 5.6, 1, 1], [124.8, 17.4, 5, 6.4, 1, -1], [117.5, 18.4, 6.5, 7.0, 0.74, 1], [117.8, 18.5, 6.2, 7.0, 1, -1], [110.5, 17.4, 7, 8, 1, 1], [110.6, 17.2, 7, 8.4, 0.82, -1], [104, 14.2, 6, 9.0, 0.7, 1], [104, 14.4, 6, 9.4, 0.62, -1]];
  // no two alike: each has its own droop, kinks where twigs broke off, and its own thickness
  R.forEach(([y, w, dr, gap, far, s], i) => { const rnd = dice(i * 31 + 7), j = (k: number) => rnd(-k, k), P: V3[] = [[s * 1.6, y + 2.2, 9.5], [s * w * 0.6, y + 3.4 + j(0.8), 11.2 + j(0.6)], [s * (w * 0.98 + j(0.6)), y + 0.6 + j(1.1), 4.6], [s * (w * 0.99 + j(0.7)), y - dr * 0.5 + j(1.2), -4.6], [s * w * 0.68, y - dr * 0.95 + j(0.9), -11.4 + j(0.5)], [s * gap, y - dr * 0.85 + j(0.9), -13.8 + j(0.6)]], n = Math.max(3, Math.round(P.length * far)), k = rnd(0.84, 1.14); L.push(log(P.slice(0, n), (n < 6 ? [2.9, 2.5, 2.2, 1.9] : [3.0, 2.6, 2.3, 2.3, 1.9, 1.3]).map((q) => q * k), { seed: 20 + i * 1.9, flat: 0.66, cut: [0, -0.15, -1], twist: 0.15, gnarl: 0.85, splits: 2, deep: 0.35, knots: 2, ends: [0, n < 6 ? 5.5 : 2.2] })); });
  return L; })();
const trunkG = grown(trunkLogs, 0.9);
export const trunkF = trunkG.calm;
/** The ribs and spine are lit by the lantern they carry; its light also shows in the splits. */
const heartGlow = (o: Paint, x: number, y: number, z: number, n: V3, k = 0.62) => { const e = lit(HEART, 24, x, y, z, n) * k * 0.6 * (1 - 0.5 * o.deep); if (e > o.d) { const q = (1 - e) / Math.max(1e-3, 1 - o.d); o.b *= q; o.c *= q; o.d = e; o.shade = mix(o.shade, 1, e * 0.6); } };
export function driftTrunk(): Part { return {
  name: 'drift.trunk', ...room(trunkLogs), cell: 0.3, hull: trunkG.calm, depth: 1.3, tris: [2350, 1000, 230], texel: 3.9, slots: ['main', 'lining', 'trim', 'glow'], loose: 0.002,
  layers: [{ f: trunkG.f, paint: (o, x, y, z, n) => { const near = smooth(26, 12, len(x, y - HEART[1], z - HEART[2])); woodPaint(o, x, y, z, n, trunkG.split(x, y, z), 0.9 * near, 0.5); heartGlow(o, x, y, z, n); } }],
  bind: (x, y, z) => { const i = trunkG.which(x, y, z); if (i < 3) return spineD(y); if (i < 7) return [B.hips, B.waist, 0]; if (i > 16) { const r = i - 17; return r < 6 ? [B.chest, B.waist, 0] : [B.chest, B.waist, r < 8 ? 0.2 : 0.45]; } return i >= 14 && y > 142 ? [B.chest, B.head, smooth(142, 149, y)] : [B.chest, B.head, 0]; },
  charts: [...trunkG.charts, ...sixWays({ scale: 0.6, bias: -0.1 })], focus: (x, y, z) => (y > 102 && y < 129 && z < 6 ? 1.7 : 1) /* thin ribs would turn into shards */ }; }

// ───────── the heart: a ship's lantern on a chain ─────────
const lamp = (() => {
  const [cx, cy, cz] = HEART, q = (x: number, z: number) => Math.hypot(x - cx, z - cz), disc = (y: number, r: number, h: number, e = 0.35): Sdf => (x, Y, z) => smax(q(x, z) - r, Math.abs(Y - y) - h, e), bars = (() => { const P = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52, c = Math.sin(a), s = -Math.cos(a); P.push({ p: [[cx + c * 5.9, cy - 8.2, cz + s * 5.9], [cx + c * 6.7, cy - 1, cz + s * 6.7], [cx + c * 5.9, cy + 6.6, cz + s * 5.9]] as V3[], r: [0.62, 0.55, 0.62] }); } const W: V3[] = []; for (let i = 0; i <= 30; i++) { const a = (i / 30) * Math.PI * 2; W.push([cx + Math.sin(a) * 6.75, cy - 1, cz - Math.cos(a) * 6.75]); } P.push({ p: W, r: [0.42] }); return strokes(P, 0.15).f; })();
  const roof: Sdf = (x, y, z) => { const h = y - cy - 6.8, r = q(x, z); return smax(smax(r - mix(7.2, 2.0, sat(h / 5.5) ** 0.75), -h, 0.3) * 0.8, h - 5.6, 0.3) + 0.25 * bump(h - 1.1, 0.5) - 0.3 * bump(h - 4.6, 0.6); }, ringTop = track(Array.from({ length: 17 }, (_, i): V3 => { const a = (i / 16) * Math.PI * 2; return [cx + Math.sin(a) * 2.1, cy + 14.2 + Math.cos(a) * 2.1, cz]; }), [0.45]), chain = (() => { const S = []; for (let i = 0; i < 4; i++) { const y = cy + 17.4 + i * 2.1, P: V3[] = []; for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI * 2, u = Math.sin(a) * 0.85; P.push([cx + (i % 2 ? u : 0), y + Math.cos(a) * 1.35, cz + (i % 2 ? 0 : u) + i * 1.6]); } S.push({ p: P, r: [0.36] }); } return strokes(S, 0.05).f; })();
  const foot = (x: number, y: number, z: number) => smin(smin(disc(cy - 9.2, 7.4, 0.8)(x, y, z), disc(cy - 10.6, 5.6, 0.9)(x, y, z), 0.3), disc(cy + 6.9, 6.9, 0.55)(x, y, z), 0.01), iron: Sdf = (x, y, z) => { if (len(x - cx, y - cy - 4, z - cz) > 22) return 5; let d = Math.min(foot(x, y, z), bars(x, y, z), roof(x, y, z), ringTop.on(x, y, z).d); d = Math.min(d, chain(x, y, z)); return d + 0.07 * (fbm(x * 1.3, y * 1.3, z * 1.3, 3) - 0.5); };
  const glass: Sdf = (x, y, z) => { const h = (y - cy + 1) / 8; return smax(q(x, z) - 5.3 * Math.sqrt(Math.max(0.1, 1 - 0.22 * h * h)), Math.abs(y - cy + 0.8) - 7.6, 0.6); };
  return { iron, glass }; })();
export function driftHeart(): Part { return {
  name: 'drift.heart', lo: [-9, 101, -13], hi: [9, 142, 8], cell: 0.17, tris: [850, 250, 50], texel: 5.4, fine: 2, slots: ['metal', 'leather', 'glow', 'lining'], loose: 0.001, depth: 0.6,
  layers: [{ f: lamp.iron, paint: (o, x, y, z, n) => { const r = fbm(x * 0.5, y * 0.5, z * 0.5, 3); o.b = sat(0.5 + 1.1 * (r - 0.45) + 0.9 * (fbm(x * 1.9, y * 1.9, z * 1.9, 2) - 0.45) + 0.4 * o.deep - 0.5 * o.edge); o.shade = (0.8 + 0.5 * (r - 0.4)) * (1 + 0.5 * o.edge) * (1 - 0.5 * o.deep); o.gloss = 0.34 * (1 - o.b); const e = 0.4 * lit(HEART, 11, x, y, z, n); o.c = e; o.b *= 1 - e; } },
    { f: lamp.glass, paint: (o, x, y, z) => { // a flame seen through old glass: bright in the middle, sooty above
      o.c = 1; const a = Math.atan2(x, -z - 3) , h = (y - HEART[1] + 8.4) / 15.2, w = 0.5 * Math.abs(((a / Math.PI) * 3 + 0.5 + 300) % 1 - 0.5) * 2; const fl = bell(h - 0.38, 0.27) * (1 - 0.35 * w) + 0.2 * noise(x * 0.7, y * 0.35, z * 0.7); o.shade = Math.max(0.35, 0.32 + 1.6 * fl * fl - 0.3 * smooth(0.75, 1, h)); o.gloss = 0.9; } }],
  bind: (x, y, z) => (y > 131 ? [B.swing, B.chest, smooth(130.5, 138, y)] : [B.swing, B.chest, 0]), charts: [around([HEART[0], HEART[1], HEART[2]], 6, 180, { where: (_x, y) => y > 103 && y < 127, bias: 0.15 }), ...sixWays({ scale: 0.7 })], near: [trunkF] }; }

// ───────── arm ─────────
const AX = D.sho[0], AZ = D.sho[2];
const upArm = [...braid([AX, 133.5, AZ], [AX, 105.5, AZ], 3, 0.85, [2.2, 3.3, 2.9, 1.7], [2.7, 2.7, 2.5, 2.3], { seed: 31, splits: 1, knots: 1, deep: 0.4 }), log([[AX - 2.5, 136.3, AZ], [AX + 1.2, 134, AZ - 0.5], [AX + 1.8, 128.5, AZ]], [4.3, 5.2, 3.0], { seed: 35, gnarl: 0.9, knots: 2, splits: 3, cut: [-1, 0, 0] }), log([[AX + 2.4, 121, AZ + 2.5], [AX + 6.5, 124.5, AZ + 6.5], [AX + 7.5, 130, AZ + 8]], [1.9, 1.3, 0.6], { seed: 36, ends: [0, 4], splits: 1, knots: 0 })];
const elbow = log([[AX, 108.5, AZ + 0.6], [AX, 105, AZ + 1.4], [AX, 101.5, AZ + 0.4]], [3.0, 4.1, 2.9], { seed: 37, gnarl: 0.9, knots: 2, splits: 2, cut: [-1, 0, 0] });
const foreArm = [...braid([AX, 104, AZ], [AX, 79.5, AZ], 3, 0.7, [1.6, 2.9, 2.3, 1.5], [2.3, 2.2, 1.9, 1.6], { seed: 41, splits: 1, knots: 1, deep: 0.4, squash: 1.15 })];
/** Hand of twigs, half closed: the knuckle bone of the rig sits at y = 70. */
const handLogs = (() => { const L: Log[] = [log([[AX, 81, AZ], [AX - 0.3, 76, AZ - 0.2], [AX - 0.2, 71, AZ - 0.4]], [2.2, 3.4, 3.1], { seed: 45, flat: 0.72, cut: [-1, 0, 0], gnarl: 0.8, knots: 2, splits: 2 })]; const F: [number, number][] = [[-4.1, 10.5], [-1.4, 12.8], [1.5, 12.2], [4.2, 9.8]]; F.forEach(([dz, l], i) => { const z = AZ + dz; L.push(log([[AX - 0.1, 73, AZ + dz * 0.75], [AX + 0.6, 69.5, z], [AX - 0.4, 70 - l * 0.45, z + dz * 0.1], [AX - 3.4, 70 - l * 0.8, z + dz * 0.14], [AX - 6.2, 70 - l, z + dz * 0.1]], [1.35, 1.65, 1.2, 1.3, 0.45], { seed: 46 + i, gnarl: 0.8, splits: 0, knots: 1, grain: 0.7, cut: [-1, 0.3, 0] })); }); L.push(log([[AX - 0.8, 78, AZ - 2.6], [AX - 1.6, 74.5, AZ - 6.2], [AX - 3.6, 70.5, AZ - 7.6], [AX - 5.6, 67.5, AZ - 7.2]], [1.5, 1.7, 1.3, 0.5], { seed: 51, gnarl: 0.8, splits: 0, grain: 0.7, cut: [-1, 0.3, 0] })); return L; })();
const armLogs = [...upArm, elbow, ...foreArm, ...handLogs], armG = grown(armLogs, 0.7);
const armRope = (() => { const f = armG.calm; return [rope(lashing(f, [AX, 86.5, AZ], [AX, 81.5, AZ], 4, 0.62, 3, 12), 0.62), rope(lashing(f, [AX, 110.5, AZ], [AX, 107.2, AZ], 2.6, 0.58, 5, 12), 0.58)]; })(), armRopeG = grown(armRope, 0.05);
const armShell = barnacles(scatter(armG.calm, [AX, 116, AZ], 9, 60, [0.45, 1.15], 5, [1, 0, 0.3], (_p, n) => n[0] > -0.2).slice(0, 15));
export const armWood = armG.calm;
export function driftArm(): Part { const r = room([...armLogs, ...armRope], 1.4); return {
  name: 'drift.arm', mirror: true, ...r, cell: 0.22, hull: (x, y, z) => Math.min(armG.calm(x, y, z), armRopeG.calm(x, y, z) + 0.05), depth: 1, tris: [1080, 330, 85], texel: 4.9, slots: ['main', 'lining', 'trim', 'thread'], loose: 0.002,
  layers: [{ f: armG.f, paint: (o, x, y, z, n) => { woodPaint(o, x, y, z, n, armG.split(x, y, z), 0, 0.4); } }, { f: armRopeG.f, paint: (o, x, y, z) => { o.d = 1; o.shade = (0.75 + 0.35 * fbm(x, y, z, 2)) * (1 - 0.55 * o.deep) * (1 + 0.25 * o.edge); o.gloss = 0.2; } }, { f: armShell.f, paint: (o, x, y, z) => { armShell.paint(o, x, y, z); o.d = 1; o.shade *= 1.45; } }],
  bind: (x, y, z) => { if (y < 73 && handLogs.length) { const i = armG.which(x, y, z), first = armLogs.length - handLogs.length; if (i > first && i < armLogs.length - 1) return [B.handR, B.fingR, smooth(72.5, 69.5, y)]; } if (y > 107) return [B.uarmR, B.farmR, y < 111 ? smooth(111, 107, y) * 0.35 : 0]; if (y > 103) return [B.uarmR, B.farmR, 0.35 + 0.3 * smooth(107, 103, y)]; if (y > 99) return [B.uarmR, B.farmR, 0.65 + 0.35 * smooth(103, 99, y)]; return y > 88 ? [B.farmR, B.twistR, smooth(99, 88, y)] : y > 77 ? [B.twistR, B.handR, smooth(83, 77.5, y)] : [B.handR, B.fingR, 0]; },
  charts: [...armG.charts.map((c) => ({ ...c, where: (x: number, y: number, z: number) => armRopeG.calm(x, y, z) > 0.15 && c.where!(x, y, z) })), ...armRopeG.charts.map((c) => ({ ...c, scale: 0.9 })), ...sixWays({ scale: 0.6, bias: -0.1 })] }; }

// ───────── leg ─────────
const LX = D.kne[0];
const legLogs = [...braid([LX + 0.6, 90, 0], [LX, 49, 0], 3, 0.9, [3.2, 4.2, 3.4, 2.4], [3.6, 3.5, 3.0, 2.8], { seed: 61, splits: 2, knots: 1, deep: 0.4 }), log([[LX, 52.5, -0.6], [LX, 47.5, -1.4], [LX, 42.5, -0.4]], [3.5, 5.0, 3.6], { seed: 65, gnarl: 1, knots: 3, splits: 3, cut: [0, 0, 1] }),
  ...braid([LX, 46, 0], [LX, 9.5, 1], 3, 0.75, [2.0, 3.0, 2.4, 1.8], [3.0, 2.8, 2.4, 2.2], { seed: 71, splits: 1, knots: 1, deep: 0.4 }), log([[LX + 2, 31, 3], [LX + 6, 35, 5.5], [LX + 7.5, 41, 6]], [2.0, 1.5, 0.7], { seed: 75, ends: [0, 4.5], splits: 1, knots: 0 }),
  log([[LX, 13, 1.5], [LX, 7, 0.5], [LX, 4.2, -3]], [3.0, 4.4, 3.2], { seed: 76, gnarl: 0.9, knots: 2, splits: 2, cut: [0, -1, 0.3] }), ...([[-4.6, 15.5, -3.5], [-1.2, 20, -0.8], [2.6, 19, 1.4], [6.0, 14, 4]] as V3[]).map(([dx, l, e], i) => log([[LX + dx * 0.35, 6.5, -1], [LX + dx * 0.9, 5.0, -l * 0.45], [LX + dx * 1.15 + e * 0.2, 2.6, -l * 0.75], [LX + dx * 1.25 + e * 0.35, 1.2, -l]], [2.7, 2.2, 1.8, 0.7], { seed: 77 + i, gnarl: 0.8, splits: 1, knots: 1, cut: [0, -1, 0] })), log([[LX, 6, 1.5], [LX - 0.5, 3.0, 6], [LX - 1.5, 1.3, 10.5]], [2.8, 2.0, 0.7], { seed: 82, splits: 1, cut: [0, -1, 0] })], legG = grown(legLogs, 0.8);
const legRope = [rope(lashing(legG.calm, [LX, 23, 0.6], [LX, 17.5, 0.8], 3.6, 0.7, 7, 12), 0.7), rope(lashing(legG.calm, [LX, 56.5, 0], [LX, 53, 0], 2.5, 0.66, 9, 12), 0.66)], legRopeG = grown(legRope, 0.05);
const legShell = barnacles(scatter(legG.calm, [LX, 30, 0], 12, 90, [0.45, 1.3], 8, [0.5, 0, -0.8], (_p, n) => n[1] > -0.5).slice(0, 22));
export const legWood = legG.calm;
export function driftLeg(): Part { const r = room([...legLogs, ...legRope], 1.4); return {
  name: 'drift.leg', mirror: true, ...r, lo: [r.lo[0], -0.6, r.lo[2]], cell: 0.26, hull: (x, y, z) => Math.min(legG.calm(x, y, z), legRopeG.calm(x, y, z) + 0.05), depth: 1.1, tris: [1080, 330, 85], texel: 4.2, slots: ['main', 'lining', 'trim', 'thread'], loose: 0.002,
  layers: [{ f: legG.f, paint: (o, x, y, z, n) => { woodPaint(o, x, y, z, n, legG.split(x, y, z), 0, 0.55); o.shade *= 1 - 0.2 * smooth(25, 3, y); } }, { f: legRopeG.f, paint: (o, x, y, z) => { o.d = 1; o.shade = (0.72 + 0.35 * fbm(x, y, z, 2)) * (1 - 0.55 * o.deep); o.gloss = 0.2; } }, { f: legShell.f, paint: (o, x, y, z) => { legShell.paint(o, x, y, z); o.d = 1; o.shade *= 1.45; } }],
  bind: (_x, y, z) => { if (y > 50.5) return [B.thighR, B.shinR, y < 55 ? 0.35 * smooth(55, 50.5, y) : 0]; if (y > 40) return [B.thighR, B.shinR, y > 44.5 ? 0.35 + 0.3 * smooth(50.5, 44.5, y) : 0.65 + 0.35 * smooth(44.5, 40, y)]; return [B.shinR, B.footR, z < -4 ? 1 : smooth(15, 8.5, y)]; },
  charts: [...legG.charts.map((c) => ({ ...c, where: (x: number, y: number, z: number) => legRopeG.calm(x, y, z) > 0.15 && c.where!(x, y, z) })), ...legRopeG.charts.map((c) => ({ ...c, scale: 0.9 })), ...sixWays({ scale: 0.6, bias: -0.1 })] }; }

// ───────── head: an old figurehead ─────────
const H0: V3 = [0, 160, 0];
/** Eye sockets; x is never negative. */
const socket = egg([4.5, 160.2, -11.2], [3.1, 3.3, 5.6], turn(0.1, 0.32, 0.42));
const mass = (() => { const cran = egg([0, 165.5, 1.2], [9.9, 11.8, 12.2]), front = egg([0, 166, -4], [8.3, 8.5, 7.6]), mid = egg([0, 155.5, -3.6], [7.4, 9.2, 8.2]), cheek = egg([6.1, 155.6, -7.2], [2.5, 2.1, 3.2], turn(0, 0.45, -0.35)), brow = rod([0.8, 165.0, -11.3], [7.6, 162.0, -7.6], 1.9, 1.7), nose = rod([0, 162.5, -11.6], [0.25, 155.2, -14.4], 1.15, 1.75), wing = egg([1.5, 154.2, -12.6], [1.1, 1.3, 1.6]), lip = egg([0, 150.5, -9.6], [4.6, 2.6, 3.4]), hinge = egg([7.4, 151.5, -0.5], [1.6, 3.4, 2.8]); return (x: number, y: number, z: number) => { let d = smin(cran(x, y, z), front(x, y, z), 3); d = smin(d, mid(x, y, z), 3.5); d = smin(d, cheek(x, y, z), 1.8); d = smin(d, brow(x, y, z), 1.6); d = smin(d, nose(x, y, z), 1.3); d = smin(d, wing(x, y, z), 0.6); d = smin(d, lip(x, y, z), 1.6); return smin(d, hinge(x, y, z), 1.5); }; })();
/** Hollow cheeks, sockets and the hole where the tip of the nose broke off. */
const hollowCheek = egg([6.6, 151.0, -8.2], [2.2, 3.2, 3.4]), noseHole = egg([0.3, 153.4, -14.2], [1.0, 1.3, 1.9]);
const crackLine = strokes([{ p: [[2.6, 178, -3], [3.2, 173, -7.5], [2.4, 168.6, -10.6], [3.9, 164.6, -11.6]], r: [0.75, 0.6, 0.45, 0.5] }, { p: [[4.6, 157, -11.4], [5.6, 154, -10.6], [5.0, 150, -10.2], [5.9, 147, -9]], r: [0.5, 0.42, 0.32, 0.4] }, { p: [[-7, 172, -6], [-8.6, 167, -5], [-9.3, 161, -3.4], [-9, 155, -2]], r: [0.2, 0.34, 0.3, 0.15] }, { p: [[3.9, 170.4, -9.8], [6.3, 169.6, -8.2], [7.8, 170.5, -6]], r: [0.35, 0.25, 0.1] }], 0.2, undefined, 2.4);
/** Grain of the carved block: it runs down the face and parts around eyes and nose like water around stones. */
const headGrain = (x: number, y: number, z: number) => { const ax = Math.abs(x); let a = Math.atan2(x, -z); const e = Math.hypot(ax - 4.5, (y - 160) * 0.62), s = Math.sign(x || 1); a += s * (ax > 4.5 ? 1 : -1) * 0.16 * Math.exp(-((e / 4.6) ** 2)) * Math.min(1, e / 2.6); const c = Math.cos(a), n = Math.sin(a), h = y * 0.07; const w1 = 1 - Math.abs(noise(c * 11 + 3, n * 11, h) * 2 - 1), w2 = 1 - Math.abs(noise(c * 26, n * 26 + 7, y * 0.13) * 2 - 1); return 0.17 * smooth(0.5, 1, w1) + 0.085 * w2 * w2 + 0.04 * (noise(x * 2.3, y * 0.9, z * 2.3) - 0.5); };
const mouthCut = (x: number, z: number) => 148.9 + 0.6 * Math.sin(x * 1.7 + 1) + 0.35 * Math.sin(x * 4.1) + 0.05 * (z + 8);
const skullCore = (x: number, y: number, z: number, fine: boolean) => { const q = x + 0.35 * bell(y - 156, 5) * smooth(-6, -12, z); const ax = Math.abs(q); let d = mass(ax, y, z); if (d > 3) return d; d = smax(d, -socket(ax, y, z), 0.9); d = smax(d, -hollowCheek(ax, y, z), 2.4); if (fine) { d = smax(d, -noseHole(q, y, z), 0.4); d += headGrain(x, y, z); const k = crackLine.f(x, y, z); if (k < 1.2) d = smax(d, -Math.max(k, d < -2.2 ? 0.2 : -9), 0.25); d += 0.16 * bump(x + 1.2 + 0.3 * Math.sin(y * 0.2), 0.28) * smooth(168, 171, y); }
  return smax(smax(d, mouthCut(x, z) - y, 0.3), -egg([0, 149.5, -3], [5.6, 4.4, 6.6])(x, y, z), 0.5); };
// the lower jaw, a splintered trough
const jawCore = (x: number, y: number, z: number, fine: boolean) => { const out = smin(egg([0, 145.2, -4.2], [7.3, 6.6, 8.9])(x, y, z), egg([0, 142, -9.2], [3.4, 3.2, 3])(x, y, z), 2), ax = Math.abs(x), ram = smin(out, rod([6.7, 151, -0.6], [6.3, 145, -2], 1.3, 1.9)(ax, y, z), 1.2); let d = smax(ram, y - (147.3 + 0.7 * Math.sin(x * 1.3) + 0.4 * Math.sin(x * 3.7 + 1) + 4.5 * smooth(4.8, 6.4, ax) * smooth(-5, -1.5, z)), 0.3); d = smax(d, -egg([0, 149.5, -4.5], [5.6, 6.2, 7.2])(x, y, z), 0.5); d = smax(d, z - 1.5, 0.4); return fine ? d + headGrain(x * 1.05, y, z) : d; };
const teeth = (() => { const S = [], rnd = dice(23); for (const up of [1, -1]) { const n = up > 0 ? 11 : 9; for (let i = 0; i < n; i++) { if ((up > 0 && i === 7) || (up < 0 && i === 2)) continue; const a = (i / (n - 1) - 0.5) * 2.1 + rnd(-0.05, 0.05), r = up > 0 ? 1 : 0.94, x = Math.sin(a) * 6.3 * r, z = -4.0 - Math.cos(a) * 7.6 * r, y = up > 0 ? 149.8 : 146.6, l = rnd(1.6, 3.2) * (Math.abs(a) < 0.9 ? 1 : 0.7); S.push({ p: [[x, y, z], [x * 0.99 + rnd(-0.2, 0.2), y - up * l * 0.5, z - 0.1], [x * 0.96 + rnd(-0.4, 0.4), y - up * l, z + 0.3]] as V3[], r: [0.78, 0.6, 0.1], id: up }); } } return strokes(S, 0.05); })();
/** The head without grain, for hats and straps to lie on. */
export const skullCalm: Sdf = (x, y, z) => { if (len(x, y - 160, z + 1) > 27) return 5; return skullCore(x, y, z, false); };
export function driftSkull(): Part { const nails = ([[-7.7, 166.5, -7.4], [7.9, 158.6, -6.4], [-5.2, 171.3, -7.8]] as V3[]).map((p) => egg(p, [0.95, 0.95, 0.95])); const nailF: Sdf = (x, y, z) => { let d = 9; for (const n of nails) d = Math.min(d, n(x, y, z)); return Math.max(d, mass(Math.abs(x), y, z) - 0.28); }, teethUp = (x: number, y: number, z: number) => teeth.f(x, y, z);
  const jaw = (y: number, x: number, z: number) => { const a = skullCore(x, y, z, false), b = jawCore(x, y, z, false); return b < a && y < 152; };
  return { name: 'drift.skull', lo: [-14, 138, -18], hi: [14, 180, 16], cell: 0.24, hull: (x, y, z) => Math.min(skullCore(x, y, z, false), jawCore(x, y, z, false), teeth.f(x, y, z) + 0.1), depth: 1.2, tris: [1350, 420, 120], texel: 7.2, slots: ['main', 'lining', 'glow', 'white'], loose: 0.0008,
    focus: (x, y, z) => (z > 2 ? 0.55 : 1 + 3.5 * bell(Math.hypot(Math.abs(x) - 4.4, y - 160), 2.4) + 0.5 * bell(y - 148, 3)),
    layers: [{ f: (x, y, z) => skullCore(x, y, z, true), paint: paintHead }, { f: (x, y, z) => jawCore(x, y, z, true), paint: paintHead }, { f: teethUp, paint: (o, x, y, z) => { o.d = 1; o.shade = (0.72 + 0.3 * fbm(x, y, z, 2)) * (1 - 0.3 * o.deep); o.gloss = 0.45; } }, { f: nailF, paint: (o) => { o.b = 1; o.shade = 1.1 * (1 + o.edge); o.gloss = 0.6; } }],
    bind: (x, y, z) => (y < 153 && (jaw(y, x, z) || (y < 147.6 && teeth.f(x, y, z) < 0.5)) ? [B.jaw, B.head, 0] : [B.head, B.jaw, 0]),
    charts: [around([0, 160, 0], 9.5, 180, { where: (_x, y, z) => z < 1 && y < 172, bias: 0.1 }), around([0, 160, 0], 9.5, 0, { scale: 0.45, where: (_x, y, z) => z >= 1 && y < 172 }), ...sixWays({ scale: 0.6 })] }; }
function paintHead(o: Paint, x: number, y: number, z: number, n: V3) { const k = sat(1 - crackLine.f(x, y, z) / 0.9) * (z < 6 ? 1 : 0), ax = Math.abs(x), soc = smooth(1.6, -0.4, socket(ax, y, z)) * (z < -4 ? 1 : 0); woodPaint(o, x, y, z, n, 0, 0, 0); o.c = 0; o.b = Math.max(o.b * 0.8, 0.85 * soc, 0.5 * k);
  // light from behind the eyes: in the sockets, in the cracks, between the teeth
  const inside = len(x, y - 158, z + 3) < 8.4 && n[2] > -0.35 ? 0.5 : 0, glow = Math.max(0.85 * smooth(0.35, 0.95, k), 0.55 * soc * sat(1.25 - Math.hypot(ax - 4.4, y - 160) / 4), inside * bell(y - 149, 5)), e = Math.hypot(ax - 4.3 + 0.15 * Math.sin(y * 3), (y - 160) * 1.08), ember = smooth(2.25, 1.55, e) * (z < -4 && n[2] < 0.3 ? 1 : 0); /* an ember deep in each socket: painted, so it stays round however coarse the mesh is */ o.c = Math.max(glow, ember); o.b *= 1 - o.c; o.shade = mix(mix(o.shade * (1 - 0.35 * soc), 0.95, glow), 2 - 0.95 * sat(e / 2.2) ** 1.5, ember); }

export { log, rope, slab, flat, H0 };
