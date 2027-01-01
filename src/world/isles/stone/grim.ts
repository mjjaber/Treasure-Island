import { lerp, TAU } from '../../../core/math';
import { carve, Isle, level, Tools } from '../../isle';
import { box, cyl, Island } from '../../world';
import { P3, pile, put, putOn, stack } from '../stuff';

/**
 * Grimlatch Fort: a prison that lost its key. A padlock as big as a house hangs over the way in. Behind the walls an upside-down tower goes down into
 * the rock: a round shaft with a stair and seven cells, flooded at the bottom, with a way out to the sea for those who dare to dive.
 * All places are metres from the middle of the island.
 */
export const SHAFT = { x: -47, z: -1, top: 11.6, in: 5.9, wall: 8.1, back: 10.9, rim: 15.4, a0: 0.1, water: -4 };
/** The stair: every step and every landing (with the number of its cell). */
export const TREADS = (() => { const L: { a: number; b: number; y: number; cell: number }[] = []; let a = SHAFT.a0, y = SHAFT.top; const go = (n: number, rise: number) => { for (let i = 0; i < n; i++) { y -= rise; L.push({ a, b: a + 0.0918, y, cell: 0 }); a += 0.0918; } }, land = (cell: number) => { L.push({ a, b: a + 0.4255, y, cell }); a += 0.4255; }; go(12, 0.3); for (let k = 1; k <= 7; k++) { land(k); if (k < 7) go(4, 0.3083); } go(6, 0.3); return L; })();
export const CELLS = TREADS.filter((t) => t.cell).map((t) => ({ n: t.cell, a: (t.a + t.b) / 2, y: t.y }));
/** Days scratched into the wall of each cell, and the three that open number 7. */
export const DAYS = [0, 12, 4, 9, 31, 7, 2, 0], CODE = [5, 2, 3];
/** Where things stand. */
export const GRIM = { pylon: 9.4, latchZ: -36, key: [70, 27, 2.5] as P3, office: [-35, 25] as [number, number], cages: [[-21, -43, 0.9], [-6, -45.5, 0.2], [9, -42, -0.5], [-34, -33, 1.7]] as P3[], soft: [27.6, -4] as [number, number], cove: [-68.6, 4.4, 0.8] as P3, game: [0, 0] as [number, number] };
export const at = (x: number, z: number, a: number, r: number): [number, number] => [x + Math.cos(a) * r, z + Math.sin(a) * r];

/** A piece of a round wall as a box: angle, half its width along the wall, between two radii. */
const arc = (i: Island, a: number, half: number, r0: number, r1: number, y0: number, y1: number) => box(i.x + SHAFT.x + Math.cos(a) * (r0 + r1) / 2, i.z + SHAFT.z + Math.sin(a) * (r0 + r1) / 2, y0, y1, half, (r1 - r0) / 2, Math.PI / 2 - a);

