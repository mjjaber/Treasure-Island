import { TAU, lerp } from '../../core/math';
import { noise2 } from '../../core/rng';
import type { Building } from '../../world/world';
import { Mesher, V3 } from './mesher';
import { barrel, bench, block, BLOOMS, C, candle, coil, creeper, dark, float, keg, lantern, leaves, mixHex, mug, planting, pot, rope, sagLine, tuft } from './parts';
import { hull } from './hull';
import { counterGoods, frontGoods, icon, shelfGoods, TRADE } from './goods';

/**
 * The shops and taverns of the three havens. Walls, counter and opening follow the collision boxes in world.ts (buildHaven):
 * in a house's own frame the front looks to -z, the walls stand at x = -3.1 and 3.1 and z = 3.7, the opening is 3.2 wide.
 */
interface Style { wall: number; frame: number; paint: number; stripe: number; bottom: number; trim: number; shutter: number; }
/** One palette per haven: pastel Wickhaven, warm Port Ember, chalk-and-slate Gullsrest. */
const PAL: Style[][] = [
  [
    { wall: 0xf6e6c4, frame: 0x6f4c34, paint: 0x3b8f94, stripe: 0xf3e6cb, bottom: 0xb0583e, trim: 0xe8c070, shutter: 0x2f8f8c },
    { wall: 0xf3c9a0, frame: 0x5f4230, paint: 0xe0a53c, stripe: 0xfbf0d8, bottom: 0x5f7f5c, trim: 0x8a4a34, shutter: 0xc0563c },
    { wall: 0xd6e6e0, frame: 0x5c4a3e, paint: 0x4674b4, stripe: 0xfbf0d8, bottom: 0x8a7a68, trim: 0xf0d8a0, shutter: 0x35609c },
    { wall: 0xf2dcae, frame: 0x6a4630, paint: 0xb84e38, stripe: 0xf3e6cb, bottom: 0x4f6a72, trim: 0xd8b070, shutter: 0x4f7f5c },
    { wall: 0xeed2c8, frame: 0x604434, paint: 0x7c5a94, stripe: 0xf7e8d0, bottom: 0xa07048, trim: 0xe8c070, shutter: 0x8a5a8c },
    { wall: 0xf7e2b8, frame: 0x5a3c2a, paint: 0xd8693c, stripe: 0xfff2d8, bottom: 0x6a4a3c, trim: 0xf0c060, shutter: 0x3f7f7c },
  ],
  [
    { wall: 0xeeb884, frame: 0x4f3426, paint: 0x2f7f7c, stripe: 0xf0c070, bottom: 0x54423c, trim: 0xe0a050, shutter: 0x2f7f7c },
    { wall: 0xe8a070, frame: 0x4a3024, paint: 0xe8a030, stripe: 0xfff0d0, bottom: 0x8a4434, trim: 0x6a3a2a, shutter: 0x8f3f30 },
    { wall: 0xf0cf98, frame: 0x54382a, paint: 0x3f68a0, stripe: 0xf0d8a8, bottom: 0x5c4a44, trim: 0xe0b060, shutter: 0x3a5f90 },
    { wall: 0xdf9878, frame: 0x4a3024, paint: 0xa83f30, stripe: 0xf0c070, bottom: 0x4a4444, trim: 0xe8b860, shutter: 0x3f5f54 },
    { wall: 0xf2c4a0, frame: 0x50362a, paint: 0x8a4f80, stripe: 0xf7dcb8, bottom: 0x6a4c40, trim: 0xe8b860, shutter: 0x7a4a78 },
    { wall: 0xf4c888, frame: 0x462c20, paint: 0xd05830, stripe: 0xffe6b8, bottom: 0x503c38, trim: 0xf0b850, shutter: 0x8f3f30 },
  ],
  [
    { wall: 0xf7f3e6, frame: 0x7a6a5c, paint: 0x3f8a9c, stripe: 0xffffff, bottom: 0x7f8c94, trim: 0xf3ead2, shutter: 0x3f8a9c },
    { wall: 0xfbf4e0, frame: 0x6f5f52, paint: 0xe8b04c, stripe: 0xffffff, bottom: 0x6f8a90, trim: 0xf3ead2, shutter: 0xd89a3c },
    { wall: 0xe6eff0, frame: 0x6a6058, paint: 0x3a5f98, stripe: 0xffffff, bottom: 0x8c8c86, trim: 0xe8d8b0, shutter: 0x3a5f98 },
    { wall: 0xfaf0e0, frame: 0x75604e, paint: 0xb8584a, stripe: 0xffffff, bottom: 0x5f7480, trim: 0xf3ead2, shutter: 0xb8584a },
    { wall: 0xf3eaf0, frame: 0x6a5a58, paint: 0x76689c, stripe: 0xffffff, bottom: 0x8a8480, trim: 0xe8d8b0, shutter: 0x76689c },
    { wall: 0xfbefd4, frame: 0x64503f, paint: 0xe07a50, stripe: 0xffffff, bottom: 0x54707c, trim: 0xf3dca0, shutter: 0x3f7f7c },
  ],
];

