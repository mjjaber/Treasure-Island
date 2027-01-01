import { bump, cross, curve, dice, drape, dot, mix, noise, ramp, sat, Sdf, smin, smooth, smax, Stroke, strokes, sub, table, unit, V3, add, mul } from '../kit';
import { slope } from '../mesh';
import type { Part } from '../part';
import { EYE_Y, headSkin, inHair } from './head';
import { around, flat } from '../unwrap';
import { scarfEdge } from './extras';


/** Combed back by the wind: volume over the forehead, close at the sides and the neck. */
export function hairShort(): Part {
  const rnd = dice(77), S: Stroke[] = [], G: Stroke[] = [], at: V3[] = [], N: V3 = [0, 0, 0], skin = (p: V3) => { for (let i = 0; i < 6; i++) { slope(headSkin, p[0], p[1], p[2], 0.25, N); const d = headSkin(...p); p = [p[0] - N[0] * d, p[1] - N[1] * d, p[2] - N[2] * d]; } return p; };
  const top = (y: number) => smooth(4.5, 9.5, y - EYE_Y), turnOf = (x: number, z: number) => (Math.atan2(Math.abs(x), -(z + 0.4)) * 180) / Math.PI;
  /** Which way hair wants to lie: back and a little to his right on top, down and back at the sides, straight down behind. */
  const flow = (q: V3): V3 => { const y = q[1] - EYE_Y, a = turnOf(q[0], q[2]), side = Math.sign(q[0] || 1), t = top(q[1]), b = smooth(95, 150, a), over: V3 = [-0.42 + 0.35 * noise(q[0] * 0.22, 3, q[2] * 0.22), 0.1, 1], sides: V3 = [0, -1, mix(0.35, 0.75, sat((y + 1) / 6))], back: V3 = [side * -0.12, -0.95, 0.35]; return add(mul(add(mul(sides, 1 - b), mul(back, b)), 1 - t), mul(over, t)); };
  for (let i = 0, tries = 0; i < 420 && tries < 9000; tries++) { const u = rnd(-1, 1), g = rnd(0, 6.2832), c = Math.sqrt(1 - u * u); let q: V3 = [c * Math.cos(g) * 9, EYE_Y + 3 + u * 11, c * Math.sin(g) * 11]; q = skin(q); const deep = inHair(...q); if (deep < 0.2) continue; const t = top(q[1]), fr = smooth(75, 25, turnOf(q[0], q[2])) * smooth(3, 0.5, deep), gap = mix(0.75, 1.2, t) * (1 - 0.3 * fr); if (at.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) < gap)) continue; at.push(q); i++;
    // walk along the flow, held at a height that rises and falls again
    const L = mix(rnd(2.2, 3.2), rnd(5.2, 7.6), t) * mix(0.75, 1, sat(deep / 2)), n = 8, P: V3[] = [], U: V3[] = []; let p = q; const fl = rnd(-0.14, 0.14), lift = mix(rnd(0.24, 0.42), rnd(0.9, 1.5), t) * mix(0.35, 1, sat(deep / 2.2)) + fr * rnd(0.6, 1.2); for (let k = 0; k <= n; k++) { slope(headSkin, ...p, 0.3, N); const m: V3 = [...N]; const s = k / n, h = lift * (0.2 + 0.95 * Math.sin(Math.PI * Math.min(1, s * 0.86 + 0.1)) + (rnd() < 0.6 ? 0.05 : 0.3) * s * s * s) + 0.14; P.push(add(p, mul(m, h))); U.push(m); let d = flow(p); d = unit(sub(d, mul(m, dot(d, m)))); const w = cross(m, d); d = unit(add(d, mul(w, fl + 0.12 * Math.sin(s * 4 + i)))); p = skin(add(p, mul(d, L / n))); }
    // a lock is a bundle of strands that spreads at the root and meets again at the tip
    const w = mix(rnd(0.42, 0.58), rnd(0.75, 1.15), t); G.push({ p: P, up: U, r: [w * 0.9, w * 1.25, w * 1.3, w * 1.25, w * 1.05, w * 0.75, w * 0.2], flat: 0.62 }); const m = Math.round(mix(3, 5, t)); for (let j = 0; j < m; j++) { const o = (j / (m - 1)) * 2 - 1 + rnd(-0.12, 0.12), h = (1 - o * o) * 0.5 * w + rnd(-0.1, 0.1), cut = rnd(0.82, 1), r = (w / m) * rnd(1.35, 1.9); const Q = P.map((_, k) => { const s = (k / n) * cut, i0 = Math.min(n - 1, Math.floor(s * n)), fr = s * n - i0, c = add(mul(P[i0], 1 - fr), mul(P[i0 + 1], fr)), up = U[i0], d = unit(sub(P[i0 + 1], P[i0])), side = unit(cross(up, d)), e = Math.sin(Math.PI * Math.min(1, 0.22 + s * 0.86)) ** 0.8; return add(add(c, mul(side, o * w * e)), mul(up, h * e)); }); S.push({ p: Q, up: U, r: [r * 0.5, r, r, r * 0.95, r * 0.8, r * 0.5, 0.03], flat: 0.7, id: i * 8 + j }); } }
  // a few locks have come loose and hang over the forehead
  ([[[-2.2, 8.6], [-3.4, 8.0], [-4.1, 6.3], [-3.9, 4.9]], [[-1.2, 8.7], [-2.2, 8.5], [-3.1, 7.2], [-3.3, 6.0]], [[0.6, 8.6], [-0.3, 8.7], [-1.5, 7.9], [-2.0, 6.9]], [[3.4, 8.4], [4.3, 7.9], [4.9, 6.4], [4.8, 5.2]]] as [number, number][][]).forEach((l, i) => { const P = curve(l.map(([x, y], k): V3 => drape(headSkin, [x * 1.13, EYE_Y + y * 1.13, -18], [0, 0, 1], [0.9, 1.15, 0.5, 0.22][k])), 9), U = P.map((): V3 => [0, 0.2, -1]), w = [0.42, 0.34, 0.3, 0.26][i]; G.push({ p: P, up: U, r: [w, w * 1.5, w * 1.3, w, w * 0.3], flat: 0.6 }); for (let j = -1; j <= 1; j++) S.push({ p: P.map((q, k): V3 => [q[0] + j * w * 0.75 * Math.sin(Math.PI * Math.min(1, 0.2 + k / 11)), q[1] + 0.1 * j, q[2] - 0.08 * (1 - j * j)]), up: U, r: [w * 0.3, w * 0.62, w * 0.55, w * 0.4, 0.03], flat: 0.7, id: 9000 + i * 8 + j }); });
  const grain = (s: number, along: number, id: number) => (0.016 * Math.cos(s * 7 + id) + 0.03 * (noise(s * 3, along * 0.16, id * 3.1) - 0.5)) * sat(1.4 - Math.abs(s));
  const K = strokes(S, 0.06, grain, 0.9);
  // the cap under the locks: closed to the scalp at the hairline
  const cap: Sdf = (x, y, z) => { const e = inHair(x, y, z), h = headSkin(x, y, z); return smax(h - 0.28 * smooth(-0.1, 1.1, e) - 0.75 * top(y) * smooth(0.5, 3, e), -e * 0.7, 0.25) + 0.05 * (noise(x * 3, y * 0.7, z * 3) - 0.5); };
  const f: Sdf = (x, y, z) => smin(K.f(x, y, z), cap(x, y, z), 0.12);
  const H = strokes(G, 0.4, undefined, 1.2).f, hull: Sdf = (x, y, z) => smin(H(x, y, z), cap(x, y, z) - 0.05, 0.4);
  return { name: 'hair.short', hull, depth: 0.6, lo: [-12, 155, -15], hi: [12, 184, 15], cell: 0.16, tris: [1900, 520, 160], texel: 11, fine: 2, slots: ['hair', 'dark', 'sash', 'metal'], charts: [around([0, 165, 1], 11, 180, { where: (_, y) => y < 175 }), flat([0, 1, 0], [0, 0, -1], { where: (_, y) => y > 171 })], bind: () => [3, 3, 0],
    keep: (x, y, z) => headSkin(x, y, z) > -0.25, grain: (x, y, z) => { const h = K.mark(x, y, z); if (h.i < S.length - 12) return flow([x, y, z]); // only the loose locks go their own way: the light on the rest should be calm
      const P = S[h.i].p, k = Math.min(P.length - 2, Math.floor(h.t * (P.length - 1))); return sub(P[k + 1], P[k]); }, near: [headSkin], under: { headscarf: (x, y, z) => Math.max(0.35 - scarfEdge(x, y, z), headSkin(x, y, z) - 4) },
    layers: [{ f, paint: (o, x, y, z) => { const h = K.mark(x, y, z), deep = h.i < 0 ? 1 : 0; o.shade = deep ? 0.7 : 0.78 + 0.24 * ramp([0.3, 0.7, 0.95, 1.1], h.t) + 0.12 * (noise(Math.floor(h.i / 4) * 7.7, 1, 1) - 0.5) - 0.12 * bump(Math.abs(h.s) - 1, 0.4); o.gloss = 0.45; } }] };
}
