import { add, bump, cross, dice, mix, mul, noise, ramp, sat, Sdf, smax, smin, smooth, Stroke, strokes, unit, V3 } from '../kit';
import { B } from '../../../src/render/bones';
import { away, over, roots } from '../locks';
import type { Part } from '../part';
import { around, flat } from '../unwrap';
import { EYE_Y, inHair } from './head';
import { skinOf } from './faces';
import { HATTED } from './hats';

/**
 * A cloud of tight curls. Ribbons cannot do this (they look like wood shavings), so it is sculpted like a garment: hundreds
 * of small spirals of three strands each, baked onto a bumpy light mesh.
 */
export function curlsPart(): Part {
  const headF = skinOf('head.b'), r = dice(171), S: Stroke[] = [], balls: Stroke[] = [], turnOf = (q: V3) => (Math.atan2(Math.abs(q[0]), -(q[2] + 0.4)) * 180) / Math.PI, top = (y: number) => smooth(3, 10, y - EYE_Y);
  /** How deep in the hair: 0 at the hairline. Full on top, closer at temples and neck. */
  const deep = (x: number, y: number, z: number) => sat(inHair(x, y, z) / 3.2), tall = (x: number, y: number, z: number) => mix(0.75, mix(2.5, 3.1, top(y)), deep(x, y, z) ** 0.8);
  /** One curl round `c`, its axis along `m`. */
  const curl = (c: V3, m: V3, R: number, turns: number, rise: number, tone: number) => { const t1 = unit(cross(m, Math.abs(m[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), t2 = cross(m, t1), a0 = r(0, 6.28), k = r() < 0.5 ? -1 : 1, n = Math.round(turns * 9);
    for (const j of [-1, 0, 1]) { const P: V3[] = [], U: V3[] = []; for (let i = 0; i <= n; i++) { const s = i / n, a = a0 + k * turns * 6.283 * s + j * 0.05, rr = R * mix(1, 0.3, s ** 1.4) * (1 - 0.13 * Math.abs(j)) + 0.02 * Math.sin(i * 2.1 + j), o = add(mul(t1, Math.cos(a)), mul(t2, Math.sin(a))); P.push(add(add(c, mul(o, rr)), mul(m, (s - 0.35) * rise * R + j * 0.24))); U.push(unit(add(mul(o, 0.8), mul(m, 0.5)))); } S.push({ p: P, up: U, r: [0.11, 0.2, 0.21, 0.2, 0.16, 0.06], id: Math.round(tone * 1000) * 4 + j + 1 }); } };
  // the cloud itself: soft lumps, as curls gather in bunches
  for (const q of roots(headF, [0, EYE_Y + 4, 0.5], [10, 12, 12], (p) => mix(1.7, 2.7, deep(...p)), (p) => inHair(...p) > 0.4, 72)) { const R = mix(0.75, r(1.9, 2.3), deep(...q)), c = over(headF, q, tall(...q) * r(0.92, 1.06) - R); balls.push({ p: [c, add(c, [0, 0.02, 0])], r: [R, R] }); }
  const B0 = strokes(balls, 0.9, undefined, 1.9).f, cap: Sdf = (x, y, z) => { const e = inHair(x, y, z); return smax(headF(x, y, z) - tall(x, y, z) * 0.62 * smooth(-0.1, 0.9, e), -e * 0.7, 0.3); }, cloud: Sdf = (x, y, z) => smin(B0(x, y, z), cap(x, y, z), 0.5);
  // the curls lie on it side by side, some tipped over
  const at: V3[] = []; for (let i = 0; i < 26000; i++) { const u = r(-1, 1), a = r(0, 6.283), c = Math.sqrt(1 - u * u); let q: V3 = [Math.cos(a) * c * 12, EYE_Y + 3 + u * 14, Math.sin(a) * c * 13]; if (Math.abs(cloud(...q)) > 9) continue; q = over(cloud, q, 0); const e = inHair(...q); if (Math.abs(cloud(...q)) > 0.15 || e < 0.25 || headF(...q) < 0.35) continue; const gap = mix(0.85, 1.14, deep(...q)); if (at.some((p) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 < gap * gap)) continue; at.push(q);
    const m = away(cloud, q), R = mix(0.6, r(0.9, 1.26), deep(...q)), side: V3 = unit([r(-1, 1), r(-1, 0.4), r(-1, 1)]), ax = unit(add(m, mul(side, r(0, 0.7)))); curl(add(q, mul(m, -0.12)), ax, R, r(1.5, 2.3), r(0.5, 0.95), r(0.82, 1.16)); }
  // ringlets that have come loose round the face and at the neck
  const loose: Stroke[] = []; for (const q of roots(headF, [0, EYE_Y + 4, 0.5], [10, 12, 12], () => 2.0, (p) => inHair(...p) > 0.3 && inHair(...p) < 1.5 && turnOf(p) > 50, 74)) { const m = away(headF, q), down: V3 = unit([m[0] * 0.25, -1, m[2] * 0.25]), R = r(0.5, 0.66), c = add(over(headF, q, 1.1), mul(down, 0.9)); curl(c, down, R, 2.6, r(2.4, 3.6), r(0.9, 1.1)); loose.push({ p: [add(c, mul(down, -0.9 * R)), add(c, mul(down, 1.7 * R))], r: [R * 1.05, R * 0.85] }); }
  const K = strokes(S, 0.05, (s) => -0.03 * bump(s, 0.35), 0.8), L = strokes(loose, 0.3, undefined, 1.3).f, f: Sdf = (x, y, z) => smin(K.f(x, y, z), cloud(x, y, z) + 0.25, 0.1), hull: Sdf = (x, y, z) => smin(L(x, y, z), cloud(x, y, z) - 0.05, 0.3);
  return { name: 'hair.curls', hull, depth: 0.6, lo: [-13, EYE_Y - 13, -15], hi: [13, EYE_Y + 17, 17], cell: 0.18, tris: [2100, 620, 200], texel: 7.2, fine: 2, slots: ['hair', 'metal', 'extra2', 'dark'], under: HATTED,
    charts: [around([0, EYE_Y, 1], 11, 180, { where: (_x, y) => y < EYE_Y + 9 }), flat([0, 1, 0], [0, 0, -1], { where: (_x, y) => y > EYE_Y + 6 })], bind: () => [B.head, B.head, 0], keep: (x, y, z) => headF(x, y, z) > -0.2, near: [headF],
    grain: (x, y, z) => { const m = away(headF, [x, y, z]); return [-m[1] * m[0], 1 - m[1] * m[1] + 0.001, -m[1] * m[2] + 0.001]; },
    layers: [{ f, paint: (o, x, y, z) => { const h = K.mark(x, y, z), on = h.i >= 0 && h.d < 0.1, tone = on ? Math.floor((S[h.i].id! + 0.5) / 4) / 1000 : 0.6; o.shade = (on ? tone * (0.84 + 0.2 * ramp([0.2, 0.8, 1, 0.9], h.t)) + 0.1 * (1 - Math.abs(h.s)) : 0.5) * mix(0.72, 1, sat((headF(x, y, z) - 0.6) / 1.8)); o.gloss = on ? 0.5 : 0.1; } }] };
}

/**
 * Hair cut close to the skull, for the same reason: as separate locks it looked like shingles on a roof. Short bundles of
 * strands lie over each other the way hair grows, forward on top and down at the sides; the rim is ragged.
 */
export function cropPart(): Part {
  const headF = skinOf('head.b'), r = dice(141), S: Stroke[] = [], tufts: Stroke[] = [], turnOf = (q: V3) => (Math.atan2(Math.abs(q[0]), -(q[2] + 0.4)) * 180) / Math.PI, top = (y: number) => smooth(4.5, 10, y - EYE_Y);
  const edge = (x: number, y: number, z: number) => inHair(x, y, z) - 0.9 * smooth(95, 130, turnOf([x, y, z])), thick = (x: number, y: number, z: number) => mix(0.16, mix(0.55, 1.15, top(y)), sat(edge(x, y, z) / 2.6));
  /** Forward and a little to one side on top, down at the sides, turned in behind. */
  const flow = (q: V3): V3 => { const t = top(q[1]), b = smooth(95, 150, turnOf(q)); return add(mul([-0.35 + 0.5 * (noise(q[0] * 0.25, 2, q[2] * 0.25) - 0.5), 0.05, -1], t), mul([-0.1 * Math.sign(q[0]) * b, -1, mix(-0.3, 0.12, b)], 1 - t)); };
  const lay = (q: V3, L: number, lift: number, w: number, n: number, tone: number) => { const P: V3[] = [], U: V3[] = [], turn = r(-0.3, 0.3); let p = q; for (let i = 0; i <= n; i++) { const m = away(headF, p), s = i / n; P.push(add(p, mul(m, thick(...p) * lift * (0.35 + 0.65 * Math.sin(Math.min(1, s * 0.75 + 0.2) * Math.PI)) + 0.06))); U.push(m); let d = flow(p); d = add(d, mul(m, -(d[0] * m[0] + d[1] * m[1] + d[2] * m[2]))); d = unit(add(unit(d), mul(cross(m, unit(d)), turn))); p = over(headF, add(p, mul(d, L / n)), 0); }
    for (let j = -1; j <= 1; j++) S.push({ p: P.map((c, i) => { const d = unit(add(P[Math.min(n, i + 1)], mul(P[Math.max(0, i - 1)], -1))), side = cross(U[i], d), e = 1 - 0.75 * (i / n) ** 2; return add(add(c, mul(side, j * w * 0.85 * e)), mul(U[i], (1 - j * j) * 0.06)); }), up: U, r: [w * 0.5, w * 0.62, w * 0.6, w * 0.42, 0.04], flat: 0.75, id: Math.round(tone * (1 + 0.06 * j) * 1000) }); return P; };
  for (const q of roots(headF, [0, EYE_Y + 4, 0.5], [10, 12, 12], (p) => mix(0.62, 0.95, top(p[1])), (p) => edge(...p) > 0.12, 142, 1300)) lay(q, mix(r(1.3, 2), r(2, 2.9), top(q[1])), r(0.75, 1.15), r(0.2, 0.3), 4, r(0.8, 1.12));
  for (const q of roots(headF, [0, EYE_Y + 4, 0.5], [10, 12, 12], () => 1.9, (p) => edge(...p) > 0.5, 143)) { const P = lay(q, mix(1.8, r(2.4, 3.2), top(q[1])), 1.15, 0.3, 4, r(1, 1.18)); tufts.push({ p: P, r: [0.3, 0.42, 0.38, 0.15] }); }
  const K = strokes(S, 0.05, (s) => -0.02 * bump(s, 0.3), 0.7), T = strokes(tufts, 0.7, undefined, 1.4).f, cap = (k: number): Sdf => (x, y, z) => smax(headF(x, y, z) - thick(x, y, z) * k * smooth(-0.05, 0.5, edge(x, y, z)), -edge(x, y, z) * 0.7, 0.15), low = cap(0.55), high = cap(0.95);
  const f: Sdf = (x, y, z) => smin(K.f(x, y, z), low(x, y, z), 0.08), hull: Sdf = (x, y, z) => smin(T(x, y, z), high(x, y, z), 0.4);
  return { name: 'hair.crop', hull, depth: 0.55, lo: [-12, EYE_Y - 13, -14], hi: [12, EYE_Y + 14, 15], cell: 0.16, tris: [1300, 420, 150], texel: 6.6, fine: 2, slots: ['hair', 'metal', 'extra2', 'dark'], under: HATTED,
    charts: [around([0, EYE_Y, 1], 11, 180, { where: (_x, y) => y < EYE_Y + 8 }), flat([0, 1, 0], [0, 0, -1], { where: (_x, y) => y > EYE_Y + 5 })], bind: () => [B.head, B.head, 0], keep: (x, y, z) => headF(x, y, z) > -0.1, near: [headF], grain: (x, y, z) => flow([x, y, z]),
    layers: [{ f, paint: (o, x, y, z) => { const h = K.mark(x, y, z), on = h.i >= 0 && h.d < 0.1; o.shade = on ? (S[h.i].id! / 1000) * (0.8 + 0.22 * ramp([0.3, 0.8, 1, 1], h.t)) : 0.62; o.gloss = on ? 0.45 : 0.15; } }] };
}
