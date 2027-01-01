import type { Isle, Tools } from '../../isle';
import { box, cyl, Island } from '../../world';
import { blob, pile, put } from '../stuff';
import { along, from, mix, P2, P3, road, sm } from './ground';

// ── the plan of Shatterglass: metres from the middle ──
/** The open egg: a geode as big as a church. Middle, outer half sizes, height of its floor and of its middle; the crack looks south. */
export const EGG = { x: 2, z: -16, rx: 17, ry: 20.5, rz: 16, y: 5.2, floor: 4.5, in: 13.2, hole: 4.4 };
/** Half the width of the crack in the egg at height h above its floor. */
export const gapAt = (h: number) => (h < 0 ? 2.9 : Math.max(0, 2.9 * (1 - Math.pow(h / 15.5, 1.5)) + 0.5 * Math.sin(h * 1.35) * sm(15, 9, h)));
/** Height at which the beam of light travels. */
export const LIGHT = 7.3;
/** The old eye that catches the light, the four mirrors, and the heart at the back of the egg. */
export const EYE: P2 = [50, 31], MIRRORS: P2[] = [[22, 45], [-22, 42], [-35, 9], [2, 20]], HEART: P2 = [2, -27.2];
/** The colour between two colours. */
const half = (a: number, b: number) => ((a >> 1) & 0x7f7f7f) + ((b >> 1) & 0x7f7f7f);
const aim = (a: P2, b: P2) => Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
/** How many positions a mirror has, which one is right, and how it stands at first. */
export const SIDES = 8, RIGHT = [3, 6, 2, 5], START = [0, 1, 5, 3];
/** Direction (yaw) a mirror throws the light in position k. */
export const thrown = (m: number, k: number) => aim(MIRRORS[m], m < 3 ? MIRRORS[m + 1] : HEART) + ((k - RIGHT[m]) / SIDES) * Math.PI * 2;
/** How far the light gets from (x, z) along yaw before the ground or a big thing stops it. */
export function reach(i: Island, x: number, z: number, yaw: number, most = 46): number { const dx = -Math.sin(yaw), dz = -Math.cos(yaw); for (let d = 2; d < most; d += 0.5) { const X = x + dx * d, Z = z + dz * d; if (i.height(i.x + X, i.z + Z) > LIGHT - 0.1) return d; for (const q of TALL) if (Math.hypot(X - q.x, Z - q.z) < q.w * 0.95) return d; const e = Math.hypot((X - EGG.x) / EGG.rx, (Z - EGG.z) / EGG.rz); if (e < 0.95 && Math.abs(X - EGG.x) > gapAt(LIGHT - EGG.floor) - 0.3 && Z > EGG.z) return d; } return most; }
/** The great shards: foot, height, width at the foot, where the tip leans to, colour. */
export const TALL: { x: number; z: number; h: number; w: number; lx: number; lz: number; c: number; c2: number; name?: string }[] = [
  { x: 33, z: -42, h: 47, w: 4.6, lx: 5, lz: -4, c: 0x58cdbc, c2: 0xd6fff4 }, { x: -27, z: -42, h: 36, w: 4.0, lx: -9, lz: -5, c: 0x8a68dc, c2: 0xe6d4ff }, { x: 45, z: -10, h: 29, w: 3.5, lx: 9, lz: 1, c: 0x6aa8e4, c2: 0xdcf2ff },
  { x: -50, z: 27, h: 25, w: 3.2, lx: -7, lz: 5, c: 0x5cc8d0, c2: 0xd8fbff }, { x: 30, z: 66, h: 20, w: 2.7, lx: 5, lz: 6, c: 0x9a78e4, c2: 0xecdcff }, { x: -4, z: -58, h: 22, w: 2.9, lx: -2, lz: -6, c: 0x62d2b4, c2: 0xdafff0 }, { x: -12, z: 66, h: 13, w: 2.0, lx: -3, lz: 4, c: 0x6ab8e8, c2: 0xdcf4ff },
];
/** The fallen needle: from its broken foot up to the shoulder of the egg, with steps cut into it [x, z, height]. */
export const NEEDLE: [P3, P3] = [[33, 12, 4.6], [9.5, -7.5, 24.2]]; export const CUTS = 56; /** Steps before and after the needle proper: from the grass, and over the gap to the rim. */ export const MORE = [3, 2];
/** Trees of frozen lightning [x, z, height]. */
export const WOOD: P3[] = [[-55, -8, 12.5], [-48, -14, 9], [-60, -16, 8], [-51, 0, 6.8], [-63, -3, 9.8], [-43, -5, 5.4], [-56, -23, 6.2], [-66, -12, 5], [-46, -23, 4.2]];
/** The choir: crystals that sing, from the smallest to the tallest [x, z, height]. They do not stand in order. */
export const CHOIR: P3[] = (() => { const o = [2, 0, 4, 1, 5, 3]; return o.map((n, k): P3 => { const a = -2.7 + k * 0.46; return [9 + Math.cos(a) * 7.5, -67 - Math.sin(a) * -7.5 * 0.8, 1.2 + n * 1.05]; }); })();
/** How big a singer is among the others, 0..1. */
export const bass = (h: number) => (h - 1.2) / 5.25;
/** Which singer comes when: index into CHOIR by size. */
export const ORDER = CHOIR.map((_, k) => k).sort((a, b) => CHOIR[a][2] - CHOIR[b][2]);
export const STILL = { x: -15, z: 26, y: 4.3, r: 6.4 };
/** The camp of somebody who counted lightning: a crooked rod, jars on a wire, a table [metres from the middle]. */
export const CAMP = { x: 17.5, z: 61, yaw: 0.5 };
/** Where the sand itself turned to glass and grew up in crooked pipes [x, z, size]. */
export const PIPES: P3[] = [[-7, 75, 1.1], [13.5, 75.5, 0.8], [-3.5, 57, 1.35], [10.5, 50, 0.9], [-44, 52, 1.2], [44, 57, 1.3], [68, 20, 1.0], [71, -18, 1.25], [-66, 16, 1.0], [-64, -36, 1.3], [-30, -66, 1.1], [33, -66, 0.95], [-38, 24, 0.8]];
/** Where lightning fell into wet sand and the splash turned to glass before it came down [x, z, radius]. */
export const CROWNS: P3[] = [[-12, 48, 1.3], [-47, 41, 1.0], [34, 23, 1.5], [60, 6, 1.1], [-24, -31, 1.45], [45, -29, 1.2], [-46, -53, 1.1], [22, -58, 0.95], [9, 62, 0.85], [-62, 20, 1.2]];
export const SISTER = { x: 62, z: -50 };
/** Pieces of the shell that lie where they fell [x, z, size, turn, tilt], and the fork that gives the choir its note. */
export const PIECES: [number, number, number, number, number][] = [[10.5, 7.5, 2.5, 0.6, 0.34], [-9.5, 9, 1.9, 3.4, 0.24], [-17.5, 4.5, 2.9, 2.5, 0.42], [15.5, 13, 1.3, 1.2, 0.2], [-13.5, 15.5, 1.1, 5, 0.3]], FORK: P2 = [9, -62.5];

