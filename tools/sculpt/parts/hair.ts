import { bump, cross, dice, dot, mix, noise, ramp, sat, Sdf, smin, smooth, smax, Stroke, strokes, sub, table, unit, V3, add, mul } from '../kit';
import { slope } from '../mesh';
import type { Part } from '../part';
import { EYE_Y, headSkin } from './head';
import { around, flat } from '../unwrap';

/** Lowest edge of the hair (cm above the eyes) by the angle around the head: 0 = front, 180 = back. */
const EDGE = table([[0, 7.9], [22, 8.1], [38, 7.4], [52, 5.0], [63, 2.2], [72, -2.4], [80, -2.8], [86, 1.4], [104, 2.2], [122, -1.4], [140, -5.6], [180, -7.6]]);
const angle = (x: number, z: number) => (Math.atan2(Math.abs(x), -(z + 0.4)) * 180) / Math.PI;
/** How deep inside the hair a place on the scalp is, in cm. */
const inHair = (x: number, y: number, z: number, low = 0) => y - EYE_Y - EDGE(angle(x, z), 1) - low;

/** Wind-blown and short: swept over from a parting, close at the sides and the neck. */
export function hairShort(): Part {
  const rnd = dice(77), S: Stroke[] = [], G: Stroke[] = [], at: V3[] = [], N: V3 = [0, 0, 0], skin = (p: V3) => { for (let i = 0; i < 6; i++) { slope(headSkin, p[0], p[1], p[2], 0.25, N); const d = headSkin(...p); p = [p[0] - N[0] * d, p[1] - N[1] * d, p[2] - N[2] * d]; } return p; };
  const top = (y: number) => smooth(4.5, 9.5, y - EYE_Y);
  /** Which way hair wants to lie. */
  const flow = (q: V3): V3 => { const y = q[1] - EYE_Y, a = angle(q[0], q[2]), side = Math.sign(q[0] || 1), t = top(q[1]), fr = smooth(70, 20, a) * t, part = smooth(3.2, 4.4, q[0]); void y; const over: V3 = part > 0.5 ? [1, -0.5, 0.45] : [-1, 0.18, mix(0.75, -0.15, fr)], sides: V3 = [0, -1, a > 110 ? 0.1 : mix(0.3, 0.62, sat((y + 1) / 5))], back: V3 = [side * -0.12, -0.85, 0.5]; const b = smooth(95, 150, a); return add(mul(add(mul(sides, 1 - b), mul(back, b)), 1 - t), mul(over, t)); };
  for (let i = 0, tries = 0; i < 520 && tries < 9000; tries++) { const u = rnd(-1, 1), g = rnd(0, 6.2832), c = Math.sqrt(1 - u * u); let q: V3 = [c * Math.cos(g) * 9, EYE_Y + 3 + u * 11, c * Math.sin(g) * 11]; q = skin(q); const deep = inHair(...q); if (deep < 0.25) continue; const t = top(q[1]), gap = mix(0.66, 0.98, t); if (at.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) < gap)) continue; at.push(q); i++;
    // walk along the flow, held at a height that rises and falls again
    const L = mix(rnd(2.0, 3.0), rnd(4.8, 7.2), t) * mix(0.75, 1, sat(deep / 2)), n = 7, P: V3[] = [], U: V3[] = []; let p = q; const fl = rnd(-0.28, 0.28), lift = mix(rnd(0.3, 0.55), rnd(0.9, 1.9), t) * mix(0.55, 1, sat(deep / 2.5)); for (let k = 0; k <= n; k++) { slope(headSkin, ...p, 0.3, N); const m: V3 = [...N]; const s = k / n, h = lift * (0.25 + 0.95 * Math.sin(Math.PI * Math.min(1, s * 0.92 + 0.08)) + (rnd() < 0.5 ? 0.1 : 0.28) * s * s * s) + 0.12; P.push(add(p, mul(m, h))); U.push(m); let d = flow(p); d = unit(sub(d, mul(m, dot(d, m)))); const w = cross(m, d); d = unit(add(d, mul(w, fl + 0.22 * Math.sin(s * 4 + i)))); p = skin(add(p, mul(d, L / n))); }
    // a lock is a bundle of strands that spreads at the root and meets again at the tip
    const w = mix(rnd(0.34, 0.5), rnd(0.6, 0.95), t); G.push({ p: P, up: U, r: [w * 0.9, w * 1.25, w * 1.3, w * 1.25, w * 1.05, w * 0.75, w * 0.2], flat: 0.62 }); const m = Math.round(mix(4, 6, t)); for (let j = 0; j < m; j++) { const o = (j / (m - 1)) * 2 - 1 + rnd(-0.12, 0.12), h = (1 - o * o) * 0.5 * w + rnd(-0.12, 0.1), cut = rnd(0.8, 1), r = (w / m) * rnd(1.1, 1.7); const Q = P.map((_, k) => { const s = (k / n) * cut, i0 = Math.min(n - 1, Math.floor(s * n)), fr = s * n - i0, c = add(mul(P[i0], 1 - fr), mul(P[i0 + 1], fr)), up = U[i0], d = unit(sub(P[i0 + 1], P[i0])), side = unit(cross(up, d)), e = Math.sin(Math.PI * Math.min(1, 0.22 + s * 0.86)) ** 0.8; return add(add(c, mul(side, o * w * e)), mul(up, h * e)); }); S.push({ p: Q, up: U, r: [r * 0.5, r, r, r * 0.95, r * 0.8, r * 0.5, 0.03], flat: 0.75, id: i * 8 + j }); } }
  const grain = (s: number, along: number, id: number) => (0.022 * Math.cos(s * 9 + id) + 0.03 * (noise(s * 4, along * 0.16, id * 3.1) - 0.5)) * sat(1.4 - Math.abs(s));
  const K = strokes(S, 0.035, grain, 0.9);
  // the cap under the locks: closed to the scalp at the hairline
  const cap: Sdf = (x, y, z) => { const e = inHair(x, y, z), h = headSkin(x, y, z); return smax(h - 0.28 * smooth(-0.1, 1.1, e) - 0.75 * top(y) * smooth(0.5, 3, e), -e * 0.7, 0.25) + 0.05 * (noise(x * 3, y * 0.7, z * 3) - 0.5); };
  const f: Sdf = (x, y, z) => smin(K.f(x, y, z), cap(x, y, z), 0.12);
  const H = strokes(G, 0.4, undefined, 1.2).f, hull: Sdf = (x, y, z) => smin(H(x, y, z), cap(x, y, z) - 0.05, 0.4);
  return { name: 'hair.short', hull, depth: 0.6, lo: [-12, 155, -15], hi: [12, 184, 15], cell: 0.16, tris: [3000, 900, 220], texel: 10, slots: ['hair', 'dark', 'sash', 'metal'], charts: [around([0, 165, 1], 11, 180, { where: (_, y) => y < 175 }), flat([0, 1, 0], [0, 0, -1], { where: (_, y) => y > 171 })], bind: () => [3, 3, 0],
    keep: (x, y, z) => headSkin(x, y, z) > -0.25, near: [headSkin],
    layers: [{ f, paint: (o, x, y, z) => { const h = K.mark(x, y, z), deep = h.i < 0 ? 1 : 0; o.shade = deep ? 0.6 : 0.72 + 0.34 * ramp([0.35, 0.75, 1, 1.05], h.t) + 0.22 * (noise(Math.floor(h.i / 3) * 7.7, 1, 1) - 0.5) - 0.18 * bump(Math.abs(h.s) - 1, 0.4); o.gloss = 0.45; } }] };
}
