import { box, cyl, Solid } from './world';
import { lerp, sat } from '../core/math';

export type ShipKind = 'cutter' | 'brig';
export type StationType = 'helm' | 'sails' | 'capstan' | 'cannon' | 'harp' | 'balls' | 'planks' | 'food' | 'map' | 'stove';
export interface Station { type: StationType; i: number; x: number; y: number; z: number; yaw: number; r: number; }
export interface ShipSpec {
  kind: ShipKind; label: string; blurb: string; L: number; B: number; deckY: number; holdY: number; qdY: number; zq: number; draft: number; maxV: number; turn: number; hp: number;
  masts: { z: number; h: number; w: number; top: number; bot: number }[]; cannons: { x: number; y: number; z: number; side: 1 | -1 }[]; /** harpoon guns on the bow */ harps: { x: number; y: number; z: number; side: 1 | -1 }[]; wheel: { x: number; y: number; z: number }; capstan: { x: number; y: number; z: number };
  hatch: { x: number; z0: number; z1: number; steps: number }; gateZ: number; solids: Solid[]; stations: Station[]; holes: { x: number; y: number; z: number; side: 1 | -1 }[]; spawn: { x: number; y: number; z: number }; lantern: { x: number; y: number; z: number }; bow: { x: number; y: number; z: number };
}
/** Half beam of the hull at deck level. The ocean shader uses the same curve to keep the sea out of the hold. */
export const halfW = (s: { L: number; B: number }, z: number) => { const u = z / s.L + 0.5, k = Math.max(0, 1 - u / 0.46), a = Math.max(0, (u - 0.6) / 0.4); return (s.B / 2) * (1 - k * k) * (1 - 0.22 * a * a); };
export const railTop = (s: ShipSpec, z: number) => { if (Math.abs(z - s.gateZ) < 0.62) return s.deckY + 0.1; const u = z / s.L + 0.5, k = Math.max(0, 1 - u / 0.46), a = Math.max(0, (u - 0.6) / 0.4); return lerp(s.deckY, s.qdY, sat((z - s.zq + 0.7) / 0.7)) + 0.9 + k * k * k * 1.1 + a * 0.25; };
/** How far from the centre line a person can stand, by height. */
export const inner = (s: ShipSpec, z: number, y: number) => halfW(s, z) * (y < s.deckY - 0.15 && z < s.zq + 99 ? lerp(0.74, 0.94, sat((y - s.holdY) / (s.deckY - s.holdY))) : 1) - 0.36;

