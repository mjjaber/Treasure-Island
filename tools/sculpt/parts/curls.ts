import { add, bump, cross, dice, egg, mix, mul, noise, ramp, sat, Sdf, smax, smin, smooth, Stroke, strokes, unit, V3 } from '../kit';
import { B } from '../../../src/render/bones';
import { away, over, roots } from '../locks';
import type { Part } from '../part';
import { around, flat, sixWays } from '../unwrap';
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
  return { name: 'hair.crop', hull, depth: 0.55, lo: [-12, EYE_Y - 13, -14], hi: [12, EYE_Y + 14, 15], cell: 0.16, tris: [1300, 420, 150], texel: 7.4, fine: 2, slots: ['hair', 'metal', 'extra2', 'dark'], under: HATTED,
    charts: [around([0, EYE_Y, 1], 11, 180, { where: (_x, y) => y < EYE_Y + 8 }), flat([0, 1, 0], [0, 0, -1], { where: (_x, y) => y > EYE_Y + 5 })], bind: () => [B.head, B.head, 0], keep: (x, y, z) => headF(x, y, z) > -0.1, near: [headF], grain: (x, y, z) => flow([x, y, z]),
    layers: [{ f, paint: (o, x, y, z) => { const h = K.mark(x, y, z), on = h.i >= 0 && h.d < 0.1; o.shade = on ? (S[h.i].id! / 1000) * (0.8 + 0.22 * ramp([0.3, 0.8, 1, 1], h.t)) : 0.62; o.gloss = on ? 0.45 : 0.15; } }] };
}

/**
 * Hair combed back tight and gathered at one place `T` behind the head: the cap under a tail, a plait or a bun. Long bundles
 * of strands run from the hairline to the tie. What hangs from there, and the loose strands, are locks (see hairs.ts).
 */
