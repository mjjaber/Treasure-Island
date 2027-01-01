import { add, bell, clamp, cross, curve, dice, dot, len, mix, mul, noise, ramp, sat, Sdf, smax, smooth, sub, unit, V3 } from '../kit';
import { B } from '../../../src/render/bones';
import { away, grow, Growth, Lock, over, roots, weave } from '../locks';
import type { Part } from '../part';
import { around, flat, sixWays } from '../unwrap';
import { shaped } from './shaped';
import { EYE_Y, HEAD_K, inHair } from './head';
import { skinOf } from './faces';
import { HATTED } from './hats';

/**
 * Hair styles. Each is a list of locks in three layers: broad ones that close the head, the cut itself over them, and loose
 * strands that catch the light. Places are centimetres of the body; `E(x, y, f)` is a place seen from between the eyes.
 */
const E = (x: number, y: number, f: number): V3 => [x, EYE_Y + y, -f];
/** The body that hair lies on: skin, and from the neck down whatever is worn over it. */
const headF = skinOf('head.b'), coat: Sdf = (x, y, z) => { const d = headF(x, y, z); return y > 151 ? d : d - 2.6 * smooth(151, 144, y); };
const yOf = (q: V3) => q[1] - EYE_Y, /** degrees from the front, 0..180 */ turnOf = (q: V3) => (Math.atan2(Math.abs(q[0]), -(q[2] + 0.4)) * 180) / Math.PI, top = (q: V3) => smooth(4.5, 10, yOf(q));
const scalp = (gap: (q: V3) => number, seed: number, where: (q: V3) => boolean = () => true) => roots(headF, [0, EYE_Y + 4, 0.5], [10, 12, 12], gap, (q) => inHair(...q) > 0.35 && where(q), seed);
const onHead = (): [number, number, number] => [B.head, B.head, 0];
/** Long hair swings from the back of the head, and lies on the shoulders. */
const swing = (from: number, to: number, most = 0.85) => (q: V3): [number, number, number] => [B.head, B.plume, most * smooth(from, to, yOf(q))];
type Cut = { /** lies close: two corners across are enough */ flat?: boolean; seed: number; gap: (q: V3) => number; g: (q: V3, r: ReturnType<typeof dice>) => Growth; w: (q: V3, r: ReturnType<typeof dice>) => number[]; layer: 0 | 1 | 2; round?: number; across?: number; where?: (q: V3) => boolean; on?: string; share?: [number, number]; tone?: [number, number]; bind?: Lock['bind']; twist?: number; f?: Sdf; /** narrower than usual: the scalp is painted, short hair need not cover it */ slim?: number };
/** Fewer and broader locks than one would draw by hand: a head of hair has about 2500 triangles to spend. */
const SPARE = [1.2, 1.85, 1.75], BROAD = [1.26, 1.76, 1.4];
function cut(c: Cut): Lock[] { const r = dice(c.seed * 7 + 3), thin = c.across === 2; return scalp((q) => c.gap(q) * (thin ? 1.6 : SPARE[c.layer]), c.seed, c.where).map((q) => { const g = c.g(q, r); if (c.round === 0) { /* a strand that stands off too far looks like a wire */ g.lift = g.lift.map((v) => Math.min(v, 0.5 + 0.55 * v)); g.long *= 0.75; g.flick = (g.flick ?? 0) * 0.6; } return { ...grow(c.f ?? headF, q, { ...g, n: thin ? Math.min(g.n, 5) : !c.layer ? clamp(Math.round(g.long / 3.3), 3, 8) : Math.max(3, Math.round(g.n * 0.7), Math.round(g.long / 3.6)) }), w: c.w(q, r).map((w, i, a) => w * (i < a.length - 1 || w > 0.1 ? BROAD[c.layer] * (c.slim ?? 1) : 1)), on: c.on ?? 'strip.hair', share: c.share ? r(...c.share) : 0.3, layer: c.layer, round: c.round ?? 0.55, across: c.layer === 1 && !c.flat ? c.across ?? 3 : 2, bind: c.bind ?? onHead, tone: c.tone ? r(...c.tone) : 1, twist: c.twist ? r(-c.twist, c.twist) : 0 }; }); }
/** Single strands that have got away. */
const wisps = (c: Omit<Cut, 'layer' | 'w'> & { w?: number }): Lock[] => cut({ across: 2, round: 0, share: [0.04, 0.08], tone: [1, 1.2], ...c, w: (_q, r) => { const w = (c.w ?? 0.042) * r(0.8, 1.3); return [w, w, w * 0.8, 0.01]; }, layer: 2 });
/** A closed tube along a line: beads, pins, ties. */
const tube = (p: V3[], w: number[], on: string, bind: Lock['bind'], sides = 6, layer: 0 | 1 | 2 = 1, o: Partial<Lock> = {}): Lock => ({ p, n: p.map((_, i) => { const t = unit(sub(p[Math.min(p.length - 1, i + 1)], p[Math.max(0, i - 1)])); return unit(cross(t, Math.abs(t[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0])); }), w, on, across: 0, sides, layer, bind, ...o });
/** Three strands woven over and under each other along a line. `w`: half width of the finished plait along the way. */
export function plait(path: V3[], out: (q: V3) => V3, w: number[], turns: number, on: string, bind: Lock['bind'], o: Partial<Lock> = {}, tail = 0.12): Lock[] {
  const L: Lock[] = [], n = Math.round(turns * 5), P = curve(path, n); for (let k = 0; k < 3; k++) { const p: V3[] = [], N: V3[] = [], W: number[] = []; for (let i = 0; i <= n; i++) { const s = i / n, a = (s * turns + k / 3) * 6.2832, t = unit(sub(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)])), m0 = out(P[i]), m = unit(sub(m0, mul(t, dot(m0, t)))), side = unit(cross(m, t)), h = ramp(w, s) * (s > 1 - tail ? 1 - ((s - 1 + tail) / tail) * 0.55 : 1), x = Math.sin(a), z = Math.sin(a * 2) * 0.5 + 0.5; p.push(add(P[i], add(mul(side, x * h * 0.62), mul(m, z * h * 0.62)))); N.push(unit(add(m, mul(side, x * 0.5)))); W.push(h * 0.62); } L.push({ p, n: N, w: W, on, share: 0.34, round: 0.9, across: 3, whole: true, layer: 0, bind, v: [0, Math.min(1, turns / 5)], ...o }); } return L; }
