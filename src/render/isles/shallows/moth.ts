import * as THREE from 'three';
import { clamp, lerp, smooth, TAU } from '../../../core/math';
import { Rng } from '../../../core/rng';
import { CRADLE, GATE, LAMPS, LEAF_Y, LEAVES, STAY, TREE } from '../../../world/isles/shallows/moth';
import { memo } from '../../../player/deeds';
import type { Ctx } from '../../ctx';
import { mixHex, Sculpt, tone, type V3 } from '../../sculpt';
import type { Site } from '../../../world/isle';
import type { IsleArt, Kit } from '../kit';
import { hexa, lively, sign, Skin, Stuff } from '../stuff';
import { join, tag } from '../stuff/mesh';
import { glimmer, HOP, moonglass, moth as mothMat, ON, pad, silk, slot, swarm, WG } from './mats';
import { few, cocoon, crown, Halos, pieces, type Puff, quads, sheet, show, trunk, stuff } from './parts';

const BARK = 0xd8cbd0, DARK = 0x6d5d70, LEAF = { deep: 0x8288bd, mid: 0xb4b8e8, tip: 0xf3ecff }, STONE = 0xd4cedd, WOOD = 0xa08a84;
const at = (s: { x: number; y: number; z: number; yaw: number }, x: number, y: number, z: number): V3 => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + x * c + z * n, s.y + y, s.z - x * n + z * c]; };

// ── trees ──
/** Where the boughs of the big tree end: angle, how far out, how high above the foot, size of the ball of leaves there. */
const BOUGHS: [number, number, number, number][] = [[1.5, 7.6, 14.6, 4.3], [0.55, 7.2, 13.4, 3.9], [-0.6, 7.8, 14.4, 4.2], [-1.6, 7.2, 13.2, 3.7], [-2.5, 7.8, 14.8, 4.1], [2.6, 7.4, 13.6, 4], [0.9, 2.6, 18.4, 4.6], [-1.4, 3.4, 17.6, 4.3], [3.1, 3, 18, 4.2]];
function mother(s: Stuff, t: Site, far: boolean) {
  const R = new Rng(71), g = new Sculpt(far ? 0.5 : s.tier ? s.q : 0.34), y = TREE.y, top = trunk(g, R, [t.x, y, t.z], TREE.h, 1.5, { col: BARK, dark: DARK, roots: far ? 0 : 9, ground: s.ground, top: 0.62, twist: 1.1 }), puffs: Puff[] = [];
  for (const [a, d, h, r] of BOUGHS) {
    const e: V3 = [t.x + Math.sin(a) * d, y + h, t.z + Math.cos(a) * d], from = h > 16 ? 0.96 : R.range(0.62, 0.84), b: V3 = [lerp(t.x, top[0], from), y + TREE.h * from, lerp(t.z, top[2], from)]; puffs.push({ c: [e[0], e[1] + r * 0.34, e[2]], r: [r, r * 0.56, r] });
    if (!far || h < 16) g.mat('bark', 0.8).tube([b, [lerp(b[0], e[0], 0.35), lerp(b[1], e[1], 0.22) - 0.1, lerp(b[2], e[2], 0.35)], [lerp(b[0], e[0], 0.7), lerp(b[1], e[1], 0.66), lerp(b[2], e[2], 0.7)], e], [0.82, 0.55, 0.36, 0.16], 9, { col: (i, j) => mixHex(tone(BARK, 0.96 - 0.05 * i), DARK, j % 4 === 0 ? 0.5 : 0.14) });
  }
  // claws have been here, night after night
  if (!far) for (let i = 0; i < 9; i++) { const a = 1.9 + R.range(-0.55, 0.55), h = R.range(1.4, 8.6), q = 1.46 - h * 0.035; g.mat('plain').color(0x574860).tube([0, 1, 2].map((k): V3 => [t.x + Math.sin(a + k * 0.05) * (q + 0.02), y + h - k * 0.32, t.z + Math.cos(a + k * 0.05) * (q + 0.02)]), [0.03, 0.05, 0.015], 4); }
  s.put(g); return puffs;
}
/** Cocoons of the big tree: angle, distance, top, length, thickness. */
const BIG: [number, number, number, number, number][] = [[1.52, 7.2, 14.2, 6.6, 1.5], [0.62, 7.9, 13.2, 4.6, 1.05], [-0.62, 7.4, 14, 6, 1.35], [-1.55, 7.3, 13, 5, 1.2], [-2.45, 7.9, 14.4, 5.4, 1.2], [2.62, 7.2, 13.4, 4.4, 1]];
/** One of the smaller trees: where it is, and for the leaves and cocoons where they hang. */
function silkTree(s: Stuff, t: Site, far: boolean) {
  const R = new Rng(300 + t.n * 17), S = t.s, g = new Sculpt(far || !s.tier ? 0.4 : s.q * 0.9), h = 8.2 * S, lean: [number, number] = [R.range(-1.3, 1.3) * S, R.range(-1.3, 1.3) * S], puffs: Puff[] = [], hung: [V3, number, number][] = [], top = trunk(g, R, [t.x, t.y - 0.1, t.z], h, 0.74 * S, { col: tone(BARK, R.range(0.9, 1.03)), dark: DARK, lean, roots: far ? 0 : s.tier ? 6 : 3, ground: s.ground, top: 0.5 });
  const m = 5; for (let i = 0; i < m; i++) { const a = (i / m) * TAU + R.range(-0.3, 0.3) + t.yaw, d = R.range(2.9, 4.2) * S, e: V3 = [top[0] + Math.sin(a) * d, top[1] + R.range(0.5, 1.9) * S, top[2] + Math.cos(a) * d], f = R.range(0.72, 0.95), b: V3 = [t.x + lean[0] * f * f, t.y + h * f, t.z + lean[1] * f * f], r = R.range(2.2, 2.9) * S; puffs.push({ c: [e[0], e[1] + r * 0.3, e[2]], r: [r, r * 0.58, r] }); g.mat('bark', 0.9).tube([b, [lerp(b[0], e[0], 0.45), lerp(b[1], e[1], 0.3), lerp(b[2], e[2], 0.45)], e], [0.36 * S, 0.24 * S, 0.09 * S], 7, { col: (i, j) => mixHex(tone(BARK, 0.95 - 0.06 * i), DARK, j % 3 === 0 ? 0.45 : 0.12) }); if (i < 3 - (t.n % 2)) hung.push([[lerp(b[0], e[0], 0.82), e[1] - 0.15 * S, lerp(b[2], e[2], 0.82)], R.range(2.2, 3.5) * S, R.range(0.46, 0.78) * S]); }
  if (far) { let x = 0, y = 0, z = 0; for (const p of puffs) { x += p.c[0] / m; y += p.c[1] / m; z += p.c[2] / m; } puffs.length = 0; puffs.push({ c: [x, y, z], r: [5.6 * S, 1.7 * S, 5.6 * S] }); }
  puffs.push({ c: [top[0], top[1] + 2.3 * S, top[2]], r: [(far ? 3.6 : 2.9) * S, 1.7 * S, (far ? 3.6 : 2.9) * S] }); s.put(g); return { puffs, hung };
}
const LEAVES_NEAR = { ...LEAF, size: 0.95, n: 44, tiles: ['leafB', 'leafA', 'bush'] as ('leafA' | 'leafB' | 'bush')[] };

