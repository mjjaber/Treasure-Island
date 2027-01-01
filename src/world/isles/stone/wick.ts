import { lerp, TAU } from '../../../core/math';
import { carve, Isle, level } from '../../isle';
import { box, cyl, Island } from '../../world';
import { cave, local, P3, pile, put, stack } from '../stuff';
import { arc, bare, hush, lane, poles, winding } from './land';

/**
 * Wickhaven, the candle makers' town. On the spur north of the houses burns the biggest candle there is: a stair winds around it, and from its top a beam
 * goes over the sea. Along the way to it hang strings of candles, and a row of lamps burns for the ships that did not come home.
 * Places are metres from the middle of the island.
 */
export const CANDLE = { x: 8, z: -70, y: 11.5, r: 3.5, n: 64, rise: 0.34, step: 0.125, a0: 0.9, out: 5.15, top: 11.5 + 64 * 0.34 };
export const STEPS = winding(CANDLE.n, CANDLE.a0, CANDLE.step, CANDLE.rise);
/** Where the stair arrives, and how much of the gallery stays open above it. */
export const ARRIVE = (CANDLE.a0 + CANDLE.n * CANDLE.step) % TAU, OPEN = 0.95;
export const WAY: P3[] = [[26, -18, 3.5], [26, -32, 3.9], [24, -45, 4.6], [20, -55, 7], [16, -62, 10], [12.5, -65.5, 11.5]];
/** The lost ships: on which post their lamp hangs, and which went down first. */
export const ROW = { x: 37, z: -35, r: 5.6, y: 4.2 }, SHIPS = ['Butter Duck', 'Mild Surprise', 'Patient Anna', 'Old Certainty', 'Second Helping'], ORDER = [2, 4, 0, 3, 1];
export const postAt = (k: number): [number, number] => { const a = (k - 2) * 0.44; return [ROW.x + Math.cos(a) * ROW.r, ROW.z + Math.sin(a) * ROW.r]; };
/** The wax yard: the great vat, two kettles on their hearths, racks for dipping. */
export const YARD = { x: -5, z: 37, vat: [-10.5, 40.5] as [number, number], kettles: [[-2.5, 42, 1], [2.2, 38.4, 0.85]] as P3[], racks: [[-9, 31.6, 0.12], [-3.9, 31, 0.1]] as P3[], awning: [[-12.2, 33.6], [-12, 29.4], [-6.4, 33], [-6.2, 28.6], [-0.8, 32.4], [-0.6, 28.2]] as [number, number][] };
export const HIVES: [number, number] = [-22, 52], GROTTO: P3[] = [[1, -94.5, 1.9], [2.6, -89.5, 2.2], [3.5, -84, 2.3]];
/** Posts along the way, for strings of candles. */
export const LINE: [number, number][] = [[23, -21.5], [28.9, -26.5], [23, -32], [28.6, -38], [21.6, -43.5], [26, -50], [17.6, -54.5], [20.6, -61]];
/** Everywhere the cat can be: its own place, and where you stand to stroke it. */
export interface Nap { x: number; y: number; z: number; yaw: number; at: P3 }
export function naps(i: Island): Nap[] {
  const g = (x: number, z: number) => i.height(i.x + x, i.z + z), n = (x: number, z: number, up: number, yaw: number, ax: number, az: number, ay?: number): Nap => ({ x: i.x + x, z: i.z + z, y: g(x, z) + up, yaw, at: [i.x + ax, ay ?? g(ax, az), i.z + az] }), C = CANDLE, a = 1.5;
  return [n(ROW.x + 2.9, ROW.z - 5.6, 0.84, 0.9, ROW.x + 2.2, ROW.z - 4.5), n(-19.9, 51.2, 0.52, 2.6, -19.6, 50), n(0.3, 39.6, 0.62, 1.2, 0.1, 38.5), n(57.6, 20.4, 0.94, -1.2, 56.6, 19.4), { x: i.x + C.x + Math.cos(a) * 4.6, z: i.z + C.z + Math.sin(a) * 4.6, y: C.top, yaw: Math.PI / 2 - a + Math.PI, at: [i.x + C.x + Math.cos(a - 0.3) * 4.4, C.top, i.z + C.z + Math.sin(a - 0.3) * 4.4] }, n(15.6, -66.6, 1.34, -2.2, 16.2, -65.2), n(4.9, -84.3, 0.02, 0.4, 3.7, -86)];
}
/** Which place it has chosen now: a new one every 75 seconds. */
export const napNow = (t: number, n: number) => { const k = Math.floor(t / 75); return ((k * 3) % n + n) % n; };

