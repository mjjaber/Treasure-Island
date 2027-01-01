import { add, bell, bump, clamp, cross, curve, dice, dot, fbm, len, mix, mul, noise, ramp, sat, Sdf, smin, smooth, sub, unit, V3 } from './kit';
import type { Chart, Paint } from './part';

/**
 * Driftwood, rope and shells for the offline sculptor: everything that runs along a line in space.
 * Same rules as kit.ts: centimetres, distances negative inside.
 */
export interface WoodOpt {
  seed?: number; /** full turns of the grain per metre */ twist?: number; /** how knotty the outline is, 0..1 */ gnarl?: number; /** depth of the grain, 1 = usual */ grain?: number; /** number of long splits, and how deep they go (share of the radius) */ splits?: number; deep?: number; /** number of knots */ knots?: number;
  /** length of the splinters at the two ends, cm (0 = worn round) */ ends?: [number, number]; /** direction of the seam in the texture: where nobody looks */ cut?: V3; /** squeeze across that direction, 1 = round */ flat?: number; /** texels relative to the part */ scale?: number;
}
/** Where a place is on a line: along it (cm, and 0..1), around it (radians from the seam), how far out. */
interface On { d: number; s: number; t: number; a: number; r: number; /** offset in radii along the two axes of the slice */ u: number; v: number; }
export interface Log { /** finished, and without grain and splits for the light mesh */ f: Sdf; calm: Sdf; chart: Chart; /** place on the line; the object is reused */ on: (x: number, y: number, z: number) => On; /** 0..1 inside a split */ split: (x: number, y: number, z: number) => number; lo: V3; hi: V3; L: number; }