/** A bow: two loops, two ends and the knot. */
function bow(c: V3, out: V3, size: number, bind: Lock['bind'], seed = 3): Lock[] { const r = dice(seed), up: V3 = [0, 1, 0], m = unit(out), s = unit(cross(up, m)), u = cross(m, s), P = (a: number, b: number, d: number): V3 => add(c, add(add(mul(s, a * size), mul(u, b * size)), mul(m, d * size))), L: Lock[] = []; for (const k of [-1, 1]) { const q = curve([P(0, 0, 0.3), P(k * 0.9, 0.55 + r(-0.1, 0.1), 0.75), P(k * 1.75, 0.35 + r(-0.1, 0.15), 0.45), P(k * 1.5, -0.25, 0.25), P(k * 0.5, -0.1, 0.25), P(0, 0, 0.2)], 9); L.push({ p: q, n: q.map((_, i) => unit(add(mul(u, Math.cos((i / 9) * 4.4)), mul(m, 0.45 + 0.4 * Math.sin((i / 9) * 4.4))))), w: [0.22 * size, 0.55 * size, 0.62 * size, 0.5 * size, 0.25 * size], on: 'strip.ribbon', share: 1, u: 0, round: 0.25, across: 3, layer: 1, bind }); const e = curve([P(0, 0, 0.25), P(k * 0.5, -0.9, 0.55), P(k * 0.75, -2.1, 0.35), P(k * 1.15, -3.4 + k * 0.35, 0.5)], 5); L.push({ p: e, n: e.map((_, i) => unit(add(m, mul(s, k * 0.5 * Math.sin(i * 1.3))))), w: [0.25 * size, 0.5 * size, 0.55 * size, 0.6 * size], on: 'strip.ribbon', share: 1, u: 0, round: 0.2, across: 3, layer: 1, bind }); }
  L.push(tube([P(0, 0.42, 0.35), P(0, 0.2, 0.55), P(0, -0.2, 0.55), P(0, -0.42, 0.35)], [0.3 * size, 0.42 * size, 0.42 * size, 0.3 * size], 'strip.ribbon', bind, 6)); return L; }
