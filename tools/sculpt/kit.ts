/**
 * Clay for the offline sculptor: signed distance fields written as plain functions.
 *
 * Everything here is in CENTIMETRES in the modelling pose of rig.ts: x to the right-hand side (+X), y up from the floor,
 * z backwards (people face -Z). A distance is negative inside. Fields may be a little wrong far away from the surface,
 * but close to it they must change by about 1 per centimetre, or the mesher and the baker lose the surface.
 */
export type Sdf = (x: number, y: number, z: number) => number;
export type V3 = [number, number, number];

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x), sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A bump of height 1 around 0 that is gone at +-w. */
export const bump = (d: number, w: number) => { const t = d / w; if (t >= 1 || t <= -1) return 0; const q = 1 - t * t; return q * q; };
export const bell = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
export const len = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = len(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ───────── joining ─────────
/** Union with a soft seam of width k. */
export const smin = (a: number, b: number, k: number) => { const h = k - Math.abs(a - b); return h <= 0 ? Math.min(a, b) : Math.min(a, b) - (h * h) / (4 * k); };
/** Intersection with a soft edge. `smax(a, -b, k)` carves b out of a. */
export const smax = (a: number, b: number, k: number) => { const h = k - Math.abs(a - b); return h <= 0 ? Math.max(a, b) : Math.max(a, b) + (h * h) / (4 * k); };
export const join = (k: number, ...f: Sdf[]): Sdf => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
/** Same on both sides of the body: f only needs to describe +X. */
export const both = (f: Sdf): Sdf => (x, y, z) => f(x < 0 ? -x : x, y, z);
/** Skips the work when far from a ball around the shape (centre, radius). `m`: how near counts as near. */
export const within = (c: V3, r: number, f: Sdf, m = 1.5): Sdf => (x, y, z) => { const d = len(x - c[0], y - c[1], z - c[2]) - r; return d > m ? d : f(x, y, z); };
/** A sheet of thickness t whose middle lies `off` outside f. */
export const sheet = (f: Sdf, off: number, t: number): Sdf => (x, y, z) => Math.abs(f(x, y, z) - off) - t / 2;

// ───────── shapes ─────────
/** Rotation (radians, applied X, then Y, then Z) as rows, for `egg` and `slab`. */
export const turn = (rx = 0, ry = 0, rz = 0): number[] => { const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz); return [e * c, f * c, -d, e * d * b - f * a, f * d * b + e * a, c * b, e * d * a + f * b, f * d * a - e * b, c * a]; };
export const ball = (c: V3, r: number): Sdf => (x, y, z) => len(x - c[0], y - c[1], z - c[2]) - r;
/** Ellipsoid, turned by `m` from `turn`. */
export const egg = (c: V3, r: V3, m?: number[]): Sdf => { const [cx, cy, cz] = c, ix = 1 / r[0], iy = 1 / r[1], iz = 1 / r[2], lo = Math.min(r[0], r[1], r[2]); return (x, y, z) => { let a = x - cx, b = y - cy, d = z - cz; if (m) { const p = m[0] * a + m[1] * b + m[2] * d, q = m[3] * a + m[4] * b + m[5] * d; d = m[6] * a + m[7] * b + m[8] * d; a = p; b = q; } a *= ix; b *= iy; d *= iz; const k0 = Math.sqrt(a * a + b * b + d * d); if (k0 < 0.05) return -lo; const k1 = Math.sqrt(a * a * ix * ix + b * b * iy * iy + d * d * iz * iz); return (k0 * (k0 - 1)) / k1; }; };
/** Box with rounded edges. s: full sizes. */
export const slab = (c: V3, s: V3, r: number, m?: number[]): Sdf => { const hx = s[0] / 2 - r, hy = s[1] / 2 - r, hz = s[2] / 2 - r; return (x, y, z) => { let a = x - c[0], b = y - c[1], d = z - c[2]; if (m) { const p = m[0] * a + m[1] * b + m[2] * d, q = m[3] * a + m[4] * b + m[5] * d; d = m[6] * a + m[7] * b + m[8] * d; a = p; b = q; } a = Math.abs(a) - hx; b = Math.abs(b) - hy; d = Math.abs(d) - hz; return len(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; }; };
/** Thick line whose radius changes from ra to rb. */
export const rod = (a: V3, b: V3, ra: number, rb = ra): Sdf => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l = 1 / (bx * bx + by * by + bz * bz || 1); return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = sat((px * bx + py * by + pz * bz) * l); return len(px - bx * t, py - by * t, pz - bz * t) - ra - (rb - ra) * t; }; };