/** A line with a radius, ready to be asked where a place is. The base of logs, ropes and straps. */
export function track(P: V3[], R: number[], cut: V3 = [0, 0, 1], flat = 1, step = 1.6) {
  let n = 0; for (let i = 1; i < P.length; i++) n += len(...sub(P[i], P[i - 1])); const N = Math.max(4, Math.min(40, Math.ceil(n / step))), C = P.length > 2 ? curve(P, N) : Array.from({ length: N + 1 }, (_, i): V3 => [mix(P[0][0], P[1][0], i / N), mix(P[0][1], P[1][1], i / N), mix(P[0][2], P[1][2], i / N)]);
  const T: V3[] = C.map((_, i) => unit(sub(C[Math.min(N, i + 1)], C[Math.max(0, i - 1)]))), U: V3[] = []; let u = sub(cut, mul(T[0], dot(cut, T[0]))); if (len(...u) < 0.1) u = cross(T[0], [1, 0.3, 0.2]); u = unit(u); for (let i = 0; i <= N; i++) { u = unit(sub(u, mul(T[i], dot(u, T[i])))); U.push(u); } const W = T.map((t, i) => cross(t, U[i]));
  const S = [0]; for (let i = 0; i < N; i++) S.push(S[i] + len(...sub(C[i + 1], C[i]))); const L = S[N], rad = C.map((_, i) => ramp(R, i / N)), big = Math.max(...rad), lo = [0, 1, 2].map((k) => Math.min(...C.map((c) => c[k])) - big) as V3, hi = [0, 1, 2].map((k) => Math.max(...C.map((c) => c[k])) + big) as V3;
  const o: On = { d: 0, s: 0, t: 0, a: 0, r: 1, u: 0, v: 0 };
  /** Distance to the box around the line: cheap, for places far away. */
  const box = (x: number, y: number, z: number) => len(Math.max(lo[0] - x, 0, x - hi[0]), Math.max(lo[1] - y, 0, y - hi[1]), Math.max(lo[2] - z, 0, z - hi[2]));
  const on = (x: number, y: number, z: number) => {
    let bi = 0, bt = 0, bd = 1e9; for (let i = 0; i < N; i++) { const a = C[i], b = C[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz || 1e-9, px = x - a[0], py = y - a[1], pz = z - a[2], t = sat((px * dx + py * dy + pz * dz) / l2), ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, q = Math.sqrt(ex * ex + ey * ey + ez * ez) - (rad[i] + (rad[i + 1] - rad[i]) * t); if (q < bd) { bd = q; bi = i; bt = t; } }
    // the slice through this place is turned a little between two joints, so that grain runs on without a step
    const f = (i: number) => (x - C[i][0]) * T[i][0] + (y - C[i][1]) * T[i][1] + (z - C[i][2]) * T[i][2]; let f0 = f(bi), f1 = f(bi + 1); for (let k = 0; k < 3; k++) { if (f0 < 0 && bi > 0) { bi--; f1 = f0; f0 = f(bi); } else if (f1 > 0 && bi < N - 1) { bi++; f0 = f1; f1 = f(bi + 1); } else break; } bt = sat(f0 / (f0 - f1 || 1e-9));
    const a = C[bi], b = C[bi + 1], ua = U[bi], ub = U[bi + 1], va = W[bi], vb = W[bi + 1], m = (k: number, A: V3, B: V3) => A[k] + (B[k] - A[k]) * bt, ex = x - m(0, a, b), ey = y - m(1, a, b), ez = z - m(2, a, b), r = rad[bi] + (rad[bi + 1] - rad[bi]) * bt; const pu = ex * m(0, ua, ub) + ey * m(1, ua, ub) + ez * m(2, ua, ub), pv = ex * m(0, va, vb) + ey * m(1, va, vb) + ez * m(2, va, vb), ax = ex * m(0, T[bi], T[bi + 1]) + ey * m(1, T[bi], T[bi + 1]) + ez * m(2, T[bi], T[bi + 1]);
    o.r = r; o.u = pu / (r * flat); o.v = pv / r; o.a = Math.atan2(pv, pu / flat); o.s = S[bi] + (S[bi + 1] - S[bi]) * bt; o.t = o.s / L; if (flat === 1) o.d = bd; else { const e = Math.sqrt(o.u * o.u + o.v * o.v + (ax * ax) / (r * r)), g = Math.sqrt((o.u / flat) ** 2 + o.v * o.v + (ax * ax) / (r * r)); o.d = e < 0.05 ? -r * Math.min(1, flat) : (r * e * (e - 1)) / g; } return o; };
  const chart = (scale = 1, where?: Chart['where']): Chart => { const mean = rad.reduce((s, q) => s + q, 0) / rad.length, per = 2 * Math.PI * mean * (flat < 1 ? (1 + flat) / 2 : 1); return { uv: (x, y, z) => { const h = on(x, y, z); return [((h.a + 6.283185307) % 6.283185307) * (per / 6.283185307), h.s]; }, wrap: per, n: (x, y, z) => { const h = on(x, y, z), i = Math.min(N, Math.round(h.t * N)), l = len(h.u / flat, h.v, 0) || 1; return unit(add(mul(U[i], h.u / flat / l), mul(W[i], h.v / l))); }, scale, where }; };
  return { on, box, chart, lo, hi, L, C, T, U, W, rad, N };
}

/**
 * A piece of driftwood along P: grain that winds around it, splits that taper to both ends, knots the grain flows around.
 * The radius follows R.
 */
export function log(P: V3[], R: number[], o: WoodOpt = {}): Log {
  const { seed = 1, twist = 0.6, gnarl = 0.5, grain = 1, splits = 2, deep = 0.45, knots = 1, ends = [0, 0], cut = [0, 0, 1], flat = 1, scale = 1 } = o, q = track(P, R, cut, flat), rnd = dice(Math.round(seed * 7919) + 17), L = q.L, tw = (twist * 2 * Math.PI) / 100, big = Math.max(...R);
  const SP = Array.from({ length: splits }, () => { const l = L * rnd(0.3, 0.75), m = L * rnd(0.2, 0.8); return { a: rnd(0.5, 5.8), s: m, l: l / 2, w: rnd(0.16, 0.4) * Math.min(1.3, 0.5 + big * 0.18), e: rnd(0, 9) }; }), KN = Array.from({ length: knots }, () => ({ a: rnd(0.6, 5.7), s: L * rnd(0.15, 0.85), k: rnd(0.22, 0.42) * big + 0.25 }));
  const wrap = (a: number) => { a %= 6.283185307; return a > Math.PI ? a - 6.283185307 : a < -Math.PI ? a + 6.283185307 : a; };
  const inSplit = (h: On) => { let m = 0; for (const c of SP) { const e = (h.s - c.s) / c.l; if (e > 1 || e < -1) continue; const k = 1 - e * e, w = c.w * k * (0.75 + 0.5 * noise(h.s * 0.6, c.e, 1)), da = Math.abs(wrap(h.a + h.s * tw - c.a - 0.5 * (noise(h.s * 0.16 + c.e, 3, c.e) - 0.5) - 0.12 * (noise(h.s * 0.9, c.e, 5) - 0.5))) * h.r; if (da < w * 1.5) m = Math.max(m, smooth(w * 1.5, w * 0.35, da) * Math.min(1, k * 2)); } return m; };
  /** outline: slow bulges, used by both */
  const swell = (h: On, c: number, n: number) => { const k = Math.min(1, 1 / (Math.hypot(h.u, h.v) || 1)); return (noise(c * k * 1.05 + seed * 3.1, n * k * 1.05 + seed, h.s * 0.075 / (0.3 + big * 0.12)) - 0.5) * gnarl * 0.62 * h.r; };
  const endCut = (h: On, a: number, x: number, y: number, z: number) => { let d = -9; const sp = (len2: number) => len2 * (0.15 + 0.85 * Math.abs(noise(Math.cos(a) * 2.6 + seed, Math.sin(a) * 2.6, 0.3 + Math.min(1, Math.hypot(h.u, h.v)) * 1.1) * 2 - 1)); const e0 = ends[0], e1 = ends[1], A = q.C[0], B = q.C[q.N], ta = q.T[0], tb = q.T[q.N]; if (e0 > 0) d = Math.max(d, (sp(e0) - ((x - A[0]) * ta[0] + (y - A[1]) * ta[1] + (z - A[2]) * ta[2])) * 0.6); if (e1 > 0) d = Math.max(d, (sp(e1) - ((B[0] - x) * tb[0] + (B[1] - y) * tb[1] + (B[2] - z) * tb[2])) * 0.6); return d; };
  const field = (x: number, y: number, z: number, fine: boolean) => {
    const b = q.box(x, y, z); if (b > 2.2) return b + 0.3; const h = q.on(x, y, z); if (h.d > 2.5 || h.d < -big * 0.8 - 1) return h.d; const a = h.a + h.s * tw, c = Math.cos(a), n = Math.sin(a), rr = Math.hypot(h.u, h.v), k = Math.min(1, rr); let d = h.d - swell(h, c * rr, n * rr);
    let kn = 0, sh = 0; for (const e of KN) { const da = wrap(a - e.a) * h.r, ds = h.s - e.s, r = Math.hypot(da, ds * 0.72) / e.k; if (r < 3.2) { const g = bell(r, 1.1); d -= g * e.k * 0.34; if (fine && r < 1.25) { kn += (0.07 * Math.sin(r * 15) + 0.24 * smooth(0.45, 0.1, r)) * smooth(1.25, 0.95, r); } sh += (da < 0 ? -1 : 1) * e.k * 0.9 * Math.exp(-r * r * 0.55); } }
    if (fine) { const g = a + sh / h.r, gc = Math.cos(g) * k, gs = Math.sin(g) * k, w1 = h.r / 1.05, w2 = h.r / 0.42, s1 = h.s * 0.055 + seed, m1 = 1 - Math.abs(noise(gc * w1 + seed, gs * w1, s1) * 2 - 1), m2 = 1 - Math.abs(noise(gc * w2, gs * w2 + seed, h.s * 0.075) * 2 - 1), pit = noise(gc * w2 * 1.6, gs * w2 * 1.6, h.s * 0.22); // furrows run with the grain
      d += grain * (0.2 * smooth(0.45, 1, m1) * Math.min(1, h.r * 0.35) + 0.085 * m2 * m2 + 0.05 * (pit - 0.5)) + kn; const sp = inSplit(h); if (sp > 0) d += sp * Math.min(h.r * deep, 1.5); }
    if (ends[0] || ends[1]) d = Math.max(d, endCut(h, a, x, y, z)); return d; };
  return { f: (x, y, z) => field(x, y, z, true), calm: (x, y, z) => field(x, y, z, false), chart: q.chart(scale), on: q.on, split: (x, y, z) => (q.box(x, y, z) > 1 ? 0 : inSplit(q.on(x, y, z))), lo: q.lo, hi: q.hi, L };
}

/** Several pieces grown together (k = width of the joint), with the charts that unroll each of them. */
export function grown(list: Log[], k = 0.5) {
  const all = (pick: 'f' | 'calm'): Sdf => (x, y, z) => { let d = 1e9; for (const g of list) { const b = Math.max(g.lo[0] - x, x - g.hi[0], g.lo[1] - y, y - g.hi[1], g.lo[2] - z, z - g.hi[2]); if (b > 3.5 && b > d - 0.01) continue; d = smin(d, b > 3.5 ? b : g[pick](x, y, z), k); } return d; }, calm = all('calm'), which = (x: number, y: number, z: number) => { let b = 1e9, w = 0; for (let i = 0; i < list.length; i++) { const d = list[i].calm(x, y, z); if (d < b) { b = d; w = i; } } return w; };
  return { f: all('f'), calm, which, charts: list.map((g, i): Chart => ({ ...g.chart, bias: 0.25, where: (x, y, z) => which(x, y, z) === i })), split: (x: number, y: number, z: number) => { let m = 0; for (const g of list) m = Math.max(m, g.split(x, y, z)); return m; } };
}
/** n strands that wind around the way from A to B like the roots of an old tree, bulging by `out` (cm, in the middle of the way or wherever the row is high). */
export function braid(A: V3, B: V3, n: number, turns: number, out: number[], r: number[], o: WoodOpt & { phase?: number; squash?: number } = {}): Log[] {
  const t = unit(sub(B, A)), u = unit(sub([0, 0, -1], mul(t, dot([0, 0, -1], t)))), w = cross(t, u), L: Log[] = []; for (let i = 0; i < n; i++) { const P: V3[] = [], rnd = dice((o.seed ?? 1) * 100 + i * 7 + 3), K = 7; for (let j = 0; j <= K; j++) { const s = j / K, a = (o.phase ?? 0) + (i / n) * Math.PI * 2 + s * turns * Math.PI * 2, e = ramp(out, s) * rnd(0.82, 1.18); P.push(add(add(A, mul(sub(B, A), s)), add(mul(u, Math.cos(a) * e * (o.squash ?? 1)), mul(w, Math.sin(a) * e)))); } const kk = rnd(0.82, 1.15); L.push(log(P, r.map((q) => q * kk), { ...o, seed: (o.seed ?? 1) + i * 1.37, cut: sub(mul(add(A, B), 0.5), P[3]) })); } return L; }

/** Laid rope along P: three strands that wind around each other. */
export function rope(P: V3[], r: number, o: { lay?: number; cut?: V3; seed?: number } = {}): Log {
  const q = track(P, [r], o.cut ?? [0, 0, 1], 1, Math.max(0.5, r * 1.6)), lay = o.lay ?? 2.6 / r / 1.9, sd = o.seed ?? 1, wind = (h: On) => h.a + h.s * lay; const fine = (x: number, y: number, z: number) => { const b = q.box(x, y, z); if (b > 1.5) return b + 0.1; const h = q.on(x, y, z); if (h.d > 1) return h.d; const a = wind(h), s = Math.abs(Math.sin(a * 1.5)); return h.d + r * 0.34 * (1 - Math.sqrt(s)) + r * 0.07 * Math.sin(a * 12 + h.s * lay * 3) + 0.03 * (noise(h.s * 2, a * 2, sd) - 0.5) - r * 0.1; };
  return { f: fine, calm: (x, y, z) => { const b = q.box(x, y, z); return b > 1.5 ? b + 0.1 : q.on(x, y, z).d; }, chart: q.chart(), on: q.on, split: () => 0, lo: q.lo, hi: q.hi, L: q.L };
}
/** Rope wound n times around the axis A to B, lying on a surface `f`. Slightly uneven, as if done by hand. */
export function lashing(f: Sdf, A: V3, B: V3, n: number, r: number, seed = 1, per = 14): V3[] { const t = unit(sub(B, A)), u = unit(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1])), w = cross(t, u), P: V3[] = [], K = Math.round(n * per); for (let i = 0; i <= K; i++) { const a = (i / per) * Math.PI * 2, s = i / K + 0.05 * (noise(i * 0.23, seed, 1) - 0.5), c = add(A, mul(sub(B, A), s)), d = add(mul(u, Math.cos(a)), mul(w, Math.sin(a))); let e = 14; for (let k = 0; k < 40; k++) { const p = add(c, mul(d, e)), v = f(p[0], p[1], p[2]); if (v < 0.02) break; e -= v * 0.8; if (e < 0.5) break; } P.push(add(c, mul(d, e + r * 0.72))); } return P; }

