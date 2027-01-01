import { add, clamp, cross, dice, dot, len, mix, mul, ramp, sat, Sdf, smooth, sub, unit, V3 } from './kit';
import { slope } from './mesh';
import type { Hand } from './part';

/**
 * Hair made of locks: ribbons of three corners across, each a picture of combed strands (see `strips.ts`), laid in layers.
 * Everything is real geometry, nothing is see-through: phones pay dearly for transparent pixels, and thin slivers of hair
 * that stand off the head read better than blurred edges anyway.
 */
export interface Lock {
  /** middle line, and the direction away from the head at each point */ p: V3[]; n: V3[]; /** half width along the lock (see `ramp`), cm */ w: number[]; /** name of the strip, and where across it this lock takes its picture (0..1) and how wide a share */ on: string; u?: number; share?: number; /** length of the picture used */ v?: [number, number];
  /** how round it is: 0 flat .. 1 */ round?: number; /** corners across: 2 flat, 3 curved; 0 = a closed tube */ across?: number; sides?: number; /** keep every ring close up: strands of a plait */ whole?: boolean; /** 0 = far and near, 1 = near and middle, 2 = only close up */ layer: 0 | 1 | 2;
  /** which bones it hangs on: [a, b, share of b at a place] */ bind: (q: V3, s: number) => [number, number, number]; /** whose movement of the face it follows; its first point if not given */ root?: V3; /** brightness of the whole lock */ tone?: number; /** turns around itself along the way, in radians */ twist?: number;
}
/** Direction away from the head, smoothed so that ears and noses do not throw the hair about. */
export const away = (f: Sdf, q: V3, e = 1.1): V3 => { const N: V3 = [0, 0, 0]; slope(f, q[0], q[1], q[2], e, N); return N; };
/** Move a place to the height h over f. */
export const over = (f: Sdf, q: V3, h: number, e = 0.9): V3 => { let p = q; for (let i = 0; i < 5; i++) { const N = away(f, p, e), d = f(...p) - h; p = [p[0] - N[0] * d, p[1] - N[1] * d, p[2] - N[2] * d]; } return p; };
export interface Growth { /** cm */ long: number; /** points */ n: number; /** height over the skin along the way */ lift: number[]; /** where it wants to go */ flow: (q: V3, s: number) => V3; /** 0 follows the flow at once .. 1 never */ stiff?: number; /** below this height (cm over the floor) it hangs free and is only kept out of the body */ free?: number; /** sideways waves: how far, how many, where it starts */ wave?: [number, number, number]; /** tip pulled sideways, out or in */ flick?: number; start?: V3; }
/** Lets a lock grow from a root: along the flow, at its height over the body. */
export function grow(f: Sdf, root: V3, g: Growth): { p: V3[]; n: V3[] } {
  const P: V3[] = [], N: V3[] = [], M = g.n * 3, ds = g.long / M, low = g.free ?? -1; let q = over(f, root, Math.max(0.02, g.lift[0])), d = unit(g.start ?? g.flow(q, 0)); for (let i = 0; i <= M; i++) { const s = i / M, m = away(f, q); if (i % 3 === 0) { const w = g.wave, side = unit(cross(m, d)), a = w ? w[0] * Math.sin((s * w[1] + w[2]) * 6.2832) * smooth(0, 0.25, s) : 0; P.push(add(q, mul(side, a + (g.flick ?? 0) * s * s * s))); N.push(m); }
    const held = q[1] > low; let t = g.flow(q, s); if (held) t = sub(t, mul(m, dot(t, m))); d = unit(add(mul(d, g.stiff ?? 0.5), mul(unit(t), 1 - (g.stiff ?? 0.5)))); if (held) d = unit(sub(d, mul(m, dot(d, m) * 0.9))); q = add(q, mul(d, ds)); const h = ramp(g.lift, s), e = f(...q); if (held) q = add(q, mul(m, (h - e) * 0.8)); else if (e < h) q = add(q, mul(m, (h - e) * 0.9)); }
  return { p: P, n: N };
}
/** Evenly spread places on the skin where `where` allows, at least `gap` apart. */
export function roots(f: Sdf, c: V3, r: V3, gap: (q: V3) => number, where: (q: V3) => boolean, seed: number, most = 400): V3[] { const rnd = dice(seed), out: V3[] = []; for (let t = 0; t < 14000 && out.length < most; t++) { const u = rnd(-1, 1), g = rnd(0, 6.2832), k = Math.sqrt(1 - u * u); let q = over(f, [c[0] + k * Math.cos(g) * r[0], c[1] + u * r[1], c[2] + k * Math.sin(g) * r[2]], 0.02, 0.4); if (Math.abs(f(...q) - 0.02) > 0.05) q = over(f, q, 0.02, 0.4); if (Math.abs(f(...q) - 0.02) > 0.15 || !where(q)) continue; /* far from the skin the field is only a guess: never root in the air */ const w = gap(q); if (out.some((o) => len(...sub(o, q)) < w)) continue; out.push(q); } return out; }

