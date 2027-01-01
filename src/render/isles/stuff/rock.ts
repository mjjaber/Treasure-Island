import type * as THREE from 'three';
import { noise2, Rng } from '../../../core/rng';
import { clamp, smooth } from '../../../core/math';
import type { Body, RockP } from '../../../world/isles/stuff';
import { mixHex, tone } from '../../sculpt';
import { Skin } from './mesh';

/**
 * Natural rock. A few rough blocks (see `stack`, `arch`, `cliff`, `pile`, `cave` on the world side) are melted together into one body,
 * then broken again the way stone breaks: into beds of different hardness, and each bed into blocks with cracks between them.
 * The surface is found on a grid and pulled onto the faces, so that edges stay crisp. Work is handed back now and then (`yield`).
 */
interface B2 extends Body { c: number; s: number; rc: number; rs: number; rad: number; R: number; }
const hash = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const prep = (b: Body): B2 => { const e = b.e ?? 0.3, m = Math.min(b.rx, b.ry, b.rz); return { ...b, c: Math.cos(b.yaw ?? 0), s: Math.sin(b.yaw ?? 0), rc: Math.cos(b.roll ?? 0), rs: Math.sin(b.roll ?? 0), rad: m * (0.12 + e * 0.86), R: Math.hypot(b.rx, b.ry, b.rz) }; };