function shaft(i: Island, t: Tools) {
  const S = SHAFT, X = i.x + S.x, Z = i.z + S.z;
  // the paving around the mouth, which also roofs the cells; a low wall keeps people from falling in by accident
  for (let k = 0; k < 22; k++) { const a = ((k + 0.5) / 22) * TAU; t.solid(arc(i, a, 1.72, S.wall - 0.4, S.back + 0.6, S.top - 0.6, S.top), arc(i, a, 2.25, S.back + 0.4, S.rim, S.top - 2.6, S.top)); }
  for (let k = 0; k < 24; k++) { const a = ((k + 0.5) / 24) * TAU; if (a < 0.55 || a > TAU - 0.24) continue; t.solid(arc(i, a, 1.08, S.wall - 0.4, S.wall + 0.1, S.top - 0.2, S.top + 0.72)); }
  for (const s of TREADS) { const n = s.cell ? 2 : 1; for (let k = 0; k < n; k++) { const a = lerp(s.a, s.b, (k + 0.5) / n); t.solid(arc(i, a, ((s.b - s.a) / n) * 4.06 + 0.02, S.in, S.wall + 0.1, s.y - 0.34, s.y)); } }
  // the wall, cut by seven doorways and by the drain under water on the west side
  const cuts = [...CELLS.map((c) => ({ a: c.a, w: 0.105, y0: c.y, y1: c.y + 2.05 })), { a: Math.PI, w: 0.19, y0: -6, y1: -0.7 }].sort((p, q) => p.a - q.a); let from = cuts[cuts.length - 1].a + cuts[cuts.length - 1].w - TAU;
  const wall = (a0: number, a1: number, y0: number, y1: number) => { const n = Math.max(1, Math.ceil((a1 - a0) / 0.24)); for (let k = 0; k < n; k++) t.solid(arc(i, lerp(a0, a1, (k + 0.5) / n), ((a1 - a0) / n) * 4.15 + 0.03, S.wall, S.wall + 0.5, y0, y1)); };
  for (const c of cuts) { if (c.a - c.w > from) wall(from, c.a - c.w, -5, S.top - 0.5); if (c.y0 > -5) wall(c.a - c.w, c.a + c.w, -5, c.y0); wall(c.a - c.w, c.a + c.w, c.y1, S.top - 0.5); from = Math.max(from, c.a + c.w); }
  for (const c of CELLS) {
    const e: [number, number] = [Math.cos(c.a), Math.sin(c.a)], r = (S.wall + S.back) / 2 + 0.1; t.solid(arc(i, c.a, 1.35, S.wall, S.back, c.y - 0.5, c.y), arc(i, c.a, 1.5, S.back, S.back + 0.4, c.y - 0.5, c.y + 2.6), arc(i, c.a, 1.35, S.wall + 0.3, S.back, c.y + 2.35, c.y + 2.7)); for (const s of [-1, 1]) t.solid(box(X + e[0] * r - e[1] * s * 1.5, Z + e[1] * r + e[0] * s * 1.5, c.y - 0.5, c.y + 2.6, 0.16, (S.back - S.wall) / 2, Math.PI / 2 - c.a));
  }
  // number 7 is shut until somebody sets the wheels right
  const c7 = CELLS[6], d = arc(i, c7.a, 0.86, S.wall + 0.16, S.wall + 0.34, c7.y - 1, c7.y - 1); t.solid(d); putOn(i).gates.push({ key: 'grimlatch door', solid: d, top: c7.y + 2.1 });
  // the drain: three metres wide, all under water, then a narrow creek between cliffs
  t.solid(box(X - 11.9, Z, -0.7, 4.95, 3.5, 6.4), box(X - 13.4, Z, 4.9, S.top - 0.4, 2, 6.4)); for (const s of [-1, 1]) t.solid(box(X - 11.9, Z + s * 4.05, -6, -0.7, 3.5, 2.45));
}