function make(p: { kind: ShipKind; label: string; blurb: string; L: number; B: number; deckY: number; holdY: number; qdY: number; zq: number; draft: number; maxV: number; turn: number; hp: number; masts: [number, number, number][]; cannonZ: number[]; gateZ: number; hatchZ1: number; wheelZ: number; capZ: number; nh: number }): ShipSpec {
  const steps = Math.ceil((p.deckY - p.holdY) / 0.33), run = 0.38, hatch = { x: 0.72, z1: p.hatchZ1, z0: p.hatchZ1 - steps * run - 0.25, steps };
  const S: Solid[] = [], st: Station[] = []; const T = 0.16, h2 = p.B / 2;
  const slab = (x0: number, x1: number, z0: number, z1: number, y: number, t = T) => S.push(box((x0 + x1) / 2, (z0 + z1) / 2, y - t, y, (x1 - x0) / 2, (z1 - z0) / 2));
  slab(-h2, h2, -p.L / 2, p.L / 2, p.holdY, 1); // hold floor
  slab(-h2, h2, -p.L / 2, hatch.z0, p.deckY); slab(-h2, -hatch.x, hatch.z0, hatch.z1, p.deckY); slab(hatch.x, h2, hatch.z0, hatch.z1, p.deckY); slab(-h2, h2, hatch.z1, p.zq, p.deckY);
  slab(-h2, h2, p.zq, p.L / 2, p.qdY); S.push(box(0, p.zq + 0.06, p.deckY - 0.1, p.qdY, h2, 0.08));
  for (let i = 0; i < steps; i++) { const top = p.deckY - ((i + 1) * (p.deckY - p.holdY)) / (steps + 0.001), z = hatch.z1 - (i + 0.5) * run; S.push(box(0, z, p.holdY - 0.5, top, hatch.x, run / 2)); }
  const qs = Math.ceil((p.qdY - p.deckY) / 0.34); for (const a of [-1, 1]) for (let i = 0; i < qs - 1; i++) S.push(box(a * 1.9, p.zq - 0.34 * (qs - 1 - i) + 0.17, p.deckY - 0.1, p.deckY + (i + 1) * ((p.qdY - p.deckY) / qs), 0.55, 0.17));
  const masts = p.masts.map(([z, h, w]) => { S.push(cyl(0, z, p.holdY, h, 0.26)); return { z, h, w, top: h - 0.9, bot: p.deckY + 2.5 }; });
  const cannons: ShipSpec['cannons'] = []; for (const z of p.cannonZ) for (const side of [-1, 1] as const) { const x = side * (halfW(p, z) - 0.95); cannons.push({ x, y: p.deckY + 0.62, z, side }); S.push(box(x + side * 0.15, z, p.deckY, p.deckY + 0.75, 0.55, 0.34)); st.push({ type: 'cannon', i: cannons.length - 1, x: x - side * 0.95, y: p.deckY, z, yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2, r: 1.5 }); }
  const harps: ShipSpec['harps'] = []; for (const side of [-1, 1] as const) { const z = p.kind === 'brig' ? -10.75 : -6.95, x = side * (halfW(p, z) - 0.16); harps.push({ x, y: p.deckY + 1.62, z, side }); st.push({ type: 'harp', i: harps.length - 1, x: x - side * 0.78, y: p.deckY, z: z + 0.42, yaw: -side * 0.5, r: 1.15 }); }
  const wheel = { x: 0, y: p.qdY, z: p.wheelZ }; S.push(box(0, p.wheelZ, p.qdY, p.qdY + 1, 0.3, 0.14)); st.push({ type: 'helm', i: 0, x: 0, y: p.qdY, z: p.wheelZ + 0.85, yaw: 0, r: 1.5 });
  const capstan = { x: 0, y: p.deckY, z: p.capZ }; S.push(cyl(0, p.capZ, p.deckY, p.deckY + 0.95, 0.4)); st.push({ type: 'capstan', i: 0, x: 0, y: p.deckY, z: p.capZ, yaw: 0, r: 1.9 });
  masts.forEach((m, i) => st.push({ type: 'sails', i, x: 0, y: p.deckY, z: m.z, yaw: 0, r: 1.55 }));
  const bz = p.zq + 0.4, bw = halfW(p, bz) * 0.76 - 0.45;
  const put = (type: StationType, x: number, z: number) => { S.push(cyl(x, z, p.holdY, p.holdY + 1.02, 0.44)); st.push({ type, i: 0, x, y: p.holdY, z, yaw: 0, r: 1.5 }); };
  put('balls', -bw, bz - 2.6); put('planks', bw, bz - 2.6); put('food', -bw, bz - 1.2); st.push({ type: 'stove', i: 0, x: 0, y: p.deckY, z: -p.L / 2 + 1.02, yaw: 0, r: 1.9 });
  S.push(box(0, p.zq + 2.5, p.holdY, p.holdY + 0.85, 0.95, 0.6)); st.push({ type: 'map', i: 0, x: 0, y: p.holdY, z: p.zq + 1.6, yaw: Math.PI, r: 1.7 });
  const holes: ShipSpec['holes'] = []; for (let i = 0; i < p.nh / 2; i++) for (const side of [-1, 1] as const) { const z = lerp(-p.L * 0.27, p.L * 0.33, i / (p.nh / 2 - 1)) + side * 0.35, y = p.holdY + 0.55 + (i % 2) * 0.5; holes.push({ x: side * (inner({ ...p, masts, cannons } as never, z, y) + 0.3), y, z, side }); }
  return { ...p, masts, cannons, harps, wheel, capstan, hatch, solids: S, stations: st, holes, spawn: { x: 1.2, y: p.deckY, z: p.capZ + 1.9 }, lantern: { x: 0, y: p.qdY + 3.1, z: p.L / 2 - 0.1 }, bow: { x: 0, y: p.deckY, z: -p.L / 2 } };
}
export const SHIPS: Record<ShipKind, ShipSpec> = {
  cutter: make({ kind: 'cutter', label: 'Cutter', blurb: 'Nimble. One mast, four guns. Best for one or two.', L: 18.5, B: 6.4, deckY: 1.5, holdY: -0.75, qdY: 2.7, zq: 4.4, draft: 1.75, maxV: 13, turn: 0.3, hp: 1, masts: [[-1.9, 12.2, 8.6]], cannonZ: [-3.5, 1], gateZ: -0.75, hatchZ1: 3.05, wheelZ: 5.9, capZ: -5.6, nh: 8 }),
  brig: make({ kind: 'brig', label: 'Brig', blurb: 'Two masts, six guns, room for a full crew.', L: 27, B: 8.4, deckY: 1.9, holdY: -0.85, qdY: 3.25, zq: 7.3, draft: 2.1, maxV: 14.5, turn: 0.2, hp: 1.5, masts: [[-5.2, 15.2, 10.4], [4.9, 14, 9.6]], cannonZ: [-7.3, -2.9, 2.9], gateZ: 0.2, hatchZ1: 3.9, wheelZ: 9, capZ: -9.2, nh: 12 }),
};
