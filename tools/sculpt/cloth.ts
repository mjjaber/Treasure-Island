import { clamp, mix, noise, Sdf, smooth, unit, V3 } from './kit';
import { slope } from './mesh';

/**
 * Real folds instead of drawn ones. A garment is a grid of threads laid around the body. Where it is cut wider or longer than
 * the body needs, or squeezed by a bent elbow, a belt or a row of stitches, the threads have nowhere to go and buckle. The
 * grid is relaxed until every thread has its own length again, and how far it then stands off the body is the fold.
 *
 * Coordinates: a = angle around the axis (0 = front, PI/2 = +X, counted up to 2 PI), y = height in cm.
 */
export interface Cloth {
  /** what it lies on */ on: Sdf; /** axis of the tube at height y */ c: (y: number) => [number, number]; y0: number; y1: number;
  /** too much cloth: fills o with [around, along, slanted]; 0.1 = a tenth more than the body needs. Folds run across the direction in which there is too much. */
  more: (o: [number, number, number], a: number, y: number, p: V3) => void;
  /** how far (cm) the cloth may leave the body here; 0 = sewn or tied down */ free: (a: number, y: number, p: V3) => number;
  /** distance of the threads, coarse to fine, in cm. Folds are about five threads of the coarsest grid wide: 0.8 thin linen, 1.5 heavy wool. */ grid?: number[];
  /** small creases on top (share of the big ones) */ fine?: number; /** how hard gravity pulls folds down */ sag?: number; rounds?: number; seed?: number; /** radius from which the body is searched */ far?: number;
}
export interface Folds { /** cm outwards at a place */ at: Sdf; /** the same without anything smaller than about 3 cm, for the light mesh */ calm: Sdf; /** 0..1 how deep in a fold */ deep: Sdf; }

const TAU = Math.PI * 2;
export const angle = (x: number, z: number) => { const a = Math.atan2(x, -z); return a < 0 ? a + TAU : a; };
/** Distance of two angles, signed, -PI..PI. */
export const turnTo = (a: number, b: number) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** Too much cloth across the direction (du, dv): folds then run along it. k: how much. */
export const across = (o: [number, number, number], du: number, dv: number, k: number) => { const l = Math.hypot(du, dv) || 1, u = -dv / l, v = du / l; o[0] += k * u * u; o[1] += k * v * v; o[2] += 2 * k * u * v; };
/** Folds that run out like rays from a point where the cloth is held (button, armpit, belt). R: how far they reach; `r` the radius of the tube there. */
export const rays = (o: [number, number, number], a: number, y: number, at: [number, number], r: number, R: number, k: number) => { const u = turnTo(a, at[0]) * r, v = y - at[1], d = Math.hypot(u, v); if (d > R || d < 0.01) return; across(o, u, v, k * smooth(R, R * 0.25, d)); };
/** Folds along a line between two held points, the way a stretched cloth hangs. w: width of the band. */
export const line = (o: [number, number, number], a: number, y: number, A: [number, number], B: [number, number], r: number, w: number, k: number) => { const bu = turnTo(B[0], A[0]) * r, bv = B[1] - A[1], u = turnTo(a, A[0]) * r, v = y - A[1], L2 = bu * bu + bv * bv, t = clamp((u * bu + v * bv) / L2, 0, 1), d = Math.hypot(u - bu * t, v - bv * t); if (d < w) across(o, bu, bv, k * smooth(w, w * 0.3, d)); };