/** Window in a wall that looks to -z: glass that lights up after dark, bars, sill, shutters and maybe a box of flowers. */
function windowAt(m: Mesher, x: number, y: number, w: number, h: number, st: Style, flowers = false, shutters = true) {
  m.to('trim').push(x, y, 0).mat('plain'); m.color(0xffc46e, 0.95, true); m.grid(2, 3, (a, b) => [(a - 0.5) * w, (b - 0.5) * h, -0.025], -1, (_a, b) => 0.72 + 0.4 * (1 - b)); // brighter towards the sill, where the lamp stands
  m.mat('wood').color(st.trim); const f = 0.09; m.panel(0, h / 2 + f / 2, -0.05, w + f * 2.4, f, 0.13, 0.02).panel(-w / 2 - f / 2, 0, -0.05, f, h, 0.12, 0.02).panel(w / 2 + f / 2, 0, -0.05, f, h, 0.12, 0.02).box(0, -h / 2 - f / 2, -0.09, w + f * 3.2, f, 0.24, 0.02).panel(0, 0, -0.045, 0.04, h, 0.04, 0.01).panel(0, h * 0.14, -0.045, w, 0.035, 0.04, 0.01);
  if (shutters) for (const s of [-1, 1]) { const sw = w * 0.52; m.push(s * (w / 2 + f), 0, -0.07, s * 0.28); m.color(st.shutter).panel(s * sw * 0.26, 0, 0, sw * 0.47, h + 0.06, 0.035, 0.01).panel(s * sw * 0.75, 0, 0, sw * 0.47, h + 0.06, 0.035, 0.01).color(dark(st.shutter, 0.82)); for (const q of [-0.32, 0.32]) m.panel(s * sw * 0.5, q * h, -0.03, sw * 0.94, 0.08, 0.03, 0.008); m.push(s * sw * 0.5, 0, -0.03, 0, 0, s * Math.atan2(0.56 * h, sw * 0.8)).panel(0, 0, 0, Math.hypot(0.56 * h, sw * 0.8), 0.07, 0.03, 0.008).pop(); m.pop(); }
  if (flowers) { m.color(C.oak).panel(0, -h / 2 - 0.2, -0.24, w + 0.16, 0.2, 0.24, 0.02); planting(m, 0, -h / 2 - 0.12, -0.25, w, 0.22, 42, 0.26, [m.r.pick(BLOOMS), m.r.pick(BLOOMS), 0xfff3e0]); }
  m.lamp(0, -0.1, -0.45, 3.4, 0.55); m.pop();
}
/** Round window with a brass ring. */
export function porthole(m: Mesher, x: number, y: number, z: number, R: number) { m.to('trim').push(x, y, z); const k = m.room(13, 12); m.mat('plain').color(0xffcd78, 0.95, true); m.v(0, 0, -0.01, 0, 0, -1, 0, 0, 1.1); for (let i = 0; i < 12; i++) m.v(Math.cos((i / 12) * TAU) * R, Math.sin((i / 12) * TAU) * R, -0.01, 0, 0, -1, 0, 0, 0.8); for (let i = 0; i < 12; i++) m.tri(k, k + 1 + i, k + 1 + ((i + 1) % 12)); const P: V3[] = []; for (let i = 0; i <= 16; i++) P.push([Math.cos((i / 16) * TAU) * R * 1.08, Math.sin((i / 16) * TAU) * R * 1.08, -0.03]); m.mat('metal').color(C.brass).tube(P, R * 0.16, 6).mat('wood').color(C.oakD).box(0, 0, -0.03, 0.035, R * 2, 0.04).box(0, 0, -0.03, R * 2, 0.035, 0.04); m.lamp(0, 0, -0.5, 3, 0.4); m.pop(); }