/** Frame of a buckle seen from the front: half sizes w and h, bar thickness t. */
export const ring = (c: V3, w: number, h: number, t: number): Sdf => { const o = slab(c, [w * 2 + t, h * 2 + t, t * 1.5], t * 0.55); return (x, y, z) => smax(o(x, y, z), -(Math.max(Math.abs(x - c[0]) - w + t, Math.abs(y - c[1]) - h + t)), t * 0.5); };

/** Points along a smooth curve through P. */
export function curve(P: V3[], n: number): V3[] { const out: V3[] = [], m = P.length - 1; for (let i = 0; i <= n; i++) { const t = (i / n) * m, k = Math.min(m - 1, Math.floor(t)), u = t - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(m, k + 2)]; out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u)) as V3); } return out; }
/** The same for a row of numbers: value at t = 0..1. */
export function ramp(R: number[], t: number) { if (R.length === 1) return R[0]; /* one radius all along */ const m = R.length - 1, s = sat(t) * m, k = Math.min(m - 1, Math.floor(s)), u = s - k, a = R[Math.max(0, k - 1)], b = R[k], c = R[k + 1], d = R[Math.min(m, k + 2)]; return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u); }
/** Smooth interpolation in rows [key, value, value...] sorted by key. */
export function table(K: number[][]): (t: number, c: number) => number { const n = K.length; return (t, c) => { if (t <= K[0][0]) return K[0][c]; if (t >= K[n - 1][0]) return K[n - 1][c]; let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], p = K[i ? i - 1 : 0], q = K[i < n - 2 ? i + 2 : n - 1], h = b[0] - a[0], u = (t - a[0]) / h, m0 = i ? ((b[c] - p[c]) / (b[0] - p[0])) * h : b[c] - a[c], m1 = i < n - 2 ? ((q[c] - a[c]) / (q[0] - a[0])) * h : b[c] - a[c], u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * m1; }; }

/** Upright body of oval slices. Rows: [y, half width, half depth, centre x, centre z, squareness (2 = oval)]. Open at both ends unless `cap`. */
export function column(rows: number[][], cap = false): Sdf {
  const T = table(rows), y0 = rows[0][0], y1 = rows[rows.length - 1][0]; return (x, y, z) => {
    const yy = clamp(y, y0, y1), a = T(yy, 1), b = T(yy, 2), e = rows[0].length > 5 ? T(yy, 5) : 2, px = Math.abs(x - T(yy, 3)) / a, pz = Math.abs(z - T(yy, 4)) / b; let d: number;
    if (e < 2.02) { const k0 = Math.sqrt(px * px + pz * pz), k1 = Math.sqrt((px * px) / (a * a) + (pz * pz) / (b * b)); d = k0 < 0.05 ? -Math.min(a, b) : (k0 * (k0 - 1)) / k1; }
    else { const k0 = Math.pow(Math.pow(px, e) + Math.pow(pz, e), 1 / e); if (k0 < 0.05) d = -Math.min(a, b); else { const g = Math.pow(k0, 1 - e), gx = (g * Math.pow(px, e - 1)) / a, gz = (g * Math.pow(pz, e - 1)) / b; d = (k0 - 1) / Math.sqrt(gx * gx + gz * gz); } }
    return cap ? smax(d, Math.max(y - y1, y0 - y), 0.6) : Math.max(d, Math.max(y - y1, y0 - y) * 0.9); }; }

// ───────── strokes: anything drawn along a line ─────────
/** One stroke: a curve with a radius. `flat` squeezes it along `up` (the direction away from the skin). */
export interface Stroke { p: V3[]; r: number[]; up?: V3[]; flat?: number; /** free number handed to `mark` */ id?: number; }
/** What `strokes` found at a place: distance, which stroke, how far along (0..1), sideways and upwards offset in radii. */
export interface Hit { d: number; i: number; t: number; s: number; u: number; r: number; }
/**
 * Many strokes at once (locks of hair, fringes, ropes, seams), joined with a seam of width k.
 * `grain` carves lines along every stroke: gets (sideways -1..1, along in cm, id) and returns centimetres.
 * Sorted into boxes, so thousands of strokes cost little more than a few.
 */
