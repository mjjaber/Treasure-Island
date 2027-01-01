import * as THREE from 'three';
import { Forge, Shape, V } from './forge';
import { Form } from './form';
import type { Yard } from './kit';
import { ends, hull } from './hull';
import { decks, gear, spar } from './deck';
import { hangings, machines } from './movers';
import { garland, jibs, lean, rigging, sail } from './rig';
import { cabin, dusk, holdShell, holdThings } from './hold';
import { clutter, mended, wares } from './clutter';
import { below } from './below';
import { trophies } from './trophies';
import { colours } from './flag';
import { dice, Luck, steps } from './luck';
import { ShipKind, SHIPS } from '../../world/shipspec';
import type { Paint } from '../shipModel';

/**
 * A ship of one make without its colours: outer planking, fixed parts, ropes, moving parts, things in the hold.
 * `cut` says where groups end, in triangles, so that only what can be seen is drawn:
 * g = inside of the hold | hull, decks, masts, trophies | deck gear | clutter; m = deep below | under the hatch | what shows from afar | the rest; i = deep below | cabin | what shows through the hatch | what hangs outside (in the light version that is part of g).
 */
export interface Plan { h: Shape; g: Shape; r: Shape; m: Shape; i: Shape; cut: { g: number[]; m: number[]; i: number[] }; }
export const PARTS = ['h', 'g', 'r', 'm', 'i'] as const;
/** What to build. Ships of the same make share their shapes. */
export interface Make { kind: ShipKind; prow: number; ghost: boolean; luck: Luck; }
/** Work done in steps in idle moments, so that a ship appearing on the horizon never costs a long frame. */
interface Job<T> { steps: (() => void)[]; out?: T; /** how many ships use it */ n: number; }
type Store<T> = Map<string, Job<T>>;
const waiting: Job<unknown>[] = []; let busy = false;
const soon = (f: () => void) => { const w = window as unknown as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => void }; if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 120 }); else setTimeout(f, 30); };
const work = () => { const j = waiting[0]; if (!j) { busy = false; return; } j.steps.shift()?.(); if (!j.steps.length) waiting.shift(); soon(work); };
/** The result if it is ready; otherwise it is made bit by bit (or at once with `now`). */
function get<T>(store: Store<T>, key: string, start: () => Job<T>, now: boolean): T | undefined {
  let j = store.get(key); if (!j) store.set(key, (j = start())); if (!j.steps.length) return j.out; if (now) { while (j.steps.length) j.steps.shift()!(); return j.out; }
  if (!waiting.includes(j)) waiting.push(j); if (!busy) { busy = true; soon(work); } return undefined;
}
/** Forget what no ship uses any more, all but the newest few. */
function tidy<T>(store: Store<T>, keep: number, drop?: (t: T) => void) { const idle = [...store].filter(([, j]) => j.n <= 0 && !j.steps.length); for (const [k, j] of idle.slice(0, Math.max(0, idle.length - keep))) { store.delete(k); if (j.out && drop) drop(j.out); } }

const plans: Store<Plan> = new Map(), planKey = (q: Make, rich: boolean) => `${q.kind}${q.ghost ? 9 : q.prow}${rich ? 'r' : 'l'}${q.luck.n}.${steps(q.luck.feats).join('.')}`;
/** The steps of building one ship. */
export function draw(q: Make, rich: boolean): Job<Plan> {
  const s = SHIPS[q.kind], y: Yard = { F: new Form(s), s, rich, ghost: q.ghost, prow: q.prow, seed: q.luck.seed, feats: steps(q.luck.feats), side: q.luck.n % 2 ? 1 : -1, roll: (k) => dice(q.luck.n * 97 + k), g: new Forge(), h: new Forge(), r: new Forge(1), m: new Forge(2), i: new Forge(), o: null as never }; y.o = rich ? y.i : y.g; for (const k of PARTS) y[k].drowned = q.ghost; if (!rich) for (const k of PARTS) y[k].coarse = true;
  const j: Job<Plan> = { steps: [], n: 0 }, out = { cut: { g: [], m: [], i: [] } } as unknown as Plan, add = (f: () => void, ...ends: ('g' | 'm' | 'i')[]) => j.steps.push(() => { f(); for (const k of ends) out.cut[k].push(y[k].ni / 3); }), all = (L: (() => void)[], ...ends: ('g' | 'm' | 'i')[]) => L.forEach((f, i) => add(f, ...(i === L.length - 1 ? ends : [])));
  add(() => holdShell(y), 'g'); all(below(y), 'i', 'm'); add(() => cabin(y), 'i'); add(() => holdThings(y)); add(() => dusk(y), 'i', 'm');
  add(() => hull(y, 1)); add(() => hull(y, -1)); add(() => ends(y)); add(() => rigging(y)); add(() => { decks(y); spar(y); }); add(() => { hangings(y); if (!q.ghost) garland(y); }); add(() => trophies(y)); add(() => mended(y)); add(() => wares(y), 'g', 'm');
  add(() => gear(y), 'g'); add(() => machines(y)); all(clutter(y), 'g', 'm');
  for (const k of PARTS) add(() => { out[k] = y[k].done(); }); add(() => { j.out = out; }); return j;
}
export const plan = (q: Make, rich: boolean, now = false) => get(plans, planKey(q, rich), () => draw(q, rich), now);

