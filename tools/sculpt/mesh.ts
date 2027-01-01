import { MeshoptSimplifier } from 'meshoptimizer';
import type { Sdf, V3 } from './kit';

/** Triangles with shared corners. P and N: three numbers per corner. */
export interface Mesh { P: Float32Array; N: Float32Array; I: Uint32Array; }

/** Direction in which the distance grows fastest: the surface normal. */
export function slope(f: Sdf, x: number, y: number, z: number, e: number, o: V3): V3 {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e); // four points of a tetrahedron
  const nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; o[0] = nx / l; o[1] = ny / l; o[2] = nz / l; return o;
}

/**
 * Dense skin over a distance field (surface nets in small blocks, so only the neighbourhood of the surface is computed).
 * h: size of a cell in cm. `keep` can cut the sculpt open: cells where it returns false get no skin.
 */
export function skin(f: Sdf, lo: V3, hi: V3, h: number, keep?: (x: number, y: number, z: number) => boolean): Mesh {
  const B = 8, W = B + 1, n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h / B)), at = new Map<number, number>(), P: number[] = [], sig: number[] = [], cells: number[] = [], V = new Float32Array(W * W * W), nx = n[0] * B + 2, ny = n[1] * B + 2, R = h * B * 0.87;
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Far from the surface, says the middle of the block. Distances that grow too fast (soft cuts, folds) exaggerate: ask the corners and the faces too, or square holes appear.
  const H = B * h, near = (X: number, Y: number, Z: number, c: number) => { if (Math.abs(c) > R * 5) return false; for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { if ((i === 1 ? 1 : 0) + (j === 1 ? 1 : 0) + (k === 1 ? 1 : 0) === 1) continue; const d = f(X + (i * H) / 2, Y + (j * H) / 2, Z + (k * H) / 2); if (d < 0 !== c < 0 || Math.abs(d) < R * 0.3) return true; } return false; };
  for (let bk = 0; bk < n[2]; bk++) for (let bj = 0; bj < n[1]; bj++) for (let bi = 0; bi < n[0]; bi++) {
    const X = lo[0] + bi * B * h, Y = lo[1] + bj * B * h, Z = lo[2] + bk * B * h, c = f(X + (B * h) / 2, Y + (B * h) / 2, Z + (B * h) / 2); if (Math.abs(c) > R * 1.45 && !near(X, Y, Z, c)) continue;
    for (let k = 0, q = 0; k < W; k++) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) V[q++] = f(X + i * h, Y + j * h, Z + k * h);
    for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const q = i + W * (j + W * k), v = [V[q], V[q + 1], V[q + W], V[q + W + 1], V[q + W * W], V[q + W * W + 1], V[q + W * W + W], V[q + W * W + W + 1]]; let m = 0; for (let t = 0; t < 8; t++) if (v[t] < 0) m |= 1 << t; if (m === 0 || m === 255) continue;
      let sx = 0, sy = 0, sz = 0, s = 0; const edge = (a: number, b: number) => { if (v[a] < 0 === v[b] < 0) return; const t = v[a] / (v[a] - v[b]), ax = a & 1, ay = (a >> 1) & 1, az = a >> 2; sx += ax + ((b & 1) - ax) * t; sy += ay + (((b >> 1) & 1) - ay) * t; sz += az + ((b >> 2) - az) * t; s++; };
      edge(0, 1); edge(2, 3); edge(4, 5); edge(6, 7); edge(0, 2); edge(1, 3); edge(4, 6); edge(5, 7); edge(0, 4); edge(1, 5); edge(2, 6); edge(3, 7);
      const x = X + (i + sx / s) * h, y = Y + (j + sy / s) * h, z = Z + (k + sz / s) * h; if (keep && !keep(x, y, z)) continue;
      const e = id(bi * B + i, bj * B + j, bk * B + k); at.set(e, P.length / 3); P.push(x, y, z); cells.push(e); sig.push((v[0] < 0 ? 1 : 0) | (v[1] < 0 !== v[0] < 0 ? 2 : 0) | (v[2] < 0 !== v[0] < 0 ? 4 : 0) | (v[4] < 0 !== v[0] < 0 ? 8 : 0));
    }
  }
  const I: number[] = [], quad = (a?: number, b?: number, c?: number, d?: number, flip = false) => { if (a === undefined || b === undefined || c === undefined || d === undefined) return; const D = (p: number, q: number) => (P[p * 3] - P[q * 3]) ** 2 + (P[p * 3 + 1] - P[q * 3 + 1]) ** 2 + (P[p * 3 + 2] - P[q * 3 + 2]) ** 2; const t = D(a, c) < D(b, d) ? [a, b, c, a, c, d] : [b, c, d, b, d, a]; if (flip) for (let i = 0; i < 6; i += 3) I.push(t[i], t[i + 2], t[i + 1]); else I.push(...t); };
  const sx = 1, sy = nx, sz = nx * ny; for (let q = 0; q < cells.length; q++) { const e = cells[q], s = sig[q], ins = !!(s & 1), g = (d: number) => at.get(e - d); if (s & 2) quad(at.get(e), g(sy), g(sy + sz), g(sz), !ins); if (s & 4) quad(at.get(e), g(sz), g(sz + sx), g(sx), !ins); if (s & 8) quad(at.get(e), g(sx), g(sx + sy), g(sy), !ins); }
  const p = new Float32Array(P), N = new Float32Array(P.length), o: V3 = [0, 0, 0], e = h * 0.45;
  for (let i = 0; i < p.length; i += 3) { slope(f, p[i], p[i + 1], p[i + 2], e, o); const d = Math.max(-h, Math.min(h, f(p[i], p[i + 1], p[i + 2]))) * 0.9; p[i] -= o[0] * d; p[i + 1] -= o[1] * d; p[i + 2] -= o[2] * d; slope(f, p[i], p[i + 1], p[i + 2], e, o); N[i] = o[0]; N[i + 1] = o[1]; N[i + 2] = o[2]; }
  return { P: p, N, I: new Uint32Array(I) };
}

