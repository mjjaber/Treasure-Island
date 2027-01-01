import * as THREE from 'three';
import { Rng, noise2 } from '../../../core/rng';
import { lerp, sat, smooth, TAU } from '../../../core/math';
import { Flight, Horn, hornAt, Rungs, Span, spanAt } from '../../../world/isles/green/lay';
import { LEAF, rgb, V } from '../../flora';
import { S } from '../../surf';
import { tileUV, Tile } from '../../leafart';
import { mixHex, Sculpt, tone, V3 } from '../../sculpt';
import type { Ctx } from '../../ctx';
import { brick, Skin, Stuff, vary } from '../stuff';
import { add, cross, dot, dress, len, sub, tag, unit } from '../stuff/mesh';
import { rigOf } from '../stuff/move';

/** Building blocks that the three green islands share: horns of stone or bone, masonry, painted figures, big leaves, and parts that move. */

// ── horns: thorns of stone, ribs of bone ──
export interface HornLook { /** colour at the foot, in the middle, at the tip */ c: [number, number, number]; /** rings around it per metre, and how deep they are */ rings?: number; deep?: number; /** grooves along it */ flutes?: number; /** flattened: depth over width */ flat?: number; seg?: number; rows?: number; /** corner detail of its surface, metres */ rough?: number; }
/** The skin of a horn as rows of points, from under the ground to its tip (or to where it broke). */
export function hornSkin(p: Horn, o: HornLook, q: number, inner = 0) {
  const sd = p.seed ?? 1, N = Math.max(5, Math.round((o.rows ?? 26) * (q < 1 ? q * 0.9 : 1))), M = Math.max(5, Math.round((o.seg ?? 16) * (q < 1 ? q * 0.9 : 1))), end = 1 - (p.cut ?? 0), R: V3[][] = [], K: number[] = []; for (let i = 0; i <= N; i++) {
    const u = -0.06 + (end + 0.06) * Math.pow(i / N, 0.92), a = hornAt(p, Math.max(0, u)), b = hornAt(p, Math.max(0, u) + 0.01), c: V3 = [a[0], u < 0 ? a[1] + u * p.h : a[1], a[2]], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), f: V3 = [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)], side = unit(cross(f, t)), fr = unit(cross(t, side)), row: V3[] = [];
    const foot = 1 + 0.35 * smooth(0.12, -0.03, u), v = u * p.h * (o.rings ?? 0.8) + 0.25 * Math.sin(sd), saw = v - Math.floor(v), lip = (o.deep ?? 0.05) * (saw - 0.5) * (1 - u * 0.5); for (let j = 0; j <= M; j++) {
      const A = ((j % M) / M) * TAU, s = Math.sin(A), k = Math.cos(A), fl = o.flutes ?? 7, n = noise2(A * 1.3 + sd * 3 + (A > Math.PI ? 50 : 0), u * p.h * 0.35 + sd, 3) - 0.5, r = (a[3] - inner) * foot * (1 + lip * 2 + 0.035 * Math.cos(A * fl + Math.sin(u * 5 + sd) * 0.7) * (1 - u) + 0.1 * (s * s > 0 ? Math.pow(Math.max(0, k), 6) : 0) + (o.rough ?? 0.16) * n * smooth(1, 0.7, u));
      let P: V3 = [c[0], c[1], c[2]]; P = add(P, side, s * r); P = add(P, fr, k * r * (o.flat ?? 0.86)); if (i === N && p.cut) P = add(P, t, (noise2(A * 1.4 + sd, 2.2, 8) - 0.35) * p.r * 1.3); row.push(P); } R.push(row); K.push(u); }
  return { R, K, M };
}
const shade = (p: Horn, o: HornLook, u: number, A: number, y: number) => { const sd = p.seed ?? 1, v = u * p.h * (o.rings ?? 0.8) + 0.25 * Math.sin(sd), saw = v - Math.floor(v), c = u < 0.45 ? mixHex(o.c[0], o.c[1], smooth(0, 0.45, u)) : mixHex(o.c[1], o.c[2], smooth(0.45, 1, u)), g = Math.cos(A * (o.flutes ?? 7) + Math.sin(u * 5 + sd) * 0.7), n = noise2(A * 2 + sd, y * 0.5, 6); return tone(c, (0.8 + 0.2 * smooth(0, 0.35, saw)) * (0.9 + 0.1 * g) * (0.84 + 0.32 * n)); };
/** A whole horn. */
export function horn(s: Stuff, p: Horn, o: HornLook, moss: number, bag: 'rock' | 'base' = 'rock', holes: { c: V3; r: V3 }[] = []) {
  const g = new Sculpt(s.q), { R, K, M } = hornSkin(p, o, s.q), col = (i: number, j: number, q: V3) => shade(p, o, K[i], (j / M) * TAU, q[1]); g.grid(R, { closed: true, flip: false, along: true, col });
  if (p.cut) { const top = R[R.length - 1], m: V3 = [0, 0, 0]; for (let j = 0; j < M; j++) for (let k = 0; k < 3; k++) m[k] += top[j][k] / M; const in1 = top.map((q) => { const d = sub(m, q); return add(add(q, d, 0.3), [0, -1, 0], p.r * 0.22); }), in2 = top.map((): V3 => [m[0], m[1] - p.r * 0.5, m[2]]); g.grid([top, in1, in2], { closed: true, col: (i) => tone(mixHex(o.c[1], o.c[2], 0.5), [0.95, 0.62, 0.4][i]) }); }
  if (bag === 'base') { s.put(g); return; } let geo = g.build(); if (holes.length) geo = punch(geo, holes); s.geo('rock', dress(geo, moss, s.green, false));
}
/** Cut round holes into a skin: triangles inside go, corners at the edge move onto it. */
export function punch(g: THREE.BufferGeometry, holes: { c: V3; r: V3 }[]) {
  const P = g.getAttribute('position') as THREE.BufferAttribute, I = g.index!, out: number[] = [], ins = new Uint8Array(P.count), at = (i: number, h: { c: V3; r: V3 }) => Math.hypot((P.getX(i) - h.c[0]) / h.r[0], (P.getY(i) - h.c[1]) / h.r[1], (P.getZ(i) - h.c[2]) / h.r[2]);
  for (let i = 0; i < P.count; i++) for (const h of holes) if (at(i, h) < 1) ins[i] = 1; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2); if (!(ins[a] && ins[b] && ins[c])) out.push(a, b, c); }
  for (let i = 0; i < P.count; i++) if (ins[i]) for (const h of holes) { const d = at(i, h); if (d >= 1) continue; const k = 1 / Math.max(0.2, d); P.setXYZ(i, h.c[0] + (P.getX(i) - h.c[0]) * k, h.c[1] + (P.getY(i) - h.c[1]) * k, h.c[2] + (P.getZ(i) - h.c[2]) * k); } g.setIndex(out); return g;
}

