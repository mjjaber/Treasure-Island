import { clamp, hyp, lerp, sat, smooth, TAU } from '../../core/math';
import { noise2, ridge } from '../../core/rng';
import type { Isle } from '../isle';
import { box, cyl } from '../world';

/** The rock of the ninth lighthouse. Everything here in metres from the middle of the island. */
export const TOWER = { x: 1.5, z: 2, /** height of the floor of the lamp room above the rock */ h: 12.6, r0: 3.5, r1: 2.75, /** the lamp room's floor */ deck: 4, steps: 30, /** where the stair starts, and how far round it goes */ a0: 2.5, turn: 4.35, rs: 4.45 };
export const TOP = 8.6;
/** The landing place looks north-west, towards the rest of the world. */
const COVE = Math.atan2(-0.5, -0.86), UP = 0.66 * TAU;
/** The path from the shingle to the top: height and distance from the middle, for u = 0..1. */
const track = (u: number) => ({ h: 1.5 + (TOP - 1.5) * smooth(0.02, 1, u), r: lerp(30, 12.5, u ** 1.15) });
const shape = (x: number, z: number, h: number) => {
  const d = hyp(x, z), a = Math.atan2(x, z), th = (((a - COVE) % TAU) + TAU) % TAU, cove = smooth(0.75, 0.2, Math.min(th, TAU - th)), n = noise2(x * 0.11 + 7, z * 0.11, 91), R = ridge(x * 0.05, z * 0.05 + 3, 3, 17), e = d * (1 + (n - 0.5) * 0.22);
  if (d > 52) return Math.min(h, -2);
  // a tooth of rock: flat on top, a cliff, broken skirts and the sea
  const crag = lerp(TOP, lerp(2.2 + R * 4.5, 1.9, cove), smooth(14.2, lerp(19.5, 21, cove), e)), skirt = lerp(crag, -1.6 - R * 1.5, smooth(lerp(23, 25, cove), lerp(34, 39, cove), e)), sea = lerp(skirt, -9, smooth(38, 52, d)); let y = d < 13 ? Math.max(sea, TOP - 0.1) : sea;
  for (const o of [0, TAU]) { const u = (th + o) / UP; if (u > 1.12) continue; const t = track(sat(u)), w = Math.abs(d - t.r); y = lerp(y, t.h, smooth(4.2, 2.1, w) * smooth(-0.04, 0.02, u) * smooth(1.12, 1.02, u)); }
  return y + (d < 11 ? 0 : (n - 0.5) * 0.35);
};
/** Which crags are giants; every third one is small. */
const BIG = [5, 12, 20, 24, 28];
export const NINTH: Record<string, Isle> = {
  'The Ninth Lamp': {
    line: 'It is on no chart. Somebody scratched it off all of them.', bare: true,
    pal: { sand: 0x8f8a84, sandWet: 0x5d5a5a, grass: 0x6b7560, grass2: 0x595f52, rock: 0x5b5f6a, rock2: 0x3b3f4b },
    mood: { haze: 1.25, fog: [0x8fa3ac, 0.35], fogNight: [0x1d3440, 0.4], calls: [['gull', 2]], callsNight: [] }, shape,
    build(i, t) {
      const T = TOWER, X = i.x + T.x, Z = i.z + T.z, Y = i.height(X, Z), F = Y + T.h; t.site('tower', X, Z, { y: Y, room: 8 });
      t.solid(cyl(X, Z, Y - 1, F, T.r0), cyl(X, Z, F - 0.55, F, T.deck), cyl(X, Z, F, F + 1.05, 0.72));
      // the stair winds up outside, each step a slab let into the wall
      const at = (k: number) => T.a0 + (k / (T.steps - 1)) * T.turn;
      for (let k = 0; k < T.steps; k++) { const a = at(k), x = X + Math.sin(a) * T.rs, z = Z + Math.cos(a) * T.rs, y = Y + (T.h * (k + 1)) / T.steps, g = i.height(x, z); t.solid(box(x, z, Math.max(g - 0.4, y - 0.75), y, 1, 0.46, a - Math.PI / 2)); t.site('step', x, z, { y, yaw: a, n: k }); }
      // railing round the lamp room, open where the stair arrives, and the bars that carry its roof
      const end = at(T.steps - 1); for (let k = 0; k < 16; k++) { const a = end + 0.34 + ((k + 0.5) / 16) * (TAU - 0.62), x = X + Math.sin(a) * 3.85, z = Z + Math.cos(a) * 3.85; t.solid(box(x, z, F, F + 0.95, 0.07, 0.72, a - Math.PI / 2)); t.site('rail', x, z, { y: F, yaw: a, n: k }); }
      for (let k = 0; k < 8; k++) { const a = end + ((k + 0.5) / 8) * TAU, x = X + Math.sin(a) * 2.9, z = Z + Math.cos(a) * 2.9; t.solid(cyl(x, z, F, F + 3.4, 0.09)); t.site('bar', x, z, { y: F, yaw: a, n: k }); }
      t.sight('lamp', 'The dark lamp', 'Eight lamps are never out of sight of each other. This was the ninth. It had nobody to look at.', X, Z, 4.5, F);
      const put = (k: string, a: number, r: number, room: number, yaw = a) => t.site(k, i.x + Math.sin(a) * r, i.z + Math.cos(a) * r, { yaw, room });
      // crags all round, leaving the landing, the path and the top free; and stacks out in the surf
      for (let k = 0; k < 30; k++) { const stack = k >= 23, th = stack ? 0.9 + (k - 23) * 0.72 + t.rng.range(-0.15, 0.15) : 0.5 + (k / 23) * (TAU - 1) + t.rng.range(-0.08, 0.08), a = COVE + th, u = th / UP, pr = u < 1.1 ? track(sat(u)).r : 12, big = BIG.includes(k) ? 1.5 : k % 3 === 1 ? 0.6 : 1; const R = (stack ? t.rng.range(1.6, 3.4) : t.rng.range(2.1, 3.6)) * (big > 1 ? 1.3 : big), low = pr + 3.1 + R, d = stack ? t.rng.range(38, 47) : Math.max(low, u < 1.1 ? low + t.rng.range(0, 1.5) : 13.5 + R + (k % 2) * 4.5), x = i.x + Math.sin(a) * d, z = i.z + Math.cos(a) * d, g = i.height(x, z); if (d > 50) continue;
        const H = stack ? t.rng.range(3.5, 7) * big - g : Math.max(2.2, ((u < 1.1 ? track(sat(u)).h + t.rng.range(-1.5, 2.5) : TOP + t.rng.range(-1, 3)) - g) * big); t.site('crag', x, z, { y: g - 1, yaw: t.rng.range(0, TAU), s: R, n: H + 1, room: R * 0.8 }); t.solid(cyl(x, z, g - 1, g + H * 0.86, R * 0.84)); }
      const house = put('house', 0.9, 10.2, 3); t.solid(box(house.x, house.z, house.y - 0.5, house.y + 1.5, 2.3, 0.3, house.yaw), box(house.x + Math.sin(house.yaw - Math.PI / 2) * 2.2, house.z + Math.cos(house.yaw - Math.PI / 2) * 2.2, house.y - 0.5, house.y + 2.3, 0.3, 1.5, house.yaw));
      t.sight('house', 'The keeper’s house', 'Two walls, one stove, and a hook for a coat that somebody took along.', house.x, house.z, 4);
      const book = put('book', 1.35, 9.4, 1); t.solid(cyl(book.x, book.z, book.y - 0.3, book.y + 0.85, 0.42)); t.spot({ x: book.x, z: book.z, r: 2.1, label: 'Read the lamp log', icon: 'map', deed: 'ninthlog' });
      const names = put('names', -2.2, 10.6, 1.6); t.solid(box(names.x, names.z, names.y - 0.4, names.y + 1.7, 1.3, 0.18, names.yaw)); t.sight('names', 'The stone of ships', 'Forty-one names, all before the lamp was lit. Below them a gap, and one more: the Brother Vane.', names.x, names.z, 3.6);
      const bell = put('bell', -0.9, 11, 1.2); t.solid(cyl(bell.x - 0.7, bell.z, bell.y - 0.4, bell.y + 2.6, 0.13), cyl(bell.x + 0.7, bell.z, bell.y - 0.4, bell.y + 2.6, 0.13)); t.spot({ x: bell.x, z: bell.z, r: 2, label: 'Ring the fog bell', icon: 'bell', deed: 'fogbell' });
      const ring = (a: number, r: number) => ({ x: i.x + Math.sin(a) * r, z: i.z + Math.cos(a) * r }), m = ring(COVE, 31); t.site('mooring', m.x, m.z, { yaw: COVE + 1.3, room: 2, y: clamp(i.height(m.x, m.z), 0.2, 3) }); t.solid(cyl(m.x, m.z, 0, i.height(m.x, m.z) + 1.3, 0.2));
      t.sight('boat', 'A mooring ring, worn bright', 'Somebody ties up here often. There is no boat.', m.x, m.z, 4.5);
      // feet wore the grass away long ago: up the path and round the tower
      const go = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r]; t.trail(...Array.from({ length: 15 }, (_, k) => go(COVE + (k / 14) * UP, track(k / 14).r))); t.trail(...Array.from({ length: 11 }, (_, k): [number, number] => [T.x + Math.sin(COVE + UP + k * 0.6) * 5.9, T.z + Math.cos(COVE + UP + k * 0.6) * 5.9]));
      t.noise('wind', X, F + 2, Z, 46, 0.9); t.keep(i.x, i.z, 12.5);
    },
  },
};
/** Where the lamp stands, for the tale and for the picture: in the world. */
export const lampAt = (i: { x: number; z: number; height(x: number, z: number): number }) => { const x = i.x + TOWER.x, z = i.z + TOWER.z; return { x, z, y: i.height(x, z) + TOWER.h }; };
