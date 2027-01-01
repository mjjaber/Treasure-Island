import * as THREE from 'three';
import { lerp, sat, smooth, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { GB } from './geo';
import { Tile, tileUV } from './leafart';
import { S } from './surf';

/**
 * Builds plants and rocks. Unlike GB it shares corners between triangles, takes free normals (leaves are lit like the soft
 * volume they belong to, not like flat cards) and remembers for each leaf card where its middle is, so that the shader can
 * shrink or grow single cards when the level of detail changes.
 */
export type V = [number, number, number];
/** What a corner belongs to: 0..15 a surface texture (see surf.ts), 16 a leaf from the atlas, 17 the same on a long or big leaf, 20 a ringed palm trunk. +32: the instance colour does not tint it. */
export const LEAF = 16, FROND = 17, RINGS = 20, PLAIN = 32;
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]), norm = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const rgb = (h: number): V => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Smooth curve through the given points, cut into n pieces. */
function curve(p: V[], n: number): V[] {
  const out: V[] = [], m = p.length - 1;
  for (let i = 0; i <= n; i++) { const u = (i / n) * m, k = Math.min(m - 1, Math.floor(u)), t = u - k, a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(m, k + 2)]; out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)) as V); }
  return out;
}
/** Sphere made of a split icosahedron. `a`, `b`: for corners added by the last split, the two corners they lie between. */
interface Ico { p: V[]; ix: number[]; a: number[]; b: number[]; }
const icos = new Map<number, Ico>();
function ico(det: number): Ico {
  const had = icos.get(det); if (had) return had; let o: Ico;
  if (!det) { const t = (1 + Math.sqrt(5)) / 2; o = { p: ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as V[]).map(norm), ix: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1], a: [], b: [] }; o.a = o.p.map((_, i) => i); o.b = [...o.a]; }
  else { const q = ico(det - 1), p = [...q.p], a = q.p.map((_, i) => i), b = [...a], ix: number[] = [], at = new Map<number, number>(); const mid = (i: number, j: number) => { const k = Math.min(i, j) * 4096 + Math.max(i, j), h = at.get(k); if (h !== undefined) return h; p.push(norm(add(q.p[i], q.p[j]))); a.push(i); b.push(j); at.set(k, p.length - 1); return p.length - 1; }; for (let i = 0; i < q.ix.length; i += 3) { const [x, y, z] = [q.ix[i], q.ix[i + 1], q.ix[i + 2]], u = mid(x, y), v = mid(y, z), w = mid(z, x); ix.push(x, u, w, y, v, u, z, w, v, u, v, w); } o = { p, ix, a, b }; }
  icos.set(det, o); return o;
}

