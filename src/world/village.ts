import { TAU } from '../core/math';
import type { Island, Solid } from './world';

/**
 * Where everything stands in a haven or fort, besides the buildings themselves. Worked out once from fixed numbers, so the
 * collision (world.ts) and the picture (render/town) always agree and every player sees the same village.
 */
export interface Decor { k: string; x: number; y: number; z: number; yaw: number; s: number; v: number; }
interface Make { box: (x: number, z: number, y0: number, y1: number, hw: number, hd: number, yaw?: number) => Solid; cyl: (x: number, z: number, y0: number, y1: number, r: number) => Solid; }
export const HOUSE_R = 15.5;
/** Direction from the middle of the square to house i. */
export const houseAngle = (dockAngle: number, i: number) => dockAngle + 0.72 + (i / 5) * (TAU - 1.44);

export function planHaven(i: Island, M: Make) {
  const P = i.plaza, D = i.dock, G = 3.4, A0 = Math.atan2(D.dz, D.dx), H = (k: number) => houseAngle(A0, k), out: Decor[] = [], S = i.solids, hv = i.id;
  const put = (k: string, x: number, z: number, yaw: number, v = 0, s = 1, y = G) => { const d = { k, x, y, z, yaw, s, v }; out.push(d); return d; };
  /** Spot at distance r in direction a from the middle, looking back at it. */
  const ring = (k: string, r: number, a: number, v = 0, turn = 0) => put(k, P.x + Math.cos(a) * r, P.z + Math.sin(a) * r, Math.atan2(Math.cos(a), Math.sin(a)) + turn, v);
  const local = (b: { x: number; z: number; yaw: number }, lx: number, lz: number) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return { x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c }; };
  const lamp = (x: number, y: number, z: number) => i.lanterns.push({ x, y, z, p: 0.36 }); for (const l of i.lanterns) l.p = 0.5; // so many lights would add up to daylight

  // the heart of the square: lantern tree, ember fountain or whale fountain, each with a low wall to sit on
  put('heart', P.x, P.z, A0, hv); S.push(M.cyl(P.x, P.z, 2, G + 0.46, 2.1), M.cyl(P.x, P.z, 2, G + 3.5, 0.7)); if (hv === 0) lamp(P.x + D.dx * 1.5, G + 2.7, P.z + D.dz * 1.5); else if (hv === 1) lamp(P.x, G + 3.15, P.z);
  // lamp posts around the square and along the way down to the pier
  const post = (d: Decor) => { S.push(M.cyl(d.x, d.z, 2, d.y + 3, 0.14)); const q = local(d, 0.42, 0); lamp(q.x, d.y + 2.7, q.z); };
  for (const a of [H(0) + 0.5, H(1) + 0.47, H(3) + 0.5, H(4) + 0.47]) post(ring('lamp', 11.3, a)); for (const s of [-1, 1]) post(ring('lamp', 13.6, A0 + s * 0.27));
  const far = Math.hypot(D.x - P.x, D.z - P.z); for (let d = 25, n = 0; d < far - 5; d += 11, n++) { const s = n % 2 ? 1 : -1, x = P.x + D.dx * d - D.dz * s * 2.7, z = P.z + D.dz * d + D.dx * s * 2.7; post(put('lamp', x, z, A0, 1, 1, i.height(x, z))); }
  // market carts in the gaps between the houses
  for (const [k, g, v] of [['cart', 0, 0], ['cart', 1, 1], ['cart', 3, 2]] as const) { const d = ring(k, 13.5, H(g) + 0.484, v); S.push(M.box(d.x, d.z, 2, G + 1, 1.15, 0.6, d.yaw)); }
  // campfire opposite the pier, with logs to sit on
  { const a = H(2) + 0.484, f = ring('fire', 8.9, a); lamp(f.x, G + 0.8, f.z); S.push(M.cyl(f.x, f.z, 2, G + 0.3, 0.62)); for (const t of [-1.15, 0, 1.15]) { const b = put('log', f.x + Math.cos(a + t) * 2.05, f.z + Math.sin(a + t) * 2.05, Math.atan2(Math.cos(a + t), Math.sin(a + t)), t ? 1 : 0); S.push(M.box(b.x, b.z, 2, G + 0.42, 0.85, 0.24, b.yaw)); } ring('woodpile', 13.6, a); S.push(M.box(P.x + Math.cos(a) * 13.6, P.z + Math.sin(a) * 13.6, 2, G + 1, 1.1, 0.4, Math.atan2(Math.cos(a), Math.sin(a)))); }
  // windmill, fire tower or lighthouse behind the houses, right opposite the pier
  { const a = H(2) + 0.484, d = ring('tower', 22.4, a, hv); S.push(M.cyl(d.x, d.z, 0, G + 9, 2)); if (hv) lamp(d.x, G + [0, 11.6, 11.3][hv], d.z); }
  // notice board and benches
  { const d = ring('notice', 12.4, A0 + 0.4); S.push(M.box(d.x, d.z, 2, G + 2, 0.85, 0.1, d.yaw)); } for (const [a, v] of [[H(0) + 0.3, 0], [H(3) + 0.26, 1], [H(4) + 0.27, 0]]) { const d = ring('bench', 12.7, a, v); S.push(M.box(d.x, d.z, 2, G + 0.46, 0.8, 0.2, d.yaw)); }
  // crates and barrels against the houses
  for (const b of i.buildings) if (b.kind === 'hut') for (const s of b.v % 2 ? [1] : [-1, 1]) { const q = local(b, s * 4.05, s > 0 ? 2.6 : -0.9), d = put('pile', q.x, q.z, b.yaw + s, (b.v * 2 + (s > 0 ? 1 : 0) + hv) % 4); S.push(M.cyl(d.x, d.z, 2, G + 1.05, 0.72)); }
  // the tavern's terrace
  const tav = i.buildings.find((b) => b.kind === 'tavern'); if (tav) { for (const [x, z, v] of [[-3.5, -5.0, 0], [3.7, -5.2, 1], [-6.0, -2.6, 2]]) { const q = local(tav, x * tav.s, z * tav.s), d = put('table', q.x, q.z, tav.yaw + v, v); S.push(M.cyl(d.x, d.z, 2, G + 0.8, 0.6)); } put('terrace', tav.x, tav.z, tav.yaw, hv, tav.s); const c = local(tav, 3.68 * tav.s, 1.5 * tav.s); S.push(M.box(c.x, c.z, 2, G + 8, 0.66, 0.66, tav.yaw)); lamp(local(tav, -5.5, -6.2).x, G + 3, local(tav, -5.5, -6.2).z); for (const s of [-1, 1]) { const q = local(tav, s * 5.6, -6.6); S.push(M.cyl(q.x, q.z, 2, G + 3, 0.1)); } }
  // beach on both sides of the pier; u = along the shore, w = inland from the foot of the pier
  const shore = (u: number, w: number) => ({ x: D.x - D.dz * u - D.dx * w, z: D.z + D.dx * u - D.dz * w }); const sand = (k: string, u: number, w: number, turn: number, v = 0, s = 1) => { const q = shore(u, w); return put(k, q.x, q.z, D.yaw + turn, v, s, i.height(q.x, q.z)); };
  for (const [u, w, t, v] of [[9.5, 3.5, 0.5, 0], [-11, 4.2, -0.35, 1]]) { const d = sand('rowboat', u, w, t, v + hv); S.push(M.box(d.x, d.z, d.y - 1, d.y + 0.62, 0.7, 1.75, d.yaw)); }
  { const d = sand('netrack', 6.4, 7.5, 0.15); S.push(M.box(d.x, d.z, d.y - 1, d.y + 1.7, 1.7, 0.1, d.yaw)); const e = sand('fishrack', -6.6, 8, -0.2); S.push(M.box(e.x, e.z, e.y - 1, e.y + 1.5, 1.4, 0.3, e.yaw)); const h = sand('hammock', -16, 9.5, 0.9); for (const s of [-1, 1]) { const q = local(h, s * 1.7, 0); S.push(M.cyl(q.x, q.z, h.y - 1, h.y + 2.2, 0.12)); } }
  sand('pots', 3.4, 2.6, 0.4); S.push(M.cyl(shore(3.4, 2.6).x, shore(3.4, 2.6).z, 0, 2.6, 0.8)); sand('boatwork', 15.5, 8, 0.7, hv); { const q = shore(15.5, 8); S.push(M.box(q.x, q.z, 0, i.height(q.x, q.z) + 1.1, 0.8, 2, D.yaw + 0.7)); }

  // on the pier: l = sideways, d = out over the water
  const pier = (k: string, l: number, d: number, yaw = 0, v = 0, s = 1) => put(k, D.x - D.dz * l + D.dx * d, D.z + D.dx * l + D.dz * d, D.yaw + yaw, v, s, D.y), solid = (d: Decor, r: number, h: number) => S.push(M.cyl(d.x, d.z, D.y, D.y + h, r));
  for (let d = 15, n = 0; d < D.len - 9; d += 14, n++) { const s = n % 2 ? -1 : 1, q = pier('pierlamp', s * 1.84, d, s > 0 ? 0 : Math.PI); solid(q, 0.12, 3); lamp(q.x, D.y + 2.75, q.z); }
  const row: [string, number, number, number][] = [['dbarrel', -1.42, 7, 0], ['dcrate', 1.45, 9.5, 1], ['coil', -1.45, 12, 0], ['dpots', -1.4, 19, 0], ['dbarrel', 1.42, 22.5, 1], ['coil', 1.5, 26, 1], ['dcrate', -1.42, D.len - 16, 0], ['dbarrel', -1.42, D.len - 14.9, 1]]; for (const [k, l, d, v] of row) if (d < D.len - 8) { const q = pier(k, l, d, v * 1.3 + d, v, 0.85); if (k !== 'coil') solid(q, 0.42, 0.85); }
  solid(pier('crane', -5.3, D.len - 4.5), 0.34, 4); solid(pier('cargo', -5.7, D.len - 1.4, 0, hv), 0.95, 1.2); pier('netpile', -2.9, D.len - 1.1, 0.4); S.push(M.box(D.x - D.dz * 2.9 + D.dx * (D.len - 0.35), D.z + D.dx * 2.9 + D.dz * (D.len - 0.35), D.y, D.y + 0.45, 0.8, 0.2, D.yaw)); pier('pbench', 2.9, D.len - 0.35);
  for (const [l, d, v] of [[-3.5, D.len * 0.42, 0], [3.4, D.len * 0.3, 1], [-3.4, D.len * 0.68, 2]]) { const q = pier('dinghy', l, d, l > 0 ? 0.08 : -0.06, v + hv); q.y = 0; if (i.height(q.x, q.z) > -0.9) out.pop(); }
  i.decor = out;
}

