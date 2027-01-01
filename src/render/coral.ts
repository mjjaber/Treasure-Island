import type * as THREE from 'three';
import { Rng } from '../core/rng';
import { lerp, sat, smooth, TAU } from '../core/math';
import { add, jitter, norm, Shape, skin, V } from './shape';
import { CLS, LACE, PAT } from './reefmat';

/**
 * Models of everything that grows on the reef, in metres, standing on y = 0. Built once from fixed seeds.
 * Near models are rich; the five `far` models stand in for them beyond about 16 m (and everywhere at the lowest quality).
 */
export type Species = 'stag' | 'table' | 'brain' | 'fan' | 'tube' | 'soft' | 'anemone' | 'leather' | 'lettuce' | 'clam' | 'whip' | 'plume' | 'button' | 'weed' | 'starry' | 'shelly';
export type FarShape = 'fBush' | 'fPlate' | 'fDome' | 'fTube' | 'fFan';
const R = (seed: number) => new Rng(seed);
const POLYP = 12; // the `coral` surface texture

// ---------------------------------------------------------------- near models
/** Staghorn: a thicket of antlers with pale tips. */
function stag(s: Shape, lod = 0) {
  const r = R(lod ? 12 : 11), top = 0.95; s.paint(1, PAT.polyp);
  const arm = (p: V, d: V, L: number, w: number, n: number) => {
    const m = norm(add(d, [jitter(r, 0.25), 0.32, jitter(r, 0.25)])), a = add(p, d, L * 0.5), b = add(a, m, L * 0.5), k0 = 0.35 + 0.65 * sat(p[1] / top), k1 = 0.35 + 0.65 * sat(b[1] / top + 0.15), last = n === 0;
    s.tube([p, a, b], [w, w * 0.86, w * (last ? 0.52 : 0.72)], lod ? 3 : 4, { k: [k0, k1], tip: last ? [-0.5, 1] : [0, 0.12], glow: last ? [0, 0.22] : [0, 0.05], sway: [0, 0] }); if (!n) return;
    const kids = n > 1 ? 3 : 2; for (let i = 0; i < kids; i++) { const t = i === 0 ? 1 : r.range(0.45, 0.8), q = t === 1 ? b : t < 0.5 ? add(p, d, L * t) : add(a, m, L * (t - 0.5)), w2 = (i / kids) * TAU + r.range(0, 2), e = norm([m[0] + Math.cos(w2) * 0.85, m[1] * 0.75 + 0.28, m[2] + Math.sin(w2) * 0.85]); arm(q, e, L * r.range(0.62, 0.84), w * 0.74, n - 1); }
  };
  const N = lod ? 4 : 7; for (let i = 0; i < N; i++) { const a = (i / N) * TAU + jitter(r, 0.3), t = i ? r.range(0.5, 0.95) : 0.1; arm([Math.cos(a) * 0.1, -0.05, Math.sin(a) * 0.1], norm([Math.cos(a) * t, 1 - t * 0.45, Math.sin(a) * t]), r.range(0.3, 0.42) * (lod ? 1.45 : 1), lod ? 0.062 : 0.05, lod ? 1 : 2); }
}
/** Table coral: wide terraces on a short foot, finely fingered on top, with a pale growing edge. */
function plate(s: Shape, x: number, y: number, z: number, rad: number, seed: number, na: number, fingers: number, r: Rng) {
  const ro = (a: number) => rad * (1 + 0.11 * Math.sin(a * 2 + seed) + 0.07 * Math.sin(a * 5 + seed * 2.3) + 0.035 * Math.sin(a * 11 + seed)), lift = (a: number, t: number) => 0.16 * rad * t * t + 0.05 * rad * Math.sin(a * 3 + seed) * t;
  const prof: [number, number, number, number][] = !fingers ? [[0.1, -0.34, 0.3, 0], [0.5, -0.1, 0.45, 0], [1, -0.02, 1, 0.55], [0.95, 0.03, 1, 0.5], [0, 0, 0.7, 0.05]] : [[0.1, -0.34, 0.3, 0], [0.34, -0.13, 0.4, 0], [0.78, -0.045, 0.6, 0.1], [1, -0.012, 1, 0.6], [0.97, 0.03, 1, 0.7], [0.72, 0.022, 0.86, 0.15], [0.38, 0.015, 0.72, 0.05], [0, 0.0, 0.66, 0]];
  s.paint(1, PAT.polyp, POLYP); s.sheet(na, prof.length - 1, (u, v) => { const p = prof[Math.round(v * (prof.length - 1))], a = u * TAU, q = ro(a) * p[0]; return [x + Math.cos(a) * q, y + p[1] * rad * (p[1] < -0.1 ? 1 : 1) + lift(a, p[0]), z + Math.sin(a) * q]; }, { wrap: true, look: (_, v) => { const p = prof[Math.round(v * (prof.length - 1))]; return { k: p[2], tip: p[3], glow: p[3] * 0.16 }; } });
  s.paint(1); for (let i = 0; i < fingers; i++) { const a = i * 2.39996, t = Math.sqrt((i + 0.5) / fingers) * 0.93, q = ro(a) * t, h = rad * r.range(0.035, 0.07), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, py = y + lift(a, t) + 0.008, w = rad * 0.034; s.tube([[px, py - 0.01, pz], [px + Math.cos(a) * h * 0.35, py + h, pz + Math.sin(a) * h * 0.35]], [w, w * 0.62], 3, { k: [0.6, 1], tip: [0, 0.4], glow: [0, 0.1] }); }
}
function table(s: Shape, lod = 0) {
  const r = R(21); s.paint(1, PAT.polyp, POLYP); s.tube([[0, -0.1, 0], [0.03, 0.2, 0], [0.02, 0.5, 0.02]], [0.2, 0.13, 0.17], lod ? 5 : 8, { k: [0.3, 0.45], cap: false });
  plate(s, 0.02, 0.62, 0.02, 0.92, 1, lod ? 11 : 26, lod ? 0 : 44, r); plate(s, -0.38, 0.38, 0.3, 0.55, 4, lod ? 8 : 18, lod ? 0 : 16, r); if (!lod) plate(s, 0.42, 0.28, -0.3, 0.48, 7, 13, 12, r);
}
/** Brain coral: a great dome with a maze of ridges. */
function brain(s: Shape) { const look = (n: V) => ({ k: 0.42 + 0.58 * sat(n[1] * 0.75 + 0.5), glow: 0.03 }); s.paint(3, PAT.brain); s.blob([0, 0.2, 0], [0.72, 0.6, 0.68], 3, { dome: true, bump: (n) => 1 + 0.05 * Math.sin(n[0] * 5 + 1) * Math.cos(n[2] * 4) + 0.03 * Math.sin(n[1] * 9), look }); s.blob([0.62, 0.02, 0.34], [0.34, 0.3, 0.34], 2, { dome: true, look }); }
/** Sea fans: two wings of lace on a stalk. */
function fanWing(s: Shape, yaw: number, lean: number, h: number, nu: number, nv: number) {
  const [u0, v0, u1, v1] = LACE.fan, c = Math.cos(yaw), q = Math.sin(yaw); s.paint(2); s.sheet(nu, nv, (u, v) => { const x = (u - 0.5) * h * 1.3, b = (u - 0.5) ** 2 * h * 0.5 + Math.sin(u * 6 + v * 4) * 0.035 * h, y = v * h, z = b + lean * v * v * h; return [x * c + z * q, y - 0.03, -x * q + z * c]; }, { uv: (u, v) => [u0 + (u1 - u0) * u, v0 + (v1 - v0) * v], look: (_, v) => ({ k: 0.6 + 0.4 * v, tip: Math.max(0, v - 0.55) * 0.9, sway: v * v * 0.5, glow: 0.1 + 0.12 * v }) });
}
function fan(s: Shape) { fanWing(s, 0, 0.1, 1.5, 7, 6); fanWing(s, 0.75, -0.16, 1.05, 6, 5); fanWing(s, -0.5, 0.25, 0.72, 5, 4); }
/** Feathery plumes that bow in the swell. */
function plume(s: Shape, n = 7) {
  const r = R(31), [u0, v0, u1, v1] = LACE.plume; s.paint(5); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + jitter(r, 0.3), h = r.range(0.7, 1.15), o = r.range(0.25, 0.5), w = h * 0.15, yaw = a + 1.57 + jitter(r, 0.4), c = Math.cos(yaw), q = Math.sin(yaw); s.sheet(2, 5, (u, v) => { const x = (u - 0.5) * 2 * w, d = 0.06 + o * v * v * h, fold = Math.abs(u - 0.5) * 0.14 * h; return [Math.cos(a) * d + x * c + Math.cos(a) * fold, v * h * (1 - 0.12 * o * v) - 0.03 - fold * 0.5, Math.sin(a) * d - x * q + Math.sin(a) * fold]; }, { uv: (u, v) => [u0 + (u1 - u0) * u, v0 + (v1 - v0) * v], look: (_, v) => ({ k: 0.55 + 0.45 * v, tip: v * 0.3, sway: v * v, glow: 0.08 + 0.12 * v }) }); }
}
/** Tube sponges: a cluster of open pipes. */
function tube(s: Shape, lod = 0) {
  const r = R(41), N = lod ? 5 : 8, seg = lod ? 5 : 8; for (let i = 0; i < N; i++) { const a = i * 2.4, d = i ? 0.1 + 0.055 * i : 0, h = (i ? r.range(0.45, 0.95) : 1.15) * (1 - d * 0.3), w = r.range(0.085, 0.125), out = d * r.range(0.3, 0.7); const c = (t: number): V => [Math.cos(a) * (d + out * t * t), t * h - 0.06, Math.sin(a) * (d + out * t * t)];
    s.paint(4, PAT.polyp, POLYP); const prof: [number, number, number, number][] = lod ? [[0, 0.8, 0.35, 0], [0.55, 1, 0.75, 0], [1, 1.12, 1, 0.5], [0.98, 0.7, 0.3, 0.1]] : [[0, 0.78, 0.35, 0], [0.3, 0.95, 0.6, 0], [0.62, 1, 0.8, 0], [0.9, 1.08, 0.95, 0.1], [1, 1.16, 1, 0.7], [1.01, 0.96, 1, 0.6], [0.93, 0.78, 0.34, 0], [0.6, 0.66, 0.07, 0]];
    const top = c(1), low = c(0.9), ax = norm([top[0] - low[0], top[1] - low[1], top[2] - low[2]]); s.sheet(seg, prof.length - 1, (u, v) => { const p = prof[Math.round(v * (prof.length - 1))], q = c(p[0]), t = u * TAU, e = w * p[1] * (1 + 0.07 * Math.sin(t * 5 + i)); const cx = Math.cos(t) * e, cz = Math.sin(t) * e; return [q[0] + cx, q[1] - (cx * ax[0] + cz * ax[2]) * 0.8, q[2] + cz]; }, { wrap: true, uv: (u, v) => [u * 0.7, v * h], look: (_, v) => { const p = prof[Math.round(v * (prof.length - 1))]; return { k: p[2], tip: p[3], glow: p[3] * 0.1, sway: p[0] * 0.1 }; } }); }
}
/** Soft coral: glassy trunks with clouds of pink buds. */
function soft(s: Shape) {
  const r = R(51); const bud = (p: V, q: number, sw: number, det: number) => { s.paint(2, PAT.polyp); s.blob(p, [q, q * 0.9, q], det, { bump: det ? (n) => 1 + 0.14 * Math.sin(n[0] * 7 + p[0] * 9) * Math.sin(n[1] * 6) * Math.cos(n[2] * 7) : undefined, look: (n) => ({ k: 0.5 + 0.5 * sat(n[1] * 0.6 + 0.55), tip: 0.05 + 0.35 * sat(n[1]), sway: sw, glow: 0.12 }) }); };
  s.paint(2); s.tube([[0, -0.05, 0], [0.02, 0.22, 0], [0, 0.5, 0.02]], [0.1, 0.075, 0.05], 6, { k: [0.5, 0.8], tip: [0.6, 0.5], sway: [0, 0.14], glow: [0.05, 0.1], cap: false });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3, y = 0.16 + (i % 3) * 0.15, d: V = norm([Math.cos(a), 0.62, Math.sin(a)]), L = r.range(0.27, 0.42), b: V = [0, y, 0], e = add(b, d, L), sw = e[1] * 0.35; s.paint(2); s.tube([b, add(add(b, d, L * 0.55), [0, -0.03, 0]), e], [0.045, 0.034, 0.028], 4, { k: [0.6, 0.85], tip: [0.55, 0.4], sway: [y * 0.3, sw], cap: false }); bud(e, 0.07, sw, 0);
    for (let k = 0; k < 5; k++) { const w = k * 2.4 + i, y2 = 0.9 - k * 0.3, h = Math.sqrt(Math.max(0.1, 1 - y2 * y2)), c = add(e, norm([Math.cos(w) * h + d[0] * 0.3, y2, Math.sin(w) * h + d[2] * 0.3]), r.range(0.085, 0.115)); bud(c, r.range(0.042, 0.066), sw, 0); } }
  bud([0, 0.62, 0], 0.1, 0.24, 1); for (let k = 0; k < 9; k++) { const y = 0.95 - k * 0.16, h = Math.sqrt(Math.max(0.05, 1 - y * y)); bud([Math.cos(k * 2.4) * 0.125 * h, 0.62 + y * 0.12, Math.sin(k * 2.4) * 0.125 * h], 0.05, 0.25, 0); }
}
/** Anemone: a crown of fingers, always moving. */
function anemone(s: Shape) {
  const r = R(61); s.paint(4, PAT.fuzz); s.sheet(14, 3, (u, v) => { const a = u * TAU, q = [0.2, 0.24, 0.33, 0.05][Math.round(v * 3)], y = [-0.05, 0.12, 0.2, 0.17][Math.round(v * 3)]; return [Math.cos(a) * q, y, Math.sin(a) * q]; }, { wrap: true, look: (_, v) => ({ k: 0.45 + 0.35 * v }) }); s.paint(5);
  const N = 54; for (let i = 0; i < N; i++) { const a = i * 2.39996, t = Math.sqrt((i + 0.5) / N), q = t * 0.29, L = r.range(0.24, 0.36), o = 0.2 + t * 1.15, b: V = [Math.cos(a) * q, 0.17, Math.sin(a) * q], d: V = norm([Math.cos(a) * o + jitter(r, 0.3), 1, Math.sin(a) * o + jitter(r, 0.3)]), m = add(b, d, L * 0.5), e = add(m, norm(add(d, [jitter(r, 0.3), 0.5, jitter(r, 0.3)])), L * 0.45); s.tube([b, m, e], [0.02, 0.015, 0.0175], 4, { k: [0.35, 1], tip: [-0.9, 0.7], sway: [0, 0.95], glow: [0.02, 0.24] }); }
}
/** Mushroom leather: a folded velvet cap on a stalk. */
function leather(s: Shape) {
  s.paint(3, PAT.fuzz); const prof: [number, number, number, number][] = [[0.17, -0.08, 0.3, 0], [0.12, 0.14, 0.45, 0], [0.16, 0.25, 0.35, 0], [0.42, 0.31, 0.42, 0], [0.56, 0.36, 0.7, 0.3], [0.58, 0.43, 1, 0.5], [0.5, 0.48, 0.95, 0.25], [0.3, 0.45, 0.78, 0.1], [0, 0.4, 0.62, 0]], n = prof.length - 1;
  s.sheet(32, n, (u, v) => { const j = Math.round(v * n), p = prof[j], a = u * TAU, f = j >= 3 ? sat(p[0] / 0.5) : 0, w = Math.sin(a * 4 + 0.6) * 0.5 + Math.sin(a * 7 + 2) * 0.32, q = p[0] * (1 + f * 0.13 * w), y = p[1] + f * f * (0.055 * Math.sin(a * 4 + 2.1) + 0.05 * Math.sin(a * 7 + 3.4)); return [Math.cos(a) * q, y, Math.sin(a) * q]; }, { wrap: true, look: (_, v) => { const p = prof[Math.round(v * n)]; return { k: p[2], tip: p[3], glow: p[3] * 0.1, sway: p[1] > 0.3 ? p[0] * 0.2 : 0 }; } });
}
/** Rose coral: ruffled petals with light edges. */
function lettuce(s: Shape) {
  const r = R(71); for (let i = 0; i < 7; i++) { const a0 = i * 2.4, q = 0.05 + i * 0.057, h = 0.44 - i * 0.025, w = 1.25 + 0.07 * i, ph = r.range(0, 6); for (const side of [0, 1]) { s.paint(1, PAT.fuzz); s.sheet(9, 3, (u, v) => { const a = a0 + (u - 0.5) * 2 * w * 0.8, edge = 1 - Math.pow(Math.abs(u - 0.5) * 2, 3) * 0.5, out = q + v * (0.16 + i * 0.022) * edge + side * 0.014, ruf = v * v * 0.045 * Math.sin(u * 17 + ph); return [Math.cos(a) * (out + ruf), v * h * edge - 0.05 - side * 0.006, Math.sin(a) * (out + ruf)]; }, { flip: side === 0, look: (_, v) => ({ k: 0.25 + 0.75 * v * v, tip: v > 0.9 ? 0.8 : 0, glow: v * v * 0.12 }) }); } }
}
/** Giant clam: two fluted shells with a glowing, spotted mantle between them. */
function clam(s: Shape) {
  const fold = (u: number) => Math.cos(u * TAU * 2.5); for (const a of [-1, 1]) {
    const P = (u: number, v: number, o = 0): V => { const x = (u - 0.5) * 1.02, e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u - 0.5) * 2, 2.4))), f = fold(u) * v * 0.085; return [x * (0.9 + 0.1 * v), (0.02 + 0.5 * v * (0.35 + 0.65 * e)) + f - 0.06, a * ((0.05 + 0.33 * Math.sin(v * 2.1) * (0.3 + 0.7 * e) - v * v * 0.05) + o + f * 0.5)]; };
    s.paint(0, PAT.none, 0, 0xe6d8c6); s.sheet(20, 8, (u, v) => P(u, v, a * 0.018 * ((v * 8) % 2) * (v < 0.95 ? 1 : 0)), { flip: a > 0, look: (u, v) => ({ k: (0.3 + 0.55 * v) * (0.72 + 0.28 * fold(u)) * (Math.round(v * 8) % 2 ? 1 : 0.78) }) });
    s.paint(5, PAT.spots); s.sheet(20, 4, (u, v) => { const b = P(u, 1, -0.02), m = Math.sin(v * Math.PI * 0.62), f = Math.sin(u * TAU * 5) * 0.012 * m; return [b[0] * (1 - 0.1 * v), b[1] + 0.045 * m - v * v * 0.12 + f, b[2] * (1 - v * 0.8)]; }, { flip: a > 0, uv: (u, v) => [u * 1.1, v * 0.35], look: (_, v) => ({ k: 1 - 0.55 * v * v, glow: 0.42 * (1 - v * 0.7), sway: 0.05, tip: v < 0.1 ? 0.5 : 0 }) });
  }
}
/** A tuft of curly algae on crossed cards. Stands on rocks, hangs from beams. */
function weed(s: Shape) { const [u0, v0, u1, v1] = LACE.weed; for (let i = 0; i < 4; i++) { const a = i * 0.785 + 0.2, c = Math.cos(a), q = Math.sin(a), h = 0.95 - i * 0.12, w = 0.36, b = i % 2 ? 0.16 : -0.14; s.paint(0, 0, 0, i % 2 ? 0x8a9a3e : 0x6f8f46); s.sheet(1, 4, (u, v) => { const x = (u - 0.5) * 2 * w, z = b * v * v; return [x * c + z * q, v * h - 0.03, -x * q + z * c]; }, { uv: (u, v) => [u0 + (u1 - u0) * u, v0 + (v1 - v0) * v], look: (_, v) => ({ k: 0.4 + 0.6 * v, sway: v * v * 0.9, glow: 0.05 }) }); } }
/** Button polyps: a low carpet of little suns with bright eyes. */
function button(s: Shape) { const r = R(95); s.paint(3); for (let i = 0; i < 26; i++) { const a = i * 2.39996, d = Math.sqrt((i + 0.4) / 26) * 0.52, x = Math.cos(a) * d + jitter(r, 0.03), z = Math.sin(a) * d + jitter(r, 0.03), h = r.range(0.06, 0.13) * (1.2 - d), q = r.range(0.042, 0.06), lx = Math.cos(a) * d * 0.35, lz = Math.sin(a) * d * 0.35, c = s.vert([x + lx * h, h * 0.96, z + lz * h], [lx, 1, lz], 0, 0, { k: 1, tip: 0.9, glow: 0.3, sway: 0.1 }), v0 = s.count; for (let j = 0; j < 6; j++) { const t = (j / 6) * TAU, e: V = [x + lx * h + Math.cos(t) * q, h * (1 - Math.cos(t) * lx - Math.sin(t) * lz) + 0.012, z + lz * h + Math.sin(t) * q]; s.vert(e, norm([Math.cos(t) * 0.45 + lx, 1, Math.sin(t) * 0.45 + lz]), 0, 0, { k: 0.85, tip: 0.05, glow: 0.14, sway: 0.1 }); } const f = s.vert([x, -0.03, z], [0, -0.3, 0], 0, 0, { k: 0.25 }); for (let j = 0; j < 6; j++) { const e = v0 + j, g = v0 + ((j + 1) % 6); s.ix.push(c, g, e, f, e, g); } } }
/** Sea whips: a spray of long rods. */
function whip(s: Shape) { const r = R(81); s.paint(5, PAT.fuzz); for (let i = 0; i < 9; i++) { const a = i * 2.4, o = 0.06 + i * 0.03, h = r.range(1, 1.9), b = r.range(0.1, 0.34), pts: V[] = [], rad: number[] = []; for (let k = 0; k <= 6; k++) { const t = k / 6, w = Math.sin(t * 5 + i) * 0.05; pts.push([Math.cos(a) * (o * 0.5 + b * t * t) + w * t, t * h - 0.05, Math.sin(a) * (o * 0.5 + b * t * t) + w * t * 0.6]); rad.push(0.026 * (1 - t * 0.45)); } s.tube(pts, rad, 4, { k: [0.45, 1], tip: [-0.2, 0.7], sway: [0, 0.85], glow: [0.02, 0.22] }); } }
/** A sea star, an urchin and a few pebbles. */
function star(s: Shape, x: number, z: number, q: number, yaw: number) { s.paint(4, PAT.fuzz); s.sheet(20, 4, (u, v) => { const a = u * TAU, c = Math.pow(0.5 + 0.5 * Math.cos(a * 5), 1.15), t = [1, 0.98, 0.72, 0.38, 0][Math.round(v * 4)], R0 = (0.36 + 0.64 * c) * q * t, y = [0, 0.09, 0.2, 0.27, 0.3][Math.round(v * 4)] * q * 1.05; return [x + Math.cos(a + yaw) * R0, y - 0.005, z + Math.sin(a + yaw) * R0]; }, { wrap: true, look: (u, v) => ({ k: 0.55 + 0.45 * v, tip: 0.25 * (0.5 + 0.5 * Math.cos(u * TAU * 5)), glow: 0.04 }) }); }
function urchin(s: Shape, x: number, z: number, q: number) { s.paint(0, 0, 0, 0x3a2340); const c: V = [x, q * 0.75, z]; s.blob(c, [q, q * 0.8, q], 1, { look: (n) => ({ k: 0.5 + 0.4 * n[1] }) }); const n = 46; for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 1.6, h = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, d: V = [Math.cos(a) * h, y, Math.sin(a) * h]; if (y < -0.45) continue; s.paint(0, 0, 0, i % 4 ? 0x4a2858 : 0x8a5aa0); s.tube([add(c, d, q * 0.7), add(c, d, q * 2.35)], [q * 0.085, q * 0.012], 3, { k: [0.6, 1.1], cap: false, sway: [0, 0.03] }); } }
function pebble(s: Shape, x: number, z: number, q: number, col: number, r: Rng) { s.paint(0, 0, 3, col); const a = r.range(0, 6); s.blob([x, q * 0.3, z], [q, q * 0.62, q * r.range(0.7, 1)], 1, { bump: (n) => 1 + 0.12 * Math.sin(n[0] * 4 + a) * Math.cos(n[2] * 3 + a), look: (n) => ({ k: 0.55 + 0.45 * sat(n[1] + 0.4) }) }); }
/** A ribbed scallop, open side down. */
function scallop(s: Shape, x: number, z: number, q: number, yaw: number, col: number) { s.paint(0, 0, 0, col); const c = Math.cos(yaw), n = Math.sin(yaw); s.sheet(14, 4, (u, v) => { const a = (u - 0.5) * 2.5, d = v * q * (1 + 0.05 * Math.cos(u * TAU * 7)), X = Math.sin(a) * d, Z = Math.cos(a) * d - q * 0.5, y = Math.sin(Math.min(1, v * 1.02) * 2.75) * q * 0.34 + 0.012 * q * Math.cos(u * TAU * 7) + 0.01; return [x + X * c + Z * n, y, z - X * n + Z * c]; }, { flip: false, look: (u, v) => ({ k: 0.7 + 0.3 * Math.cos(u * TAU * 7) * v, glow: 0.02 }) }); }
/** A turret shell lying on its side. */
function turret(s: Shape, x: number, z: number, q: number, yaw: number, col: number) { s.paint(0, 0, 0, col); const c = Math.cos(yaw), n = Math.sin(yaw), N = 13; s.sheet(8, N, (u, v) => { const a = u * TAU, t = v, w = q * 0.3 * (1 - t) * (0.72 + 0.28 * Math.abs(Math.sin((t * 5 + u) * Math.PI))) + 0.002, L = (t - 0.4) * q * 1.25; return [x + L * c + Math.cos(a) * w * n, q * 0.22 * (1 - t * 0.7) + Math.sin(a) * w, z - L * n + Math.cos(a) * w * c]; }, { wrap: true, look: (u, v) => ({ k: 0.6 + 0.4 * Math.abs(Math.sin((v * 5 + u) * Math.PI)) }) }); }
function starry(s: Shape) { const r = R(91); star(s, 0.1, 0.05, 0.27, 0.4); urchin(s, -0.6, 0.42, 0.1); urchin(s, -0.38, 0.62, 0.075); for (let i = 0; i < 4; i++) pebble(s, jitter(r, 0.9), jitter(r, 0.9), r.range(0.05, 0.13), r.pick([0xb8a898, 0x9a8a94, 0xd8ccb8]), r); scallop(s, 0.62, -0.3, 0.11, 1, 0xf2b8a0); }
function shelly(s: Shape) { const r = R(92); scallop(s, 0.2, 0.1, 0.13, 0.4, 0xf0d8c0); scallop(s, -0.45, 0.3, 0.085, 2.2, 0xe89a90); turret(s, 0.1, -0.5, 0.26, 0.8, 0xe8c49a); turret(s, -0.55, -0.35, 0.17, 2.9, 0xf4e6da); for (let i = 0; i < 5; i++) pebble(s, jitter(r, 1), jitter(r, 1), r.range(0.03, 0.1), r.pick([0xcbbcae, 0xa89aa0, 0xe4dac8]), r); star(s, 0.7, 0.5, 0.18, 1); }