// ── the gate ──
function gate(s: Stuff, k: Kit, far: boolean) {
  const G = GATE, t = k.sites('gate')[0], R = new Rng(44), g = new Skin(), n = far ? 20 : 30, P = (a: number, r: number, z: number): V3 => at({ x: t.x, y: G.y, z: t.z, yaw: G.yaw }, Math.cos(a) * r, Math.sin(a) * r, z);
  const block = (a0: number, a1: number, r0: number, r1: number, z: number, hex: number, b: number) => hexa(g, [P(a0, r0, -z), P(a1, r0, -z), P(a1, r0, z), P(a0, r0, z), P(a0, r1, -z), P(a1, r1, -z), P(a1, r1, z), P(a0, r1, z)], s.tier ? b : 0, hex, { dark: 0.8 });
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU - 0.05, b = ((i + 1) / n) * TAU - 0.05, mid = (a + b) / 2; if (G.y + Math.sin(mid) * G.R < -3.2) continue; const big = i % 2, out = far ? G.R : G.R + (big ? 0.12 : -0.06) + R.range(-0.05, 0.05), gone = !far && (i === 5 || i === 6 || i === 11), hex = mixHex(tone(STONE, R.range(0.86, 1.08)), i % 3 ? 0xb4aac6 : 0xe4dccf, R.range(0.1, 0.5)); block(a + 0.004, b - 0.004, far ? G.r : G.r + 0.34, gone ? out - R.range(0.35, 0.6) : out, G.t * (big ? 1.02 : 0.95), hex, 0.07); if (!far) block(a + 0.003, b - 0.003, G.r, G.r + 0.36, G.t * 0.78, tone(mixHex(STONE, 0xf4f0fa, 0.5), R.range(0.94, 1.04)), 0.045); }
  for (const e of [-1, 1]) { const q = (y0: number, y1: number, w: number, d: number, hex: number) => { const c = (sx: number, y: number, sz: number) => at({ x: t.x, y: 0, z: t.z, yaw: G.yaw }, e * 5.4 + sx * w, y, sz * d); hexa(g, [c(-1, y0, -1), c(1, y0, -1), c(1, y0, 1), c(-1, y0, 1), c(-1, y1, -1), c(1, y1, -1), c(1, y1, 1), c(-1, y1, 1)], s.tier ? 0.1 : 0, hex, { dark: 0.85 }); }; q(-3.6, -0.5, 1.5, 1.5, tone(STONE, 0.8)); if (!far) q(-0.5, 0.55, 1.2, 1.18, tone(STONE, 0.92)); }
  // moons along the face, thin at the foot and full at the top; they shine at night
  if (!far && s.tier) for (const z of [-1, 1]) for (let i = 0; i < 9; i++) { const a = -0.28 + (i / 8) * (Math.PI + 0.56), ph = 1 - Math.abs(i - 4) / 4.6, o = P(a, 5.36, z * (G.t + 0.035)), rt = P(a, 5.36, 0), x: V3 = [(P(a, 6.36, 0)[0] - rt[0]) * 1, P(a, 6.36, 0)[1] - rt[1], P(a, 6.36, 0)[2] - rt[2]], nn: V3 = [(o[0] - rt[0]) / (G.t + 0.035), 0, (o[2] - rt[2]) / (G.t + 0.035)], u: V3 = [x[1] * nn[2] - x[2] * nn[1], x[2] * nn[0] - x[0] * nn[2], x[0] * nn[1] - x[1] * nn[0]]; moon(g, o, i < 4 ? [-u[0], -u[1], -u[2]] : u, x, nn, 0.3, ph, 0.42); }
  s.stones(g, 0.62);
  if (far || !s.tier) return;
  // it is old: threads of silk, moss and a few vines hang from it
  for (const [a, l] of [[1.1, 1.3], [1.45, 2.1], [1.9, 1.5]] as const) { const p = P(a, 4.72, -0.35), q = P(a + 0.14, 4.72, 0.35); s.draw('vines', { a: p, b: q, len: l, n: 5, k: a > 1.4 && a < 1.5 ? 'leaf' : 'moss', flower: 0xd8c8f4, seed: Math.round(a * 10) }); }
}
/** A carved moon on a face: middle, right, up and out of the face, radius, how full (0..1). */
function moon(g: Skin, o: V3, x: V3, y: V3, n: V3, r: number, full: number, glow: number, hex = 0xf6f0ff) {
  const m = few(10, 6), id: number[][] = []; for (let i = 0; i <= m; i++) { const a = (i / m) * Math.PI - Math.PI / 2, h = Math.sin(a) * r, w = Math.cos(a) * r, p = (q: number, e: number) => g.v([o[0] + x[0] * q + y[0] * h + n[0] * e, o[1] + x[1] * q + y[1] * h + n[1] * e, o[2] + x[2] * q + y[2] * h + n[2] * e], n, hex, glow); id.push([p(w * (1 - 2 * full), 0), p(w * (1 - full), 0.03), p(w, 0)]); } for (let i = 0; i < m; i++) for (const q of [0, 1]) { const a = id[i][q], b = id[i][q + 1], c = id[i + 1][q + 1], d = id[i + 1][q]; g.f(a, b, c, d); g.f(a, d, c, b); }
}

