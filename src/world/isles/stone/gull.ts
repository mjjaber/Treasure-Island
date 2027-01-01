import { TAU } from '../../../core/math';
import { carve, Isle, level } from '../../isle';
import { box, cyl, Island } from '../../world';
import { cave, local, P3, pile, put } from '../stuff';
import { arc, bare, hush, lane, poles } from './land';

/**
 * Gullsrest, the town that belongs to the birds. A gull of bronze as wide as a ship turns on the ridge, every roof has its nest, four dovecotes have four small
 * weather vanes that all look the wrong way, and the post is carried by pigeons who have read all of it.
 * Places are metres from the middle of the island.
 */
export const GREAT = { x: 0, z: -42, y: 31.5, h: 13 }, NEST = { x: -19, z: -36, y: 32.3, r: 3.1 };
/** The four dovecotes. `want`: where its vane has to look (0 north, 1 east, 2 south, 3 west), `from`: where it looks at first. */
export interface Cote { x: number; z: number; r: number; h: number; who: string; want: number; from: number; lodge: number }
export const COTES: Cote[] = [{ x: -28, z: 16, r: 2.1, h: 7.6, who: 'duck', want: 2, from: 1, lodge: 0.5 }, { x: -22, z: 46, r: 2.5, h: 9.4, who: 'owl', want: 0, from: 1, lodge: -0.6 }, { x: 37, z: 12, r: 2.3, h: 8.6, who: 'hen', want: 1, from: 3, lodge: 2.8 }, { x: 36, z: 43, r: 2, h: 6.8, who: 'stork', want: 3, from: 0, lodge: -2.4 }];
export const POST = { x: -42, z: 31, yaw: -1.25 }, MONUMENT = { x: -4, z: 51 }, LOST: P3[] = [[0, -89, 1.7], [3.5, -82.5, 2.1], [5.5, -76.5, 2.3]];
/** Warm wind up the cliff, in three steps: [x, z, from, to]. */
export const WIND: [number, number, number, number][] = [[24, -12, 6, 20], [22.5, -18.5, 12, 27.5], [20, -26, 20, 33]];
export const CRUMBS: [number, number][] = [[12, 45], [-31, 6], [25, -33]], WHISTLES: [number, number, number][] = [[-13, 52, 0.4], [28, 24, -1.2], [-13, -32, 0.3]];
/** Washing lines: from post to post. */
export const LINES: [number, number][] = [[-15, 42], [-16.5, 34], [-25, 29], [-31, 24], [26.5, 36], [30, 28.5], [33, 19.5]], PAIRS: [number, number][] = [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6]];
const UP: P3[] = [[-37, 3, 5], [-48, -7, 8.5], [-54, -17, 13.5], [-49, -26, 19.5], [-38, -31, 25.5], [-27, -35, 30.5], [-19, -36, 32.3], [-9, -40, 31.6], [0, -42, 31.5], [12, -41, 30.5], [24, -36, 29.5]];
/** Nests on the roofs of the houses: height above the sea. */
export const nests = (i: Island) => i.buildings.filter((b) => b.kind !== 'dock').map((b, k) => ({ x: b.x + Math.cos(b.yaw) * (k % 2 ? 0.5 : -0.6), z: b.z - Math.sin(b.yaw) * (k % 2 ? 0.5 : -0.6), y: b.kind === 'tavern' ? 13.3 : b.v % 3 === 1 ? 9.75 : 10, k }));

