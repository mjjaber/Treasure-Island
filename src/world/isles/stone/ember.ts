import { lerp, TAU } from '../../../core/math';
import { Isle, level } from '../../isle';
import { box, cyl, Island } from '../../world';
import { local, P3, pile, put, putOn } from '../stuff';
import { arc, hush, lane, poles } from './land';

/**
 * Port Ember, where sand goes in and wonders come out. Three bottle kilns and a chimney as high as a mast stand in the meadow behind the town, a whale of glass
 * hangs over the square, and on the ridge stands one coloured window without a church.
 * Places are metres from the middle of the island.
 */
export interface Kiln { x: number; z: number; r: number; h: number; /** its mouth looks this way: angle from +x towards +z */ a: number }
export const KILNS: Kiln[] = [{ x: -52, z: -41, r: 4.3, h: 13, a: 0.12 }, { x: -38, z: -52, r: 4.9, h: 16.5, a: 1.5 }, { x: -25.5, z: -41.5, r: 4.2, h: 11.5, a: 2.9 }];
/** Half of the cold kiln's doorway, in radians. */
export const KGAP = 0.25;
export const COURT = { x: -39, z: -39, r: 8 }, FLUE = { x: -57, z: -57, y: 4, h: 25, r: 1.55, foot: 2.9, top: 2.15, lip: 2.95, a: 0.9, gap: 0.98 };
/** The one furnace for blowing, and the shelf for what came out of it. */
export const BLOW = { x: -42.5, z: -32.5 }, SHELF = { x: -34.6, z: -32.2, yaw: 0.25, n: 12 }, SMITH = { x: -52, z: -26, yaw: 0.35 };
export const HUES = [0xe2473a, 0x2f7fd6, 0xf0b030, 0x3fae6a, 0x9a58c8], NAMES = ['red', 'blue', 'gold', 'green', 'violet'], TUNE = [2, 0, 3, 1, 4], NOTES = [60, 64, 67, 71, 74];
export const BELLS = { x: -27, z: -20.5, yaw: 0.12, gap: 1.7, h: 3.1 };
export const WHALE = { up: 8.6, ring: 10.6, yaw: 0.7 };
export const mastAt = (i: Island, k: number): [number, number] => { const a = WHALE.yaw + Math.PI / 4 + (k * Math.PI) / 2; return [i.plaza.x + Math.cos(a) * WHALE.ring, i.plaza.z + Math.sin(a) * WHALE.ring]; };
export const GARDEN = { x: -59, z: -9, r: 8 }, WINDOW = { x: 29, z: -50, y: 30.5, yaw: -0.7 }, NEARLY: [number, number] = [-27, -60], COVE: [number, number] = [-26, -90.5];
const UP: P3[] = [[-9, -31, 5.5], [1, -18, 9], [9, -17, 13], [17, -26, 18.5], [22, -37, 24.5], [26, -46, 29.5]];
/** Where somebody hung up bottles to play on. */
export const TUNES: [number, number, number][] = [[-49.5, 17, 1.2], [-47.5, -12, 0.3], [21.5, -47.2, 0.8]];