const bead = (l: Lock, s: number, r: number, h: number, on: string): Lock => { const n = l.p.length - 1, i = clamp(Math.floor(s * n), 0, n - 1), t = unit(sub(l.p[i + 1], l.p[i])), c = add(l.p[i], mul(sub(l.p[i + 1], l.p[i]), s * n - i)); return tube([add(c, mul(t, -h)), add(c, mul(t, -h * 0.7)), add(c, mul(t, h * 0.7)), add(c, mul(t, h))], [r * 0.82, r, r, r * 0.82], on, l.bind, 4, 1, { root: l.root ?? l.p[0] }); };
/** Smoothed towards a place behind the head, as a hand with a comb does it. */
const comb = (to: V3, drop = 0) => (q: V3): V3 => { const d = sub(to, q), side = smooth(5, 1, yOf(q)) * smooth(60, 90, turnOf(q)); return add(unit(d), [Math.sign(q[0]) * 0.35 * side, drop * side, 0]); };

/** Where a few locks get loose from combed hair: at the temples, in front of the ears, never through them. And single hairs all over, that stand clear of the cap. */
const temples = (q: V3) => inHair(...q) < 1.1 && inHair(...q) > 0.3 && turnOf(q) > 28 && turnOf(q) < 64, astray = (q: V3) => inHair(...q) < 2.5 && (turnOf(q) < 60 || turnOf(q) > 125);
/** What is not combed flat (the cap of strands is sculpted, see `combedPart`): a tail with a ribbon, and a few locks that would not stay. */
function tail(): Lock[] {
  const T = E(0, -0.6, -11.6), flow = comb(T), far = (q: V3) => len(...sub(T, q)), sw = swing(-1, -6, 1), r = dice(4);
  const L = [
    ...cut({ seed: 23, layer: 2, where: temples, gap: () => 2.1, tone: [0.95, 1.15], g: (q, k) => ({ long: k(4, 7), n: 6, lift: [0.3, 0.9, 0.8, 0.5], flow: (p, s) => [Math.sign(q[0]) * 0.35, mix(0.3, -1, smooth(0, 0.3, s)), 0.35 * s], start: [Math.sign(q[0]) * 0.3, 0.5, -0.5], stiff: 0.55, wave: [0.3, 1.2, k()] }), w: (_q, k) => { const w = k(0.11, 0.2); return [w, w, w * 0.7, 0.02]; } }),
    ...wisps({ seed: 24, where: astray, gap: () => 2.7, g: (q, k) => ({ long: Math.min(k(6, 10), far(q)), n: 5, lift: [0.9, 2.2, k(2.6, 3.4), k(2.4, 4)], flow, stiff: 0.6 }) })];
  for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.28, in1 = i % 3 ? 1 : 0.4, l = r(13, 20), x = Math.sin(a) * in1, z = Math.cos(a) * in1, P: V3[] = [T, add(T, [x * 1.3, -1.6, 1.2 + z * 0.8]), add(T, [x * 2.3 + r(-0.3, 0.3), -l * 0.38, 2.4 + z * 1.5]), add(T, [x * 2.1 + r(-0.8, 0.8), -l * 0.72, 1.9 + z * 1.3]), add(T, [x * 1.1 + r(-1.2, 1.2), -l, 1.5 + z * 0.9 + r(-0.4, 0.8)])], p = curve(P, 8).map((q) => (coat(...q) < 0.4 ? over(coat, q, 0.4) : q)); L.push({ p, n: p.map((_, k) => unit([x + 0.001, 0.15, z + 0.25 + 0.3 * Math.sin(k + i)])), w: [0.35, 0.8, 0.95, 0.75, 0.03], on: 'strip.hair', share: 0.3, round: 0.7, across: 3, layer: i % 3 === 1 ? 0 : 1, bind: sw, tone: r(0.85, 1.12), twist: r(-0.5, 0.5) }); }
  L.push(tube([add(T, [0, 1.0, -0.9]), add(T, [0, 0.5, 0.1]), add(T, [0, -0.5, 0.8]), add(T, [0, -1.4, 1.4])], [1.05, 1.25, 1.2, 1.05], 'strip.ribbon', sw, 8), ...bow(add(T, [0, 0.1, 1.5]), [0, 0.15, 1], 1.75, sw)); return L;
}
/** Parted at the side, falling in waves to the shoulders. */
function waves(): Lock[] {
  const HANG = EYE_Y - 4, part = 2.6, side = (q: V3) => (q[0] > part ? 1 : -1), sw = swing(-3, -16), flow = (q: V3, s: number): V3 => { const a = turnOf(q), k = side(q), y = yOf(q), t = smooth(6.5, 11, y), dn: V3 = [k * 0.12 * smooth(-4, 2, y), -1, y > -3 ? 0.32 * smooth(50, 85, a) + 0.4 * smooth(70, 40, a) : mix(0.05, -0.12, sat(s))]; return add(mul([k, 0.05, 0.42], t), mul(dn, 1 - t)); };
  const long = (q: V3) => 10 + 1.15 * Math.max(0, yOf(q)) + 9, lift = (q: V3, a: number, b: number) => [0.1, a * (0.6 + 0.5 * top(q)), b, b * 1.1, b * 1.25, b * 1.1];
  return [...cut({ seed: 31, layer: 0, f: coat, gap: () => 3.1, round: 0.3, share: [0.5, 0.6], tone: [0.66, 0.8], bind: sw, g: (q, r) => ({ long: long(q) * r(0.88, 1), n: 8, lift: lift(q, 0.6, 0.7), flow, stiff: 0.45, free: HANG, wave: [0.35, 1.5, 0.1] }), w: () => [1.6, 1.8, 1.8, 1.6, 1.3, 0.5] }),
    ...cut({ seed: 32, layer: 1, f: coat, gap: (q) => mix(2.05, 1.75, top(q)), tone: [0.84, 1.06], bind: sw, g: (q, r) => ({ long: long(q) * r(0.9, 1.12), n: 11, lift: lift(q, r(0.9, 1.3), r(1.2, 1.9)), flow, stiff: 0.5, free: HANG, wave: [r(0.35, 0.6), r(1.1, 1.5), r(0, 0.25)] }), w: (_q, r) => { const w = r(0.95, 1.3); return [w * 0.7, w, w, w * 0.95, w * 0.75, 0.03]; }, round: 0.75, twist: 0.8 }),
    ...cut({ seed: 33, layer: 2, f: coat, where: (q) => turnOf(q) < 110 || top(q) > 0.3, gap: () => 3, tone: [0.98, 1.18], bind: sw, g: (q, r) => ({ long: long(q) * r(0.75, 1.05), n: 10, lift: lift(q, r(1.1, 1.5), r(1.5, 2.0)), flow, stiff: 0.55, free: HANG, wave: [r(0.3, 0.6), r(1.1, 1.6), r()] }), w: (_q, r) => { const w = r(0.28, 0.5); return [w * 0.8, w, w, w * 0.8, 0.02]; }, round: 0.8, twist: 1.2 }),
    ...wisps({ seed: 34, f: coat, bind: sw, gap: () => 4, g: (q, r) => ({ long: long(q) * r(0.5, 0.9), n: 8, lift: lift(q, 1.3, 1.9), flow, stiff: 0.6, free: HANG, wave: [0.4, 1.2, r()] }) })];
}
/** Dreadlocks with brass and wooden beads, half of them tied behind the head. */
function dreads(): Lock[] {
  const sw = swing(-4, -16), T = E(0, 4.5, -12), r = dice(8), L: Lock[] = []; // they grow from the combed cap, see hairParts in wardrobe.ts
  for (const q of scalp((p) => (top(p) > 0.4 ? 4.0 : 3.6), 51)) { const a = turnOf(q), up = yOf(q) > 4.6 && a < 150, back = a > 100, w = r(0.78, 1.0);
    const g = up ? grow(coat, q, { long: len(...sub(T, q)) * 1.05, n: 5, lift: [0.3, 1.0 + 0.3 * top(q), 1.1, 1.1], flow: comb(T), stiff: 0.25 }) : grow(coat, q, { long: r(15, 21) + Math.max(0, yOf(q)) * 0.8, n: 5, lift: [0.3, 0.9, 1.0, 1.3, 1.5], flow: (p, s) => [Math.sign(p[0]) * 0.1, -1, (back ? 0.1 : 0.55) * smooth(0.5, 0, s)], stiff: 0.4, free: EYE_Y - 3, wave: [0.25, r(0.8, 1.3), r()] });
    const l: Lock = { ...g, w: up ? [w * 0.7, w, w, w * 0.9] : [w * 0.75, w, w * 0.97, w * 0.92, w * 0.85, w * 0.45], on: 'strip.dread', across: 0, sides: up ? 3 : 4, layer: 1, v: [0, up ? 0.9 : 1], bind: up ? onHead : sw, tone: r(0.82, 1.1) }; L.push(l); if (!up && r() < 0.62) L.push(bead(l, r(0.62, 0.85), w * 1.32, r(0.35, 0.6), r() < 0.5 ? 'strip.brass' : 'strip.wood')); if (!up && r() < 0.25) L.push(bead(l, r(0.4, 0.5), w * 1.3, 0.3, 'strip.brass')); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28, x = Math.sin(a), z = Math.cos(a), h = r(13, 19), p = curve([T, add(T, [x * 1.6, 0.3, 1.9 + z * 0.9]), add(T, [x * 3.1, -h * 0.35, 3.1 + z * 1.4]), add(T, [x * 3.3, -h, 2.5 + z * 1.2])], 8).map((q) => (coat(...q) < 0.7 ? over(coat, q, 0.7) : q)), w = r(0.66, 0.84), l: Lock = { p, n: p.map(() => unit([x, 0.2, z + 0.2])), w: [w * 0.8, w, w, w * 0.9, w * 0.45], on: 'strip.dread', across: 0, sides: 4, layer: 1, bind: sw, tone: r(0.85, 1.1) }; L.push(l); if (i % 2) L.push(bead(l, r(0.6, 0.85), w * 1.32, 0.45, i % 4 === 1 ? 'strip.brass' : 'strip.wood')); }
  L.push(tube([add(T, [0, 0.9, -0.9]), add(T, [0, 0.5, 0.3]), add(T, [0, -0.3, 1.2])], [2, 2.2, 1.9], 'strip.ribbon', onHead, 9)); return L;
}
/** One long plait down the back. */
function longPlait(): Lock[] {
  const T = E(0, -2.6, -10.6), flow = comb(T), far = (q: V3) => len(...sub(T, q)), sw = swing(-2, -9, 1), L = [
    ...cut({ seed: 63, layer: 2, where: temples, gap: () => 1.9, tone: [0.95, 1.15], g: (q, k) => ({ long: k(5, 9), n: 6, lift: [0.3, 1, 0.9, 0.6], flow: (_p, s) => [Math.sign(q[0]) * 0.4 * (1 - s), mix(0.3, -1, smooth(0, 0.3, s)), 0.25 * s], start: [Math.sign(q[0]) * 0.4, 0.5, -0.5], stiff: 0.6, wave: [0.35, 1.1, k()] }), w: (_q, k) => { const w = k(0.11, 0.2); return [w, w, w * 0.7, 0.02]; } }),
    ...wisps({ seed: 64, where: astray, gap: () => 2.7, g: (q, k) => ({ long: Math.min(k(6, 10), far(q)), n: 5, lift: [0.9, 2.2, k(2.6, 3.4), k(2.4, 4)], flow, stiff: 0.6 }) })];
  const down = [T, E(0, -6, -12.2), E(0.2, -12, -12.6), E(0.5, -19, -12.6), E(0.2, -27, -13), E(0, -36, -13)].map((q) => (coat(...q) < 1.9 ? over(coat, q, 1.9) : q)), back = (q: V3): V3 => { const n = away(coat, q); return unit([n[0] * 0.3, 0.05, Math.max(0.6, n[2])]); }; L.push(...plait(down, back, [1.5, 1.9, 1.85, 1.6, 1.25, 1.0], 6.5, 'strip.hair', sw)); const end = down[5]; L.push(tube([add(end, [0, 1.6, 0]), add(end, [0, 0.7, 0]), add(end, [0, -0.2, 0])], [0.75, 0.85, 0.7], 'strip.ribbon', sw, 7), ...bow(add(end, [0, 0.6, 0.6]), [0, 0, 1], 1.1, sw, 9)); const r = dice(66); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28, p = curve([add(end, [0, 0, 0]), add(end, [Math.sin(a) * 0.9, -2, Math.cos(a) * 0.6]), add(end, [Math.sin(a) * 0.5 + r(-0.4, 0.4), -r(4, 6), Math.cos(a) * 0.3])], 4); L.push({ p, n: p.map(() => unit([Math.sin(a), 0, Math.cos(a) + 0.3])), w: [0.5, 0.6, 0.4, 0.02], on: 'strip.hair', share: 0.25, round: 0.7, across: 3, layer: 1, bind: sw }); } return L;
}
/** Pinned up into a bun. */
function bun(): Lock[] {
  const T = E(0, 11.2, -8.6), C = E(0, 13.2, -11.4), flow = comb(T), far = (q: V3) => Math.max(1.5, len(...sub(T, q)) - 1), L = [
    ...cut({ seed: 93, layer: 2, where: (q) => temples(q) || (inHair(...q) < 1.1 && turnOf(q) > 140), gap: () => 2.3, tone: [0.98, 1.18], g: (q, k) => ({ long: k(3.5, 7), n: 6, lift: [0.3, 0.9, 0.9, 0.6], flow: (_p, s) => [Math.sign(q[0]) * 0.4 * (1 - s), mix(0.3, -1, smooth(0, 0.35, s)), 0.1], start: [Math.sign(q[0]) * 0.4, 0.5, turnOf(q) < 90 ? -0.5 : 0.5], stiff: 0.6, wave: [0.4, 1.2, k()] }), w: (_q, k) => { const w = k(0.11, 0.2); return [w, w, w * 0.7, 0.02]; } }), ...wisps({ seed: 94, where: astray, gap: () => 2.7, g: (q, k) => ({ long: Math.min(k(5, 9), far(q)), n: 5, lift: [0.9, 2.2, k(2.6, 3.4), k(2.4, 4)], flow, stiff: 0.6 }) })];
  const pin = (k: number) => { const d = unit([0.9 * k, 0.35, -0.25]), c = add(C, [0, 0.3, 0]); L.push(tube([add(c, mul(d, -5.6)), add(c, mul(d, -4)), add(c, mul(d, 4.4)), add(c, mul(d, 5.2))], [0.12, 0.2, 0.24, 0.24], 'strip.wood', onHead, 6), tube([add(c, mul(d, 5)), add(c, mul(d, 5.3)), add(c, mul(d, 5.9)), add(c, mul(d, 6.2))], [0.2, 0.5, 0.5, 0.15], 'strip.brass', onHead, 7)); }; pin(1); return L;
}
export const HAIR: Record<string, () => Lock[]> = { 'hair.tail': tail, 'hair.dreads': dreads, 'hair.plait': longPlait, 'hair.bun': bun };
const hand = (name: string, make: () => Lock[], o: Partial<Part> = {}): Part => ({ name, mesh: () => weave(make(), headF), layers: [], lo: [0, 0, 0], hi: [0, 0, 0], cell: 1, tris: [0, 0, 0], texel: 0, charts: [], slots: ['hair', 'metal', 'extra2', 'dark'], bind: onHead, ...o });
/** Long waves are a curtain of hair: one body, not ribbons (see `shaped`). */
export const wavesPart = (): Part => { const thick = (x: number, y: number, z: number) => mix(0.3, 1.3, sat(inHair(x, y, z) / 2.5)); return shaped('hair.waves', waves(), { tris: [2500, 800, 230], texel: 5.8, cell: 0.17, depth: 0.8, most: 12, bed: (l) => l.layer === 0, cap: (x, y, z) => smax(headF(x, y, z) - thick(x, y, z), -inHair(x, y, z) * 0.7, 0.2), lo: [-17, EYE_Y - 30, -15], hi: [17, EYE_Y + 17, 19], under: HATTED,
  charts: [around([0, EYE_Y, 1], 11, 180, { where: (_x, y) => y < EYE_Y + 9 }), flat([0, 1, 0], [0, 0, -1], { where: (_x, y) => y > EYE_Y + 5 }), ...sixWays({ scale: 0.8, bias: -0.15 })] }, swing(-3, -16)); };
export const hairPart = (name: string): Part => hand(name, HAIR[name], { under: HATTED, stab: 1.4 });
export { bead, E, headF, coat, hand, tube, turnOf, yOf, bell, HEAD_K };
