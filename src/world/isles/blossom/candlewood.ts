import { level, mound, carve, type Isle } from '../../isle';
import { box, cyl } from '../../world';
import { blob, cave, local, put } from '../stuff';
import { at, flight, lampNo, road, type Road } from './lay';

/**
 * Candlewood: for three hundred years people lit a candle here for everybody at sea, and every candle was stuck on the stub of
 * the last one. What they left is one candle as tall as a mast. Places are metres from the middle of the island.
 */
const F1 = flight(12, 82, 4.2, 0.12, 28, 3), F2 = flight(10, 64.8, 11.96, 0.12, 16, 3), F3 = flight(6.6, 38.6, 16.36, 0.12, 28, 3), F4 = flight(4.5, 20.8, 24.12, 0.12, 10, 3.4);
export const CW = {
  flights: [F1, F2, F3, F4],
  /** The big candle: middle, foot, height, and the ledge that winds up around it. */
  mother: { x: 2.5, z: -4, y: 26.9, h: 30, r0: 4.05, r1: 3.3, steps: 76, a0: 0.5, da: 0.13, rs: 4.75 },
  /** The seven sisters: bearing seen from the big candle (0 = north, to the left is positive), distance, size. 0 tall, 1 round, 2 leaning, 3 bird, 4 small, 5 sleeping, 6 looks at the sea. */
  sisters: [[1.05, 10.6], [-1.1, 10.4], [1.72, 10.8], [-1.72, 10.7], [-2.36, 10.3], [2.36, 10.4], [0, 9.2]] as [number, number][],
  order: [4, 0, 2, 3, 1, 5, 6],
  tea: { x: -36, z: 46, y: 18.2, yaw: 2.72, f: 0.62 },
  wish: { x: 40, z: 36, y: 18 }, pond: { x: 10, z: -54, y: 10.8, r: 9 }, box: { x: 58, z: -46, y: 15.8 },
  wall: { x: -63.2, z: 17, y: 10.4, yaw: Math.PI / 2, len: 15, h: 2.9 }, hollow: { x: -35, z: -6, y: 11.8 },
  cave: [[-37.5, -15, 11.7], [-41, -23.5, 11.5], [-45.5, -32.5, 11.4]] as Road,
  /** The run of old wax, from the foot of the big candle over the edge into the hollow. */
  wax: [[-1.5, -5, 27.15], [-7, -6, 27.1], [-11.2, -6.4, 26.9], [-15, -6.2, 23.4], [-19, -5.6, 20.6], [-22.6, -5.8, 19.2], [-24.6, -6, 15.2], [-26.4, -6, 12.3], [-30.5, -6, 11.85]] as [number, number, number][],
};
const ramp: Road = [[12.2, 84, 4.05], [F1.x1, F1.z1, F1.y1 - 0.15], [F2.x, F2.z, F2.y - 0.05], [F2.x1, F2.z1, F2.y1 - 0.15], [F3.x, F3.z, F3.y - 0.05], [F3.x1, F3.z1, F3.y1 - 0.15], [F4.x, F4.z, F4.y - 0.05], [F4.x1, F4.z1, F4.y1 - 0.12], [3, 9, 26.9]];
/** Where the gates of lamps stand: flight and step. */
const GATES: [number, number][] = [[0, -1.6], [0, 9], [0, 19], [0, 29.4], [1, 0], [1, 9], [1, 18.5], [2, -1.6], [2, 9], [2, 19], [3, -0.6], [3, 12.2]];