/** Plastered half-timbered wall looking to -z, centred on x = 0, from the ground to H. */
function wall(m: Mesher, W: number, H: number, st: Style, o: { braces?: boolean; posts?: number[]; inner?: boolean; sill?: boolean } = {}) {
  const sd = Math.floor(m.r.next() * 500); m.to('shell').mat('plaster').color(st.wall); const nx = Math.max(2, Math.round(W / 0.8));
  m.grid(nx, 5, (u, v) => [(u - 0.5) * W, v * H, -0.02 * noise2(u * W * 0.9, v * H * 0.9, sd)], -1, (u, v) => { const n = noise2(u * W * 0.8, v * H * 1.1, sd + 1); m.color(mixHex(st.wall, 0x8a7a58, Math.max(0, 0.42 - v * 1.5) * (0.5 + n) + Math.max(0, n - 0.66) * 0.5)); return 0.92 + n * 0.14 - Math.max(0, v - 0.86) * 1.4; });
  if (o.inner !== false) { m.color(mixHex(st.wall, 0xc89058, 0.3)); m.grid(3, 3, (u, v) => [(u - 0.5) * (W - 0.3), v * H, 0.34], 1, (_u, v) => 0.84 - v * 0.16); }
  m.mat('wood').color(st.frame); for (const p of o.posts ?? [-W / 2 + 0.13, W / 2 - 0.13]) m.panel(p, H / 2, -0.035, 0.24, H, 0.14, 0.035); m.panel(0, H - 0.12, -0.05, W, 0.24, 0.17, 0.035); if (o.sill !== false) m.panel(0, 0.42, -0.045, W, 0.2, 0.15, 0.03);
  if (o.braces) for (const s of [-1, 1]) { const a = Math.atan2(H - 0.8, s * 1.05), L = Math.hypot(H - 0.8, 1.05); m.push(s * (W / 2 - 0.725), (H + 0.3) / 2, -0.02, 0, 0, Math.PI - a).panel(0, 0, 0, L, 0.18, 0.12, 0.025).pop(); }
  // where the plaster has come off you see the bricks
  m.to('fine'); for (let i = 0; i < 2; i++) { const px = (m.r.next() - 0.5) * W * 0.8, py = 0.7 + m.r.next() * (H - 1.5); for (let q = 0; q < 5; q++) { m.mat('rock').color(mixHex(0xb8684a, 0xd8a078, m.r.next())).panel(px + ((q % 3) - 1) * 0.25 + (q > 2 ? 0.12 : 0), py + (q > 2 ? 0.1 : 0) - 0.05, -0.02, 0.22, 0.08, 0.05, 0); } }
}
/** Rough stones around the foot of a wall. */
function footing(m: Mesher, W: number) { m.to('trim'); let x = -W / 2; while (x < W / 2 - 0.1) { const w = Math.min(0.42 + m.r.next() * 0.42, W / 2 - x); block(m, x + w / 2, 0.12, -0.03, w - 0.025, 0.42 + m.r.next() * 0.1, 0.26, 0, 0.055, 0xa89e90, true); x += w; } }
/** Striped cloth over the opening. It goes from (y1, z1) at the wall down to (y0, z0) at the front. */
function awning(m: Mesher, W: number, y1: number, z1: number, y0: number, z0: number, cols: [number, number], n = 7) {
  m.to('cloth').mat('cloth'); const X = (i: number) => (i / n - 0.5) * W, at = (x: number, v: number): V3 => [x, lerp(y1, y0, v) - Math.sin(v * Math.PI) * 0.17 + Math.cos((x / W) * n * TAU) * 0.018 * v, lerp(z1, z0, v)];
  for (let i = 0; i < n; i++) {
    const x0 = X(i), x1 = X(i + 1); m.color(cols[i % 2], 0); m.grid(2, 5, (u, v) => at(lerp(x0, x1, u), v), 1, (_u, v) => { m.alpha(Math.sin(v * Math.PI) * 0.1); return 0.94 + v * 0.1; });
    // rounded flap at the edge
    const p = at(x0, 1), q = at(x1, 1), b = m.room(7, 5), F = (x: number, d: number, s: number) => { m.alpha(s); m.v(x, p[1] - d, z0 - d * 0.1, 0, 0.25, -1, x, d, 1 - d * 0.5); }; F(p[0], 0, 0); F(q[0], 0, 0); F(x1 - 0.01, 0.2, 0.28); F(lerp(x0, x1, 0.75), 0.3, 0.42); F((x0 + x1) / 2, 0.335, 0.5); F(lerp(x0, x1, 0.25), 0.3, 0.42); F(x0 + 0.01, 0.2, 0.28); for (let t = 1; t < 6; t++) m.tri(b, b + t, b + t + 1);
  }
  m.alpha(0).to('furn').mat('wood').color(C.oakD).tube([[-W / 2 - 0.06, y0, z0], [W / 2 + 0.06, y0, z0]], 0.03, 6, 3).tube([[-W / 2 - 0.06, y1 + 0.02, z1], [W / 2 + 0.06, y1 + 0.02, z1]], 0.03, 6, 3); m.mat('metal').color(C.iron); for (const s of [-1, 1]) m.tube([[s * (W / 2 + 0.02), y0 - 0.85, z1 + 0.05], [s * (W / 2 + 0.02), y0 - 0.42, lerp(z1, z0, 0.55)], [s * (W / 2 + 0.02), y0, z0]], 0.022, 5);
}
/** Fills the end of an upturned hull with upright boards. */
function gable(m: Mesher, P: V3[], n: V3, col: number) { m.to('shell').mat('wood').color(col).plate(P, n, true); }
/** Round board with the carving of the trade on it. */
function medallion(m: Mesher, x: number, y: number, z: number, v: number, s: number) {
  m.push(x, y, z, 0, 0, 0, s * 1.14).to('furn').mat('wood'); m.push(0, 0, 0, 0, -Math.PI / 2).color(mixHex(TRADE[v], 0xfff4dc, 0.72)).lathe([[0, 0.02], [0.66, 0.02]], 22).color(TRADE[v]).lathe([[0.64, -0.02], [0.66, 0.06], [0.74, 0.1], [0.86, 0.05], [0.86, -0.06]], 22, 30).color(0x4a3226).lathe([[0.85, -0.07], [0.85, 0.075], [0.9, 0.08], [0.93, 0.02], [0.93, -0.08]], 22, 30).pop(); icon(m, v); m.pop(); m.lamp(x, y - 0.2, z - 1, 2.6, 0.5);
}
function chimney(m: Mesher, x: number, z: number, y0: number, y1: number, w: number, smoke = true) {
  m.to('shell').mat('stone').color(0xa08c7c).box(x, (y0 + y1) / 2, z, w, y1 - y0, w, 0.06, 0.86); m.to('trim'); const nb = Math.round((y1 - y0) / 0.5); for (let i = 0; i < nb; i++) { const y = lerp(y0, y1, (i + 0.5) / nb), k = lerp(1, 0.86, (i + 0.5) / nb), s = i % 2 ? 1 : -1; block(m, x + s * w * 0.42 * k, y, z - w * 0.42 * k, w * 0.3, ((y1 - y0) / nb) * 0.92, w * 0.3, 0, 0.03, 0xb09a88); block(m, x - s * w * 0.42 * k, y, z + w * 0.42 * k, w * 0.3, ((y1 - y0) / nb) * 0.92, w * 0.3, 0, 0.03, 0x94857a); }
  m.mat('rock').color(0x8a7a70).box(x, y1 + 0.04, z, w * 1.12, 0.16, w * 1.12, 0.04); for (const a of [-1, 1]) m.push(x + a * w * 0.2, y1 + 0.1, z).mat('plaster').color(0xc8714c).lathe([[0.13, 0], [0.11, 0.3], [0.15, 0.34], [0.13, 0.4], [0.08, 0.4]], 9).pop(); if (smoke) m.hearth('smoke', x, y1 + 0.55, z, 1);
}

