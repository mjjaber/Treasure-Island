import type { Isle, Tools } from '../../isle';
import { box, cyl, Island } from '../../world';
import { cave, pile, put, stack } from '../stuff';
import { from, mix, P2, P3, road, sm, Span, spanAt, walkway } from './ground';

// ── the plan of The Three Widows: metres from the middle, angles as (cos, sin) on the map, so 0 = east and half pi = south ──
/** A woman of stone: her foot and its height, steps to the landing and from there to the balcony in her hands, where the landing is, where she looks, where the balcony ends. */
export interface Widow { x: number; z: number; y: number; n1: number; n2: number; mid: number; front: number; head: number; end: number; name: string }
export const WIDOWS: Widow[] = [
  { x: -30, z: 14, y: 7.4, n1: 28, n2: 22, mid: -0.06, front: 2.95, head: 5.31, end: 5.6, name: 'the eldest' },
  { x: 4, z: -36, y: 8.4, n1: 28, n2: 23, mid: 2.17, front: 7.87, head: 7.28, end: 8.15, name: 'the tall one' },
  { x: 34, z: 10, y: 6.4, n1: 27, n2: 19, mid: -2.148, front: 0.98, head: 3.08, end: 3.36, name: 'the youngest' },
];
export const RISE = 0.42, TREAD = 0.86;
/** How wide the cloak is at h metres above its foot. */
const CLOAK: [number, number][] = [[-5, 12.8], [0, 10.5], [5, 8.8], [11.8, 7.4], [16, 6.6], [21.5, 6.0], [30, 5.4]];
export const wide = (h: number) => { let k = 1; while (k < CLOAK.length - 1 && CLOAK[k][0] < h) k++; const [a, p] = CLOAK[k - 1], [b, q] = CLOAK[k]; return p + (q - p) * Math.max(0, Math.min(1, (h - a) / (b - a))); };
export const midY = (w: Widow) => w.y + w.n1 * RISE, topY = (w: Widow) => w.y + (w.n1 + w.n2) * RISE;
/** One walkable piece of the hem: angle at its middle, half its angle, distance from the middle, half its depth, height; k: 0 step, 1 landing, 2 balcony. */
export interface Hem { a: number; w: number; r: number; d: number; y: number; k: 0 | 1 | 2 }
export const hem = (w: Widow): Hem[] => {
  const L: Hem[] = [], at = (h: number) => wide(h) + 0.75; let a = w.mid - 2.2 / at(w.n1 * RISE); for (let k = w.n1; k > 0; k--) { const r = at(k * RISE), q = TREAD / r / 2; a -= q; L.unshift({ a, w: q, r, d: 1.05, y: w.y + k * RISE, k: 0 }); a -= q; }
  { const r = at(w.n1 * RISE), q = 2.2 / r / 1.5; for (let k = -1; k < 2; k++) L.push({ a: w.mid + k * q, w: q / 2, r: r + 0.1, d: 1.2, y: midY(w), k: 1 }); } a = w.mid + 2.2 / at(w.n1 * RISE); for (let k = 1; k <= w.n2; k++) { const h = (w.n1 + k) * RISE, r = at(h), q = TREAD / r / 2; a += q; L.push({ a, w: q, r, d: 1.05, y: w.y + h, k: 0 }); a += q; }
  const r = at((w.n1 + w.n2) * RISE) + 0.15, n = Math.ceil(((w.end - a) * r) / 1.45), q = (w.end - a) / n; for (let k = 0; k < n; k++) L.push({ a: a + (k + 0.5) * q, w: q / 2, r, d: 1.3, y: topY(w), k: 2 }); return L;
};
/** A point around a widow: angle, distance, height. */
export const round = (w: Widow, a: number, r: number, y = 0): P3 => [w.x + Math.cos(a) * r, w.z + Math.sin(a) * r, y];
/** Where her lamp is: held out over the edge of the balcony. */
export const lampOf = (w: Widow): P3 => round(w, w.front, wide(21) + 3.3, topY(w) + 1.25);
/** From whose hands to whose landing each bridge runs. */
export const SPANS: [number, number][] = [[0, 1], [1, 2], [2, 0]];
export const span = (k: number): Span => { const a = WIDOWS[SPANS[k][0]], b = WIDOWS[SPANS[k][1]]; return { a: round(a, a.head, wide(21) + 2.15, topY(a)), b: round(b, b.mid, wide(11.8) + 1.95, midY(b)), sag: 2.3, w: 1.6 }; };
/** Holes in the ground through which the sea breathes: a wind that carries one up to the landing. */
export const BREATH: P2[] = WIDOWS.map((w) => { const p = round(w, w.mid - 0.48, wide(11) + 3.05); return [p[0], p[1]]; });
export const CHAPEL = { x: -52, z: 46, yaw: 2.356, w: 3.9, l: 6.8, y: 4.5, h: 2.5 }, inChapel = (r: number, f: number) => from(CHAPEL.x, CHAPEL.z, CHAPEL.yaw, r, f);
/** The bells of five ships in the frame beside the chapel: place in the row, size, name. */
export const BELLS: { u: number; s: number; n: string }[] = [{ u: -2.5, s: 0.72, n: 'Second Supper' }, { u: -1.3, s: 1.05, n: 'Kind Regard' }, { u: 0, s: 0.86, n: 'Marigold Ann' }, { u: 1.25, s: 1.18, n: 'Old Gratitude' }, { u: 2.5, s: 0.64, n: 'Long Way Home' }];
/** The three ships the widows wait for, eldest first. */ export const THEIRS = [1, 2, 4];
export const FRAME = { r: 9.2, f: 3.2 }, DOOR = { x: 3, z: 1.2, y: 6 }, WEEP: P3[] = [[-38, -88, -2.1], [-35, -76, -1.7], [-29, -66, -0.9], [-23, -60, 0.9]], GULLS = { x: 60, z: -44, h: 17 }, BENCH = { x: -74, z: -12, yaw: 1.5 };
/** Seconds one lamp burns on its own. */ export const BURN = 80;

