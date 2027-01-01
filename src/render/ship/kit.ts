import { Forge, V } from './forge';
import { Form, lerp } from './form';
import type { ShipSpec } from '../../world/shipspec';
import type { Seed } from './luck';

/** What every part of the shipyard works on. In the light version all forges but `m` and `i` are the same one. */
export interface Yard {
  F: Form; s: ShipSpec; /** rich version, or the light one for far ships and weak machines */ rich: boolean; ghost: boolean; prow: number;
  /** four random numbers that are this ship's own (shaders know them as uSeed) */ seed: Seed; /** more of them: row k of random numbers, the same in the rich and the light version */ roll: (k: number) => () => number; /** what trophies to show, see `steps` in luck.ts */ feats: number[]; /** the side (1 = starboard) where a stolen sign is nailed on; the fishing net hangs on the other */ side: 1 | -1;
  /** What can only be seen from outside the ship; it is left out while the camera is on board. */ o: Forge;
  /** fixed parts */ g: Forge; /** outer planking */ h: Forge; /** ropes */ r: Forge; /** moving parts */ m: Forge; /** things in the hold */ i: Forge;
}
export const IRON = 0x3b3d47, OAK = 0x9a6a42, DARK = 0x5f4230, ROPE = 0xbf9f68, TAR = 0x4a382c, BRASS = 0xd9a441, CREAM = 0xf1e2c2, PINE = 0xc99f6b;