/** Barnacles and shells: little ribbed cones with a dark mouth. `at`: [place, direction it looks, size]. */
export function barnacles(at: [V3, V3, number][], seed = 1) {
  const cell = 2.2, map = new Map<string, number[]>(), key = (x: number, y: number, z: number) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell); at.forEach(([p, , r], i) => { const done = new Set<string>(); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) { const k = key(p[0] + a * (r + 1), p[1] + b * (r + 1), p[2] + c * (r + 1)); if (!done.has(k)) { done.add(k); (map.get(k) ?? map.set(k, []).get(k)!).push(i); } } });
  const one = (i: number, x: number, y: number, z: number) => { const [p, n, r] = at[i], dx = x - p[0], dy = y - p[1], dz = z - p[2], h = (dx * n[0] + dy * n[1] + dz * n[2]) / r, px = dx - n[0] * h * r, py = dy - n[1] * h * r, pz = dz - n[2] * h * r, q = len(px, py, pz) / r, a = Math.atan2(px * n[1] - py * n[0] + pz * 0.7, pz * n[0] - px * n[2] + py * 0.7), top = 0.95, e = q - mix(1.02, 0.42, sat(h / top)) - 0.07 * Math.sin(a * 7 + i) * smooth(0.95, 0.2, h); return { d: Math.max(e * 0.85, h - top, -(q - 0.3 + 0.25 * (h - top)) * (h > 0.35 ? 1 : 0) - (h > 0.35 ? 0 : 9), -h - 0.5) * r, hole: h > 0.3 && q < 0.36 }; };
  const near = (x: number, y: number, z: number) => map.get(key(x, y, z)); void seed;
  return { f: ((x, y, z) => { const l = near(x, y, z); let d = 1.2; if (l) for (const i of l) d = Math.min(d, one(i, x, y, z).d); return d; }) as Sdf, paint: (o: Paint, x: number, y: number, z: number) => { const l = near(x, y, z); let d = 9, h = false; if (l) for (const i of l) { const e = one(i, x, y, z); if (e.d < d) { d = e.d; h = e.hole; } } o.shade = h ? 0.28 : (0.92 + 0.35 * o.edge) * (1 - 0.5 * o.deep); o.gloss = 0.25; } };
}
/** Throw places onto a surface: m tries around `c` within `R`, looking inwards; `ok` picks. Gives place, normal, size. */
export function scatter(f: Sdf, c: V3, R: number, m: number, size: [number, number], seed: number, from: V3 | null = null, ok: (p: V3, n: V3) => boolean = () => true): [V3, V3, number][] {
  const rnd = dice(seed), out: [V3, V3, number][] = []; for (let i = 0; i < m; i++) { const d = from ? unit(add(from, [rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5)])) : unit([rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)]), q: V3 = [c[0] + rnd(-R, R), c[1] + rnd(-R, R), c[2] + rnd(-R, R)]; let p = add(q, mul(d, R + 12)), hit = false; for (let k = 0; k < 70; k++) { const v = f(p[0], p[1], p[2]); if (v < 0.02) { hit = true; break; } p = sub(p, mul(d, v * 0.8)); if (dot(sub(p, q), d) < -R - 12) break; } if (!hit) continue; const e = 0.25, n = unit([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]), r = mix(size[0], size[1], rnd() ** 2.2); if (!ok(p, n) || out.some(([a, , b]) => len(...sub(a, p)) < (r + b) * 0.8)) continue; out.push([p, n, r]); } return out; }