// ── masonry: only the sides of a stone that one can see ──
/** One face stone: a pillow with soft edges. c middle, x and y half sides (vectors), n outwards, b bevel. */
export function pillow(g: Skin, c: V3, x: V3, y: V3, n: V3, b: number, hex: number, a = 0) {
  const lx = len(x), ly = len(y), kx = 1 - b / lx, ky = 1 - b / ly, P = (i: number, j: number, k: number, l: number, d: number): V3 => [c[0] + x[0] * i * k + y[0] * j * l + n[0] * d, c[1] + x[1] * i * k + y[1] * j * l + n[1] * d, c[2] + x[2] * i * k + y[2] * j * l + n[2] * d], C: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]], ux = unit(x), uy = unit(y), low = tone(hex, 0.62);
  const top = C.map(([i, j]) => g.v(P(i, j, kx, ky, 0), unit(add(add(n, ux, i * 0.16), uy, j * 0.16)), hex, a)), flip = dot(cross(x, y), n) < 0, put = (...q: number[]) => { if (flip) q.reverse(); g.f(...q); }; put(...top);
  for (let k = 0; k < 4; k++) { const [i, j] = C[k], [i2, j2] = C[(k + 1) % 4], m = unit(add(add(n, ux, (i + i2) * 0.55), uy, (j + j2) * 0.55)), p0 = g.v(P(i, j, 1, 1, -b * 1.5), m, low, a), p1 = g.v(P(i2, j2, 1, 1, -b * 1.5), m, low, a), q0 = g.v(P(i, j, kx, ky, 0), m, hex, a), q1 = g.v(P(i2, j2, kx, ky, 0), m, hex, a); put(p0, p1, q1, q0); }
}
/** A wall of fitted stones from a to b (feet), up to `h`, leaning back by `lean` per metre. Its outside is to the right of a-b. `gap` leaves stones out. */
export function courses(s: Stuff, g: Skin, R: Rng, a: V3, b: V3, h: number, o: { lean?: number; sh?: number; sw?: number; col?: number; gap?: (u: number, y: number) => boolean; worn?: number; b?: number; band?: number } = {}) {
  const d = sub(b, a), L = len(d), t = unit(d), n: V3 = [-t[2], 0, t[0]], lean = o.lean ?? 0.12, up = unit([-n[0] * lean, 1, -n[2] * lean]), nn = unit(add(n, [0, 1, 0], lean)), rows = Math.max(1, Math.round(h / (o.sh ?? 0.7))), rh = h / rows, sw = (o.sw ?? 1.35) * (s.tier > 1 ? 1 : 1.5), col = o.col ?? s.stone;
  for (let j = 0; j < rows; j++) { let u = -R.range(0, 0.5) * sw; while (u < L) { const w = sw * R.range(0.65, 1.3), u0 = Math.max(0, u), u1 = Math.min(L, u + w); u += w; if (u1 - u0 < 0.12) continue; const m = (u0 + u1) / 2, y = (j + 0.5) * rh; if (o.gap?.(m / L, y)) continue; const out = R.range(-0.035, 0.05) - (R.chance((o.worn ?? 0.1) * 0.5) ? R.range(0.05, 0.16) : 0), c = add(add(add(a, t, m), up, y), nn, out), tilt = R.range(-0.012, 0.012); pillow(g, c, add([t[0] * (u1 - u0) / 2, 0, t[2] * (u1 - u0) / 2], [0, 1, 0], tilt), [up[0] * rh / 2, up[1] * rh / 2, up[2] * rh / 2], nn, o.b ?? 0.05, vary(tone(col, (0.82 + 0.18 * smooth(0, 1.2, y)) * (j === rows - 1 ? 1.06 : 1)), R.next(), R.next())); } }
}
/** Slabs over a level area: f(u, v) in metres from a corner, `skip` leaves places out. */
export function slabs(s: Stuff, g: Skin, R: Rng, at: (x: number, z: number) => V3, w: number, d: number, size: number, col: number, skip?: (x: number, z: number) => boolean) {
  const nz = Math.round(d / size); for (let j = 0; j < nz; j++) { let x = -R.range(0, 0.6) * size; while (x < w) { const l = size * R.range(0.7, 1.35), x0 = Math.max(0, x), x1 = Math.min(w, x + l); x += l; if (x1 - x0 < 0.15) continue; const mx = (x0 + x1) / 2, mz = ((j + 0.5) * d) / nz; if (skip?.(mx, mz)) continue; const c = at(mx, mz), e = at(mx + (x1 - x0) / 2, mz), f = at(mx, mz + d / nz / 2); c[1] += R.range(-0.02, 0.012); pillow(g, c, sub(e, at(mx, mz)), sub(f, at(mx, mz)), [0, 1, 0], 0.035, vary(tone(col, R.range(0.92, 1.05)), R.next(), R.next())); } }
}

