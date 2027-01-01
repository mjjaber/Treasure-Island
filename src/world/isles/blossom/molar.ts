import type { Island } from '../../world';
import { carve, level, type Isle, type Tools } from '../../isle';
import { box, cyl } from '../../world';
import { cave, local, put } from '../stuff';
import { road, type Road } from './lay';

/**
 * Old Molar: a tableland like a worn tooth. People lived in its side, kept time on its crown, and painted what they saw: the night
 * the ninth lamp went out. Metres from the middle of the island.
 */
export const OM = {
  /** The bite marks on the crown: place, radius, height. */
  cusps: [[-6, -37, 14.5, 15.5], [31, -34, 14.5, 11.5], [31, 25, 15, 14], [-5, 30, 15, 17]] as [number, number, number, number][],
  dial: { x: 10, z: -2, y: 38.4, r: 7.4 },
  /** The signs around the dial, clockwise from north. */
  signs: ['sun', 'bird', 'fish', 'hand', 'wave', 'eye', 'boat', 'spiral', 'star', 'crab', 'moon', 'flame'], answer: 5, night: 10,
  /** The slot through the north face, from the beach up to the crown. */
  slot: [[6.5, -102, 3.9], [8, -93, 6], [13, -80, 12.5], [8, -68, 18], [15, -56, 23], [8, -45, 27.5], [13, -34, 31.5], [6, -24, 35.5], [6, -15, 38.3]] as Road,
  paint: [[9, -67.5, 18.1], [16, -69, 18.2], [23, -67, 18.3]] as Road,
  /** Painted slabs in the cave: middle, direction they face, width. */
  slabs: [[16.9, -66.35, 0.05, 3.2], [20.7, -65.5, -0.42, 2.9], [20.2, -70.25, Math.PI - 0.24, 3.8], [16.3, -71.1, Math.PI, 2.6]] as [number, number, number, number][],
  /** Rooms in the cliff: middle, half sizes, floor, height. The doors look west. */
  rooms: [[-11.4, -4.6, 2.6, 2.6, 26, 2.7], [-10.8, 1.4, 2.3, 2.7, 26, 3.3], [-11.5, 8, 2.7, 3, 26, 2.7], [-11, 14.6, 2.5, 2.9, 26, 3.1], [-10.3, -4.2, 1.9, 2.1, 28.7, 2.5], [-10.3, 9.3, 2, 2.7, 28.7, 2.6], [-9.9, 9.8, 1.6, 1.9, 31.3, 2.3]] as [number, number, number, number, number, number][],
  ladders: [[-14.55, -3.2, 26, 2.7], [-14.75, 6.6, 26, 2.7], [-12.85, 11.2, 28.7, 2.6]] as [number, number, number, number][],
  /** Warm air that carries you: place, from, to. */
  lifts: [[-21.8, -21, 25, 43.5], [6, 51, 25, 43.5], [-66.5, -39, 4, 28], [6.5, 18, 38, 56.5]] as [number, number, number, number][],
  birds: { x: -46, z: -22, y: 25.4 }, rocks: { x: 8, z: 61, y: 25.5 }, flute: { x: 38.5, z: -4, y: 40 }, cup: { x: 54, z: -9, y: 26 },
};
const ramp: Road = [[2, -98, 3], [-12, -78, 6], [-22, -60, 10.5], [-24, -47, 18], [-27, -36, 24.4], [-28, -18, 25.4], [-23, 3, 25.8]], south: Road = [[16, 101, 2.4], [23, 91, 8], [14, 82, 14], [5, 75, 20], [7, 67, 25.3]], sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Metres to the middle of the slot. */
export const slotGap = (x: number, z: number) => { let s = 99; for (let j = 1; j < OM.slot.length; j++) { const [ax, az] = OM.slot[j - 1], [bx, bz] = OM.slot[j], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); s = Math.min(s, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)); } return s; };
/** The outline of the crown: where the ground falls away, all the way round; over the houses it follows the roof of rock. [x, z, outwards x, outwards z, how much of it stands, how far out the foot lies]. */
export const crown = (h: (x: number, z: number) => number, n: number): [number, number, number, number, number, number][] => {
  const q: [number, number, number][] = []; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, c = Math.sin(a), d = -Math.cos(a), w = c < 0 && Math.abs((-32 / c) * d - 7.5) < 18; let r = 12; while (r < 70 && h(12 + c * r, -4 + d * r) > 36.5) r += 0.5; if (w) r = Math.max(r, -32.6 / c); let f = r; while (f < r + 5 && h(12 + c * f, -4 + d * f) > 31) f += 0.5; q.push([r, f - r, w ? 1 : 0]); }
  const at = (k: number) => q[(k + n * 4) % n], m = Math.max(1, Math.round(n / 60)); return q.map((_, k) => { const a = (k / n) * Math.PI * 2, c = Math.sin(a), d = -Math.cos(a); let r = 0, f = 0; for (let j = -m; j <= m; j++) { let b = 0; for (let e = -m; e <= m; e++) b = Math.max(b, at(k + j + e)[0]); r += b; f += at(k + j)[1]; } r /= m * 2 + 1; f /= m * 2 + 1; const x = 12 + c * r, z = -4 + d * r; return [x, z, c, d, sm(4.6, 9, slotGap(x, z)), f]; });
};
/** One room of clay: four walls with a doorway in the west, and a roof one can stand on. */
const room = (i: Island, t: Tools, [x, z, hx, hz, y, h]: [number, number, number, number, number, number]) => { const X = i.x + x, Z = i.z + z, d = 0.55, w = 0.22, top = y + h; t.solid(box(X + hx - w, Z, y - 0.5, top, w, hz), box(X, Z - hz + w, y - 0.5, top, hx, w), box(X, Z + hz - w, y - 0.5, top, hx, w), box(X - hx + w, Z - (hz + d) / 2, y - 0.5, top, w, (hz - d) / 2), box(X - hx + w, Z + (hz + d) / 2, y - 0.5, top, w, (hz - d) / 2), box(X, Z, top - 0.3, top, hx, hz), box(X - hx + w, Z, y + 1.95, top, w, d + 0.05), box(X + hx - 0.85, Z, y - 0.5, y + 0.44, 0.42, hz * 0.62)); };