export function strokes(S: Stroke[], k = 0.15, grain?: (s: number, along: number, id: number, r: number) => number, reach = 1.4) {
  interface Seg { a: V3; d: V3; l2: number; ra: number; rb: number; i: number; t0: number; t1: number; ua: V3; ub: V3; flat: number; id: number; L: number; }
  const segs: Seg[] = [], cell = Math.max(0.7, reach), map = new Map<number, Int32Array | number[]>(), key = (i: number, j: number, q: number) => (i + 512) + (j + 512) * 1024 + (q + 512) * 1048576;
  S.forEach((s, i) => { const n = s.p.length - 1, Ls = [0]; for (let j = 0; j < n; j++) Ls.push(Ls[j] + len(...sub(s.p[j + 1], s.p[j]))); for (let j = 0; j < n; j++) { const a = s.p[j], b = s.p[j + 1], d = sub(b, a), ra = ramp(s.r, j / n), rb = ramp(s.r, (j + 1) / n); segs.push({ a, d, l2: dot(d, d) || 1e-9, ra: Math.max(0.004, ra), rb: Math.max(0.004, rb), i, t0: j / n, t1: (j + 1) / n, ua: s.up?.[j] ?? [0, 0, 0], ub: s.up?.[j + 1] ?? [0, 0, 0], flat: s.flat ?? 1, id: s.id ?? i, L: Ls[n] }); } });
  segs.forEach((g, n) => { const e = Math.max(g.ra, g.rb) + reach, lo = [0, 1, 2].map((q) => Math.floor((Math.min(g.a[q], g.a[q] + g.d[q]) - e) / cell)), hi = [0, 1, 2].map((q) => Math.floor((Math.max(g.a[q], g.a[q] + g.d[q]) + e) / cell)); for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let q = lo[2]; q <= hi[2]; q++) { const h = key(i, j, q); let l = map.get(h) as number[]; if (!l) map.set(h, (l = [])); l.push(n); } });
  const hit: Hit = { d: 0, i: -1, t: 0, s: 0, u: 0, r: 1 };
  const at = (x: number, y: number, z: number, want: boolean) => {
    const l = map.get(key(Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell))); let d = reach, best = reach, own = reach, of = -1; if (want) hit.i = -1; if (!l) return d; // pieces of one stroke are joined without a seam, or they would bulge where they meet
    for (let m = 0; m < l.length; m++) {
      const g = segs[l[m]], px = x - g.a[0], py = y - g.a[1], pz = z - g.a[2], t = sat((px * g.d[0] + py * g.d[1] + pz * g.d[2]) / g.l2), r = g.ra + (g.rb - g.ra) * t; const ox = px - g.d[0] * t, oy = py - g.d[1] * t, oz = pz - g.d[2] * t, q2 = ox * ox + oy * oy + oz * oz; if (q2 > (r + reach) * (r + reach)) continue;
      let dd: number, s = 0, u = 0; if (g.flat !== 1 || grain || want) { const ux = g.ua[0] + (g.ub[0] - g.ua[0]) * t, uy = g.ua[1] + (g.ub[1] - g.ua[1]) * t, uz = g.ua[2] + (g.ub[2] - g.ua[2]) * t; u = ox * ux + oy * uy + oz * uz; const wx = ox - u * ux, wy = oy - u * uy, wz = oz - u * uz; let w = Math.sqrt(wx * wx + wy * wy + wz * wz); const il = 1 / Math.sqrt(g.l2), cx = (g.d[1] * uz - g.d[2] * uy) * il, cy = (g.d[2] * ux - g.d[0] * uz) * il, cz = (g.d[0] * uy - g.d[1] * ux) * il; const side = ox * cx + oy * cy + oz * cz < 0 ? -1 : 1; u /= g.flat; const e = Math.sqrt(w * w + u * u); dd = (e - r) * (g.flat < 1 && e > 1e-4 ? Math.max(g.flat, w / e) : 1); s = (side * w) / r; u /= r; if (grain && dd < 0.6) dd += grain(s, (g.t0 + (g.t1 - g.t0) * t) * g.L, g.id, r); } else dd = Math.sqrt(q2) - r;
      if (want && dd < best) { best = dd; hit.i = g.i; hit.t = g.t0 + (g.t1 - g.t0) * t; hit.s = s; hit.u = u; hit.r = r; } if (g.i !== of) { d = smin(d, own, k); own = reach; of = g.i; } if (dd < own) own = dd; }
    d = smin(d, own, k); hit.d = d; return d; };
  return { f: ((x, y, z) => at(x, y, z, false)) as Sdf, /** the nearest stroke (the object is reused) */ mark: (x: number, y: number, z: number): Hit => { at(x, y, z, true); return hit; } };
}
/** Random dots, as freckles are: 0..1 (1 = middle of a dot), about `1 / size` of them per cm. `many` 0..1 is the share of places that have one. */
export function specks(x: number, y: number, z: number, size = 0.5, many = 0.6) { x /= size; y /= size; z /= size; const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let m = 0; for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (let k = c - 1; k <= c + 1; k++) { if (hash(i, j, k) > many) continue; const d = Math.hypot(x - i - hash(i + 91, j, k), y - j - hash(i, j + 91, k), z - k - hash(i, j, k + 91)), r = 0.22 + 0.3 * hash(i + 17, j + 17, k); m = Math.max(m, smooth(r, r * 0.35, d) * (0.45 + 0.55 * hash(i, j + 33, k + 33))); } return m; }
/** Raised or pressed lines on a surface: returns centimetres to add to the distance. Each: curve, half width, height (+ = groove, - = ridge). */
export function lines(L: { p: V3[]; w: number; h: number; /** how the height fades along the line */ fade?: number[] }[]) { const S = L.map((l) => ({ p: l.p, r: [0.01] })), q = L.map((l) => ({ ...l, k: strokes([S[L.indexOf(l)]], 0.01, undefined, l.w + 0.3) })); return (x: number, y: number, z: number) => { let d = 0; for (const l of q) { const h = l.k.mark(x, y, z); if (h.i < 0) continue; const e = bump(h.d + 0.01, l.w); if (e) d += e * l.h * (l.fade ? ramp(l.fade, h.t) : 1); } return d; }; }