export function combedPart(name: string, T: V3, drop: number, seed: number, coil?: V3): Part {
  const headF = skinOf('head.b'), r = dice(seed), S: Stroke[] = [], turnOf = (q: V3) => (Math.atan2(Math.abs(q[0]), -(q[2] + 0.4)) * 180) / Math.PI, far = (q: V3) => Math.hypot(T[0] - q[0], T[1] - q[1], T[2] - q[2]), top = (y: number) => smooth(4.5, 10, y - EYE_Y);
  const thick = (x: number, y: number, z: number) => mix(0.1, mix(0.75, 1.05, top(y)), sat(inHair(x, y, z) / 2.2)) + 0.5 * smooth(6, 1.5, far([x, y, z]));
  /** Straight for the tie, but round the ear and not over it. */
  const flow = (q: V3): V3 => { const d = unit([T[0] - q[0], T[1] - q[1], T[2] - q[2]]), a = turnOf(q), y = q[1] - EYE_Y, ear = smooth(4.4, 1.5, y) * smooth(60, 78, a) * smooth(112, 95, a), side = smooth(5, 1, y) * smooth(60, 90, a) * smooth(140, 100, a); return [d[0] + Math.sign(q[0]) * 0.3 * side, d[1] + drop * side * (1 - ear) + 0.9 * ear, d[2]]; };
  const lay = (q: V3, w: number, lift: number, tone: number) => { const P: V3[] = [], U: V3[] = [], a0 = r(0, 6.28); let p = q; for (let i = 0; i < 22; i++) { const m = away(headF, p), s = Math.min(1, i / 5); P.push(add(p, mul(m, thick(...p) * lift * (0.7 + 0.3 * s) + 0.07))); U.push(m); if (far(p) < 1.6) break; let d = flow(p); d = add(d, mul(m, -(d[0] * m[0] + d[1] * m[1] + d[2] * m[2]))); d = unit(add(unit(d), mul(cross(m, unit(d)), 0.07 * Math.sin(i * 0.9 + a0)))); p = over(headF, add(p, mul(d, Math.min(1.25, far(p) * 0.6))), 0); } const n = P.length - 1; if (n < 1) return;
    for (let j = -1; j <= 1; j++) S.push({ p: P.map((c, i) => { const d = unit(add(P[Math.min(n, i + 1)], mul(P[Math.max(0, i - 1)], -1))), side = cross(U[i], d), e = smooth(-1, 3, i) * mix(1, 0.6, smooth(7, 2, far(c))); return add(add(c, mul(side, j * w * 0.8 * e)), mul(U[i], (1 - j * j) * 0.07)); }), up: U, r: [0.05, w * 0.5, w * 0.62, w * 0.6, w * 0.55, w * 0.45, w * 0.35], flat: 0.7, id: Math.round(tone * (1 + 0.05 * j) * 1000) }); };
  const IN = (gap: number, lo: number, hi: number, k: number) => roots(headF, [0, EYE_Y + 4, 0.5], [10, 12, 12], () => gap, (p) => inHair(...p) > lo && inHair(...p) < hi && far(p) > 2, k, 900);
  for (const q of IN(0.42, 0.02, 0.75, seed + 1)) lay(q, r(0.3, 0.44), r(0.75, 1.1), r(0.8, 1.1)); // the hairline, close together
  for (const q of IN(1.35, 0.75, 99, seed + 2)) lay(q, r(0.34, 0.5), r(0.85, 1.2), r(0.84, 1.14));
  const rolls: Stroke[] = []; if (coil) { // the bun: a rope of hair wound up
    const ax = unit([coil[0] - T[0], coil[1] - T[1], coil[2] - T[2]]), a1 = unit(cross(ax, [1, 0, 0])), a2 = cross(ax, a1); for (let i = 0; i < 26; i++) { const a0 = (i / 26) * 6.283 + r(-0.05, 0.05), R = 3.35 + r(-0.12, 0.2), P: V3[] = [], U: V3[] = [], tone = r(0.84, 1.14); for (let k = 0; k <= 12; k++) { const s = k / 12, th = mix(2.75, 0.12, s), a = a0 + s * 2.3, o = add(mul(a1, Math.cos(a) * Math.sin(th)), mul(a2, Math.sin(a) * Math.sin(th))), u = unit(add(mul(o, 1.15), mul(ax, Math.cos(th)))); P.push(add(coil, add(mul(o, R), mul(ax, Math.cos(th) * R * 0.85)))); U.push(u); } for (let j = -1; j <= 1; j++) S.push({ p: P.map((c, k) => { const d = unit(add(P[Math.min(12, k + 1)], mul(P[Math.max(0, k - 1)], -1))); return add(c, mul(cross(U[k], d), j * 0.27 * Math.sin(Math.min(1, 0.25 + k / 12) * 2.6))); }), up: U, r: [0.2, 0.3, 0.33, 0.3, 0.14], flat: 0.8, id: Math.round(tone * (1 + 0.05 * j) * 1000) }); if (i % 2) rolls.push({ p: P, r: [0.5, 0.62, 0.66, 0.6, 0.3] }); } }
  const ball: Sdf = coil ? (() => { const e = egg(coil, [3.3, 3.1, 3.2]); return e; })() : () => 9;
  const K = strokes(S, 0.05, (s) => -0.025 * bump(s, 0.3), 0.7), RL = coil ? strokes(rolls, 0.5, undefined, 1.2).f : () => 9, cap = (k: number): Sdf => (x, y, z) => smax(headF(x, y, z) - thick(x, y, z) * k * smooth(-0.1, 0.5, inHair(x, y, z)), -inHair(x, y, z) * 0.7, 0.15), low = cap(0.5), high = cap(1.02), knot = egg(T, coil ? [2.2, 2.0, 2.2] : [1.5, 1.5, 1.3]);
  const f: Sdf = (x, y, z) => smin(smin(K.f(x, y, z), low(x, y, z), 0.08), ball(x, y, z) + 0.25, 0.1), hull: Sdf = (x, y, z) => smin(smin(high(x, y, z), knot(x, y, z), 0.9), smin(RL(x, y, z), ball(x, y, z), 0.3), 0.4);
  return { name, hull, depth: 0.7, lo: [-12, EYE_Y - 13, -14], hi: [12, EYE_Y + 19, 19], cell: 0.17, tris: coil ? [1500, 460, 160] : [1050, 340, 120], texel: 7.4, fine: 2, slots: ['hair', 'metal', 'extra2', 'dark'], under: HATTED,
    charts: [around([0, EYE_Y, 1], 11, 180, { where: (_x, y) => y < EYE_Y + 8 }), flat([0, 1, 0], [0, 0, -1], { where: (_x, y) => y > EYE_Y + 5 }), ...(coil ? sixWays({ scale: 0.9, bias: -0.15 }) : [])], bind: () => [B.head, B.head, 0], keep: (x, y, z) => headF(x, y, z) > -0.1, near: [headF],
    grain: (x, y, z) => { const q: V3 = [x, y, z]; if (coil && Math.hypot(x - coil[0], y - coil[1], z - coil[2]) < 4.2) { const ax = unit([coil[0] - T[0], coil[1] - T[1], coil[2] - T[2]]); return add(unit(cross(ax, unit([x - coil[0], y - coil[1] + 0.01, z - coil[2]]))), ax); } return flow(q); },
    layers: [{ f, paint: (o, x, y, z) => { const h = K.mark(x, y, z), on = h.i >= 0 && h.d < 0.1; o.shade = on ? (S[h.i].id! / 1000) * (0.82 + 0.2 * ramp([0.2, 0.8, 1, 1, 0.9], h.t)) : 0.6; o.gloss = on ? 0.55 : 0.15; } }] };
}
const at = (x: number, y: number, f: number): V3 => [x, EYE_Y + y, -f];
export const COMBED: Record<string, () => Part> = { 'comb.low': () => combedPart('comb.low', at(0, -1.6, -11.0), 0, 211), 'comb.high': () => combedPart('comb.high', at(0, 11.2, -8.6), 0, 231, at(0, 13.2, -11.4)) };