/** Do something on both sides: build it for starboard, and it is mirrored to port. */
export const both = (gs: Forge[], f: (side: number) => void) => { for (const sd of [1, -1]) { const u = [...new Set(gs)]; u.forEach((g) => g.push(0, 0, 0, 0, 0, 0, [sd, 1, 1])); f(sd); u.forEach((g) => g.pop()); } };
/** A moulding that follows the hull on the starboard side. Profile points are (out from the hull, up), bottom to top. */
export function strip(g: Forge, F: Form, zs: number[], yAt: (z: number) => number, prof: [number, number][], o: { ends?: boolean; k?: number[]; off?: number } = {}) {
  const n = prof.length - 1, v: number[] = [0]; for (let i = 1; i <= n; i++) v.push(v[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1])); const sc = Math.min(1, 0.42 / v[n]), row = Math.floor(g.rnd() * 8) * 0.5 + 0.035, P = (i: number, z: number): V => { const y = yAt(z), p = F.side(z, y); return [Math.max(0, p.x + (o.off ?? 0) + prof[i][0]), y + prof[i][1], p.z - F.bow(z) ** 2 * Math.max(0, prof[i][0]) * 0.7]; };
  g.sheet(n, zs.length - 1, (i, j, t) => { const p = P(i, zs[j]); t[0] = p[0]; t[1] = p[1]; t[2] = p[2]; t[3] = zs[j]; t[4] = row + v[i] * sc; t[5] = o.k ? o.k[i] : 1; });
  if (o.ends) for (const [z, f] of [[zs[0], true], [zs[zs.length - 1], false]] as [number, boolean][]) { const m = n >> 1; for (let i = 0; i < m; i++) { const a = P(i, z), b = P(i + 1, z), c = P(n - i - 1, z), d = P(n - i, z); if (f) g.quad(b, a, d, c); else g.quad(a, b, c, d); } }
}
/** Half-round moulding profile of height h standing out by d. */
export const round = (h: number, d: number): [number, number][] => [[-0.02, -h / 2], [d * 0.75, -h * 0.36], [d, 0], [d * 0.75, h * 0.36], [-0.02, h / 2]];
/** A rope hanging a little between two points. */
export function rope(y: Yard, a: V, b: V, r = 0.022, sag = 0, hex = TAR, seg = y.rich ? 4 : 3) {
  const g = y.r, n = sag > 0 ? (y.rich ? 7 : 3) : 1, p: V[] = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]); } g.x4[0] = r; g.color(hex).mat(y.rich ? 'plain' : 'plain').tube(p, r, seg, { caps: false });
}
/** Coil of rope hanging on a peg, seen from the front (local -z is the wall side). */
export function coil(y: Yard, g: Forge, x: number, yy: number, z: number, s = 1, hex = ROPE) {
  const seg = y.rich ? (y.F.big ? 6 : 8) : 5; g.color(hex).mat('cloth'); if (y.rich) g.box(x, yy - 0.06 * s, z + 0.04 * s, 0.11 * s, 0.045 * s, 0.085 * s, 0); for (let k = 0; k < 1; k++) { const p: V[] = []; for (let i = 0; i <= seg; i++) { const a = (i / seg) * 6.2832; const w = 0.045 + 0.035 * (1 - Math.cos(a)) * 0.5 + k * 0.02; p.push([x + Math.sin(a) * w * s * (k === 1 ? 0.8 : 1), yy - (0.19 + k * 0.012) * s + Math.cos(a) * (0.2 + k * 0.022) * s, z + 0.03 * s + (k % 2) * 0.02]); } g.tube(p, 0.038 * s, 3, { caps: false, up: [0, 0, 1] }); }
}
/** Coil lying on deck. */
export function flake(y: Yard, g: Forge, x: number, yy: number, z: number, R: number, hex = ROPE, n = 3) { g.color(hex).mat('cloth'); for (let k = 0; k < n; k++) g.ring(x, yy + 0.03 + (k % 3) * 0.045, z, R - Math.floor(k / 3) * 0.07 - (k % 2) * 0.012, 0.032, y.rich ? 9 : 6, 3); }
/** Barrel standing on y. */
export function barrel(y: Yard, g: Forge, x: number, yy: number, z: number, R = 0.34, H = 0.8, hex = OAK, lid = true) {
  const s = y.rich ? 12 : 7; g.push(x, yy, z, g.rnd() * 6); g.color(hex).mat('wood').lathe([[R * 0.78, 0], [R * 0.93, H * 0.2], [R, H * 0.5], [R * 0.93, H * 0.8], [R * 0.78, H]], s, { stave: true }); g.color(hex).lathe([[R * 0.78, H], [R * 0.68, H - 0.03]], s, { k: () => 0.9 }); if (lid) { g.color(hex).disc([0, H - 0.045, 0], [0, 1, 0], R * 0.7, s); }
  g.color(0x6a4030).mat('metal'); for (const t of y.rich ? [0.1, 0.3, 0.7, 0.9] : [0.25, 0.75]) { const r = R * (1 - 0.88 * (t - 0.5) * (t - 0.5)) + 0.008, h = H * 0.035; g.lathe([[r, t * H - h], [r, t * H + h]], s); } g.pop();
}
/** Crate with a frame, standing on y. */
export function crate(y: Yard, g: Forge, x: number, yy: number, z: number, s = 0.55, ry = 0, hex = PINE) {
  g.push(x, yy, z, ry).color(hex).mat('wood').box(0, s / 2, 0, s * 0.92, s * 0.92, s * 0.92, 0); g.color(hex); const t = s * 0.12; if (y.rich) { for (const a of [-1, 1]) { for (const b of [-1, 1]) { g.box(a * (s - t) / 2, s / 2, b * (s - t) / 2, t, s, t, 0.012, 1, 1, 0.82); g.box(0, s / 2 + (a * (s - t)) / 2, (b * (s - t)) / 2, s - t * 2, t, t, 0.012, 1, 1, 0.86); g.box((b * (s - t)) / 2, s / 2 + (a * (s - t)) / 2, 0, t, t, s - t * 2, 0.012, 1, 1, 0.86); } } } else g.box(0, s / 2, 0, s, s * 0.2, s, 0, 1, 1, 0.8); g.pop();
}
/** Turned post: foot, belly, neck. Stands on y, height h. */
export function baluster(y: Yard, g: Forge, x: number, yy: number, z: number, h: number, r = 0.05) { if (!y.rich) { g.tube([[x, yy, z], [x, yy + h, z]], r * 0.8, 3, { caps: false }); return; } g.push(x, yy, z); g.lathe([[r, 0], [r * 0.5, h * 0.14], [r * 1.05, h * 0.36], [r * 0.45, h * 0.8], [r * 0.8, h]], y.F.big ? 4 : 5); g.pop(); }
/**
 * Ship's lantern hanging from its ring at (x, y, z); about 0.62 m tall at k = 1. Panes glow with the ship's light.
 */