/** Weathered, drained colours for ships that should no longer be afloat. */
const GHOSTLY = (c: V): V => { const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return [l * 0.62 + c[0] * 0.2, l * 0.74 + c[1] * 0.2, l * 0.68 + c[2] * 0.2]; };
const slots = (p: Paint, ghost: boolean) => [0, p.hull, p.trim, p.deck, p.glow, ghost ? 0x6f9a86 : 0xbf8c38];

const painted: Store<THREE.BufferGeometry[]> = new Map(), sewn: Store<THREE.BufferGeometry[]> = new Map();
/** A second look at the same mesh, of which another part can be drawn. */
export function glance(g: THREE.BufferGeometry) { const q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; return q; }
/** Let go of a mesh but leave the data it shares with others on the graphics card. */
export function unhand(g: THREE.BufferGeometry, own: string[] = []) { for (const a of Object.keys(g.attributes)) if (!own.includes(a)) g.deleteAttribute(a); g.setIndex(null); g.dispose(); }
/** What a ship takes from the yard: her parts in her colours, and her sails. */
export interface Fit { plan: Plan; parts: THREE.BufferGeometry[]; canvas: THREE.BufferGeometry[]; release(): void; }
/** Everything for one version of a ship, or nothing while it is still being made. */
export function fit(q: Make, p: Paint, rich: boolean, now: boolean): Fit | undefined {
  const k0 = planKey(q, rich), pl = plan(q, rich, now); if (!pl) return; const k1 = `${k0},${p.hull},${p.trim},${p.deck},${p.glow}`, k2 = `${q.kind}${p.sailA},${p.sailB},${p.pattern}${rich}${q.ghost}${q.luck.n}`;
  const A = get(painted, k1, () => { const out: THREE.BufferGeometry[] = [], j: Job<THREE.BufferGeometry[]> = { steps: [], n: 0 }; j.steps = PARTS.map((k, i) => () => { out.push(pl[k].paint(slots(p, q.ghost), q.ghost ? GHOSTLY : undefined)); if (i === 4) j.out = out; }); return j; }, now), C = get(sewn, k2, () => sew(q, p, rich), now); if (!A || !C) return;
  const held = [plans.get(k0)!, painted.get(k1)!, sewn.get(k2)!]; for (const j of held) j.n++; return { plan: pl, parts: A, canvas: C, release() { for (const j of held) j.n--; tidy(painted, 2, (L) => L.forEach((g) => unhand(g, ['color']))); tidy(sewn, 2, (L) => L.forEach((g) => g.dispose())); tidy(plans, 4); } };
}
/** Sails of every mast, then the headsails, then the flags. */
function sew(q: Make, p: Paint, rich: boolean): Job<THREE.BufferGeometry[]> {
  const s = SHIPS[q.kind], F = new Form(s), y = { F, s, rich, ghost: q.ghost, seed: q.luck.seed } as Yard, c = slots(p, q.ghost), out: THREE.BufferGeometry[] = [], j: Job<THREE.BufferGeometry[]> = { steps: [], n: 0 };
  for (const [i, m] of s.masts.entries()) j.steps.push(() => { const z = Math.min(s.zq + 0.6, m.z + 5), e = F.inner(z, F.rail(z)), to: V = [e.x, F.rail(z) + 0.05, z - (m.z - 0.32)]; out.push(sail(m, p, rich, to, q.ghost, lean(s, i)).paint(c)); });
  j.steps.push(() => { out.push(jibs(y, p).paint(c), colours(y, p).paint(c)); j.out = out; }); return j;
}
