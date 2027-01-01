import { add, bell, bump, clamp, cross, curve, dot, fbm, len, mix, mul, noise, sat, Sdf, smooth, sub, unit, V3 } from '../../kit';
import type { Piece, Pic } from '../../grid';
import { MB } from '../../../../src/render/mer/bones';
import { B } from '../../../../src/render/bones';
import { roll } from './scales';

type At = (u: number, v: number) => V3;
type Bind3 = [number, number, number];
export const mirror = (q: Piece): Piece[] => [q, { ...q, flip: !q.flip, at: (u, v) => { const p = q.at(u, v); return [-p[0], p[1], p[2]]; }, bind: (u, v, p) => { const b = q.bind(u, v, [-p[0], p[1], p[2]]); return [other(b[0]), other(b[1]), b[2]]; } }];
const PAIRS: [number, number][] = [[B.uarmL, B.uarmR], [B.farmL, B.farmR], [B.handL, B.handR], [B.fingL, B.fingR], [B.twistL, B.twistR], [MB.hipL, MB.hipR], [MB.earL, MB.earR], [MB.hair[2], MB.hair[4]], [MB.hair[3], MB.hair[5]]];
/** The same bone on the other side. */
export const other = (b: number) => { for (const [l, r] of PAIRS) { if (b === l) return r; if (b === r) return l; } return b; };

/** A soft tube along the curve P: half width w and half thickness t along it (0..1); `up` is the way the flat side looks. */
export function lock(P: V3[], w: (v: number) => number, t: (v: number) => number, up: V3 | ((p: V3) => V3), n = 20): At {
  const C = curve(P, n), F: { S: V3; N: V3 }[] = []; for (let i = 0; i <= n; i++) { const T = unit(sub(C[Math.min(n, i + 1)], C[Math.max(0, i - 1)])), a = typeof up === 'function' ? up(C[i]) : up; let N = unit(sub(a, mul(T, dot(a, T)))); if (i && dot(N, F[i - 1].N) < 0.2) { const o = F[i - 1].N; N = unit(sub(o, mul(T, dot(o, T)))); } F.push({ S: cross(T, N), N }); }
  return (u, v) => { const k = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(k)), f = k - i, a = u * Math.PI * 2, s = Math.sin(a) * w(v), c = Math.cos(a) * t(v), A = F[i], Z = F[i + 1]; return [0, 1, 2].map((q) => mix(C[i][q], C[i + 1][q], f) + s * mix(A.S[q], Z.S[q], f) + c * mix(A.N[q], Z.N[q], f)) as V3; }; }
/** Only the seen half of such a tube: a strip that lies on something, its rims bent down. */
export const half = (f: At): At => (u, v) => f((u - 0.5) * 0.56 + 1, v);
/** Width of a lock: quickly wide, slowly to a point. */
export const taper = (w: number, from = 0.35, to = 0.05) => (v: number) => w * mix(from, 1, smooth(0, 0.3, v)) * mix(1, to, sat((v - 0.35) / 0.65) ** 1.7);

/** Points of a surface seen from an axis: the place where a ray from (0, y, cz) in direction `a` (0 = front) leaves `f`. */
export function shell(f: Sdf, cz = 0.5) { return (a: number, y: number, off = 0): V3 => { const dx = Math.sin(a), dz = -Math.cos(a); let t = 32; for (let i = 0; i < 60; i++) { const d = f(dx * t, y, cz + dz * t) - off; if (d < 0.003) break; t -= d * 0.8; if (t < 2) break; } return [dx * t, y, cz + dz * t]; }; }

