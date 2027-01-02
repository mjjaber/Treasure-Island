import { hyp } from '../core/math';
import { ISLANDS, WORLD_R } from '../world/layout';
import { ground, islands } from '../world/world';

/**
 * The co-captain's knowledge of the sea: which squares of the chart are deep enough for a ship, and the best way from one
 * to another. Land does not move, so the squares are looked at once, the first time somebody asks for a course.
 */
type P = { x: number; z: number };
const C = 14, N = Math.ceil((WORLD_R * 2) / C), O = -(N * C) / 2, FAR = WORLD_R - 45, DEEP = -3.9;
/** 0 open water, 1 near something, 2 very near, 3 closed */ let sea: Uint8Array | null = null;
const X = (i: number) => O + (i + 0.5) * C, cell = (v: number) => Math.floor((v - O) / C);

function look() {
  const s = new Uint8Array(N * N).fill(0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X(i), z = X(j); if (hyp(x, z) > FAR) { s[j * N + i] = 3; continue; } if (!ISLANDS.some((d) => Math.abs(d.x - x) < d.r * 2.6 && Math.abs(d.z - z) < d.r * 2.6)) continue; for (const [a, b] of [[0, 0], [7, 7], [-7, 7], [7, -7], [-7, -7], [10, 0], [-10, 0], [0, 10], [0, -10]]) if (ground(x + a, z + b) > DEEP) { s[j * N + i] = 3; break; } }
  // piers, sea stacks and wrecks that reach the surface
  for (const q of islands) for (const o of q.solids) { if (o.y1 < 0.3 || o.y0 > 2.5) continue; const r = o.r + 6; for (let j = Math.max(0, cell(o.z - r)); j <= Math.min(N - 1, cell(o.z + r)); j++) for (let i = Math.max(0, cell(o.x - r)); i <= Math.min(N - 1, cell(o.x + r)); i++) { const dx = X(i) - o.x, dz = X(j) - o.z, lx = Math.abs(dx * o.c - dz * o.s), lz = Math.abs(dx * o.s + dz * o.c); if (Math.max(lx - o.hw, 0) < 11 && Math.max(lz - o.hd, 0) < 11) s[j * N + i] = 3; } }
  for (const ring of [2, 1]) { const was = s.slice(), next = ring + 1; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (!was[k] && [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1].some((d) => was[k + d] >= next)) s[k] = ring; } }
  return s;
}
const S = () => (sea ??= look());
/** Deep enough here? */
export const open = (x: number, z: number) => { const i = cell(x), j = cell(z); return i >= 0 && j >= 0 && i < N && j < N && S()[j * N + i] < 3; };
/** Nothing in the way on a straight line. The first `skip` metres do not count: a ship may lie in shallow water already. */
export function clear(ax: number, az: number, bx: number, bz: number, skip = 0) { const d = hyp(bx - ax, bz - az), n = Math.ceil(d / 6); for (let k = 0; k <= n; k++) { const t = n ? k / n : 0; if (t * d >= skip && !open(ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true; }
/** Closest square of open water. */
function nearest(x: number, z: number) { const s = S(), ci = cell(x), cj = cell(z); let b = -1, bd = 1e9; for (let r = 0; r < 24 && b < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= N || j >= N || Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || s[j * N + i] > 2) continue; const d = hyp(X(i) - x, X(j) - z); if (d < bd) { bd = d; b = j * N + i; } } return b; }

const cost = new Float64Array(N * N), from = new Int32Array(N * N), D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
/**
 * A course from a to as close to b as a ship can get, or null. `near`: b is on land, any beach of that shore will do.
 * `bad`: a round piece of weather that is worth a detour.
 */
export function course(a: P, b: P, bad?: { x: number; z: number; r: number } | null): P[] | null {
  const s = S(), a0 = nearest(a.x, a.z); if (a0 < 0) return null; cost.fill(1e9); from.fill(-1);
  const H: number[] = [], K: number[] = []; const push = (k: number, v: number) => { let i = H.length; H.push(k); K.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= v) break; H[i] = H[p]; K[i] = K[p]; i = p; } H[i] = k; K[i] = v; }; const pop = () => { const k = H[0], e = H.pop()!, v = K.pop()!; if (H.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && K[c + 1] < K[c]) c++; if (K[c] >= v) break; H[i] = H[c]; K[i] = K[c]; i = c; } H[i] = e; K[i] = v; } return k; };
  const bi = cell(b.x), bj = cell(b.z), isSea = bi >= 0 && bj >= 0 && bi < N && bj < N && s[bj * N + bi] < 3, goal = isSea ? bj * N + bi : -1; let end = -1, best = 1e9; cost[a0] = 0; push(a0, 0);
  while (H.length) {
    const v = K[0], k = pop(); if (v > cost[k] + 1e-3) continue; if (k === goal) { end = k; break; } const i = k % N, j = (k - i) / N, x = X(i), z = X(j);
    if (goal < 0) { const q = hyp(x - b.x, z - b.z) + v * 0.07; if (q < best) { best = q; end = k; } if (v * 0.07 > best) break; }
    for (const [di, dj, l] of D8) { const n = k + dj * N + di; if (i + di < 0 || j + dj < 0 || i + di >= N || j + dj >= N || s[n] > 2 || (l > 1 && (s[k + di] > 2 || s[k + dj * N] > 2))) continue; let m = 1 + s[n] * 0.45; if (bad && hyp(X(i + di) - bad.x, X(j + dj) - bad.z) < bad.r) m += 3; const c = v + l * C * m; if (c < cost[n]) { cost[n] = c; from[n] = k; push(n, c); } }
  }
  if (end < 0) return null; const raw: P[] = []; for (let k = end; k >= 0; k = from[k]) raw.push({ x: X(k % N), z: X((k - (k % N)) / N) }); raw.reverse(); if (goal >= 0) raw[raw.length - 1] = { x: b.x, z: b.z };
  // pull the string tight, except where that would lead back into the weather
  const wet = (p: P, q: P) => { if (!bad) return false; const n = Math.ceil(hyp(q.x - p.x, q.z - p.z) / 30); for (let k = 0; k <= n; k++) if (hyp(p.x + ((q.x - p.x) * k) / n - bad.x, p.z + ((q.z - p.z) * k) / n - bad.z) < bad.r) return true; return false; }, wide = (p: P, q: P) => { const n = Math.ceil(hyp(q.x - p.x, q.z - p.z) / 7); for (let k = 0; k <= n; k++) { const i = cell(p.x + ((q.x - p.x) * k) / (n || 1)), j = cell(p.z + ((q.z - p.z) * k) / (n || 1)); if (s[j * N + i] > 1) return false; } return true; };
  const L = [raw[0]]; for (let i = 0; i < raw.length - 1; ) { let j = i + 1; for (let k = raw.length - 1; k > i + 1; k--) if (wide(raw[i], raw[k]) && !wet(raw[i], raw[k])) { j = k; break; } L.push(raw[j]); i = j; } return L;
}