/** Throw away corners nobody uses. Returns the mesh and, for every new corner, the old one. */
export function compact(m: Mesh): { m: Mesh; from: Uint32Array } { const map = new Int32Array(m.P.length / 3).fill(-1), from: number[] = [], I = new Uint32Array(m.I.length); for (let i = 0; i < I.length; i++) { const v = m.I[i]; if (map[v] < 0) { map[v] = from.length; from.push(v); } I[i] = map[v]; } const P = new Float32Array(from.length * 3), N = new Float32Array(from.length * 3); from.forEach((v, i) => { for (let k = 0; k < 3; k++) { P[i * 3 + k] = m.P[v * 3 + k]; N[i * 3 + k] = m.N[v * 3 + k]; } }); return { m: { P, N, I }, from: new Uint32Array(from) }; }

/** Loose crumbs (less than `min` of all corners) left over by thin places in the field. */
export function crumbs(m: Mesh, min = 0.004): Mesh { const n = m.P.length / 3, up = new Int32Array(n).map((_, i) => i), find = (a: number) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }; for (let i = 0; i < m.I.length; i += 3) { const a = find(m.I[i]); up[find(m.I[i + 1])] = a; up[find(m.I[i + 2])] = a; } const c = new Int32Array(n); for (let i = 0; i < n; i++) c[find(i)]++; const I: number[] = []; for (let i = 0; i < m.I.length; i += 3) if (c[find(m.I[i])] > n * min) I.push(m.I[i], m.I[i + 1], m.I[i + 2]); return compact({ ...m, I: new Uint32Array(I) }).m; }

/**
 * A coarse mesh with its corners on the surface cuts through every bulge. Push the corners out until the faces lie as
 * often above as below the sculpt: shirts stay under waistcoats and the silhouette keeps its size.
 */
export function settle(m: Mesh, f: Sdf, rounds = 4) { const n = m.P.length / 3, edge = new Map<number, number>(), rim = new Uint8Array(n), I = m.I, P = m.P; for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + ((k + 1) % 3)], h = Math.min(a, b) * n + Math.max(a, b); edge.set(h, (edge.get(h) ?? 0) + 1); } for (const [h, c] of edge) if (c === 1) { rim[Math.floor(h / n)] = 1; rim[h % n] = 1; }
  for (let r = 0; r < rounds; r++) { const s = new Float32Array(n), w = new Float32Array(n); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]]; for (const [u, v, q, z] of [[a, b, c, 1 / 3], [a, b, a, 0], [b, c, b, 0], [c, a, c, 0]]) { const k = z || 0.5, p = [0, 1, 2].map((j) => (z ? (P[u * 3 + j] + P[v * 3 + j] + P[q * 3 + j]) * k : (P[u * 3 + j] + P[v * 3 + j]) * k)), d = Math.max(-0.5, Math.min(0.5, f(p[0], p[1], p[2]))); for (const t of z ? [u, v, q] : [u, v]) { s[t] += d; w[t]++; } } } for (let i = 0; i < n; i++) { if (rim[i] || !w[i]) continue; const d = (-s[i] / w[i]) * 0.55; for (let j = 0; j < 3; j++) P[i * 3 + j] += m.N[i * 3 + j] * d; } } }

/**
 * Fewer triangles, keeping the silhouette and the shading. `focus` (1 = normal) says where detail matters more:
 * eyelids, lips, fingers, and elbows and knees that must bend. UV, two numbers per corner, is kept unbroken if given;
 * `loose` lets it break, for meshes that are only seen from far away.
 */
export async function simplify(m: Mesh, tris: number, focus?: (x: number, y: number, z: number) => number, uv?: Float32Array, loose = false): Promise<Uint32Array> {
  await MeshoptSimplifier.ready; const n = m.P.length / 3, K = uv ? 5 : 3, A = new Float32Array(n * K); for (let i = 0; i < n; i++) { const w = focus ? focus(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]) : 1; for (let k = 0; k < 3; k++) A[i * K + k] = m.N[i * 3 + k] * w; if (uv) { A[i * K + 3] = uv[i * 2]; A[i * K + 4] = uv[i * 2 + 1]; } }
  const W = uv ? [0.5, 0.5, 0.5, 3, 3] : [0.5, 0.5, 0.5]; const [I] = MeshoptSimplifier.simplifyWithAttributes(m.I, m.P, 3, A, K, W, null, Math.min(m.I.length, tris * 3), 1, ['Regularize', ...(uv ? [] : ['Prune' as const]), ...(loose ? ['Permissive' as const] : [])]); return I;
}
