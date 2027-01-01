import { clamp, smooth } from '../../core/math';
import { noise2 } from '../../core/rng';
import { Mesher, V3 } from './mesher';
import { C, mixHex, moss } from './parts';

/**
 * Clinker-built boats: overlapping planks, keel, stem and gunwale. Upside down they are the roofs of the Lantern Sea,
 * the right way up they are dinghies. The keel runs along z from z0 to z1 (the bow); the gunwale is at y = 0 and the keel at y = H.
 */
export interface HullOpt {
  z0: number; z1: number; /** half width and height */ B: number; H: number; /** how much the gunwale drops at the ends */ sheer?: number; rake?: number; /** planks per side, steps along the boat */ N?: number; st?: number;
  /** 'cut': sawn through, the way a roof gets its open front */ start: 'cut' | 'bow' | 'transom'; /** paint above the water, stripe, paint below, trim */ paint: number; stripe: number; bottom: number; trim: number;
  /** 0 new .. 1 very old */ wear?: number; moss?: number; inside?: number; ribs?: number; keel?: number;
}
export function hull(m: Mesher, o: HullOpt) {
  const { z0, z1, B, H, start } = o, sheer = o.sheer ?? 0.5, rake = o.rake ?? 0.9, N = o.N ?? 9, st = o.st ?? 16, wear = o.wear ?? 0.5, sd = Math.floor(m.r.next() * 999), lap = 0.02 + B * 0.011, HALF = Math.PI / 2;
  const tau = (t: number) => (start === 'cut' ? t : t * 2 - 1);
  const wid = (t: number) => { const q = tau(t), a = Math.abs(q); return start === 'transom' && q < 0 ? 1 - 0.34 * a * a : Math.pow(Math.max(0, 1 - Math.pow(a, 2.5)), 0.68); };
  const P = (t: number, a: number, off: number, s: number): V3 => {
    const q = tau(t), e = Math.abs(q), w = B * wid(t), yg = -sheer * Math.pow(e, 2.2), yk = H * (1 - 0.2 * e * e - 0.16 * Math.pow(e, 7)), c = Math.cos(a), n = Math.sin(a), rk = start === 'transom' && q < 0 ? 0.25 : 1;
    return [s * (w * Math.pow(Math.max(0, c), 0.74) + 0.05 + off * (0.25 + 0.75 * c)), yg + (yk - yg) * Math.pow(Math.max(0, n), 0.9) + off * n, z0 + (z1 - z0) * t - Math.sign(q) * rk * rake * n * n * smooth(0.35, 1, e)];
  };
  const nrm = (t: number, a: number, s: number): V3 => { const e = 0.012, p = P(clamp(t - e, 0, 0.995), a, 0, s), q = P(clamp(t + e, 0.005, 1), a, 0, s), u = P(t, clamp(a - 0.05, 0, HALF), 0, s), v = P(t, clamp(a + 0.05, 0, HALF), 0, s), x = (q[1] - p[1]) * (v[2] - u[2]) - (q[2] - p[2]) * (v[1] - u[1]), y = (q[2] - p[2]) * (v[0] - u[0]) - (q[0] - p[0]) * (v[2] - u[2]), z = (q[0] - p[0]) * (v[1] - u[1]) - (q[1] - p[1]) * (v[0] - u[0]), l = (Math.hypot(x, y, z) || 1) * -s; return [x / l, y / l, z / l]; };
  const old = m.mottle; m.mottle = 0.02; m.mat('wood'); const half = Math.max(1, Math.round(N * 0.3));
  for (const s of [-1, 1]) for (let j = 0; j < N; j++) {
    const a0 = (j / N) * HALF, a1 = ((j + 1) / N) * HALF; let left = 0, tone = 1, v0 = 0; const zone = j < half ? o.paint : j === half ? o.stripe : o.bottom, L = z1 - z0;
    for (let i = 0; i < st; i++) {
      // boards of random length, each with its own shade of paint
      if (left-- <= 0) { left = 2 + Math.floor(m.r.next() * 4); tone = 0.84 + m.r.next() * 0.26; v0 = Math.floor(m.r.next() * 4) * 0.5 + 0.05; }
      const t0 = i / st, t1 = (i + 1) / st, k = m.room(8, 4), A = P(t0, a0, lap, s), Bp = P(t1, a0, lap, s), Cp = P(t1, a1, 0.004, s), D = P(t0, a1, 0.004, s), nA = nrm(t0, a0, s), nB = nrm(t1, a0, s), nC = nrm(t1, a1, s), nD = nrm(t0, a1, s);
      const put = (p: V3, n: V3, u: number, v: number, sh: number) => {
        const w = noise2(p[2] * 1.15 + s * 7 + j * 0.31, p[1] * 1.5 + j * 1.7, sd), w2 = noise2(p[2] * 4.2 + j * 5, p[0] * 3.1, sd + 3), bare = smooth(0.62, 0.3, w - wear * 0.36 + (w2 - 0.5) * 0.34), green = (o.moss ?? 0) * smooth(0.45, 0.72, noise2(p[2] * 0.9 + 3, p[0] * 0.9 + s, sd + 9) + n[1] * 0.3 - 0.12 + (w2 - 0.5) * 0.3) * smooth(0.25, 0.8, n[1]);
        m.color(mixHex(mixHex(zone, C.drift, bare * 0.72), 0x6f8f42, clamp(green, 0, 0.9))); m.v(p[0], p[1], p[2], n[0], n[1], n[2], u, v, tone * sh * (0.92 + w2 * 0.16));
      };
      const g = a1 - a0, hgt = g * (B + H) * 0.5; put(A, nA, t0 * L, v0, 1.04); put(Bp, nB, t1 * L, v0, 1.04); put(Cp, nC, t1 * L, v0 + Math.min(0.4, hgt), 0.8); put(D, nD, t0 * L, v0 + Math.min(0.4, hgt), 0.8); m.quad(k, k + 1, k + 2, k + 3);
      // the edge that overlaps the plank below
      const A2 = P(t0, a0, -0.01, s), B2 = P(t1, a0, -0.01, s), dn: V3 = [s * 0.3, -0.95, 0]; put(A, dn, t0 * L, v0, 0.55); put(Bp, dn, t1 * L, v0, 0.55); put(B2, dn, t1 * L, v0 + 0.05, 0.3); put(A2, dn, t0 * L, v0 + 0.05, 0.3); m.quad(k + 4, k + 5, k + 6, k + 7);
    }
  }
  m.mottle = old;
  // the inside, seen from under the eaves
  const ins = o.inside ?? 0x7a5a40, skin = Math.max(0.07, B * 0.022); m.mat('wood').color(ins).grid(Math.max(4, st >> 1), 8, (u, v) => { const a = (v * 2 - 1) * HALF, s = a < 0 ? -1 : 1, p = P(u, HALF - Math.abs(a), -skin, s); return [Math.abs(v - 0.5) < 0.01 ? 0 : p[0], p[1], p[2]]; }, -1, (_u, v) => 0.5 + 0.42 * Math.abs(v * 2 - 1));
  // keel, stem and gunwale
  const kw = o.keel ?? B * 0.045, line: V3[] = []; for (let i = 0; i <= st; i++) { const p = P(i / st, HALF, 0, 1); line.push([0, p[1] + kw * 0.7, p[2]]); } const stem = (t: number, q: number) => { const R: V3[] = []; for (let i = 5; i >= 0; i--) { const p = P(t, (i / 5) * HALF, 0, 1); R.push([0, p[1] - (i === 0 ? kw : 0), p[2] + q * kw * 0.8]); } return R; };
  m.mat('wood').color(mixHex(o.trim, C.oakD, 0.25)); const bar = (Q: V3[]) => m.tube(Q, kw * 1.15, B > 2 ? 7 : 5, 3, 0.72); bar(line); bar(stem(1, 1)); if (start === 'bow') bar(stem(0, -1));
  m.color(o.trim); for (const s of [-1, 1]) { const G: V3[] = []; for (let i = 0; i <= st; i++) { const p = P(i / st, 0, lap, s); G.push([p[0], p[1] - 0.01, p[2]]); } m.tube(G, Math.max(0.045, B * 0.022), B > 2 ? 6 : 4, 1, 1.5); }
  if (start === 'transom') { const F: V3[] = []; for (let i = -7; i <= 7; i++) { const p = P(0, HALF - Math.abs(i / 7) * HALF, 0.01, i < 0 ? -1 : 1); F.push([i ? p[0] : 0, p[1], p[2]]); } const c = m.room(F.length, F.length - 2); m.color(o.paint); for (const p of F) m.v(p[0], p[1], p[2] - 0.01, 0, 0.1, -1, p[0], 0.05 + (p[1] + sheer) * 0.33); for (let i = 1; i < F.length - 1; i++) m.tri(c, c + i, c + i + 1); m.color(o.trim); m.tube(F.map((p) => [p[0], p[1], p[2] - 0.03] as V3), Math.max(0.03, B * 0.016), 5); }
  for (let i = 0; i < (o.ribs ?? 0); i++) { const t = start === 'cut' ? 0.03 + i * 0.13 : 0.18 + (i / Math.max(1, o.ribs! - 1)) * 0.64, R: V3[] = []; for (let q = -4; q <= 4; q++) { const a = HALF - Math.abs(q / 4) * HALF, p = P(t, a, -skin - 0.03, q < 0 ? -1 : 1); R.push([q ? p[0] : 0, p[1], p[2]]); } m.color(C.oakD).tube(R, B * 0.018 + 0.015, B > 2 ? 5 : 3); }
  /** A point on the outside: t along the boat, a = 0 gunwale .. 1 keel, s = side. */
  return { at: (t: number, a: number, s: number, off = 0) => P(t, a * HALF, off, s), normal: (t: number, a: number, s: number) => nrm(t, a * HALF, s), moss: (n: number, size: number) => { for (let i = 0; i < n; i++) { const t = start === 'cut' ? 0.05 + m.r.next() * 0.85 : 0.12 + m.r.next() * 0.76, a = 0.55 + m.r.next() * 0.4, s = m.r.next() < 0.5 ? -1 : 1, p = P(t, a * HALF, 0, s), q = nrm(t, a * HALF, s), k = size * (0.5 + m.r.next()); m.push(p[0], p[1], p[2], 0, 0, -Math.asin(clamp(q[0], -1, 1)) * 0.9); moss(m, 0, 0, 0, k, k * 0.26, k * (1 + m.r.next())); m.pop(); } } };
}
/** A rowing boat afloat or on the sand: the waterline is at y = 0, the bow points to -z. About `L` metres long. */
export function rowboat(m: Mesher, L: number, paint: number, stripe: number, trim: number, oars = true) {
  const B = L * 0.19, H = L * 0.165; m.push(0, H * 0.62, 0, Math.PI, 0, Math.PI); // turn the roof over
  hull(m, { z0: -L / 2, z1: L / 2, B, H, sheer: H * 0.42, rake: L * 0.07, N: 4, st: 9, start: 'transom', paint, stripe, bottom: 0xe8ddc4, trim, wear: 0.25, inside: 0xb08a5e, ribs: 4, keel: 0.045 }); m.pop();
  m.mat('wood').color(C.oakL); const f = H * 0.62; m.box(0, -H * 0.18, 0, B * 1.15, 0.03, L * 0.72, 0.01); for (const z of [-L * 0.22, L * 0.06, L * 0.33]) m.box(0, f * 0.58, z, B * (z > L * 0.2 || z < -L * 0.2 ? 1.5 : 1.86), 0.05, 0.24, 0.015);
  if (oars) for (const s of [-1, 1]) { m.color(0xc8a06a).tube([[s * B * 0.42, f * 0.72, -L * 0.3], [s * B * 0.6, f * 0.74, L * 0.28]], 0.022, 5); m.push(s * B * 0.61, f * 0.74, L * 0.36, s * 0.05).color(trim).box(0, 0, 0, 0.13, 0.025, L * 0.16, 0.01).pop(); }
  m.mat('bark'); return f;
}