export const GRIMLATCH: Isle = {
  line: 'The prison that lost its key. Nobody has dared to leave, or to ask.',
  shape: (x, z, h) => {
    const S = SHAFT, d = Math.hypot(x - S.x, z - S.z); h = level(x, z, h, S.x, S.z, 16.5, S.top, 7); h = level(x, z, h, GRIM.office[0], GRIM.office[1], 4.5, 10.3, 4);
    h = carve(x, z, h, [[-57, -1, -4], [-72, -2.4, -4.4], [-98, -5, -7]], 3.3, 2.6); const c = GRIM.cove; if (h > c[2] || Math.hypot(x - c[0], z - c[1]) < 2.4) h = level(x, z, h, c[0], c[1], 2.3, c[2], 1.7);
    if (d < 13.4) h = d < 11.6 ? S.water : lerp(S.water, h, (d - 11.6) / 1.8); return level(x, z, h, GRIM.key[0], GRIM.key[1], 4, GRIM.key[2], 6);
  },
  pal: { rock: 0x8d8a8c, rock2: 0x6c6a72 }, woods: { trees: 14, palms: 6, lush: 0.8 },
  mood: { haze: 1.5, fog: [0xa9b4b0, 0.3], fogNight: [0x1c3a34, 0.5], sun: 0.92, calls: [['chainclink', 1.6], ['gull', 2], ['creakslow', 1.2], ['crow', 1.1]], callsNight: [['chainclink', 2.4], ['moan', 1.1], ['creakslow', 1.8], ['owl', 0.7]] },
  build(i, t) {
    const W = (x: number, z: number): [number, number] => [i.x + x, i.z + z], F = (x: number, z: number): [number, number] => { const p = i.fortPoint(x, z); return [p.x, p.z]; }, b = i.buildings.find((q) => q.kind === 'fort')!, S = SHAFT, [sx, sz] = W(S.x, S.z);
    // ── the great latch over the way in ──
    for (const s of [-1, 1]) { const [x, z] = F(s * GRIM.pylon, GRIM.latchZ); t.site('pylon', x, z, { yaw: b.yaw, n: s, room: 5 }); t.solid(box(x, z, i.height(x, z) - 3, i.height(x, z) + 17, 1.9, 1.7, b.yaw)); }
    const [lx, lz] = F(0, GRIM.latchZ), ly = i.height(lx, lz); t.site('latch', lx, lz, { yaw: b.yaw, y: ly }); t.keep(lx, lz, 9); t.sight('latch', 'The Great Latch', 'A padlock as big as a house. It locks nothing. It only hangs there, being right.', lx, lz, 10); t.lamp(lx, ly + 7.2, lz, { c: [0.14, 0.62, 0.42], r: 17, size: 1.5, day: 0 });
    { const [x, z] = F(3.6, GRIM.latchZ - 4.5); t.spot({ x, z, r: 2.4, label: 'Knock on the big lock', icon: 'hand', deed: 'grimlatch-knock' }); put(i, t, 'plaque', { x, z, yaw: b.yaw, k: 'wood', s: 1 }); }
    // ── the key, on the beach. Too big to lift ──
    { const [x, z] = W(GRIM.key[0], GRIM.key[1]), yaw = 0.5; t.site('key', x, z, { yaw, room: 6 }); const c = Math.cos(yaw), s = Math.sin(yaw), q = (a: number, r: number): [number, number] => [x + a * c + r * s, z - a * s + r * c], y = i.height(x, z); for (const e of [-1, 1]) { const [X, Z] = q(0, e * 2); t.solid(cyl(X, Z, y - 1, y + 3.3, 0.45)); } for (let k = 0; k < 5; k++) { const [X, Z] = q(-2.6 - k * 1.5, 0); t.solid(box(X, Z, y - 1, y + 0.95 - k * 0.13, 0.78, 0.4, yaw)); } { const [X, Z] = q(-8.6, -0.9); t.solid(box(X, Z, y - 1, y + 0.9, 0.9, 1, yaw)); }
      t.sight('key', 'The Key, Nearly', 'Here it is after all. It took nine people to drop it and none to pick it up.', x, z, 9); t.riddle('the giant key', x, z, 7); const [px, pz] = q(1.6, -3.4); put(i, t, 'plaque', { x: px, z: pz, yaw: yaw + 2.2, k: 'wood', s: 0.9 }); t.spot({ x: px, z: pz, r: 2.2, label: 'Read the sign', icon: 'book', deed: 'grimlatch-page', n: 0 }); }
    // ── cages on long arms along the cliff ──
    for (const [x, z, yaw] of GRIM.cages) { const [X, Z] = W(x, z); t.site('gibbet', X, Z, { yaw, room: 2.4, s: 1, n: GRIM.cages.findIndex((c) => c[0] === x) }); t.solid(cyl(X, Z, i.height(X, Z) - 1, i.height(X, Z) + 7, 0.3)); } for (const [x, z] of [[22, 22], [-22, 22], [-22, -22], [22, -22]]) { const [X, Z] = F(x, z); t.site('towercage', X, Z, { yaw: b.yaw + Math.atan2(-x, -z), y: 16, n: x + z }); }
    { const [x, z] = W(1, -45), y = i.height(x, z); t.sight('cages', 'The Hanging Cages', 'For guests who complained about the view. The view is excellent.', x, z, 9); t.riddle('the hanging cages', x, z, 7); t.spot({ x: i.x - 6, z: i.z - 43.4, r: 2.6, label: 'Push a cage', icon: 'hand', deed: 'grimlatch-swing' }); put(i, t, 'junk', { k: 'bones', x: x + 3.2, z: z + 2.6 }); put(i, t, 'junk', { k: 'chair', x: x - 3, z: z + 3.4, yaw: 0.3 }); for (const [a, c] of [[-14, -47.5], [3, -48], [-30, -39]]) { const [X, Z] = W(a, c); t.lamp(X, i.height(X, Z) + 4, Z, { c: [0.1, 0.5, 0.34], r: 8, size: 0.7, day: 0 }); } void y; }
    // ── the warden's office ──
    { const [x, z] = W(...GRIM.office), yaw = 0.5, y = 10.3, Q = (a: number, r: number): [number, number] => [x + a * Math.cos(yaw) + r * Math.sin(yaw), z - a * Math.sin(yaw) + r * Math.cos(yaw)], st = (a: number, r: number) => { const [X, Z] = Q(a, r); return { x: X, z: Z, y }; };
      put(i, t, 'floor', { ...st(0, 0), w: 6.2, d: 5.2, y: y + 0.12, yaw, slab: 0.9, worn: 0.4 }); put(i, t, 'wall', { ...st(0, 2.4), len: 6, h: 3, t: 0.5, yaw, worn: 0.16, seed: 4 }); put(i, t, 'wall', { ...st(-2.9, 0.1), len: 4.4, h: 2.9, t: 0.5, yaw: yaw + Math.PI / 2, worn: 0.28, seed: 9 }); put(i, t, 'wall', { ...st(2.9, 0.9), len: 2.9, h: 2.6, t: 0.5, yaw: yaw + Math.PI / 2, worn: 0.62, seed: 12 });
      t.site('office', x, z, { yaw, y: y + 0.12, room: 6 }); t.bald(x, z, 2.9, 0.94); const [dx, dz] = Q(-0.3, 0.2); t.solid(box(dx, dz, y, y + 0.95, 0.95, 0.45, yaw)); t.sight('office', "The Warden's Office", 'Four hundred rules on one board. The warden broke none, and never had visitors.', x, z, 6.5); t.riddle("the warden's office", x, z, 7);
      const [bx, bz] = Q(0.4, 1.5); t.spot({ x: bx, z: bz, y: y + 0.12, r: 2, label: 'Read the rules', icon: 'book', deed: 'grimlatch-page', n: 1 }); const [kx, kz] = Q(-2.2, -0.9); t.spot({ x: kx, z: kz, y: y + 0.12, r: 1.7, label: 'Try the key rack', icon: 'hand', deed: 'grimlatch-keys' }); put(i, t, 'junk', { ...st(-0.3, 1.1), y: y + 0.12, k: 'chair', yaw: yaw + 0.1 }); put(i, t, 'junk', { ...st(2.1, -0.6), y: y + 0.12, k: 'crates', s: 0.8, seed: 3 }); put(i, t, 'fire', { ...st(-0.95, 0.15), y: y + 1.08, k: 'candles', n: 4, r: 0.14, s: 0.9 }); put(i, t, 'junk', { ...st(1.5, 1.7), y: y + 0.12, k: 'books', seed: 8 }); put(i, t, 'cloth', { k: 'sail', corners: [[...Q(-3, -2.4), 0], [...Q(3, -2.2), 0], [...Q(3, 2.5), 0], [...Q(-3, 2.5), 0]].map(([a, c], k) => [a, y + [3.3, 2.7, 3.1, 3.5][k], c]) as [P3, P3, P3, P3], col: 0x8a8272, torn: 0.5, sag: 0.35, seed: 5 }); put(i, t, 'ivy', { ...st(-3.2, 0.4), y: y - 0.2, yaw: yaw + Math.PI / 2, w: 2.6, h: 2.4, full: 0.6 }); }
    // ── down ──
    shaft(i, t); t.keep(sx, sz, 16); const C = (k: number, r: number, side = 0): [number, number] => { const c = CELLS[k - 1]; return [sx + Math.cos(c.a) * r - Math.sin(c.a) * side, sz + Math.sin(c.a) * r + Math.cos(c.a) * side]; };
    t.site('shaft', sx, sz, { y: S.top }); t.bald(sx, sz, S.rim - 0.8); { const [x, z] = at(sx, sz, 0.1, 11); t.sight('deep', 'The Deep Cells', 'A tower built downwards, to save on walls. The guests got wet feet and no view.', x, z, 7, S.top); }
    for (const c of CELLS) { const [x, z] = C(c.n, 9.9), q = c.n; if (q < 7) t.spot({ x, z, y: c.y, r: 1.9, label: `Look around cell ${q}`, icon: 'eye', deed: 'grimlatch-cell', n: q }); t.lamp(...((p) => [p[0], c.y + 1.9, p[1]] as P3)(C(q, 8.3, 1.2)), { c: [0.1, 0.42, 0.3], r: 7, size: 0.35, day: 0.3 }); }
    for (let k = 0; k < 3; k++) { const c = CELLS[6], [x, z] = C(7, 7.7, -1.55 - k * 0.55); void c; t.spot({ x: x, z: z, y: CELLS[6].y, r: 1.25, label: `Turn the ${['first', 'second', 'third'][k]} wheel`, icon: 'wheel', deed: 'grimlatch-wheel', n: k }); } { const [x, z] = C(7, 7.7, 0.5); t.spot({ x, z, y: CELLS[6].y, r: 1.3, label: 'Pull the bolt', icon: 'hand', deed: 'grimlatch-bolt' }); }
    { const [x, z] = C(7, 9.7); t.secret('chest3', x, z, CELLS[6].y); t.sight('seven', 'Cell Number Seven', 'The one they never opened. Inside: a bed, a chest and a very smug silence.', x, z, 1.7, CELLS[6].y); } { const [x, z] = C(4, 9.9, 0.7); void x; void z; }
    t.noise('wind', sx, 7, sz, 26, 0.7); t.noise('fall', sx, 0, sz, 16, 0.22); t.lamp(sx, 3.4, sz, { c: [0.16, 0.62, 0.44], r: 16, size: 1.3, day: 0.25 }); t.lamp(sx - 9.5, -2.2, sz, { c: [0.1, 0.5, 0.5], r: 9, size: 0, day: 0.3 });
    put(i, t, 'motes', { k: 'dust', x: sx, y: 1, z: sz, rx: 6, rz: 6, h: 10, n: 46 }); put(i, t, 'motes', { k: 'drips', x: sx, y: 0.2, z: sz, rx: 7.4, rz: 7.4, h: 10.5, n: 26 }); put(i, t, 'beam', { x: sx + 2, y: S.top + 1, z: sz, len: 13, w: 2.4, n: 4, r: 3.4 });
    for (const [a, l] of [[2.2, 4.5], [3.5, 6], [4.5, 3.6], [5.3, 5]]) { const p = at(sx, sz, a, 7.55), q = at(sx, sz, a + 0.34, 7.55); put(i, t, 'vines', { a: [p[0], S.top - 0.1, p[1]], b: [q[0], S.top - 0.1, q[1]], len: l, n: 8, k: l > 5 ? 'moss' : 'leaf', seed: Math.round(a * 10) }); }
    for (const [a, r] of [[0.75, 13.6], [2.6, 13.2], [5.1, 13.8]]) { const [x, z] = at(sx, sz, a, r); put(i, t, 'junk', { k: a < 1 ? 'barrel' : a < 3 ? 'crates' : 'barrel', x, z, y: S.top, yaw: a * 2 }); }
    // ── the way out: a creek between cliffs, with a ledge nobody can see from above ──
    { const [x, z] = W(GRIM.cove[0], GRIM.cove[1]), y = GRIM.cove[2]; t.site('spoons', x + 0.5, z + 0.4, { y, yaw: 0.3 }); t.sight('tunnel', 'The Way Out', 'Dug with spoons in eleven years. They came out at high tide and went back for towels.', x, z, 4, y); t.spot({ x: x + 0.3, z: z - 0.2, y, r: 1.9, label: 'Count the spoons', icon: 'eye', deed: 'grimlatch-page', n: 2 }); put(i, t, 'junk', { k: 'boat', x: x - 2.3, z: z - 0.2, y: y - 0.12, yaw: 1.25 }); put(i, t, 'junk', { k: 'lantern', x: x + 1.3, z: z + 1.1, y }); put(i, t, 'ladder', { x: x + 0.9, z: z + 2.3, y: y + 0.1, yaw: Math.PI, h: 8.6, rope: true }); t.lamp(x + 1.3, y + 0.5, z + 1.1, { c: [0.5, 0.3, 0.12], r: 7, size: 0.5, day: 0.05 }); t.noise('fall', i.x - 70, 0, i.z - 3, 15, 0.3); put(i, t, 'vines', { a: [i.x - 63.5, 9.5, i.z + 3.6], b: [i.x - 70, 7.4, i.z + 7.6], len: 4, n: 12 }); }
    for (const q of [stack({ x: i.x - 83, z: i.z - 11.5, y: -3.5, h: 10.5, r: 2.5, lean: 0.1, far: true, moss: 0.5 }), stack({ x: i.x - 80, z: i.z + 6.5, y: -2.5, h: 7, r: 2.1, lean: 0.16, far: true }), pile({ x: i.x - 76, z: i.z - 9.5, y: -0.4, r: 3, h: 2.6, n: 6 })]) put(i, t, 'rock', { ...q, cell: 0.6, far: true });
    // ── thirty mattresses under the wall walk ──
    { const [x, z] = F(...GRIM.soft), y = i.height(x, z); t.site('soft', x, z, { yaw: b.yaw + 0.2, room: 3.4 }); t.solid(box(x, z, y - 1, y + 1.1, 1.7, 2, b.yaw + 0.2)); t.zone({ k: 'bounce', x, z, r: 2, y0: y + 0.6, y1: y + 2.4, p: 11.5 }); t.sight('soft', 'The Soft Landing', 'Thirty straw mattresses under the wall. Officially, they are airing.', x, z, 6); }
    { const [x, z] = F(7.2, -27); put(i, t, 'bell', { x, z, yaw: b.yaw, key: 'grimlatch bell' }); t.spot({ x, z, r: 2, label: 'Ring for roll call', icon: 'bell', deed: 'grimlatch-bell' }); }
    for (const [lx, lz, r] of [[6, -28.5, 0.7], [-6, -28.5, 0]] as P3[]) { const [x, z] = F(lx, lz); put(i, t, 'fire', { k: 'brazier', x, z, s: 1, col: 0x6fe8b0, yaw: r }); }
    i.noises.push({ night: true, k: 'hum', x: sx, y: 4, z: sz, r: 24, v: 0.8 });
    t.trail([62, 21], [52, 11], [38, 7.5]); t.trail([33, 4], [31, -18], [20, -33], [1, -42], [-17, -39.5], [-29, -28], [-33, -12], [-33, -1]); t.trail([33, 9], [29, 24], [13, 33], [-8, 34], [-24, 31], [-33, 21]); t.trail([-34, 18], [-35.5, 8], [-33, 0]);
  },
};