// ---------------------------------------------------------------- far models: same size and silhouette, a tenth of the triangles
function fBush(s: Shape) { stag(s, 1); }
function fPlate(s: Shape) { table(s, 1); }
function fDome(s: Shape) {
  s.paint(3, PAT.brain);
  // the same two cushions as the near model, a little lumpy, darker in the folds
  for (const [x, z, w, h, nu, nv, p] of [[0, 0, 0.72, 0.78, 12, 4, 0], [0.6, 0.34, 0.36, 0.34, 7, 2, 1]]) s.sheet(nu, nv, (u, v) => { const a = u * TAU, t = v * 1.85, k = Math.sin(t), q = 1 + 0.06 * Math.sin(a * 3 + p) + 0.07 * Math.sin(a * 5 + t * 2); return [x + Math.cos(a) * k * w * q, h * (0.26 + Math.cos(t) * 0.74), z + Math.sin(a) * k * w * 0.94 * q]; }, { wrap: true, flip: true, look: (u, v) => ({ k: (1 - 0.72 * v * v) * (0.86 + 0.14 * Math.sin(u * TAU * 5 + v * 3.7)), glow: 0.03 }) });
}
function fTube(s: Shape) { tube(s, 1); }
function fFan(s: Shape) { fanWing(s, 0, 0.1, 1.5, 2, 2); fanWing(s, 0.75, -0.16, 1.05, 2, 2); }