// ── on the water ──
function* pads(s: Stuff, k: Kit, fl: Skin) {
  const g = new Skin(), R = new Rng(9), hi = s.tier > 1, n = hi ? 24 : s.tier ? 16 : 9; let count = 0;
  for (const l of k.sites('leaf')) {
    const r = l.s, cut = l.yaw, all: [number, number, number][] = [[0, 0.02, 0], [0.45, 0.0, 0], [0.88, 0.02, 0.1], [0.985, 0.1, 0.35], [1.0, 0.3, 0.9], [0.975, 0.32, 1], [0.93, 0.02, 1.4], [0, -0.16, 1.6]], rows = s.tier ? all : all.filter((_, i) => i < 7 && i % 2 < 1), hex = mixHex(0x86bd9c, l.n ? 0xb7c77e : 0x74aca8, R.range(0.1, 0.6)), id: number[][] = [], h = 1 + 0.5 * R.next();
    for (const [w, y, c] of rows) { const row: number[] = []; for (let j = 0; j <= n; j++) { const a = (j / n) * TAU, nt = Math.abs(((a - cut) % TAU + TAU + Math.PI) % TAU - Math.PI), d = w * r * (1 + 0.025 * Math.sin(a * 5 + l.x) - 0.2 * smooth(0.16, 0.02, nt) * w), ru = y * (y > 0.08 ? h * (0.75 + 0.25 * Math.sin(a * 9 + l.z)) * smooth(0.03, 0.25, nt) : 1); const up = c < 0.5; row.push(g.v([l.x + Math.cos(a) * d, l.y + ru, l.z + Math.sin(a) * d], up ? [0, 1, 0] : c < 1 ? [-Math.cos(a) * 0.8, 0.6, -Math.sin(a) * 0.8] : c < 1.5 ? [Math.cos(a), -0.1, Math.sin(a)] : [Math.cos(a) * 0.3, -1, Math.sin(a) * 0.3], c >= 1 ? mixHex(0x8a4468, 0x5a3050, R.range(0, 0.4)) : mixHex(tone(hex, 0.86 + 0.2 * w), 0xc48ab0, c * 0.7))); g.x('lf', l.x, l.z, r, l.n ? 1 + l.n * 0.1 : 0); } id.push(row); }
    for (let i = 0; i < id.length - 1; i++) for (let j = 0; j < n; j++) g.f(id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1]);
    if (R.chance(l.n ? 0.8 : 0.45)) { const a = R.range(0, TAU), d = r + 0.42; lotus(fl, R, l.x + Math.cos(a) * d, LEAF_Y - 0.1, l.z + Math.sin(a) * d, R.range(0.42, 0.72), hi); } if (++count % 8 === 0) yield;
  }
  show(k, g.build(), pad(), 0, true);
}
/** A flower of the lagoon, as big as a bucket. It shines at night. */
function lotus(g: Skin, R: Rng, x: number, y: number, z: number, r: number, hi: boolean) { const c = R.pick([0xe9dcfa, 0xfbe9f0, 0xcfd8fb]); for (const [n, el, L] of hi ? [[9, 0.3, 1], [8, 0.75, 0.86], [6, 1.15, 0.66]] as const : [[5, 0.5, 1]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + el * 3, ca = Math.cos(a), sa = Math.sin(a), l = r * L * R.range(0.92, 1.08); sheet(g, (u, v) => { const w = (u - 0.5) * 0.56 * l * Math.sin(Math.PI * Math.min(0.97, 0.16 + v * 0.84)) ** 0.8, e = el + v * 0.35, d = 0.07 * r + Math.cos(e) * l * v, h = Math.sin(e) * l * v + Math.abs(u - 0.5) * 0.2 * l; return [x + ca * d - sa * w, y + h, z + sa * d + ca * w]; }, hi ? 2 : 1, hi ? 3 : 1, R, { glow: 0.55, w: 0.3, h: 0.3, col: (_u, v) => mixHex(mixHex(c, 0xa45aa8, smooth(0.5, 0, v) * 0.75), 0xffffff, v * 0.2) }); } }

// ── lamps, stones, the weaver, the old wing ──
/** The lamp itself hangs this high above the foot. */
const LAMP_H = 2.35;
const lampAt = (s: Site): V3 => at(s, 0, LAMP_H, -0.78);
function lamps(s: Stuff, k: Kit, H: Halos, sk: Skin) {
  const g = new Sculpt(s.tier ? s.q : 0.34), st = new Skin(), R = new Rng(5);
  for (const l of k.sites('lamp')) {
    const p = (x: number, y: number, z: number) => at(l, x, y, z), c = mixHex(WOOD, BARK, R.range(0, 0.5)), w = R.range(-0.1, 0.1); g.mat('bark', 1.4).tube([p(0, -0.4, 0.05), p(w, 1, 0.1), p(w * 1.4, 2.2, 0.14), p(w, 3, -0.02), p(0, 3.32, -0.4), p(0, 3.18, -0.78), p(0.02, 2.98, -0.84)], [0.17, 0.13, 0.11, 0.095, 0.075, 0.05, 0.03], 9, { col: (i, j) => mixHex(tone(c, 0.95 - i * 0.02), DARK, j % 3 === 0 ? 0.5 : 0.1) });
    if (s.tier) for (const [y, a] of [[0.9, 0.5], [2.1, 2.4]] as const) g.mat('bark', 1.6).color(c).tube([p(w, y, 0.1), p(w + Math.sin(a) * 0.22, y + 0.16, 0.1 + Math.cos(a) * 0.22)], [0.05, 0.02], 6);
    // the lamp: silk over ribs, a little house for a light
    const [x, y, z] = lampAt(l); g.mat('wood', 2).color(0x6a5360); if (s.tier) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.tube([0, 1, 2, 3, 4].map((q): V3 => { const v = q / 4, r = 0.06 + 0.32 * Math.sin(Math.PI * (0.06 + v * 0.88)) ** 0.7; return [x + Math.cos(a) * r, y + 0.5 - v * 0.92, z + Math.sin(a) * r]; }), [0.014], 4); } g.turnAt(x, y - 0.5, z, [[0, 0], [0.12, 0.02], [0.13, 0.08], [0, 0.1]], 10).turnAt(x, y + 0.44, z, [[0.14, 0], [0.15, 0.05], [0.05, 0.14], [0, 0.2]], 10).tube([[x, y + 0.6, z], p(0.02, 2.98, -0.84)], [0.012], 4); if (s.tier) g.mat('thatch', 4).color(0xcbb8dc).tube([[x, y - 0.48, z], [x + 0.02, y - 0.78, z]], [0.03, 0.012], 5);
    sheet(sk, (u, v) => { const r = 0.05 + 0.315 * Math.sin(Math.PI * (0.06 + v * 0.88)) ** 0.7 * (1 - 0.06 * Math.abs(Math.sin(u * 3 * TAU))); return [x + Math.cos(u * TAU) * r, y + 0.5 - v * 0.92, z + Math.sin(u * TAU) * r]; }, s.tier > 1 ? 18 : 12, 6, R, { glow: 0.12, w: 2, h: 1 });
    // its foot: a round stone with its moon
    const n = s.tier ? 11 : 5; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, q = (e: number, r: number, h: number) => at(l, Math.sin(e) * r, h, Math.cos(e) * r), r = 0.62 + R.range(-0.03, 0.05), h = 0.34 + R.range(-0.03, 0.03); hexa(st, [q(a, 0.14, -0.3), q(b, 0.14, -0.3), q(b, r, -0.3), q(a, r, -0.3), q(a, 0.14, h), q(b, 0.14, h), q(b, r * 0.93, h - 0.03), q(a, r * 0.93, h - 0.03)], s.tier ? 0.03 : 0, tone(STONE, R.range(0.84, 1.04)), { skip: 'b' }); }
    const u: V3 = [Math.cos(l.yaw), 0, -Math.sin(l.yaw)], ph = (l.n + 1) / 5; for (const e of s.tier ? [-1, 1] : [1]) { const f: V3 = [Math.sin(l.yaw) * e, 0, Math.cos(l.yaw) * e], o = at(l, 0, 0.98, e * 0.16 + 0.1); g.mat('stone', 1.5).color(tone(STONE, 0.72)).push(l.x, 0, l.z, l.yaw).loft([{ y: l.y + 0.3, x: 0.36, z: 0.12, e: 4 }, { y: l.y + 1.25, x: 0.34, z: 0.1, e: 4, cz: 0 }, { y: l.y + 1.42, x: 0.18, z: 0.08, e: 3 }, { y: l.y + 1.46, x: 0 }], 12, { warp: (v) => { v[2] += 0.1; } }).pop(); moon(st, [o[0], o[1] - 0.06, o[2]], [u[0] * e, 0, u[2] * e], [0, 1, 0], f, 0.22, ph, 0.75); }
    const key = slot(`moth/lamp${l.n}`), G: V3 = [x, y, z]; H.add(G, 1.4, 0xffd9a0, { key, k: 1.15, night: false }).add(G, 5.2, 0xb9a0ff, { key, k: 0.36, night: false }).add([l.x, l.y + 0.12, l.z], 4.6, 0xffcf98, { key, k: 0.55, flat: true, kind: 1, night: false });
  }
  const m = k.sites('moons')[0], q = (x: number, y: number, z: number) => at(m, x, y, z), face: V3 = [-Math.sin(m.yaw), 0, -Math.cos(m.yaw)], rt: V3 = [-Math.cos(m.yaw), 0, Math.sin(m.yaw)]; g.push(m.x, m.y - 0.35, m.z, m.yaw, 0.07, 0.02).mat('stone', 0.9).loft([{ y: 0, x: 1.85, z: 0.34, e: 5 }, { y: 1.1, x: 1.78, z: 0.28, e: 5 }, { y: 1.8, x: 1.62, z: 0.24, e: 4 }, { y: 2.15, x: 1.2, z: 0.2, e: 3 }, { y: 2.3, x: 0.5, z: 0.14 }, { y: 2.33, x: 0, z: 0 }], 40, { shape: (a, i) => 1 + 0.03 * Math.sin(a * 7 + i) + 0.02 * Math.sin(a * 13), paint: (p) => mixHex(mixHex(STONE, 0x9a90ac, 0.4 + 0.4 * Math.sin(p[0] * 3 + p[1] * 5)), 0x6f8f78, smooth(0.9, 0.1, p[1]) * 0.7) }).pop();
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.56, y = 1.38 + 0.2 * Math.cos(a * 1.1); moon(st, q(-a * 1.02, y, -0.33 + y * 0.055), rt, [0, 1, 0], face, 0.215, (i + 1) / 5, 0.8); } for (let l = 0; l < 3; l++) for (let x = -1.2 + l * 0.2; x < 1.15 - l * 0.15; ) { const w = R.range(0.06, 0.18), p = q(x + w / 2, 0.86 - l * 0.2, -0.345 + 0.05 * (0.86 - l * 0.2)); g.mat('plain').color(0x6d6480).push(p[0], p[1], p[2], m.yaw).box(0, 0, 0, w, 0.07, 0.03, 0.006).pop(); x += w + R.range(0.04, 0.08); }
  sign(st, q(0, 1.9, -0.25), rt, [0, 1, 0], face, 0.3, 3, 0xf0e8ff, 0.5);
  s.put(g); s.stones(st, 0.5);
}
function loom(s: Stuff, k: Kit, sk: Skin) {
  const l = k.sites('loom')[0], g = new Sculpt(s.tier ? s.q : 0.34), R = new Rng(61), p = (x: number, y: number, z: number) => at(l, x, y, z), c = mixHex(WOOD, BARK, 0.3), bar = (a: V3, b: V3, r: number) => g.mat('bark', 1.2).tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + R.range(-0.04, 0.04), (a[2] + b[2]) / 2 + R.range(-0.03, 0.03)], b], [r, r * 0.94, r * 0.86], 8, { col: (i, j) => mixHex(tone(c, 0.92 + 0.05 * i), DARK, j % 3 === 0 ? 0.4 : 0.08) });
  for (const e of [-1, 1]) { bar(p(e * 2.1, -0.5, 0.1), p(e * 1.98, 3.15, -0.05), 0.14); bar(p(e * 2.2, -0.4, 1.3), p(e * 2, 2.1, 0), 0.09); bar(p(e * 2.1, 0.12, -0.5), p(e * 2.1, 0.2, 1.2), 0.1); } bar(p(-2.45, 2.92, -0.02), p(2.4, 2.98, -0.02), 0.13); bar(p(-2.3, 0.55, 0.02), p(2.3, 0.5, 0.02), 0.12); bar(p(-2.2, 1.56, -0.16), p(2.25, 1.64, -0.16), 0.045);
  for (let i = 0; i < 4; i++) g.mat('thatch', 3).color(0xcbbfae).push(...p(i < 2 ? -1.98 : 1.98, i % 2 ? 2.94 : 0.54, 0), l.yaw).turn([[0.15, -0.09], [0.185, -0.05], [0.185, 0.05], [0.15, 0.09]], 9).pop();
  // the finished half with its pattern of wings; above it the bare threads
  const pat = (u: number, v: number) => { const a = Math.abs(((u * 4) % 1) - 0.5) * 2, b = v * 3.2 - Math.floor(v * 3.2), w = Math.abs(b - 0.25 - a * 0.5) < 0.12 || Math.abs(b - 0.62 - a * 0.28) < 0.07; return v < 0.06 || v > 0.93 ? 0x8d79b8 : w ? 0x9a86c6 : Math.hypot(a - 0.5, (b - 0.45) * 1.4) < 0.14 ? 0x5c98a4 : 0xf0e9f4; };
  sheet(sk, (u, v) => p(-1.84 + u * 3.68, 0.56 + v * 1.16, -0.07 + 0.03 * Math.sin(u * 9 + v * 4)), s.tier > 1 ? 32 : 16, s.tier > 1 ? 16 : 8, R, { col: pat, glow: 0.15 }); if (s.tier) for (let i = 0; i < (s.tier > 1 ? 44 : 22); i++) { const x = -1.82 + (i / (s.tier > 1 ? 43 : 21)) * 3.64; g.mat('plain').color(i % 7 ? 0xf2eefb : 0xb5a2dc).tube([p(x, 1.7, -0.07), p(x + R.range(-0.01, 0.01), 2.9, -0.06)], [0.008], 3); }
  sheet(sk, (u, v) => p(-1.5 + u * 2.6 + v * 0.3, 0.5 - v * 0.52 + 0.06 * Math.sin(u * 7 + v * 5) * v, 0.1 + v * 0.9 + 0.1 * Math.sin(u * 5)), 12, 8, R, { glow: 0.15, col: (u, v) => pat(u, 1 - v) });
  // spools, shuttles, a comb
  for (const [x, z, r, h] of [[-2.9, 0.5, 0.17, 0xf2ecf8], [-3.15, 0.95, 0.15, 0xb5a2dc], [-2.75, 1.1, 0.16, 0x7fb0b4]] as const) { const o = p(x, 0, z), y = s.ground(o[0], o[2]) + 0.02; g.mat('wood', 2).color(0x8a7068).turnAt(o[0], y, o[2], [[0, 0], [0.19, 0], [0.19, 0.04], [0.05, 0.05], [0.05, 0.36], [0.16, 0.37], [0.16, 0.41], [0, 0.42]], 12); g.mat('thatch', 5).color(h).turnAt(o[0], y + 0.05, o[2], [[r * 0.7, 0], [r, 0.06], [r * 1.04, 0.16], [r, 0.26], [r * 0.6, 0.31]], 14); } { const o = p(0.6, 1.72, -0.16); g.mat('wood', 2).color(0x6f5560).push(...o, l.yaw, 0, 0.1).loft([{ y: -0.02, x: 0.26, z: 0.045, e: 1.6 }, { y: 0.02, x: 0.25, z: 0.04, e: 1.6 }], 14).pop(); }
  s.put(g);
}
/** The wing in the sand, and a stone on it. */
function oldWing(s: Stuff, k: Kit, sk: Skin) {
  const w = k.sites('oldwing')[0], R = new Rng(17), g = new Sculpt(s.tier ? s.q : 0.34), P = (u: number, v: number, e = 0.06): V3 => { const a = -0.5 + u * 1.15, r = v * (8.6 - 3.1 * Math.max(0, u) ** 1.5) * (1 + 0.03 * Math.sin(u * 33)), p = at(w, Math.sin(a) * r - 1.5, 0, -Math.cos(a) * r + 4.1); return [p[0], s.ground(p[0], p[2]) + e + 0.16 * Math.sin(u * 8 + v * 5) * v * (1 - v) + 0.34 * smooth(0.75, 1, v) * (0.5 + 0.5 * Math.sin(u * 13)) * (u < 0.75 ? 1 : 0.2), p[2]]; };
  sheet(sk, P, s.tier > 1 ? 30 : 16, s.tier > 1 ? 18 : 10, R, { holes: 0.44, glow: 0.35, w: 6, h: 8, col: (u, v) => { const e = Math.hypot((u - 0.42) * 2.6, (v - 0.55) * 4.4); return e < 0.28 ? 0x3c5a66 : e < 0.5 ? 0xcbb583 : e < 0.66 ? 0x6b5a78 : v > 0.93 ? 0x8d7f99 : Math.abs(v - 0.74 - 0.03 * Math.sin(u * 20)) < 0.035 ? 0x9a8aa4 : mixHex(0xcfc4d2, 0x8f8094, smooth(0.35, 0.02, v)); } });
  for (let i = 0; i < 9; i++) { const u = (i + 0.2) / 9, L: V3[] = []; for (let q = 0; q <= 8; q++) L.push(P(u + 0.03 * Math.sin(q), (q / 8) * (i % 3 === 1 ? 0.8 : 0.97), 0.085)); g.mat('bark', 2).color(mixHex(0x8a7a90, 0xb8a8b4, R.next())).tube(L, [0.085, 0.07, 0.06, 0.05, 0.04, 0.03, 0.024, 0.016, 0.01], 5); } s.put(g);
  const st = new Sculpt(s.tier ? s.q : 0.34); const x = w.x + 0.6, z = w.z + 1.2; st.mat('plain').color(tone(k.isl.pal.rock, 1.05)).ball(x, s.ground(x, z) + 0.28, z, 0.62, 0.44, 0.5, 14, { shape: (a, i) => 1 + 0.07 * Math.sin(a * 3 + i) }); s.stones(st, 0.3);
}
/** The cradle that is not needed any more, the high cradle with its steps, and the curtains on the northern path. */
function cradles(s: Stuff, k: Kit, sk: Skin) {
  const c = k.sites('cradle')[0], R = new Rng(83), L = CRADLE.len, r = CRADLE.r, nu = s.tier > 1 ? 24 : 14, nv = s.tier > 1 ? 16 : 10, body = (out: number) => (u: number, v: number): V3 => { const a = u * TAU, tear = smooth(0.3, 0, v) * (0.5 + 0.5 * Math.sin(a * 5) * Math.sin(a * 3 + 1)), z = -L * 0.9 + tear * 1.3 + v * L * 2.05 * (1 - tear * 0.25), w = (r + out) * Math.sin(Math.PI * Math.min(0.995, 0.3 + v * 0.7)) ** 0.62 * (1 + 0.04 * Math.sin(a * 3 + v * 6) + 0.1 * smooth(0.25, 0, v)), y = 1.28 - Math.cos(a) * w * 1.02, p = at(c, Math.sin(a) * w, 0, z), gy = s.ground(p[0], p[2]); return [p[0], Math.max(c.y + y, gy - 0.1 + 0.16 * Math.abs(Math.sin(a))), p[2]]; };
  sheet(sk, body(0), nu, nv, R, { glow: 0.45, w: r * TAU, h: L * 2, col: (u, v) => mixHex(0xf0e9f2, 0xbfaec8, 0.5 * smooth(0.12, 0, v) + 0.25 * (0.5 + 0.5 * Math.sin(v * 30 + u * 6))) }); sheet(sk, body(-0.16), nu, nv, R, { glow: 0.8, w: r * TAU, h: L * 2, flip: true, col: () => 0xf7eef4 });
  for (let i = 0; i < 12; i++) { const a = R.range(0, TAU), d = r + R.range(0.4, 2), p = at(c, Math.sin(a) * d, 0, Math.cos(a) * d * 1.9), q = at(c, Math.sin(a) * r * 0.8, 1.6 + R.range(0, 0.9), Math.cos(a) * d * 1.1); for (let w = 0; w < 3; w++) { const e = w * 0.22 - 0.2, c0 = Math.cos(a), s0 = Math.sin(a); sheet(sk, (u, v) => [lerp(q[0], p[0] + c0 * e, v) + c0 * (u - 0.5) * (0.05 + 0.1 * (1 - v)), lerp(q[1], s.ground(p[0], p[2]) - 0.02, v ** 0.75), lerp(q[2], p[2] - s0 * e, v) - s0 * (u - 0.5) * (0.05 + 0.1 * (1 - v))], 1, 5, R, { glow: 0.3, w: 0.2, h: 3 }); } }
  const t = k.sites('tree')[0], top = TREE.y + TREE.h; for (const q of k.sites('step')) {
    const last = q.n === 2, hl = last ? 3.1 : 2.95, a = at(q, -hl, last ? 0.9 : -0.35, 0), b = at(q, hl, last ? 0.75 : -0.35, 0), rr = last ? 1.55 : 1.3; if (!last) cocoon(sk, [a[0], a[1] - 0.5, a[2]], [b[0], b[1] - 0.5, b[2]], rr, R, { glow: 0.7, rows: s.tier > 1 ? 16 : 10, seg: s.tier > 1 ? 18 : 12, fat: 1 });
    else for (const e of [0, 0.14]) sheet(sk, (u, v) => { const x = -1 + 2 * u, w = (1 - Math.abs(x) ** 2.6) ** 0.5, f = (v - 0.5) * 2, y = -0.12 + 0.95 * Math.abs(f) ** 2.4 * (f > 0 ? 1 : 0.35) * w + 0.9 * (1 - w) + 0.05 * Math.sin(u * 20 + v * 9); return at(q, x * hl, y - e, f * (rr + 0.3 + e) * w); }, s.tier > 1 ? 22 : 12, s.tier > 1 ? 12 : 8, R, { glow: 0.6, w: 6, h: 4, flip: !!e, col: () => (e ? 0xd6c8e0 : 0xf7f0f6) });
    for (const e of [a, b]) { const u: V3 = [lerp(e[0], t.x, 0.45), top - 0.4 - q.n * 0.5, lerp(e[2], t.z, 0.45)]; for (let i = 0; i < 4; i++) { const ph = i * 2.1 + q.n, sp = i % 2; sheet(sk, (x, v) => { const w = (x - 0.5) * (0.075 + 0.7 * (1 - v) ** 5 + 0.25 * smooth(0.93, 1, v)), sw = Math.sin(v * Math.PI), c = 0.11 * sw; return [lerp(e[0], u[0], v) + (sp ? w : 0) + c * Math.sin(v * 11 + ph), lerp(e[1] - (last ? 0 : 0.5), u[1], v) - sw * (0.25 + 0.22 * i), lerp(e[2], u[2], v) + (sp ? 0 : w) + c * Math.cos(v * 11 + ph)]; }, 1, 12, R, { glow: 0.3, w: 0.2, h: 8 }); } } }
  // curtains between the northern trees: one goes through them
  for (const v of k.sites('veil')) { const W = v.s, H = 3.9; for (let q = 0; q < 3; q++) { const x0 = (q - 1) * W * 0.34; sheet(sk, (u, h) => at(v, x0 + (u - 0.5) * W * 0.4 + 0.1 * Math.sin(h * 5), H - 0.5 * Math.abs(x0 + (u - 0.5) * W * 0.4) ** 1.3 * 0.25 - h * (H - 0.35 - 0.5 * Math.abs(Math.sin(u * 7 + q))), 0.16 * Math.sin(u * 11 + q * 2) + (q - 1) * 0.25), 9, 9, R, { holes: 0.34 + 0.12 * (q % 2), swing: (_u, h) => h * h * 0.85, glow: 0.45, w: W * 0.45, h: 4 }); } sheet(sk, (u, h) => at(v, (u - 0.5) * W * 1.25, H + 0.35 + Math.abs(u - 0.5) ** 2 * 5 - h * 0.35 - 0.14 * Math.sin(u * 17), 0), 14, 1, R, { glow: 0.3, w: W, h: 0.5 }); }
}

