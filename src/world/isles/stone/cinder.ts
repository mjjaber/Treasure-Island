import { lerp, sat, TAU } from '../../../core/math';
import { carve, Isle, level } from '../../isle';
import { box, cyl, Island } from '../../world';
import { local, P3, pile, put, putOn, stack } from '../stuff';

/**
 * Cindertooth Fort: its powder tower blew up, and the fire never quite went out. Half the tower still stands, leaning over the hole it made, and the hole
 * is a warm pool now. The gunner was sorry. He wrote so three times, and from the three drafts one can learn how to aim his last cannon.
 * Places are metres from the middle of the island.
 */
export const HOLE = { x: -52, z: 5, r: 8, deep: -2.7 };
/** The tower: foot, inner and outer radius, how far it leans (radians, towards -x). `top`: how high its wall still stands at an angle from +x. */
export const TOOTH = { x: -32.6, z: -2.4, r0: 4.05, r1: 4.75, lean: 0.17, y: 9.6, floor: 6.72, loft: 11.4 };
export const toothTop = (a: number) => { const d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI; return lerp(20.5, 2.4, sat((d - 0.06) * 1.28) ** 1.25) + 1.5 * Math.sin(a * 5.3) + 0.9 * Math.sin(a * 11 + 1); };
/** The way in: angle and half width. */
export const TDOOR = { a: -2.53, w: 0.3, h: 2.15 };
/** Steps inside the tower: angle, height above its foot. */
export const RUNGS = Array.from({ length: 22 }, (_, k) => ({ a: -2.05 + (k + 0.5) * 0.168, y: (k + 1) * 0.3055 }));
export const CANNON = { x: -38, z: 35, y: 9.4, marks: 8, right: 7, high: 4, steps: 5 };
/** The powder room behind the cracked wall: middle, size; it opens towards the cannon. */
export const ROOM = { x: -44, z: -27, w: 6.4, d: 5.6, h: 3.1, y: 11 };
const ang = (ax: number, az: number, bx: number, bz: number) => Math.atan2(-(bx - ax), -(bz - az));
/** Where the barrel looks when it points at mark k (1..8, from left to right). Seven is the bad wall, eight is the tower. */
export const aimYaw = (k: number) => ang(CANNON.x, CANNON.z, ROOM.x, ROOM.z + ROOM.d / 2) - (k - CANNON.right) * 0.245;
export type Hit = 'tower' | 'wall' | 'battery' | 'sea' | 'ground';
/** What a shot from mark k with the barrel at notch e does: where it starts, where it lands, seconds in the air. */
export function shot(i: Island, k: number, e: number): { a: P3; b: P3; what: Hit; T: number } {
  const y = aimYaw(k), dx = -Math.sin(y), dz = -Math.cos(y), a: P3 = [i.x + CANNON.x + dx * 2, CANNON.y + 1.35 + e * 0.12, i.z + CANNON.z + dz * 2]; let d = [15, 31, 49, 57.6, 96][e - 1], what: Hit = 'ground'; if (k === 8 && e > 1) { d = 33; what = 'tower'; } else if (k === 7 && e === 4) what = 'wall'; else if (k === 7 && e === 3) what = 'battery';
  const x = i.x + CANNON.x + dx * d, z = i.z + CANNON.z + dz * d, h = i.height(x, z); if (what === 'ground' && h < 0.1) what = 'sea'; return { a, b: [x, what === 'tower' ? CANNON.y + 2 + e * 1.6 : what === 'wall' ? ROOM.y + 1.5 : Math.max(h, 0), z], what, T: 0.5 + d * 0.021 };
}
export const ROOMYAW = ang(ROOM.x, ROOM.z, CANNON.x, CANNON.z);
/** Cannons that ran like wax, the line of buckets, heaps of embers. */
export const MELTED: P3[] = [[-44, -14.5, 0.5], [-39.5, -12.6, 0.1], [-48.8, -14.2, 0.95]], HEAPS: P3[] = [[-37.6, 15.2, 1], [-27.8, -12.5, 0.8], [-60, -11, 0.9]];
export const KEG: P3 = [-50.5, 27.5, 0], HUT: [number, number] = [-7, -48], FLAGS: P3[] = [[-28.5, 9.5, 0.2], [-42.5, 24.5, 1.3], [20, -50, -0.4], [4, -47.5, 0.3]];
/** The line of buckets from the beach to the fort. */
export const BUCKETS: [number, number][] = (() => { const P: [number, number][] = [[15.5, -77], [14.6, -67], [13.6, -58], [12.7, -48], [11.8, -38], [5.5, -31.5], [-8, -33.5], [-20, -33], [-27, -23], [-27.4, -14]], L: [number, number][] = []; for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.3); for (let i = 0; i < n; i++) L.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); } return L; })();
/** From the tower's own upright coordinates to the world: it leans. */
export const leanAt = (i: Island, x: number, y: number, z: number): P3 => { const c = Math.cos(TOOTH.lean), s = Math.sin(TOOTH.lean); return [i.x + TOOTH.x + x * c - y * s, TOOTH.y + x * s + y * c, i.z + TOOTH.z + z]; };