/** Roof laid across the house (a whole boat) instead of along it (half a boat, open at the front)? */
export const acrossRoof = (v: number, hv: number) => v === 5 || [[1, 3], [0, 2, 3], [1, 4]][hv % 3].includes(v);
export function house(m: Mesher, b: Building, hv: number) {
  const v = b.v % 6, st = PAL[hv % 3][v], tav = b.kind === 'tavern', across = acrossRoof(v, hv), r = m.r, top = tav ? 3.25 : 3.35; m.push(b.x, b.y, b.z, b.yaw, 0, 0, b.s);
  // floor of worn boards, and a doorstep
  m.to('shell').mat('wood').color(0xb08a60).box(0, 0.03, 0.55, 6, 0.1, 6.1, 0, 1, 1, 'bwes'); m.to('furn'); for (let i = 0; i < 4; i++) block(m, -1.18 + i * 0.79, 0.02, -2.72, 0.75, 0.14, 0.5, 0, 0.04, 0xb8ab98);
  // side and back walls
  for (const s of [-1, 1]) { m.push(s * 3.1, 0, 0.6, -s * Math.PI / 2); wall(m, 6.2, top, st, { braces: true, posts: [-2.97, -0.95, 0.95, 2.97] }); footing(m, 6.2); windowAt(m, 0, 1.72, 1, 1.05, st, true); m.pop(); }
  m.push(0, 0, 3.7, Math.PI); wall(m, 6.2, top, st, { posts: [-2.97, 0, 2.97] }); footing(m, 6.2); windowAt(m, -1.5, 1.7, 1, 1, st); backDoor(m, 1.5, st); m.pop();
  // front: two piers and a carved lintel
  m.to('shell'); for (const s of [-1, 1]) { m.push(s * 2.35, 0, -2.5); wall(m, 1.5, top, st, { posts: [-0.63, 0.63], sill: false }); m.pop(); m.mat('plaster').color(st.wall).to('shell').box(s * 2.35, top / 2, -2.3, 1.5, top, 0.34, 0, 1, 1, 'nbt'); m.push(s * 2.35, 0, -2.5); footing(m, 1.5); m.pop(); m.to('shell').mat('wood').color(st.frame).beam([s * 1.6, 2.0, -2.52], [s * 1.02, 2.62, -2.52], 0.14, 0.18, 0.03); }
  m.mat('wood').color(st.frame).box(0, 2.74, -2.45, 6.3, 0.3, 0.42, 0.05); if (!tav) { m.mat('plaster').color(st.wall).box(0, 3.1, -2.38, 6, 0.5, 0.3, 0, 1, 1, 'tb'); } else m.box(0, 3.06, -2.45, 6.3, 0.3, 0.34, 0.04);
  // counter and shelves
  m.to('shell').mat('wood').color(mixHex(C.oak, TRADE[v], 0.25)); for (let i = 0; i < 8; i++) m.box(-1.31 + i * 0.375, 0.52, -0.5, 0.35, 0.9, 0.06, 0.012); m.color(C.oakD).box(0, 0.5, -0.3, 2.86, 0.9, 0.4, 0, 1, 1, 'nb'); m.color(C.oakL).box(0, 1.0, -0.35, 3.16, 0.09, 0.84, 0.03).color(st.frame).box(0, 0.13, -0.52, 3, 0.16, 0.1, 0.02);
  m.to('furn').color(C.oak); for (const y of [1.28, 2.03]) { m.box(0, y, 3.12, 5, 0.07, 0.5, 0.015); for (const x of [-2.3, 0, 2.3]) m.beam([x, y - 0.3, 3.32], [x, y - 0.03, 2.95], 0.06, 0.06); } counterGoods(m, v); shelfGoods(m, v); frontGoods(m, v);
  // a lamp indoors and the one over the counter, where world.ts puts the real light
  lantern(m, -0.9, 2.5, 0.7, 1, C.glass, 0.9); m.to('furn').mat('metal').color(C.iron).tube([[-0.9, 3.05, 0.7], [-0.9, 3.5, 0.7]], 0.014, 4); m.tube([[1.9, 2.72, -2.6], [1.9, 3.1, -2.75], [1.9, 3.14, -2.98], [1.9, 3.0, -3.04]], [0.035, 0.03, 0.024, 0.016], 5); lantern(m, 1.9, 2.5, -3, 1.15, C.glass, 1.15);
  if (!tav) awning(m, 3.7, 3.05, -2.62, 2.52, -4.15, [TRADE[v], 0xfdf0d8]);
  roof(m, st, v, tav, across);
  if (tav) tavern(m, st);
  // what gathers around a house in ten years
  pot(m, -3.35, -2.95, 1.05, v * 3 + hv, 0); pot(m, 3.4, -3.05, 0.9, v + hv + 1, 0); m.push(3.55, 0, 1.2, -Math.PI / 2); if (!tav && v % 2 === 0) bench(m, 1.5, true); m.pop(); if (v % 2) { m.push(-3.55, 0, 2.4); barrel(m, 0.85, 0x7a5a3c, C.iron, true); m.pop(); }
  for (let i = 0; i < 16; i++) { const s = r.chance(0.5) ? 1 : -1, back = r.chance(0.35); tuft(m, back ? (r.next() - 0.5) * 6.6 : s * (3.3 + r.next() * 0.25), 0, back ? 3.95 + r.next() * 0.2 : -1.6 + r.next() * 5.4, 5, 0.32); }
  if (v === 0 || v === 4 || v === 2) creeper(m, [v === 2 ? 3.13 : -3.13, 0.1, 2.9], [0, 1, 0], [v === 2 ? 1 : -1, 0, 0], 3.3, 1.1, 130, undefined, v === 4 ? 0xe8a0d8 : v === 0 ? 0xffd0dc : 0, 0.2); else creeper(m, [2.72, 0.1, -2.56], [0, 1, 0], [0, 0, -1], 3, 0.55, 80, undefined, 0xff9a8a, 0.17);
  m.pop();
}
function backDoor(m: Mesher, x: number, st: Style) { m.to('trim').push(x, 0, 0).mat('wood').color(st.trim).panel(-0.58, 1.05, -0.06, 0.13, 2.1, 0.16, 0.02).panel(0.58, 1.05, -0.06, 0.13, 2.1, 0.16, 0.02).panel(0, 2.14, -0.06, 1.4, 0.15, 0.2, 0.03).color(st.shutter); for (let i = 0; i < 4; i++) m.panel(-0.39 + i * 0.26, 1.03, -0.05, 0.245, 2.02, 0.07, 0.014); m.mat('metal').color(C.iron).panel(0, 0.5, -0.095, 0.96, 0.07, 0.02, 0.006).panel(0, 1.6, -0.095, 0.96, 0.07, 0.02, 0.006).color(C.brass).ball(0.36, 1.05, -0.13, 0.04, 0.04, 0.04, 0); block(m, 0, 0.06, -0.35, 1.3, 0.14, 0.5); m.pop(); }