// ───────── noise ─────────
const hash = (i: number, j: number, k: number) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** Smooth noise, 0..1, about one bump per unit. */
export function noise(x: number, y: number, z: number) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10); const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k), e = hash(i, j, k + 1), f = hash(i + 1, j, k + 1), g = hash(i, j + 1, k + 1), h = hash(i + 1, j + 1, k + 1); const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v, n = r + (s - r) * v; return m + (n - m) * w; }
export const fbm = (x: number, y: number, z: number, o = 4) => { let v = 0, a = 0.5, s = 0; for (let i = 0; i < o; i++) { v += a * noise(x, y, z); s += a; a *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 + 4.7; z = z * 2.03 + 7.1; } return v / s; };
/** Repeatable random numbers. */
export const dice = (seed: number) => { let s = seed >>> 0 || 1; return (a = 0, b = 1) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return a + ((s ^ (s >>> 15)) >>> 0) / 4294967296 * (b - a); }; };

// ───────── cloth ─────────
/**
 * Folds of hanging or pulled cloth: soft ridges with sharper valleys that run along `dir`.
 * across / along: size of a fold in cm; returns -1..1 (positive = ridge). `bend` lets them wander and meet.
 */
export function folds(dir: V3, across: number, along: number, seed: number, bend = 1): Sdf {
  const a = unit(dir), b = unit(Math.abs(a[1]) < 0.9 ? cross(a, [0, 1, 0]) : cross(a, [1, 0, 0])), c = cross(a, b); return (x, y, z) => {
    const u = (x * a[0] + y * a[1] + z * a[2]) / along, v = (x * b[0] + y * b[1] + z * b[2]) / across, w = (x * c[0] + y * c[1] + z * c[2]) / across, q = bend * (noise(u * 0.9 + seed, v * 0.35, w * 0.35) - 0.5) * 1.6; return crease(v + q + seed * 3.1, u * 0.8 + seed, w + q * 0.7); }; }