export function shipLantern(y: Yard, g: Forge, x: number, yy: number, z: number, k = 1, standing = false) {
  const n = y.rich ? 7 : 5, metal = (kk = 1) => g.paint('gold', kk).mat('metal'); g.push(x, yy, z, 0.2, 0, 0, k); if (!standing) { metal(0.8); g.push(0, -0.05, 0, 0, Math.PI / 2).ring(0, 0, 0, 0.05, 0.012, y.rich ? 8 : 5, 3).pop(); }
  metal().lathe(y.rich ? [[0.2, -0.24], [0.21, -0.22], [0.15, -0.16], [0.07, -0.12], [0.055, -0.08], [0.02, -0.07]] : [[0.21, -0.24], [0.02, -0.07]], n); metal(0.9).lathe(y.rich ? [[0.05, -0.68], [0.1, -0.63], [0.17, -0.6], [0.18, -0.57], [0.15, -0.55]] : [[0.05, -0.68], [0.18, -0.57]], n);
  g.paint('glow', 1.05, 1).mat('plain').lathe([[0.135, -0.56], [0.165, -0.4], [0.16, -0.235]], n); if (y.rich) { metal(0.85); for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283; g.tube([[Math.cos(a) * 0.15, -0.57, Math.sin(a) * 0.15], [Math.cos(a) * 0.182, -0.4, Math.sin(a) * 0.182], [Math.cos(a) * 0.178, -0.22, Math.sin(a) * 0.178]], 0.014, 3, { caps: false }); } g.ring(0, -0.4, 0, 0.176, 0.011, n, 3); } g.pop();
}
/** Arched window facing local +z, bottom middle at the origin. */
export function pane(y: Yard, g: Forge, w: number, h: number, o: { frame?: () => void; bars?: number; glow?: number } = {}) {
  const r = w / 2, n = y.rich ? 6 : 3, arch: [number, number][] = [[r, 0]]; const top = h - r * 0.7; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; arch.push([Math.cos(a) * r, top + Math.sin(a) * r * 0.7]); } arch.push([-r, 0]); const fr = o.frame ?? (() => g.paint('gold').mat('metal'));
  // glass: brighter in the middle, as if a lamp stood behind it
  g.paint('glow', 1, o.glow ?? 0.62).mat('plain'); const N = arch.length; g.sheet(N - 1, 1, (i, j, t) => { t[0] = j ? arch[i][0] : 0; t[1] = j ? arch[i][1] : h * 0.42; t[2] = 0.03; t[5] = j ? 0.62 : 1.05; }, { flip: true });
  g.sheet(1, 1, (i, j, t) => { t[0] = (i ? 1 : -1) * r * (j ? 0.001 : 1); t[1] = j ? h * 0.42 : 0; t[2] = 0.03; t[5] = j ? 1.05 : 0.62; });
  fr(); g.tube(arch.map((p): V => [p[0], p[1], 0.04]), 0.045, y.rich ? 5 : 3, { up: [0, 0, 1], caps: false }); if (y.rich) { g.color(DARK).mat('wood'); g.box(0, h * 0.5, 0.045, 0.035, h * 0.98, 0.03, 0.008); for (let i = 1; i <= (o.bars ?? 2); i++) g.box(0, (i / ((o.bars ?? 2) + 1)) * top * 1.08, 0.045, w, 0.03, 0.03, 0.008); } else { g.color(DARK).box(0, h * 0.5, 0.045, 0.04, h, 0.02, 0).box(0, h * 0.45, 0.045, w, 0.04, 0.02, 0); } fr(); g.box(0, -0.05, 0.07, w + 0.2, 0.09, 0.16, 0.02);
}
/** Curl of carved foliage: a spiral tube that starts at p heading up (in the local xy plane). dir = 1 curls to the right. */
export function curl(y: Yard, g: Forge, p: V, size: number, dir = 1, turns = 1.35, r = 0.16, start = Math.PI) {
  const n = y.rich ? 14 : 7, pts: V[] = [], rad: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, a = start - t * turns * 6.283, R = size * (1 - t * 0.82); pts.push([p[0] + dir * (Math.cos(a) * R + size), p[1] + Math.sin(a) * R, p[2]]); rad.push(size * r * (1 - t * 0.45)); } g.tube(pts, rad, y.rich ? 6 : 4, { up: [0, 0, 1] });
}