export const EMBER: Isle = {
  line: 'Glass is only sand that has been shouted at.',
  shape: (x, z, h) => { h = level(x, z, h, COURT.x, COURT.z, 15, 4, 8); h = level(x, z, h, FLUE.x, FLUE.z, 5, 4, 5); h = level(x, z, h, GARDEN.x, GARDEN.z, 9, 4, 5); h = level(x, z, h, WINDOW.x, WINDOW.z, 5.5, WINDOW.y, 5); return lane(x, z, h, UP, 1.6, 4); },
  woods: { trees: 12, palms: 4, lush: 1 },
  mood: { haze: 1.35, fog: [0xf2b284, 0.34], fogNight: [0x4a2622, 0.45], sun: 1.1, calls: [['anvilfar', 2.6], ['glasstune', 1.2], ['hisshot', 1.1], ['gull', 1.4]], callsNight: [['chirp', 4], ['glasstune', 1.6], ['whale', 0.8], ['owl', 0.4]] },
  build(i, t) {
    const W = (x: number, z: number): [number, number] => [i.x + x, i.z + z], g = (x: number, z: number) => i.height(i.x + x, i.z + z);
    // ── three kilns shaped like bottles ──
    KILNS.forEach((q, k) => { const [x, z] = W(q.x, q.z), y = 4; t.site('kiln', x, z, { n: k, s: q.r, y }); t.keep(x, z, q.r + 2); if (k < 2) { t.solid(cyl(x, z, y - 1, y + q.h * 0.55, q.r)); t.lamp(x + Math.cos(q.a) * (q.r + 0.7), y + 1, z + Math.sin(q.a) * (q.r + 0.7), { c: [1, 0.44, 0.14], r: 12, size: 0, day: 0.3 }); t.lamp(x, y + q.h + 0.3, z, { c: [1, 0.5, 0.2], r: 14, size: 1.1, day: 0.15 }); return; }
      const n = 11, gap = KGAP; for (let j = 0; j < n; j++) { const w = (TAU - gap * 2) / n; t.solid(arc(x, z, q.a + gap + (j + 0.5) * w, 1.02, q.r - 0.9, q.r, y - 1, y + 7)); } const d = arc(x, z, q.a, 1, q.r - 0.45, q.r - 0.15, y - 1, y - 1); t.solid(d, cyl(x, z, y + 4.6, y + 8, q.r - 0.4)); putOn(i).gates.push({ key: 'ember door', solid: d, top: y + 2.4 }); t.secret('chest3', x - Math.cos(q.a) * 1.3, z - Math.sin(q.a) * 1.3, y); t.sight('cold', 'The Cold Kiln', 'They let it go out only once, to keep something in it that was finer than glass.', x, z, 2.6); t.lamp(x, y + 2.6, z, { c: [0.7, 0.5, 0.9], r: 7, size: 0, day: 0.7 }); });
    { const [x, z] = W(COURT.x, COURT.z); t.site('court', x, z, { y: 4, room: 15 }); t.bald(x, z, 7.4, 0.86); for (const k of KILNS) t.bald(i.x + k.x, i.z + k.z, k.r); t.bald(i.x + FLUE.x, i.z + FLUE.z, FLUE.foot); t.sight('kilns', 'The Three Sisters', 'Two of them never stop talking. The third one has not been warm for years.', x, z, 8); t.riddle('the three kilns', x + 2, z + 2, 9); }
    // the furnace with the small hole, a bench, and the shelf that fills
    { const [x, z] = W(BLOW.x, BLOW.z); t.site('furnace', x, z, { y: 4, yaw: 0.6 }); t.solid(cyl(x, z, 3, 6.1, 1.15)); t.lamp(x + 0.7, 5.2, z - 1.1, { c: [1, 0.5, 0.16], r: 9, size: 0.5, day: 0.4 }); t.spot({ x: x + 0.9, z: z - 1.7, r: 1.7, label: 'Blow some glass', icon: 'fire', deed: 'ember-blow' }); const [sx, sz] = W(SHELF.x, SHELF.z); t.site('shelf', sx, sz, { yaw: SHELF.yaw, y: 4 }); t.solid(box(sx, sz, 3, 6, 2.1, 0.24, SHELF.yaw)); t.sight('shelf', 'The Shelf of First Tries', 'Everybody in town made one. Nobody in town knows what theirs is.', sx - 0.4, sz - 1.8, 3.4); }
    // the chimney: an ash door at its foot, and a very warm wind inside
    { const F = FLUE, [x, z] = W(F.x, F.z); t.site('flue', x, z, { y: F.y, room: 5 }); t.keep(x, z, 4.5); const n = 8, gap = F.gap; for (let j = 0; j < n; j++) { const w = (TAU - gap) / n, a = F.a + gap / 2 + (j + 0.5) * w; t.solid(arc(x, z, a, 0.66, F.r, F.foot - 0.35, F.y - 1, F.y + 3)); } for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU; t.solid(arc(x, z, a, 0.66, F.r, F.top + 0.25, F.y + 2.5, F.y + F.h), arc(x, z, a, 1.0, F.r, F.lip, F.y + F.h - 0.4, F.y + F.h)); } t.zone({ k: 'lift', x, z, r: F.r - 0.1, y0: F.y - 0.5, y1: F.y + F.h + 1.7, p: 8.5 }); t.lamp(x, F.y + F.h + 0.6, z, { c: [1, 0.46, 0.16], r: 20, size: 1.5, day: 0.25 }); t.lamp(x, F.y + 1, z, { c: [1, 0.46, 0.16], r: 7, size: 0, day: 0.5 }); t.sight('flue', 'Inside the Long Chimney', 'The warm air wants to leave by the top. It takes visitors along.', x, z, 1.7); const a = F.a + 2.5; t.spot({ x: x + Math.cos(a) * 2.3, y: F.y + F.h, z: z + Math.sin(a) * 2.3, r: 1.2, label: 'Look into the tin box', icon: 'box', deed: 'ember-tin' }); t.site('tin', x + Math.cos(a) * 2.62, z + Math.sin(a) * 2.62, { y: F.y + F.h, yaw: a }); t.secret('relic2', x + Math.cos(F.a + 0.5) * 4.6, z + Math.sin(F.a + 0.5) * 4.6, F.y); t.riddle('the long chimney', x + 3, z + 3, 6); }
    // the smithy: a roof on four posts, an anvil, a fire and bellows as big as a bed
    { const S = SMITH, [x, z] = W(S.x, S.z), p = { x, z, yaw: S.yaw }; t.site('smith', x, z, { yaw: S.yaw, y: 4, room: 5 }); t.bald(x, z, 2.9, 0.9); for (const [a, b] of [[-3, -2.2], [3, -2.2], [-3, 2.2], [3, 2.2]]) { const [u, v] = local(p, a, b); t.solid(cyl(u, v, 3, 6.9, 0.16)); } const [fx, fz] = local(p, -1.7, 1), [ax, az] = local(p, 0.7, -0.3), [bx, bz] = local(p, 1.6, 1.3); t.solid(box(fx, fz, 3, 4.95, 0.95, 0.75, S.yaw), cyl(ax, az, 3, 4.9, 0.36), box(bx, bz, 3, 5, 0.95, 0.5, S.yaw)); t.lamp(fx, 5.4, fz, { c: [1, 0.42, 0.14], r: 9, size: 0, day: 0.4 }); { const [u, v] = local(p, 0.7, -1.3); t.spot({ x: u, z: v, r: 1.4, label: 'Hit the anvil', icon: 'hand', deed: 'ember-anvil' }); } { const [u, v] = local(p, 2.6, 0.6); t.spot({ x: u, z: v, r: 1.5, label: 'Pump the bellows', icon: 'up', deed: 'ember-bellows' }); } t.sight('smith', 'The Loudest Roof in Town', 'The smith is deaf in one ear and very happy in the other.', x, z, 4.4); put(i, t, 'junk', { k: 'barrel', x: local(p, -2.6, -1.3)[0], z: local(p, -2.6, -1.3)[1] }); }
    // ── a whale of glass over the square ──
    { const P = { ...i.plaza, y: i.height(i.plaza.x, i.plaza.z) }; t.site('whale', P.x, P.z, { y: P.y + WHALE.up }); for (let k = 0; k < 4; k++) { const [x, z] = mastAt(i, k); t.site('mast', x, z, { n: k, y: i.height(x, z) }); t.solid(cyl(x, z, P.y - 1, P.y + 12, 0.13)); } t.sight('whale', 'The Glass Whale', 'Blown in one breath by nine people. By night it goes for a swim. Nobody else does.', P.x - 4, P.z + 3.5, 6); t.spot({ x: P.x - 4.6, z: P.z + 4.2, r: 2, label: 'Listen to the whale', icon: 'eye', deed: 'ember-whale' }); }
    // ── five glass bells in a frame ──
    { const B = BELLS, [x, z] = W(B.x, B.z), p = { x, z, yaw: B.yaw }, y = g(B.x, B.z); t.site('bells', x, z, { yaw: B.yaw, y, room: 5 }); for (const e of [-1, 1]) { const [u, v] = local(p, e * 4.7, 0); t.solid(cyl(u, v, y - 1, y + B.h + 0.6, 0.2)); } HUES.forEach((_h, k) => { const [u, v] = local(p, (2 - k) * B.gap, 0.35); t.spot({ x: u, z: v, r: 0.95, label: `Ring the ${NAMES[k]} bell`, icon: 'bell', deed: 'ember-bell', n: k }); }); t.sight('bells', 'Five Bells of Glass', 'They know a tune. The whale knows it better.', x, z + 1.4, 5); t.riddle('the five glass bells', x, z - 3, 6); }
    // ── a garden where nothing has to be watered ──
    { const G = GARDEN, [x, z] = W(G.x, G.z); t.site('garden', x, z, { y: 4, room: G.r + 1 }); t.solid(cyl(x, z, 3, 8, 0.42)); t.sight('garden', 'The Glass Garden', 'Nothing here has to be watered. Please do not smell the roses too hard.', x + 2, z - 1, 7); t.spot({ x: x + 1, z: z - 1, r: 1.7, label: 'Shake the glass tree', icon: 'hand', deed: 'ember-tree' }); t.riddle('the garden of glass', x, z, 7); put(i, t, 'life', { k: 'butterfly', x, z, r: 6.5, n: 9, col: 0x6fc8e8 }); put(i, t, 'motes', { k: 'fireflies', x, y: 5, z, rx: 7.5, h: 3, n: 46, col: 0xffc890 }); t.lamp(x, 7, z, { c: [0.75, 0.55, 0.85], r: 13, size: 0 }); }
    // ── one window on the ridge ──
    { const w = WINDOW, [x, z] = W(w.x, w.z), p = { x, z, yaw: w.yaw }; t.site('window', x, z, { yaw: w.yaw, y: w.y, room: 5 }); for (const e of [-1, 1]) { const [u, v] = local(p, e * 2.55, 0); t.solid(box(u, v, w.y - 2, w.y + 6, 0.75, 0.55, w.yaw)); } t.solid(box(x, z, w.y - 2, w.y + 1.1, 1.9, 0.45, w.yaw), box(x, z, w.y + 1.1, w.y + 6.5, 1.9, 0.12, w.yaw)); const [u, v] = local(p, 0, 3.4); t.sight('window', 'The Window Without a Church', 'They finished the window first. The money finished soon after.', u, v, 5); const [a, b] = local(p, 0, 1.3); t.spot({ x: a, z: b, r: 1.8, label: 'Look through the glass', icon: 'eye', deed: 'ember-pane' }); t.lamp(...[x, w.y + 3.4, z] as P3, { c: [0.8, 0.5, 0.5], r: 11, size: 0 }); }
    // ── bottles to play on ──
    for (const [k, [a, b, w]] of TUNES.entries()) { const [x, z] = W(a, b), y = i.height(x, z), p = { x, z, yaw: w }; t.site('bottles', x, z, { yaw: w, n: k, y }); for (const e of [-1.5, 1.5]) { const [u, v] = local(p, e, 0); t.solid(cyl(u, v, y - 1, y + 2.1, 0.11)); } const [u, v] = local(p, 0, 0.9); t.spot({ x: u, z: v, r: 1.8, label: 'Play the bottles', icon: 'hand', deed: 'ember-bottles', n: k }); }
    // ── the heap of things that were nearly something, and the beach where glass goes to rest ──
    { const [x, z] = W(...NEARLY); t.site('nearly', x, z, { y: i.height(x, z), room: 3 }); t.solid(cyl(x, z, 2, i.height(x, z) + 1, 1.7)); t.sight('nearly', 'The Heap of Nearly', 'Every piece in it was nearly a vase.', x + 1.8, z + 1.8, 3.6); t.spot({ x: x + 1.5, z: z + 1.9, r: 1.7, label: 'Rummage in it', icon: 'hand', deed: 'ember-nearly' }); }
    { const [x, z] = W(...COVE); t.site('cove', x, z, { room: 5 }); t.sight('cove', 'Sea Glass Beach', 'Every broken bottle comes home in the end. The sea has only taken the corners.', x, z, 6); t.spot({ x: x + 1, z: z + 1, r: 2.2, label: 'Pick the nicest one', icon: 'hand', deed: 'ember-seaglass' }); put(i, t, 'motes', { k: 'glints', x, y: i.height(x, z) + 0.2, z, rx: 6, rz: 3, h: 0.5, n: 40, size: 0.035 }); const [u, v] = W(COVE[0] + 7.5, COVE[1] - 1); put(i, t, 'rock', { ...pile({ x: u, z: v, y: i.height(u, v), r: 2.4, h: 1.8, n: 6 }), cell: 0.5 }); }
    for (const p of poles(i, t, [[-33.5, -13], [-31, -24.5], [-36, -29]], 2.6)) { t.site('light', p[0], p[2], { y: p[1] }); t.lamp(p[0], p[1] + 2.3, p[2], { c: [0.9, 0.5, 0.26], r: 9, size: 0.7 }); }
    t.trail([-28, -3], [-31, -14], [-34, -26], [-38, -36]); t.trail([-38, -36], [-46, -50], [-53, -54]); t.trail([-36, -12], [-46, -10], [-55, -9]); t.trail(...UP.map(([a, b]): [number, number] => [a, b])); t.trail([-31, -20], [-20, -28], [-9, -31]); t.trail([-31, -52], [-27, -66], [-26, -84]); t.trail([-41, -34], [-48, -29]);
    t.trail([lerp(-25, -50, 0.5), 15], [-49, 18]); hush(i);
  },
};
