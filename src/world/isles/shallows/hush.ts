import { hyp, lerp, smooth } from '../../../core/math';
import { noise2 } from '../../../core/rng';
import { type Isle, level } from '../../isle';
import { local, put } from '../stuff';
import { box, cyl } from '../../world';

/**
 * HUSHWATER. Everything here in metres from the middle of the island (x east, z south), heights above the sea.
 * The village stands on legs in the eastern lagoon; its lower street went under long ago, south of the islet.
 */
export type HouseK = 'house' | 'loft' | 'hermit' | 'sunk' | 'drowned' | 'frame';
/** A crooked house: middle, height of its floor, turn (the front looks that way), width, depth, height of its walls, lean. */
export interface House { k: HouseK; x: number; z: number; y: number; yaw: number; w: number; d: number; h: number; roll: number; pitch: number; col: number; roof: number }
const H = (k: HouseK, x: number, z: number, y: number, yaw: number, w: number, d: number, h: number, roll: number, pitch: number, col: number, roof: number): House => ({ k, x, z, y, yaw, w, d, h, roll, pitch, col, roof });
const HALF = Math.PI / 2;
export const HOUSES: House[] = [
  H('house', 43.6, -7.2, 1.2, HALF, 5, 4.6, 5.5, 0.045, 0.02, 0x7d8a8c, 0x5a5f68), H('loft', 24.6, -11, 1.2, -HALF, 6.6, 5, 3.3, -0.035, 0.015, 0x8c8578, 0x626a62), H('house', 43.4, 9.6, 1.2, HALF, 4.4, 4.2, 3.1, -0.07, -0.03, 0x8f8a7c, 0x6b5f60),
  H('sunk', 26.8, 10.5, -1.15, 2.2, 5, 4.4, 3.1, 0.2, -0.09, 0x6f7f7c, 0x565f5f), H('hermit', -4, -38, 1.25, -HALF, 5.8, 5.2, 2.9, 0.02, -0.015, 0x94897a, 0x5f6a66), H('frame', 15.5, -41.5, 1.1, 0.5, 4.8, 4.2, 3, 0.09, 0.05, 0x77736b, 0x5a5f5c), H('house', 44.5, -25, 1.3, 0.9, 4.2, 4, 3, 0.1, 0.05, 0x7a8078, 0x59605f),
  H('drowned', 2.5, 34.4, -5.2, Math.PI, 5, 4.4, 3.4, 0.03, 0.02, 0x66807c, 0x4c6460), H('drowned', -7.6, 33.8, -5.2, Math.PI + 0.1, 4.6, 4.2, 3.2, -0.05, 0.03, 0x6f7d70, 0x506058), H('drowned', -4.6, 46.6, -5.2, 0.06, 5.2, 4.4, 3.5, 0.06, -0.02, 0x62787f, 0x4a5c66), H('drowned', 6.4, 46.8, -5.2, -0.05, 4.6, 4.2, 3.1, -0.04, -0.05, 0x748078, 0x55625a),
];
export const HERMIT = HOUSES[4];
/** The bell tower that is up to its neck in the water: middle, half its width, its foot, the floor of its belfry, its lean. */
export const TOWER = { x: -18, z: 40, r: 1.75, y0: -5.6, deck: 0.35, top: 3.5, yaw: 0.35, roll: 0.07 };
/** The three bells in the order of their voices, loudest first: Pip on the lookout, Maud in the tower, Deep Tom on the lower street. */
export const BELLS: { x: number; z: number; y: number; s: number }[] = [{ x: 35.6, z: -14.5, y: 6.55, s: 0.5 }, { x: TOWER.x, z: TOWER.z, y: 0.2, s: 1.15 }, { x: 12.6, z: 40.6, y: -5.2, s: 1.45 }];
export const PLAZA = { x: 34, z: -2, w: 9, d: 8, y: 1.15 }, JETTY = { x: 21.8, z: 30.4, y: 1.15 }, YARD = { x: 5, z: 4, y: 7.5 }, HORN = { x: -57, z: 37.5, yaw: HALF + 0.15 }, SOCKS = { x: -34, z: -63, yaw: 0.4 };
/** The net for the moon: a pole as crooked as a river and a hoop as wide as a room. Points from its foot to its tip, in metres from the middle of the island. */
export const MOONNET: [number, number, number][] = [[30.2, -3.4, -8.2], [30.35, 5, -8.1], [29.5, 11.5, -8.5], [27.6, 17.4, -8.3], [24.9, 22.6, -7.8]];
/** How long the boats stay, in seconds; then the lagoon forgets and the bells can be rung again. */
export const HUSH_STAY = 240;
/** Where the three late boats tie up in the end. */
export const MOORED: [number, number, number][] = [[17.6, 30.6, 0.3], [20.4, 34.4, 1.3], [25.3, 33.4, 2.3]];
/** Mangroves: place, size. The first has grown a room between its roots. */
export const MANGROVES: [number, number, number][] = [[-30, -16.5, 1.45], [-39, -8, 0.9], [-14, -25, 0.8], [8, -23, 0.65], [50, -33, 0.85], [-38, 11, 0.75], [34, 41, 0.7], [-52, 26, 0.9], [18, 19, 0.6]];
/** Lamps that float on the water. */
export const FLOATS: [number, number][] = [[38, 6], [30.5, 5], [29, -7.5], [39.5, -11], [26, 2], [19, -18], [14, -28], [5, -31], [33, 20], [27, 30.5], [14, 32], [20, 24], [-3, 40], [-12, 30], [8, 40], [-14, 46], [-26, 34], [0, -42]];