export class Fol {
  private P: number[] = []; private O: number[] = []; private N: number[] = []; private C: number[] = []; private U: number[] = []; private I: number[] = [];
  get tris() { return this.I.length / 3; }
  /** One corner: p middle of its card (or the corner itself), o way from there to the corner, kind, normal, r the card's own random number 0..1, colour, sway 0..1, texture coordinates. */
  vert(p: V, o: V, kind: number, n: V, r: number, c: V, sway: number, u: number, v: number) { this.P.push(p[0], p[1], p[2]); this.O.push(o[0], o[1], o[2], kind); const q = norm(n); this.N.push(Math.round(q[0] * 127), Math.round(q[1] * 127), Math.round(q[2] * 127), Math.round(sat(r) * 127)); this.C.push(Math.round(sat(c[0]) * 255), Math.round(sat(c[1]) * 255), Math.round(sat(c[2]) * 255), Math.round(sat(sway) * 255)); this.U.push(u, v); return this.P.length / 3 - 1; }
  face(a: number, b: number, c: number) { this.I.push(a, b, c); }
  /** Round stem or trunk along a line. `col(t, around)` and `rad(t, around)` with t 0..1 from the first point to the last. */
  tube(pts: V[], rad: (t: number, a: number) => number, seg: number, kind: number, col: (t: number, a: number, ny: number) => V, sway: (t: number) => number = () => 0, cap = false) {
    let side: V = [1, 0, 0], L = 0; const n = pts.length - 1, base = this.P.length / 3;
    for (let i = 0; i <= n; i++) {
      const d = norm(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])); if (Math.abs(dot(side, d)) > 0.95) side = cross(d, [0, 0, 1]); side = norm(sub(side, mul(d, dot(side, d)))); const up = cross(d, side); if (i) L += len(sub(pts[i], pts[i - 1])); const t = i / n, R0 = rad(t, 0), dR = i < n ? rad((i + 1) / n, 0) - R0 : 0, sl = i < n ? dR / Math.max(0.01, len(sub(pts[i + 1], pts[i]))) : 0;
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * TAU, e = add(mul(side, Math.cos(a)), up, Math.sin(a)), R = rad(t, a); this.vert(add(pts[i], e, R), [0, 0, 0], kind, add(e, d, -sl), 0, col(t, a, e[1]), sway(t), L, (k / seg) * Math.max(0.6, TAU * R0)); }
      if (i) for (let k = 0; k < seg; k++) { const a = base + (i - 1) * (seg + 1) + k, b = a + seg + 1; this.I.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    if (cap) for (const e of [0, n]) { const d = norm(sub(pts[e ? n : 1], pts[e ? n - 1 : 0])), m = this.vert(pts[e], [0, 0, 0], kind, mul(d, e ? 1 : -1), 0, mul(col(e ? 1 : 0, 0, 0), 1.25), sway(e ? 1 : 0), 0, 0); const r0 = rad(e ? 1 : 0, 0); let first = 0; for (let k = 0; k <= seg; k++) { const a = (k / seg) * TAU, q = base + e * (seg + 1) + k, v = this.vert([this.P[q * 3], this.P[q * 3 + 1], this.P[q * 3 + 2]], [0, 0, 0], kind, mul(d, e ? 1 : -1), 0, mul(col(e ? 1 : 0, 0, 0), 1.15), sway(e ? 1 : 0), Math.cos(a) * r0, Math.sin(a) * r0); if (!k) first = v; else if (e) this.I.push(m, v - 1, v); else this.I.push(m, v, v - 1); } void first; }
    return this;
  }
  /** Flat leaf card: middle, half vectors to the right and up, and the normal its leaves are lit with at each corner. */
  card(p: V, right: V, up: V, tile: Tile, n: (corner: V) => V, r: number, col: (corner: V) => V, sway: number, kind = LEAF, flip = false) {
    const t = tileUV(tile), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const o = add(mul(right, x), up, y); return this.vert(p, o, kind, n(o), r, col(o), sway, (x > 0) !== flip ? t.u1 : t.u0, y > 0 ? t.v0 : t.v1); }); this.I.push(q[0], q[1], q[2], q[0], q[2], q[3]); return this;
  }
  /** Smooth lumpy ball. `col(height -1..1, normal)`. */
  blob(c: V, r: V, det: number, kind: number, col: (y: number, n: V) => V, o: { lump?: number; seed?: number; sway?: number; uv?: (n: V) => [number, number]; flat?: boolean } = {}) {
    const g = ico(det), base = this.P.length / 3, l = o.lump ?? 0, s = o.seed ?? 0;
    for (const p of g.p) { const k = 1 + l * (Math.sin(p[0] * 4.1 + s) * Math.cos(p[1] * 3.3 + s * 1.7) + 0.6 * Math.sin(p[2] * 5.3 + s * 2.3)), n = norm([p[0] / r[0], p[1] / r[1], p[2] / r[2]]), q: V = [c[0] + p[0] * r[0] * k, c[1] + p[1] * r[1] * k, c[2] + p[2] * r[2] * k], uv = o.uv?.(p) ?? [q[0] + q[2], q[1]]; this.vert(q, [0, 0, 0], kind, n, 0, col(p[1], n), o.sway ?? 0, uv[0], uv[1]); }
    for (const i of g.ix) this.I.push(base + i); return this;
  }
  /**
   * A long leaf that arches out and down: palm fronds, ferns, banana leaves. Two halves share the stalk, each half shows half a frond from the atlas.
   * az: direction, el: angle it starts with, droop: how much it bends down, w: half width, fold: how far the halves hang down.
   */
  frond(p0: V, az: number, el: number, L: number, w: number, droop: number, tile: Tile, c0: V, c1: V, segs: number, r: number, o: { fold?: number; kind?: number; sway?: number; side?: number } = {}) {
    const t = tileUV(tile), kind = (o.kind ?? LEAF) + 1, out: V = [Math.cos(az), 0, Math.sin(az)], side: V = [-out[2], 0, out[0]], sw = o.sway ?? 1; let p: V = [...p0], a = el; const rows: number[][] = [];
    for (let i = 0; i <= segs; i++) {
      const q = i / segs, d: V = add(mul(out, Math.cos(a)), [0, 1, 0], Math.sin(a)), up = norm(cross(side, d)), U: V = up[1] < 0 && el > -0.9 ? mul(up, -1) : up, f = (o.fold ?? 0.55) + q * 0.25, W = w; // the picture itself narrows to a tip
      const c = mix(c0, c1, q), row: number[] = [];
      for (const s of [-1, 0, 1]) { const e = s ? add(mul(side, s * W * Math.cos(f)), U, -W * Math.sin(f)) : ([0, 0, 0] as V), v = add(p, e), n = add(add(mul(U, 0.9), side, s * 0.45), [0, 1, 0], 0.35); row.push(this.vert(p0, sub(v, p0), kind, n, r, mul(c, s ? 1 : 0.94), sw * q, lerp(t.u0, t.u1, q), s ? t.v1 : t.v0)); }
      rows.push(row); if (i) { const A = rows[i - 1], B = row; this.I.push(A[0], B[0], B[1], A[0], B[1], A[1], A[1], B[1], B[2], A[1], B[2], A[2]); }
      p = add(p, d, L / segs); a -= (droop / segs) * (0.5 + q);
    }
    return this;
  }
  /** One big leaf with a slight fold: stalk end at p, pointing along d, its upper side towards u. */
  plate(p: V, d: V, u: V, L: number, w: number, tile: Tile, c: V, r: number, sway: number, hub: V) {
    const t = tileUV(tile), side = norm(cross(d, u)), at: number[][] = [];
    for (let i = 0; i <= 2; i++) { const q = i / 2, row: number[] = []; for (const s of [-1, 0, 1]) { const v = add(add(add(p, d, L * q), side, s * w), u, -Math.abs(s) * w * 0.28 - q * q * L * 0.3 + (s ? 0 : 0.02)); row.push(this.vert(hub, sub(v, hub), FROND, add(add(u, side, s * 0.4), [0, 1, 0], 0.4), r, mul(c, 0.9 + 0.14 * q), sway * (0.5 + 0.5 * q), lerp(t.u0, t.u1, q), s < 0 ? t.v0 : s > 0 ? t.v1 : (t.v0 + t.v1) / 2)); } at.push(row); if (i) for (const k of [0, 1]) { const A = at[i - 1], B = row; this.I.push(A[k], B[k], B[k + 1], A[k], B[k + 1], A[k + 1]); } }
    return this;
  }
  /** Take over a model made with GB (crates, barrels). */
  from(g: GB, smoothDeg = 0) {
    g.build({ smooth: smoothDeg }).dispose(); const n = g.pos.length / 3;
    for (let i = 0; i < n; i++) { const p: V = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], m: V = [g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]]; let u = g.uv[i * 2], v = g.uv[i * 2 + 1]; if (u < -900) { const a = m.map(Math.abs); [u, v] = a[1] > a[0] && a[1] > a[2] ? [p[0], p[2]] : a[0] > a[2] ? [p[2], p[1]] : [p[0], p[1]]; } this.I.push(this.vert(p, [0, 0, 0], g.lay[i], m, 0, [g.col[i * 4], g.col[i * 4 + 1], g.col[i * 4 + 2]], 0, u, v)); }
    return this;
  }
  /** Boulder: a ball with soft flats cut into it. With `morph` its finest corners can slide onto the next coarser shape. */
  boulder(c: V, r: V, det: number, seed: number, morph = false) {
    const g = ico(det), rn = new Rng(seed), cuts: { n: V; d: number }[] = []; for (let i = 0; i < 15; i++) { const a = rn.range(0, TAU), y = rn.range(-0.5, 1); cuts.push({ n: norm([Math.cos(a), y, Math.sin(a)]), d: rn.range(0.66, 0.93) }); }
    const s1 = rn.range(0, 9), shape = (p: V): V => { let q: V = [...p]; for (const k of cuts) { const e = dot(q, k.n) - k.d; if (e > 0) q = add(q, k.n, -e * 0.86); } const l = 1 + 0.045 * Math.sin(p[0] * 5 + s1) * Math.sin(p[1] * 6 + s1 * 2) + 0.03 * Math.sin(p[2] * 9 + s1) + 0.02 * Math.sin(q[1] * 15 + s1 + p[0] * 2); return [q[0] * r[0] * l, q[1] * r[1] * l, q[2] * r[2] * l]; };
    const p = g.p.map(shape), nn = p.map(() => [0, 0, 0] as V); for (let i = 0; i < g.ix.length; i += 3) { const [x, y, z] = [g.ix[i], g.ix[i + 1], g.ix[i + 2]], f = cross(sub(p[y], p[x]), sub(p[z], p[x])); for (const k of [x, y, z]) nn[k] = add(nn[k], f); }
    const base = this.P.length / 3; p.forEach((q, i) => { const lo = morph ? mul(add(p[g.a[i]], p[g.b[i]]), 0.5) : q, k = 0.5 + 0.5 * smooth(-0.75, 0.3, g.p[i][1]); this.vert(add(c, lo), sub(q, lo), S.rock, nn[i], 0, [1, 1, 1], k, q[0], q[1]); /* the last channel is how open to the sky it is */ }); for (const i of g.ix) this.I.push(base + i); return this;
  }
  /** Shared corner data, ready to be combined with instance buffers. */
  build() {
    const g = new THREE.InstancedBufferGeometry(), n = this.P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('off', new THREE.Float32BufferAttribute(this.O, 4)); g.setAttribute('nrm', new THREE.BufferAttribute(new Int8Array(this.N), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.C), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); g.instanceCount = 0; return g;
  }
}