interface Mop { name: string; seed: number; /** depth in the hair, cm: 0 at its border */ edge: (q: V3) => number; /** thickness of what closes the head */ deep: (q: V3) => number; gap: (q: V3) => number; long: (q: V3) => number; /** how far a tuft stands off in its middle and at its tip */ lift: (q: V3) => [number, number]; flow: (q: V3, s: number, root: V3) => V3; /** half width of a tuft */ wide: (q: V3) => number; extra?: { where: (q: V3) => boolean; gap: number }; tris: [number, number, number] }
/** Loose hair of middle length: pointed tufts of strands, each leaning its own way, over a closed cap. */
function mopPart(c: Mop): Part {
  const headF = skinOf('head.b'), r = dice(c.seed), S: Stroke[] = [], tufts: Stroke[] = [];
  const tuft = (q: V3, k: number, tone: number) => { const L = c.long(q) * r(0.8, 1.2), [mid, tip] = c.lift(q), n = 7, P: V3[] = [], U: V3[] = [], turn = r(-0.3, 0.3), flick = r(-0.5, 0.5); let p = q; for (let i = 0; i <= n; i++) { const s = i / n, m = away(headF, p), h = mix(mix(0.1, mid * k, Math.sin(Math.min(1, s * 1.5) * 1.57)), tip * k, smooth(0.45, 1, s)); P.push(add(p, mul(m, h))); U.push(m); let d = c.flow(p, s, q); d = add(d, mul(m, -(d[0] * m[0] + d[1] * m[1] + d[2] * m[2]))); d = unit(add(unit(d), mul(cross(m, unit(d)), turn + flick * s))); p = over(headF, add(p, mul(d, L / n)), 0); }
    const w = c.wide(q) * r(0.8, 1.2), side = P.map((_, i) => unit(cross(U[i], unit(add(P[Math.min(n, i + 1)], mul(P[Math.max(0, i - 1)], -1)))))), N = 7; tufts.push({ p: P.map((x, i) => add(x, mul(U[i], -0.12))), up: U, r: [w * 0.65, w * 0.95, w, w * 0.9, w * 0.55, 0.06], flat: 0.55 });
    for (let j = 0; j < N; j++) { const e = (j / (N - 1)) * 2 - 1, over_ = r(-0.05, 0.1), end = r(0.86, 1); S.push({ p: P.map((_, i) => { const s = (i / n) * end, g = s * n, a = Math.min(n - 1, Math.floor(g)), x = add(P[a], mul(add(P[a + 1], mul(P[a], -1)), g - a)), e1 = e * w * 0.82 * (1 - s ** 2.2) * mix(0.7, 1, smooth(0, 0.3, s)); return add(add(x, mul(side[i], e1)), mul(U[i], (1 - e * e) * w * 0.26 + over_ - 0.1)); }), up: U, r: [w * 0.17, w * 0.2, w * 0.2, w * 0.16, 0.03], id: Math.round(tone * (1 + r(-0.09, 0.09)) * 1000) }); } };
  for (const q of roots(headF, [0, EYE_Y + 4, 0.5], [10, 12, 12], c.gap, (p) => c.edge(p) > 0.15, c.seed + 1)) tuft(q, 0.75, r(0.72, 0.95));
  for (const q of roots(headF, [0, EYE_Y + 4, 0.5], [10, 12, 12], (p) => c.gap(p) * 1.25, (p) => c.edge(p) > 0.3, c.seed + 2)) tuft(q, 1.12, r(0.9, 1.16));
  if (c.extra) for (const q of roots(headF, [0, EYE_Y + 4, 0.5], [10, 12, 12], () => c.extra!.gap, c.extra.where, c.seed + 3)) tuft(q, 1.05, r(0.9, 1.15));
  const K = strokes(S, 0.05, undefined, 0.7), T = strokes(tufts, 0.12, undefined, 1.1).f, E3 = (x: number, y: number, z: number) => c.edge([x, y, z]), cap = (k: number): Sdf => (x, y, z) => { const e = E3(x, y, z); return e < -2 ? 3 : smax(headF(x, y, z) - c.deep([x, y, z]) * k * smooth(-0.1, 0.7, e), -e * 0.7, 0.2); }, low = cap(0.6), high = cap(0.9);
  const f: Sdf = (x, y, z) => smin(K.f(x, y, z), low(x, y, z), 0.08), hull: Sdf = (x, y, z) => smin(T(x, y, z), high(x, y, z), 0.25);
  return { name: c.name, hull, depth: 0.6, lo: [-13, EYE_Y - 13, -16], hi: [13, EYE_Y + 17, 17], cell: 0.16, tris: c.tris, texel: 7.4, fine: 2, slots: ['hair', 'metal', 'extra2', 'dark'], under: HATTED, loose: 0.002,
    charts: [around([0, EYE_Y, 1], 11, 180, { where: (_x, y) => y < EYE_Y + 9 }), flat([0, 1, 0], [0, 0, -1], { where: (_x, y) => y > EYE_Y + 5 })], bind: () => [B.head, B.head, 0], keep: (x, y, z) => headF(x, y, z) > -0.1, near: [headF], grain: (x, y, z) => c.flow([x, y, z], 0.4, [x, y, z]),
    layers: [{ f, paint: (o, x, y, z) => { const h = K.mark(x, y, z), on = h.i >= 0 && h.d < 0.1; o.shade = on ? (S[h.i].id! / 1000) * (0.74 + 0.32 * ramp([0.1, 0.6, 1, 1.1], h.t)) : 0.55; o.gloss = on ? 0.5 : 0.1; } }] };
}
const turned = (q: V3) => (Math.atan2(Math.abs(q[0]), -(q[2] + 0.4)) * 180) / Math.PI, crownOf = (q: V3) => smooth(4.5, 10, q[1] - EYE_Y);
/** Blown about by the wind: thick on top, close at the sides and the neck. */
export const windPart = () => mopPart({ name: 'hair.wind', seed: 311, tris: [2000, 620, 200], edge: (q) => inHair(...q) - 0.3 * smooth(95, 130, turned(q)), deep: (q) => mix(0.2, mix(0.7, 1.3, crownOf(q)), sat(inHair(...q) / 2.6)), gap: (q) => mix(1.25, 1.7, crownOf(q)), wide: (q) => mix(0.62, 0.95, crownOf(q)),
  long: (q) => mix(3.2, 6.2, crownOf(q)) * mix(0.75, 1, sat(inHair(...q) / 2)), lift: (q) => { const t = crownOf(q), e = mix(0.4, 1, sat(inHair(...q) / 2.5)); return [(0.7 + 1.1 * t) * e, (0.35 + 1.0 * t) * e]; },
  flow: (q, s, root) => { const t = crownOf(root), b = smooth(95, 150, turned(root)), v = noise(root[0] * 0.3, root[1] * 0.3 + 9, root[2] * 0.3) - 0.5, front = smooth(50, 20, turned(root)) * smooth(3, 1.2, inHair(...root)); if (front > 0.5) return [-0.5 + 0.1 * q[0] + v, mix(0.4, -1, smooth(0, 0.4, s)), -0.5]; const o: V3 = [-0.7 + 1.3 * v, 0.1, 0.7 - 1.1 * (noise(root[0] * 0.25, 7, root[2] * 0.25) - 0.5)], a: V3 = [mix(v, -0.15 * Math.sign(q[0]) + v, b), -1, mix(0.65, 0.3, b)]; return add(mul(a, 1 - t), mul(o, t)); }, extra: { gap: 1.5, where: (q) => turned(q) < 48 && inHair(...q) > 0.2 && inHair(...q) < 2.4 } });
/** Long on top and thrown over to one side; the sides are shaved (the scalp is painted that way). */
export const undercutPart = () => { const on = (q: V3) => Math.min(q[1] - EYE_Y - 7.2 + 1.2 * smooth(70, 150, turned(q)), 5.5 - q[0], inHair(...q) * 1.5); return mopPart({ name: 'hair.undercut', seed: 331, tris: [1600, 500, 170], edge: on, deep: (q) => 1.5 * sat(on(q) / 2), gap: () => 1.6, wide: () => 0.95, long: (q) => 9.5 * mix(1, 0.55, smooth(4, 9, q[2])), lift: (q) => { const e = mix(0.35, 1, sat(on(q) / 2.5)); return [1.9 * e, 1.1 * e]; },
  flow: (q, s, root) => { const o = smooth(-3.5, -7.5, q[0]), v = noise(root[0] * 0.3, 1, root[2] * 0.3) - 0.5; return [mix(-1, -0.25, o), mix(mix(0.3, 0, s), -1.1, o), mix(0.1, 0.3, o) + 0.5 * v - (root[2] < -6 ? 0.25 * (1 - o) : 0)]; } }); };