/**
 * Bleached, wet wood. Slots of the part: [wood, dark wood, growth, glow]. Raised grain is pale and dry, furrows are dark and wet,
 * algae sits in hollows and low down; `ember` (0..1) lights the splits from inside.
 */
export function woodPaint(o: Paint, x: number, y: number, z: number, n: V3, split = 0, ember = 0, moss = 0.4) {
  const big = fbm(x * 0.11 + 5, y * 0.09, z * 0.11, 3), fine = fbm(x * 0.8, y * 0.5, z * 0.8, 3), run = fbm(x * 0.7, y * 0.07 + 3, z * 0.7, 2); o.b = sat(o.deep * 1.35 + 0.95 * smooth(0.55, 0.72, big) * 0.55 + 0.35 * smooth(0.52, 0.7, run) - 0.25 * o.edge);
  const g = sat(smooth(0.5, 0.66, fbm(x * 0.2 + 31, y * 0.16, z * 0.2, 3)) * (0.35 + 0.65 * sat(n[1] * 0.8 + 0.4)) * (0.5 + 0.9 * o.deep) * moss * 1.6); o.c = g * (1 - split); o.b *= 1 - o.c; const e = split * ember; o.d = e; if (e > 0) { o.b *= 1 - e; o.c *= 1 - e; }
  o.shade = (0.8 + 0.4 * (big - 0.4) + 0.24 * (fine - 0.45)) * (1 + 0.34 * o.edge) * (1 - 0.35 * o.deep) * (1 - 0.45 * split * (1 - ember)) + 0.5 * e; o.shade = Math.max(0.3, o.shade) /* darker than that means: torn away */; o.gloss = clamp(0.3 + 0.55 * smooth(0.45, 0.7, fbm(x * 0.13, y * 0.2 + 9, z * 0.13, 2)) + 0.25 * o.deep - 0.15 * o.edge, 0, 1); }
/** How strongly the light of the heart falls on a place: for the glow painted on the inner side of ribs and sleeves. */
export const lit = (c: V3, R: number, x: number, y: number, z: number, n: V3) => { const d: V3 = [c[0] - x, c[1] - y, c[2] - z], l = len(...d); return l > R ? 0 : sat(dot(d, n) / (l || 1) + 0.15) * (1 - l / R) ** 1.5; };
export { bump };
