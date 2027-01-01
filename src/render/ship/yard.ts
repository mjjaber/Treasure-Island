import * as THREE from 'three';
import { Forge, Shape, V } from './forge';
import { Form } from './form';
import type { Yard } from './kit';
import { ends, hull } from './hull';
import { decks, gear, spar } from './deck';
import { movers } from './movers';
import { flags, garland, jibs, lean, rigging, sail } from './rig';
import { holdShell, holdThings } from './hold';
import { ShipKind, SHIPS } from '../../world/shipspec';
import type { Paint } from '../shipModel';

/** A ship of one kind and make without its colours: outer planking, fixed parts, ropes, moving parts, things in the hold. */
export interface Plan { h: Shape; g: Shape; r: Shape; m: Shape; i: Shape; }
export const PARTS = ['h', 'g', 'r', 'm', 'i'] as const;
interface Job { steps: (() => void)[]; plan?: Plan; y: Yard; }
const jobs = new Map<string, Job>();
export const planKey = (kind: ShipKind, prow: number, ghost: boolean, rich: boolean) => `${kind}${ghost ? 9 : prow}${rich ? 'r' : 'l'}`;

/** Ships are built in steps, so that one appearing on the horizon never costs a long frame. */
function job(kind: ShipKind, prow: number, ghost: boolean, rich: boolean): Job {
  const key = planKey(kind, prow, ghost, rich); let j = jobs.get(key); if (j) return j; const s = SHIPS[kind], F = new Form(s), y: Yard = { F, s, rich, ghost, prow, g: new Forge(), h: new Forge(), r: new Forge(1), m: new Forge(2), i: new Forge() }; for (const f of [y.g, y.h, y.r, y.m, y.i]) f.drowned = ghost; if (!rich) for (const k of PARTS) y[k].coarse = true;
  const n: Job = { y, steps: [] }; j = n; jobs.set(key, n); n.steps = [() => hull(y), () => ends(y), () => rigging(y), () => { decks(y); spar(y); y.g.mark(); gear(y); }, () => { movers(y); if (!ghost) garland(y); }, () => holdShell(y), () => holdThings(y), () => { n.plan = { h: y.h.done(), g: y.g.done(), r: y.r.done(), m: y.m.done(), i: y.i.done() }; }]; return n;
}
const waiting: Job[] = []; let busy = false;
const soon = (f: () => void) => { const w = window as unknown as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => void }; if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 120 }); else setTimeout(f, 30); };
const work = () => { const j = waiting[0]; if (!j) { busy = false; return; } j.steps.shift()?.(); if (!j.steps.length) waiting.shift(); soon(work); };
/** The plan if it is ready; otherwise it is made bit by bit in idle moments (or at once with `now`). */
export function plan(kind: ShipKind, prow: number, ghost: boolean, rich: boolean, now = false): Plan | undefined {
  const j = job(kind, prow, ghost, rich); if (j.plan) return j.plan; if (now) { while (j.steps.length) j.steps.shift()!(); return j.plan; }
  if (!waiting.includes(j)) waiting.push(j); if (!busy) { busy = true; soon(work); } return undefined;
}

/** Weathered, drained colours for ships that should no longer be afloat. */
const GHOSTLY = (c: V): V => { const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return [l * 0.62 + c[0] * 0.2, l * 0.74 + c[1] * 0.2, l * 0.68 + c[2] * 0.2]; };
const slots = (p: Paint, ghost: boolean) => [0, p.hull, p.trim, p.deck, p.glow, ghost ? 0x6f9a86 : 0xbf8c38];

interface Kept { n: number; g: THREE.BufferGeometry[]; }
const kept = new Map<string, Kept>();
/** Shared geometry counted by use. Colours are thrown away with the last user; the shapes themselves stay. */
export function borrow(key: string, make: () => THREE.BufferGeometry[]): THREE.BufferGeometry[] { let k = kept.get(key); if (!k) kept.set(key, (k = { n: 0, g: make() })); k.n++; return k.g; }
export function giveBack(key: string) {
  const k = kept.get(key); if (!k || --k.n > 0) return; kept.delete(key); for (const g of k.g) { const keep = Object.keys(g.attributes).filter((a) => a !== 'color'); for (const a of keep) g.deleteAttribute(a); g.setIndex(null); g.dispose(); }
}
export const paintKey = (p: Paint) => [p.hull, p.trim, p.deck, p.glow].join();
/** The same mesh without the small things on deck, for ships far away. */
export const farOf = (g: THREE.BufferGeometry, tris: number) => { const q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setDrawRange(0, tris * 3); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; return q; };
export const coloured = (pl: Plan, p: Paint, ghost: boolean) => { const all = PARTS.map((k) => pl[k].paint(slots(p, ghost), ghost ? GHOSTLY : undefined)); return [...all, farOf(all[1], pl.g.far), farOf(all[3], pl.m.far)]; };

/** Flags take the livelier sail colour, or coral red if the sails are plain. */
const flagCol = (p: Paint) => { const sat = (h: number) => { const r = (h >> 16) & 255, g = (h >> 8) & 255, b = h & 255; return (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b, 1); }; const a = sat(p.sailA), b = sat(p.sailB); return Math.max(a, b) < 0.45 ? 0xd9523a : a > b ? p.sailA : p.sailB; };
export const sailKey = (kind: ShipKind, p: Paint, rich: boolean, ghost: boolean) => `s${kind}${p.sailA},${p.sailB},${p.pattern}${rich}${ghost}${p.hull},${p.trim}`;
/** Sails of every mast, then the headsails, then the flags. */
export function canvas(kind: ShipKind, p: Paint, rich: boolean, ghost: boolean): THREE.BufferGeometry[] {
  const s = SHIPS[kind], F = new Form(s), y = { F, s, rich, ghost } as Yard, c = slots(p, ghost), flag = ghost ? 0x3c4f4b : flagCol(p), out: THREE.BufferGeometry[] = [];
  for (const [i, m] of s.masts.entries()) { const z = Math.min(s.zq + 0.6, m.z + 5), q = F.inner(z, F.rail(z)), to: V = [q.x, F.rail(z) + 0.05, z - (m.z - 0.32)]; out.push(sail(m, p, rich, to, ghost, lean(s, i)).paint(c)); }
  out.push(jibs(y, p).paint(c), flags(s, rich, (m) => m.top + 1.15, flag, ghost ? 0x6c8a80 : 0xe8b04c).paint(c)); return out;
}