function shape(x: number, z: number, h: number): number {
  const d = Math.hypot(x, z); if (d < 74) { const dune = 4.5 + 0.55 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 1.6) + 0.4 * Math.sin(z * 0.16 + x * 0.05) - 1.1 * sm(44, 70, d); h = mix(dune, h, sm(56, 73, d)); }
  { const r = Math.hypot(x + 55, z + 12); h += 3.2 * (1 - sm(5, 24, r)) + 0.7 * sm(24, 12, r) * Math.sin(x * 0.5 + z * 0.3); }
  // the egg lies in a nest of heaved ground, open to the south
  const ex = x - EGG.x, ez = z - EGG.z, e = Math.hypot(ex / 1.05, ez), back = sm(6, -10, ez + Math.abs(ex) * 0.15); h += (3.4 * back + 1.1) * sm(33, 17, e) * (1 - sm(3.5, 8, 9.5 - Math.abs(ex)) * sm(2, 8, ez)); if (e < 17) h = mix(EGG.floor, h, sm(13.5, 16.5, e));
  for (const q of TALL) { const r = Math.hypot(x - q.x, z - q.z); if (r < q.w * 3.4) h += q.w * 0.42 * (1 - sm(0, q.w * 3.4, r)) * (1 + 0.35 * Math.sin(Math.atan2(z - q.z, x - q.x) * 3 + q.x)); }
  h = road(x, z, h, [[2, 30, 4.6], [2, 12, 4.5], [2, -8, EGG.floor]], 2.6, 3.5); for (const m of [EYE, ...MIRRORS]) { const r = Math.hypot(x - m[0], z - m[1]); if (r < 8) h = mix(4.6, h, sm(3, 8, r)); }
  // nothing may stand in the way of the right path of the light
  const way = along(x, z, [EYE, ...MIRRORS].map((m): P3 => [m[0], m[1], 5.3])); if (way.d < 4 && h > 5.3) h = mix(5.3, h, sm(1.5, 4, way.d));
  const s = Math.hypot(x - STILL.x, z - STILL.z); if (s < STILL.r + 4) h = mix(STILL.y - 0.9 * sm(STILL.r, STILL.r - 2, s), h, sm(STILL.r + 0.5, STILL.r + 4, s));
  const c = Math.hypot(x - 9, z + 67); if (c < 15) h = mix(4.2, h, sm(8.5, 15, c));
  return h;
}