/** A cloud of leaf cards over soft balls, lit as one rounded volume, with a dark leafy core so that it never looks hollow. */
interface Puff { c: V; r: V; }
interface CanopyOpt { tiles: Tile[]; size: number; n: number; deep: number; mid: number; tip: number; seed: number; sway?: number; kind?: number; core?: number; under?: number; flat?: number; det?: number; /** colour of the shaded inside, if not the deep leaf colour */ heart?: number; }
function canopy(f: Fol, puffs: Puff[], o: CanopyOpt) {
  const r = new Rng(o.seed), deep = rgb(o.deep), mid = rgb(o.mid), tip = rgb(o.tip), kind = o.kind ?? LEAF, sway = o.sway ?? 0.3; let y0 = 1e9, y1 = -1e9, R = 0; const C: V = [0, 0, 0];
  for (const p of puffs) { y0 = Math.min(y0, p.c[1] - p.r[1]); y1 = Math.max(y1, p.c[1] + p.r[1]); C[0] += p.c[0] / puffs.length; C[2] += p.c[2] / puffs.length; } C[1] = lerp(y0, y1, 0.3); for (const p of puffs) R = Math.max(R, Math.hypot(p.c[0] - C[0], p.c[2] - C[2]) + p.r[0]);
  // (the core of a tree in blossom shows blossom too, from the full middle of its picture, or it would be a grey ball)
  const dense = tileUV(o.heart === undefined ? 'dense' : 'bloomA'), in4 = o.heart === undefined ? 0.48 : 0.26, t = { u0: lerp(dense.u0, dense.u1, 0.5 - in4), u1: lerp(dense.u0, dense.u1, 0.5 + in4), v0: lerp(dense.v0, dense.v1, 0.5 - in4), v1: lerp(dense.v0, dense.v1, 0.5 + in4) };
  const soft = (q: V, d: V): V => { const g = sub(q, C); return add(add(mul(d, 0.62), [g[0] / R, g[1] / Math.max(0.5, y1 - C[1]), g[2] / R], 0.55), [0, 1, 0], 0.18); };
  // light from above: the top and the rim of every ball are bright, the underside and the gaps between balls deep
  const paint = (q: V, d: V, k = 1): V => { const h = smooth(y0, y1, q[1]), a = sat(0.14 + 0.5 * h + 0.36 * d[1] + 0.12 * (Math.hypot(q[0] - C[0], q[2] - C[2]) / R)); return mul(a < 0.5 ? mix(deep, mid, a * 2) : mix(mid, tip, a * 2 - 1), k); };
  puffs.forEach((p, pi) => {
    // the shaded inside: a simple ball from far away, from close up an inner layer of darker leaves
    const cr = (o.core ?? 0.66) * 0.84, heart = (q: V, d: V) => (o.heart !== undefined ? mul(rgb(o.heart), 0.82 + 0.3 * d[1]) : mul(paint(q, d), o.det === 1 ? 0.72 : 0.84));
    if (o.det !== 1) f.blob(p.c, mul(p.r, cr), 0, kind, (_y, n) => heart(add(p.c, mul([n[0] * p.r[0], n[1] * p.r[1], n[2] * p.r[2]], cr)), n), { lump: 0.05, seed: pi * 2.1, sway: sway * 0.8, uv: (n) => [lerp(t.u0, t.u1, 0.5 + n[0] * 0.5), lerp(t.v0, t.v1, 0.5 + (n[1] * 0.6 + n[2] * 0.4) * 0.5)] });
    else { const k = Math.max(4, Math.round(o.n * 0.42 * Math.pow(p.r[0], 1.7))); for (let i = 0; i < k; i++) { const y = 1 - (2 * (i + 0.5)) / k, a = i * 2.39996 + pi, e = Math.sqrt(1 - y * y), d: V = [Math.cos(a) * e, y, Math.sin(a) * e], q: V = [p.c[0] + d[0] * p.r[0] * 0.44, p.c[1] + d[1] * p.r[1] * 0.4, p.c[2] + d[2] * p.r[2] * 0.44], w = norm(add(d, [r.range(-1, 1), r.range(-0.4, 0.4), r.range(-1, 1)], 0.35)), ref: V = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = norm(cross(ref, w)), s = Math.min(o.size * 1.2, p.r[0] * 0.46); f.card(q, mul(x, s), mul(cross(w, x), s), o.tiles[i % o.tiles.length], (v) => add(norm(soft(add(q, v), d)), v, 0.2 / o.size), r.next(), () => heart(q, d), sway, kind, r.chance(0.5)); } }
    const m = Math.max(3, Math.round(o.n * Math.pow(p.r[0], 1.7))); const spin = r.range(0, TAU);
    for (let i = 0; i < m; i++) {
      const y = 1 - (2 * (i + 0.5)) / m, a = spin + i * 2.39996, e = Math.sqrt(1 - y * y), d: V = [Math.cos(a) * e, y, Math.sin(a) * e]; if (d[1] < -0.35 && r.next() > (o.under ?? 0.6)) continue;
      const k = r.range(0.74, 1.06), q: V = [p.c[0] + d[0] * p.r[0] * k, p.c[1] + d[1] * p.r[1] * k, p.c[2] + d[2] * p.r[2] * k];
      if (puffs.some((s, j) => j !== pi && Math.hypot((q[0] - s.c[0]) / s.r[0], (q[1] - s.c[1]) / s.r[1], (q[2] - s.c[2]) / s.r[2]) < 0.68)) continue;
      const w = norm(add(add(mul(d, 1), [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)], 0.62), [0, 1, 0], o.flat ?? 0)), ref: V = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = norm(cross(ref, w)), yy = cross(w, x), ro = r.range(0, TAU), s = o.size * r.range(0.78, 1.22), c = Math.cos(ro) * s, sn = Math.sin(ro) * s, br = r.range(0.9, 1.1);
      f.card(q, add(mul(x, c), yy, sn), add(mul(x, -sn), yy, c), o.tiles[i % o.tiles.length], (v) => add(norm(soft(add(q, v), d)), v, 0.32 / o.size), r.next(), (v) => paint(add(q, v, 0.7), d, br), sway, kind, r.chance(0.5));
    }
  });
}
const bark = (base: number, root: number, seed = 1) => { const a = rgb(base), b = rgb(root); return (t: number, k: number): V => mul(mix(b, a, sat(t * 3.2)), 0.93 + 0.1 * Math.sin(k * 3 + t * 9 + seed)); };
/** Roots that run out of a trunk into the ground. */
function roots(f: Fol, n: number, r0: number, reach: number, up: number, thick: number, col: (t: number, a: number) => V, seed: number, lo: boolean) {
  const r = new Rng(seed); for (let i = 0; i < n; i++) { const a = ((i + r.range(-0.25, 0.25)) / n) * TAU, c = Math.cos(a), s = Math.sin(a), q = reach * r.range(0.8, 1.2), b = r.range(-0.35, 0.35), P = (d: number, y: number, tw: number): V => [c * d - s * tw * d, y, s * d + c * tw * d]; f.tube(curve([P(r0 * 0.3, up, 0), P(r0 * 0.9, up * 0.46, 0), P(q * 0.55, up * 0.13, b * 0.5), P(q, -0.25, b)], lo ? 3 : 6), (t, k) => thick * (1 - t * 0.72) * (1 + 0.5 * Math.abs(Math.sin(k))), lo ? 4 : 6, S.bark, (t, k) => col(1 - t, k)); }
}
const limb = (f: Fol, a: V, b: V, r0: number, r1: number, col: (t: number, k: number) => V, lo: boolean, lift = 0.3) => { const m = add(mul(add(a, b), 0.5), [0, lift, 0], -1); f.tube(curve([a, m, b], lo ? 2 : 4), (t) => lerp(r0, r1, t), lo ? 4 : 6, S.bark, (t, k) => col(0.5 + t * 0.5, k), (t) => t * 0.25); };