/** Courtyard of a fort. gate is its heading, W the distance from the middle to the walls, y the ground inside. */
export function planFort(i: Island, M: Make, gate: number, W: number, y: number) {
  const out: Decor[] = [], S = i.solids, c = Math.cos(gate), s = Math.sin(gate), at = (lx: number, lz: number) => ({ x: i.x + lx * c + lz * s, z: i.z - lx * s + lz * c }); const put = (k: string, lx: number, lz: number, yaw = 0, v = 0, r = 0, h = 1) => { const p = at(lx, lz); out.push({ k, x: p.x, y, z: p.z, yaw: gate + yaw, s: 1, v }); if (r) S.push(M.cyl(p.x, p.z, y - 1, y + h, r)); return p; };
  const slab = (lx: number, lz: number, hw: number, hd: number, y0: number, y1: number) => { const p = at(lx, lz); S.push(M.box(p.x, p.z, y + y0, y + y1, hw, hd, gate)); };
  // a walk along the top of the walls: stairs up, a bridge over the gate, and a parapet on the outside
  for (let k = 0; k < 11; k++) slab(W - 1.8, -9 + k * 0.85, 0.8, 0.43, -1, (k + 1) * 0.455); slab(0, -W, 4.2, 1, 4.3, 5);
  for (const [lx, lz, hw, hd] of [[-W - 0.85, 0, 0.14, W - 2.6], [W + 0.85, 0, 0.14, W - 2.6], [0, W + 0.85, W - 2.6, 0.14], [0, -W - 0.85, W - 2.6, 0.14]]) slab(lx, lz, hw, hd, 5, 6);
  for (const [lx, lz] of [[-5.6, -16], [5.6, -16], [-8.6, 3], [8.6, 3]]) { const p = put('brazier', lx, lz, 0, 0, 0.42, 1.2); i.lanterns.push({ x: p.x, y: y + 1.6, z: p.z, p: 0.6 }); }
  put('fcrates', 15.5, -16.2, 0.3, 0, 1, 1.1); put('fcrates', -16.5, 3, 1.4, 1, 1, 1.1); put('cannon', -12.5, -8, 2.6, 0, 0.7, 0.9); put('cannon', 12, 9.5, -1.9, 1, 0.7, 0.9); put('balls', -11, -6.6, 0, 0, 0.45, 0.5); put('fwell', 12.5, -6.5, 0.4, 0, 1.15, 1); put('rubble', -18, 17.5, 0, 0, 0.9, 0.5); put('rack', -9.2, 12, Math.PI / 2, 0, 0.45, 1.7); put('sleeper', 14, 2, 0.8, 0);
  i.decor = out;
}
