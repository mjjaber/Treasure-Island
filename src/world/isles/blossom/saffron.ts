import { carve, level, type Isle } from '../../isle';
import { box, cyl } from '../../world';
import { blob, cave, local, put } from '../stuff';
import { lampNo, road, type Road } from './lay';

/**
 * Saffron Hollow: one tree stood here that was older than the sea. It fell up, people say. What is left is the stump, as high as a
 * church, and somebody used to live in it. In the field five scarecrows are afraid of five things. Metres from the middle of the island.
 * Angles in the trunk: 0 = the door (south), growing towards the east; a point is (sin a, cos a).
 */
const C = { x: 0, z: 9, y: 25 };
/** Height of the broken rim, by angle. */
const RIM: [number, number][] = [[0, 18.4], [0.45, 16.6], [0.8, 14.4], [1.6, 14.1], [2.1, 15.4], [2.5, 19.5], [3, 25.5], [3.4, 30.5], [3.9, 25], [4.45, 32], [4.95, 22.8], [5.25, 19.1], [6.1, 19.1], [6.2832, 18.4]];
export const rimAt = (a: number) => { a = ((a % 6.2832) + 6.2832) % 6.2832; let k = 1; while (RIM[k][0] < a) k++; const [p, q] = [RIM[k - 1], RIM[k]], t = (a - p[0]) / (q[0] - p[0]); return p[1] + (q[1] - p[1]) * t * t * (3 - 2 * t); };
export const SH = {
  hollow: C, ri: 6.6, ro: 8.8,
  /** The stair inside: three runs of steps [first angle, height before], each of 18 steps. */
  runs: [[0.9, 0], [5.2, 6.5], [9.5, 13]] as [number, number][], step: 0.115, rise: 6.5 / 18,
  /** Floors: from angle, to angle, height, inner and outer radius. */
  floors: [[2.97, 5.2, 6.5, 2.4, 6.7], [7.27, 9.5, 13, 2.4, 6.7], [11.57, 12.5, 19.3, 4.6, 9.7]] as [number, number, number, number, number][],
  plank: 12.03, heaps: [[-7.6, 22.2, 2.9], [41, 20.5, 2], [-17, 46, 2.2], [66, 2.5, 1.9]] as [number, number, number][],
  mill: { x: 12, z: 58, y: 20 }, field: { x: 58, z: 10, y: 15 }, ring: { x: -55, z: -12, y: 16 }, hives: { x: 58, z: -35, y: 16 }, orchard: { x: -26, z: 52, y: 11 }, press: { x: -33, z: 45, y: 11 }, kiln: { x: 80, z: 32, y: 12.5 }, snag: { x: 58, z: 45, y: 18 },
  /** Scarecrows: place, and what they fear (the eighth of a turn they must look at). 0 singed: the kiln, 1 pecked: the crows' tree, 2 tied up: the windmill, 3 with a lamp: the dark in the hollow, 4 veiled: the bees. */
  crows: [[63.2, 14.2, 5], [58.4, 17, 4], [51.6, 12.2, 3], [53.6, 4, 2], [62, 4.6, 0]] as [number, number, number][],
  /** Big mushrooms in a ring: offset, height, how hard they throw you. The last one is the giant in the middle. */
  caps: [[6.1, 0.2, 0.45, 8.5], [4.6, 4.4, 1, 9.4], [0.6, 6.2, 0.46, 8.2], [-4, 4.8, 1.25, 10.4], [-6.2, 0.4, 0.48, 8.6], [-4.6, -4.3, 1.1, 9.6], [0.2, -6, 0.8, 8.8], [4.6, -4.2, 1.3, 11], [0, 0, 4.6, 0]] as [number, number, number, number][],
  /** Stone foxes: place; each nose points to the next. The last one lies in the den. */
  foxes: [[-12, 82], [-46, 33], [-63, 4], [-43, -29], [-25.5, -31], [-7.5, -14.6]] as [number, number][],
  den: [[-22, -26, 15.2], [-15, -20.5, 15.1], [-8, -15, 15.1]] as Road,
  trees: [[-14, 47], [-20, 57.5], [-27, 62], [-36, 58.5], [-41, 51], [-22, 44.5], [-38, 39.5], [-28.5, 53]] as [number, number][],
};
const up: Road = [[4, 93, 2.2], [-2, 82, 6.5], [-8, 73, 10.8], [1, 66, 15.2], [7.5, 60, 19.6], [10, 50, 20.4], [5, 37, 22], [1, 27, 24.8], [0, 20, 25]];
const east: Road = [[2, 24, 24.9], [20, 22, 23], [34, 17, 19], [47, 12, 15.6], [54, 10, 15]], north: Road = [[58, -27, 16], [50, -37, 16], [34, -34, 16.4], [16, -31, 17.2], [0, -28, 17.4], [-12, -30, 16], [-23.5, -28, 15.2], [-36, -22, 14.6], [-47, -15, 16]], west: Road = [[-57, -3, 15], [-57, 13, 12.6], [-45, 30, 11.4], [-35, 41, 11]], back: Road = [[-14, 54, 11.3], [-4, 60, 14.2], [3, 63, 16.6]];