/** The upturned boat on top. Lengthwise it is half a boat with an open front; across, a whole one with a little dormer. */
function roof(m: Mesher, st: Style, v: number, tav: boolean, across: boolean) {
  const look = { paint: st.paint, stripe: st.stripe, bottom: st.bottom, trim: st.trim }, r = m.r;
  if (!across) {
    m.to('shell').push(0, 3.12, 0); const h = hull(m, { z0: -3.35, z1: 5.5, B: 4.0, H: 3.3, start: 'cut', N: 9, st: 15, sheer: 0.45, rake: 1.0, wear: 0.42, moss: 0.75, ribs: 2, ...look }); m.to('trim'); h.moss(8, 0.36);
    for (const [t, n] of [[0.1, -1], [0.78, 1]] as const) { const P: V3[] = []; for (let i = -6; i <= 6; i++) { const q = h.at(t, 1 - Math.abs(i / 6), i < 0 ? -1 : 1, -0.1); P.push([i ? q[0] : 0, q[1], n < 0 ? -2.44 : 3.66]); } gable(m, P, [0, 0, n], mixHex(st.wall, st.paint, n < 0 ? 0.3 : 0.5)); }
    // bent front rib, painted, with curled ends
    m.to('shell').mat('wood').color(st.trim); const F: V3[] = []; for (let i = -9; i <= 9; i++) { const p = h.at(0, 1 - Math.abs(i / 9), i < 0 ? -1 : 1, 0.02); F.push([i ? p[0] : 0, p[1], p[2] - 0.02]); } m.tube(F, 0.15, 7, 3, 1); m.color(st.paint).tube(F.map((p) => [p[0] * 0.945, p[1] * 0.95 - 0.02, p[2] + 0.1] as V3), 0.09, 6, 3);
    for (const s of [-1, 1]) { const C0 = h.at(0, 0, s), R: V3[] = []; for (let i = 0; i <= 7; i++) { const a = (i / 7) * 4.2, q = 0.24 * (1 - i / 9); R.push([C0[0] + s * (Math.sin(a) * q), C0[1] - 0.02 - 0.24 + Math.cos(a) * q, C0[2] - 0.02]); } m.color(st.trim).tube(R, [0.14, 0.13, 0.12, 0.1, 0.085, 0.07, 0.06, 0.05], 7, 2); }
    // figurehead finial on the ridge
    const k = h.at(0, 1, 1); m.tube([[0, k[1] + 0.05, k[2] + 0.5], [0, k[1] + 0.16, k[2] - 0.2], [0, k[1] + 0.42, k[2] - 0.55], [0, k[1] + 0.72, k[2] - 0.5], [0, k[1] + 0.74, k[2] - 0.26], [0, k[1] + 0.58, k[2] - 0.24]], [0.16, 0.17, 0.13, 0.1, 0.075, 0.05], 7, 3);
    medallion(m, 0, 1.46, -2.58, v, 1); porthole(m, 0, 2.52, -2.5, 0.27); patch(m, h, 0.42, 0.45, 1); rope(m.to('furn'), h.at(0.02, 0.02, -1, 0.12), h.at(0.5, 0.02, -1, 0.12), 0.28, 0.03); for (let i = 0; i < 3; i++) { const p = h.at(0.1 + i * 0.14, 0, 1, 0.1); float(m.to('fine'), p[0] + 0.02, p[1] - 0.3 - (i % 2) * 0.12, p[2], 1.25, [0xe05a3c, 0xf0b84a, 0x3f8f92][i]); m.mat('bark').color(C.rope).tube([[p[0] + 0.02, p[1], p[2]], [p[0] + 0.02, p[1] - 0.16, p[2]]], 0.012, 3); } m.pop();
  } else {
    const y = tav ? 5.45 : 3.14, L = tav ? 5.5 : 5.0, B = tav ? 4.45 : 4.1, H = tav ? 3.15 : 2.95, turn = v % 2 ? -1 : 1; m.to('shell').push(0, y, 0.6, (turn * Math.PI) / 2);
    const h = hull(m, { z0: -L, z1: L, B, H, start: tav || v > 2 ? 'transom' : 'bow', N: tav ? 10 : 9, st: 18, sheer: 0.5, rake: 0.9, wear: 0.4, moss: 0.7, ribs: 3, ...look }); m.to('trim'); h.moss(10, 0.38); patch(m, h, 0.36, 0.5, turn * -1); patch(m, h, 0.7, 0.62, turn);
    for (const n of [-1, 1]) { const t = 0.5 + (n * 3.06) / (2 * L), P: V3[] = []; for (let i = -6; i <= 6; i++) { const q = h.at(t, 1 - Math.abs(i / 6), i < 0 ? -1 : 1, -0.1); P.push([i ? q[0] : 0, q[1], n * 3.08]); } gable(m, P, [0, 0, n], mixHex(st.wall, st.paint, 0.45)); }
    // stern: rudder and name board
    if (tav || v > 2) { m.to('furn').mat('wood').color(st.trim).box(0, H * 0.45, -L - 0.24, 0.1, H * 0.75, 0.42, 0.03, 1, 0.6).mat('metal').color(C.iron).box(0, H * 0.25, -L - 0.1, 0.16, 0.09, 0.3, 0.02).box(0, H * 0.6, -L - 0.1, 0.16, 0.09, 0.3, 0.02); m.mat('wood').color(C.cream).box(0, 0.55, -L - 0.03, 1.9, 0.3, 0.05, 0.02); m.color(dark(st.paint, 0.7)); for (let i = 0; i < 7; i++) m.box(-0.72 + i * 0.24, 0.55, -L - 0.06, 0.13, 0.14 + (i % 3) * 0.02, 0.02); }
    m.pop(); m.to('shell').mat('wood').color(mixHex(st.wall, st.paint, 0.2)).box(0, y + 1.05, -2.4, 6.1, 2.4, 0.14, 0, 1, 1, 'tb').box(0, y + 1.05, 3.62, 6.1, 2.4, 0.14, 0, 1, 1, 'tb');
    if (!tav) { // dormer under its own little boat
      m.to('shell').mat('plaster').color(st.wall).box(0, 4.2, -2.35, 1.9, 2, 2.2, 0, 1, 1, 'tb').mat('wood').color(st.frame); for (const s of [-1, 1]) m.box(s * 0.93, 4.2, -3.43, 0.16, 2, 0.16, 0.03); m.box(0, 3.3, -3.45, 2.1, 0.18, 0.2, 0.03).box(0, 5.16, -3.45, 2.1, 0.16, 0.18, 0.03);
      m.push(0, 5.16, 0); const d = hull(m, { z0: -3.85, z1: -0.2, B: 1.32, H: 1.02, start: 'cut', N: 5, st: 8, sheer: 0.1, rake: 0.4, wear: 0.4, moss: 0.5, ...look }), P: V3[] = [], F: V3[] = []; for (let i = -5; i <= 5; i++) { const q = d.at(0.1, 1 - Math.abs(i / 5), i < 0 ? -1 : 1, -0.05), p = d.at(0, 1 - Math.abs(i / 5), i < 0 ? -1 : 1, 0.01); P.push([i ? q[0] : 0, q[1], -3.45]); F.push([i ? p[0] : 0, p[1], p[2] - 0.01]); } gable(m, P, [0, 0, -1], mixHex(st.wall, st.paint, 0.3)); m.mat('wood').color(st.trim).tube(F, 0.075, 6, 3); m.pop();
      medallion(m, 0, 4.24, -3.58, v, 0.98); chimney(m, v < 2 ? 2.1 : -2.1, 1.3, 4.4, 7.1, 0.72);
    }
  }
  void r;
}
/** Boards nailed over a leak. */
function patch(m: Mesher, h: ReturnType<typeof hull>, t: number, a: number, s: number) { const p = h.at(t, a, s, 0.05), n = h.normal(t, a, s); m.push(p[0], p[1], p[2], 0, 0, Math.atan2(n[1], n[0]) - Math.PI / 2).mat('wood'); for (let i = 0; i < 3; i++) m.color(mixHex(C.oakL, C.drift, m.r.next())).push(0, 0.02, 0, (m.r.next() - 0.5) * 0.3).box(-0.22 + i * 0.22, 0, 0, 0.19, 0.05, 0.95 + m.r.next() * 0.3, 0.012).pop(); m.pop(); }

