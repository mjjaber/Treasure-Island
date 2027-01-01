import { hyp, lerp, smooth, TAU } from '../../../core/math';
import { noise2 } from '../../../core/rng';
import { type Isle, level, type Tools } from '../../isle';
import { local, put } from '../stuff';
import { box, cyl, type Island } from '../../world';

/**
 * MOTHWING ATOLL. Everything here in metres from the middle of the island (x east, z south), heights above the sea.
 * The big tree stands on the islet, the moon gate in the water between it and the landing beach in the east.
 */
export const TREE = { x: -15, z: 0, y: 8.6, /** height of its trunk */ h: 12.5 };
/** The moon gate: middle, which way one goes through it, inner and outer radius, height of its middle, half its thickness. */
export const GATE = { x: 39, z: 6, yaw: 1.46, r: 4.7, R: 5.9, y: 3.9, t: 0.62 };
/** The lamps in the order of their moons, from the thinnest to the full one. */
export const LAMPS: [number, number][] = [[-3, 15.5], [-5, -56.5], [44, -42.5], [45, 45], [59.5, 14.5]];
/** A leaf on the water: place, radius, and how hard it throws you (0 = it only dips). */
export interface Leaf { x: number; z: number; r: number; p: number; n: number }
const row = (a: [number, number], b: [number, number], n: number, p: number, R: number[]): Omit<Leaf, 'n'>[] => Array.from({ length: n }, (_, k) => { const u = k / (n - 1); return { x: lerp(a[0], b[0], u) + Math.sin(k * 2.1 + a[0]) * 0.45, z: lerp(a[1], b[1], u) + Math.cos(k * 1.7 + a[1]) * 0.45, r: R[k % R.length], p }; });
export const LEAVES: Leaf[] = [
  ...row([52.6, 7.6], [26.2, 4.5], 7, 0, [2.15, 2.4, 2.2, 2.7, 2.2, 2.5, 2.15]), ...row([-2.5, -26.4], [1, -49], 6, 0, [2.2, 2.45, 2.3]),
  ...row([3, 28.6], [1, 56], 6, 8.7, [2.35, 2.6, 2.4]),
  // and a few that lead nowhere
  ...([[22, -38, 2.7, 9.6], [30, -30, 2, 0], [20, 38, 1.9, 0], [29, 31, 2.9, 10.4], [-26, -36, 2.3, 0], [-34, -32, 1.7, 0], [-24, 37, 2.6, 9], [45, -14, 1.8, 0], [41, -20, 2.5, 8], [-30, 30, 1.6, 0], [15, 46, 1.5, 0], [47, 26, 2.1, 0], [-48, -20, 2.4, 9], [-54, 12, 1.9, 0]] as const).map(([x, z, r, p]) => ({ x, z, r, p })),
].map((l, n) => ({ ...l, n }));
/** Seconds the great moth stays at the gate. */
export const STAY = 130;
/** How high a leaf lies above the sea. */
export const LEAF_Y = 0.32;
/** Silk trees of the ring: place, size. The first two stand on both sides of the path from the landing. */
export const TREES: [number, number, number][] = [[79, 18, 1], [80, -1, 0.86], [60, -51, 0.95], [-14, -73, 0.8], [-46, -64, 1.05], [-57, 43, 1], [24, 73, 0.9], [57, 51, 0.82]];
/** Cocoons one can climb: place, height of the top, turn, and how hard the silk throws. The last one is the high cradle. */
export const STEPS: [number, number, number, number, number][] = [[-0.74, 9.62, 10.7], [0, 12.4, 10.7], [0.76, 15.1, 0]].map(([a, y, p]) => [TREE.x + Math.sin(a) * 7, TREE.z + Math.cos(a) * 7, y, a, p]);
/** The empty cradle: a cocoon that somebody has left, lying on the grass. Open towards yaw. */
export const CRADLE = { x: -30, z: -68, yaw: 3.5, len: 3.6, r: 2.1 };
/** What is left of an older one, out on the western bar. */
export const WING = { x: -108, z: -7, yaw: 0.35 };
const LOOM = { x: 7, z: 71, yaw: 0.25 }, MOONS = { x: 70, z: -7, yaw: -1.2 };

const shape = (x: number, z: number, h: number) => {
  // the lagoon is shallow and bright, except in the west, where the sea comes in
  if (h < -2.1 && x > -62) { const k = smooth(-62, -44, x) * smooth(74, 64, hyp(x, z)); h = lerp(h, Math.max(h, -2.75 + noise2(x * 0.09, z * 0.09 + 4, 31) * 0.9), k); }
  h = level(x, z, h, TREE.x, TREE.z + 1.5, 7.6, TREE.y, 7); h = level(x, z, h, LOOM.x + 1, LOOM.z, 6, 6.4, 6); h = level(x, z, h, MOONS.x, MOONS.z, 4.5, 6.8, 6); h = level(x, z, h, CRADLE.x, CRADLE.z, 5, 7, 6);
  return h;
};