const MAKE: Record<Species | FarShape, [(s: Shape) => void, number]> = {
  stag: [stag, CLS.near], table: [table, CLS.near], brain: [brain, CLS.near], fan: [fan, CLS.near], tube: [tube, CLS.near], leather: [leather, CLS.near], lettuce: [lettuce, CLS.near], soft: [soft, CLS.near],
  anemone: [anemone, CLS.near], clam: [clam, CLS.small], whip: [whip, CLS.small], plume: [plume, CLS.small], button: [button, CLS.small], weed: [weed, CLS.small], starry: [starry, CLS.tiny], shelly: [shelly, CLS.tiny],
  fBush: [fBush, CLS.far], fPlate: [fPlate, CLS.far], fDome: [fDome, CLS.far], fTube: [fTube, CLS.far], fFan: [fFan, CLS.far],
};
export const coralGeo = (k: Species | FarShape, cls = MAKE[k][1]) => { const s = new Shape(); MAKE[k][0](s); return s.build(cls); };
/** Which far model stands in for a species, at what size, and how many palette slots to shift. Species without one are small and simply end sooner. */
export const FAR: Partial<Record<Species, [FarShape, number, number]>> = { stag: ['fBush', 1, 0], table: ['fPlate', 1, 0], brain: ['fDome', 1, 0], fan: ['fFan', 1, 0], tube: ['fTube', 1, 0], lettuce: ['fPlate', 0.6, 0], soft: ['fBush', 1.05, 1], anemone: ['fBush', 0.55, 4], leather: ['fPlate', 0.68, 2] };