export function drapery(w: Cloth): Folds {
  const { on, c, y0, y1, grid = [1, 0.4], fine = 0.5, sag = 0.02, rounds = 260, seed = 1, far = 42 } = w, H = y1 - y0; let P = new Float32Array(0), na = 0, ny = 0;
  // mean way around, to give the threads the same distance in both directions
  let around = 0; for (let j = 0; j < 9; j++) { const y = y0 + (H * (j + 0.5)) / 9; let s = 0; for (let i = 0; i < 24; i++) s += hit(on, c(y), (i / 24) * TAU, y, far); around = Math.max(around, (s / 24) * TAU); }
  grid.forEach((h, level) => {
    const wa = Math.max(16, Math.round(around / h)), wy = Math.max(6, Math.round(H / h) + 1), n = wa * wy, P0 = new Float32Array(n * 3), N0 = new Float32Array(n * 3), free = new Float32Array(n), ex = new Float32Array(n * 3), q = new Float32Array(n * 3), o: V3 = [0, 0, 0];
    for (let j = 0; j < wy; j++) for (let i = 0; i < wa; i++) { const k = j * wa + i, a = (i / wa) * TAU, y = y0 + (j / (wy - 1)) * H, [cx, cz] = c(y), r = hit(on, [cx, cz], a, y, far), p: V3 = [cx + Math.sin(a) * r, y, cz - Math.cos(a) * r]; P0.set(p, k * 3); slope(on, p[0], p[1], p[2], 0.25, o); N0.set(o, k * 3); free[k] = w.free(a, y, p); const e: [number, number, number] = [0, 0, 0]; w.more(e, a, y, p); const s = level ? 0.35 : 1; ex[k * 3] = e[0] * s + (level ? fine * 0.05 : 0); ex[k * 3 + 1] = e[1] * s + (level ? fine * 0.05 : 0); ex[k * 3 + 2] = e[2] * s;
      if (!level) { const z = (noise(p[0] * 0.33 + seed, y * 0.33, p[2] * 0.33 + seed) - 0.35) * 0.7 * Math.min(1, free[k]); for (let m = 0; m < 3; m++) q[k * 3 + m] = p[m] + o[m] * z; } else { // from the coarser grid, smoothly, with a little unrest
        const fj = (j / (wy - 1)) * (ny - 1), fi = (i / wa) * na, off = [0, 0, 0]; cubic(P, na, ny, fi, fj, off); const z = (noise(p[0] * 1.1 + seed, y * 1.1, p[2] * 1.1) - 0.5) * 0.16 * Math.min(1, free[k]); for (let m = 0; m < 3; m++) q[k * 3 + m] = p[m] + off[m] + o[m] * z; } }
    // threads: along, around and both diagonals hold their length; those across one and two knots keep it from folding sharply
    const E: [number, number, number][] = [[1, 0, 1], [0, 1, 1], [1, 1, 0.5], [1, -1, 0.5], [2, 0, 0.3], [0, 2, 0.3], [3, 0, 0.12], [0, 3, 0.12]], A: Int32Array[] = [], L: Float32Array[] = []; for (const [di, dj, st] of E) { const I: number[] = [], R: number[] = []; for (let j = 0; j < wy; j++) for (let i = 0; i < wa; i++) { const jj = j + dj; if (jj < 0 || jj >= wy) continue; const a = j * wa + i, b = jj * wa + ((i + di) % wa), dx = P0[a * 3] - P0[b * 3], dy = P0[a * 3 + 1] - P0[b * 3 + 1], dz = P0[a * 3 + 2] - P0[b * 3 + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz), u = di * h, v = dj * h, g = 1 / (u * u + v * v), m = (k: number) => (ex[a * 3 + k] + ex[b * 3 + k]) / 2; I.push(a, b); R.push(l * (1 + (m(0) * u * u + m(1) * v * v + m(2) * u * v) * g * (st < 0.4 ? 0.8 : 1))); } A.push(new Int32Array(I)); L.push(new Float32Array(R)); }
    const K = level ? Math.round(rounds * 0.3) : rounds; for (let it = 0; it < K; it++) {
      for (let k = 0; k < n; k++) q[k * 3 + 1] -= sag * Math.min(1, free[k]);
      for (let e = 0; e < E.length; e++) { const I = A[e], R = L[e], st = E[e][2] * 0.5, m = R.length, back = it & 1; for (let s = 0; s < m; s++) { const t = back ? m - 1 - s : s, a = I[t * 2] * 3, b = I[t * 2 + 1] * 3, dx = q[a] - q[b], dy = q[a + 1] - q[b + 1], dz = q[a + 2] - q[b + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = ((R[t] - l) / l) * st; q[a] += dx * f; q[a + 1] += dy * f; q[a + 2] += dz * f; q[b] -= dx * f; q[b + 1] -= dy * f; q[b + 2] -= dz * f; } }
      for (let k = 0; k < n; k++) { const i = k * 3, x = q[i] - P0[i], y = q[i + 1] - P0[i + 1], z = q[i + 2] - P0[i + 2], a = N0[i], b = N0[i + 1], d = N0[i + 2], u = x * a + y * b + z * d, F = free[k], uu = clamp(u, -0.25 * Math.min(1, F), F), tx = x - a * u, ty = y - b * u, tz = z - d * u, tl = Math.sqrt(tx * tx + ty * ty + tz * tz), g = tl > F * 0.8 ? (F * 0.8) / (tl || 1) : 1; q[i] = P0[i] + a * uu + tx * g; q[i + 1] = P0[i + 1] + b * uu + ty * g; q[i + 2] = P0[i + 2] + d * uu + tz * g; } }
    for (let k = 0; k < n * 3; k++) q[k] -= P0[k]; P = q; na = wa; ny = wy; if (level === grid.length - 1) for (let k = 0; k < n; k++) { const i = k * 3; P[i] = P[i] * N0[i] + P[i + 1] * N0[i + 1] + P[i + 2] * N0[i + 2]; }
  });
  // heights only, then a smooth copy
  const h = new Float32Array(na * ny); for (let k = 0; k < h.length; k++) h[k] = P[k * 3]; const soft = (s: Float32Array, r: number) => { const o = new Float32Array(s.length), t = new Float32Array(s.length); for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) { let v = 0; for (let d = -r; d <= r; d++) v += s[j * na + ((i + d + na) % na)]; t[j * na + i] = v / (2 * r + 1); } for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) { let v = 0; for (let d = -r; d <= r; d++) v += t[clamp(j + d, 0, ny - 1) * na + i]; o[j * na + i] = v / (2 * r + 1); } return o; };
  const e = grid[grid.length - 1], sharp = h, calm = soft(soft(h, Math.max(1, Math.round(0.9 / e))), Math.max(1, Math.round(0.9 / e))), wide = soft(soft(h, Math.round(2 / e)), Math.round(2 / e));
  const look = (s: Float32Array): Sdf => (x, y, z) => { // soft splines: straight lines between the knots would show as steps
    const yy = clamp(y, y0, y1), [cx, cz] = c(yy), fi = (angle(x - cx, z - cz) / TAU) * na, fj = ((yy - y0) / H) * (ny - 1), i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, u1 = 1 - u, v1 = 1 - v, A0 = (u1 * u1 * u1) / 6, A1 = (4 - 6 * u * u + 3 * u * u * u) / 6, A3 = (u * u * u) / 6, A2 = 1 - A0 - A1 - A3, B0 = (v1 * v1 * v1) / 6, B1 = (4 - 6 * v * v + 3 * v * v * v) / 6, B3 = (v * v * v) / 6, B2 = 1 - B0 - B1 - B3, i0 = (i - 1 + na) % na, i1 = i % na, i2 = (i + 1) % na, i3 = (i + 2) % na, row = (q: number) => { const k = clamp(q, 0, ny - 1) * na; return s[k + i0] * A0 + s[k + i1] * A1 + s[k + i2] * A2 + s[k + i3] * A3; };
    return row(j - 1) * B0 + row(j) * B1 + row(j + 1) * B2 + row(j + 2) * B3; };
  const at = look(sharp), low = look(wide); return { at, calm: look(calm), deep: (x, y, z) => clamp((low(x, y, z) - at(x, y, z)) * 2.2, 0, 1) };
}
/** Radius of the body in a direction from the axis. */
function hit(on: Sdf, [cx, cz]: [number, number], a: number, y: number, far: number) { const s = Math.sin(a), k = -Math.cos(a); let r = far; for (let i = 0; i < 80; i++) { const d = on(cx + s * r, y, cz + k * r); if (d < 0.003 || r < 0.2) break; r -= Math.min(6, d * 0.85); } return Math.max(0.2, r); }
/** Three numbers per knot, between the knots. */
function cubic(P: Float32Array, na: number, ny: number, fi: number, fj: number, o: number[]) { const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, W = (t: number) => [((-t + 2) * t - 1) * t * 0.5, ((3 * t - 5) * t * t + 2) * 0.5, ((-3 * t + 4) * t + 1) * t * 0.5, (t - 1) * t * t * 0.5], A = W(u), B = W(v); o[0] = o[1] = o[2] = 0; for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) { const k = (clamp(j + q - 1, 0, ny - 1) * na + ((i + p - 1 + na * 2) % na)) * 3, g = A[p] * B[q]; o[0] += P[k] * g; o[1] += P[k + 1] * g; o[2] += P[k + 2] * g; } }
/** Small pleats where much cloth is sewn into a narrow band: n around, fading away from the band. Cm outwards. */
export const gathers = (a: number, d: number, n: number, reach: number, high: number, seed = 1) => { if (d < 0 || d > reach) return 0; const k = d / reach, w = a + (7 / n) * k * (noise(a * 3, d * 0.25, seed) - 0.5), q = n * (1 - 0.0 * k), s = Math.sin(w * q + 2.2 * noise(Math.sin(a) * 2.2 + seed, Math.cos(a) * 2.2, d * 0.12)), t = noise(Math.sin(a) * 4 + seed, Math.cos(a) * 4, 3); return high * (1 - Math.pow(Math.abs(s), 0.7) * 1.3) * smooth(0, 0.16, k) * smooth(0.45 + 0.55 * t, 0.1, k); };
/** Free hanging folds of a skirt: deep and round, each of its own width. t = 0 where the cloth is held .. 1 at the hem; n about so many around. Cm outwards, -high..high. */
export const hangs = (a: number, t: number, n: number, high: number, seed = 1) => { if (t <= 0) return 0; const c = Math.cos(a), s = Math.sin(a), w = n * (a + 0.42 * (noise(s * 1.3 + seed, c * 1.3, t * 0.5) - 0.5)) + 3.2 * noise(s * 2 + seed, c * 2, 4 + t * 0.4), q = Math.sin(w), own = 0.45 + 0.9 * noise(Math.sin(a) * 2.4 + seed * 2, c * 2.4, 9); return high * own * Math.pow(t, 0.8) * (q > 0 ? Math.pow(q, 0.8) : -Math.pow(-q, 1.5) * 0.9); };
/** A grid that is only laid once it is asked for: laying takes seconds, and most commands need only one garment. */
export const later = (make: () => Cloth): Folds => { let f: Folds | null = null; const g = () => (f ??= drapery(make())); return { at: (x, y, z) => g().at(x, y, z), calm: (x, y, z) => g().calm(x, y, z), deep: (x, y, z) => g().deep(x, y, z) }; };
/** The same for a shape that needs such folds to be built (buttons lying on the cloth). */
export const lazy = (make: () => Sdf): Sdf => { let f: Sdf | null = null; return (x, y, z) => (f ??= make())(x, y, z); };
export { unit };