/** A light plank: six plain sides. Long side along `yaw` turned by a quarter. */
export const board = (g: Skin, R: Rng, c: V3, yaw: number, L: number, t: number, w: number, hex: number, tilt = 0) => brick(g, () => R.next(), c[0], c[1], c[2], L * R.range(0.96, 1.04), t, w * R.range(0.92, 1), yaw + R.range(-0.03, 0.03), hex, { b: 0, j: 0.006, tilt: [tilt + R.range(-0.02, 0.02), R.range(-0.02, 0.02)], dark: 0.6 });
/** Wood that has stood in the rain: brown to silver. */
export const wood = (R: Rng, c = 0x8a6a4a) => mixHex(tone(c, R.range(0.78, 1.16)), 0x8d8478, R.range(0, 0.55));
/** A pole. */
export const stick = (g: Sculpt, a: V3, b: V3, r: number, hex: number, seg = 5) => g.mat('bark', 1.5).color(hex).tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], [r * 1.05, r, r * 0.9], seg);
export const line = (g: Sculpt, P: V3[], r: number, hex = 0xb89b6c, seg = 4) => g.mat('thatch', 2.2).color(hex).tube(P, [r], seg, { open: true });
/** Give boards the look of wood: they are made with `Skin`, which knows no textures. */
export const grain = (g: Skin, lay: number) => { const q = g.build(), l = q.getAttribute('lay') as THREE.BufferAttribute, u = q.getAttribute('uv') as THREE.BufferAttribute, p = q.getAttribute('position'), n = q.getAttribute('normal'); (l.array as Uint8Array).fill(lay); for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); u.setXY(i, b > a && b > c ? p.getX(i) : a > c ? p.getZ(i) : p.getX(i), b > a && b > c ? p.getZ(i) : p.getY(i)); } return q; };
/** Steps worn hollow by feet: every tread of a few stones, the middle ones lower and paler. */
export function steps(s: Stuff, g: Skin, p: Flight, R: Rng, col: number) {
  const c = Math.cos(p.yaw), q = Math.sin(p.yaw), W = (r: number, u: number, f: number): V3 => [p.x + r * c - f * q, p.y + u, p.z - r * q - f * c], m = Math.max(2, Math.round(p.w / (s.tier > 1 ? 1.0 : 1.6))), X: V3 = [c, 0, -q], F: V3 = [-q, 0, -c], mul = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];
  for (let k = 0; k < p.n; k++) { let r = -p.w / 2; for (let j = 0; j < m; j++) { const w = j === m - 1 ? p.w / 2 - r : (p.w / m) * R.range(0.8, 1.2), x = r + w / 2; r += w; const mid = 1 - Math.min(1, Math.abs(x) / (p.w * 0.42)), low = 0.055 * mid + R.range(0, 0.018), y = (k + 1) * p.rise - low, hex = vary(tone(col, 0.94 + 0.16 * mid), R.next(), R.next()), t = -0.05 * mid; pillow(g, W(x, y, (k + 0.5) * p.run - 0.015), mul(X, w / 2 - 0.006), add(mul(F, p.run / 2 + 0.03), [0, 1, 0], 0.02 - t * 0.2), [0, 1, 0], 0.045, hex); pillow(g, W(x, y - p.rise / 2 - 0.01, k * p.run - 0.03 + R.range(-0.012, 0.012)), mul(X, -w / 2 + 0.006), [0, p.rise / 2 + 0.03, 0], mul(F, -1), 0.04, tone(hex, 0.9)); } }
  for (const e of [-1, 1]) { const A = W((e * p.w) / 2, -0.4, 0), B = W((e * p.w) / 2, -0.4, p.n * p.run), C = W((e * p.w) / 2, p.n * p.rise - 0.05, p.n * p.run), D = W((e * p.w) / 2, p.rise * 0.6, 0), n = mul(X, e), v = [A, B, C, D].map((z) => g.v(z, n, tone(col, 0.7))); e > 0 ? g.f(v[3], v[2], v[1], v[0]) : g.f(...v); }
}
/** A rope bridge: four ropes, hangers and boards, and here and there a board that is gone. It sways. */
export function span(s: Stuff, p: Span) {
  const R = new Rng(p.seed * 91), g = new Sculpt(s.q), b = new Skin(), dx = p.b[0] - p.a[0], dz = p.b[2] - p.a[2], L = Math.hypot(dx, dz), yaw = Math.atan2(-dx, -dz), rx = Math.cos(yaw), rz = -Math.sin(yaw), w = p.w / 2, at = (u: number, side: number, up: number): V3 => { const q = spanAt(p, u); return [q[0] + rx * side, q[1] + up, q[2] + rz * side]; }, n = Math.max(5, Math.round(L / (s.tier > 1 ? 1.15 : 2.2))), hand = (u: number) => 0.97 - 0.14 * Math.sin(u * Math.PI);
  for (const e of [-1, 1]) { line(g, Array.from({ length: n + 1 }, (_, i) => at(i / n, e * (w - 0.08), -0.05)), 0.036); line(g, Array.from({ length: n + 1 }, (_, i) => at(i / n, e * (w + 0.1), hand(i / n))), 0.03); for (let i = 1; i < n; i++) { const u = (i + R.range(-0.2, 0.2)) / n; line(g, [at(u, e * (w - 0.06), -0.04), at(u + R.range(-0.012, 0.012), e * (w + 0.1), hand(u) + 0.03)], 0.014, 0xa08458, 3); } }
  const N = Math.round(L / 0.36); let miss = false; for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; if (!miss && i > 1 && i < N - 2 && R.chance(0.13)) { miss = true; if (R.chance(0.5)) board(b, R, at(u, -w * 0.8, -0.4), yaw, 0.04, w * 1.5, 0.22, wood(R)); continue; } miss = false; const sl = Math.atan((at(u + 0.01, 0, 0)[1] - at(u - 0.01, 0, 0)[1]) / (L * 0.02)); board(b, R, at(u, R.range(-0.05, 0.05), -0.02), yaw, p.w, 0.045, 0.29, wood(R), sl); }
  const amp = Math.min(0.09, L * 0.007), f = (x: number, _y: number, z: number): number[] => { const u = sat(((x - p.a[0]) * dx + (z - p.a[2]) * dz) / (L * L)); return [amp * Math.sin(u * Math.PI), u * 2.2, 0, 0]; }; s.hang(g, f); s.geo('hung', tag(grain(b, S.wood), 'sw', 4, f));
  const q = new Sculpt(s.q); for (const [v, e] of [[p.a, 1], [p.b, -1]] as const) for (const k of [-1, 1]) { const x = v[0] + rx * k * (w + 0.14) + (dx / L) * -0.25 * e, z = v[2] + rz * k * (w + 0.14) + (dz / L) * -0.25 * e; stick(q, [x, Math.max(v[1] - 0.6, Math.min(v[1], s.ground(x, z)) - 0.6), z], [x + 0.03, v[1] + 1.24, z], 0.1, 0x775a40, 6); } s.put(q);
}
/** A ladder: two rails and rungs. */
export function climb(s: Stuff, p: Rungs) {
  const R = new Rng(7), g = new Sculpt(s.q), c = Math.cos(p.yaw), q = Math.sin(p.yaw), lean = p.rope ? 0 : Math.min(0.5, p.h * 0.1), at = (u: number, side: number): V3 => { const d = 0.28 - lean * u - (p.rope ? 0.1 : 0); return [p.x + side * c + d * q, p.y + u * (p.h + 0.75), p.z - side * q + d * c]; }; for (const e of [-1, 1]) p.rope ? line(g, [0, 0.25, 0.5, 0.75, 1].map((u) => at(u, e * 0.27 + 0.02 * Math.sin(u * 9))), 0.026) : stick(g, at(-0.04, e * 0.27), at(1, e * 0.25), 0.05, 0x775a40); const n = Math.round(p.h / 0.36); for (let i = 1; i <= n; i++) { const u = (i * 0.36) / (p.h + 0.75), a = at(u, -0.32), b = at(u, 0.32); a[1] += R.range(-0.02, 0.02); g.mat('wood', 2).color(wood(R)).tube([a, b], [0.027], 4); } if (p.rope) s.hang(g, (_x, Y) => [0.05 * Math.sin(sat((Y - p.y) / p.h) * Math.PI), 1, 0, 0]); else s.put(g);
}