function shape(x: number, z: number, h: number): number {
  const d = Math.hypot(x, z); if (d < 80) h = mix(5.1 + 0.6 * Math.sin(x * 0.09 + 1) * Math.cos(z * 0.08) + 0.35 * Math.sin(x * 0.21 - z * 0.17) - 1.2 * sm(50, 78, d), h, sm(60, 79, d));
  for (const w of WIDOWS) { const r = Math.hypot(x - w.x, z - w.z), a = Math.atan2(z - w.z, x - w.x); h = mix(w.y + 0.25 * Math.sin(a * 5) * sm(13, 17, r), h, sm(14.5, 25 + 2.5 * Math.sin(a * 3 + w.x), r)); }
  { const r = Math.hypot(x - DOOR.x, z - DOOR.z - 5); h = mix(DOOR.y, h, sm(7.5, 14, r)); const q = Math.hypot(x - 3, z + 6); h = mix(DOOR.y, h, sm(6, 11, q)); }
  { const r = Math.hypot(x - CHAPEL.x, z - CHAPEL.z); h = mix(CHAPEL.y, h, sm(13, 20, r)); }
  h = road(x, z, h, [[3, 16, 6], [8, 40, 5], [6, 66, 3.6]], 2.4, 5); h = road(x, z, h, [[-38, 40, 4.8], [-20, 34, 5.4], [0, 22, 5.8]], 2, 5);
  // the gully of the weeping cave goes down below the sea
  for (let k = 1; k < WEEP.length; k++) { const a = WEEP[k - 1], b = WEEP[k], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(k === 1 ? -0.9 : 0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), q = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), y = a[2] + (b[2] - a[2]) * Math.max(0, t); if (q < 8 && h > y) h = mix(y, h, sm(4.2, 7, q)); }
  return h;
}

/** Bows of lost boats that stand like gateposts along the path from the beach [x, z, yaw, height], and towers of flat stones from everybody who ever waited here [x, z, height]. */
export const PROWS: [number, number, number, number][] = [[1.6, 69, -0.5, 2.9], [10.6, 65, 0.6, 2.4], [2.9, 56.5, -0.35, 2.3], [12.4, 52, 0.45, 3.1], [3.4, 43, -0.5, 2.7], [11.6, 38.5, 0.7, 2.2], [0.2, 31, -0.7, 2.5]];
export const CAIRNS: P3[] = [[44, 52, 1.5], [46.6, 50.2, 0.9], [42.2, 49.4, 0.65], [47.4, 53.8, 1.15], [41.6, 54.6, 0.8], [45, 56.6, 0.6], [-22, 48, 1.0], [-19.6, 49.4, 0.6]];