export const MOTHWING: Isle = {
  line: 'By day it sleeps. Come back with the moon, and mind the big one.', shape,
  pal: { sand: 0xe8d8cf, sandWet: 0xc8b8b6, grass: 0x93b39c, grass2: 0x6a9488, rock: 0xb6b0c2, rock2: 0x827c96 },
  woods: { palms: 20, trees: 9, kinds: [['palm', 2], ['palmB', 1], ['tree', 1]], lush: 0.9, tropic: 0.35 },
  mood: { haze: 1.12, fog: [0xddd6ec, 0.34], fogNight: [0x17264c, 0.5], sun: 0xfff0f2, sky: 0xe8e8ff, still: [62, 0.75], calls: [['drowse', 1.6], ['silk', 2.2], ['gull', 0.4]], callsNight: [['flutter', 6], ['silk', 3], ['moonhum', 1]] },
  build(i, t) {
    const W = (x: number, z: number): [number, number] => [i.x + x, i.z + z], H = (x: number, z: number) => i.height(i.x + x, i.z + z);
    gate(i, t); leaves(i, t);

    // the big tree, its cocoons, and the way up into the high cradle
    const [tx, tz] = W(TREE.x, TREE.z); t.site('tree', tx, tz, { s: 1.6, yaw: 0.4, room: 7.5, y: TREE.y }); t.solid(cyl(tx, tz, TREE.y - 2, TREE.y + 0.9, 2.35), cyl(tx, tz, TREE.y, TREE.y + TREE.h + 2, 1.45));
    t.riddle('the Mother Tree', tx, tz, 4); t.noise('wind', tx, TREE.y + 14, tz, 30, 0.25);
    t.sight('tree', 'The Mother Tree', 'Her cocoons are as big as boats. Nobody has ever asked what for. Not out loud.', tx + 5, tz + 3, 9, TREE.y);
    STEPS.forEach(([x, z, y, yaw, p], n) => {
      const [X, Z] = W(x, z), last = n === STEPS.length - 1; t.site('step', X, Z, { y, yaw, n, s: last ? 1.15 : 1 });
      if (!last) { t.solid(box(X, Z, y - 1.5, y, 2.35, 1.15, yaw)); t.zone({ k: 'bounce', x: X, z: Z, r: 2.3, y0: y - 0.25, y1: y + 0.45, p }); }
      else { t.solid(box(X, Z, y - 0.5, y, 2.6, 1.5, yaw)); for (const e of [-1, 1]) { const [a, b] = local({ x: X, z: Z, yaw }, 0, e * 1.5); if (e > 0) t.solid(box(a, b, y - 0.4, y + 0.75, 2.3, 0.16, yaw)); } t.sight('nest', 'The high cradle', 'Soft, warm, and a long way down. From here you can see who is awake.', X, Z, 2.6, y); t.spot({ x: X, z: Z, y, r: 2.4, label: 'Look under the silk', icon: 'hand', deed: 'mothnest', n: t.secret('pearl', X + Math.cos(yaw) * 1.2, Z - Math.sin(yaw) * 1.2, y) }); }
    });
    t.sight('sleeper', 'Where she sleeps', 'Claw marks, as high as a mast. By day a brown leaf hangs here, as big as a sail. It breathes.', tx + 2.6, tz - 3, 5.5, TREE.y);
    t.spot({ x: tx + 2.4, z: tz - 1.6, y: TREE.y, r: 2.6, label: 'Whisper up the trunk', icon: 'talk', deed: 'mothwhisper' });

    // the trees of the ring, and silk between them
    TREES.forEach(([x, z, s], n) => { const [X, Z] = W(x, z), y = H(x, z); t.site('silktree', X, Z, { s, n, yaw: n * 1.9 + 0.3, room: 3.4 * s }); t.solid(cyl(X, Z, y - 2, y + 9 * s, 0.72 * s), cyl(X, Z, y - 2, y + 0.45, 1.25 * s)); });
    [[-8, -71, 0.2, 5.4], [-19, -69.5, -0.15, 6.2], [-38, -66.5, 0.25, 5.6]].forEach(([x, z, yaw, w], n) => { const [X, Z] = W(x, z); t.site('veil', X, Z, { yaw: yaw + Math.PI / 2, s: w, n, room: 1.5 }); });

    // five lamps, five moons
    LAMPS.forEach(([x, z], n) => { const [X, Z] = W(x, z), y = H(x, z), yaw = Math.atan2(-(8 - x), -(2 - z)); t.site('lamp', X, Z, { n, yaw, room: 2.4 }); t.solid(cyl(X, Z, y - 1, y + 3.1, 0.2), cyl(X, Z, y - 1, y + 0.42, 0.62)); t.spot({ x: X, z: Z, r: 2.4, label: 'Light the silk lamp', icon: 'hand', deed: 'mothlamp', n }); });
    const [mx, mz] = W(MOONS.x, MOONS.z); t.site('moons', mx, mz, { yaw: MOONS.yaw, room: 3.6 }); t.solid(box(mx, mz, H(MOONS.x, MOONS.z) - 1, H(MOONS.x, MOONS.z) + 1.9, 1.75, 0.3, MOONS.yaw)); t.riddle('the five small moons', mx, mz, 3);
    t.sight('moons', 'The five small moons', '“She follows the moon as it grows.” And below, by someone else: “NOT BEFORE DARK, you oaf.”', mx, mz, 5.5);
    t.spot({ x: mx - 1, z: mz + 0.4, r: 3, label: 'Read the stone', icon: 'map', deed: 'mothstone' });

    // somebody tried to make a living here
    const [lx, lz] = W(LOOM.x, LOOM.z), ly = H(LOOM.x, LOOM.z); t.site('loom', lx, lz, { yaw: LOOM.yaw, room: 4.4 }); t.solid(box(lx, lz, ly - 1, ly + 2.5, 2.3, 0.28, LOOM.yaw)); t.riddle('the weaver’s loom', lx, lz, 4);
    t.sight('loom', 'The weaver’s loom', 'Half a sail of moth silk. A note says: back before dark. It does not say which dark.', lx, lz, 6);
    const near = (a: number, b: number) => local({ x: lx, z: lz, yaw: LOOM.yaw }, a, b), [bx, bz] = near(3.4, 1.9), [cx, cz] = near(-3.6, 2.4), [kx, kz] = near(3.1, 0.3), [sx, sz] = near(1.3, 1.5), [jx, jz] = near(-2.2, 3.2);
    put(i, t, 'junk', { k: 'bedroll', x: bx, z: bz, yaw: 1.1, col: 0x8f86b4 }); put(i, t, 'junk', { k: 'basket', x: cx, z: cz, yaw: 0.4, s: 1.25 }); put(i, t, 'junk', { k: 'books', x: kx, z: kz, yaw: 2 }); put(i, t, 'junk', { k: 'chair', x: sx, z: sz, yaw: LOOM.yaw + 0.25 }); put(i, t, 'junk', { k: 'lantern', x: jx, z: jz });
    const C = ([[1.9, 0.9, 2.5], [5, 0.9, 2.1], [5.2, 3.6, 1.7], [1.8, 3.7, 2.3]] as const).map(([a, b, h]): [number, number, number] => { const [x, z] = near(a, b); return [x, i.height(x, z) + h, z]; }) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; put(i, t, 'cloth', { k: 'sail', corners: C, poles: true, sag: 0.4, col: 0xe9e3f4, col2: 0xcfc4e6, torn: 0.15 });
    t.spot({ x: kx, z: kz, r: 2.2, label: 'Read the weaver’s notes', icon: 'map', deed: 'mothnotes' });

    // a cradle that is not needed any more: one can walk in
    const [qx, qz] = W(CRADLE.x, CRADLE.z), qy = H(CRADLE.x, CRADLE.z), cr = { x: qx, z: qz, yaw: CRADLE.yaw }; t.site('cradle', qx, qz, { yaw: CRADLE.yaw, room: 5 });
    for (let k = 0; k < 4; k++) for (const e of [-1, 1]) { const [x, z] = local(cr, e * (CRADLE.r - 0.28 - (k === 3 ? 0.6 : k === 0 ? 0.25 : 0)), -CRADLE.len * 0.62 + k * 1.7); t.solid(box(x, z, qy - 1, qy + 2.6, 0.24, 0.9, CRADLE.yaw - e * (k === 3 ? 0.5 : 0))); } { const [x, z] = local(cr, 0, CRADLE.len + 0.1); t.solid(box(x, z, qy - 1, qy + 2, 1.3, 0.3, CRADLE.yaw)); }
    t.riddle('the empty cradle', qx, qz, 4); t.sight('cradle', 'An empty cradle', 'Lined with silk and still warm. Whoever slept here had six feet, and has left through the front.', qx, qz, 4.5);

    // far out, where nobody goes: an old wing
    const [wx, wz] = W(WING.x, WING.z); t.site('oldwing', wx, wz, { yaw: WING.yaw, room: 6 }); t.solid(cyl(wx + 0.6, wz + 1.2, H(WING.x, WING.z) - 1, H(WING.x, WING.z) + 0.75, 0.6));
    t.sight('oldwing', 'One old wing', 'Long as a longboat, and it weighs as much as a letter. Somebody put a stone on it, so that it stays.', wx, wz, 6.5);
    t.spot({ x: wx + 0.6, z: wz + 1.2, r: 2.6, label: 'Straighten the stone', icon: 'hand', deed: 'mothwing' });

    // paths: from the landing through the two trees, round the ring, over the islet
    t.trail([91, 11], [84, 9], [78, 9], [70, 8], [63, 9], [57.5, 8.6]); t.trail([70, 8], [71, -4], [66, -26], [54, -44], [44, -41]); t.trail([54, -44], [38, -62], [12, -69], [-5, -63], [-5, -55]); t.trail([12, -69], [-13, -69], [-28, -65], [-44, -60]);
    t.trail([66, 12], [64, 30], [52, 46], [45, 44]); t.trail([52, 46], [34, 64], [9, 67], [1, 60]); t.trail([9, 67], [-22, 68], [-44, 58], [-62, 38]);
    t.trail([23, 4], [12, 3], [1, 2], [-8, 3], [-12, 4], [-19, 7]); t.trail([-3, -23], [-5, -14], [-8, -6], [-8, 3]); t.trail([3, 24], [-2, 17], [0, 8], [1, 2]); t.trail([-22, 2], [-30, 0], [-41, 1]);
    // the small and the quiet
    for (const [x, z, r, n] of [[74, 10, 6, 5], [-9, 4, 6, 6], [6, 66, 5, 4], [-26, -62, 5, 5], [50, 40, 5, 4]] as const) { const [X, Z] = W(x, z); put(i, t, 'life', { k: 'butterfly', x: X, z: Z, r, n, col: n % 2 ? 0xe8e2f8 : 0xa9b8e8 }); }
    for (const n of [1, 5, 9, 15, 19]) { const l = LEAVES[n]; put(i, t, 'life', { k: 'frog', x: i.x + l.x + 0.6, z: i.z + l.z, y: LEAF_Y, r: 0.9, n: 1, col: 0x86b8a0 }); }
    for (const [x, z] of [[33, 14], [30, -8], [10, 36], [-10, -36]]) put(i, t, 'life', { k: 'koi', x: i.x + x, z: i.z + z, y: -0.35, r: 6, n: 3, col: 0xb7a6dc });
    put(i, t, 'motes', { k: 'dust', x: tx, z: tz, y: TREE.y, rx: 10, h: 11, n: 40, col: 0xf4ecff }); put(i, t, 'motes', { k: 'glints', x: i.x + 39, z: i.z + 6, y: 0.2, rx: 9, rz: 9, h: 5, n: 18, col: 0xd8e6ff });
  },
};
/** The ring of stone, in pieces that one can stand on and bump into. */
function gate(i: Island, t: Tools) {
  const G = GATE, X = i.x + G.x, Z = i.z + G.z, g = { x: X, z: Z, yaw: G.yaw }, n = 26; t.site('gate', X, Z, { yaw: G.yaw, y: G.y, room: 7 });
  for (let k = 0; k < n; k++) { const a = [(k / n) * TAU, ((k + 1) / n) * TAU], P = a.flatMap((q) => [G.r, G.R].map((r) => [Math.cos(q) * r, Math.sin(q) * r])), x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1])); if (G.y + y1 < -2.6) continue; const [x, z] = local(g, (x0 + x1) / 2, 0); t.solid(box(x, z, G.y + y0 + 0.1, G.y + y1 - 0.1, (x1 - x0) / 2 - 0.05, G.t, G.yaw)); }
  for (const e of [-1, 1]) { const [x, z] = local(g, e * 5.4, 0); t.solid(box(x, z, -4, 0.55, 1.15, 1.15, G.yaw)); }
  const s = t.secret('nightpearl', X, Z, LEAF_Y); t.sight('gate', 'The moon gate', 'A round door with no wall. Some nights somebody big comes to it, and waits.', X, Z, 9, LEAF_Y); t.spot({ x: X, z: Z, y: LEAF_Y, r: 2.6, label: 'Knock on the gate', icon: 'hand', deed: 'mothgate', n: s }); t.noise('hum', X, G.y, Z, 26, 0.5);
}
function leaves(i: Island, t: Tools) {
  for (const l of LEAVES) { const x = i.x + l.x, z = i.z + l.z; if (i.height(x, z) > -0.7) continue; t.site('leaf', x, z, { y: LEAF_Y, yaw: l.n * 2.4, s: l.r, n: l.p }); t.solid(cyl(x, z, LEAF_Y - 0.35, LEAF_Y, l.r * 0.95)); if (l.p) t.zone({ k: 'bounce', x, z, r: l.r * 0.95, y0: LEAF_Y - 0.25, y1: LEAF_Y + 0.5, p: l.p }); }
  const d = LEAVES[14]; t.sight('leaves', 'The drum leaves', 'They carry a pirate, a barrel, and a pirate who jumps. All of this has been tested.', i.x + d.x, i.z + d.z, 6, LEAF_Y);
}
