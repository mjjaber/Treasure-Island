import * as THREE from 'three';
import { clamp, TAU } from '../../../core/math';
import { Rng } from '../../../core/rng';
import type { Island } from '../../../world/world';
import { At, Kind, Pieces, putOn, seedOf } from '../../../world/isles/stuff';
import { Fol } from '../../flora';
import { pack } from '../../florashade';
import { M } from '../../materials';
import { Sculpt, V3 } from '../../sculpt';
import type { Kit } from '../kit';
import { crystal, fire } from './fire';
import { cloth, ivy, tuft, vines } from './green';
import { junk } from './junk';
import { life, lifeMat } from './life';
import { column, floor, gate, stairs, wall } from './mason';
import { MAT } from './mats';
import { dress, join, lin, Skin, tag } from './mesh';
import { bell, dial, door, lever, moverMat, plaque, press, rigOf } from './move';
import { rockGeo } from './rock';
import { fall, geyser, lava, pool, steam, stream } from './water';
import { bridge, deck, ladder, walk } from './wood';
export { lively } from './move';
export { Skin, brick, hexa, vary } from './mesh';
export { sign } from './mason';
export { leafCard } from './green';
export { plank, post, lash } from './wood';
export { burn } from './fire';
export { skull } from './junk';

type Bag = 'base' | 'rock' | 'hung' | 'water' | 'fall' | 'lava' | 'spill' | 'glass' | 'life';
type Draw = { [K in Kind]: (s: Stuff, p: Pieces[K]) => void | Generator<unknown, void> };
/** What each kind of mote looks like if nothing else is said: how many per cubic metre of a small box, size, colour, strength. */
const MOTES: Record<Pieces['motes']['k'], [number, number, number, number]> = { dust: [26, 0.012, 0xfff0d0, 0.5], spores: [22, 0.022, 0x9fe8b0, 0.8], fireflies: [16, 0.045, 0xd8ff70, 1], moths: [6, 0.075, 0xe8dcc0, 1], embers: [20, 0.014, 0xff8a30, 1], drips: [7, 0.02, 0xbfe4ea, 0.6], glints: [14, 0.06, 0xe8f8ff, 0.7], ash: [26, 0.016, 0xb8b0ac, 0.8] };
const quads = (n: number, f: (i: number) => Record<string, number[]>) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A: Record<string, number[]> = {}; for (let i = 0; i < n; i++) for (const [k, v] of Object.entries(f(i))) (A[k] ??= []).push(...v); for (const k in A) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(A[k]), A[k].length / n)); g.instanceCount = n; return g; };
/** Drawn from the sea; not drawn any more once the near version stands there. */
const nearOf = new WeakMap<Island, Kit>();
const hidden = (i: Island) => { const k = nearOf.get(i); return !!k && !!k.group.parent && k.group.visible; };

/**
 * Draws the building blocks of the island kit. Everything of one material becomes one mesh, however many pieces there are, so an island that uses the
 * whole kit needs about 15 draws. Use it in `near`:
 *   *near(k) { const s = new Stuff(k); yield* s.all(); s.draw('junk', { k: 'boat', x, z }); yield* s.done(); }, live: lively
 */
export class Stuff {
  readonly tier: number; /** share of corners for Sculpt */ readonly q: number; /** the island's own stone and greens */ readonly stone: number; readonly green: number; readonly green2: number;
  /** leaves: cards, fronds and blades in world metres from the middle of the island go through `leafCard` and `tuft` */ readonly leaves: Fol; private bags = new Map<Bag, THREE.BufferGeometry[]>(); private P: number[][] = []; private F: number[][] = []; private O: number[][] = []; private B: number[][] = []; private far = false;
  /** Work to spread over the next frames: `all` and `done` do one of these at a time. */ readonly later: (() => void)[] = [];
  constructor(readonly k: Kit) { this.tier = k.tier; this.q = k.tier > 1 ? 1 : k.tier ? 0.7 : 0.5; this.stone = k.isl.pal.rock; this.green = k.isl.pal.grass; this.green2 = k.isl.pal.grass2; this.leaves = new Fol(); }
  ground = (x: number, z: number) => this.k.isl.height(x, z);