export const CINDERTOOTH: Isle = {
  line: 'The gunner was told to test one barrel. He is very sorry about the others.',
  shape: (x, z, h) => {
    const dx = x - HOLE.x, dz = z - HOLE.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx); h = level(x, z, h, TOOTH.x, TOOTH.z, 6.4, TOOTH.y, 4); h = level(x, z, h, CANNON.x, CANNON.z, 5, CANNON.y, 5); h = level(x, z, h, ROOM.x, ROOM.z, 6.5, ROOM.y, 4); h = level(x, z, h, -46, -14.5, 3.5, 10.2, 4);
    // the hole: steep under the tower, gentle towards the south, with a torn lip
    const R = 18.5 + 8 * Math.max(0, Math.cos(a - 1.45)) ** 2 + 1.2 * Math.sin(a * 5 + 1) + 0.8 * Math.sin(a * 9), u = (d - HOLE.r) / (R - HOLE.r); if (u < 1) { const lip = Math.max(h, 2.2); h = Math.min(h, u < 0 ? lerp(0.25, HOLE.deep, sat(-u * 2.1)) : lerp(0.25, lip, u ** 1.12)); } else if (d < R + 7 && h > 3) h += 1.1 * (1 - (d - R) / 7) * Math.max(0, 0.6 + 0.4 * Math.sin(a * 7)) * (Math.hypot(x - TOOTH.x, z - TOOTH.z) < 8 || Math.hypot(x - CANNON.x, z - CANNON.z) < 8 ? 0 : 1);
    return carve(x, z, h, [[-57, 6, -2.4], [-72, 9, -2.6], [-98, 12, -6]], 2.7, 4.2);
  },
  pal: { rock: 0x6b5f5b, rock2: 0x453c3b, grass: 0x8a8c50, grass2: 0x6e7444, sand: 0xd2c0a0 }, woods: { trees: 9, palms: 5, lush: 0.55, tropic: 0 },
  mood: { haze: 1.7, fog: [0xc9a58c, 0.35], fogNight: [0x4a2016, 0.5], sun: 0.95, calls: [['gull', 1.6], ['hisswet', 1.5], ['embercrack', 3], ['creakslow', 1]], callsNight: [['embercrack', 6], ['hisswet', 2], ['rumblelow', 1], ['owl', 0.6]] },
  build(i, t) {
    const W = (x: number, z: number): [number, number] => [i.x + x, i.z + z], T = TOOTH, [tx, tz] = W(T.x, T.z);
    // ── half a tower ──
    t.site('tooth', tx, tz, { y: T.y }); t.bald(tx, tz, 4.8); t.keep(tx, tz, 8); for (let j = 0; j < 7; j++) for (let k = 0; k < 18; k++) { const a = ((k + 0.5) / 18) * TAU, y = j * 2, top = toothTop(a); if (top < y + 0.5 || (!j && Math.abs(a - TAU - TDOOR.a) < TDOOR.w)) continue; const [x, , z] = leanAt(i, Math.cos(a) * 4.4, y + 1, Math.sin(a) * 4.4); t.solid(box(x, z, T.y + y - (j ? 0 : 1), T.y + Math.min(y + 2, j === 6 ? 21 : top), 0.82, 0.36, Math.PI / 2 - a)); }
    for (const s of RUNGS) { const [x, , z] = leanAt(i, Math.cos(s.a) * 3.2, s.y, Math.sin(s.a) * 3.2), y = T.y + s.y; t.solid(box(x, z, y - 0.3, y, 0.42, 0.85, Math.PI / 2 - s.a)); }
    { const y = T.y + T.floor; for (const [a, r, hw, hd] of [[1.98, 2.5, 1.5, 1.35], [2.75, 2.5, 1.4, 1.2]]) { const [x, , z] = leanAt(i, Math.cos(a) * r, T.floor, Math.sin(a) * r); t.solid(box(x, z, y - 0.25, y, hw, hd, Math.PI / 2 - a)); } const p = leanAt(i, -0.2, T.floor, 3.3); put(i, t, 'ladder', { x: p[0], y, z: p[2], yaw: Math.PI, h: 4.5 }); const Y = T.y + T.loft; for (const [a, r, hw, hd] of [[1.35, 2.7, 1.5, 1.25], [0.55, 2.7, 1.5, 1.2], [-0.25, 2.8, 1.3, 1.1]]) { const [x, , z] = leanAt(i, Math.cos(a) * r, T.loft, Math.sin(a) * r); t.solid(box(x, z, Y - 0.25, Y, hw, hd, Math.PI / 2 - a)); }
      const e = leanAt(i, 1.7, T.loft, 1.2); t.sight('tooth', 'The Tooth', 'Half a powder tower. The other half is all over the island, and some of it is in the sea.', e[0], e[2], 4, Y); const l = leanAt(i, -0.9, T.floor, 2.6); t.spot({ x: l[0], z: l[2], y, r: 2, label: 'Read the second draft', icon: 'book', deed: 'cindertooth-letter', n: 1 }); t.spot({ x: e[0], z: e[2], y: Y, r: 2.2, label: 'Sit on the edge', icon: 'hand', deed: 'rest' }); }
    { const p = leanAt(i, 1.6, 1, 0); t.lamp(p[0], T.y + 1.2, p[2], { c: [0.75, 0.26, 0.06], r: 12, size: 1, day: 0.25 }); const q = leanAt(i, 1.2, 9.4, 0); t.lamp(q[0], T.y + 9.6, q[2], { c: [0.7, 0.24, 0.05], r: 12, size: 0.9, day: 0.15 }); t.noise('fire', tx, T.y + 2, tz, 18, 0.7); t.noise('wind', tx, T.y + 12, tz, 22, 0.5); }
    { const [x, z] = W(T.x + 5.5, T.z + 7.5); t.riddle('the leaning tower', x, z, 4); }
    // ── the hole, and the warm pool at its bottom ──
    const [hx, hz] = W(HOLE.x, HOLE.z); t.site('hole', hx, hz, { y: 0 }); t.keep(hx, hz, 16); t.zone({ k: 'heal', x: hx, z: hz, r: 8.5, y0: -4, y1: 1.4, p: 3 }); t.sight('hole', 'The Warm Hole', 'The bang dug it, the sea filled it, and the embers keep it at the temperature of soup.', hx, hz + 7.5, 8, 0.3); t.lamp(hx, 1.2, hz, { c: [0.72, 0.28, 0.08], r: 17, size: 0, day: 0.12 }); for (const [x, z, r, h] of [[-52, 4, 3.5, 5], [-47.5, 8, 2, 4], [-56, 1, 2, 4]]) put(i, t, 'steam', { x: i.x + x, y: 0.1, z: i.z + z, r, h, n: 6, dense: 0.5 }); put(i, t, 'motes', { k: 'embers', x: hx, y: 0.4, z: hz, rx: 9, rz: 9, h: 9, n: 60, size: 0.02 }); t.noise('vent', hx, 0, hz, 20, 0.5);
    { const [x, z] = W(-49, 14.4); t.spot({ x, z, r: 2.2, label: 'Warm your feet', icon: 'hand', deed: 'rest' }); const [X, Z] = W(-55.4, 13.6); t.site('draft', X, Z, { yaw: 2.6, n: 2, room: 1 }); t.spot({ x: X, z: Z, r: 2, label: 'Read the third draft', icon: 'book', deed: 'cindertooth-letter', n: 2 }); }
    // ── cannons that ran like wax ──
    for (const [x, z, a] of MELTED) { const [X, Z] = W(x, z); t.site('melted', X, Z, { yaw: a, n: MELTED.findIndex((m) => m[0] === x), room: 2.6 }); t.solid(cyl(X, Z, i.height(X, Z) - 1, i.height(X, Z) + 0.9, 0.62)); } { const [x, z] = W(-44, -14.5); t.sight('melted', 'The Melted Battery', 'They were the pride of the fort. Now they are more of a puddle with opinions.', x, z, 7); }
    for (const [x, z, s] of HEAPS) { const [X, Z] = W(x, z), y = i.height(X, Z); t.site('heap', X, Z, { s, n: HEAPS.findIndex((m) => m[0] === x), room: 2 }); t.solid(cyl(X, Z, y - 1, y + 0.45 * s, 0.8 * s)); t.lamp(X, y + 0.7, Z, { c: [0.7, 0.22, 0.05], r: 8, size: 0.7, day: 0.12 }); t.spot({ x: X, z: Z, r: 2.3, label: 'Pour a bucket on it', icon: 'bucket', deed: 'cindertooth-bucket', n: HEAPS.findIndex((m) => m[0] === x) }); }
    // ── the last cannon ──
    { const C = CANNON, [x, z] = W(C.x, C.z), y = C.y; put(i, t, 'floor', { x, z, y: y + 0.16, w: 7.6, d: 7.6, round: true, worn: 0.3 }); t.site('cannon', x, z, { y: y + 0.16, room: 6 }); t.bald(x, z, 3.7, 0.8); t.solid(cyl(x, z, y - 1, y + 1.15, 0.95)); const q = aimYaw(C.right), P = (a: number, r: number): [number, number] => [x - Math.sin(a) * r, z - Math.cos(a) * r]; t.sight('cannon', 'The Last Cannon', 'It is loaded, polished and ashamed. Somebody wrote SORRY on the barrel.', x, z, 6); t.riddle('the last cannon', x, z, 8);
      const S = (a: number, label: string, icon: string, n: number) => { const [X, Z] = P(q + a, 1.9); t.spot({ x: X, z: Z, y: y + 0.16, r: 1.15, label, icon, deed: 'cindertooth-aim', n }); }; S(Math.PI / 2 + 0.25, 'Push it to the left', 'wheel', 0); S(-Math.PI / 2 - 0.25, 'Push it to the right', 'wheel', 1); S(Math.PI - 0.5, 'Raise it a notch', 'up', 2); S(Math.PI + 0.5, 'Lower it a notch', 'dn', 3); { const [X, Z] = P(q + Math.PI, 2.9); t.spot({ x: X, z: Z, y: y + 0.16, r: 1.3, label: 'Light the fuse', icon: 'fire', deed: 'cindertooth-fire' }); } const [bx, bz] = P(q + 2.3, 4.6); put(i, t, 'junk', { k: 'barrel', x: bx, z: bz }); const [kx, kz] = P(q - 2.3, 4.7); put(i, t, 'junk', { k: 'chair', x: kx, z: kz, yaw: q }); }
    // ── the powder room behind the cracked wall ──
    { const R = ROOM, [x, z] = W(R.x, R.z), yaw = ROOMYAW, p = { x, z, yaw }, y = R.y; t.site('room', x, z, { yaw, y, room: 8 }); t.bald(x, z, 3.4); const B = (lx: number, lz: number, hw: number, hd: number, y0: number, y1: number) => { const [X, Z] = local(p, lx, lz); return box(X, Z, y0, y1, hw, hd, yaw); }; for (const s of [-1, 1]) t.solid(B(s * (R.w / 2 + 0.5), 0.2, 0.75, R.d / 2 + 0.4, y - 1, y + R.h + 0.6)); t.solid(B(0, R.d / 2 + 0.5, R.w / 2 + 1.2, 0.7, y - 1, y + R.h + 0.6), B(0, 0.2, R.w / 2 + 1.2, R.d / 2 + 1, y + R.h - 0.1, y + R.h + 0.9)); for (const s of [-1, 1]) t.solid(B(s * 2.5, -R.d / 2, 0.75, 0.55, y - 1, y + R.h)); const door = B(0, -R.d / 2, 1.8, 0.5, y - 1, y - 1); t.solid(door); putOn(i).gates.push({ key: 'cindertooth wall', solid: door, top: y + R.h }); const [sx, sz] = local(p, 0, 1.1); t.secret('chest3', sx, sz, y); t.sight('room', 'The Dry Powder Room', 'The only room that did not explode, because he kept missing it.', x, z, 2.5, y); { const [mx, mz] = local(p, 2.9, -4.1); t.spot({ x: mx, z: mz, r: 1.7, label: 'Stack the wall again', icon: 'hand', deed: 'cindertooth-mend', hold: 0.8 }); } const [fx, fz] = local(p, 0, -5); t.sight('crack', 'The Bad Wall', 'Orders were to knock it down gently. It has been waiting ever since.', fx, fz, 5); }
    // ── the gunner lived here, well away from everything that burns ──
    { const [x, z] = W(...HUT), y = i.height(x, z), yaw = 2.6, Q = (a: number, r: number, h: number): P3 => { const [X, Z] = local({ x, z, yaw }, a, r); return [X, i.height(X, Z) + h, Z]; }; t.site('hut', x, z, { yaw, room: 5 }); put(i, t, 'cloth', { k: 'sail', corners: [Q(-2.4, -1.9, 1.9), Q(2.4, -2, 2.1), Q(2.2, 2, 2.9), Q(-2.2, 2, 2.7)], poles: true, sag: 0.3, col: 0xb9a888, torn: 0.25, seed: 6 }); put(i, t, 'junk', { k: 'bedroll', x: Q(-1, 0.6, 0)[0], z: Q(-1, 0.6, 0)[2], yaw: yaw + 1.5 }); put(i, t, 'junk', { k: 'crates', x: Q(1.5, 1.3, 0)[0], z: Q(1.5, 1.3, 0)[2], yaw, s: 0.8 }); put(i, t, 'fire', { k: 'candles', x: Q(1.5, 1.3, 0)[0], y: Q(1.5, 1.3, 0)[1] + 0.84, z: Q(1.5, 1.3, 0)[2], n: 1, r: 0.05 }); const d = Q(0.4, -0.6, 0); t.site('draft', d[0], d[2], { yaw: yaw + 0.3, n: 0 }); t.spot({ x: d[0], z: d[2], r: 2.1, label: 'Read the first draft', icon: 'book', deed: 'cindertooth-letter', n: 0 }); t.sight('hut', "The Gunner's Corner", 'One bed, fourteen buckets of water, and not a candle more than he can watch.', x, z, 7); put(i, t, 'junk', { k: 'tankards', x: Q(2.6, -0.6, 0)[0], z: Q(2.6, -0.6, 0)[2], n: 3 }); void y; }
    { const [x, z] = W(14.5, -75); t.sight('buckets', 'The Bucket Line', 'Every bucket is full. In the end the rain did it, on the next Tuesday.', x, z, 8); } { const [x, z] = W(19, -44); put(i, t, 'bell', { x, z, yaw: 0.6, key: 'cindertooth bell', s: 1.1 }); t.spot({ x, z, r: 2, label: 'Ring the fire bell', icon: 'bell', deed: 'cindertooth-bell' }); t.riddle('the fire bell', x, z, 5); }
    // ── a keg at the rim. He calls it the quick way down ──
    { const [x, z] = W(KEG[0], KEG[1]), y = i.height(x, z); t.site('keg', x, z, { yaw: ang(KEG[0], KEG[1], HOLE.x, HOLE.z), room: 2.4 }); t.solid(cyl(x, z, y - 1, y + 0.5, 0.5)); t.spot({ x, z, r: 2, label: 'Sit on it and light it', icon: 'fire', deed: 'cindertooth-keg', hold: 0.5 }); t.sight('keg', 'The Quick Way Down', 'A seat, a fuse and a pool. He tested it once and has been smiling since.', x, z, 5); }
    { const [x, z] = W(-51.3, 19), y = i.height(i.x + KEG[0], i.z + KEG[1]); t.zone({ k: 'push', x, z, r: 11, y0: y + 1.6, y1: y + 16, p: 13, yaw: ang(KEG[0], KEG[1], HOLE.x, HOLE.z) }); }
    for (const [x, z, a] of FLAGS) { const [X, Z] = W(x, z); t.site('flag', X, Z, { yaw: a, n: Math.round(x * 7) & 7 }); t.solid(cyl(X, Z, i.height(X, Z) - 1, i.height(X, Z) + 5, 0.12)); } for (const [x, z] of BUCKETS) { const [X, Z] = W(x, z); if (Math.hypot(i.height(X + 0.6, Z) - i.height(X - 0.6, Z), i.height(X, Z + 0.6) - i.height(X, Z - 0.6)) > 0.5) continue; t.site('bucket', X, Z, { n: Math.round(x * 13 + z * 7) }); }
    for (const [x, z, s] of [[-63, -19, 1], [-28, 25, 1.15], [-19, 34, 0.85], [-60, 27, 1], [-34, -34, 0.9], [-70, 18, 0.8]] as P3[]) { const [X, Z] = W(x, z); t.site('charred', X, Z, { s, yaw: x, room: 2, n: Math.round(x * 3) }); t.solid(cyl(X, Z, i.height(X, Z) - 1, i.height(X, Z) + 4 * s, 0.34 * s)); }
    for (const q of [stack({ x: i.x - 80, z: i.z - 2, y: -2, h: 8, r: 2.4, lean: 0.14, far: true }), stack({ x: i.x - 84, z: i.z + 21, y: -2.6, h: 6, r: 1.9, far: true }), pile({ x: i.x - 72, z: i.z + 1.5, y: 1, r: 2.6, h: 2.2, n: 5 })]) put(i, t, 'rock', { ...q, cell: 0.6, far: true, moss: 0.1 });
    for (const [x, z, r, h] of [[-44, 17.5, 1.9, 1.3], [-58, -8, 2, 1.5], [-63.5, 14, 2, 1.4]]) put(i, t, 'rock', pile({ x: i.x + x, z: i.z + z, y: i.height(i.x + x, i.z + z), r, h, n: 5, moss: 0 }));
    t.trail([14, -70], [14, -52], [12, -38], [4, -32.5], [-9, -35], [-21, -34], [-28, -22], [-28.5, -11]); t.trail([2, -35], [-5, -45]); t.trail([-26.8, -8], [-26.5, 6], [-31, 20], [-36, 30]); t.trail([-33, -24], [-41, -19], [-46, -19]); t.trail([-41, 32], [-49, 27], [-51, 20], [-51, 14.5]);
    i.noises.push({ night: true, k: 'lava', x: hx, y: 0, z: hz, r: 30, v: 0.6 });
  },
};