/** Upper floor, balcony, chimney and everything else that makes the tavern the heart of the square. */
function tavern(m: Mesher, st: Style) {
  const r = m.r; for (const s of [-1, 1]) { m.push(s * 3.1, 3.25, 0.6, -s * Math.PI / 2); wall(m, 6.2, 2.5, st, { braces: true, sill: false }); windowAt(m, 0, 1.25, 1, 1, st); m.pop(); } m.push(0, 3.25, 3.7, Math.PI); wall(m, 6.2, 2.5, st, { posts: [-2.97, 0, 2.97], sill: false }); windowAt(m, -1.5, 1.25, 1, 1, st); windowAt(m, 1.5, 1.25, 1, 1, st); m.pop();
  m.push(0, 3.25, -2.5); wall(m, 6.2, 2.5, st, { posts: [-2.97, -0.75, 0.75, 2.97], sill: false }); windowAt(m, -1.85, 1.32, 1.05, 1.1, st, false); windowAt(m, 1.85, 1.32, 1.05, 1.1, st, false); m.to('furn').mat('plain').color(0xffc46e, 0.95, true).box(0, 1.35, -0.02, 0.9, 1.3, 0.04); m.mat('wood').color(st.shutter).box(0, 0.36, -0.03, 1, 0.72, 0.06, 0.015).color(st.trim).box(-0.52, 1, -0.05, 0.1, 2, 0.12, 0.02).box(0.52, 1, -0.05, 0.1, 2, 0.12, 0.02).box(0, 2.02, -0.05, 1.24, 0.12, 0.14, 0.02).box(0, 1.35, -0.06, 0.05, 1.3, 0.05).box(0, 1.35, -0.06, 0.95, 0.05, 0.05); m.pop();
  // balcony on brackets
  m.to('shell').mat('wood').color(0xa88258); for (let i = 0; i < 12; i++) m.box(-3.03 + i * 0.551, 3.3, -3.2, 0.53, 0.1, 1.5, 0.015); m.color(st.frame).box(0, 3.2, -3.9, 6.7, 0.2, 0.14, 0.03); for (const x of [-3.05, -1.75, 1.75, 3.05]) { m.beam([x, 2.3, -2.55], [x, 3.12, -3.75], 0.14, 0.16, 0.03); m.box(x, 3.16, -3.2, 0.16, 0.16, 1.4, 0.02); }
  m.to('furn').color(st.trim); for (const x of [-3.28, -1.1, 1.1, 3.28]) m.box(x, 3.82, -3.88, 0.13, 1.1, 0.13, 0.025).ball(x, 4.43, -3.88, 0.1, 0.1, 0.1, 1); m.box(0, 4.24, -3.88, 6.5, 0.09, 0.13, 0.025).color(st.paint); for (let i = 0; i < 24; i++) { const x = -3.06 + i * 0.266; if (Math.abs(x) > 1.05) m.lathe2(x, 3.35, -3.88, [[0.03, 0], [0.05, 0.14], [0.055, 0.3], [0.03, 0.5], [0.045, 0.7], [0.03, 0.86]], 5); } for (const s of [-1, 1]) { m.color(st.trim).box(s * 3.28, 4.24, -3.2, 0.1, 0.08, 1.3, 0.02).color(st.paint); for (let i = 0; i < 4; i++) m.lathe2(s * 3.28, 3.35, -3.6 + i * 0.28, [[0.03, 0], [0.05, 0.14], [0.055, 0.3], [0.03, 0.5], [0.045, 0.7], [0.03, 0.86]], 5); }
  for (const x of [-2.2, 2.2]) { m.color(C.oak).box(x, 3.98, -4.06, 1.9, 0.2, 0.26, 0.02); planting(m, x, 4.06, -4.07, 1.8, 0.24, 90, 0.32, [0xff6f61, 0xffc4d6, 0xfff3e0]); }
  medallion(m, 0, 3.72, -4.04, 5, 1.04);
  // scalloped cloth under the balcony edge
  m.to('cloth').mat('cloth'); for (let i = 0; i < 15; i++) { if (Math.abs(i - 7) < 2) continue; const x0 = -3.3 + i * 0.44, b = m.room(5, 3); m.color(i % 2 ? 0xfdf0d8 : TRADE[5]); const F = (x: number, d: number, s: number) => { m.alpha(s); m.v(x, 3.12 - d, -3.99, 0, 0.2, -1, x, d, 1 - d * 0.4); }; F(x0, 0, 0); F(x0 + 0.44, 0, 0); F(x0 + 0.42, 0.24, 0.3); F(x0 + 0.22, 0.4, 0.5); F(x0 + 0.02, 0.24, 0.3); m.tri(b, b + 1, b + 2); m.tri(b, b + 2, b + 3); m.tri(b, b + 3, b + 4); } m.alpha(0);
  chimney(m, 3.68, 1.5, 0, 8.9, 1.12); m.to('furn'); for (let i = 0; i < 7; i++) block(m, 3.72 + (r.next() - 0.5) * 0.2, 0.2 + i * 0.12, 1.5 + (r.next() - 0.5), 0.5, 0.3, 0.45, r.next(), 0.07, 0x9a8a7c);
  // indoors: a hearth, kegs on a rack and hams under the beams
  for (let i = 0; i < 3; i++) keg(m, -2.2 + i * 0.85 - 0.1, 0.62, 2.55, 0.85, i % 2 ? 0x7a5236 : 0x8f6642); m.mat('wood').color(C.oakD).box(-1.45, 0.24, 2.6, 2.7, 0.16, 0.6, 0.02); for (let i = 0; i < 4; i++) { const x = -1.2 + i * 0.8; m.mat('bark').color(C.rope).tube([[x, 3.1, -1.3], [x, 2.78, -1.3]], 0.01, 3).mat('dirt').color(i % 2 ? 0xb8623c : 0xc8a060).ball(x, 2.62, -1.3, 0.09, 0.17, 0.08, 1, 0.1); } m.lamp(1.6, 1.4, 1.8, 6, 1);
}

/** A table on the terrace with what was left on it. Used by the square too. */
export function terraceTable(m: Mesher, n: number, table: (m: Mesher) => void, stool: (m: Mesher, x: number, z: number) => void) { table(m); const r = m.r; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4 + n; stool(m, Math.cos(a) * 1.02, Math.sin(a) * 1.02); } m.to('fine'); candle(m, 0, 0.78, 0, 0.13, 0.8); for (let i = 0; i < 3; i++) { const a = i * 2.1 + n; mug(m, Math.cos(a) * 0.38, 0.78, Math.sin(a) * 0.38, 1.1, a, r.chance(0.6)); } coil; sagLine; leaves; }