  /** Everything that was `put` on the world side. In `far` give 'far': only pieces marked `far`, in their simplest form. */
  *all(which: 'near' | 'far' = 'near'): Generator<unknown, void> { this.far = which === 'far'; for (const { k, p } of putOn(this.k.isl).put) { if (this.far && !(p as At).far) continue; const w = this.draw(k, p as never); if (w) yield* w; yield; while (this.later.length) { this.later.shift()!(); yield; } } }
  /** Draw one piece. Use it directly for decoration that needs no collision, light or sound; `rock` is a generator: `yield* s.draw('rock', ...)`. */
  draw<K extends Kind>(k: K, p: Pieces[K]): void | Generator<unknown, void> { const a = p as At; if (a.y === undefined && a.x !== undefined && !('path' in p && p.path)) a.y = this.ground(a.x, a.z); return (DRAW[k] as (s: Stuff, p: Pieces[K]) => void | Generator<unknown, void>)(this, p); }
  /** Make the meshes. Call it once, at the end. */
  *done(): Generator<unknown, void> {
    while (this.later.length) { this.later.shift()!(); yield; }
    const k = this.k, show = (g: THREE.BufferGeometry, m: THREE.Material, order = 0, shadow = true, cull = true) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = order; o.frustumCulled = cull; if (this.far) o.onBeforeRender = () => { const h = hidden(k.isl); if ((g.drawRange.count === 0) !== h) g.setDrawRange(0, h ? 0 : Infinity); }; return k.add(o, shadow); };
    const S: Record<Bag, [() => THREE.Material, number, boolean]> = { base: [() => M.base, 0, true], rock: [MAT.rock, 0, true], hung: [MAT.hung, 0, true], glass: [MAT.glass, 0, true], life: [lifeMat, 0, false], lava: [MAT.lava, 0, false], water: [MAT.water, 6, false], spill: [MAT.spill, 6, false], fall: [MAT.fall, 7, false] };
    for (const [n, L] of this.bags) { const [m, o, sh] = S[n]; show(join(L), m(), o, sh, n !== 'life'); yield; }
    if (this.leaves.tris) { const g = this.leaves.build(); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, pack(1, 1, 1), pack(1, 1, 1)]), 4)); g.instanceCount = 1; show(g, MAT.leaf(), 0, this.tier > 1, false); yield; }
    const r = rigOf(k); if (r.geos.length) { const q = moverMat(k.isl); r.uB = q.uB; r.uGl = q.uGl; show(join(r.geos), q.m, 0, true, false); r.geos = []; }
    if (this.P.length) show(quads(this.P.length, (i) => ({ iA: this.P[i].slice(0, 4), iB: this.P[i].slice(4, 8), iC: this.P[i].slice(8, 12), iD: this.P[i].slice(12, 16) })), MAT.puff(), 8, false, false); if (this.F.length) show(quads(this.F.length, (i) => ({ iA: this.F[i].slice(0, 4), iB: this.F[i].slice(4, 8), iC: this.F[i].slice(8, 12) })), MAT.flame(), 9, false, false);
    if (this.O.length) show(quads(this.O.length, (i) => ({ iA: this.O[i].slice(0, 4), iB: this.O[i].slice(4, 8), iS: this.O[i].slice(8, 12), iC: this.O[i].slice(12, 16) })), MAT.mote(), 9, false, false); if (this.B.length) show(quads(this.B.length, (i) => ({ iA: this.B[i].slice(0, 4), iB: this.B[i].slice(4, 7), iC: this.B[i].slice(7, 11) })), MAT.beam(), 8, false, false);
    if (!this.far) nearOf.set(k.isl, k); this.bags.clear();
  }

  // ── what the pieces are made with; use them for your own things too, they end up in the same few meshes ──
  /** A finished geometry for one of the kit's materials. */ geo(b: Bag, g: THREE.BufferGeometry) { let L = this.bags.get(b); if (!L) this.bags.set(b, (L = [])); L.push(g); return this; }
  /** Anything made with Sculpt. */ put(g: Sculpt) { return this.geo('base', g.build()); }
  /** Dressed stones (`brick`, `hexa`) or a Sculpt, in the stone material with moss 0..1. */ stones(g: Skin | Sculpt, moss = 0.5) { if (g instanceof Skin && !g.n) return this; return this.geo('rock', dress(g instanceof Skin ? g.build() : g, moss, this.green)); }
  /** A Sculpt that moves in the wind: f(place) gives [metres it may move, phase, flutter, light that shines through]. */ hang(g: Sculpt, f: (x: number, y: number, z: number) => number[]) { return this.geo('hung', tag(g.build(), 'sw', 4, f)); }
  tuft(x: number, y: number, z: number, h: number, R: Rng) { if (this.tier && !this.far) tuft(this, x, y, z, h, R); }
  puff(p: V3, o: { size: number; rise: number; speed: number; seed: number; spread: number; col: number; a: number; drift: number; spout?: V3; /** a column that can be seen from the sea */ far?: boolean }) { if (!this.far || o.far) this.P.push([...p, o.size, o.rise, o.speed, o.seed, o.spread, ...lin(o.col), o.a, ...(o.spout ?? [0, 0, 0]), o.drift]); }
  flame(p: V3, h: number, seed: number, wide: number, kind: number, strength: number, col: number, own: boolean) { this.F.push([...p, h, seed, wide, kind, strength, ((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255, own ? 1 : 0]); }
  motes(p: Pieces['motes']) { if (this.far) return; const R = new Rng(seedOf(p) + 5), [per, size, col, a] = MOTES[p.k], rz = p.rz ?? p.rx, vol = 8 * p.rx * rz * (p.h / 2), n = Math.round((p.n ?? clamp(per * Math.pow(vol, 0.45), 6, 120)) * (this.tier > 1 ? 1 : this.tier ? 0.55 : 0.3)), c = p.col ?? col, k = ['dust', 'spores', 'fireflies', 'moths', 'embers', 'drips', 'glints', 'ash'].indexOf(p.k); for (let i = 0; i < n; i++) this.O.push([p.x, (p.y ?? 0) + p.h / 2, p.z, k, p.rx, p.h / 2, rz, p.size ?? size, R.next(), R.next(), R.next(), R.next(), ((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, a]); }
  beam(p: Pieces['beam']) { if (!this.tier) return; const R = new Rng(seedOf(p)), n = p.n ?? 4, r = p.r ?? p.w, d = p.dir ?? [0, 0, 0]; for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * Math.sqrt(i / n); this.B.push([p.x + Math.cos(a) * q, p.y! + R.range(-0.3, 0.3), p.z + Math.sin(a) * q, p.len * R.range(0.8, 1.1), p.w * R.range(0.5, 1.2), R.next(), p.col ?? 0xfff2d8, ...d, p.dir ? 1 : 0]); } }
  /** Light on the ground around (x, z). */ glowAt(x: number, y: number, z: number, r: number, col: number, k: number) { const g = new Skin(), n = this.tier > 1 ? 18 : 10, W = [0, 0.35, 0.7, 1], id = W.map((w) => Array.from({ length: w ? n : 1 }, (_, i) => { const a = (i / n) * TAU, X = x + Math.cos(a) * r * w, Z = z + Math.sin(a) * r * w; const v = g.v([X, Math.max(this.ground(X, Z), y - 1.2) + 0.05, Z], [0, 1, 0], col, 1); g.x('wa', k * (1 - w) * 1.2, 0.3, 0, 0); return v; })); for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.f(id[0][0], id[1][j], id[1][i]); for (let q = 2; q < 4; q++) g.f(id[q - 1][i], id[q - 1][j], id[q][j], id[q][i]); } this.geo('spill', g.build()); }
  /** A flock of birds to watch over; returns its number. */ flock(p: { x: number; y?: number; z: number; r: number }) { const r = rigOf(this.k); r.birds.push({ x: p.x, y: p.y ?? 0, z: p.z, r: p.r }); return (r.birds.length - 1) % 8; }
  /** Natural rock. */ *rock(p: Pieces['rock']): Generator<unknown, void> { const P = this.k.isl.pal, c = (p.cell ?? 0.45) * (this.far ? 2.6 : [1.75, 1.28, 1, 1][this.tier]); this.geo('rock', yield* rockGeo(this.far ? { ...p, holes: p.holes?.filter((h) => Math.min(h.rx, h.ry) > c) } : p, { rock: p.col ?? P.rock, rock2: p.col2 ?? P.rock2, green: this.green, cell: c, ground: this.ground, plain: this.tier < 2 })); }
}
const DRAW: Draw = { fall, stream, pool, lava, steam, geyser, fire, crystal, rock: (s, p) => s.rock(p), wall, stairs, column, gate, floor, bridge, walk, ladder, deck, vines, ivy, cloth, motes: (s, p) => s.motes(p), beam: (s, p) => s.beam(p), life, junk, plaque, lever, bell, press, dial, door };