export const MOLAR: Isle = {
  line: 'Worn flat by ten thousand years of weather. It still has a bit of a bite.',
  pal: { sand: 0xedcb98, sandWet: 0xc79a6c, grass: 0xd8b878, grass2: 0xa39a5e, rock: 0xdba87c, rock2: 0xa9624a },
  woods: { palms: 14, trees: 24, kinds: [['pine', 2], ['cypress', 1]], lush: 0.4, tropic: 0, high: 20 },
  mood: { haze: 1.25, fog: [0xf2c48c, 0.36], fogNight: [0x4a3a5c, 0.26], sun: 0xfff0d4, sky: 0xfff0e0, calls: [['omflute', 3], ['ombird', 1.2], ['omdust', 4]], callsNight: [['omflute', 2.4], ['omdrum', 1.1], ['owl', 0.7], ['cricket', 5]] },
  shape(x, z, h) {
    { const k = (1 - sm(-19.5, -15.5, x)) * sm(-64, -56, x) * (1 - sm(32, 42, Math.abs(z))); if (h > 25.4) h += (25.4 - h) * k; }
    if (x > -15 && x < 38 && z > -44 && z < 36) h = Math.max(h, 39.2); for (const [cx, cz, r, y] of OM.cusps) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1) h += y * (1 - d ** 2.3) ** 1.15; }
    h = level(x, z, h, OM.dial.x, OM.dial.z, 11, OM.dial.y, 8); h = road(x, z, h, ramp, 2.2, 6); h = road(x, z, h, south, 2, 6); h = level(x, z, h, OM.birds.x, OM.birds.z, 8, OM.birds.y, 5); h = level(x, z, h, OM.rocks.x, OM.rocks.z, 11, OM.rocks.y, 6); h = level(x, z, h, OM.cup.x, OM.cup.z, 8.5, OM.cup.y, 5); h = level(x, z, h, OM.flute.x, OM.flute.z, 4, OM.flute.y, 4);
    { const k = (1 - sm(-8, -6.2, x)) * sm(-20, -18, x) * sm(-10.5, -8.6, z) * (1 - sm(18.6, 20.5, z)); if (h > 26) h += (26 - h) * k; }
    { const d = Math.hypot(x - OM.cup.x, z - OM.cup.z); if (d < 3.4) h = Math.min(h, OM.cup.y - 1 + Math.max(0, d - 2) * 0.7); }
    h = carve(x, z, h, OM.slot, 3.3, 1.4); return carve(x, z, h, OM.paint, 2.9, 1.4);
  },
  build(i, t) {
    const X = i.x, Z = i.z, R = t.rng, w3 = (l: Road): [number, number, number][] => l.map(([x, z, y]) => [X + x, Z + z, y]);
    // ── the slot and the painted cave ──
    t.site('slot', X + 10, Z - 55, { y: 20 }); for (let k = 1; k < OM.slot.length; k++) { const a = OM.slot[k - 1], b = OM.slot[k]; for (const u of [0.1, 0.5, 0.9]) t.keep(X + a[0] + (b[0] - a[0]) * u, Z + a[1] + (b[1] - a[1]) * u, 5); } t.sight('slot', 'The Slow Crack', 'It opens by one finger every hundred years. Somebody has been marking it with fingers.', X + 12, Z - 51, 5, 25); t.noise('wind', X + 10, 30, Z - 46, 22, 0.5); for (const [x, y, z] of [[11, 33, -38], [11, 29, -50], [10.5, 25, -62]]) put(i, t, 'beam', { x: X + x, y, z: Z + z, len: 8, w: 0.9, n: 3, r: 1.3, col: 0xffdca0 }); put(i, t, 'motes', { k: 'dust', x: X + 11, z: Z - 50, y: 22, rx: 4, rz: 26, h: 12, n: 70, col: 0xffdcaa });
    for (let k = 1; k < OM.slot.length; k++) { const a = OM.slot[k - 1], b = OM.slot[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, m = Math.round(L / 2.6), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); for (let j = 0; j < m; j++) for (const e of [-1, 1]) { const u = (j + 0.5) / m, x = a[0] + (b[0] - a[0]) * u + nx * e * 2.15, z = a[1] + (b[1] - a[1]) * u + nz * e * 2.15, y = a[2] + (b[2] - a[2]) * u, g = i.height(X + x + nx * e * 1.6, Z + z + nz * e * 1.6); if (g > y + 1.3 && !(x > 10 && z < -64.5 && z > -72)) t.solid(box(X + x, Z + z, y - 1, Math.min(g, y + 5), L / m / 2 + 0.1, 0.32, yaw)); } }
    for (const [x, z, yaw, w] of OM.slabs) t.solid(box(X + x, Z + z, 17.5, 20.9, w / 2, 0.2, yaw));
    put(i, t, 'rock', cave({ line: w3([[13.4, -68.4, 18.2], ...OM.paint.slice(1)]), r: 2.8, h: 3.3, col: 0xd9b083, col2: 0xa8694a, thick: 1.5, end: 'shut', moss: 0.1, cell: 0.7, seed: 17 })); t.site('paint', X + 19, Z - 68, { y: 18.2 }); t.keep(X + 18, Z - 68, 6); t.lamp(X + 22.5, 19.6, Z - 66.6, { c: [0.85, 0.46, 0.18], r: 10, size: 0, day: 0.85 }); put(i, t, 'fire', { k: 'bare', x: X + 23.6, y: 18.35, z: Z - 67.2, s: 0.55, dark: true });
    t.sight('paint', 'The Painted Cave', 'Nine lamps, a dark night and a great many handprints. The red one is very small.', X + 20, Z - 68, 4); [[16.9, -67.6], [20.3, -66.7], [20, -69]].forEach(([x, z], n) => t.spot({ x: X + x, z: Z + z, y: 18.2, r: 1.5, label: ['Look at the first wall', 'Look at the second wall', 'Look at the last wall'][n], icon: 'map', deed: 'ompaint', n }));
    // ── the great sundial ──
    const D = OM.dial, dx = X + D.x, dz = Z + D.z; t.site('dial', dx, dz, { y: D.y, room: 10 }); t.keep(dx, dz, 12); t.solid(cyl(dx, dz, D.y - 1, D.y + 0.4, 6.35), cyl(dx, dz, D.y - 1, D.y + 0.8, 5.6), cyl(dx, dz, D.y, D.y + 1.6, 1.25)); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; t.solid(cyl(dx + Math.sin(a) * D.r, dz - Math.cos(a) * D.r, D.y - 1, D.y + 2, 0.56)); }
    t.sight('dial', 'The Great Sundial', 'Twelve stones and one long finger. It is right twice a day, and proud of it.', dx, dz, 8, D.y); t.spot({ x: dx, z: dz + 2.6, y: D.y + 0.8, r: 1.9, label: 'Push the stone hand', icon: 'hand', deed: 'omhand' }); { const a = 2.88, x = dx + Math.sin(a) * 9.6, z = dz - Math.cos(a) * 9.6, s = t.site('gong', x, z, { yaw: -a, room: 1.4 }); t.solid(box(s.x, s.z, s.y - 1, s.y + 2.2, 0.9, 0.2, s.yaw)); const [u, v] = local(s, 0, -1.1); t.spot({ x: u, z: v, r: 1.7, label: 'Ring the hour', icon: 'bell', deed: 'omring' }); } t.secret('chest4', dx + 3.6, dz + 2.2, D.y + 0.8); t.secret('moonpearl', dx - 3.4, dz - 2.4, D.y + 0.8); t.riddle('the big sundial', dx, dz, 9); t.lamp(dx, D.y + 2.4, dz, { c: [0.5, 0.42, 0.6], r: 12, size: 0, day: 0 });
    // ── houses in the cliff ──
    for (const q of OM.rooms) room(i, t, q); t.site('houses', X - 12, Z + 5, { y: 26 }); t.keep(X - 14, Z + 5, 15); t.keep(X - 34, Z + 3, 7); t.keep(X - 47, Z + 3, 6); for (const [x, z, y, h] of OM.ladders) put(i, t, 'ladder', { x: X + x, z: Z + z, y, yaw: -Math.PI / 2, h });
    put(i, t, 'rock', { bodies: [[-13.2, -6, 8, 6.6], [-13.6, 3.5, 7.6, 6.4], [-13.4, 13, 7.8, 6.6]].map(([x, z, rx, rz], k) => ({ x: X + x, y: 38 + (k % 2) * 0.3, z: Z + z, rx, ry: 2.3, rz, yaw: [0.06, -0.05, 0.08][k], e: 0.3, solid: true })), cell: 1.15, moss: 0.05, seed: 5, col: 0xecd5ae, col2: 0xc08a5e });
    t.sight('houses', 'Houses in the Cliff', 'Seven rooms, no stairs, and nobody was ever burgled. Or visited.', X - 17, Z + 4, 7); t.sight('high', 'The Highest Room', 'The cradle hangs by the window, so that the first thing anyone saw was the sea.', X - 9.9, Z + 9.8, 2.2, 31.3); t.spot({ x: X - 9.6, z: Z + 10.4, y: 31.3, r: 1.4, label: 'Read the wall', icon: 'map', deed: 'omwall' }); t.riddle('the houses in the cliff', X - 17, Z + 4, 9);
    for (const [x, y, z] of [[-12, 27.6, 1.4], [-11, 30, 9.3], [-13.6, 27.4, 8.2]]) t.lamp(X + x, y, Z + z, { c: [0.95, 0.5, 0.18], r: 7, size: 0, day: 0.03 }); t.site('hearth', X - 21, Z + 4, { y: i.height(X - 21, Z + 4), room: 2.5 }); put(i, t, 'fire', { k: 'camp', x: X - 21, z: Z + 4, s: 0.9 }); t.spot({ x: X - 19.4, z: Z + 5.2, r: 1.6, label: 'Warm your feet', icon: 'fire', deed: 'rest' });
    // ── warm air ──
    OM.lifts.forEach(([x, z, y0, y1], n) => { t.site('lift', X + x, Z + z, { n, y: i.height(X + x, Z + z), s: y1 - i.height(X + x, Z + z) }); t.zone({ k: 'lift', x: X + x, z: Z + z, r: 2.1, y0: y0 - 2, y1, p: 7.2 }); t.keep(X + x, Z + z, 3); t.noise('wind', X + x, y0 + 4, Z + z, 14, 0.5); });
    // ── the committee ──
    const B = OM.birds; t.site('committee', X + B.x, Z + B.z, { y: B.y, room: 6 }); for (let k = 0; k < 5; k++) { const a = -1.1 + k * 0.55, s = t.site('vulture', X + B.x + Math.sin(a) * 4.2, Z + B.z - Math.cos(a) * 4.2, { n: k, yaw: Math.PI - a, room: 1 }); t.solid(cyl(s.x, s.z, s.y - 1, s.y + [1.5, 1.1, 1.9, 1.2, 1.5][k], 0.55)); } t.solid(cyl(X + B.x, Z + B.z, B.y - 1, B.y + 0.75, 1.15)); t.sight('birds', 'The Bird Committee', 'They meet every day to discuss who is next. They are extremely polite about it.', X + B.x, Z + B.z, 6); t.spot({ x: X + B.x, z: Z + B.z + 1.9, r: 1.8, label: 'Bow to the committee', icon: 'hand', deed: 'ombow' });
    // ── rocks that have not fallen yet ──
    const K = OM.rocks; [[-5, 1.5, 1.9], [1.5, -4.5, 2.3], [6, 2.5, 1.6]].forEach(([x, z, s], n) => { const q = t.site('balance', X + K.x + x, Z + K.z + z, { n, s, yaw: R.range(0, 6), room: 3 }); t.solid(cyl(q.x, q.z, q.y - 1, q.y + s * 1.1, s * 0.62), cyl(q.x, q.z, q.y + s * 1.5, q.y + s * 2.6, s * 0.95)); }); t.sight('rocks', 'Rocks That Have Not Fallen Yet', 'Everybody who passes gives the big one a small push. It has become a tradition.', X + K.x, Z + K.z, 8); t.spot({ x: X + K.x + 1.5, z: Z + K.z - 1.9, r: 2, label: 'Push the big one', icon: 'hand', deed: 'ompush' }); t.riddle('the balanced rocks', X + K.x, Z + K.z, 9);
    // ── the flute ──
    const F = OM.flute; t.site('flute', X + F.x, Z + F.z, { y: F.y, yaw: -Math.PI / 2, room: 4 }); for (let k = 0; k < 5; k++) t.solid(cyl(X + F.x + 1.6, Z + F.z - 3 + k * 1.5, F.y - 2, F.y + 3.2 + [0.4, 1.6, 2.6, 1.4, 0.2][k], 0.55)); t.sight('flute', 'The Wind’s Flute', 'The wind made the holes and practises every day. It is getting better.', X + F.x, Z + F.z, 6, F.y); t.spot({ x: X + F.x + 0.2, z: Z + F.z + 0.5, r: 1.9, label: 'Cover a hole', icon: 'hand', deed: 'omflute' }); t.riddle('the wind’s flute', X + F.x, Z + F.z, 6); t.noise('wind', X + F.x + 1.6, F.y + 3, Z + F.z, 20, 0.8);
    // ── a cup of sky ──
    const C = OM.cup; put(i, t, 'pool', { x: X + C.x, z: Z + C.z, y: C.y - 0.12, r: 2.75, depth: 0.85, tint: 0x3f8fa0, rim: 0.5, glow: 0.25 }); t.zone({ k: 'heal', x: X + C.x, z: Z + C.z, r: 3.6, y0: C.y - 2, y1: C.y + 2.5, p: 7 }); put(i, t, 'rock', { bodies: [[2.9, 0.4, 1.5, 2.8, 2.6, 0], [1.6, 2.9, 2.4, 2.2, 1.4, 0.5], [1.5, -2.9, 2.3, 2.6, 1.4, -0.4], [1.4, 0, 2.9, 0.75, 3.4, 0]].map(([x, z, rx, ry, rz, yaw], k) => ({ x: X + C.x + x * 1.25, y: C.y + (k === 3 ? 3.5 : 1.2), z: Z + C.z + z * 1.15, rx, ry, rz, yaw, e: 0.35, solid: k < 3 })), cell: 0.62, moss: 0.3, seed: 8, col: 0xe2c296, col2: 0xb5744e }); put(i, t, 'motes', { k: 'glints', x: X + C.x, z: Z + C.z, y: C.y - 0.1, rx: 2.4, h: 1.2, n: 24, col: 0xbfe8ff }); t.lamp(X + C.x, C.y + 0.8, Z + C.z, { c: [0.24, 0.5, 0.66], r: 8, size: 0, day: 0.2 });
    t.sight('cup', 'A Cup of Sky', 'The only water on the island that does not taste of sea. Birds queue here, in order of age.', X + C.x, Z + C.z, 5); t.spot({ x: X + C.x - 3.3, z: Z + C.z, r: 1.7, label: 'Drink a little sky', icon: 'hand', deed: 'omdrink' });
    { const C = crown((x, z) => i.height(X + x, Z + z), 96); C.forEach(([x, z, c, d, k], n) => { const b = C[(n + 1) % 96], L = Math.hypot(b[0] - x, b[1] - z), mx = (x + b[0]) / 2, mz = (z + b[1]) / 2; let o = 0; while (o < 9 && i.height(X + mx - c * (0.9 + o), Z + mz - d * (0.9 + o)) < 38.8) o += 0.5; const e = 0.45 * k - o / 2; if (k > 0.3 && L < 7) t.solid(box(X + mx + c * e, Z + mz + d * e, o ? 38 : 36.2, 39.3, L / 2 + 0.1, 1.35 * k + o / 2, Math.atan2(-(b[1] - z), b[0] - x))); }); }
    // ── what grows here, and what lies about ──
    let n = 0; for (let k = 0; k < 90 && n < 26; k++) { const q = t.find({ y: k % 3 ? [22, 42] : [3, 12], slope: 0.35, r: 1.5 }); if (!q) continue; const s = R.range(0.75, 1.45), h = 1.1 * s; t.site('cactus', q.x, q.z, { n: n++, s, yaw: R.range(0, 6), room: 1.3 }); t.solid(cyl(q.x, q.z, q.y - 1, q.y + h, 0.42 * s)); }
    for (const [x, z] of [[20, -95], [-36, 30]]) put(i, t, 'junk', { k: 'bones', x: X + x, z: Z + z, yaw: x }); put(i, t, 'life', { k: 'lizard', x: X + 4, z: Z + 60, r: 7, n: 4, col: 0xb0764a }); put(i, t, 'life', { k: 'lizard', x: X - 20, z: Z + 8, r: 6, n: 3, col: 0xd0a060 });
    put(i, t, 'life', { k: 'bird', x: X - 24, y: 34, z: Z + 4, r: 11, n: 6, col: 0x5a4650 }); put(i, t, 'life', { k: 'butterfly', x: X + 24, z: Z + 8, r: 7, n: 5, col: 0xf0a030 });
    // ── stones to find the way by, and the gate to the slot ──
    for (const [x, z] of [[-9.5, -79], [-19.5, -57.5], [-24.5, -33], [-31.5, -8], [-33, 22], [-25.5, 45], [-7.5, 59.5], [26, 90], [16.8, 80], [1.8, 73], [69, -7.5], [24, -6.6]]) { const s = t.site('cairn', X + x, Z + z, { s: R.range(0.85, 1.25), yaw: R.range(0, 6), room: 0.8 }); t.solid(cyl(s.x, s.z, s.y - 0.5, s.y + 0.85 * s.s, 0.4 * s.s)); }
    for (const e of [-1, 1]) { const s = t.site('gatestone', X + 6 + e * 2.9, Z - 103.2 + e * 0.5, { n: e, yaw: Math.PI + e * 0.16, room: 1.6 }); t.solid(box(s.x, s.z, s.y - 1, s.y + 3, 0.85, 0.35, s.yaw)); } { const y = i.height(X + 6, Z - 103.2); put(i, t, 'cloth', { k: 'flags', a: [X + 3.3, y + 3.4, Z - 103.7], b: [X + 8.7, y + 3.5, Z - 102.7], n: 9, sag: 0.5, cols: [0xb5482f, 0xf0dcb8, 0x3f6f78, 0xd99a3c] }); } t.keep(X + 6, Z - 103, 5); t.keep(X + 5, Z - 110, 5);
    // ── paths ──
    t.trail([4, -109], [6.5, -102], [8, -93], ...OM.slot.slice(2).map(([x, z]): [number, number] => [x, z]), [8, -8]); t.trail(...ramp.map(([x, z]): [number, number] => [x, z])); t.trail(...south.map(([x, z]): [number, number] => [x, z]), [8, 62]); t.trail([-23, 3], [-30, 24], [-28, 44], [-10, 56], [4, 60]); t.trail([-28, -18], [-38, -20], [-44, -20]); t.trail([-44, -23], [-58, -34]); t.trail([9, -67.5], [20, -68]); t.trail([18, -2], [30, -3], [37, -4]); t.trail([8, 6], [7, 15]); t.trail(...Array.from({ length: 13 }, (_, k): [number, number] => [OM.dial.x + Math.sin(k * 0.5236) * 7, OM.dial.z - Math.cos(k * 0.5236) * 7])); t.trail([-17, -7], [-17, 4], [-17, 14]); t.trail([-20, -5], [-19.5, 4], [-20, 13]); t.trail([92, -6], [76, -7], [64, -1], [55, -1.5], [50.5, -6]); t.trail([-21.8, -21], [-26, -18]);
  },
};