// ───────── pictures that many parts need ─────────
/** Strands of hair along the picture, bundled into smaller locks; tips lighter (second colour). */
export const strandPic = (of: number, w = 84, h = 224, seed = 1, tips = 0.9): Pic => { const wave = (s: number, t: number) => s + 0.02 * Math.sin(t * 9 + seed), up = (s: number, t: number) => { const q = wave(s, t) * 7, c = Math.abs((((q % 1) + 1) % 1) - 0.5) * 2, n = noise(wave(s, t) * 42, t * 5, seed * 3.1), m = noise(wave(s, t) * 18, t * 3, seed * 5.7 + 2); return 0.34 * (1 - c ** 2.2) + 0.13 * n + 0.13 * m; };
  return { w, h, of, up, paint: (o, s, t) => { const H = up(s, t), n = fbm(wave(s, t) * 24, t * 4, seed, 2); o.b = tips * smooth(0.45, 1, t + 0.25 * (n - 0.5)); o.shade = (0.55 + 1.0 * H) * (0.8 + 0.45 * n) * mix(0.62, 1, smooth(0, 0.16, t)); o.gloss = 0.3 + 0.5 * n; } }; };
/** Three strands plaited, once round the tube and `n` crossings long. */
export const plaitPic = (of: number, w = 72, h = 128, n = 5): Pic => { const k = (s: number, t: number) => { const a = (s * 2) % 1, x = Math.abs(a - 0.5) * 2, v = t * n + 0.5 * (s > 0.5 ? 1 : 0), f = v + 0.55 * x; const fr = f - Math.floor(f); return { h: Math.sin(Math.PI * fr) ** 0.55 * (1 - 0.35 * x * x), fr, x, id: Math.floor(f) }; };
  return { w, h, of, up: (s, t) => { const q = k(s, t); return 0.75 * q.h + 0.1 * noise(q.fr * 9 + q.id * 3, q.x * 2.5, s > 0.5 ? 4 : 1); }, paint: (o, s, t) => { const q = k(s, t), m = noise(q.fr * 11 + q.id * 3, q.x * 2, 2); o.shade = (0.45 + 0.65 * q.h) * (0.78 + 0.45 * m); o.gloss = 0.3 + 0.4 * m; } }; };
/** A pearl; third colour. */
export const pearlPic = (of: number): Pic => ({ w: 24, h: 24, of, up: () => 0, paint: (o, s, t) => { o.c = 1; o.shade = 0.9 + 0.2 * t + 0.05 * Math.sin(s * 12); o.gloss = 0.9; } });
/** A scallop: ribs that run from the hinge (t = 0) to the rim; third colour with bands of the fourth. */
export const scallopPic = (of: number, w = 64, h = 64, ribs = 9): Pic => ({ w, h, of, up: (s, t) => 0.2 * (0.5 + 0.5 * Math.cos(s * ribs * Math.PI * 2)) * smooth(0, 0.3, t) + 0.05 * Math.sin(t * 40) * t, paint: (o, s, t) => { const c = 0.5 + 0.5 * Math.cos(s * ribs * Math.PI * 2), b = smooth(0.45, 0.6, 0.5 + 0.5 * Math.sin(t * 15 + 0.6 * Math.sin(s * 9))) * 0.75 + 0.3 * (1 - t); o.d = sat(b); o.c = 1 - o.d; o.shade = (0.7 + 0.4 * c) * (0.85 + 0.2 * t); o.gloss = 0.6; } });
/** A small sea flower, t = 0 in the middle: pale heart, petals of the fourth colour. */
export const flowerPic = (of: number): Pic => ({ w: 40, h: 40, of, up: (s, t) => 0.2 * (0.5 - 0.5 * Math.cos(s * 10 * Math.PI)) * t, paint: (o, s, t) => { o.c = smooth(0.42, 0.25, t) + 0.5 * smooth(0.8, 1, t); o.d = 1 - sat(o.c); o.shade = mix(1.25, 0.7 + 0.4 * (0.5 - 0.5 * Math.cos(s * 10 * Math.PI)), smooth(0.1, 0.5, t)); o.gloss = 0.3; } });
/** Twisted cord or knobbly coral, fourth colour. */
export const cordPic = (of: number, d = 1): Pic => ({ w: 24, h: 48, of, up: (s, t) => 0.12 * (0.5 + 0.5 * Math.sin((s * 2 + t * 9) * Math.PI * 2)), paint: (o, s, t) => { o.d = d; const k = 0.5 + 0.5 * Math.sin((s * 2 + t * 9) * Math.PI * 2); o.shade = 0.6 + 0.5 * k; o.gloss = 0.3; } });