function palm(lo: boolean, line: V[], r0: number, fronds: number, L: number, droop: number, seed: number) {
  const f = new Fol(), r = new Rng(seed), pts = curve(line, lo ? 5 : 11), top = pts[pts.length - 1], c0 = rgb(0xb59a78), c1 = rgb(0x8f7a62);
  f.tube(pts, (t) => r0 * (0.5 + 0.1 * (1 - t) + 0.62 * Math.exp(-t * 11)) * (1 + 0.1 * Math.max(0, t - 0.92) * 12), lo ? 5 : 9, RINGS | PLAIN, (t, a) => mul(mix(c1, c0, sat(t * 4)), 0.95 + 0.08 * Math.sin(a * 2 + t * 5)));
  const old = rgb(0x3f7f3c), mid = rgb(0x5f9f42), young = rgb(0xa2bd5e), tip = rgb(0xb8c670), n = lo ? Math.round(fronds * 0.68) : fronds;
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1), el = lerp(1.32, -0.42, Math.pow(q, 0.78)) + r.range(-0.1, 0.1), az = i * 2.39996 + r.range(-0.15, 0.15), l = L * lerp(0.62, 1, sat(q * 2.6)) * r.range(0.92, 1.08), c = q < 0.25 ? mix(young, mid, q * 4) : mix(mid, old, (q - 0.25) / 0.75);
    f.frond(add(top, [Math.cos(az) * 0.08, lerp(0.16, -0.12, q), Math.sin(az) * 0.08]), az, el, l, L * (lo ? 0.27 : 0.235), droop * lerp(0.75, 1.15, q) * r.range(0.9, 1.1), 'palm', c, mix(c, tip, 0.45), lo ? 4 : 8, r.next() * (lo ? 1 : 0.999), { fold: 0.42 + q * 0.3 });
  }
  const dry = rgb(0xb98f54), dry2 = rgb(0xd1ad70); for (let i = 0; i < (lo ? 2 : 4); i++) { const az = i * 1.9 + 0.7 + r.range(-0.3, 0.3); f.frond(add(top, [0, -0.2, 0]), az, -0.75 - r.range(0, 0.35), L * 0.72, L * 0.19, 0.75, 'palmDry', dry, dry2, lo ? 2 : 4, r.next(), { fold: 0.8, kind: LEAF | PLAIN, sway: 0.7 }); }
  if (!lo) { f.tube([add(top, [0, -0.42, 0]), add(top, [0, -0.1, 0]), add(top, [0, 0.3, 0])], (t) => r0 * (0.5 + 0.35 * Math.sin(t * 3)), 7, S.thatch | PLAIN, () => rgb(0x9a7a4c)); for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.4, g = i % 3; f.blob(add(top, [Math.cos(a) * (0.22 + r0 * 0.3), -0.3 - (i % 2) * 0.14, Math.sin(a) * (0.22 + r0 * 0.3)]), [0.135, 0.16, 0.135], 1, S.plain | PLAIN, (y) => mul(rgb(g === 0 ? 0x8a6238 : g === 1 ? 0x93a645 : 0x7c5a34), 0.8 + 0.25 * y)); } }
  return f;
}