// ── figures, painted or inlaid: flat shapes on a wall ──
export type P2 = [number, number];
/** A frame on a wall: where (x, y) of a picture lies, and which way the wall faces. */
export const frame = (c: V3, right: V3, up: V3) => { const n = unit(cross(right, up)); return { n, at: (x: number, y: number, h = 0.012): V3 => [c[0] + right[0] * x + up[0] * y + n[0] * h, c[1] + right[1] * x + up[1] * y + n[1] * h, c[2] + right[2] * x + up[2] * y + n[2] * h] }; };
export type Frame = ReturnType<typeof frame>;
/** A filled shape. Corners get a slightly different brightness, like paint that was rubbed on by hand. */
export function fill(g: Skin, f: Frame, pts: P2[], col: number, glow = 0, h = 0.012) { const v = pts.map(([x, y]) => new THREE.Vector2(x, y)), id = pts.map(([x, y], i) => g.v(f.at(x, y, h), f.n, tone(col, 0.88 + 0.24 * noise2(x * 6 + i, y * 6, 4)), glow)); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) (v[b].x - v[a].x) * (v[c].y - v[a].y) - (v[c].x - v[a].x) * (v[b].y - v[a].y) > 0 ? g.f(id[a], id[b], id[c]) : g.f(id[c], id[b], id[a]); }
/** A line of even or changing width. */
export function stroke(g: Skin, f: Frame, pts: P2[], w: number | ((u: number) => number), col: number, glow = 0, h = 0.014, loop = false) { const P = loop ? [...pts, pts[0]] : pts, n = P.length, L: P2[] = [], Q: P2[] = []; for (let i = 0; i < n; i++) { const a = P[loop && i === 0 ? n - 2 : Math.max(0, i - 1)], b = P[loop && i === n - 1 ? 1 : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (typeof w === 'number' ? w : w(i / (n - 1))) / 2, x = (-(b[1] - a[1]) / l) * k, y = ((b[0] - a[0]) / l) * k; L.push([P[i][0] + x, P[i][1] + y]); Q.push([P[i][0] - x, P[i][1] - y]); } const V = (q: P2, i: number) => g.v(f.at(q[0], q[1], h), f.n, tone(col, 0.9 + 0.2 * noise2(q[0] * 5 + i * 0.3, q[1] * 5, 9)), glow); let a = V(L[0], 0), b = V(Q[0], 0); for (let i = 1; i < n; i++) { const c = V(L[i], i), d = V(Q[i], i); g.f(b, d, c, a); a = c; b = d; } }
export const ring2 = (x: number, y: number, rx: number, ry = rx, n = 14, a0 = 0, a1 = TAU): P2[] => Array.from({ length: n + (a1 - a0 < TAU - 0.01 ? 1 : 0) }, (_, i) => { const a = a0 + (i / n) * (a1 - a0); return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
/** Move and scale a shape; a negative sx turns it round. */
export const put2 = (p: P2[], x: number, y: number, s: number, sx = 1, turn = 0): P2[] => p.map(([a, b]) => { const c = Math.cos(turn), q = Math.sin(turn), X = a * s * sx, Y = b * s; return [x + X * c - Y * q, y + X * q + Y * c]; });
/** A person in the old style: a wedge of a body, a round head, bent arms and legs. `up`: arms in the air. */
export function person(g: Skin, f: Frame, x: number, y: number, s: number, col: number, face = 1, up = 1, glow = 0) { const P = (p: P2[]) => put2(p, x, y, s, face); fill(g, f, P([[-0.13, 0.42], [0.13, 0.42], [0.2, 0.82], [0, 0.86], [-0.2, 0.82]]), col, glow); fill(g, f, P(ring2(0.02, 1.0, 0.1, 0.12, 9)), col, glow); stroke(g, f, P([[-0.07, 0.45], [-0.16, 0.22], [-0.1, 0], [-0.2, -0.01]]), 0.085 * s, col, glow); stroke(g, f, P([[0.07, 0.45], [0.19, 0.25], [0.14, 0], [0.27, 0.0]]), 0.085 * s, col, glow); stroke(g, f, P(up ? [[0.17, 0.79], [0.34, 0.86], [0.38, 1.12]] : [[0.17, 0.79], [0.3, 0.6], [0.45, 0.7]]), 0.07 * s, col, glow); stroke(g, f, P(up > 0.5 ? [[-0.17, 0.79], [-0.33, 0.9], [-0.3, 1.16]] : [[-0.17, 0.79], [-0.31, 0.62], [-0.24, 0.45]]), 0.07 * s, col, glow); }
export function toad(g: Skin, f: Frame, x: number, y: number, s: number, col: number, eye: number, glow = 0) { const P = (p: P2[]) => put2(p, x, y, s); fill(g, f, P([[-0.5, 0.05], [-0.56, 0.24], [-0.36, 0.5], [-0.22, 0.62], [-0.08, 0.52], [0.08, 0.52], [0.22, 0.62], [0.36, 0.5], [0.56, 0.24], [0.5, 0.05], [0.3, 0], [-0.3, 0]]), col, glow); for (const e of [-1, 1]) { fill(g, f, P(ring2(e * 0.22, 0.5, 0.085, 0.085, 9)), eye, glow, 0.02); stroke(g, f, P([[e * 0.44, 0.26], [e * 0.66, 0.1], [e * 0.5, -0.06], [e * 0.72, -0.08]]), 0.1 * s, col, glow); stroke(g, f, P([[e * 0.16, 0.06], [e * 0.24, -0.08]]), 0.09 * s, col, glow); } stroke(g, f, P([[-0.34, 0.27], [-0.14, 0.2], [0.14, 0.2], [0.34, 0.27]]), 0.05 * s, eye, glow, 0.022); }
export function monkey(g: Skin, f: Frame, x: number, y: number, s: number, col: number, eye: number, glow = 0) { const P = (p: P2[]) => put2(p, x, y, s); fill(g, f, P([[-0.2, 0], [-0.24, 0.3], [-0.12, 0.44], [0.14, 0.42], [0.22, 0.24], [0.2, 0]]), col, glow); fill(g, f, P(ring2(0.03, 0.58, 0.2, 0.18, 12)), col, glow); for (const e of [-1, 1]) { fill(g, f, P(ring2(0.03 + e * 0.23, 0.6, 0.08, 0.09, 8)), col, glow); fill(g, f, P(ring2(0.03 + e * 0.075, 0.6, 0.042, 0.05, 7)), eye, glow, 0.02); } stroke(g, f, P([[0, 0.49], [0.06, 0.49]]), 0.035 * s, eye, glow, 0.02); stroke(g, f, P([[0.18, 0.06], [0.42, 0.04], [0.56, 0.22], [0.5, 0.46], [0.36, 0.48], [0.35, 0.36]]), (u) => s * (0.085 - 0.03 * u), col, glow); stroke(g, f, P([[-0.18, 0.34], [-0.4, 0.22], [-0.36, 0.0]]), 0.085 * s, col, glow); stroke(g, f, P([[-0.14, 0.04], [-0.2, -0.06], [0.14, -0.06], [0.16, 0.05]]), 0.1 * s, col, glow); }
export function bird(g: Skin, f: Frame, x: number, y: number, s: number, col: number, eye: number, glow = 0) { const P = (p: P2[]) => put2(p, x, y, s); fill(g, f, P([[-0.55, 0.02], [-0.5, 0.14], [-0.16, 0.16], [-0.02, 0.38], [0.02, 0.58], [0.14, 0.66], [0.27, 0.6], [0.29, 0.48], [0.25, 0.3], [0.2, 0.1], [0.02, -0.02], [-0.2, 0.02]]), col, glow); fill(g, f, P([[0.26, 0.6], [0.5, 0.56], [0.58, 0.42], [0.44, 0.47], [0.28, 0.48]]), eye, glow); fill(g, f, P(ring2(0.17, 0.57, 0.045, 0.045, 7)), eye, glow, 0.02); stroke(g, f, P([[-0.34, 0.1], [-0.05, 0.12], [0.1, 0.3]]), 0.04 * s, eye, glow, 0.02); for (const e of [0.02, 0.13]) stroke(g, f, P([[e, 0.02], [e + 0.02, -0.12], [e + 0.1, -0.13]]), 0.045 * s, col, glow); }
export const waves = (g: Skin, f: Frame, x0: number, x1: number, y: number, a: number, w: number, col: number, glow = 0, step = 0.34) => { const n = Math.max(4, Math.round(((x1 - x0) / step) * 6)); stroke(g, f, Array.from({ length: n + 1 }, (_, i): P2 => { const x = lerp(x0, x1, i / n); return [x, y + a * Math.sin((x / step) * TAU)]; }), w, col, glow); };
export const spiral = (x: number, y: number, r: number, turns = 2.2, n = 26, a0 = 0): P2[] => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = a0 + u * turns * TAU, q = r * (1 - u * 0.92); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });

// ── leaves ──
/** One big leaf in world metres: stalk end p, direction az, rising by `el`, drooping; the tile's own shape. */
export const frond = (s: Stuff, p: V, az: number, el: number, L: number, w: number, droop: number, tile: Tile, c0: number, c1: number, R: Rng, sway = 0.3, fold = 0.35) => s.leaves.frond(p, az, el, L, w, droop, tile, rgb(c0), rgb(c1), s.tier > 1 ? 5 : 3, R.next(), { fold, sway });
/** A strip of a leaf picture that hangs from p. */
export function hang(s: Stuff, p: V, L: number, w: number, a: number, tile: Tile, c0: V, c1: V, r: number, n = 3, sway = 0.6) { const f = s.leaves, t = tileUV(tile), x = Math.cos(a) * w, z = Math.sin(a) * w; let pv: number[] = []; for (let i = 0; i <= n; i++) { const q = i / n, row = [-1, 1].map((e) => f.vert(p, [x * e * (1 - 0.25 * q), -L * q, z * e * (1 - 0.25 * q)], LEAF, [z * 2, 0.55, -x * 2], r, [lerp(c0[0], c1[0], q), lerp(c0[1], c1[1], q), lerp(c0[2], c1[2], q)], sat(q * sway), lerp(t.u0, t.u1, q), e < 0 ? t.v0 : t.v1)); if (i) { f.face(pv[0], row[0], row[1]); f.face(pv[0], row[1], pv[1]); } pv = row; } }

// ── parts that move ──
export type Part = ReturnType<typeof rigOf>['movers'][number];
/** Something that moves: `set` may write its matrix (`m.B`, already about its own point through `turn`) and its light `gl(0..1)`. */
export function part(s: Stuff, key: string, o: V3, geos: THREE.BufferGeometry[], set: (c: Ctx, first: boolean, turn: (x: number, y: number, z: number, rx?: number, ry?: number, rz?: number, sy?: number) => void, light: (k: number) => void) => void) {
  const r = rigOf(s.k), i = r.movers.length, E = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), A = new THREE.Matrix4().makeTranslation(-o[0], -o[1], -o[2]), turn = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sy = 1) => { const k = 1 / Math.sqrt(sy); r.uB[i].compose(p.set(o[0] + x, o[1] + y, o[2] + z), q.setFromEuler(E.set(rx, ry, rz)), sc.set(k, sy, k)).multiply(A); }, light = (k: number) => { r.uGl[i] = k; };
  r.movers.push({ o, yaw: 0, v: 0, key, g: 1, last: NaN, i, set: (_m, c, first) => { if (first) turn(0, 0, 0); set(c, first, turn, light); } }); for (const g of geos) r.geos.push(tag(g, 'bone', 1, () => [i]));
}
/** Stone for a moving part. */
export const stone = (s: Stuff, g: Skin | Sculpt, moss = 0.3) => dress(g instanceof Skin ? g.build() : g, moss, s.green);