// ───────── small things ─────────
type Where = { bind: Piece['bind']; sway?: number };
export const pearl = (c: V3, r: number, pic: number, w: Where, near = [7, 4]): Piece => ({ nu: near[0], nv: near[1], mid: [0, 0], far: [0, 0], pic, at: (u, v) => { const a = u * Math.PI * 2, e = v * Math.PI; return [c[0] + Math.sin(e) * Math.sin(a) * r, c[1] + Math.cos(e) * r, c[2] - Math.sin(e) * Math.cos(a) * r]; }, bind: w.bind, sway: w.sway ? () => w.sway! : undefined, flip: false });
/** A frame from the way something looks and its upper side. */
const basis = (out: V3, up: V3) => { const z = unit(out), x = unit(cross(up, z)), y = cross(z, x); return (c: V3, a: number, b: number, d: number): V3 => add(c, add(add(mul(x, a), mul(y, b)), mul(z, d))); };
/** Scallop: hinge at c, opening along `up`, bulging towards `out`. */
export const scallop = (c: V3, r: number, out: V3, up: V3, pic: number, w: Where, n = [8, 4], deep = 0.34, uv?: Piece['uv']): Piece => { const F = basis(out, up); return { nu: n[0], nv: n[1], mid: [2, 2], far: [0, 0], pic, uv, flip: false, at: (u, v) => { const a = (u - 0.5) * 2.5, q = r * v * (1.05 - 0.14 * (2 * u - 1) ** 2); return F(c, Math.sin(a) * q * 0.98, Math.cos(a) * q, r * deep * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.06)) * (1 - 0.5 * (2 * u - 1) ** 2) + 0.05 * r * Math.cos(u * 16 * Math.PI) * v * 0); }, bind: w.bind, sway: w.sway ? () => w.sway! : undefined }; };
export const flower = (c: V3, r: number, out: V3, pic: number, w: Where, petals = 5): Piece => { const F = basis(out, Math.abs(unit(out)[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]); return { nu: petals * 3, nv: 2, mid: [3, 2], far: [0, 0], pic, /* blunt petals: two corners out, one in */ at: (u, v) => { const a = u * Math.PI * 2, k = Math.abs(((u * petals) % 1) - 0.5) * 2, o = smooth(1, 0.5, k), q = r * v * mix(1, 0.55 + 0.45 * o, v); return F(c, -Math.sin(a) * q, Math.cos(a) * q, r * v * v * (0.3 + 0.28 * o)); }, bind: w.bind, sway: w.sway ? () => w.sway! : undefined, flip: true }; };
/** A round cord through P. */
export const cord = (P: V3[], r: number | ((v: number) => number), pic: number, bind: Piece['bind'], n = [5, 10], o: Partial<Piece> = {}): Piece => { const f = typeof r === 'number' ? () => r : r; return { nu: n[0], nv: n[1], mid: [0, 0], far: [0, 0], pic, at: lock(P, f, f, [0.13, 0.31, -0.94]), bind, ...o }; };

// ───────── hanging on bones ─────────
/** Hair: root on the head, then the two bones of its group (0 behind, 1 left, 2 right). `free`: where along it the first bone takes over. */
export const hairBind = (g: 0 | 1 | 2, free = 0.25): Piece['bind'] => { const a = MB.hair[g * 2], b = MB.hair[g * 2 + 1]; return (_u, v) => (v < 0.55 ? [B.head, a, smooth(free * 0.3, 0.55, v)] : [a, b, smooth(0.55, 1, v) * 0.9]); };
export const onHead: Piece['bind'] = () => [B.head, B.head, 0];
export const only = (b: number): Piece['bind'] => () => [b, b, 0];
export { bell, bump, len, noise, roll }; export type { Bind3 };