export const GULLSREST: Isle = {
  line: 'The birds run this town. The people are allowed to stay.',
  shape: (x, z, h) => { h = lane(x, z, h, UP, 1.8, 4); h = level(x, z, h, GREAT.x, GREAT.z, 5, GREAT.y, 5); h = level(x, z, h, NEST.x, NEST.z, 5, NEST.y, 5); h = level(x, z, h, POST.x, POST.z, 7, 4, 5); return carve(x, z, h, LOST.map(([a, b, y]) => [a, b, y]), 2.5, 1.1); },
  woods: { trees: 12, palms: 2, lush: 1.1 },
  mood: { haze: 1.1, fog: [0xdfeaf2, 0.28], fogNight: [0x26304e, 0.4], sun: 1.1, calls: [['gull', 6], ['coo', 3], ['flutter', 1.6], ['cheep', 1.2]], callsNight: [['owl', 2.4], ['chirp', 3.4], ['coo', 0.5], ['flutter', 0.4]] },
  build(i, t) {
    const W = (x: number, z: number): [number, number] => [i.x + x, i.z + z], g = (x: number, z: number) => i.height(i.x + x, i.z + z);
    // ── the great gull on the ridge ──
    { const G = GREAT, [x, z] = W(G.x, G.z); t.site('great', x, z, { y: G.y, room: 6 }); t.keep(x, z, 7); t.bald(x, z, 2.8); for (let k = 0; k < 3; k++) t.solid(cyl(x, z, G.y - 2, G.y + 0.42 * (k + 1), 2.7 - k * 0.65)); t.solid(cyl(x, z, G.y, G.y + G.h, 0.3)); t.sight('great', 'The Great Gull', 'She weighs as much as a house and turns with one finger of wind. She has never been wrong.', x, z + 3, 6.5); t.riddle('the great bronze gull', x + 3, z + 3, 7); const [u, v] = W(G.x + 0.5, G.z + 3); t.spot({ x: u, z: v, r: 2, label: 'Salute the great gull', icon: 'hand', deed: 'gullsrest-salute' }); t.lamp(x, G.y + 2.2, z + 1.5, { c: [0.9, 0.66, 0.36], r: 13, size: 0 }); i.noises.push({ night: true, k: 'wind', x, y: G.y + 6, z, r: 20, v: 0.4 }); }
    // ── a nest for somebody very large ──
    { const N = NEST, [x, z] = W(N.x, N.z); t.site('nest', x, z, { y: N.y, s: N.r, room: 5 }); t.keep(x, z, 5); t.solid(cyl(x, z, N.y - 2, N.y + 0.62, N.r - 0.5)); for (let k = 0; k < 15; k++) { const a = ((k + 0.5) / 15) * TAU, low = Math.abs(Math.atan2(Math.sin(a - 0.2), Math.cos(a - 0.2))) < 0.42; t.solid(arc(x, z, a, 0.68, N.r - 0.7, N.r + 0.55, N.y - 1, N.y + (low ? 0.48 : 1.45))); } for (const [a, b, r] of [[-0.9, -0.5, 0.52], [-0.5, 0.75, 0.48]]) t.solid(cyl(x + a, z + b, N.y, N.y + 1.55, r)); t.sight('nest', 'A Nest for Somebody Large', 'Warm straw, three eggs, and a very good view. Nobody has ever seen the mother.', x, z, 4, N.y + 0.7); t.spot({ x: x + 0.8, y: N.y + 0.62, z, r: 1.6, label: 'Keep the eggs warm', icon: 'heart', deed: 'gullsrest-brood' }); t.secret('chest3', x + 1.4, z + 1.1, N.y + 0.62); t.riddle('the enormous nest', x + 5, z + 3, 5); }
    // ── four dovecotes with four wrong vanes ──
    COTES.forEach((c, k) => { const [x, z] = W(c.x, c.z), y = i.height(x, z); t.site('cote', x, z, { n: k, y, s: c.r, room: c.r + 2 }); t.keep(x, z, c.r + 2); t.solid(cyl(x, z, y - 2, y + c.h, c.r)); const a = c.lodge, sx = x + Math.cos(a) * (c.r + 0.9), sz = z + Math.sin(a) * (c.r + 0.9); t.spot({ x: sx, z: sz, r: 1.6, label: `Turn the ${c.who}`, icon: 'wheel', deed: 'gullsrest-vane', n: k }); t.lamp(x + Math.cos(a) * (c.r + 0.5), y + 3, z + Math.sin(a) * (c.r + 0.5), { c: [0.95, 0.66, 0.34], r: 8, size: 0.5 }); put(i, t, 'life', { k: 'bird', x, y: y + 0.1, z, r: c.r + 2.6, n: 4, col: [0xe8e4e0, 0xb8bcc8, 0xf0ece4, 0xa89a98][k] }); });
    { const [x, z] = W(COTES[1].x, COTES[1].z); t.sight('cotes', 'The Houses of the Doves', 'Four towers, four hundred tenants. The rent is paid in eggs and gossip.', x + 2, z - 3.6, 6); t.riddle("the owl's dovecote", x, z + 3.4, 6); }
    // ── the post office ──
    { const P = POST, [x, z] = W(P.x, P.z), p = { x, z, yaw: P.yaw }, y = 4; t.site('post', x, z, { yaw: P.yaw, y, room: 7 }); t.keep(x, z, 5); { const [u, v] = local(p, 0, 0.9); t.bald(u, v, 3.3); } const B = (lx: number, lz: number, hw: number, hd: number, y1: number, y0 = y - 1) => { const [u, v] = local(p, lx, lz); return box(u, v, y0, y1, hw, hd, P.yaw); }; t.solid(B(0, 2.3, 3.3, 0.35, y + 3.1), B(-3.2, 1, 0.16, 1.3, y + 3), B(3.2, 1, 0.16, 1.3, y + 3), B(0, -0.35, 2.2, 0.32, y + 1.02)); for (const e of [-3.2, 3.2]) { const [u, v] = local(p, e, -1.5); t.solid(cyl(u, v, y - 1, y + 3.2, 0.14)); } const S = (lx: number, lz: number, r: number, label: string, icon: string, n: number) => { const [u, v] = local(p, lx, lz); t.spot({ x: u, z: v, r, label, icon, deed: 'gullsrest-post', n }); }; S(0.7, -1.3, 1.25, 'Send a letter', 'bottle', 0); S(-1.2, -1.3, 1, 'Ask for your post', 'book', 1); S(3.9, -1.9, 1.3, 'Read the duty board', 'eye', 2); { const [u, v] = local(p, 4.1, -2.1 + 0.9); t.site('board', u, v, { yaw: P.yaw, y }); t.solid(cyl(u, v, y - 1, y + 2, 0.12)); } const [u, v] = local(p, 0, -2.6); t.sight('post', 'The Bird Post', 'Letters arrive in a day. What is in them is known in an hour.', u, v, 5); t.lamp(...(([a, b]): P3 => [a, y + 2.7, b])(local(p, 0, 0.4)), { c: [1, 0.72, 0.38], r: 11, size: 0.6, day: 0.15 }); t.riddle('the bird post office', ...local(p, 0, -5), 5); }
    // ── washing day ──
    { const P = poles(i, t, LINES, 4.1, 0.11); P.forEach((p, k) => t.site('linepole', p[0], p[2], { n: k, y: p[1] })); t.sight('washing', 'Washing Day', 'Everything is washed on Monday. On Tuesday the birds add their opinion.', ...W(-20.5, 32), 5); }
    { const M = MONUMENT, [x, z] = W(M.x, M.z), y = i.height(x, z); t.site('unknown', x, z, { y, yaw: 2.9, room: 3 }); t.solid(box(x, z, y - 1, y + 0.3, 1.15, 1.15, 2.9), box(x, z, y, y + 2.1, 0.6, 0.6, 2.9)); t.sight('unknown', 'To the Unknown Pigeon', 'He delivered everything. Nobody ever saw him do it.', x - 1, z - 1.9, 3.6); }
    // ── wind stairs ──
    { for (const [x, z, a, b] of WIND) { const [X, Z] = W(x, z); t.zone({ k: 'lift', x: X, z: Z, r: 3.6, y0: a - 1, y1: b, p: 6.5 }); put(i, t, 'motes', { k: 'dust', x: X, y: a, z: Z, rx: 2.6, h: b - a, n: 44, size: 0.035, col: 0xffffff }); } const [x, z] = W(WIND[0][0], WIND[0][1]); t.site('wind', x, z, { y: i.height(x, z), room: 4 }); t.sight('wind', 'Where the Gulls Take the Stairs', 'The sea wind hits the hill here and has nowhere to go but up. Step in.', x, z + 1, 4.5); t.noise('wind', x, i.height(x, z) + 3, z, 14, 0.6); }
    // ── crumbs and whistles ──
    CRUMBS.forEach(([x, z], k) => { const [X, Z] = W(x, z); t.site('crumbs', X, Z, { n: k, y: i.height(X, Z) }); t.spot({ x: X, z: Z, r: 1.7, label: 'Throw some crumbs', icon: 'fruit', deed: 'gullsrest-crumbs', n: k }); });
    WHISTLES.forEach(([x, z, w], k) => { const [X, Z] = W(x, z), y = i.height(X, Z); t.site('whistles', X, Z, { n: k, yaw: w, y }); t.solid(cyl(X, Z, y - 1, y + 1.5, 0.14)); const [u, v] = local({ x: X, z: Z, yaw: w }, 0, -0.9); t.spot({ x: u, z: v, r: 1.5, label: 'Blow a bird whistle', icon: 'ray', deed: 'gullsrest-whistle', n: k }); });
    // ── under the north cliff: everything that was ever lost ──
    { const L = LOST.map(([a, b, y]): P3 => [i.x + a, i.z + b, y]); bare(t, L, 3.1); put(i, t, 'rock', { ...cave({ line: L.slice(1), r: 2, h: 2.7, end: 'shut' }), cell: 0.62 }); const [x, z] = W(5.4, -76.8), y = g(5.4, -76.8); t.site('lost', x, z, { y }); t.sight('lost', 'Lost Property', 'The magpies run it. Nothing has ever been given back.', x, z, 3.4); t.spot({ x: x - 0.7, z: z - 1.6, r: 1.8, label: 'Ask for your things', icon: 'hand', deed: 'gullsrest-lost' }); t.secret('relic', x - 1, z - 2.6, y); t.lamp(x, y + 1.6, z, { c: [0.95, 0.74, 0.4], r: 7, size: 0, day: 0.7 }); const [u, v] = W(-6.5, -88); put(i, t, 'rock', { ...pile({ x: u, z: v, y: i.height(u, v), r: 2.6, h: 2.2, n: 7 }), cell: 0.7 }); }
    t.trail([-10, 30], [-25, 32], [-38, 32]); t.trail([-24, 20], [-32, 8], [-37, 3]); t.trail(...UP.map(([a, b]): [number, number] => [a, b])); t.trail([22, 22], [33, 14]); t.trail([14, 46], [24, 44], [33, 42]); t.trail([11, 46], [0, 48], [-18, 46]); t.trail([24, 3], [25, -6], [24, -11]);
    hush(i);
  },
};