/** Where sailors left their stubs: place, how many, how wide. */
const STUBS: [number, number, number, number][] = [[9, 81.4, 7, 0.55], [15.2, 84, 9, 0.75], [13.4, 68.2, 9, 0.75], [12.2, 56.4, 6, 0.5], [13.2, 42.4, 8, 0.6], [1.2, 51, 7, 0.55], [1.6, 25.2, 8, 0.7], [8.4, 22.8, 7, 0.6], [42.6, 37, 8, 0.55], [39.4, 33.4, 9, 0.6], [-30.4, 41.5, 7, 0.5], [-42.5, -12.5, 9, 0.6], [18.5, -44.5, 7, 0.5], [54.6, -41.8, 7, 0.5], [-66, 8, 8, 0.55]];
/** Small stone lamps along the paths. */
const MARKS: [number, number][] = [[-9, 45.2], [-20.5, 51.2], [20, 46.6], [30.5, 40.8], [-46, 38.8], [-58.5, 30], [-54.5, 0.6], [-43.5, -5.2], [-2.5, -23.6], [7.4, -35.5], [32, -50.6], [45.5, -51.6], [63.2, -22], [58.6, 4], [49.2, 24], [-12.5, -62], [-6.5, -84], [-80, 11.5]];

export const CANDLEWOOD: Isle = {
  line: 'Somebody here once lit a candle for you. They did not even know your name.',
  pal: { grass: 0x7fa878, grass2: 0x54866e, rock: 0x96849a, rock2: 0x66567c, sand: 0xedd2bd },
  woods: { palms: 9, trees: 122, kinds: [['bloom', 9], ['cypress', 1.3]], lush: 1.15, tropic: 0 },
  mood: { haze: 1.2, fog: [0xf3c3cf, 0.34], fogNight: [0x54407a, 0.3], sun: 0xffeee2, sky: 0xffe8f2, calls: [['cwchime', 3.2], ['cwtune', 0.7], ['chirp', 2.5], ['warble', 1]], callsNight: [['cwchime', 2.4], ['cwtune', 1.3], ['owl', 0.5], ['frog', 1]] },
  shape(x, z, h) {
    const { wish: W, pond: P, box: B, tea: T, hollow: H, wall: D } = CW;
    h = level(x, z, h, 2.5, -1, 14.5, 26.9, 7); h = mound(x, z, h, -44, -29, 17, 3.2); h = level(x, z, h, -43, -30, 6.5, 16.3, 7);
    h = level(x, z, h, 7.5, 46.5, 7.5, 16.42, 9); h = road(x, z, h, ramp, 3.1, 7); h = level(x, z, h, T.x, T.z, 7.5, T.y, 7); h = level(x, z, h, W.x, W.z, 7, W.y, 7); h = level(x, z, h, B.x, B.z, 6, B.y, 6);
    h = level(x, z, h, P.x, P.z, 12.5, 11.2, 7); { const d = Math.hypot(x - P.x, (z - P.z) * 1.12); if (d < P.r + 2.4) h = Math.min(h, P.y - 1.25 + Math.max(0, d - P.r + 1.8) * 0.45); }
    h = road(x, z, h, [[D.x - 3.2, D.z - 10, D.y], [D.x - 3.2, D.z + 10, D.y]], 2.9, 5); if (x > D.x + 0.4 && x < D.x + 7 && Math.abs(z - D.z) < 9) h = Math.max(h, D.y + 2.2);
    h = carve(x, z, h, [[H.x + 1, H.z, H.y], [H.x - 6, H.z + 1, H.y]], 7.5, 3.4); return carve(x, z, h, CW.cave, 3.1, 1.5);
  },
  build(i, t) {
    const X = i.x, Z = i.z, c = CW, R = t.rng;
    // ── the long stair under the lamps ──
    for (const f of c.flights) for (let k = 0; k < f.n; k++) { const [x, z] = local({ x: X + f.x, z: Z + f.z, yaw: f.yaw }, 0, -(k + 0.5) * f.run); t.solid(box(x, z, f.y - 1.5, f.y + (k + 1) * f.rise, f.w / 2 + 0.3, f.run / 2 + 0.02, f.yaw)); }
    GATES.forEach(([k, n], j) => { const f = c.flights[k], x = X + f.x - Math.sin(f.yaw) * n * f.run, z = Z + f.z - Math.cos(f.yaw) * n * f.run, y = f.y + Math.max(0, Math.min(f.n, Math.floor(n + 0.5))) * f.rise, s = t.site('lampgate', x, z, { yaw: f.yaw + R.range(-0.05, 0.05), y, n: j, s: R.range(0.96, 1.08) }); for (const e of [-1, 1]) { const [a, b] = local(s, e * 1.98, 0); t.solid(cyl(a, b, y - 1.4, y + 3.5, 0.2)); } t.keep(x, z, 2.6); if (j % 2 === 0) t.lamp(x, y + 2.7, z, { c: [0.72, 0.34, 0.3], r: 9, size: 0, day: 0.03 }); });
    STUBS.forEach(([x, z, n, r], k) => { t.site('stubs', X + x, Z + z, { n, s: r, yaw: k, room: r + 0.4 }); if (k % 2) t.lamp(X + x, i.height(X + x, Z + z) + 0.9, Z + z, { c: [0.42, 0.22, 0.09], r: 6, size: 0, day: 0.04 }); });
    MARKS.forEach(([x, z], n) => { const s = t.site('marker', X + x, Z + z, { yaw: R.range(0, 6), n, room: 0.7 }); t.solid(cyl(s.x, s.z, s.y - 1, s.y + 0.9, 0.26)); }); for (const [x, z, yaw, n] of [[8.4, 88, -0.5, 1], [17.4, 87.4, 0.6, 0]]) { const s = t.site('lamppost', X + x, Z + z, { yaw, n, room: 1 }); t.solid(cyl(s.x, s.z, s.y - 1, s.y + 3.5, 0.2)); t.lamp(s.x, s.y + 3, s.z, { c: [0.72, 0.36, 0.26], r: 10, size: 1, day: 0.04 }); }
    t.keep(X + 10.3, Z + 67.4, 4); t.keep(X + 7.5, Z + 46.5, 8); t.keep(X + 8.6, Z + 55.5, 3); t.keep(X + 5, Z + 24, 4);
    t.sight('stair', 'The Stair of Lamps', 'Eighty steps. Every lamp was hung by somebody who was waiting for somebody.', X + 10, Z + 66, 10);
    // ── the big candle, and the seven around it ──
    const M = c.mother, mx = X + M.x, mz = Z + M.z; t.site('mother', mx, mz, { y: M.y, room: 9 }); t.keep(X + 2.5, Z + 2, 12); t.solid(cyl(mx, mz, M.y - 2, M.y + 1, M.r0 + 0.25), cyl(mx, mz, M.y, M.y + M.h * 0.55, M.r0 - 0.12), cyl(mx, mz, M.y, M.y + M.h, M.r1 + 0.05), cyl(mx, mz, M.y, M.y + M.h + 1.6, 0.35));
    for (let k = 0; k < M.steps; k++) { const a = M.a0 + k * M.da, y = M.y + (k + 1) * (M.h / M.steps); t.solid(box(mx + Math.sin(a) * M.rs, mz + Math.cos(a) * M.rs, Math.max(M.y - 1, y - 0.8), y, 0.8, 0.4, a - Math.PI / 2)); }
    lampNo(i, t, mx, M.y + M.h + 2.6, mz, { c: [0.95, 0.55, 0.24], r: 26, size: 4, day: 0.2 }); t.noise('fire', mx, M.y + M.h + 1, mz, 9, 0.4); t.noise('hum', mx, M.y + 2, mz, 24, 0.25);
    t.sight('mother', 'The Top of the Big Candle', 'From up here you can count forty islands. They could count on one light.', mx, mz, 4, M.y + M.h);
    const names = ['tall', 'round', 'leaning', 'singing', 'smallest', 'sleepy', 'far-looking'];
    c.sisters.forEach(([a, d], n) => { const x = mx - Math.sin(a) * d, z = mz - Math.cos(a) * d, out = n === 6, yaw = out ? a : a + Math.PI, s = t.site('sister', x, z, { yaw, n, y: M.y }); t.solid(cyl(x, z, M.y - 1, M.y + [2.3, 1.6, 2, 1.9, 1.1, 1.2, 2][n], [0.5, 0.72, 0.52, 0.52, 0.42, 0.66, 0.52][n])); lampNo(i, t, x, M.y + 2.6, z, { c: [0.6, 0.32, 0.13], r: 7, size: 0, day: 0.05 }); const [px, pz] = local(s, 0, -1.15); t.spot({ x: px, z: pz, r: 1.75, label: `Light the ${names[n]} one`, icon: 'fire', deed: 'cwsister', n }); });
    t.sight('sisters', 'The Seven Sisters', 'Seven women made of wax. They kept this hill, one night each, and never missed one.', X + 2.5, Z + 8.5, 8);
    t.spot({ x: X + 2.5, z: Z + 3.6, r: 1.7, label: 'Put the sisters out', icon: 'hand', deed: 'cwsnuff' }); t.secret('chest3', X + 6.3, Z + 3.4); 
    // ── the run of wax, the hollow, and the room behind it ──
    const H = c.hollow; t.site('waxfall', X + c.wax[0][0], Z + c.wax[0][1], { y: 27 }); for (const [x, z, r] of [[-27, -6, 1.3], [-25.6, -3.4, 1.2], [-25.8, -8.6, 1.2]]) t.solid(cyl(X + x, Z + z, 10, 17, r)); for (const p of c.wax) t.keep(X + p[0], Z + p[1], 2.4); t.keep(X + H.x, Z + H.z, 7); t.noise('fall', X - 27, 13, Z - 6, 9, 0.12);
    t.trail(...c.cave.map(([x, z]): [number, number] => [x, z])); t.site('cellar', X + c.cave[2][0], Z + c.cave[2][1], { y: 11.4, yaw: 0.46, room: 5 }); for (const [x, z] of [[-41, -23.5], [-38, -16]]) t.keep(X + x, Z + z, 4);
    { const q = cave({ line: c.cave.map(([x, z, y]) => [X + x, Z + z, y]), r: 2.15, h: 3.1, thick: 1.5, end: 'shut', moss: 0.75, cell: 0.7, seed: 12 }); const [x, z, y] = c.cave[2]; q.holes!.push({ x: X + x + 1.2, y: y + 1.5, z: Z + z + 2.6, rx: 2.9, ry: 1.9, rz: 2.9, yaw: 0.46, e: 0.9 }); put(i, t, 'rock', q); }
    t.lamp(X - 46.3, 12.6, Z - 33.4, { c: [0.7, 0.38, 0.15], r: 9, size: 0, day: 0.75 }); t.lamp(X - 41.6, 12.8, Z - 22.5, { c: [0.45, 0.24, 0.1], r: 7, size: 0, day: 0.6 });
    t.sight('cellar', 'The Room Behind the Wax', 'Here the candles were made. The last batch is still hanging up to dry.', X - 45, Z - 31.5, 4.5); t.spot({ x: X - 46.6, z: Z - 31.2, r: 1.9, y: 11.45, label: 'Read the orders', icon: 'map', deed: 'cworders' });
    put(i, t, 'life', { k: 'butterfly', x: X + H.x - 4, z: Z + H.z + 3, n: 5, r: 4, col: 0xf0c060 }); t.site('hives', X - 42, Z - 1.5, { yaw: -1.2, room: 2.5, y: H.y });
    // ── tea for nobody ──
    const T = c.tea, tx = X + T.x, tz = Z + T.z, th = { x: tx, z: tz, yaw: T.yaw }, fy = T.y + T.f, at2 = (lx: number, lz: number) => local(th, lx, lz); t.site('teahouse', tx, tz, { yaw: T.yaw, y: T.y, room: 7.5 }); t.solid(box(tx, tz, T.y - 1, fy, 4.1, 3.4, T.yaw)); { const [a, b] = at2(0, -3.75); t.solid(box(a, b, T.y - 1, T.y + 0.3, 1.1, 0.4, T.yaw)); }
    for (const [lx, lz, hw, hd] of [[0, 2.1, 2.95, 0.1], [-2.9, 0.55, 0.1, 1.6], [2.9, 1.5, 0.1, 0.65]]) { const [a, b] = at2(lx, lz); t.solid(box(a, b, fy, fy + 2.5, hw, hd, T.yaw)); } for (const [lx, lz] of [[-2.9, -1.9], [2.9, -1.9], [-3.9, -3.2], [3.9, -3.2], [-3.9, 3.2], [3.9, 3.2]]) { const [a, b] = at2(lx, lz); t.solid(cyl(a, b, fy, fy + 2.5, 0.11)); } { const [a, b] = at2(-0.3, 0.35); t.solid(box(a, b, fy, fy + 0.36, 0.85, 0.5, T.yaw)); const [e, f] = at2(0.15, -0.95); t.spot({ x: e, z: f, y: fy, r: 1.6, label: 'Sit down for tea', icon: 'hand', deed: 'cwtea' }); t.sight('tea', 'Tea for Nobody', 'Four cups, set out neatly. The dust is a hundred years old. The tea is hot.', e, f, 4, fy); const [lx, lz] = at2(-0.3, 0.2); t.lamp(lx, fy + 1.7, lz, { c: [0.7, 0.4, 0.2], r: 9, size: 0, day: 0.1 }); }
    t.zone({ k: 'heal', x: tx, z: tz, r: 2.6, y0: fy - 0.5, y1: fy + 2, p: 4 }); t.riddle('the tea house', tx, tz, 7);
    // ── the wishing tree ──
    const W = c.wish; t.site('wishtree', X + W.x, Z + W.z, { y: W.y, room: 8 }); t.solid(cyl(X + W.x, Z + W.z, W.y - 1, W.y + 9, 1.15)); for (const a of [0.5, 2.5, 4.4]) t.solid(cyl(X + W.x + Math.sin(a) * 1.7, Z + W.z + Math.cos(a) * 1.7, W.y - 1, W.y + 0.75, 0.55)); t.riddle('the wishing tree', X + W.x, Z + W.z, 8); t.sight('wish', 'The Wishing Tree', 'A ribbon for a wish, a bell for a wish that came true. There are a lot of bells.', X + W.x, Z + W.z, 8); t.spot({ x: X + W.x - 2.3, z: Z + W.z + 0.9, r: 2, label: 'Tie a ribbon', icon: 'hand', deed: 'cwwish' });
    // ── the pond of small lights ──
    const P = c.pond; put(i, t, 'pool', { x: X + P.x, z: Z + P.z, y: P.y, edge: blob(P.r, P.r * 0.9, 4, 0.14), depth: 1.3, tint: 0x3f7f86 }); t.site('pier', X + P.x, Z + P.z, { y: P.y + 0.5 }); t.solid(box(X + P.x, Z + P.z + 5.2, P.y, P.y + 0.5, 1, 6.6), cyl(X + P.x, Z + P.z + 0.2, P.y, P.y + 0.5, 2.3)); put(i, t, 'life', { k: 'koi', x: X + P.x - 3.5, z: Z + P.z - 2.5, y: P.y, r: 3.6, n: 7, col: 0xf0a0a8 }); t.keep(X + P.x, Z + P.z, 13); t.site('pond', X + P.x, Z + P.z, { y: P.y });
    t.sight('pond', 'The Pond of Small Lights', 'After dark the paper lamps climb out of the water and look for the stars.', X + P.x, Z + P.z + 1, 8, P.y); t.spot({ x: X + P.x, z: Z + P.z + 0.3, y: P.y + 0.5, r: 1.9, label: 'Send a lamp up', icon: 'fire', deed: 'cwlampup' }); t.riddle('the pond of small lights', X + P.x, Z + P.z, 12);
    put(i, t, 'motes', { k: 'fireflies', x: X + P.x, z: Z + P.z, y: P.y + 0.3, rx: 12, h: 2.6, n: 34, col: 0xffc890 });
    // ── the music box ──
    const B = c.box, bx = X + B.x, bz = Z + B.z; t.site('musicbox', bx, bz, { y: B.y, yaw: 0.9, room: 5.5 }); t.solid(cyl(bx, bz, B.y - 1, B.y + 0.42, 3.5), box(bx, bz, B.y, B.y + 1.5, 1.25, 0.72, 0.9)); for (let k = 0; k < 6; k++) { const a = 0.9 + (k + 0.5) * (Math.PI / 3); t.solid(cyl(bx + Math.sin(a) * 3.1, bz + Math.cos(a) * 3.1, B.y, B.y + 3.4, 0.13)); } { const [a, b] = local({ x: bx, z: bz, yaw: 0.9 }, 1.9, 0); t.spot({ x: a, z: b, y: B.y + 0.42, r: 1.6, label: 'Turn the crank', icon: 'hand', deed: 'cwbox' }); } t.sight('box', 'The Patient Music Box', 'It knows one song. It has been waiting a long time for somebody to ask.', bx, bz, 6, B.y); t.riddle('the music box', bx, bz, 6); t.lamp(bx, B.y + 2.6, bz, { c: [0.6, 0.34, 0.24], r: 9, size: 0.5, day: 0.05 });
    // ── the wall of little doors ──
    const D = c.wall, wx = X + D.x, wz = Z + D.z; t.site('doorwall', wx, wz, { y: D.y, yaw: D.yaw }); t.solid(box(wx, wz, D.y - 1, D.y + D.h, D.len / 2, 0.5, D.yaw)); for (let q = -8; q <= 8; q += 4) { t.keep(wx - 2.4, wz + q, 3.2); t.keep(wx + 2, wz + q, 2.4); } for (const q of [-4, 4]) t.lamp(wx - 1.3, D.y + 1.4, wz + q, { c: [0.62, 0.34, 0.14], r: 8, size: 0, day: 0.05 });
    t.sight('doors', 'The Wall of Little Doors', 'One door for every ship. Behind each door a candle, in case it still comes home.', wx - 2, wz, 8); t.spot({ x: wx - 1.3, z: wz + 1, r: 1.8, label: 'Open a little door', icon: 'hand', deed: 'cwdoor' }); put(i, t, 'junk', { k: 'lantern', x: wx - 3.1, z: wz - 5.4 });
    // ── four stones with a poem ──
    [[7.9, 66.8, -0.9], [-29.2, 50.4, 0.9], [34.6, 41.4, 0.9], [15.8, -41.8, 0.35]].forEach(([x, z, yaw], n) => { const q = put(i, t, 'plaque', { x: X + x, z: Z + z, yaw: yaw + Math.PI, s: 1, glow: 0xffb060, moss: 0.4 }); t.keep(X + x, Z + z, 1.8); const [a, b] = local({ x: X + x, z: Z + z, yaw: yaw + Math.PI }, 0, -1); t.spot({ x: a, z: b, y: q.y!, r: 1.8, label: `Read the ${['first', 'second', 'third', 'last'][n]} stone`, icon: 'map', deed: 'cwverse', n }); put(i, t, 'fire', { k: 'candles', x: X + x + 0.9, z: Z + z + 0.5, n: n + 1, r: 0.25, s: 2.2, seed: 40 + n }); });
    // ── paths ──
    t.trail([14, 92], [12, 81]); t.trail([10.5, 67.6], [10.4, 67]); t.trail([7.5, 46], [-10, 47], [-22, 50], [-29, 52], [-34, 51]); t.trail([7.5, 46], [22, 45], [33, 41], [37, 37]); t.trail([-33, 50], [-48, 38], [-60, 28], [-66, 24], [-66.4, 10], [-56, 2], [-44, -3], [-38, -8], [-37.5, -15]); t.trail([-66.4, 17], [-78, 12], [-92, 10]);
    t.trail([2.5, -12], [-4, -22], [6, -33], [11, -41]); t.trail([10, -41], [-6, -44], [-14, -60], [-8, -80], [-4, -97]); t.trail([16, -42], [30, -52], [46, -50], [54, -47]); t.trail([58, -40], [62, -20], [57, 0], [50, 20], [43, 31]); t.trail([45, 40], [62, 48], [78, 46], [88, 40]); t.trail([2.5, 9], [2.5, 4], [-6, 2], [-6, -9]); t.trail([2.5, 4], [11, 1], [11, -9]);
  },
};