// ── the great one ──
function greatMoth(s: Stuff, k: Kit) {
  const L: THREE.BufferGeometry[] = [], part = (f: (g: Sculpt) => void, id: number, mw?: (x: number, y: number, z: number) => number[]) => { const g = new Sculpt(s.tier ? s.q : 0.34); f(g); const b = g.build(); tag(b, 'mw', 4, mw ?? (() => [0, 0, id, 0])); L.push(b); }, hi = s.tier > 1;
  for (const e of [-1, 1]) for (const back of [0, 1]) { // wings: an arc from the shoulder; u runs from the front edge to the hind edge
    const g = new Skin(), nu = hi ? 16 : 9, nv = hi ? 12 : 7, o: V3 = [e * 0.34, 0.16 - 0.06 * back, back * 0.55 - 0.28]; for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const u = j / nu, v = i / nv, a = back ? lerp(0.1, -1.52, u) : lerp(0.74, -0.34, u), R = back ? 2.95 * (1 - 0.28 * (u - 0.35) ** 2 - 0.1 * Math.sin(u * 9)) * (1 + 0.22 * smooth(0.62, 0.78, u) * smooth(0.95, 0.8, u)) : 4.75 - 1.75 * u ** 0.85 - 0.5 * smooth(0.12, 0, u), r = v * R, x = Math.cos(a) * r, z = -Math.sin(a) * r; g.v([o[0] + e * x, o[1] + 0.10 * Math.sin(v * 2.6) - 0.05 * back, o[2] + z], [0, 1, 0], mixHex(0x8a7c94, 0xd8ccd0, v), 0.02, u, v); g.x('mw', e, r, 1 + back, v); } const w = nu + 1; for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const q = i * w + j; if (e > 0) g.f(q, q + 1, q + w + 1, q + w); else g.f(q, q + w, q + w + 1, q + 1); } L.push(g.build());
  }
  const fur = (p: V3, _a: number, i: number) => { const b = Math.sin(p[2] * 11) > 0.35 && p[2] > 0.25; return mixHex(b ? 0x6a5870 : 0xe6dad6, 0x9a8aa0, 0.3 * (i % 2)); };
  part((g) => { g.mat('plain').push(0, 0.05, 0, 0, Math.PI / 2, 0).loft([{ y: -1.02, x: 0.02 }, { y: -0.98, x: 0.2, z: 0.18 }, { y: -0.72, x: 0.37, z: 0.34 }, { y: -0.3, x: 0.48, z: 0.45 }, { y: 0.12, x: 0.44, z: 0.42 }, { y: 0.4, x: 0.36, z: 0.35 }, { y: 0.8, x: 0.36, z: 0.34 }, { y: 1.25, x: 0.29, z: 0.28 }, { y: 1.62, x: 0.17, z: 0.17 }, { y: 1.86, x: 0.04 }, { y: 1.9, x: 0 }], 16, { paint: (p, a, i) => { const q: V3 = [p[0], -p[2], p[1]]; return fur(q, a, i); }, shape: (a, i) => 1 + 0.035 * Math.sin(a * 7 + i * 2) }).pop();
    g.color(0xd9cbc8).ball(0, 0.1, -1.12, 0.27, 0.25, 0.24, 12); for (const e of [-1, 1]) { g.color(0x1a1830, 0.25).ball(e * 0.2, 0.13, -1.22, 0.125, 0.14, 0.12, 10).color(0xbfe8ff, 0.9).ball(e * 0.25, 0.19, -1.3, 0.03, 0.03, 0.025, 6); g.color(0x8a7888).tube([[e * 0.05, -0.02, -1.3], [e * 0.06, -0.14, -1.42], [e * 0.03, -0.26, -1.36]], [0.03, 0.025, 0.01], 5); }
    // a ruff of fur
    const R = new Rng(3); for (let i = 0; i < (hi ? 74 : 26); i++) { const a = R.range(-2.1, 2.1), z = R.range(-0.95, -0.15), r = 0.4 + 0.08 * Math.sin(z * 3), l = R.range(0.2, 0.38), x = Math.sin(a) * r, y = 0.08 + Math.cos(a) * r; g.color(mixHex(0xf2e8e2, 0xb8a6b8, R.next() * 0.7)).tube([[x * 0.9, y * 0.9, z], [x * 1.25, y * 1.22 + 0.02, z + l * 0.55], [x * 1.3, y * 1.24, z + l]], [0.075, 0.05, 0.006], 4); } for (let i = 0; i < (hi ? 9 : 4); i++) g.color(0xe8dcd8).tube([[0.05 * Math.sin(i * 2), 0.05, 1.7], [0.2 * Math.sin(i * 2.1), 0.05 + 0.16 * Math.cos(i * 1.7), 2.1]], [0.06, 0.005], 4); }, 0);
  for (const e of [-1, 1]) part((g) => { const P = (q: number): V3 => [e * (0.1 + 0.95 * q ** 1.1), 0.3 + 0.5 * Math.sin(q * 2), -1.28 - 0.85 * q + 0.45 * q * q], M = hi ? 15 : 8; g.mat('plain').color(0xcbb684, 0.15).tube([0, 0.25, 0.5, 0.75, 1].map(P), [0.032, 0.028, 0.022, 0.016, 0.008], 5); for (let i = 1; i < M; i++) { const q = i / M, p = P(q), l = 0.34 * Math.sin(Math.PI * (0.12 + q * 0.84)); for (const f of [-1, 1]) g.tube([p, [p[0] + e * 0.05 + f * 0.1 * l, p[1] - 0.25 * l, p[2] + f * l]], [0.014, 0.003], 3); } }, 3, (x, _y, z) => [e, Math.max(0, -1.2 - z + Math.abs(x) * 0.6), 3, 0]);
  part((g) => { for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -0.62 + i * 0.36; g.mat('plain').color(0xa392a2).tube([[e * 0.2, -0.2, z], [e * 0.5, -0.36, z - 0.16 + i * 0.16], [e * 0.52, -0.72, z - 0.1 + i * 0.22], [e * 0.66, -0.84, z - 0.2 + i * 0.26]], [0.085, 0.06, 0.035, 0.012], 5); } }, 0);
  const all = join(L), o = show(k, all, mothMat(), 0, true, false); return o;
}