const K = 'The Three Widows/';
function build(i: Island, t: Tools) {
  const W = (x: number, z: number): P2 => [i.x + x, i.z + z], H = (x: number, z: number) => i.height(i.x + x, i.z + z);
  // ── the three of them ──
  WIDOWS.forEach((w, k) => {
    const [cx, cz] = W(w.x, w.z), top = topY(w); for (let q = -1; q < 7; q++) { const h = q * 3.6; t.solid(cyl(cx, cz, w.y + h - 1, w.y + h + 3.6, wide(h + 3.6) - 0.15)); } t.solid(cyl(cx, cz, top + 2, top + 14, 4.4)); t.keep(cx, cz, 14.5);
    for (const q of hem(w)) { const [x, z] = W(...(round(w, q.a, q.r).slice(0, 2) as P2)); t.solid(box(x, z, q.y - (q.k ? 0.7 : 1.1), q.y, q.d, q.w * q.r + 0.1, -q.a)); }
    const l = lampOf(w), [lx, lz] = W(l[0], l[1]); t.solid(cyl(lx, lz, top - 0.6, top + 1.35, 1.0)); { const p = round(w, w.front, wide(21) + 1.5); t.spot({ x: i.x + p[0], z: i.z + p[1], y: top, r: 2.6, label: ['Light the first lamp', 'Light the second lamp', 'Light the third lamp'][k], icon: 'fire', deed: 'widowlamp', n: k }); }
    // a stone at her feet that tells whom she waits for, next to the first step
    const a0 = hem(w)[0].a, p = round(w, a0 - 0.28, wide(0) + 2.2), yaw = Math.PI / 2 - a0 + 0.28 + Math.PI; put(i, t, 'plaque', { x: i.x + p[0], z: i.z + p[1], yaw, s: 1.15, glow: 0x8fd0ff }); t.spot({ x: i.x + p[0] + Math.cos(a0 - 0.28), z: i.z + p[1] + Math.sin(a0 - 0.28), r: 2, label: 'Read the stone', icon: 'read', deed: 'widowread', n: k });
    const [bx, bz] = BREATH[k], by = H(bx, bz); t.zone({ k: 'lift', x: i.x + bx, z: i.z + bz, r: 1.75, y0: by - 1, y1: midY(w) + 1.3, p: 8 }); t.noise('wind', i.x + bx, by + 3, i.z + bz, 20, 0.9); put(i, t, 'steam', { x: i.x + bx, z: i.z + bz, y: by - 0.3, r: 1.0, h: midY(w) - by + 1, n: 13, col: 0xdcecf6, dense: 0.34 }); put(i, t, 'motes', { k: 'dust', x: i.x + bx, y: by, z: i.z + bz, rx: 1.3, h: midY(w) - by, n: 26, col: 0xf4f8ff, size: 0.09 });
    for (let q = 0; q < 3; q++) { const a = a0 - 0.9 - q * 1.15, e = round(w, a, wide(0) + 2.6); put(i, t, 'rock', pile({ x: i.x + e[0], z: i.z + e[1], y: H(e[0], e[1]), r: 2.3, h: 2.1 - q * 0.3, n: 5, seed: 20 + k * 5 + q, moss: 0.5, cell: 1.0 })); }
  });
  { const w = WIDOWS[0], p = round(w, hem(w)[0].a, wide(0) + 3.4); t.sight('eldest', 'The Eldest', 'She started waiting first. Her head is heavy, but her lamp hand never shook.', i.x + p[0], i.z + p[1], 7); } { const w = WIDOWS[2], p = round(w, hem(w)[0].a, wide(0) + 3.4); t.sight('youngest', 'The Youngest', 'The wind has been at her hair for nine hundred years. She has stopped tidying it.', i.x + p[0], i.z + p[1], 7); }
  { const w = WIDOWS[1], p = round(w, w.front - 0.1, wide(21) + 1.5); t.sight('hands', 'In Her Hands', 'Out here, between her sleeves, it is quite still. One could tell her anything.', i.x + p[0], i.z + p[1], 4.5, topY(w)); }
  SPANS.forEach((_, k) => walkway(i, t, span(k))); { const p = span(0), { a, b } = p, u = 0.5, y = spanAt(p, u); t.sight('crossing', 'The Long Crossing', 'Do not look down. All right, one look. Lovely, is it not?', i.x + mix(a[0], b[0], u), i.z + mix(a[1], b[1], u), 5, y); }

  // ── the door between them ──
  { const [x, z] = W(DOOR.x, DOOR.z); put(i, t, 'rock', cave({ line: [[x, z - 1.2, DOOR.y], [x, z - 5.5, DOOR.y], [x + 0.4, z - 10, DOOR.y]], r: 2.5, h: 3.5, thick: 1.9, moss: 0.7, seed: 5, cell: 0.62 })); put(i, t, 'gate', { x, z: z + 0.2, y: DOOR.y, yaw: 0, w: 3, h: 2.5, t: 1.1, moss: 0.4 }); put(i, t, 'door', { x, z: z - 0.1, y: DOOR.y, key: K + 'open', w: 3.3, h: 3.9, t: 0.5, k: 'sink', glyph: 0x8fd0ff }); t.keep(x, z - 5, 10); t.keep(x, z + 7, 6);
    put(i, t, 'floor', { x, z: z + 6, y: DOOR.y + 0.08, w: 9.5, d: 9.5, round: true, worn: 0.5, moss: 0.5, slab: 1.55 }); t.sight('door', 'The Door of Three Ships', 'Three ships in the stone, all on the same wave. Whoever carved them was crying.', x, z + 5, 7); t.riddle('the door of three ships', x + 0.5, z + 9, 5); put(i, t, 'plaque', { x: x + 5.6, z: z + 4.2, yaw: -0.5, s: 1, glow: 0x8fd0ff }); t.spot({ x: x + 5.2, z: z + 5, r: 2, label: 'Read the stone', icon: 'read', deed: 'widowread', n: 3 });
    t.secret('relic2', x, z - 8, DOOR.y); put(i, t, 'fire', { k: 'candles', x: x - 1.5, z: z - 7.6, y: DOOR.y, n: 6, r: 0.5 }); put(i, t, 'fire', { k: 'candles', x: x + 1.7, z: z - 8.4, y: DOOR.y, n: 5, r: 0.4 }); put(i, t, 'motes', { k: 'glints', x, y: DOOR.y, z: z - 6, rx: 2, rz: 4, h: 3, n: 24, col: 0xffe0a8, size: 0.06 }); }

  // ── the chapel under an upturned ship ──
  { const C = CHAPEL, B = (r: number, f: number, hw: number, hd: number, y0: number, y1: number) => { const [x, z] = inChapel(r, f); t.solid(box(i.x + x, i.z + z, y0, y1, hw, hd, C.yaw)); }, at = (r: number, f: number) => { const [x, z] = inChapel(r, f); return [i.x + x, i.z + z] as P2; }; for (const s of [-1, 1]) { B(s * C.w, 0, 0.45, C.l, C.y - 1.5, C.y + C.h); B(s * (C.w + 1.25) / 2 + s * 0.15, C.l, (C.w - 1.1) / 2, 0.4, C.y - 1.5, C.y + C.h + 1); } B(0, -C.l, C.w, 0.45, C.y - 1.5, C.y + C.h + 1.4); B(0, 0, 1.2, C.l, C.y + 6, C.y + 7); for (const s of [-1, 1]) for (const f of [-3.0, -0.6, 1.8]) B(s * 2.1, f, 1.05, 0.26, C.y - 0.5, C.y + 0.5); B(0, -5.0, 1.3, 0.5, C.y - 0.5, C.y + 0.95); t.keep(...at(0, 0), 10); t.keep(...at(FRAME.r, FRAME.f), 4.5);
    put(i, t, 'floor', { x: at(0, 0)[0], z: at(0, 0)[1], y: C.y + 0.06, w: 7, d: 13, yaw: C.yaw, worn: 0.3, moss: 0.35, slab: 1.45 }); t.sight('chapel', 'The Chapel of the Lost', 'The last ship that did come back. They turned her over and sat down inside.', ...at(0, 0.6), 7); t.riddle('the upturned chapel', ...at(0, 10.5), 5); t.lamp(...([at(0, -3.6)[0], C.y + 3, at(0, -3.6)[1]] as P3), { c: [1, 0.62, 0.3], r: 11, size: 0, day: 0.5 });
    put(i, t, 'fire', { k: 'candles', x: at(-1.9, -5.2)[0], z: at(-1.9, -5.2)[1], y: C.y + 0.06, n: 9, r: 0.8 }); put(i, t, 'fire', { k: 'candles', x: at(2.1, -5.4)[0], z: at(2.1, -5.4)[1], y: C.y + 0.06, n: 7, r: 0.7 }); t.spot({ x: at(0, -3.9)[0], z: at(0, -3.9)[1], r: 1.8, label: 'Read the name boards', icon: 'read', deed: 'widowread', n: 4 }); t.spot({ x: at(2.1, 1.6)[0], z: at(2.1, 1.6)[1], r: 1.5, label: 'Sit for a while', icon: 'use', deed: 'rest', n: 0 });
    // five bells in a frame of ship's ribs
    for (const e of [-1, 1]) B(FRAME.r + e * 3.5, FRAME.f, 0.35, 0.35, C.y - 1, C.y + 3.6); BELLS.forEach((b, k) => { const [x, z] = at(FRAME.r + b.u, FRAME.f), y = C.y + 3.5 - 0.1 * b.u * b.u; put(i, t, 'bell', { x, z, y: y - 0.16, yaw: C.yaw, key: K + 'bell' + k, s: b.s * 1.5, bare: true }); const [u, v] = at(FRAME.r + b.u, FRAME.f + 0.9); t.spot({ x: u, z: v, r: 0.95, label: b.n, icon: 'bell', deed: 'widowbell', n: k }); }); { const [x, z] = at(FRAME.r, FRAME.f + 2.2); t.sight('bells', 'Five Bells, Five Ships', 'The sea gave the bells back. It is particular about what it keeps.', x, z, 5); } t.secret('moonpearl', ...at(FRAME.r, FRAME.f - 2.2)); }

  // ── the weeping cave, the tenants, the bench ──
  put(i, t, 'rock', cave({ line: WEEP.map(([x, z, y]): P3 => [i.x + x, i.z + z, y]), r: 3.6, h: 6.4, thick: 2, moss: 0.5, seed: 9, sky: 0.72, cell: 1.12 })); { const [x, z] = W(-25, -62); t.sight('weep', 'The Weeping Cave', 'Salt water drips from the roof, warm as tears. It hums when nobody is listening.', x, z, 6); t.riddle('the weeping cave', i.x - 14, i.z - 58, 5); t.noise('fall', x, 2, z, 18, 0.35); put(i, t, 'motes', { k: 'drips', x: i.x - 30, y: 0, z: i.z - 68, rx: 3.5, rz: 9, h: 5, n: 40, col: 0xbfe4ff }); put(i, t, 'motes', { k: 'fireflies', x: i.x - 29, y: 0.4, z: i.z - 67, rx: 3, rz: 8, h: 3.5, n: 26, col: 0x6fd0ff, size: 0.05 }); t.lamp(x - 4, 3, z - 5, { c: [0.16, 0.42, 0.62], r: 13, size: 0, day: 0.7 }); t.spot({ x, z, r: 2.4, label: 'Listen to the drops', icon: 'use', deed: 'widowlisten' }); t.secret('pearl', x + 1.5, z + 1.2); t.keep(i.x - 30, i.z - 69, 9); t.keep(i.x - 37, i.z - 84, 8); }
  { const [x, z] = W(GULLS.x, GULLS.z), y = H(GULLS.x, GULLS.z); put(i, t, 'rock', { ...stack({ x, z, y, h: GULLS.h, r: 4.4, lean: 0.1, seed: 4, moss: 0.25, cell: 1.22 }), far: true }); put(i, t, 'rock', { ...stack({ x: x + 7, z: z + 5, y: H(GULLS.x + 7, GULLS.z + 5), h: 9, r: 2.8, lean: 0.14, seed: 12, moss: 0.25, cell: 0.85 }), far: true }); t.keep(x, z, 7); t.keep(x + 7, z + 5, 4); t.sight('gulls', 'Ten Thousand Tenants', 'They pay no rent, they complain all day, and they would never live anywhere else.', x - 8, z + 4, 6.5); t.spot({ x: x - 7.5, z: z + 4, r: 2.6, label: 'Clap your hands', icon: 'hand', deed: 'widowclap' }); }
  { const [x, z] = W(BENCH.x, BENCH.z); t.sight('bench', 'Two Cups', 'One is empty. One is always full, and always warm. Nobody asks.', x, z, 5); t.riddle('the bench with two cups', x + 3, z + 2, 4); t.solid(box(x, z, 0, H(BENCH.x, BENCH.z) + 0.48, 1.05, 0.3, BENCH.yaw)); t.keep(x, z, 3.5); t.spot({ x, z, r: 2, label: 'Sit and look out', icon: 'use', deed: 'widowsit' }); put(i, t, 'junk', { k: 'lantern', x: x + 0.3, z: z + 1.7 }); }
  for (const [k, [a, b, , h]] of PROWS.entries()) { const [x, z] = W(a, b), y = H(a, b); t.solid(cyl(x, z, y - 1, y + h * 0.9, 0.55)); t.keep(x, z, 2); if (k % 2) t.lamp(x, y + h * 0.5, z, { c: [0.9, 0.5, 0.2], r: 6, size: 0 }); } for (const [a, b, h] of CAIRNS) { const [x, z] = W(a, b), y = H(a, b); t.solid(cyl(x, z, y - 1, y + h * 0.9, 0.22 + h * 0.14)); t.keep(x, z, 1.5); } t.trail([14, 46], [28, 50], [41, 52]);
  for (const [a, b] of [[6, 66], [7, 58], [8, 50], [8, 42], [6, 34], [5, 26]]) t.keep(i.x + a, i.z + b, 4.5);
  t.trail([6, 76], [6, 66], [8, 40], [3, 16], [3, 9]); { const s = WIDOWS.map((w) => round(w, hem(w)[0].a - 0.05, wide(0) + 2.2)); t.trail([3, 12], [-14, 26], [-32, 32], [-46, 26], [s[0][0] - 2, s[0][1] + 5], [s[0][0], s[0][1]]); t.trail([6, 9], [16, 0], [22, -14], [s[1][0] + 3, s[1][1]], [s[1][0], s[1][1]]); t.trail([5, 26], [18, 28], [28, 27], [s[2][0], s[2][1] + 1]); t.trail([22, -14], [38, -28], [52, -40]); t.trail([-32, 32], [-38, 38], inChapel(0, -9.5), inChapel(-7, -6), inChapel(-7, 6), inChapel(0, 9.5), inChapel(0, 6)); t.trail(inChapel(0, 9.5), inChapel(7, 8), inChapel(FRAME.r, FRAME.f + 2)); t.trail([-46, 26], [-60, 8], [-72, -9]); t.trail([-60, 8], [-54, -20], [-40, -40], [-20, -54], [-13, -58]); }
}

export const WIDOW: Isle = {
  line: 'Three women look past you, kindly.',
  shape, build,
  pal: { sand: 0xc9c2b4, sandWet: 0x7f7c7c, grass: 0x7f9468, grass2: 0x566f58, rock: 0x7c838c, rock2: 0x474e5a },
  woods: { palms: 0, trees: 26, giants: 0, kinds: [['pine', 4], ['cypress', 2]], lush: 0.8, tropic: 0, high: 99 },
  mood: { haze: 2.1, fog: [0xa8c0dc, 0.55], fogNight: [0x2c4a7c, 0.5], sun: 0xf0f2ff, sky: 0xdce8ff, calls: [['gull', 5], ['widowwind', 2.5], ['widowbuoy', 1.5]], callsNight: [['widowwind', 4], ['widowbuoy', 2.5], ['owl', 1]] },
};