export const WICKHAVEN: Isle = {
  line: 'The candle makers live here. Blow nothing out before asking.',
  shape: (x, z, h) => { h = level(x, z, h, CANDLE.x, CANDLE.z, 8, CANDLE.y, 6); h = lane(x, z, h, WAY, 2, 4.5); h = level(x, z, h, ROW.x, ROW.z, 7.5, ROW.y, 5); h = level(x, z, h, YARD.x, YARD.z, 10, 4, 6); h = level(x, z, h, HIVES[0], HIVES[1], 5, 4, 5); return carve(x, z, h, GROTTO.map(([a, b, y]) => [a, b, y]), 2.5, 1.1); },
  woods: { trees: 15, palms: 4, lush: 1.15 },
  mood: { haze: 1.2, fog: [0xf0cfa8, 0.3], fogNight: [0x3a2a44, 0.4], sun: 1.05, calls: [['gull', 2], ['beesong', 2.2], ['softbell', 0.8], ['bubblepot', 1.1]], callsNight: [['chirp', 5], ['softbell', 0.9], ['owl', 0.7], ['purr', 0.5]] },
  build(i, t) {
    const W = (x: number, z: number): [number, number] => [i.x + x, i.z + z], g = (x: number, z: number) => i.height(i.x + x, i.z + z), C = CANDLE, [cx, cz] = W(C.x, C.z);
    // ── the great candle ──
    t.site('candle', cx, cz, { y: C.y }); t.keep(cx, cz, 9); t.solid(cyl(cx, cz, C.y - 2, C.top, C.r)); for (const s of STEPS) t.solid(arc(cx, cz, s.a, 0.36, C.r - 0.2, C.out, C.y + s.y - 0.3, C.y + s.y));
    const from = ARRIVE - 0.06, n = 20; for (let k = 0; k < n; k++) { const w = (TAU - OPEN) / n, a = from + (k + 0.5) * w; t.solid(arc(cx, cz, a, 0.85, C.r - 0.2, 5.4, C.top - 0.3, C.top), arc(cx, cz, a, 0.9, 5.3, 5.5, C.top - 0.3, C.top + 1)); } for (let k = 0; k < 3; k++) { const a = from - OPEN + (k + 0.5) * (OPEN / 3); t.solid(arc(cx, cz, a, 0.9, 5.3, 5.5, C.top - 1.2, C.top + 1)); } t.solid(cyl(cx, cz, C.top, C.top + 3.4, 1.55));
    for (let k = 4; k < C.n; k += 1) { const s = STEPS[k]; if (k % 2) t.solid(arc(cx, cz, s.a, 0.5, 5.1, 5.26, C.y + s.y - 0.4, C.y + s.y + 0.95)); } // rope rail: nobody falls off by accident
    t.lamp(cx, C.top + 2, cz, { c: [0.6, 0.42, 0.2], r: 24, size: 2.4, day: 0.4 }); for (const [k, a] of [[0, 1.1], [1, 3.3], [2, 5.4]]) t.lamp(cx + Math.cos(a) * 5.9, C.y + 4 + k * 5.5, cz + Math.sin(a) * 5.9, { c: [0.95, 0.62, 0.28], r: 10, size: 0.7 });
    { const [x, z] = W(C.x + 7.2, C.z + 6.4); t.sight('candle', 'The Last Candle', 'They began to pour it in the year of the long night. It should last until Thursday week.', x, z, 5); const a = ARRIVE + 1.3; t.sight('gallery', 'Top of the Candle', 'From here you can see every light on the sea, and a few that are not there.', cx + Math.cos(a) * 4.4, cz + Math.sin(a) * 4.4, 4, C.top); const p = (q: number): { x: number; z: number; y: number } => ({ x: cx + Math.cos(q) * 4.5, z: cz + Math.sin(q) * 4.5, y: C.top }); t.spot({ ...p(ARRIVE + 2.1), r: 1.5, label: 'Lean on the rail', icon: 'eye', deed: 'rest' }); t.spot({ ...p(ARRIVE + 3.5), r: 1.6, label: 'Send up a lantern', icon: 'up', deed: 'wickhaven-lantern' }); t.site('lanterns', p(ARRIVE + 3.9).x, p(ARRIVE + 3.9).z, { y: C.top, yaw: 1 }); }
    // little sisters of the great candle grow at its foot
    for (const [x, z, r, h] of [[15.6, -66.6, 0.5, 1.3], [1.5, -76.5, 1.15, 4.4], [-0.2, -73.2, 0.75, 2.6], [14.6, -76, 0.95, 3.3], [3.8, -62.9, 0.8, 2.2], [16.4, -73.6, 0.5, 1.5]]) { const [X, Z] = W(x, z); t.site('stub', X, Z, { s: r, n: Math.round(h * 10) }); t.solid(cyl(X, Z, i.height(X, Z) - 1, i.height(X, Z) + h, r)); }
    { const [x, z] = W(0.6, -66.6); t.site('snuffer', x, z, { yaw: 2.2, y: g(0.6, -66.6) }); t.solid(cyl(x, z, i.height(x, z) - 1, i.height(x, z) + 4, 0.16)); const [sx, sz] = W(1.9, -65.6); t.spot({ x: sx, z: sz, r: 2, label: 'Ring the snuffer', icon: 'bell', deed: 'wickhaven-snuffer' }); }
    // ── strings of candles along the way ──
    for (const [k, p] of poles(i, t, LINE, 3.6).entries()) { t.site('pole', p[0], p[2], { n: k, y: p[1] }); if (k % 2) t.lamp(p[0], p[1] + 2.6, p[2], { c: [0.95, 0.62, 0.3], r: 8.5, size: 0.5 }); }
    // ── a lamp for every ship that did not come home ──
    { const R = ROW, [x, z] = W(R.x, R.z); t.site('row', x, z, { y: R.y, room: 8 }); SHIPS.forEach((s, k) => { const [a, b] = postAt(k), [X, Z] = W(a, b); t.site('shiplamp', X, Z, { n: k, y: R.y }); t.solid(cyl(X, Z, R.y - 1, R.y + 2.6, 0.13)); const [u, v] = W(lerp(a, R.x, 0.22), lerp(b, R.z, 0.22)); t.spot({ x: u, z: v, r: 1.25, label: `Light "${s}"`, icon: 'fire', deed: 'wickhaven-ship', n: k }); }); for (let k = 0; k < 11; k++) { const a = (k - 5) * 0.235; t.solid(arc(x, z, a, 0.92, 6.3, 6.9, R.y - 1, R.y + 0.82)); } const [lx, lz] = W(R.x - 2.3, R.z - 0.2); t.site('book', lx, lz, { yaw: Math.PI / 2, y: R.y }); t.solid(box(lx, lz, R.y - 1, R.y + 1.05, 0.34, 0.3, Math.PI / 2)); t.spot({ x: lx - 0.7, z: lz, r: 1.5, label: 'Read the book of ships', icon: 'book', deed: 'wickhaven-page', n: 0 }); t.sight('row', 'The Row of Lost Lamps', 'One lamp for every ship that did not come home. Some of them are only late.', x, z, 6); t.riddle('the row of lost lamps', x - 3, z + 1, 6); t.secret('chest2', x + 1.2, z + 0.2, R.y); t.lamp(x + 4.6, R.y + 2, z, { c: [0.8, 0.6, 0.36], r: 11, size: 0 }); const [sx, sz] = W(R.x - 1, R.z + 5.4); t.site('lanterns', sx, sz, { yaw: 0.4, y: i.height(sx, sz) }); t.spot({ x: sx, z: sz, r: 1.8, label: 'Send up a lantern', icon: 'up', deed: 'wickhaven-lantern' }); }
    // ── the wax yard ──
    { const Y = YARD, [vx, vz] = W(...Y.vat), y = 4; t.site('vat', vx, vz, { y }); t.keep(...W(Y.x, Y.z), 10); t.solid(cyl(vx, vz, y - 1, y + 1.9, 2.1)); for (let k = 0; k < 14; k++) { const a = ((k + 0.5) / 14) * TAU; if (Math.abs(Math.atan2(Math.sin(a + 0.6), Math.cos(a + 0.6))) > 0.4) t.solid(arc(vx, vz, a, 0.5, 2, 2.25, y, y + 2.15)); } t.zone({ k: 'bounce', x: vx, z: vz, r: 1.8, y0: y + 1.7, y1: y + 2.3, p: 8.4 }); for (let k = 0; k < 4; k++) { const r = 4.35 - k * 0.55; t.solid(arc(vx, vz, -0.6, 0.6, r - 0.3, r + 0.3, y - 1, y + 0.46 * (k + 1))); } t.lamp(vx - 1.6, y + 0.8, vz - 2.2, { c: [0.85, 0.36, 0.1], r: 8, size: 0, day: 0.2 }); put(i, t, 'steam', { x: vx, y: y + 1.9, z: vz, r: 1.6, h: 3, n: 5 });
      Y.kettles.forEach(([a, b, s], k) => { const [X, Z] = W(a, b); t.site('kettle', X, Z, { s, n: k, y }); t.solid(cyl(X, Z, y - 1, y + 1.35 * s, 1.05 * s)); t.lamp(X, y + 0.5, Z, { c: [0.85, 0.36, 0.1], r: 7, size: 0, day: 0.2 }); put(i, t, 'steam', { x: X, y: y + 1.35 * s, z: Z, r: 0.5, h: 2.2, n: 3 }); }); { const [X, Z] = W(Y.kettles[0][0] - 0.4, Y.kettles[0][1] - 1.8); t.spot({ x: X, z: Z, r: 1.5, label: 'Dip the candle once more', icon: 'down', deed: 'wickhaven-dip' }); } for (const [k, [a, b, w]] of Y.racks.entries()) { const [X, Z] = W(a, b), p = { x: X, z: Z, yaw: w }; t.site('rack', X, Z, { yaw: w, n: k, y }); for (const e of [-1.7, 1.7]) { const [u, v] = local(p, e, 0); t.solid(cyl(u, v, y - 1, y + 2.2, 0.12)); } } t.sight('wax', 'The Wax Yard', 'Twelve dips make a candle. Thirteen make an argument.', ...W(-5.5, 37.5), 7); t.riddle('the wax yard', ...W(-4, 35.5), 7); put(i, t, 'junk', { k: 'crates', x: W(5.6, 35)[0], z: W(5.6, 35)[1], yaw: 0.4 }); put(i, t, 'junk', { k: 'barrel', x: W(-13.9, 36)[0], z: W(-13.9, 36)[1] }); for (const p of poles(i, t, Y.awning, 3, 0.11)) t.site('tentpole', p[0], p[2], { y: p[1] }); t.site('bench', ...W(-5.2, 45.6), { yaw: 0, y }); }
    t.bald(...W(ROW.x, ROW.z), 5.9, 0.86); t.bald(...W(-4.9, 37.2), 5, 0.86); t.bald(...W(...YARD.vat), 2.5);
    // ── the workforce ──
    { const [x, z] = W(...HIVES); t.site('hives', x, z, { yaw: 2.6, y: 4, room: 6 }); const p = { x, z, yaw: 2.6 }; for (const e of [0, 1]) { const [X, Z] = local(p, 0, e * 1.9 - 0.9); t.solid(box(X, Z, 3, 4.5, 2.4, 0.34, 2.6)); } t.sight('hives', 'The Workforce', 'Nine thousand workers, one queen and no complaints that anyone can prove.', ...W(HIVES[0] + 1, HIVES[1] - 2.5), 5); const [sx, sz] = local(p, 1.4, -2); t.spot({ x: sx, z: sz, r: 1.8, label: 'Ask for some honey', icon: 'fruit', deed: 'wickhaven-honey' }); t.riddle('the beehives', x, z, 5); put(i, t, 'life', { k: 'butterfly', x, z, r: 5, n: 7, col: 0xffc04a }); put(i, t, 'motes', { k: 'glints', x, y: 4.4, z, rx: 3.4, h: 2, n: 36, size: 0.02, col: 0xffb030 }); }
    // ── hidden under the spur, behind the beach: the first candle of all ──
    { const L = GROTTO.map(([a, b, y]): P3 => [i.x + a, i.z + b, y]); bare(t, L, 3); put(i, t, 'rock', { ...cave({ line: L.slice(1), r: 1.9, h: 2.5, end: 'shut' }), cell: 0.42 }); const [x, z] = W(3.7, -84.2); t.site('first', x, z, { y: g(3.7, -84.2), yaw: 0 }); t.sight('first', 'The First Candle', 'Lit before there was a town. Nobody has dared to sneeze in here since.', x, z + 0.4, 3.2); t.spot({ x: x - 0.3, z: z - 1, r: 1.8, label: 'Light yours on it', icon: 'fire', deed: 'wickhaven-first' }); t.lamp(x, g(3.7, -84.2) + 0.7, z, { c: [1, 0.66, 0.3], r: 7, size: 0.5, day: 0.8 }); put(i, t, 'motes', { k: 'dust', x, y: 2.2, z, rx: 1.6, h: 2, n: 24 }); }
    { const [x, z] = W(-6.5, -93); put(i, t, 'rock', { ...stack({ x, z, y: i.height(x, z), h: 5.5, r: 1.7, lean: 0.1 }), cell: 0.55, far: true }); const [u, v] = W(8.4, -95); put(i, t, 'rock', { ...pile({ x: u, z: v, y: i.height(u, v), r: 2, h: 1.6, n: 5 }), cell: 0.5 }); }
    // ── by the pier: a box of lanterns, and somewhere for the cat to sit ──
    { const [x, z] = W(57.6, 20.4); t.site('perch', x, z, { yaw: 0.3 }); t.solid(box(x, z, i.height(x, z) - 1, i.height(x, z) + 0.9, 0.5, 0.45, 0.3)); const [u, v] = W(58.2, 8.2); t.site('lanterns', u, v, { yaw: -0.8 }); t.spot({ x: u, z: v, r: 1.9, label: 'Send up a lantern', icon: 'up', deed: 'wickhaven-lantern' }); }
    { const q = naps(i)[0]; t.spot({ x: q.at[0], y: q.at[1], z: q.at[2], r: 1.9, label: 'Stroke the cat', icon: 'hand', deed: 'wickhaven-cat' }); t.secret('relic', ...W(-18, 48.4)); }
    t.trail([26, -12], [26, -32], [24, -45], [20, -55], [16, -62], [12.6, -65]); t.trail([26, -33], [33, -35]); t.trail([12, 20], [4, 28], [-3, 35], [-8, 37]); t.trail([-10, 36], [-16, 44], [-20, 48.5]);
    hush(i);
  },
};