// ---------------------------------------------------------------- rocks
export type RockKind = 'arch' | 'head' | 'mound' | 'spire' | 'boulders';
/** A place on a rock where something can grow. */
export interface Spot { p: V; n: V; }
export interface RockModel { geo: THREE.BufferGeometry; spots: Spot[]; /** height and radius in metres */ h: number; r: number; /** solid pillars for the diver to bump into: x, z, radius, height */ cores: [number, number, number, number][]; }
const ball = (x: number, y: number, z: number, a: number, b: number, c: number) => { const k = Math.hypot(x / a, y / b, z / c), m = Math.min(a, b, c); return (k - 1) * m; };
const blend = (a: number, b: number, k: number) => { const h = sat(0.5 + (0.5 * (b - a)) / k); return lerp(b, a, h) - k * h * (1 - h); };
const rough = (x: number, y: number, z: number, q: number) => q * (0.5 * Math.sin(x * 1.9 + y * 0.7) * Math.sin(y * 2.3 + z * 0.6 + 1) * Math.sin(z * 2.1 + x * 0.5 + 2) + 0.28 * Math.sin(x * 4.3 + 1.3) * Math.sin(y * 5.1 + x) * Math.sin(z * 4.7 + y) + 0.16 * Math.sin(y * 7 + Math.sin(x * 2) + Math.sin(z * 2.3)));
const SDF: Record<RockKind, { f: (x: number, y: number, z: number) => number; lo: V; hi: V; cell: number; gap: number; cores: [number, number, number, number][] }> = {
  // two legs and a bridge: swim through it
  arch: { f: (x, y, z) => { const t = Math.atan2(y - 0.2, x), R0 = 2.15, q = Math.hypot(Math.hypot(x, (y - 0.2) * 0.92) - R0, z * 0.82), w = 0.62 + 0.22 * Math.sin(t * 3 + 1) + 0.3 * sat(1 - y / 1.6); let d = q - w; d = blend(d, ball(x + 2.3, y - 0.1, z, 1.35, 1.25, 1.3), 0.5); d = blend(d, ball(x - 2.4, y - 0.1, z - 0.2, 1.2, 0.95, 1.5), 0.5); d = blend(d, ball(x + 0.5, y - 2.9, z + 0.1, 1.5, 0.42, 1.1), 0.35); return d + rough(x, y, z, 0.42); }, lo: [-4.2, -0.9, -2.3], hi: [4.2, 4.1, 2.4], cell: 0.33, gap: 0.62, cores: [[-2.3, 0, 1, 1.6], [2.4, 0.2, 0.95, 1.4]] },
  // a mushroom of coral rock: dark overhang below, garden on top
  head: { f: (x, y, z) => { let d = ball(x, y - 0.4, z, 1.35, 1.9, 1.25); d = blend(d, ball(x - 0.15, y - 2.1, z + 0.1, 2.5, 0.72, 2.2), 0.55); d = blend(d, ball(x + 1.5, y - 0.2, z + 0.9, 1.15, 0.8, 1.05), 0.45); return d + rough(x, y, z, 0.5); }, lo: [-3.3, -0.9, -3], hi: [3.3, 3.4, 3], cell: 0.34, gap: 0.6, cores: [[0, 0, 1.15, 2.6], [1.5, 0.9, 0.7, 0.9]] },
  mound: { f: (x, y, z) => { let d = ball(x, y + 0.3, z, 2.7, 1.45, 2.3); d = blend(d, ball(x - 1.5, y - 0.3, z + 1, 1.35, 1, 1.3), 0.5); d = blend(d, ball(x + 1.3, y - 0.5, z - 0.5, 1.15, 1.1, 1.1), 0.5); return d + rough(x, y, z, 0.5); }, lo: [-3.4, -0.9, -3], hi: [3.4, 2.3, 3], cell: 0.36, gap: 0.6, cores: [[0, 0, 1.6, 1], [1.3, -0.5, 0.8, 1.5]] },
  spire: { f: (x, y, z) => { const w = 1.5 - y * 0.17 + 0.32 * Math.sin(y * 1.7 + 0.5), ox = Math.sin(y * 0.6) * 0.4; let d = Math.max((Math.hypot(x - ox, (z + y * 0.05) * 1.08) - w) * 0.85, y - 5.4); d = blend(d, ball(x - 1.2, y - 0.5, z - 0.4, 1.4, 1.1, 1.2), 0.5); d = blend(d, ball(x - 0.9, y - 2.7, z + 0.2, 1.35, 0.4, 1.1), 0.35); d = blend(d, ball(x + 0.9, y - 4, z - 0.1, 1.05, 0.34, 0.9), 0.3); return d + rough(x, y, z, 0.46); }, lo: [-2.9, -0.9, -2.5], hi: [3, 6.1, 2.5], cell: 0.36, gap: 0.62, cores: [[0.2, 0, 1.15, 5.3], [1.2, 0.4, 0.8, 1.3]] },
  boulders: { f: (x, y, z) => { let d = ball(x, y - 0.1, z, 0.95, 0.75, 0.85); d = Math.min(d, ball(x - 1.15, y, z - 0.35, 0.6, 0.48, 0.62)); d = Math.min(d, ball(x + 0.9, y, z - 0.75, 0.48, 0.4, 0.5)); d = Math.min(d, ball(x + 0.3, y, z + 1, 0.42, 0.34, 0.45)); return d + rough(x * 1.6, y * 1.6, z * 1.6, 0.24); }, lo: [-1.9, -0.5, -1.8], hi: [2.1, 1.3, 1.8], cell: 0.21, gap: 0.42, cores: [[0, 0, 0.6, 0.7]] },
};
export function rockModel(kind: RockKind, seed: number): RockModel {
  const d = SDF[kind], m = skin(d.f, d.lo, d.hi, d.cell), s = new Shape(), r = R(seed); let h = 0, rad = 0;
  m.pos.forEach((p, i) => { const n = m.nor[i], q = (k: number) => sat(d.f(p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k) / k), ao = (0.3 + 0.7 * (0.5 * q(0.35) + 0.5 * q(0.95))) * (0.55 + 0.45 * smooth(-0.3, 0.7, p[1])); h = Math.max(h, p[1]); rad = Math.max(rad, Math.hypot(p[0], p[2])); s.paint(0, 0, 0, n[1] > 0.35 ? 0xa08a98 : 0x8c7488); s.vert(p, n, -999, -999, { k: 0.72 + 0.4 * n[1] * 0.5, tip: ao }); }); s.ix = m.ix;
  // where corals may sit: an even but irregular scatter over the skin
  const order = m.pos.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } const spots: Spot[] = [];
  for (const i of order) { const p = m.pos[i], n = m.nor[i]; if (p[1] < 0.15 || n[1] < -0.55) continue; const g = d.gap * (n[1] > 0.5 ? 1.05 : 0.9); if (spots.every((o) => (o.p[0] - p[0]) ** 2 + (o.p[1] - p[1]) ** 2 + (o.p[2] - p[2]) ** 2 > g * g)) spots.push({ p, n }); }
  return { geo: s.build(CLS.rock), spots, h, r: rad, cores: d.cores };
}