function build(i: Island, t: Tools) {
  const W = (x: number, z: number): P2 => [i.x + x, i.z + z], H = (x: number, z: number) => i.height(i.x + x, i.z + z);
  // ── great shards ──
  for (const q of TALL) { const y = H(q.x, q.z); for (let k = 0; k < 4; k++) { const u = (k + 0.5) / 4, [a, b] = W(q.x + q.lx * u * u, q.z + q.lz * u * u); t.solid(cyl(a, b, k ? y + q.h * (u - 0.125) : y - 2, y + q.h * (u + 0.125), q.w * (k > 2 ? 0.55 : 0.92))); } const [a, b] = W(q.x, q.z); t.keep(a, b, q.w * 2.2); for (let k = 0; k < 3; k++) { const g = k * 2.1 + q.x, r = q.w * (1.5 + 0.35 * k), [e, f] = W(q.x + Math.cos(g) * r, q.z + Math.sin(g) * r); put(i, t, 'crystal', { x: e, z: f, h: q.h * 0.11 + 1.1 - k * 0.3, r: 1.5, n: 7, col: q.c, col2: half(q.c, half(q.c, q.c2)), glow: 0.42, open: 0.7, seed: 11 + k + Math.round(q.h) }); } }
  { const q = TALL[0], [a, b] = W(q.x - 9, q.z + 6); t.sight('struck', 'Where It Strikes', 'The sand here has been hit ten thousand times. At night it still holds out its hand.', a, b, 9); t.noise('hum', i.x + q.x, 9, i.z + q.z, 34, 0.6); }

  // ── the egg ──
  const C = W(EGG.x, EGG.z), N = 26; for (let k = 0; k < N; k++) { const a = ((k + 0.5) / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = c * (EGG.rx - 2.4), z = s * (EGG.rz - 2.4); if (s > 0 && Math.abs(x) < 3.9) continue; t.solid(box(C[0] + x, C[1] + z, EGG.floor - 2, EGG.floor + 15.5, 1.9, 1.95, -a)); } for (const s of [-1, 1]) t.solid(box(C[0] + s * 4.6, C[1] + EGG.rz - 2.6, EGG.floor - 2, EGG.floor + 15, 1.3, 1.8, s * 0.3));
  for (let k = 0; k < 16; k++) { const a = ((k + 0.5) / 16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); t.solid(box(C[0] + c * 7.7, C[1] + s * 7.3, 21.6, 24.5, 2.9, 1.65, -a)); t.solid(box(C[0] + c * 11.6, C[1] + s * 11, 17.6, 21.6, 2.0, 2.4, -a)); }
  t.keep(...C, 19); { const [x, z] = W(2, -15); put(i, t, 'pool', { x, z, y: EGG.floor + 0.14, r: 3.6, edge: blob(3.7, 3.4, 3), tint: 0x8a6ae0, depth: 0.5, glow: 0.7, rim: 0.3 }); t.zone({ k: 'heal', x, z, r: 3.4, y0: 3, y1: 7, p: 4 }); t.sight('egg', 'The Open Egg', 'Dull as a potato outside. Somebody cracked it, and the sky fell in love.', x, z, 9); t.lamp(x, EGG.floor + 5, z, { c: [0.5, 0.3, 0.85], r: 17, size: 0, day: 0.55 }); t.lamp(i.x + 2, EGG.floor + 3, i.z - 25, { c: [0.25, 0.6, 0.6], r: 12, size: 0, day: 0.4 }); put(i, t, 'motes', { k: 'glints', x, y: EGG.floor, z, rx: 10, h: 15, n: 60, col: 0xd8c0ff, size: 0.09 }); t.noise('hum', x, EGG.floor + 3, z, 30, 1.1); put(i, t, 'beam', { x, y: 24, z, len: 20, w: 2.6, n: 6, r: 2.4 }); }
  for (const [x, z, r] of PIECES) { const [a, b] = W(x, z), y = H(x, z); t.solid(cyl(a, b, y - 1, y + 0.25 + r * 0.24, r * 0.86)); t.keep(a, b, r + 0.6); }
  // nothing grows in there, and the way in from the beach stays open
  for (let r = 1; r < 13; r += 1.9) t.trail(...Array.from({ length: 19 }, (_, k): P2 => [EGG.x + Math.cos(k / 2.9) * r, EGG.z + Math.sin(k / 2.9) * r * 0.94])); t.trail([4, 84], [3, 72], [5, 60], [2, 50], [3, 38], [2, 26]); for (let z = 30; z < 78; z += 6) t.keep(i.x + 3, i.z + z, 4.5);
  // the heart: a door of crystal in the back wall, and what it keeps
  { const [x, z] = W(HEART[0], HEART[1] + 1.2); t.secret('moonpearl', x, z, EGG.floor); t.keep(x, z, 2); }
  // ── the fallen needle and the rim ──
  for (let k = -MORE[0]; k < CUTS + MORE[1]; k++) { const u = (k + 0.5) / CUTS, [a, b] = NEEDLE, [x, z] = W(mix(a[0], b[0], u), mix(a[1], b[1], u)), y = Math.min(b[2] + 0.3, mix(a[2], b[2], (k + 1) / CUTS)); t.solid(box(x, z, y - 1.6, y, 1.5, 0.34, Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])))); } for (let k = 0; k < 7; k++) t.keep(i.x + mix(NEEDLE[0][0], NEEDLE[1][0], k / 6), i.z + mix(NEEDLE[0][1], NEEDLE[1][1], k / 6), 3.4);
  { const [x, z] = W(EGG.x + 6.4, EGG.z + 4.4); t.sight('rim', 'The Rim of the Egg', 'From up here one sees the whole quarrel between sand and sky. Then one jumps in.', x, z, 4.5, 24.5); t.trail([40, 22], [36, 16], [34, 13]); }

  // ── the old eye and its mirrors ──
  { const [x, z] = W(...EYE); t.solid(cyl(x, z, 3, 7.0, 0.9), cyl(x, z, 3, 5.0, 1.7)); t.keep(x, z, 4); t.sight('eye', 'The Old Eye', 'It caught a sunbeam long ago and has been very careful with it since.', x, z, 9); t.riddle('the old eye', i.x + 54, i.z + 36, 5); put(i, t, 'plaque', { x: i.x + 53.6, z: i.z + 28, yaw: -2.2, s: 1.1, glow: 0x7fe8dc }); t.spot({ x: i.x + 53.6, z: i.z + 28, r: 2, label: 'Read the stone', icon: 'read', deed: 'glassread', n: 0 }); t.lamp(x, LIGHT, z, { c: [0.5, 0.7, 0.7], r: 9, size: 0.7, day: 0.3 }); }
  MIRRORS.forEach((m, k) => { const [x, z] = W(...m); t.solid(cyl(x, z, 3, 5.15, 1.5), cyl(x, z, 3, LIGHT - 1.1, 0.5)); t.keep(x, z, 3.4); t.spot({ x, z, r: 2.6, label: ['Turn the first mirror', 'Turn the second mirror', 'Turn the third mirror', 'Turn the last mirror'][k], icon: 'use', deed: 'glassturn', n: k }); });
  t.trail(EYE, [36, 40], MIRRORS[0], [0, 47], MIRRORS[1], [-32, 26], MIRRORS[2], [-18, 12], MIRRORS[3], [2, 8], [2, -6]);

  // ── the lightning wood ──
  for (const [x, z, h] of WOOD) { const [a, b] = W(x, z), y = H(x, z); t.solid(cyl(a, b, y - 1, y + h * 0.7, 0.3 + h * 0.035)); t.keep(a, b, 2); t.lamp(a, y + h * 0.5, b, { c: [0.3, 0.34, 0.62], r: 4 + h * 0.6, size: 0 }); } { const [x, z] = W(-54, -11); t.sight('wood', 'The Lightning Wood', 'Each of these trees grew in less than a second, and from the top down.', x, z, 11); t.riddle('the lightning wood', i.x - 44, i.z + 4, 5); t.noise('hum', x, 6, z, 26, 0.5); t.spot({ x: i.x - 55, z: i.z - 8, r: 2.3, label: 'Touch the tallest tree', icon: 'hand', deed: 'glasstree' }); t.trail([-35, 9], [-44, 2], [-52, -5], [-57, -12], [-50, -20], [-30, -26]); put(i, t, 'motes', { k: 'glints', x, y: 4, z, rx: 13, h: 9, n: 46, col: 0xbfd8ff, size: 0.07 }); }

  // ── the choir ──
  CHOIR.forEach(([x, z, h], k) => { const [a, b] = W(x, z), y = H(x, z); t.solid(cyl(a, b, y - 1, y + h * 0.9, 0.3 + h * 0.075)); t.keep(a, b, 1.6); t.spot({ x: a, z: b, r: 1.4 + h * 0.13, label: 'Touch the singer', icon: 'hand', deed: 'glasssing', n: k }); t.lamp(a, y + h * 0.6, b, { c: [0.28, 0.5, 0.52], r: 5, size: 0 }); }); { const [x, z] = W(9, -65); t.sight('choir', 'The Glass Choir', 'Six singers who never learned to stand in order. Hum something and they join in.', x, z, 8); t.riddle('the glass choir', i.x + 9, i.z - 64, 4); t.keep(i.x + 9, i.z - 56, 5); t.keep(i.x + 9, i.z - 49, 4); t.secret('pearl', i.x + 9, i.z - 69); put(i, t, 'plaque', { x: i.x + 1.5, z: i.z - 60.5, yaw: 0.5, s: 0.95, glow: 0x7fe8dc }); t.spot({ x: i.x + 1.5, z: i.z - 60.5, r: 1.8, label: 'Read the stone', icon: 'read', deed: 'glassread', n: 1 }); }

  { const [a, b] = W(...FORK), y = H(...FORK); t.solid(cyl(a, b, y - 1, y + 2.4, 0.42)); t.keep(a, b, 1.4); }

  // ── still water, soft shore, little sister ──
  { const [x, z] = W(STILL.x, STILL.z); put(i, t, 'pool', { x, z, y: STILL.y - 0.1, r: STILL.r, edge: blob(STILL.r, STILL.r * 0.86, 5), tint: 0x58bcc4, depth: 1.1, glow: 0.45, rim: 0.26 }); t.sight('still', 'The Still', 'So quiet that the stars come down at night to check their hats.', x + 7.5, z + 1, 5.5); t.keep(x, z, STILL.r + 1); put(i, t, 'life', { k: 'butterfly', x: x - 4, z: z + 5, r: 5, n: 7, col: 0xbfe8ff }); }
  { const [x, z] = W(-34, 62); t.sight('shore', 'The Soft Shore', 'Broken things, rounded by patience. Nobody has ever cut a foot here.', x, z, 9); t.trail([-22, 42], [-27, 52], [-32, 60]); }
  { const [x, z] = W(SISTER.x, SISTER.z); t.sight('sister', 'The Little Sister', 'Same egg, a thousand years behind. Please do not tap.', x, z, 6); t.riddle('the little egg', x - 6, z + 4, 4); t.solid(cyl(x, z, 0, H(SISTER.x, SISTER.z) + 3.5, 1.85)); t.keep(x, z, 4); t.spot({ x, z, r: 3.3, label: 'Listen to the egg', icon: 'use', deed: 'glassegg' }); put(i, t, 'rock', pile({ x: x + 4.5, z: z - 3, y: H(SISTER.x + 4.5, SISTER.z - 3), r: 2.6, h: 2.4, n: 6, seed: 5, moss: 0.1, cell: 0.5 })); put(i, t, 'rock', pile({ x: x - 3, z: z - 5, y: H(SISTER.x - 3, SISTER.z - 5), r: 2, h: 1.5, n: 5, seed: 8, moss: 0.1, cell: 0.5 })); }
  t.trail([45, 24], [56, 4], [58, -20], [57, -42]);

  // ── pipes of melted sand, and the man who counted ──
  for (const [a, b, r] of CROWNS) { const [x, z] = W(a, b), y = H(a, b); t.solid(cyl(x, z, y - 1, y + 0.4, r * 0.7)); t.keep(x, z, r + 0.8); }
  for (const [a, b, q] of PIPES) { const [x, z] = W(a, b), y = H(a, b); t.solid(cyl(x, z, y - 1, y + 1.5 * q, 0.3 + 0.22 * q)); t.keep(x, z, 1.9); }
  { const C = CAMP, at = (r: number, f: number) => { const q = from(C.x, C.z, C.yaw, r, f); return { p: W(q[0], q[1]), y: H(q[0], q[1]) }; }, a = at(0, 0), b = at(2.9, 0.4), c = at(1.5, 3.4); t.solid(cyl(a.p[0], a.p[1], a.y - 1, a.y + 8, 0.28)); t.solid(box(b.p[0], b.p[1], b.y - 0.5, b.y + 0.82, 1.05, 0.42, C.yaw)); for (const [r, f] of [[0, 0], [2.5, 0], [2, 3], [-1.5, 2.5]]) { const k = at(r, f); t.keep(k.p[0], k.p[1], 2.8); }
    put(i, t, 'junk', { k: 'chair', x: b.p[0] + 0.5, z: b.p[1] + 1.15, yaw: C.yaw + 0.5 }); { const k = at(4.6, 1.6); put(i, t, 'junk', { k: 'crates', x: k.p[0], z: k.p[1], yaw: 1.2 }); } t.sight('camp', 'The Patient Man', 'He wanted to know how often it strikes. His notes stop on a very good page.', c.p[0], c.p[1], 6); t.spot({ x: b.p[0], z: b.p[1], r: 2, label: 'Read the notebook', icon: 'read', deed: 'glassnotes' }); t.lamp(b.p[0], b.y + 1.2, b.p[1], { c: [0.4, 0.55, 0.75], r: 7, size: 0 }); t.noise('hum', a.p[0], a.y + 2, a.p[1], 12, 0.3); t.trail([5, 60], [11, 61], [16, 58]); }
}

export const GLASS: Isle = {
  line: 'The ground crunches politely.',
  shape, build,
  pal: { sand: 0xe9e1e4, sandWet: 0xaaa6ba, grass: 0x92b8a4, grass2: 0x66928c, rock: 0x7f7894, rock2: 0x4c4a6c },
  woods: { palms: 0, trees: 20, giants: 0, kinds: [['cypress', 3], ['pine', 1]], lush: 0.3, tropic: 0, high: 99 },
  mood: { haze: 0.75, fog: [0xc4ecec, 0.3], fogNight: [0x3c3a78, 0.42], sun: 0xfbfdff, sky: 0xe8f4ff, calls: [['glasschime', 7], ['gull', 1]], callsNight: [['glasschime', 5], ['glasshum', 2.5]] },
};