/** One octave of cloth: round tops, pinched valleys. */
export const crease = (x: number, y: number, z: number) => { const n = Math.abs(noise(x, y, z) * 2 - 1), m = Math.abs(noise(x * 1.9 + 5.2, y * 1.6 + 1.3, z * 1.9 + 9.7) * 2 - 1); return Math.sqrt(n * n + 0.01) * 1.5 + Math.sqrt(m * m + 0.02) * 0.45 - 0.85; };
/** Folds that run out from a point where the cloth is held (armpit, button, belt). Fades with distance R. */
export function pull(c: V3, axis: V3, n: number, R: number, seed: number): Sdf { const a = unit(axis), b = unit(Math.abs(a[1]) < 0.9 ? cross(a, [0, 1, 0]) : cross(a, [1, 0, 0])), q = cross(a, b); return (x, y, z) => { const p: V3 = [x - c[0], y - c[1], z - c[2]], r = len(...p); if (r > R) return 0; const u = dot(p, b), v = dot(p, q), g = Math.atan2(v, u); return crease((Math.cos(g) * n) / 6.28 + seed, (Math.sin(g) * n) / 6.28, r * 0.09 + seed) * smooth(R, R * 0.35, r) * smooth(R * 0.05, R * 0.4, r); }; }
/** Thread of a stitched seam: 1 on a stitch, 0 between. s: distance to the line, t: along it, in cm. */
export const stitch = (s: number, t: number, pitch = 0.55, w = 0.07) => bump(s, w) * smooth(0.5, 0.32, Math.abs(((t / pitch) % 1 + 1) % 1 - 0.5) * 1.0);
/** First point of f on the way from `from` along `dir` (for laying things on a surface); `up` lifts it off again. */
export function drape(f: Sdf, from: V3, dir: V3, up = 0, far = 40): V3 { const d = unit(dir); let t = 0; for (let i = 0; i < 90 && t < far; i++) { const e = f(from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t); if (e < 0.004) break; t += e * 0.8; } t -= up; return [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t]; }
/** Lay a drawn line on a surface. Points are [x, y] seen from `dir`: 'front', 'back', or 'side' where the first number is z (seen from +X). */
export function onto(f: Sdf, from: 'front' | 'back' | 'side', pts: [number, number][], n = 16): V3[] { const P = pts.length > 2 ? curve(pts.map(([a, b]): V3 => [a, b, 0]), n) : Array.from({ length: n + 1 }, (_, i): V3 => [mix(pts[0][0], pts[1][0], i / n), mix(pts[0][1], pts[1][1], i / n), 0]); return P.map(([a, b]) => (from === 'side' ? drape(f, [40, b, a], [-1, 0, 0]) : drape(f, [a, b, from === 'front' ? -40 : 40], [0, 0, from === 'front' ? 1 : -1]))); }
/**
 * Sewn lines. `cut` is added to the distance (the cloth dips along the seam and puckers a little between the stitches),
 * `thread` says where the thread lies (0..1) for the paint. Stitches are bigger than life, or the texture could not hold them.
 */
export function seam(paths: V3[][], o: { deep?: number; w?: number; pitch?: number; thick?: number } = {}) {
  const { deep = 0.1, w = 0.4, pitch = 0.95, thick = 0.1 } = o, L = paths.map((p) => p.reduce((s, q, i) => (i ? s + len(...sub(q, p[i - 1])) : 0), 0)), k = strokes(paths.map((p) => ({ p, r: [0.01] })), 0.01, undefined, w + 0.3), on = (t: number, i: number) => smooth(0.46, 0.3, Math.abs((((t * L[i]) / pitch) % 1) - 0.5));
  return { cut: ((x, y, z) => { const h = k.mark(x, y, z); if (h.i < 0) return 0; const s = on(h.t, h.i); return bump(h.d + 0.01, w) * deep * (1.25 - 0.5 * s) - bump(h.d + 0.01, thick * 1.3) * s * deep * 0.9; }) as Sdf, thread: ((x, y, z) => { const h = k.mark(x, y, z); return h.i < 0 ? 0 : smooth(thick * 1.5, thick * 0.6, h.d + 0.01) * on(h.t, h.i); }) as Sdf };
}