// ── light in the air and on the water ──
function night(s: Stuff, k: Kit, H: Halos, puffs: Puff[]) {
  const i = k.isl, R = new Rng(1234), n = [300, 1100, 2600, 3400][s.tier], L = k.sites('lamp'), C = [0xffe2ae, 0xbfe9ff, 0xd9c6ff, 0xa6f4dc]; show(k, quads(n, (q) => { const p = R.pick(puffs), a = R.range(0, TAU), d = Math.sqrt(R.next()), far = q % 5 === 0, sw = R.pick([[GATE.x, GATE.z, 7, 9], [TREE.x, TREE.z, 15, 20], [20, -34, 16, 7], [14, 40, 17, 7], [40, 24, 12, 8], [-36, -34, 16, 6], [44, -24, 11, 7]]), l = L[q % 5], [lx, ly, lz] = lampAt(l); return { iA: [p.c[0] + Math.cos(a) * d * p.r[0], p.c[1] + R.range(-0.9, 0.4) * p.r[1], p.c[2] + Math.sin(a) * d * p.r[2], R.next()], iB: far ? [i.x, i.z, R.range(30, 66), R.range(4, 15)] : [i.x + sw[0] + R.range(-4, 4), i.z + sw[1] + R.range(-4, 4), sw[2] * R.range(0.3, 1.1), sw[3] * R.range(0.5, 1.2)], iC: [...[16, 8, 0].map((b) => ((C[R.int(0, 3)] >> b) & 255) / 255), R.range(0.055, 0.1)], iD: q % 9 === 0 ? [slot(`moth/lamp${l.n}`), lx, ly, lz] : [-1, 0, 0, 0] }; }), swarm(), 9, false, false);
  // the lagoon
  const g = new Skin(), c = s.tier > 1 ? 3 : 5, id = new Map<string, number>(), v = (a: number, b: number) => { const key = a + ',' + b; let q = id.get(key); if (q === undefined) { const x = i.x + a * c, z = i.z + b * c, h = i.height(x, z), e = Math.hypot(a * c - 2, b * c); q = g.v([x, 0.1, z], [0, 1, 0], 0xffffff); g.x('wa', smooth(-0.15, -1.3, h) * smooth(-70, -52, a * c) * smooth(76, 66, e)); id.set(key, q); } return q; }, N = Math.ceil(72 / c);
  for (let b = -N; b < N; b++) for (let a = -N; a < N; a++) { const q = [v(a, b), v(a, b + 1), v(a + 1, b + 1), v(a + 1, b)]; if (q.some((w) => g.X.wa.d[w] > 0)) g.f(...q); } show(k, g.build(), glimmer(), 7, false, false);
  // light through the big cocoons, and the moon in the gate
  const t = k.sites('tree')[0]; for (const [a, d, h, len, r] of BIG) H.add([t.x + Math.sin(a) * d, TREE.y + h - len * 0.55, t.z + Math.cos(a) * d], r * 3.1, 0xb89aff, { k: 0.5 }).add([t.x + Math.sin(a) * d, s.ground(t.x + Math.sin(a) * d, t.z + Math.cos(a) * d) + 0.15, t.z + Math.cos(a) * d], r * 2.6, 0xa890f0, { k: 0.3, flat: true, kind: 1 });
  const m = new Skin(), G = k.sites('gate')[0], W = 36, o = at({ x: G.x, y: GATE.y, z: G.z, yaw: GATE.yaw }, 0, 0, 0); m.v(o, [0, 0, 1], 0xffffff, 1, 0, 0); for (let q = 0; q <= W; q++) { const a = (q / W) * TAU; m.v(at({ x: G.x, y: GATE.y, z: G.z, yaw: GATE.yaw }, Math.cos(a) * 4.74, Math.sin(a) * 4.74, 0), [0, 0, 1], 0xffffff, 1, Math.cos(a), Math.sin(a)); if (q) m.f(0, q, q + 1); } show(k, m.build(), moonglass(), 8, false);
  const key = slot('moth/gate'); H.add(o, 13, 0xc8d8ff, { key, k: 0.24, night: false }).add([o[0], 0.2, o[2]], 15, 0xbfd0ff, { key, k: 0.5, flat: true, kind: 1, night: false });
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
/** Her size: 1 = nine metres from wing tip to wing tip. */
const SIZE = 1.3;
/** Where she is when she has nothing to do but go round a place. */
const round = (out: THREE.Vector3, t: number, x: number, y: number, z: number, R: number, w: number) => out.set(x + Math.cos(t * w) * R, y + Math.sin(t * w * 1.7) * R * 0.13 + Math.sin(t * 0.9) * 0.3, z + Math.sin(t * w) * R * 0.9);
/** Moves the moth, and turns on the lamps. Everything follows from the crew's clock and the memos, so the whole crew sees the same. */
function living(k: Kit): (c: Ctx) => void {
  const N = k.isl.name, M = nearMoth.get(k)!, T = k.sites('tree')[0], G = k.sites('gate')[0], L = k.sites('lamp'), key = L.map((l) => slot(`moth/lamp${l.n}`)), kg = slot('moth/gate'), A = V(), B = V(), C = V(), D = V(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m = new THREE.Matrix4(), e = V(), up = V(); let beat = 0, lastY = 0, lastV = 0, lit = 0; M.matrixAutoUpdate = false; M.scale.setScalar(SIZE);
  const PA = 1.9, perch = V(T.x + Math.sin(PA) * 1.95, TREE.y + 6.6, T.z + Math.cos(PA) * 1.95), out = V(Math.sin(PA), 0, Math.cos(PA)); q0.setFromRotationMatrix(m.makeBasis(V().crossVectors(out, V(0, -1, 0)), out, V(0, -1, 0)));
  const dir = V(-Math.sin(GATE.yaw), 0, -Math.cos(GATE.yaw)), gp = (d: number, y: number, r = 0) => V(G.x + dir.x * d + dir.z * r, y, G.z + dir.z * d - dir.x * r), way = new THREE.CatmullRomCurve3([gp(-20, 7), gp(-9, 4.4), gp(0, 3.7), gp(9, 5), gp(15, 10, 4), gp(8, 13.5, 8), gp(0.3, 10.1)], false, 'centripetal'), seat = gp(0, GATE.y + GATE.R + 1.15);
  const where = (o: THREE.Vector3, t: number, n: number) => { if (n <= 0) return round(o, t, T.x + 6, TREE.y + 11, T.z, 15, 0.34); const l = L[Math.min(5, n) - 1], p = lampAt(l); return round(o, t, p[0], p[1] + 3.6, p[2], 4.6, 0.62); };
  const place = (o: THREE.Vector3, t: number, n: number, from: number, T0: number) => { const dt = t - T0; if (n < 5) { where(o, t, n); where(D, t, from); const u = smooth(0, 6.5, dt); o.lerpVectors(D, o, u); o.y += Math.sin(u * Math.PI) * 2.5; return o; } if (dt < 6) { where(D, t, 4); way.getPoint(0, o); return o.lerpVectors(D, o, smooth(0, 6, dt)); } if (dt < 16) return way.getPoint(Math.min(1, smooth(-0.35, 1, (dt - 6) / 10) * 1.0), o); if (dt < STAY - 2) return o.copy(seat); where(o, t, 0); return o.lerpVectors(seat, o, smooth(STAY - 2, STAY + 8, dt)); };
  return (c) => {
    const t = c.t, T0 = memo[N + '/at'] ?? -999, dt = t - T0, n0 = memo[N + '/n'] ?? 0, done = n0 === 5 && dt > STAY, n = done ? 0 : n0, from = memo[N + '/from'] ?? 0, wake = smooth(0.35, 0.8, c.night), bad = memo[N + '/bad'] ?? -1;
    L.forEach((l) => { let w = l.n < n ? smooth(0, 1.2, l.n === n - 1 ? dt : 9) : 0; if (n === 0 && !done && dt < 3.4 && (l.n < from || l.n === bad)) w = smooth(3.2, 1.2, dt) * (0.55 + 0.45 * Math.sin(dt * 23 + l.n)); if (done) w = smooth(STAY + 6, STAY, dt); ON.value[key[l.n]] = w * smooth(0.15, 0.4, c.night); });
    ON.value[kg] = n0 === 5 ? smooth(7.5, 12, dt) * smooth(STAY + 4, STAY - 3, dt) * smooth(0.15, 0.4, c.night) : 0;
    if (wake <= 0) { M.position.copy(perch); M.quaternion.copy(q0); WG.value.set(0, 0.02, 1, 0.03); M.position.addScaledVector(out, 0.03 * Math.sin(t * 0.9)); } else {
      place(A, t, n, n ? n - 1 : from, T0); if (n0 === 5) place(A, t, 5, 4, T0); place(B, t + 0.25, n0 === 5 ? 5 : n, n ? n - 1 : from, T0); const sit = n0 === 5 ? smooth(15.4, 16.6, dt) * smooth(STAY, STAY - 2, dt) : 0; C.subVectors(B, A); const v = C.length() / 0.25; if (v < 0.4) C.copy(dir).multiplyScalar(-1); C.normalize(); e.set(C.x, C.y * 0.6, C.z).normalize(); up.copy(UP); const turnRate = (C.x * (M.matrix.elements[10]) - C.z * M.matrix.elements[8]); up.addScaledVector(V2.crossVectors(e, UP), clamp(turnRate * 2, -0.5, 0.5)).normalize(); m.lookAt(ZERO, e, up); q1.setFromRotationMatrix(m); if (sit > 0) { m.makeBasis(V2.set(dir.z, 0, -dir.x), E1.copy(dir).multiplyScalar(-0.86).addScaledVector(UP, 0.5).normalize(), E2.crossVectors(V2, E1)); q2.setFromRotationMatrix(m); q1.slerp(q2, sit); }
      const fl = lerp(5.2 + clamp(C.y, -0.4, 1) * 4, 1.1, sit); beat += c.dt * fl; M.position.lerpVectors(perch, A, smooth(0, 0.9, wake)); M.position.y += Math.sin(beat - 1.1) * 0.22 * (1 - sit); M.quaternion.slerp(q1, wake < 1 ? 1 : 1 - Math.exp(-c.dt * 5)); if (wake < 1) M.quaternion.slerpQuaternions(q0, q1, wake); WG.value.set(beat, lerp(0.62, 0.12, sit), (1 - wake) * (1 - wake), wake * (0.75 + 0.6 * Math.max(sit, n / 5)) + 0.03);
    }
    lit += (Number(wake > 0.5) - lit) * 0.1; M.updateMatrix(); M.matrixWorldNeedsUpdate = true;
    // whoever lands on a springy leaf makes it quiver
    const vy = (c.cam.y - lastY) / Math.max(c.dt, 0.001); if (vy > 4 && lastV < 1 && c.cam.y < 4) { const x = c.cam.x - k.isl.x, z = c.cam.z - k.isl.z; if (LEAVES.some((l) => l.p && Math.hypot(l.x - x, l.z - z) < l.r)) HOP.value.set(c.cam.x, c.cam.z, c.t); } lastY = c.cam.y; lastV = vy;
  };
}
const V2 = V(), E1 = V(), E2 = V(), ZERO = V(), q2 = new THREE.Quaternion(), nearMoth = new WeakMap<Kit, THREE.Mesh>();

export const MOTHWING_ART: IsleArt = {
  far(k) {
    const s = new Stuff(k); for (const _ of s.all('far')); const g = new Sculpt(0.5), R = new Rng(8), T = k.sites('tree')[0], P = mother(s, T, true), egg = (x: number, y: number, z: number, h: number, r: number) => g.mat('plain').color(0xe6dcec, 0.28).ball(x, y - h * 0.5, z, r * 0.9, h * 0.44, r * 0.9, 9); for (const [a, d, h, l, r] of BIG) egg(T.x + Math.sin(a) * d, TREE.y + h, T.z + Math.cos(a) * d, l, r);
    for (const t of k.sites('silktree')) { const q = silkTree(s, t, true); P.push(...q.puffs); for (const [p, l, r] of q.hung) egg(p[0], p[1], p[2], l, r); } const near = { ...LEAVES_NEAR, far: true }; crown(s, R, P.slice(0, 9), near); for (let i = 9; i < P.length; i += 2) crown(s, R, P.slice(i, i + 2), near); gate(s, k, true); s.put(g); for (const _ of s.done());
  },
  *near(k) {
    const s = stuff(k), H = new Halos(), sk = new Skin(), R = new Rng(55); yield* (s.tier ? s.all() : pieces(s, k, { junk: (p) => { if (p.k === 'bedroll' || p.k === 'chair') s.draw('junk', p); }, life: (p) => { if (p.k !== 'frog') s.draw('life', { ...p, n: Math.ceil((p.n ?? 4) / 3) }); } })); const T = k.sites('tree')[0], P = mother(s, T, false), home = [...P]; yield; crown(s, R, P, { ...LEAVES_NEAR, size: 1.25, n: 34 }); yield;
    for (const [a, d, h, l, r] of BIG) { const x = T.x + Math.sin(a) * d, z = T.z + Math.cos(a) * d; cocoon(sk, [x, TREE.y + h + 0.6, z], [x + 0.2, TREE.y + h - l, z - 0.1], r, R, { glow: 1, swing: 0.5, seg: s.tier > 1 ? 20 : 12, rows: s.tier > 1 ? 18 : 11 }); } yield;
    for (const t of k.sites('silktree')) { const q = silkTree(s, t, false); home.push(...q.puffs); crown(s, R, q.puffs, s.tier ? LEAVES_NEAR : { ...LEAVES_NEAR, size: 1.1, n: 32 }); for (const [p, l, r] of q.hung) cocoon(sk, [p[0], p[1] + 0.3, p[2]], [p[0], p[1] - l, p[2]], r, R, { glow: 0.9, swing: 0.9, seg: s.tier > 1 ? 14 : 10, rows: s.tier > 1 ? 13 : 9 }); yield; }
    gate(s, k, false); yield; yield* pads(s, k, sk); yield; lamps(s, k, H, sk); yield; loom(s, k, sk); yield; oldWing(s, k, sk); yield; cradles(s, k, sk); yield; show(k, sk.build(), silk(), 0, true); yield; night(s, k, H, home); yield; H.show(k); nearMoth.set(k, greatMoth(s, k)); yield; yield* s.done();
  },
  live(k) { const a = lively(k), b = living(k); return (c) => { a(c); b(c); }; },
};