const G: Record<string, (lo: boolean) => Fol> = {
  palm: (lo) => palm(lo, [[0, -0.5, 0], [0.06, 0.7, 0.02], [0.42, 2.9, 0.1], [1.05, 5.4, 0.16], [1.95, 7.7, 0.1]], 0.33, 19, 3.7, 1.75, 11),
  palmB: (lo) => palm(lo, [[0, -0.5, 0], [0.42, 0.42, 0], [1.75, 1.75, 0.05], [2.95, 3.5, 0.12], [3.55, 5.5, 0.1]], 0.37, 17, 3.35, 1.95, 12),
  tree: (lo) => {
    const f = new Fol(), b = bark(0x8d6f58, 0x6d5646), r = new Rng(21), top: V = [0.12, 3.5, 0.05]; f.tube(curve([[0, -0.6, 0], [0.04, 0.9, 0], [0.2, 2.2, 0.1], top], lo ? 4 : 8), (t, a) => 0.33 + 0.3 * Math.exp(-t * 6) + 0.05 * Math.sin(a * 5 + 1) * Math.exp(-t * 4), lo ? 6 : 10, S.bark, b); roots(f, 5, 0.5, 1.35, 0.85, 0.2, b, 22, lo);
    const P: Puff[] = [{ c: [0.1, 6.5, 0], r: [2.35, 1.65, 2.35] }]; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + r.range(-0.25, 0.25), d = r.range(2.05, 2.55), s = r.range(1.5, 1.95); P.push({ c: [Math.cos(a) * d, r.range(4.55, 5.45), Math.sin(a) * d], r: [s, s * 0.72, s] }); }
    for (const p of P.slice(1)) limb(f, add(top, [0, -r.range(0.1, 0.9), 0]), add(p.c, [-p.c[0] * 0.18, -0.35, -p.c[2] * 0.18]), 0.17, 0.06, b, lo); limb(f, top, [0.1, 6, 0], 0.26, 0.1, b, lo, 0);
    canopy(f, P, { tiles: ['leafA', 'leafB'], size: lo ? 1.34 : 0.84, n: lo ? 3.6 : 11.5, deep: 0x24583a, mid: 0x528f48, tip: 0x9fbc62, seed: 23, det: lo ? 0 : 1 }); return f;
  },
  treeB: (lo) => {
    const f = new Fol(), b = bark(0xa08f7c, 0x75685a), r = new Rng(31), top: V = [-0.3, 9.2, 0.1]; f.tube(curve([[0, -0.8, 0], [0, 1.6, 0], [0.25, 5, 0.1], top], lo ? 5 : 11), (t, a) => 0.42 + 0.2 * (1 - t) + 0.42 * Math.exp(-t * 8) + 0.09 * Math.sin(a * 5) * Math.exp(-t * 5), lo ? 7 : 12, S.bark, b); roots(f, 7, 0.95, 3, 2.7, 0.3, b, 32, lo);
    const P: Puff[] = [{ c: [-0.3, 12.1, 0], r: [3.1, 1.7, 3.1] }]; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + r.range(-0.2, 0.2), d = r.range(3.3, 4.3), s = r.range(1.9, 2.5); P.push({ c: [Math.cos(a) * d - 0.3, r.range(10, 11.3), Math.sin(a) * d], r: [s, s * 0.58, s] }); } for (let i = 0; i < 3; i++) { const a = i * 2.2 + 0.6, s = r.range(1.3, 1.7); P.push({ c: [Math.cos(a) * 2.9, 7.3 + i * 0.55, Math.sin(a) * 2.9], r: [s, s * 0.6, s] }); }
    for (const p of P.slice(1)) limb(f, add(top, [0, p.c[1] < 9.5 ? -2.4 : -r.range(0.2, 1.4), 0]), add(p.c, [-p.c[0] * 0.15, -0.5, -p.c[2] * 0.15]), 0.25, 0.08, b, lo, 0.5);
    canopy(f, P, { tiles: ['leafB', 'leafA'], size: lo ? 1.62 : 1.0, n: lo ? 2.9 : 8.6, deep: 0x1f4f38, mid: 0x437f48, tip: 0x8db05c, seed: 33, det: lo ? 0 : 1, flat: 0.25 });
    const c0 = rgb(0x4f8a3c), c1 = rgb(0x7fb04a); for (let i = 0; i < (lo ? 5 : 13); i++) { const a = r.range(0, TAU), d = r.range(1.6, 4.6), y = r.range(8.6, 10), l = r.range(2.4, 5); hang(f, [Math.cos(a) * d, y, Math.sin(a) * d], l, r.range(0, TAU), c0, c1, r.next()); } return f;
  },
  bloom: (lo) => {
    const f = new Fol(), b0 = bark(0x8c6f68, 0x5d4a4a), b = (t: number, a: number) => b0(t, a), r = new Rng(41), fork: V = [0.18, 1.7, 0.1]; f.tube(curve([[0, -0.6, 0], [-0.1, 0.6, 0], fork], lo ? 3 : 6), (t, a) => 0.3 + 0.28 * Math.exp(-t * 5) + 0.05 * Math.sin(a * 4 + t * 4), lo ? 6 : 9, S.bark | PLAIN, b); roots2(f, b, lo);
    const P: Puff[] = [{ c: [0, 5.75, 0], r: [1.95, 1.2, 1.95] }, { c: [-2.1, 4.5, -0.5], r: [1.75, 1.05, 1.75] }, { c: [1.95, 4.75, 0.7], r: [1.8, 1.1, 1.8] }, { c: [0.3, 4.55, -2.05], r: [1.5, 0.92, 1.5] }, { c: [-0.5, 4.35, 2.05], r: [1.55, 0.95, 1.55] }, { c: [2.6, 3.75, -1.5], r: [1.05, 0.66, 1.05] }];
    for (const p of P) { const e = add(p.c, [-p.c[0] * 0.1, -0.35, -p.c[2] * 0.1]), m: V = [lerp(fork[0], e[0], 0.55) + r.range(-0.2, 0.2), lerp(fork[1], e[1], 0.36), lerp(fork[2], e[2], 0.55) + r.range(-0.2, 0.2)]; f.tube(curve([add(fork, [0, -0.15, 0]), m, e], lo ? 2 : 6), (t) => lerp(0.2, 0.055, t), lo ? 4 : 6, S.bark | PLAIN, (t, a) => b(0.5 + t / 2, a), (t) => t * 0.25); }
    canopy(f, P, { tiles: ['bloomA', 'bloomB'], size: lo ? 1.2 : 0.72, n: lo ? 4.4 : 14, deep: 0x4f6a3c, mid: 0x7f9a4c, tip: 0xa8bf62, seed: 43, kind: LEAF | PLAIN, det: lo ? 0 : 1, core: 0.58, heart: 0xb9a6ae }); return f;
  },
  pine: (lo) => {
    const f = new Fol(), b = bark(0x8a6250, 0x5e4740), line = curve([[0, -0.6, 0], [0.02, 1, 0], [0.5, 2.6, 0.1], [1.45, 4.1, 0.02], [2.2, 5.7, -0.12]], lo ? 5 : 11); f.tube(line, (t) => 0.3 * (1 - t * 0.68) + 0.2 * Math.exp(-t * 12), lo ? 5 : 8, S.bark, b); roots2(f, b, lo);
    const P: Puff[] = []; for (const [k, a, d, s] of [[0.42, 2.6, 1.5, 1.05], [0.52, 0.5, 1.7, 1.25], [0.62, 4.1, 1.55, 1.2], [0.74, 1.5, 1.35, 1.15], [0.82, 5.6, 1.6, 1.3], [0.98, 0, 0.1, 1.45]] as const) { const q = line[Math.round(k * (line.length - 1))], c: V = [q[0] + Math.cos(a) * d + 0.25, q[1] + 0.42 + d * 0.1, q[2] + Math.sin(a) * d]; limb(f, q, add(c, [0, -0.15, 0]), 0.1, 0.04, b, lo, 0.05); P.push({ c, r: [s * 1.12, s * 0.42, s] }); }
    canopy(f, P, { tiles: ['needle'], size: lo ? 0.95 : 0.6, n: lo ? 6.5 : 19, deep: 0x1f4a3e, mid: 0x3f7748, tip: 0x8fb35a, seed: 53, core: 0.62, flat: 0.5, det: lo ? 0 : 1 }); return f;
  },
  cypress: (lo) => {
    const f = new Fol(), b = bark(0x86705c, 0x5d4c42), r = new Rng(61); f.tube(curve([[0, -0.5, 0], [0.03, 0.8, 0], [0, 3, 0]], lo ? 2 : 4), (t) => 0.17 + 0.14 * Math.exp(-t * 7), lo ? 5 : 7, S.bark, b);
    const H = 8.2, prof = (t: number) => 1.02 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.75) * (1 - 0.25 * t), deep = rgb(0x1d4636), mid = rgb(0x35684a), tip = rgb(0x7ba258), t = tileUV('dense'); f.blob([0, H * 0.5 + 0.1, 0], [0.62, H * 0.44, 0.62], lo ? 1 : 2, LEAF, (y) => mul(mix(deep, mid, sat(y * 0.5 + 0.5)), 0.7), { sway: 0.3, uv: (n) => [lerp(t.u0, t.u1, 0.5 + n[0] * 0.48), lerp(t.v0, t.v1, 0.5 + n[2] * 0.48)] });
    const n = lo ? 26 : 92; for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, a = i * 2.39996, R = prof(0.04 + q * 0.93) * r.range(0.74, 1), d: V = [Math.cos(a), 0, Math.sin(a)], p: V = [d[0] * R, 0.55 + q * (H - 0.9), d[2] * R], s = (lo ? 1.02 : 0.56) * (1 - q * 0.3) * r.range(0.85, 1.15), side = norm(add([-d[2], 0, d[0]], d, r.range(-0.7, 0.7))), up = norm([d[0] * 0.14, 1, d[2] * 0.14]), k = r.range(0.9, 1.12); f.card(p, mul(side, s * 0.78), mul(up, s * 1.15), 'plume', (v) => add(add(d, [0, 0.35, 0]), v, 0.5), r.next(), (v) => mul(mix(mix(deep, mid, 0.35 + q * 0.5), tip, sat(0.25 + q * 0.3 + (v[1] / s) * 0.35)), k), 0.25 + q * 0.2); } return f;
  },
  bush: (lo) => { const f = new Fol(); canopy(f, [{ c: [0, 0.58, 0], r: [0.86, 0.66, 0.86] }, { c: [0.78, 0.4, 0.3], r: [0.62, 0.5, 0.62] }, { c: [-0.55, 0.42, -0.52], r: [0.66, 0.52, 0.66] }], { tiles: ['bush', 'leafA'], size: lo ? 0.6 : 0.4, n: lo ? 8 : 30, deep: 0x22573a, mid: 0x4f8b4a, tip: 0x9dbd66, seed: 71, core: 0.6, sway: 0.35, under: 0.15, det: lo ? 0 : 1 }); return f; },
  bushF: (lo) => {
    const f = new Fol(), r = new Rng(82), P: Puff[] = [{ c: [0, 0.72, 0], r: [0.92, 0.72, 0.92] }, { c: [0.7, 0.5, -0.4], r: [0.66, 0.56, 0.66] }, { c: [-0.7, 0.5, 0.3], r: [0.64, 0.54, 0.64] }]; canopy(f, P, { tiles: ['leafA', 'bush'], size: lo ? 0.6 : 0.38, n: lo ? 8 : 25, deep: 0x1f5238, mid: 0x45824a, tip: 0x8cb364, seed: 81, core: 0.6, sway: 0.35, under: 0.15, det: lo ? 0 : 1 });
    for (let i = 0; i < (lo ? 9 : 19); i++) { const p = P[i % 3], a = i * 2.4 + 0.3, y = r.range(-0.1, 0.92), e = Math.sqrt(1 - y * y), d: V = [Math.cos(a) * e, y, Math.sin(a) * e], q: V = [p.c[0] + d[0] * p.r[0] * 1.07, p.c[1] + d[1] * p.r[1] * 1.07, p.c[2] + d[2] * p.r[2] * 1.07], w = norm(add(d, [r.range(-0.3, 0.3), 0.25, r.range(-0.3, 0.3)])), x = norm(cross([0, 1, 0.01], w)), u = cross(w, x), s = (lo ? 0.17 : 0.125) * r.range(0.85, 1.2); f.card(q, mul(x, s), mul(u, s), 'hibiscus', () => w, r.next(), () => [1, 1, 1], 0.35, LEAF | PLAIN); } return f;
  },
  fern: (lo) => { const f = new Fol(), r = new Rng(91), n = lo ? 7 : 13; for (let i = 0; i < n; i++) { const q = i / (n - 1), az = i * 2.39996 + r.range(-0.2, 0.2), c = mix(rgb(0x8ec257), rgb(0x3d8541), q); f.frond([Math.cos(az) * 0.04, 0.02, Math.sin(az) * 0.04], az, lerp(1.2, 0.62, q) + r.range(-0.08, 0.08), lerp(0.85, 1.25, sat(q * 2)) * r.range(0.9, 1.1), lo ? 0.27 : 0.23, lerp(1.5, 1.75, q), 'fern', mul(c, 0.72), mix(c, rgb(0xb4d86a), 0.4), lo ? 3 : 6, r.next(), { fold: 0.2, sway: 0.6 }); } return f; },
  banana: (lo) => {
    const f = new Fol(), r = new Rng(101), c0 = rgb(0x7f9a4a), c1 = rgb(0x9a8a58); f.tube(curve([[0, -0.3, 0], [0.03, 0.8, 0], [0.1, 1.75, 0]], lo ? 2 : 5), (t) => lerp(0.17, 0.09, t), lo ? 5 : 8, RINGS | PLAIN, (t, a) => mul(mix(c1, c0, sat(t * 1.6)), 0.92 + 0.12 * Math.sin(a * 3 + t * 6)), (t) => t * 0.2); const n = lo ? 6 : 9;
    for (let i = 0; i < n; i++) { const q = i / (n - 1), az = i * 2.39996 + 0.4, c = mix(rgb(0xa6d25c), rgb(0x56983f), sat(q * 1.3)); f.frond([0.1, 1.5 + (1 - q) * 0.3, 0], az, lerp(1.35, 0.55, Math.pow(q, 0.7)) + r.range(-0.1, 0.1), r.range(1.9, 2.5) * (i ? 1 : 0.75), 0.36, lerp(1.1, 2.1, q), 'banana', c, mix(c, rgb(0xc3da6c), 0.35), lo ? 4 : 8, r.next(), { fold: 0.3, sway: 0.75 }); } return f;
  },
  monst: (lo) => {
    const f = new Fol(), r = new Rng(111), n = lo ? 7 : 12; for (let i = 0; i < n; i++) { const q = i / n, az = i * 2.39996, o: V = [Math.cos(az), 0, Math.sin(az)], h = lerp(1.15, 0.42, q) * r.range(0.9, 1.1), d = lerp(0.3, 0.85, q), e = add(mul(o, d), [0, h, 0]), s = r.range(0.62, 0.84), c = mix(rgb(0x6fb24e), rgb(0x2f7542), q), hub: V = mul(o, 0.05); if (!lo) f.tube(curve([hub, add(mul(o, d * 0.45), [0, h * 0.75, 0]), e], 3), () => 0.016, 3, S.plain | PLAIN, () => rgb(0x6a9a48), (t) => t * 0.45); f.plate(add(e, o, -0.12), norm(add(o, [0, lerp(-0.1, -0.55, q), 0])), norm(add([0, 1, 0], o, 0.3)), s, s * 0.47, i % 3 === 2 ? 'ear' : 'monstera', c, r.next(), 0.6, hub); } return f;
  },
  creeper: (lo) => { // leafy mat that hugs a slope: lies in the plane y = 0 and runs downhill along +z
    const f = new Fol(), r = new Rng(121), deep = rgb(0x21503a), tip = rgb(0x6c9452), n = lo ? 10 : 26; for (let i = 0; i < n; i++) { const a = r.range(0, TAU), d = Math.sqrt(r.next()), z = Math.sin(a) * d * 1.7, x = Math.cos(a) * d * (1.15 - z * 0.2), w = norm([r.range(-0.5, 0.5), 1, r.range(-0.5, 0.5)]), ax = norm(cross([0, 0, 1], w)), yy = cross(w, ax), ro = r.range(0, TAU), s = (lo ? 0.62 : 0.4) * r.range(0.8, 1.2), k = r.next(); f.card([x, 0.14 + 0.2 * (1 - d), z], mul(add(mul(ax, Math.cos(ro)), yy, Math.sin(ro)), s), mul(add(mul(ax, -Math.sin(ro)), yy, Math.cos(ro)), s), i % 2 ? 'leafA' : 'bush', (v) => add([x * 0.35, 1, z * 0.2], v, 0.6), r.next(), () => mix(deep, tip, 0.25 + k * 0.55), 0.15); }
    const c0 = rgb(0x3f7f3c), c1 = rgb(0x7fb24c); for (let i = 0; i < (lo ? 3 : 6); i++) f.frond([r.range(-0.8, 0.8), 0.14, 0.6 + r.range(0, 0.6)], Math.PI / 2 + r.range(-0.5, 0.5), 0.1, r.range(1, 1.9), 0.16, 0.25, 'vine', c0, c1, 3, r.next(), { fold: 0, sway: 0.2 }); return f;
  },
  log: (lo) => {
    const f = new Fol(), moss = rgb(0x6f9a48), b = bark(0x86695a, 0x6b5448), n = lo ? 4 : 9; const pts = curve([[-1.9, 0.2, 0.05], [-0.6, 0.27, -0.06], [0.7, 0.24, 0.02], [1.8, 0.16, 0.16]], n); f.tube(pts, (t, a) => 0.34 - t * 0.09 + 0.035 * Math.sin(a * 3 + t * 7), lo ? 7 : 12, S.bark | PLAIN, (t, a, ny) => mix(b(0.6, a), moss, smooth(-0.1, 0.8, ny) * (0.55 + 0.4 * Math.sin(t * 13))), undefined, true);
    limb(f, [0.5, 0.35, 0], [0.95, 0.95, -0.45], 0.1, 0.045, b, lo, 0); if (!lo) { const r = new Rng(131); for (let i = 0; i < 7; i++) mush(f, [r.range(-1.3, 1.2), 0.42 + r.range(0, 0.08), r.range(-0.2, 0.2)], r.range(0.05, 0.1), i % 2 ? 0xe7b27a : 0xd98a5c, r); for (let i = 0; i < 5; i++) f.frond([-1.2 + i * 0.5, 0.1, 0.3], 1.5 + r.range(-0.6, 0.6), 0.9, 0.5, 0.12, 1.6, 'fern', rgb(0x4f8f42), rgb(0xa4cf62), 4, r.next(), { fold: 0.2, sway: 0.3 }); } return f;
  },
  drift: (lo) => { const f = new Fol(), c = rgb(0xdccdb2), d = rgb(0xa8977e), col = (t: number, a: number): V => mul(mix(d, c, 0.5 + 0.5 * Math.sin(a * 2 + t * 4)), 1), sg = lo ? 5 : 8; f.tube(curve([[-1.3, 0.05, 0.1], [-0.5, 0.17, -0.1], [0.4, 0.13, 0.05], [1.35, 0.38, 0.3]], lo ? 4 : 9), (t, a) => (0.15 - t * 0.1) * (1 + 0.12 * Math.sin(a * 3 + t * 9)), sg, S.wood | PLAIN, col, undefined, true); f.tube(curve([[-0.3, 0.17, -0.05], [-0.05, 0.3, -0.5], [0.35, 0.5, -0.8]], lo ? 2 : 5), (t) => 0.085 - t * 0.065, sg - 2, S.wood | PLAIN, col); f.tube(curve([[0.5, 0.13, 0.05], [0.8, 0.1, 0.5], [0.85, 0.24, 0.85]], lo ? 2 : 4), (t) => 0.065 - t * 0.05, sg - 2, S.wood | PLAIN, col); return f; },
  mush: () => { const f = new Fol(), r = new Rng(141); for (const [x, z, s, c] of [[0, 0, 0.17, 0xe08a5e], [0.24, 0.1, 0.12, 0xe9a86e], [-0.15, 0.2, 0.1, 0xd9785a], [-0.22, -0.12, 0.13, 0xeab27c], [0.1, -0.24, 0.075, 0xe08a5e]] as const) mush(f, [x, 0, z], s, c, r); return f; },
  shells: () => {
    const f = new Fol(), K = S.coral | PLAIN, star = rgb(0xee8a5a), star2 = rgb(0xf8b98a); // a starfish, a fan shell and a spiral shell in the sand
    const ring: number[] = [], mid = f.vert([0, 0.055, 0], [0, 0, 0], K, [0, 1, 0], 0, star2, 0, 0, 0); for (let i = 0; i <= 20; i++) { const a = (i / 20) * TAU, k = i % 4, R = k === 0 ? 0.2 : k === 2 ? 0.065 : 0.105; ring.push(f.vert([Math.cos(a) * R, 0.004, Math.sin(a) * R], [0, 0, 0], K, [Math.cos(a), 0.9, Math.sin(a)], 0, k === 0 ? star : mix(star, star2, 0.4), 0, Math.cos(a) * R * 2, Math.sin(a) * R * 2)); if (i) f.face(mid, ring[i], ring[i - 1]); }
    const fan = rgb(0xf6d8c4), rib = rgb(0xe2a890), hub = f.vert([0.5, 0.015, 0.02], [0, 0, 0], K, [0, 1, 0], 0, rib, 0, 0, 0); let pv = -1; for (let i = 0; i <= 12; i++) { const a = -1.25 + (i / 12) * 2.5, k = i % 2, v = f.vert([0.5 + Math.cos(a) * 0.13, k ? 0.028 : 0.05, 0.02 + Math.sin(a) * 0.13], [0, 0, 0], K, [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4 + (k ? 0.3 : -0.3)], 0, k ? rib : fan, 0, i * 0.1, 0.2); if (pv >= 0) f.face(hub, v, pv); pv = v; }
    const sp: V[] = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * 9, R = 0.055 * (1 - t); sp.push([-0.34 + t * 0.15, 0.045 + Math.cos(a) * R * 0.5, 0.3 + Math.sin(a) * R]); } f.tube(sp, (t) => 0.052 * (1 - t) + 0.006, 7, K, (t) => mix(rgb(0xf4dcc0), rgb(0xc98a68), 0.5 + 0.5 * Math.sin(t * 26))); return f;
  },
  stump: () => { const f = new Fol(), b = bark(0x8a6c58, 0x6a5346), r = new Rng(151); f.tube([[0, -0.4, 0], [0, 0.1, 0], [0.02, 0.56, 0]], (t, a) => 0.42 + 0.2 * (1 - t) * (1 - t) + 0.03 * Math.sin(a * 5), 12, S.bark | PLAIN, b, undefined, true); roots(f, 5, 0.45, 0.95, 0.3, 0.13, b, 152, false); mush(f, [0.3, 0.55, 0.12], 0.08, 0xe7b27a, r); mush(f, [0.42, 0.3, -0.16], 0.07, 0xd98a5c, r); return f; },
  crate: () => {
    const g = new GB(); g.mat('wood').color(0xb58a5a); const s = 0.84; for (const [ry, rx] of [[0, 0], [Math.PI / 2, 0], [Math.PI, 0], [-Math.PI / 2, 0], [0, -Math.PI / 2], [0, Math.PI / 2]]) { g.push(0, 0.46, 0, ry, rx); g.color(0xb88d5c); for (let i = 0; i < 4; i++) g.box(0, -0.315 + i * 0.21, s / 2 - 0.02, 0.8, 0.195, 0.05); g.color(0x94693f); for (const q of [-1, 1]) { g.box(q * 0.375, 0, s / 2 + 0.015, 0.105, 0.86, 0.05); g.box(0, q * 0.375, s / 2 + 0.012, 0.66, 0.1, 0.045); } g.push(0, 0, s / 2 + 0.006, 0, 0, 0.78).box(0, 0, 0, 0.1, 0.86, 0.035).pop(); g.pop(); } g.mat('metal').color(0x6d6a70); for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [0.08, 0.84]) g.box(a * 0.415, c, b * 0.415, 0.12, 0.12, 0.12); return new Fol().from(g);
  },
  barrel: () => {
    const g = new GB(), P: [number, number][] = [[0.3, 0], [0.345, 0.02], [0.4, 0.2], [0.432, 0.38], [0.44, 0.52], [0.432, 0.66], [0.4, 0.84], [0.345, 1.02], [0.31, 1.04], [0.3, 0.99], [0, 0.985]]; g.mat('wood'); for (let i = 0; i < 14; i++) { g.color(i % 3 === 0 ? 0xa06d42 : i % 3 === 1 ? 0xaf7c4d : 0x95643c); const a = (i / 14) * TAU, b = ((i + 0.94) / 14) * TAU, q = (r: number, y: number, t: number): V => [Math.cos(t) * r, y, -Math.sin(t) * r]; for (let j = 0; j < P.length - 2; j++) g.quad(q(P[j][0], P[j][1], a), q(P[j][0], P[j][1], b), q(P[j + 1][0], P[j + 1][1], b), q(P[j + 1][0], P[j + 1][1], a), j > 6 ? 1.1 : 0.9 + 0.02 * j); } g.color(0x8a5f3a); for (let i = -2; i <= 2; i++) g.box(0, 0.975, i * 0.125, 0.62 - Math.abs(i) * 0.1, 0.02, 0.118); g.mat('metal').color(0x77747c); for (const [y, r] of [[0.16, 0.392], [0.36, 0.43], [0.68, 0.43], [0.88, 0.392]]) g.lathe([[r - 0.01, y - 0.035], [r + 0.014, y - 0.03], [r + 0.014, y + 0.03], [r - 0.01, y + 0.035]], 16); return new Fol().from(g, 40);
  },
  post: () => { const f = new Fol(), c = bark(0x94714f, 0x6b5240); f.tube([[0, -3, 0], [0, 0, 0], [0, 1.1, 0]], (t, a) => 0.17 - t * 0.02 + 0.01 * Math.sin(a * 4), 9, S.wood | PLAIN, c, undefined, true); f.tube([[0, 0.72, 0], [0, 0.78, 0], [0, 0.84, 0], [0, 0.9, 0]], () => 0.185, 9, S.thatch | PLAIN, () => rgb(0xcbb083)); return f; },
  rockS: () => new Fol().boulder([0, 0.12, 0], [0.56, 0.42, 0.48], 2, 3).boulder([0.6, 0.02, 0.22], [0.27, 0.22, 0.3], 1, 4).boulder([-0.35, 0, 0.5], [0.2, 0.16, 0.22], 1, 5),
  rockM: (lo) => new Fol().boulder([0, 0.4, 0], [1.5, 1.3, 1.25], lo ? 2 : 3, 7, !lo).boulder([1.15, 0.05, 0.65], [0.78, 0.68, 0.8], lo ? 1 : 2, 8, !lo).boulder([-1, -0.05, 0.75], [0.5, 0.42, 0.48], lo ? 1 : 2, 9, !lo),
  rockL: (lo) => new Fol().boulder([0, 0.7, 0], [3, 3.5, 2.6], lo ? 2 : 3, 12, !lo).boulder([2.2, -0.2, 1.1], [1.8, 2.2, 1.9], lo ? 2 : 3, 13, !lo).boulder([-1.9, -0.5, -1.1], [1.7, 2, 1.6], lo ? 2 : 3, 14, !lo).boulder([0.6, -0.5, 2.5], [0.9, 1, 0.8], lo ? 1 : 2, 15, !lo),
  pebble: () => { const f = new Fol(), r = new Rng(161); for (let i = 0; i < 6; i++) { const a = i * 2.1 + r.range(-0.4, 0.4), d = Math.sqrt(r.next()) * 0.55, s = r.range(0.045, 0.13); f.boulder([Math.cos(a) * d, s * 0.1, Math.sin(a) * d], [s, s * 0.55, s * 0.8], 1, 170 + i); } return f; },
  // small things that grow between the grass, used by grass.ts
  flowers: () => small([['daisy', 0.085], ['daisy', 0.07], ['daisy', 0.075], ['daisy', 0.06], ['daisy', 0.07]], 181), flowers2: () => small([['star', 0.075], ['star', 0.06], ['hibiscus', 0.085], ['star', 0.065], ['star', 0.055], ['star', 0.06]], 191),
  clover: () => { const f = new Fol(), r = new Rng(201), c0 = rgb(0x668a54), c1 = rgb(0x90ae6a); for (let i = 0; i < 7; i++) { const a = r.range(0, TAU), d = Math.sqrt(r.next()) * 0.38, w = norm([r.range(-0.25, 0.25), 1, r.range(-0.25, 0.25)]), ro = r.range(0, TAU), x = norm(cross([Math.cos(ro), 0, Math.sin(ro)], w)), y = cross(w, x), k = r.next(); f.card([Math.cos(a) * d, 0.07 + r.range(0, 0.06), Math.sin(a) * d], mul(x, 0.24), mul(y, 0.12), 'clover', () => [0, 1, 0], r.next(), () => mix(c0, c1, k), 0.12); } return f; },
};
function roots2(f: Fol, b: (t: number, a: number) => V, lo: boolean) { roots(f, 4, 0.36, 0.85, 0.5, 0.13, b, 42, lo); }
/** A strand that hangs straight down. */
function hang(f: Fol, p: V, L: number, a: number, c0: V, c1: V, r: number) { const t = tileUV('vine'), x: V = [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32]; let pv: number[] = []; for (let i = 0; i <= 3; i++) { const q = i / 3, row = [-1, 1].map((s) => f.vert(p, add(mul(x, s), [Math.sin(a * 3) * 0.3 * q * q, -L * q, Math.cos(a * 3) * 0.3 * q * q]), LEAF, [x[2] * 2, 0.5, -x[0] * 2], r, mix(c0, c1, q), 0.3 + q * 0.5, lerp(t.u0, t.u1, q), s < 0 ? t.v0 : t.v1)); if (i) { f.face(pv[0], row[0], row[1]); f.face(pv[0], row[1], pv[1]); } pv = row; } }
function mush(f: Fol, p: V, s: number, c: number, r: Rng) {
  const K = S.plain | PLAIN, top = mul(rgb(c), 0.86), pale = rgb(0xd9c7ab), h = s * r.range(1.5, 2.1), tilt: V = [r.range(-0.2, 0.2) * h, 0, r.range(-0.2, 0.2) * h], e = add(add(p, tilt), [0, h, 0]); f.tube([add(p, [0, -0.05, 0]), add(add(p, mul(tilt, 0.3)), [0, h * 0.5, 0]), e], (t) => s * (0.3 - 0.1 * t), 6, K, () => pale);
  const prof: [number, number, V, V][] = [[0.2, -0.02, [0, -1, 0], pale], [0.98, -0.1, [0, -1, 0], mul(pale, 0.8)], [1, 0, [1, 0.1, 0], mul(top, 0.9)], [0.86, 0.34, [0.8, 0.7, 0], top], [0.5, 0.58, [0.4, 1, 0], mix(top, pale, 0.15)], [0, 0.66, [0, 1, 0], mix(top, pale, 0.35)]]; let pv: number[] = [];
  for (const [rr, y, n, col] of prof) { const row: number[] = []; for (let k = 0; k <= 12; k++) { const a = (k / 12) * TAU; row.push(f.vert(add(e, [Math.cos(a) * rr * s, y * s, Math.sin(a) * rr * s]), [0, 0, 0], K, [Math.cos(a) * n[0], n[1], Math.sin(a) * n[0]], 0, col, 0, k * 0.1, y)); } if (pv.length) for (let k = 0; k < 12; k++) { f.face(pv[k], row[k], pv[k + 1]); f.face(pv[k + 1], row[k], row[k + 1]); } pv = row; }
}
/** A few flowers on thin stalks with some leaves at the foot. */
function small(L: [Tile, number][], seed: number) {
  const f = new Fol(), r = new Rng(seed), g0 = rgb(0x4f8a3e), g1 = rgb(0x7fb552), t2 = tileUV('banana');
  L.forEach(([t, s], i) => {
    const a = i * 2.4 + r.range(-0.4, 0.4), d = 0.08 + Math.sqrt(i / L.length) * 0.34, x = Math.cos(a) * d, z = Math.sin(a) * d, h = r.range(0.26, 0.46), top: V = [x * 1.25, h, z * 1.25], w = norm([Math.cos(a) * 0.55 + r.range(-0.3, 0.3), 1, Math.sin(a) * 0.55 + r.range(-0.3, 0.3)]), X = norm(cross([0, 0.01, 1], w)), Y = cross(w, X);
    const stalk = (sx: number, sz: number) => { const q = [[x - sx, -0.03, z - sz, 0], [x + sx, -0.03, z + sz, 0], [top[0], top[1], top[2], 1]].map(([px, py, pz, k]) => f.vert([px, py, pz], [0, 0, 0], S.plain | PLAIN, [x, 0.8, z], 0, mix(g0, g1, k), k * 0.5, 0, 0)); f.face(q[0], q[1], q[2]); }; stalk(0.011, 0); stalk(0, 0.011);
    f.card(add(top, w, 0.008), mul(X, s), mul(Y, s), t, () => w, r.next(), () => [1, 1, 1], 0.5, LEAF | PLAIN);
    for (const q of [0, 1]) { const b = a + 2 + q * 2.6, c = Math.cos(b), e = Math.sin(b), v = (o: number, y: number, k: number, u: number) => f.vert([x, 0, z], [c * o - e * k, y, e * o + c * k], LEAF | PLAIN, [c * 0.3, 1, e * 0.3], r.next(), mix(g0, g1, u), u * 0.2, lerp(t2.u0, t2.u1, u), k < 0 ? t2.v0 : t2.v1), A = v(0, 0, -0.05, 0), B = v(0, 0, 0.05, 0), C = v(0.13, 0.13, 0.05, 1), D = v(0.13, 0.13, -0.05, 1); f.face(A, B, C); f.face(A, C, D); }
  }); return f;
}
export const FLORA = G;