/** Makes the mesh of a head of hair. `dark`: what else throws shade on it. */
/** The rings a lock needs close up: those that lie on a straight line between their neighbours (within `slack` cm, width counted too) are left out. Never a fixed share: a chord cuts through the skull. */
function bends(l: Lock, slack: number): number[] {
  const n = l.p.length, W = l.p.map((_, k) => ramp(l.w, k / (n - 1))), go = (a: number, b: number): number[] => { let most = slack, at = -1; for (let k = a + 1; k < b; k++) { const s = (k - a) / (b - a), d = len(...sub(l.p[k], add(mul(l.p[a], 1 - s), mul(l.p[b], s)))) + 0.5 * Math.abs(W[k] - mix(W[a], W[b], s)); if (d > most) { most = d; at = k; } } return at < 0 ? [b] : [...go(a, at), ...go(at, b)]; };
  return [0, ...go(0, n - 1)];
}
export function weave(L: Lock[], dark?: Sdf): Hand {
  const strips = [...new Set(L.map((l) => l.on))], H: Hand = { P: [], N: [], T: [], UV: [], on: [], ao: [], bind: [], root: [], I: [[], [], []], strips }, own: number[] = [], rnd = dice(5); const quad = (I: number[], a: number, b: number, c: number, d: number) => I.push(a, c, b, b, c, d);
  // discs along every lock: what lies over a place takes its light
  const D: { p: V3; n: V3; a: number; i: number }[] = []; L.forEach((l, i) => { if (l.layer === 2 && l.w[0] < 0.25) return; for (let k = 0; k < l.p.length - 1; k++) D.push({ p: mul(add(l.p[k], l.p[k + 1]), 0.5), n: l.n[k], a: 2 * ramp(l.w, (k + 0.5) / (l.p.length - 1)) * len(...sub(l.p[k + 1], l.p[k])), i }); });
  const cell = 3, B = new Map<string, number[]>(); D.forEach((d, i) => { const k = d.p.map((v) => Math.floor(v / cell)).join(); (B.get(k) ?? B.set(k, []).get(k)!).push(i); });
  const light = (q: V3, n: V3, i: number) => { let o = 0; const c = q.map((v) => Math.floor(v / cell)); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const j of B.get([c[0] + x, c[1] + y, c[2] + z].join()) ?? []) { const d = D[j]; if (d.i === i) continue; const v = sub(d.p, q), r = len(...v); if (r > cell * 1.3) continue; const u = mul(v, 1 / (r || 1)), a = dot(u, n); if (a > 0) o += (d.a * a * (0.35 + 0.65 * Math.abs(dot(u, d.n)))) / (3.1416 * r * r + d.a); } return 1 / (1 + o * 0.95); };
  L.forEach((l, i) => {
    const n = l.p.length, tube = l.across === 0, K = tube ? l.sides ?? 5 : l.across ?? 3, share = l.share ?? 0.3, u0 = (l.u ?? rnd()) * (1 - share), v = l.v ?? [0, 1], base = H.P.length / 3, tone = l.tone ?? 1, row: number[] = []; let S0: V3 = [0, 0, 0];
    for (let k = 0; k < n; k++) { const s = k / (n - 1), w = ramp(l.w, s), t = unit(sub(l.p[Math.min(n - 1, k + 1)], l.p[Math.max(0, k - 1)])), m0 = l.n[k]; let side = unit(cross(m0, t)); if (len(...side) < 0.5) side = S0; S0 = side; let m = unit(cross(t, side)); if (l.twist) { const a = l.twist * s, c = Math.cos(a), e = Math.sin(a), q = side; side = unit(add(mul(q, c), mul(m, e))); m = unit(cross(t, side)); }
      row.push(H.P.length / 3); const num = tube ? K + 1 : w < 0.03 && k === n - 1 ? 1 : K; for (let j = 0; j < num; j++) { let q: V3, nn: V3, u: number; if (tube) { const a = (j / K) * 6.2832; nn = unit(add(mul(side, Math.sin(a)), mul(m, Math.cos(a)))); q = add(l.p[k], mul(nn, w)); u = j / K; } else { const e = num === 1 ? 0 : (j / (K - 1)) * 2 - 1, r = l.round ?? 0.5; nn = unit(add(m, mul(side, e * r * 1.25))); q = add(l.p[k], add(mul(side, e * w), mul(m, -Math.abs(e) * r * w * 0.55))); u = (e + 1) / 2; }
        H.P.push(...q); H.N.push(...nn); H.T.push(...t); H.UV.push(tube ? u : u0 + u * share, mix(v[0], v[1], s)); H.on.push(strips.indexOf(l.on)); own.push(i); H.bind.push(...l.bind(q, s)); H.root.push(...(l.root ?? l.p[0])); const dk = dark ? clamp(0.55 + dark(...q) * 0.25, 0.55, 1) : 1; H.ao.push(sat(light(q, nn, i) * mix(0.72, 1, sat(s * 3)) * tone * dk)); } }
    const cnt = (k: number) => (k + 1 < n ? row[k + 1] : H.P.length / 3) - row[k], strip = (I: number[], ks: number[], js: number[]) => { for (let a = 0; a + 1 < ks.length; a++) { const A = row[ks[a]], C = row[ks[a + 1]], one = cnt(ks[a + 1]) === 1; for (let j = 0; j + 1 < js.length; j++) one ? I.push(A + js[j], C, A + js[j + 1]) : quad(I, A + js[j], A + js[j + 1], C + js[j], C + js[j + 1]); } };
    const all = Array.from({ length: n }, (_, k) => k), W = tube ? Array.from({ length: K + 1 }, (_, j) => j) : Array.from({ length: K }, (_, j) => j), some = (c: number) => Array.from({ length: c + 1 }, (_, k) => Math.round((k / c) * (n - 1))), two = tube ? (K > 4 ? [0, 2, 3, K] : K > 3 ? [0, 1, 3, K] : W) : [0, K - 1], mid = Math.min(n - 1, tube ? (n > 9 ? Math.round(n / 4) : 2) : n > 9 ? Math.round(n / 3) : n > 5 ? 3 : 2); strip(H.I[0], tube || l.whole ? all : bends(l, l.layer === 0 ? 0.26 : l.w[0] < 0.1 ? 0.06 /* a hair with a kink looks like a wire */ : 0.13), W); if (l.layer < 2) strip(H.I[1], some(mid), two); if (l.layer < 1) strip(H.I[2], some(Math.min(n - 1, n > 9 ? 3 : 2)), two); void base; });
  return H;
}