export function* rockGeo(p: RockP & { seed?: number }, o: { rock: number; rock2: number; green: number; cell: number; ground: (x: number, z: number) => number; plain?: boolean }): Generator<unknown, THREE.BufferGeometry> {
  const bs = p.bodies.map(prep), hs = (p.holes ?? []).map(prep), seed = p.seed ?? Math.round(bs[0].x * 3 + bs[0].z * 7), C = o.cell, bed = p.bed ?? 1.1, R = new Rng(seed), ox = R.range(-50, 50);
  let big = 0; for (const b of bs) big = Math.max(big, Math.min(b.rx, b.ry, b.rz)); const sc = clamp(big / 2.6, 0.22, 1), T = bed * clamp(big / 2, 0.45, 1), bw = 2.1 * clamp(big / 2.4, 0.3, 1.25);
  let top = 0; // how much the last point asked for looks upward
  /** Distance to the smooth body, without breaks. */
  const soft = (x: number, y: number, z: number) => {
    let d = 1e9; const k = 0.55 * sc; for (const b of bs) { const dx = x - b.x, dz = z - b.z, dy = y - b.y; if (dx * dx + dy * dy + dz * dz > (b.R + d + 1) * (b.R + d + 1) && d < 1e8) continue; const lx = dx * b.c - dz * b.s, qx = Math.abs(lx * b.rc - dy * b.rs) - b.rx + b.rad, qy = Math.abs(lx * b.rs + dy * b.rc) - b.ry + b.rad, qz = Math.abs(dx * b.s + dz * b.c) - b.rz + b.rad, mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0), e = Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - b.rad; const t = e < d ? (dy > 0 ? smooth(-0.5, 0.35, qy - Math.max(qx, qz)) : 0) : top; if (Math.abs(e - d) < k) { const h = 0.5 + (0.5 * (d - e)) / k; d = d * (1 - h) + e * h - k * h * (1 - h); } else d = Math.min(d, e); top = t; }
    return d;
  };
  const hole = (x: number, y: number, z: number) => { let d = 1e9; for (const b of hs) { const dx = x - b.x, dz = z - b.z, qx = Math.abs(dx * b.c - dz * b.s) - b.rx + b.rad, qy = Math.abs(y - b.y) - b.ry + b.rad, qz = Math.abs(dx * b.s + dz * b.c) - b.rz + b.rad, mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0); d = Math.min(d, Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - b.rad); } return d; };
  /** How far the stone is broken back here. */
  const broken = (x: number, y: number, z: number) => {
    const wob = (noise2(x * 0.13 + ox, z * 0.13, seed) - 0.5) * 2.2 * sc + x * 0.05 + z * 0.03, v = (y + wob) / T + ((noise2(y * 0.5, 3.3, seed) - 0.5) * 0.5), n = Math.floor(v), f = v - n, hard = hash(n, seed, 5), px = x / bw + hard * 7.3 + (noise2(y * 0.6, z * 0.35, seed + 4) - 0.5) * 0.35, pz = z / bw + hard * 3.1; const ix = Math.floor(px), iz = Math.floor(pz); let a = 9, b = 9, id = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const h = hash(ix + i, iz + j, n + seed), g = hash(ix + i, iz + j, n + seed + 77), dx = ix + i + 0.15 + h * 0.7 - px, dz = iz + j + 0.15 + g * 0.7 - pz, d = Math.abs(dx) + Math.abs(dz) + Math.max(Math.abs(dx), Math.abs(dz)); if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d; }
    const crack = smooth(0.24, 0.02, b - a) * 0.2, notch = smooth(0.17, 0.0, f) * 0.17 + smooth(0.86, 1, f) * 0.07; return (hard * 0.42 + id * 0.44 + notch + crack) * sc;
  };
  const field = (x: number, y: number, z: number) => { let d = soft(x, y, z); if (d < 1.6 && d > -1.6) { const t = top; d += broken(x, y, z) * (1 - t * 0.86) - 0.18 * sc + (noise2(x * 0.42 + y * 0.3, z * 0.42 - y * 0.2, seed + 2) - 0.5) * 0.34 * sc * (1 - t * 0.5); } if (hs.length) { const h = -hole(x, y, z) + 0.1; if (h > d - 1.2) { const w = h - (d > -1.2 ? 0 : 0) + (noise2(x * 0.5 + y * 0.4, z * 0.5, seed + 9) - 0.5) * 0.5 - (broken(x, y, z) - 0.35 * sc) * 0.55; if (w > d) d = w; } } return d; };

  // the box everything fits in, cut off a little below the ground
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (const b of bs) { const rx = b.rx * b.rc + b.ry * Math.abs(b.rs), ry = b.ry * b.rc + b.rx * Math.abs(b.rs), w = Math.abs(b.c) * rx + Math.abs(b.s) * b.rz, d = Math.abs(b.s) * rx + Math.abs(b.c) * b.rz; x0 = Math.min(x0, b.x - w); x1 = Math.max(x1, b.x + w); z0 = Math.min(z0, b.z - d); z1 = Math.max(z1, b.z + d); y0 = Math.min(y0, b.y - ry); y1 = Math.max(y1, b.y + ry); }
  let low = 1e9; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) low = Math.min(low, o.ground(x0 + ((x1 - x0) * i) / 6, z0 + ((z1 - z0) * j) / 6)); y0 = Math.max(y0, low - 1.6); const pad = C * 1.5; x0 -= pad; y0 -= pad * 0.4; z0 -= pad; const nx = Math.ceil((x1 + pad - x0) / C) + 1, ny = Math.ceil((y1 + pad - y0) / C) + 1, nz = Math.ceil((z1 + pad - z0) / C) + 1, N = nx * ny * nz;
  const F = new Float32Array(N).fill(NaN), at = (i: number, j: number, k: number) => (k * ny + j) * nx + i, val = (i: number, j: number, k: number) => { const q = at(i, j, k); let v = F[q]; if (v !== v) v = F[q] = field(x0 + i * C, y0 + j * C, z0 + k * C); return v; };
  const gy = new Float32Array(nx * nz); for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) gy[k * nx + i] = o.ground(x0 + i * C, z0 + k * C);
  // crossings of the surface with the edges of the grid, each handed to the four cells around it
  const head = new Int32Array(N).fill(-1), next: number[] = [], who: number[] = [], cp: number[] = [], cn: number[] = [], Q: number[] = [], S = 4, far = (S * C * Math.sqrt(3)) / 2 + 1.25 * sc + 0.1; let t0 = performance.now();
  const give = (c: number, e: number) => { next.push(head[c]); who.push(e); head[c] = next.length - 1; };
  for (let bk = 0; bk < nz - 1; bk += S) for (let bj = 0; bj < ny - 1; bj += S) { for (let bi = 0; bi < nx - 1; bi += S) {
    const mx = x0 + (bi + S / 2) * C, my = y0 + (bj + S / 2) * C, mz = z0 + (bk + S / 2) * C; if (my + S * C < o.ground(mx, mz) - 1.5) continue; const m = soft(mx, my, mz); if (m > far) continue; if (m < -far && (!hs.length || hole(mx, my, mz) > far)) continue;
    for (let k = bk; k < Math.min(bk + S, nz - 1); k++) for (let j = bj; j < Math.min(bj + S, ny - 1); j++) for (let i = bi; i < Math.min(bi + S, nx - 1); i++) {
      if (y0 + j * C < gy[k * nx + i] - 0.9) continue; const a = val(i, j, k);
      for (let ax = 0; ax < 3; ax++) { const b = ax === 0 ? val(i + 1, j, k) : ax === 1 ? val(i, j + 1, k) : val(i, j, k + 1); if (a < 0 === b < 0) continue; if ((ax !== 0 && !i) || (ax !== 1 && !j) || (ax !== 2 && !k)) continue;
        const u = a / (a - b), x = x0 + (i + (ax === 0 ? u : 0)) * C, y = y0 + (j + (ax === 1 ? u : 0)) * C, z = z0 + (k + (ax === 2 ? u : 0)) * C, h = C * 0.16, f = field(x, y, z); let gx = field(x + h, y, z) - f, gq = field(x, y + h, z) - f, gz = field(x, y, z + h) - f; const l = Math.sqrt(gx * gx + gq * gq + gz * gz) || 1; gx /= l; gq /= l; gz /= l; const e = cp.length / 3; cp.push(x, y, z); cn.push(gx, gq, gz);
        const d1 = ax === 0 ? at(0, 1, 0) : at(1, 0, 0), d2 = ax === 2 ? at(0, 1, 0) : at(0, 0, 1), c = at(i, j, k); give(c, e); give(c - d1, e); give(c - d1 - d2, e); give(c - d2, e); const flip = (ax === 1) !== a < 0; flip ? Q.push(c, c - d1, c - d1 - d2, c - d2) : Q.push(c, c - d2, c - d1 - d2, c - d1); }
    } if (performance.now() - t0 > 3.5) { yield; t0 = performance.now(); } } }
  // one corner per cell, moved to where the faces around it meet
  const V = new Map<number, number>(), P: number[] = []; for (const c of Q) { if (V.has(c)) continue; V.set(c, P.length / 3); if ((P.length & 767) === 0 && performance.now() - t0 > 3.5) { yield; t0 = performance.now(); } let x = 0, y = 0, z = 0, n = 0; for (let e = head[c]; e >= 0; e = next[e]) { const w = who[e] * 3; x += cp[w]; y += cp[w + 1]; z += cp[w + 2]; n++; } x /= n; y /= n; z /= n; const X = x, Y = y, Z = z;
    for (let it = 0; it < 5; it++) { let ax = 0, ay = 0, az = 0; for (let e = head[c]; e >= 0; e = next[e]) { const w = who[e] * 3, d = cn[w] * (cp[w] - x) + cn[w + 1] * (cp[w + 1] - y) + cn[w + 2] * (cp[w + 2] - z); ax += cn[w] * d; ay += cn[w + 1] * d; az += cn[w + 2] * d; } x += (ax / n) * 1.4; y += (ay / n) * 1.4; z += (az / n) * 1.4; } const lim = C * 0.62; P.push(X + clamp(x - X, -lim, lim), Y + clamp(y - Y, -lim, lim), Z + clamp(z - Z, -lim, lim)); }
  yield; t0 = performance.now();
  // faces, and for every corner the faces around it: shading is smooth over flat edges and breaks over sharp ones
  const q = Q.length / 4, FN = new Float32Array(q * 3), ring: number[][] = Array.from({ length: P.length / 3 }, () => []), ids = new Int32Array(q * 4); for (let i = 0; i < q; i++) { const v = [0, 1, 2, 3].map((k) => V.get(Q[i * 4 + k])!), A = v[0] * 3, B = v[1] * 3, D = v[2] * 3, E = v[3] * 3, ux = P[D] - P[A], uy = P[D + 1] - P[A + 1], uz = P[D + 2] - P[A + 2], wx = P[E] - P[B], wy = P[E + 1] - P[B + 1], wz = P[E + 2] - P[B + 2]; FN[i * 3] = uy * wz - uz * wy; FN[i * 3 + 1] = uz * wx - ux * wz; FN[i * 3 + 2] = ux * wy - uy * wx; for (let k = 0; k < 4; k++) { ids[i * 4 + k] = v[k]; ring[v[k]].push(i); } if ((i & 255) === 0 && performance.now() - t0 > 3.5) { yield; t0 = performance.now(); } }
  const g = new Skin(), lim = Math.cos(0.62), made: { n: [number, number, number]; id: number }[][] = Array.from({ length: P.length / 3 }, () => []), moss = Math.min(0.99, p.moss ?? 0.6); const fl = (i: number) => Math.hypot(FN[i * 3], FN[i * 3 + 1], FN[i * 3 + 2]) || 1e-9;
  for (let i = 0; i < q; i++) { const ln = fl(i), a = FN[i * 3] / ln, b = FN[i * 3 + 1] / ln, c = FN[i * 3 + 2] / ln, id: number[] = [];
    for (let k = 0; k < 4; k++) { const v = ids[i * 4 + k]; let x = 0, y = 0, z = 0; for (const f of ring[v]) { const l = fl(f); if ((FN[f * 3] * a + FN[f * 3 + 1] * b + FN[f * 3 + 2] * c) / l > lim) { x += FN[f * 3]; y += FN[f * 3 + 1]; z += FN[f * 3 + 2]; } } const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let m = made[v].find((e) => e.n[0] * x + e.n[1] * y + e.n[2] * z > 0.985);
      if (!m) { const X = P[v * 3], Y = P[v * 3 + 1], Z = P[v * 3 + 2], gr = o.ground(X, Z), near = clamp(field(X + x * 0.5 + 0, Y + y * 0.5, Z + z * 0.5) / 0.5, -0.4, 1), wide = o.plain ? 1 : clamp(soft(X + x * 1.3, Y + y * 1.3 + 0.5, Z + z * 1.3) / 1.2, -0.3, 1), under = y < 0.3 && hs.length ? (hole(X, Y, Z) < 0.5 ? 0.66 : 1) : 1, foot = smooth(-0.3, 1.1, Y - gr); let ao = (0.5 + 0.5 * Math.max(0, near)) * (0.72 + 0.28 * Math.max(0, wide)) * under * (0.62 + 0.38 * foot); if (y < -0.2) ao *= 0.86; const v1 = (Y + (noise2(X * 0.13 + ox, Z * 0.13, seed) - 0.5) * 2.2 * sc) / T, hx = tone(mixHex(o.rock, o.rock2, clamp(noise2(X * 0.16, Z * 0.16 + Y * 0.1, seed + 6) * 0.9 - 0.1 + (o.plain ? (hash(Math.floor(v1), seed, 5) - 0.5) * 0.7 : 0), 0, 1)), ao * (o.plain ? 1.1 : 1.04)); m = { n: [x, y, z], id: g.v([X, Y, Z], [x, y, z], hx, 0, o.green, moss) }; made[v].push(m); } id.push(m.id); }
    // split along the shorter diagonal
    const e = (m: number, n: number) => { const s = ids[i * 4 + m] * 3, t = ids[i * 4 + n] * 3; return (P[s] - P[t]) ** 2 + (P[s + 1] - P[t + 1]) ** 2 + (P[s + 2] - P[t + 2]) ** 2; }; e(0, 2) < e(1, 3) ? g.f(id[0], id[1], id[2], id[3]) : g.f(id[1], id[2], id[3], id[0]); if ((i & 63) === 0 && performance.now() - t0 > 3.5) { yield; t0 = performance.now(); } }
  return g.build();
}