export const SAFFRON: Isle = {
  line: 'The tree is gone. What is left of it still keeps the rain off a whole village of leaves.',
  pal: { grass: 0xd0a94c, grass2: 0xa8743a, rock: 0x94806e, rock2: 0x6a584e, sand: 0xe8cb94 },
  woods: { palms: 5, trees: 112, kinds: [['bloom', 9], ['pine', 1.2]], lush: 1.2, tropic: 0 },
  mood: { haze: 1.15, fog: [0xf3c878, 0.34], fogNight: [0x6a4a3c, 0.26], sun: 0xfff0d2, sky: 0xfff2dc, calls: [['shrustle', 7], ['shbuzz', 3], ['chirp', 2.5], ['warble', 1.2], ['shcreak', 1.2]], callsNight: [['owl', 2.2], ['shrustle', 4], ['shknock', 0.5], ['shcreak', 1.4]] },
  shape(x, z, h) {
    const { mill: M, field: F, ring: R, hives: H, orchard: O, kiln: K, snag: S } = SH;
    for (const l of [up, east, north, west, back]) h = road(x, z, h, l, 1.9, 5);
    h = level(x, z, h, C.x, C.z, 14, C.y, 7); h = level(x, z, h, M.x, M.z, 6, M.y, 6); h = level(x, z, h, F.x, F.z, 10.5, F.y, 6); h = level(x, z, h, R.x, R.z, 9, R.y, 6); h = level(x, z, h, H.x, H.z, 8, H.y, 6); h = level(x, z, h, O.x, O.z, 14, O.y, 6); h = level(x, z, h, K.x, K.z, 4.5, K.y, 5); h = level(x, z, h, S.x, S.z, 4, S.y, 5); h = carve(x, z, h, [[-9, -15.8, 15.1], [-7.6, -14.7, 15.1]], 3.4, 1.4); return carve(x, z, h, SH.den, 2.9, 1.5);
  },
  build(i, t) {
    const X = i.x, Z = i.z, R = t.rng, cx = X + C.x, cz = Z + C.z, y = C.y, on = (a: number, r: number): [number, number] => [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
    // ── the hollow trunk ──
    t.site('trunk', cx, cz, { y, room: 13 }); t.keep(cx, cz + 13, 5); t.keep(cx + 1, cz + 24, 6); t.keep(cx + 2, cz + 36, 6); for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, [x, z] = on(a, 7.7), h = Math.min(rimAt(a), rimAt(a - 0.17), rimAt(a + 0.17)); t.solid(box(x, z, k ? y - 2 : y + 3.3, y + (k > 14 || !k ? Math.min(h, 19) : h), 1.1, 1.56, a - Math.PI / 2)); }
    for (const [a, r] of [[0.55, 11], [1.35, 11.6], [2.2, 11.4], [3.05, 12], [3.9, 11.3], [4.75, 11.8], [5.6, 11]]) { const [x, z] = on(a, r - 2), [x2, z2] = on(a, r); t.solid(box(x, z, y - 2, y + 1.9, 1.3, 1, a - Math.PI / 2), box(x2, z2, y - 2, y + 0.8, 1.2, 0.75, a - Math.PI / 2)); }
    SH.runs.forEach(([a0, h0]) => { for (let k = 0; k < 18; k++) { const a = a0 + (k + 0.5) * SH.step, h = y + h0 + (k + 1) * SH.rise, [x, z] = on(a, 5.6); t.solid(box(x, z, h - 0.5, h, 1, 0.37, a - Math.PI / 2)); } });
    for (const [a0, a1, h, r0, r1] of SH.floors) { const n = Math.ceil((a1 - a0) / 0.37), w = (a1 - a0) / n; for (let k = 0; k < n; k++) { const a = a0 + (k + 0.5) * w, [x, z] = on(a, (r0 + r1) / 2); t.solid(box(x, z, y + h - 0.4, y + h, (r1 - r0) / 2, r1 * Math.tan(w / 2) + 0.03, a - Math.PI / 2)); } } { const [x, z] = on(SH.plank, 11.2); t.solid(box(x, z, y + 19.05, y + 19.35, 1.7, 0.42, SH.plank - Math.PI / 2)); }
    { const [x, z] = on(3.42, 5.75), [u, v] = on(4.35, 5.7); t.solid(box(x, z, y + 6.5, y + 7.05, 0.5, 0.95, 3.42 - Math.PI / 2), cyl(u, v, y + 6.5, y + 7.25, 0.48)); t.spot({ x: u, z: v, y: y + 6.5, r: 1.9, label: 'Read the notebook', icon: 'map', deed: 'shbook' }); t.lamp(u, y + 8.9, v, { c: [0.95, 0.55, 0.22], r: 9, size: 1, day: 0.5 }); }
    { const [x, z] = on(8.9, 5.2); t.solid(cyl(x, z, y + 13, y + 13.9, 0.75)); const [u, v] = on(8.9, 4.2); t.spot({ x: u, z: v, y: y + 13, r: 1.8, label: 'Spin the sky', icon: 'hand', deed: 'shsky' }); } t.lamp(cx, y + 3.4, cz, { c: [0.8, 0.46, 0.16], r: 12, size: 0, day: 0.35 }); t.solid(cyl(cx, cz, y, y + 3.2, 0.32));
    { const [x, z] = on(3.7, 5.5); t.spot({ x, z, y, r: 2, label: 'Knock on the small door', icon: 'hand', deed: 'shknock' }); const [u, v] = on(3.7, 6); lampNo(i, t, u, y + 1.2, v, { c: [0.7, 0.38, 0.12], r: 5, size: 0, day: 0 }); }
    t.sight('hollow', 'The Hollow', 'You could park a ship in this tree. Somebody tried, going by the scratches.', cx, cz, 5); t.sight('room', 'A Room With a Round Window', 'The bed is made. Nobody has made it for years, and still it is made.', ...on(4.1, 4.6), 3, y + 6.5); t.sight('rim', 'The Rim', 'The last ring of the tree. It remembers a flood, a comet and one very good summer.', ...on(11.95, 7.4), 3.2, y + 19.3); t.riddle('the hollow tree', cx, cz, 12);
    for (const [x, z, r] of SH.heaps) { const s = t.site('heap', X + x, Z + z, { s: r, n: Math.round(r * 10), room: r + 0.3 }); t.zone({ k: 'bounce', x: s.x, z: s.z, r: r * 0.72, y0: s.y - 1, y1: s.y + 2, p: 5.2 }); }
    t.noise('wind', cx, y + 17, cz, 26, 0.35);
    // ── the windmill ──
    const M = SH.mill, mx = X + M.x, mz = Z + M.z; t.site('mill', mx, mz, { y: M.y, yaw: 2.75, room: 5.5 }); t.solid(cyl(mx, mz, M.y - 1, M.y + 9.5, 2.75)); t.riddle('the windmill', mx, mz, 6); t.sight('mill', 'The Windmill That Grinds Nothing', 'There never was any corn here. It grinds wind, and it is very proud of the result.', mx, mz, 8); { const [a, b] = local({ x: mx, z: mz, yaw: 2.75 }, -1.6, -3.1); t.spot({ x: a, z: b, r: 1.9, label: 'Let the sails go', icon: 'hand', deed: 'shmill' }); } t.lamp(mx - 1, M.y + 6.5, mz + 2.6, { c: [0.8, 0.45, 0.16], r: 9, size: 1, day: 0.02 }); t.noise('wind', mx, M.y + 9, mz, 18, 0.3);
    // ── five scarecrows ──
    const F = SH.field, names = ['singed', 'pecked', 'tied-up', 'lamp', 'veiled']; SH.crows.forEach(([x, z], n) => { const s = t.site('crow', X + x, Z + z, { n, room: 1.6 }); t.solid(cyl(s.x, s.z, s.y - 1, s.y + 2.1, 0.3)); t.spot({ x: s.x, z: s.z, r: 1.9, label: n === 3 ? 'Turn the one with a lamp' : `Turn the ${names[n]} one`, icon: 'hand', deed: 'shcrow', n }); lampNo(i, t, s.x, s.y + 2.3, s.z, { c: [0.5, 0.3, 0.1], r: 4, size: 0, day: 0 }); });
    t.site('field', X + F.x, Z + F.z, { y: F.y }); t.keep(X + F.x, Z + F.z, 11); t.sight('crows', 'Five Scarecrows', 'They keep the birds away. What keeps them awake is another matter.', X + F.x, Z + F.z, 8); { const q = put(i, t, 'plaque', { k: 'wood', x: X + 48.2, z: Z + 15.6, yaw: 1.1, s: 1 }), [a, b] = local({ x: X + 48.2, z: Z + 15.6, yaw: 1.1 }, 0, -0.9); t.spot({ x: a, z: b, y: q.y, r: 1.7, label: 'Read the board', icon: 'map', deed: 'shboard' }); } t.secret('chest3', X + F.x, Z + F.z);
    const K = SH.kiln; t.site('kiln', X + K.x, Z + K.z, { y: K.y, yaw: 0.8, room: 3.4 }); t.solid(cyl(X + K.x, Z + K.z, K.y - 1, K.y + 3, 1.9)); { const [a, b] = local({ x: X + K.x, z: Z + K.z, yaw: 0.8 }, 0, -2); t.lamp(a, K.y + 1, b, { c: [1, 0.42, 0.12], r: 9, size: 0, day: 0.5 }); t.noise('fire', a, K.y + 0.8, b, 9, 0.8); } put(i, t, 'steam', { x: X + K.x, y: K.y + 3.6, z: Z + K.z, r: 0.5, h: 12, n: 7, col: 0xb8aca0, dense: 0.5 });
    const S = SH.snag; t.site('snag', X + S.x, Z + S.z, { y: S.y, yaw: 0.4, room: 3 }); t.solid(cyl(X + S.x, Z + S.z, S.y - 1, S.y + 5, 0.55)); put(i, t, 'life', { k: 'bird', x: X + S.x - 1, z: Z + S.z + 3, r: 3, n: 4, col: 0x2b2a33 });
    // ── the bouncing ring ──
    const G = SH.ring; SH.caps.forEach(([x, z, h, p], n) => { const s = t.site('cap', X + G.x + x, Z + G.z + z, { y: G.y, n, s: h, yaw: R.range(0, 6) }), r = n === 8 ? 2.9 : 0.75 + h * 0.5; if (n === 8) t.solid(cyl(s.x, s.z, G.y - 1, G.y + 3.3, 0.75), cyl(s.x, s.z, G.y + 4, G.y + h, r - 0.3)); else { t.solid(cyl(s.x, s.z, G.y - 0.5, G.y + h, r)); t.zone({ k: 'bounce', x: s.x, z: s.z, r: r + 0.1, y0: G.y + h - 0.35, y1: G.y + h + 0.5, p }); } }); t.keep(X + G.x, Z + G.z, 9.5);
    t.sight('ring', 'The Bouncing Ring', 'Mushrooms that throw people. Nobody knows why. They seem to enjoy it.', X + G.x, Z + G.z, 7); t.lamp(X + G.x, G.y + 3.4, Z + G.z, { c: [0.3, 0.62, 0.5], r: 12, size: 0, day: 0 }); put(i, t, 'motes', { k: 'spores', x: X + G.x, z: Z + G.z, y: G.y + 0.4, rx: 8, h: 5, n: 46, col: 0xffe2a0 });
    // ── humming hill ──
    const H = SH.hives; [[-3.4, 1.2], [-1.4, 3.2], [1.6, 3], [3.6, 0.8], [2.6, -2.4], [-2, -2.6]].forEach(([x, z], n) => { const s = t.site('hive', X + H.x + x, Z + H.z + z, { n, yaw: Math.atan2(x, z) + Math.PI + R.range(-0.4, 0.4), s: R.range(0.9, 1.15), room: 1 }); t.solid(cyl(s.x, s.z, s.y - 1, s.y + 1.5, 0.5)); }); t.site('bees', X + H.x, Z + H.z, { y: H.y }); t.keep(X + H.x, Z + H.z, 7.5); { const q = t.site('honey', X + H.x - 5.9, Z + H.z - 0.6, { yaw: -1.35, room: 2 }); t.solid(box(q.x, q.z, q.y - 1, q.y + 0.8, 1, 0.42, q.yaw)); }
    t.zone({ k: 'heal', x: X + H.x, z: Z + H.z, r: 3, y0: H.y - 1, y1: H.y + 3, p: 5 }); t.sight('hives', 'Humming Hill', 'Six hives and one tune. It is in no hurry to end, and it does you good.', X + H.x, Z + H.z, 6); t.riddle('the beehives', X + H.x, Z + H.z, 7); t.spot({ x: X + H.x + 0.3, z: Z + H.z, r: 1.8, label: 'Taste the honey', icon: 'hand', deed: 'shhoney' }); t.noise('hum', X + H.x, H.y + 1, Z + H.z, 15, 0.6);
    // ── the forgotten orchard ──
    const O = SH.orchard, P = SH.press; SH.trees.forEach(([x, z], n) => { const s = t.site('apple', X + x, Z + z, { n, yaw: R.range(0, 6), s: R.range(0.9, 1.2), room: 1.8 }); t.solid(cyl(s.x, s.z, s.y - 1, s.y + 2, 0.36)); }); t.site('press', X + P.x, Z + P.z, { y: P.y, yaw: -2.4, room: 3 }); t.solid(box(X + P.x, Z + P.z, P.y - 1, P.y + 1.3, 1.1, 1.1, -2.4)); { const [a, b] = local({ x: X + P.x, z: Z + P.z, yaw: -2.4 }, 0, -1.9); t.spot({ x: a, z: b, r: 1.9, label: 'Turn the press', icon: 'hand', deed: 'shpress' }); }
    for (const [x, z, n] of [[-35.8, 46.6, 1], [-36.4, 44.9, 2], [-35.4, 42.6, 3]]) { const s = t.site('cask', X + x, Z + z, { n, yaw: R.range(0, 6), room: 0.7 }); t.solid(cyl(s.x, s.z, s.y - 1, s.y + (n === 3 ? 0.7 : 1.05), 0.45)); } put(i, t, 'junk', { k: 'basket', x: X - 24.6, z: Z + 50.4, n: 1 }); put(i, t, 'junk', { k: 'basket', x: X - 30.8, z: Z + 46.8, n: 2 });
    t.sight('orchard', 'The Forgotten Orchard', 'The apples pick themselves now. They are not good at it, but they try.', X + O.x, Z + O.z, 9); t.riddle('the cider press', X + P.x, Z + P.z, 6); t.lamp(X + P.x + 0.4, P.y + 2.6, Z + P.z + 0.4, { c: [0.75, 0.42, 0.15], r: 9, size: 1, day: 0.04 });
    // ── stone foxes, and where they live ──
    SH.foxes.forEach(([x, z], n) => { const q = SH.foxes[n + 1] ?? [-14, -20], s = t.site('fox', X + x, Z + z, { n, yaw: Math.atan2(-(q[0] - x), -(q[1] - z)), room: 1.4 }); t.solid(cyl(s.x, s.z, s.y - 1, s.y + (n === 5 ? 0.7 : 1.1), n === 5 ? 0.8 : 0.45)); const [u, v] = local(s, n === 5 ? 1 : 0.7, -0.5); t.spot({ x: u, z: v, y: s.y, r: 1.7, label: n === 5 ? 'Scratch the old fox' : 'Scratch the stone fox', icon: 'hand', deed: 'shfox', n }); });
    put(i, t, 'rock', cave({ line: SH.den.map(([x, z, h]) => [X + x, Z + z, h]), r: 2.5, h: 2.9, thick: 1.8, end: 'shut', moss: 0.9, cell: 0.7, seed: 31 })); t.trail(...SH.den.map(([x, z]): [number, number] => [x, z])); t.keep(X - 12, Z - 18, 4); t.keep(X - 18, Z - 23, 4.5); t.keep(X - 25, Z - 28, 4); t.site('den', X + SH.den[2][0], Z + SH.den[2][1], { y: 15.1 }); t.lamp(X - 9.4, 17, Z - 16.8, { c: [0.8, 0.46, 0.14], r: 8, size: 0, day: 0.7 }); t.sight('den', 'The Fox Den', 'They all pointed here. Foxes of stone are patient, and terribly pleased with you.', X - 9, Z - 16, 3); t.secret('idol', X - 11.2, Z - 16.6);
    put(i, t, 'motes', { k: 'dust', x: cx, z: cz, y: y + 1, rx: 5, h: 15, n: 60, col: 0xffd080 }); put(i, t, 'beam', { x: cx + 1.5, y: y + 17, z: cz - 1, len: 17, w: 1.5, n: 3, r: 2.6, col: 0xffd890 }); put(i, t, 'motes', { k: 'fireflies', x: X + O.x, z: Z + O.z, y: O.y + 0.4, rx: 13, h: 2.6, n: 36, col: 0xffdf80 }); put(i, t, 'pool', { x: X + 43, z: Z - 42, y: i.height(X + 43, Z - 42) - 0.1, edge: blob(2.6, 2.1, 3, 0.18), depth: 0.5, tint: 0x6a7a50, rim: 0.4 });
    // ── paths ──
    for (const l of [up, east, north, west, back]) t.trail(...l.map(([x, z]): [number, number] => [x, z])); t.trail([56, 4], [60, -12], [58, -27]); t.trail([62, 16], [74, 26], [78, 30]); t.trail([59, 19], [58, 34], [58, 42]); t.trail([0, 18], [0, 9]);
  },
};