// ---------------------------------------------------------------- plants
/** A tuft of seagrass about a metre wide. */
export function grassGeo(blades: number, wide = 1, seed = 5) {
  const s = new Shape(), r = R(seed); s.slot = 0; for (let i = 0; i < blades; i++) { const a = i * 2.39996, d = Math.sqrt((i + 0.3) / blades) * 0.66, x = Math.cos(a) * d + jitter(r, 0.07), z = Math.sin(a) * d + jitter(r, 0.07), h = r.range(0.34, 0.85) * (1.08 - d * 0.4), w = r.range(0.011, 0.019) * wide, y0 = r.range(0, TAU), c = Math.cos(y0), n = Math.sin(y0), b = r.range(0.12, 0.42), f = r.next(), N = wide > 1 ? 2 : 3, v0 = s.count;
    for (let k = 0; k <= N; k++) { const t = k / N, q = w * (1 - 0.25 * t), o = b * t * t * h; s.rgb = [lerp(0.13, lerp(0.42, 0.74, f), t), lerp(0.28, lerp(0.74, 0.82, f), t), lerp(0.2, lerp(0.36, 0.3, f), t)]; const look = { k: 0.45 + 0.55 * t, sway: t * Math.min(1, h * 1.1) }, N3 = norm([n * 0.5, 0.8, c * 0.5]), y = t * h * (1 - b * 0.25 * t) - 0.04; if (k === N) { s.vert([x + n * o, y, z + c * o], N3, 0, t, look); s.ix.push(v0 + k * 2 - 2, v0 + k * 2 - 1, v0 + k * 2); } else { for (const e of [-1, 1]) s.vert([x + c * e * q + n * o, y, z - n * e * q + c * o], N3, e, t, look); if (k) { const e = v0 + (k - 1) * 2; s.ix.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } } } }
  return s.build(CLS.small);
}
/** Giant kelp, `position` measured from the stalk (see the kelp material): leaves with floats, wound around a stalk, thicker towards the surface. */
export function kelpGeo(far: boolean, cls: number = far ? CLS.far : CLS.near) {
  const s = new Shape(), r = R(3), leaves = far ? 11 : 22, N = far ? 3 : 5; s.slot = 0; const put = (p: V, n: V, h: number, l: number, c: V, k: number) => { s.rgb = c; const i = s.vert(p, n, 0, 0, { k }); s.aux[i * 4 + 1] = h; s.aux[i * 4 + 2] = l; return i; };
  for (let st = 0; st < (far ? 1 : 2); st++) { const n = far ? 7 : 13, ox = st * 0.16 - 0.08, v0 = s.count, q = far ? 0.03 : 0.02; for (let k = 0; k <= n; k++) for (let j = 0; j <= 3; j++) { const a = (j / 3) * TAU, h = (k / n) * (st ? 0.84 : 1), w = Math.sin(h * 13 + st * 2) * 0.05; put([Math.cos(a) * q + ox * (1 - h) + w, k ? 0 : -0.1, Math.sin(a) * q + w * 0.6], [Math.cos(a), 0, Math.sin(a)], h, 0, [0.46, 0.4, 0.2], 0.45 + 0.55 * h); if (k && j < 3) { const e = v0 + (k - 1) * 4 + j; s.ix.push(e, e + 1, e + 4, e + 1, e + 5, e + 4); } } }
  for (let i = 0; i < leaves; i++) {
    const h = Math.pow((i + 0.5) / leaves, 0.82), a = i * 2.4 + jitter(r, 0.35), c = Math.cos(a), n = Math.sin(a), L = r.range(0.75, 1.15) * (0.7 + 0.5 * h), w = (0.042 + 0.018 * r.next()) * (far ? 1.7 : 1), up = r.range(0.75, 1.15), f = r.next(), base: V = [lerp(0.22, 0.38, f), lerp(0.33, 0.35, f), 0.1], tip: V = [lerp(0.46, 0.7, f), lerp(0.58, 0.56, f), 0.18];
    if (!far) { const q: V = [c * 0.07, 0.03, n * 0.07], v0 = s.count; for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as V[]) put(add(q, [x, y * 1.6, z], 0.027), [x, y, z], h, 0.02, [0.72, 0.62, 0.28], 1); for (const [x, y, z] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) s.ix.push(v0 + x, v0 + y, v0 + z); }
    const v0 = s.count, across = far ? [-1, 1] : [-1, 0, 1], M = across.length; for (let k = 0; k <= N; k++) { const t = k / N, q = w * Math.min(1, 0.4 + t * 2.6) * Math.pow(1 - t * t, 0.75) * (1 + (far ? 0 : 0.14 * Math.sin(t * 21 + i))), d = 0.08 + L * (0.42 * t + 0.34 * t * t), y = L * (up * t - 0.52 * up * t * t) + 0.04, rip = far ? 0 : 0.035 * Math.sin(t * 15 + i) * t; for (const e of across) { const x = e * q; put([c * d - n * x, y - Math.abs(e) * q * 0.5 + e * rip, n * d + c * x], norm([c * -0.35 - n * e * 0.5, 0.8, n * -0.35 + c * e * 0.5]), h, t, [lerp(base[0], tip[0], t), lerp(base[1], tip[1], t), lerp(base[2], tip[2], t)], (e ? 1 : 0.7) * (0.6 + 0.4 * h)); }
      if (k) for (let e = 0; e < M - 1; e++) { const o = v0 + (k - 1) * M + e; s.ix.push(o, o + 1, o + M, o + 1, o + M + 1, o + M); } }
  }
  return s.build(cls);
}