const shape = (x: number, z: number, h: number) => {
  if (h < -1.5 && x > -66) { const k = smooth(-66, -46, x) * smooth(76, 66, hyp(x, z)); h = lerp(h, Math.max(h, -1.95 + (noise2(x * 0.08, z * 0.08 + 9, 57) - 0.5) * 0.9), k); }
  // the lower street lies deeper: that is how it went
  const u = Math.max(0, Math.min(1, (x + 19) / 33)), d = Math.hypot(x + 19 - u * 33, z - 40); if (d < 15) h = Math.min(h, lerp(-5.35, h, smooth(8.2, 15, d)));
  h = level(x, z, h, YARD.x, YARD.z, 4.2, YARD.y, 6); h = level(x, z, h, HORN.x, HORN.z, 4.5, 7.2, 7); h = level(x, z, h, SOCKS.x, SOCKS.z, 4.5, 6.4, 6); h = level(x, z, h, MANGROVES[0][0], MANGROVES[0][1], 3.6, 1.7, 3.5);
  return h;
};

export const HUSHWATER: Isle = {
  line: 'Please be quiet. They are still listening for somebody.', shape,
  pal: { sand: 0xc2beb2, sandWet: 0x8b877d, grass: 0x8fa08a, grass2: 0x647c6c, rock: 0x9a9ca0, rock2: 0x666c74 },
  leaf: [0.98, 0.76, 1.2], woods: { palms: 3, trees: 30, kinds: [['tree', 3], ['pine', 1]], lush: 0.85, tropic: 0 },
  mood: { haze: 13, fog: [0xd3dbdf, 0.92], fogNight: [0x2c3b49, 0.7], sun: 0x9da7b2, sky: 0xeef4fa, pale: 0.85, still: [67, 1], calls: [['loon', 0.7], ['drip', 6], ['plip', 3], ['creak', 1.5]], callsNight: [['loon', 1.1], ['drip', 5], ['farbell', 0.5], ['frog', 2]] },
  build(i, t) {
    const W = (x: number, z: number): [number, number] => [i.x + x, i.z + z], G = (x: number, z: number) => i.height(i.x + x, i.z + z), P = (x: number, y: number, z: number): [number, number, number] => [i.x + x, y, i.z + z];
    HOUSES.forEach((h, n) => {
      const [x, z] = W(h.x, h.z), o = { x, z, yaw: h.yaw }; t.site('hut', x, z, { y: h.y, yaw: h.yaw, n, room: Math.max(h.w, h.d) * 0.6 }); if (h.k === 'frame') { for (const a of [-1, 1]) for (const b of [-1, 1]) { const [px, pz] = local(o, (a * h.w) / 2, (b * h.d) / 2); t.solid(cyl(px, pz, -3, h.y + h.h, 0.14)); } return; }
      if (h.k !== 'hermit') { t.solid(box(x, z, h.y - 0.4, h.y + h.h, h.w / 2, h.d / 2, h.yaw), box(x, z, h.y + h.h, h.y + h.h + 1.2, h.w * 0.46, h.d * 0.22, h.yaw)); return; }
      const wall = (lx: number, lz: number, hw: number, hd: number, y0 = h.y - 0.3, y1 = h.y + h.h) => { const [a, b] = local(o, lx, lz); t.solid(box(a, b, y0, y1, hw, hd, h.yaw)); }, w = h.w / 2, d = h.d / 2, door = 0.62; wall(0, 0, w, d, h.y - 0.35, h.y); wall(0, d, w, 0.1); wall(w, 0, 0.1, d); wall(-w, 0, 0.1, d); for (const e of [-1, 1]) wall(e * (w + door) * 0.5, -d, (w - door) / 2, 0.1);
      wall(-1.5, 1.2, 0.75, 0.5, h.y, h.y + 0.8); wall(1.9, 1, 0.55, 1.1, h.y, h.y + 0.5); wall(-2.25, -1.6, 0.4, 0.4, h.y, h.y + 1.1); const [bx, bz] = local(o, -1.5, 1.2); t.spot({ x: bx, z: bz, y: h.y, r: 2.2, label: 'Read the diary', icon: 'map', deed: 'hushdiary' });
      t.sight('hermit', 'The house of Ansel Quill', 'One chair, three plates, dust on two of them. A note: “Gone to listen. Back when it is quiet.”', x, z, 5, h.y); put(i, t, 'fire', { k: 'candles', x: bx + 0.25, z: bz - 0.45, y: h.y + 0.83, n: 2, r: 0.1, s: 0.8 });
    });

    // boards to walk on
    const w = 1.5, pz = PLAZA; put(i, t, 'walk', { path: [P(57, 1.5, 5), P(50.5, 1.2, 4.2), P(44, 1.15, 1.8), P(38.3, 1.15, -0.6)], w: 1.9, rail: true }); put(i, t, 'deck', { x: i.x + pz.x, z: i.z + pz.z, y: pz.y, w: pz.w, d: pz.d });
    put(i, t, 'walk', { path: [P(29.7, 1.15, -2.4), P(25, 1.05, -2), P(20.4, Math.max(0.75, G(20.4, -1.4) + 0.1), -1.4)], w }); put(i, t, 'walk', { path: [P(32.8, 1.15, -5.8), P(32, 1.15, -13.6), P(28, 1.15, -19.4), P(22.6, 1.25, -24.6)], w });
    put(i, t, 'bridge', { a: P(22.8, 1.25, -24.4), b: P(11.6, 1.25, -33.2), w: 1.3, sag: 0.5, gaps: 0.14, seed: 4 }); put(i, t, 'walk', { path: [P(11.9, 1.25, -33), P(6.5, 1.25, -35.4), P(1.8, 1.25, -37)], w }); put(i, t, 'deck', { x: i.x + 0.8, z: i.z - 38, y: 1.25, w: 4.1, d: 4.6, rails: 'n' });
    put(i, t, 'walk', { path: [P(35.4, 1.15, 1.8), P(37, 1.15, 8), P(35, 1.15, 15), P(30, 1.15, 21.4), P(24.2, 1.15, 27.8)], w }); put(i, t, 'deck', { x: i.x + JETTY.x, z: i.z + JETTY.z, y: JETTY.y, w: 5, d: 5, yaw: 0.75 });
    put(i, t, 'deck', { x: i.x + 39.9, z: i.z - 6.6, y: 1.15, w: 3, d: 3.2 }); put(i, t, 'deck', { x: i.x + 29.8, z: i.z - 11, y: 1.15, w: 5.2, d: 4.4 }); put(i, t, 'deck', { x: i.x + 39.5, z: i.z + 9.4, y: 1.15, w: 3.8, d: 2.6 });

    // three bells: a small one high up, one in the drowned tower, and one on the floor of the lagoon
    const [b0, b1, b2] = BELLS; put(i, t, 'deck', { x: i.x + b0.x, z: i.z + b0.z, y: b0.y, w: 3, d: 3, rails: 'nes' }); put(i, t, 'deck', { x: i.x + 33.6, z: i.z + b0.z, y: 1.15, w: 2.6, d: 2.2 }); put(i, t, 'ladder', { x: i.x + 33.7, z: i.z + b0.z, y: 1.15, yaw: -HALF, h: 5.45 });
    const T = TOWER, [tx, tz] = W(T.x, T.z), to = { x: tx, z: tz, yaw: T.yaw }; t.site('tower', tx, tz, { y: T.y0, yaw: T.yaw, room: 3 }); t.solid(box(tx, tz, T.y0, T.deck, T.r + 0.25, T.r + 0.25, T.yaw), box(tx, tz, T.top + 0.1, T.top + 2.2, T.r, T.r, T.yaw), cyl(tx, tz, T.top + 2, T.top + 5, 0.8)); for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, z] = local(to, a * (T.r - 0.2), b * (T.r - 0.2)); t.solid(box(x, z, T.deck - 0.2, T.top + 0.4, 0.27, 0.27, T.yaw)); }
    BELLS.forEach((b, n) => { const [x, z] = W(b.x, b.z); put(i, t, 'bell', { x, z, y: b.y, s: b.s, key: `Hushwater/bell${n}`, yaw: n === 1 ? T.yaw : n ? 0.5 : HALF, bare: n === 1 }); t.spot({ x, z, y: n === 2 ? -5 : n ? T.deck : b.y, r: n === 2 ? 3 : 2.5, label: ['Ring Pip', 'Ring Old Maud', 'Ring Deep Tom'][n], icon: 'bell', deed: 'hushbell', n }); });
    t.sight('tower', 'The leaning bell tower', 'It has leaned for so long that the gulls have started to lean too.', tx, tz, 7, T.deck); t.secret('moonpearl', i.x + JETTY.x, i.z + JETTY.z, JETTY.y);

    t.sight('village', 'Hushwater, what is left', 'Forty houses on four hundred legs. Most of the legs gave up first. Nobody raised their voice about it.', i.x + pz.x, i.z + pz.z, 7, pz.y);
    t.site('board', i.x + 36.6, i.z + 0.9, { y: pz.y, yaw: 0.5 }); t.solid(box(i.x + 36.6, i.z + 0.9, pz.y, pz.y + 1.9, 0.85, 0.12, 0.5)); t.spot({ x: i.x + 36.6, z: i.z + 0.9, y: pz.y, r: 2.2, label: 'Read the notices', icon: 'map', deed: 'hushboard' }); t.site('well', i.x + 31.3, i.z - 4.2, { y: pz.y, yaw: 0.6 }); t.solid(cyl(i.x + 31.3, i.z - 4.2, pz.y - 1, pz.y + 0.85, 0.62));
    put(i, t, 'junk', { k: 'crates', x: i.x + 37.2, z: i.z - 4.9, y: pz.y, yaw: 0.3 }); put(i, t, 'junk', { k: 'barrel', x: i.x + 30.6, z: i.z + 1, y: pz.y }); put(i, t, 'junk', { k: 'basket', x: i.x + 31.5, z: i.z + 1.2, y: pz.y, yaw: 1 }); put(i, t, 'junk', { k: 'net', x: i.x + 28.6, z: i.z - 9.6, y: 1.15, yaw: 0.6 });
    t.site('nets', i.x + 29.8, i.z - 11, { y: 1.15 }); t.sight('nets', 'The net loft', 'Nets for fish, nets for hats, and four hundred for whatever took the last net.', i.x + 28, i.z - 11.6, 4, 1.15);
    t.site('moonnet', i.x + MOONNET[0][0], i.z + MOONNET[0][2], { y: 0, room: 1 }); t.solid(cyl(i.x + 30.3, i.z - 8.2, -5, 8, 0.3)); t.sight('moonnet', 'The net for the moon', '“Just in case”, says the label. So far: two gulls, one hat and, on most nights, a little light.', i.x + 31.5, i.z - 6.4, 3.6, 1.15);
    t.site('bench', i.x + JETTY.x + 1.3, i.z + JETTY.z - 1.3, { y: JETTY.y, yaw: 0.75 }); t.solid(box(i.x + JETTY.x + 1.3, i.z + JETTY.z - 1.3, JETTY.y, JETTY.y + 0.46, 0.95, 0.25, 0.75)); t.spot({ x: i.x + JETTY.x + 1, z: i.z + JETTY.z - 1, y: JETTY.y, r: 1.9, label: 'Sit and listen', icon: 'hand', deed: 'hushsit' });

    // the lower street
    t.site('street', ...W(-2, 40.4), { y: -5.35 }); t.sight('street', 'The lower street', 'A lamp post, a bench, a front door with a mat. The mat says welcome.', ...W(-2, 40.4), 9, -4.8); const mat = local({ x: i.x + 2.5, z: i.z + 34.4, yaw: Math.PI }, 0, -3); t.spot({ x: mat[0], z: mat[1], y: -5, r: 2.5, label: 'Look under the mat', icon: 'hand', deed: 'hushmat', n: t.secret('pearl', mat[0] + 1, mat[1] + 0.8, -4.9) });

    // mangroves, and the room in the biggest
    MANGROVES.forEach(([x, z, s], n) => { const [X, Z] = W(x, z), y = Math.max(G(x, z), -0.6); t.site('mangrove', X, Z, { s, n, yaw: n * 2.2, y, room: 3 * s }); t.solid(cyl(X, Z, y + 2.5 * s, y + 7 * s, 0.6 * s)); if (n) t.solid(cyl(X, Z, y - 1, y + 2.5 * s, 0.45 * s)); });
    const [rx, rz] = W(MANGROVES[0][0], MANGROVES[0][1]); t.sight('roots', 'The root room', 'The roots have grown four walls and a window. It is dry and green in here, and it whispers back.', rx, rz, 3.6); t.spot({ x: rx, z: rz, r: 2.6, label: 'Hold your breath', icon: 'talk', hold: 2.5, deed: 'hushroots', n: t.secret('relic', rx + 0.9, rz + 0.4) });

    // three lanterns for three boats
    const [yx, yz] = W(YARD.x, YARD.z); t.site('yard', yx, yz, { yaw: -0.5, room: 4.5 }); for (let k = -1; k <= 1; k++) { const [x, z] = local({ x: yx, z: yz, yaw: -0.5 }, k * 2.1, -Math.abs(k) * 0.5); t.solid(cyl(x, z, YARD.y - 1, YARD.y + 2.4, 0.16)); t.lamp(x, YARD.y + 2.25, z, { c: [0.55, 0.34, 0.15], r: 9, size: 0.8, day: 0.25 }); }
    t.riddle('the three late lanterns', yx, yz, 4); t.sight('lanterns', 'Three lanterns', 'For the Ida, the Brother and the Small Wonder, out since the fog. Somebody still fills them with oil.', yx, yz, 5); t.spot({ x: yx, z: yz + 0.6, r: 3, label: 'Top up the oil', icon: 'hand', deed: 'hushoil' });

    const [hx, hz] = W(HORN.x, HORN.z), hy = G(HORN.x, HORN.z); t.site('horn', hx, hz, { yaw: HORN.yaw, room: 5 }); t.solid(box(hx, hz, hy - 1, hy + 1.3, 1.2, 2.2, HORN.yaw)); { const [x, z] = local({ x: hx, z: hz, yaw: HORN.yaw }, 0, -3.1); t.solid(cyl(x, z, hy + 0.2, hy + 4.6, 1.5)); } t.riddle('the big listening horn', hx, hz, 4.5);
    t.sight('horn', 'The listening horn', 'As big as a rowing boat, and it points at the open sea. Put your ear to the small end.', hx, hz, 6.5); { const [x, z] = local({ x: hx, z: hz, yaw: HORN.yaw }, 0, 3.4); t.spot({ x, z, r: 2.4, label: 'Put your ear to it', icon: 'talk', deed: 'hushhorn' }); }
    const [sx, sz] = W(SOCKS.x, SOCKS.z); t.site('socks', sx, sz, { yaw: SOCKS.yaw, room: 4 }); t.solid(cyl(sx, sz, G(SOCKS.x, SOCKS.z) - 1, G(SOCKS.x, SOCKS.z) + 4.5, 0.42)); t.riddle('the chimes in socks', sx, sz, 4); t.sight('socks', 'The chimes in socks', 'Twenty wind chimes, each in a knitted sock. On stormy nights you can hear them trying.', sx, sz, 6); t.spot({ x: sx, z: sz, r: 3, label: 'Take off one sock', icon: 'hand', deed: 'hushsock' });
    const [qx, qz] = W(74, 6.5); t.site('shh', qx, qz, { yaw: -HALF - 0.25, room: 2.4 }); t.solid(box(qx, qz, G(74, 6.5) - 1, G(74, 6.5) + 2.4, 1.3, 0.16, -HALF - 0.25)); t.riddle('the sign that says shh', qx, qz, 3); t.sight('shh', 'A sign that whispers', '“Quiet please.” Under it, smaller: “Thank you.” Under that, very small: “Shh.”', qx, qz, 6);

    FLOATS.forEach(([x, z], n) => { const [X, Z] = W(x, z); if (i.height(X, Z) > -0.6) return; t.site('float', X, Z, { y: 0, n }); if (n % 2 === 0) t.lamp(X, 0.75, Z, { c: [0.42, 0.3, 0.14], r: 8, size: 0, day: 0.06 }); });
    t.site('boat', i.x + 51.5, i.z + 15, { y: 0.1, yaw: 0.8 }); put(i, t, 'junk', { k: 'boat', x: i.x + 62, z: i.z - 12, yaw: 2.2, s: 1.05 }); put(i, t, 'junk', { k: 'lantern', x: i.x + 38, z: i.z - 1.9, y: pz.y }); put(i, t, 'junk', { k: 'chair', x: i.x + 1.4, z: i.z - 36.9, y: 1.25, yaw: 2.4 });

    t.trail([87, 3], [80, 4.5], [74, 3.5], [66, 4], [58, 5]); t.trail([68, 4], [68, -14], [64, -34], [52, -50], [28, -62], [2, -65], [-20, -64], [-34, -60], [-46, -55]); t.trail([68, 4], [68, 24], [58, 44], [34, 60], [6, 64], [-22, 66], [-42, 56], [-55, 40]); t.trail([6, 64], [4, 55]);
    t.trail([20, -1.5], [13, 1], [6, 2.5], [-6, 2], [-16, 3], [-24, -4], [-29, -13]); t.trail([-16, 3], [-32, 4], [-40, 1]);
    for (const [x, z, r] of [[64, -46, 7], [-16, 62, 7], [70, 16, 6]]) put(i, t, 'motes', { k: 'dust', x: i.x + x, z: i.z + z, rx: r, h: 3, n: 16, col: 0xe8eef0 }); for (const [x, z] of [[34, -12], [32, 10], [2, 40], [-10, 42], [14, -34]]) put(i, t, 'life', { k: 'koi', x: i.x + x, z: i.z + z, y: z > 39 ? -2.2 : -0.5, r: 5, n: 4, col: 0x9fb0b4 });
    put(i, t, 'life', { k: 'bird', x: i.x + 36, z: i.z - 7.2, y: 8.9, r: 0.8, n: 2, col: 0xa8b0b4 }); put(i, t, 'life', { k: 'frog', x: rx - 1.4, z: rz + 1.4, r: 1, n: 2 }); put(i, t, 'motes', { k: 'fireflies', x: rx, z: rz, rx: 4, h: 3, n: 14 }); put(i, t, 'motes', { k: 'drips', x: rx, z: rz, y: 1.8, rx: 3, h: 3.2, n: 7 }); t.noise('wind', hx, hy + 2, hz, 22, 0.5); t.noise('hum', tx, 1, tz, 16, 0.25);
  },
};
