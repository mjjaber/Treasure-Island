import { type Isle, level } from '../../isle';
import { local, put, putOn } from '../stuff';
import { box, cyl, type Island } from '../../world';

/** The four sandbars: one idea each. Metres from the middle of the bar, heights above the sea; each has a level top at FLAT. */
export const FLAT = 3.9;
const flat = (r: number, w = 9) => (x: number, z: number, h: number) => level(x, z, h, 0, 0, r, FLAT, w);
const at = (i: Island) => (x: number, z: number): [number, number] => [i.x + x, i.z + z];

// ── Nobody's Inch: a door, a chair and a garden. They belong to Nobody. ──
export const DOOR = { w: 1.3, h: 2.36, yaw: Math.PI, /** seconds until it falls shut */ shut: 15 };
/** How many different views it has by day. */
export const VIEWS = 7;
/** The plan of the house in the sand, behind the door: lines [x, z, x, z], and what each room is called. */
export const PLAN = { lines: [[-6.4, 0, -0.82, 0], [0.82, 0, 5.4, 0], [5.4, 0, 5.4, -8.4], [5.4, -8.4, -6.4, -8.4], [-6.4, -8.4, -6.4, 0], [-1.3, 0, -1.3, -1.3], [-1.3, -2.5, -1.3, -3.6], [1.3, 0, 1.3, -1.2], [1.3, -2.3, 1.3, -5.2], [1.3, -6.4, 1.3, -8.4], [1.3, -4.1, 5.4, -4.1]] as [number, number, number, number][], rooms: [['HALL', 0, -2.9, 1.5, 0.42], ['KITCHEN', 3.3, -3.3, 2.7, 0.42], ['BED', 3.4, -6.4, 1.3, 0.5], ['FIRE', -3.9, -1.1, 1.7, 0.42], ['BOOKS LATER', -1.6, -7.7, 4.2, 0.36]] as [string, number, number, number, number][] };
export const INCH: Isle = {
  line: 'Nobody lives here. He is very nice about it.', grassy: 99, shape: flat(8), pal: { sand: 0xf0dfba, grass: 0xa9c27c }, woods: { palms: 2, trees: 0, giants: 0 }, mood: { haze: 0.8, calls: [['gull', 2], ['creak', 1.2]], callsNight: [['hmm', 1.5], ['creak', 0.8]] },
  build(i, t) {
    const W = at(i), y = FLAT, [x, z] = W(0, 0), o = { x, z, yaw: DOOR.yaw }; t.site('door', x, z, { y, yaw: DOOR.yaw, room: 3.4 }); for (const e of [-1, 1]) { const [a, b] = local(o, e * (DOOR.w / 2 + 0.14), 0); t.solid(box(a, b, y - 1, y + DOOR.h + 0.4, 0.15, 0.17, DOOR.yaw)); } t.solid(box(x, z, y + DOOR.h + 0.02, y + DOOR.h + 0.5, DOOR.w / 2 + 0.3, 0.17, DOOR.yaw));
    const leaf = box(x, z, y, y + DOOR.h, DOOR.w / 2, 0.08, DOOR.yaw); t.solid(leaf); putOn(i).gates.push({ key: i.name + '/open', solid: leaf, top: y + DOOR.h }); t.lamp(x, y + DOOR.h + 0.78, z + 0.35, { c: [0.6, 0.4, 0.2], r: 9, size: 0.7, day: 0.1 });
    t.sight('door', 'The door of Nobody', 'It stands in the sand and has a number, a mat and a letter box. It has no house. Nobody minds.', x, z, 5.5, y); t.spot({ x, z: z + 1.1, y, r: 2, label: 'Open the door', icon: 'hand', deed: 'inchdoor', n: t.secret('moonpearl', x + 1.3, z + 1.7, y) }); t.spot({ x: x - 1.15, z: z + 0.9, y, r: 1.1, label: 'Knock first', icon: 'bell', deed: 'inchknock' });
    const [px, pz] = W(-2.6, 1.9); t.site('post', px, pz, { y, yaw: DOOR.yaw + 0.25, room: 1 }); t.solid(cyl(px, pz, y - 1, y + 1.3, 0.16)); t.spot({ x: px, z: pz, y, r: 1.5, label: 'Look in the letter box', icon: 'map', deed: 'inchpost' });
    const [cx, cz] = W(-3.3, -6.1), cy = Math.PI - 0.5; t.site('chair', cx, cz, { y, yaw: cy, room: 2.4 }); { const c = { x: cx, z: cz, yaw: cy }; for (const [a, b, h, hw, hd] of [[0, 0.05, 0.48, 0.5, 0.48], [0, 0.46, 1.25, 0.5, 0.14], [-0.52, 0.1, 0.72, 0.12, 0.45], [0.52, 0.1, 0.72, 0.12, 0.45]]) { const [p, q] = local(c, a, b); t.solid(box(p, q, y - 0.3, y + h, hw, hd, cy)); } } t.sight('chair', 'One good chair', 'The most comfortable chair in these waters. Nobody sits in it, usually before supper.', cx, cz, 3.4, y); t.spot({ x: cx, z: cz, y, r: 1.9, label: 'Try the chair', icon: 'hand', deed: 'inchchair' });
    const [gx, gz] = W(6.3, 4.4); t.site('garden', gx, gz, { y, yaw: -0.35, room: 2.9 }); const g = { x: gx, z: gz, yaw: -0.35 }; for (const [lx, lz, hw, hd] of [[0, -1.5, 1.9, 0.05], [0, 1.5, 1.9, 0.05], [-1.9, 0, 0.05, 1.5], [1.9, 0, 0.05, 1.5]]) { const [a, b] = local(g, lx, lz); t.solid(box(a, b, y - 0.4, y + 0.55, hw, hd, -0.35)); } t.sight('garden', 'Nobody’s garden', 'One blade of grass, with a fence, a path and a bench for visitors. Nobody waters it.', gx, gz, 4.4, y); t.spot({ x: gx - 1.1, z: gz + 1.9, y, r: 1.9, label: 'Admire the grass', icon: 'hand', deed: 'inchgrass' });
    { const [a, b] = W(3.3, 0); t.site('window', a, b, { y, yaw: DOOR.yaw, room: 1 }); t.solid(box(a, b, y, y + 2.3, 0.62, 0.1, DOOR.yaw)); const [c, d] = W(-1.2, -4.6); t.sight('house', 'The house of Nobody', 'Drawn in the sand with a stick. Four rooms. He says it is airy, and very easy to keep clean.', c, d, 4, y); }
    { const [a, b] = W(-5.7, -4.1); t.site('chimney', a, b, { y, room: 2 }); t.solid(box(a, b, y - 1, y + 1.4, 0.5, 1, 0.25), box(a, b, y + 1.4, y + 4.8, 0.4, 0.5, 0.25)); t.noise('fire', a, y + 0.3, b, 9, 0.5); t.lamp(a + 0.6, y + 0.5, b, { c: [0.6, 0.3, 0.1], r: 7, size: 0, day: 0.15 }); } t.riddle('the door of Nobody', x, z, 2.2); put(i, t, 'junk', { k: 'boat', x: W(-15, 12)[0], z: W(-15, 12)[1], yaw: 2.1, s: 0.85 }); put(i, t, 'motes', { k: 'dust', x, z: z - 2, y: y + 0.4, rx: 7, h: 2.6, n: 14 });
  },
};

// ── The Crumb: tea for nine, and eight of them are crabs ──
/** How long the guests are happy with you, in seconds. */
export const TEA_STAY = 75;
/** Middle of the table, its half length and half width, its height. */
export const TABLE = { x: 0, z: 0, L: 3.9, W: 0.72, h: 0.78 };
/** Chairs: where, which way they look, height of the seat; number 5 is free. */
export const SEATS: [number, number, number, number][] = [[-4.55, 0, -Math.PI / 2, 0.62], [-2.85, -1.3, Math.PI, 0.5], [-0.95, -1.34, Math.PI, 0.46], [0.95, -1.28, Math.PI, 0.56], [2.85, -1.32, Math.PI, 0.44], [-0.95, 1.34, 0, 0.48], [-2.85, 1.3, 0, 0.52], [0.95, 1.33, 0, 0.42], [2.85, 1.3, 0, 0.58]];
export const DOME = { x: -8.2, z: -4.2 }, HATS = { x: 7.2, z: -4.4 };
export const CRUMB: Isle = {
  line: 'Tea is at four. You are late, but there is a chair.', grassy: 4.5, shape: flat(9.5), pal: { sand: 0xf2e0c0, sandWet: 0xc9a982, grass: 0xb4c983 }, woods: { palms: 2, trees: 0, giants: 0 }, mood: { haze: 0.75, calls: [['clink2', 5], ['gull', 1.5]], callsNight: [['clink2', 2], ['crabsnore', 4]] },
  build(i, t) {
    const W = at(i), y = FLAT, T = TABLE, [x, z] = W(T.x, T.z); t.site('table', x, z, { y, room: 6.5 }); t.solid(box(x, z, y, y + T.h, T.L, T.W, 0), cyl(x, z, y, y + 5, 0.1)); SEATS.forEach(([a, b, yaw, h], n) => { const [c, d] = W(a, b); t.site('seat', c, d, { y, yaw, n }); t.solid(cyl(c, d, y - 0.3, y + (n === 5 ? h : h + 0.75), 0.36)); });
    t.sight('tea', 'Tea for nine', 'Eight guests have come. They have all brought a hat, and nobody has brought cake, because there is cake.', x, z, 7, y); const [sx, sz] = W(SEATS[5][0], SEATS[5][1]);
    t.spot({ x: sx, z: sz + 0.3, y, r: 1.35, label: 'Take the free chair', icon: 'hand', deed: 'tea', n: 0 }); { const [a, b] = W(-0.1, 1.15); t.spot({ x: a + 0.45, z: b + 0.5, y, r: 1.25, label: 'Pour for your neighbour', icon: 'hand', deed: 'tea', n: 1 }); } { const [a, b] = W(-4.1, 1.5); t.spot({ x: a, z: b, y, r: 1.5, label: 'Mention the weather', icon: 'talk', deed: 'tea', n: 2 }); } { const [a, b] = W(4.6, 0.3); t.spot({ x: a, z: b, y, r: 1.6, label: 'Take a slice of cake', icon: 'fruit', deed: 'tea', n: 3 }); }
    const [dx, dz] = W(DOME.x, DOME.z); t.site('dome', dx, dz, { y, yaw: 0.5, room: 1.8 }); t.solid(cyl(dx, dz, y - 0.5, y + 1.15, 0.46), cyl(dx, dz, y + 1.15, y + 1.8, 0.3)); t.secret('relic2', dx + 1.2, dz + 1.3, y); t.sight('crumb', 'The Crumb', 'From a cake that was eaten long before maps. Please do not breathe in its direction.', dx, dz, 3.6, y); t.spot({ x: dx, z: dz, y, r: 2, label: 'Look very closely', icon: 'hand', deed: 'crumb' });
    const [hx, hz] = W(HATS.x, HATS.z); t.site('hats', hx, hz, { y, yaw: -0.5, room: 2.2 }); t.solid(cyl(hx, hz, y - 0.5, y + 2, 0.2)); t.sight('hats', 'The cloakroom', 'No hat, no tea. Three small crabs are waiting. Number 14 is next. They hold 15, 16 and 212.', hx, hz, 4, y); t.spot({ x: hx, z: hz, y, r: 2.2, label: 'Lend them a hat', icon: 'hand', deed: 'crabhat' });
    const [mx, mz] = W(3.4, 4.9); t.site('menu', mx, mz, { y, yaw: 0.25, room: 1 }); t.solid(box(mx, mz, y, y + 1.3, 0.42, 0.12, 0.25)); t.spot({ x: mx, z: mz, y, r: 1.9, label: 'Read the house rules', icon: 'map', deed: 'tearules' });
    t.riddle('the tea table', x, z, 5.2); t.lamp(x - 2.3, y + 3.15, z + 0.2, { c: [0.6, 0.38, 0.2], r: 9, size: 0.7, day: 0.1 }); t.lamp(x + 2.3, y + 3.15, z - 0.2, { c: [0.6, 0.34, 0.22], r: 9, size: 0.7, day: 0.1 }); t.solid(cyl(...W(8.6, 7.2), y - 1, y + 3, 0.14), cyl(...W(-9, 6.6), y - 1, y + 3, 0.14), cyl(...W(9.4, -7.4), y - 1, y + 3, 0.14)); put(i, t, 'junk', { k: 'basket', x: W(5.4, 2.6)[0], z: W(5.4, 2.6)[1], y, yaw: 0.8 });
  },
};

// ── Last Biscuit: half a ship, and everything somebody never sent ──
/** The stern that became a house: middle, turn (the door looks that way), half width, half length, height of its upper deck above the sand, lean. */
/** What still stands of the front half: ribs, [metres along the ship, height], on the left and on the right. */
export const RIBS = [[[-4.25, 2.3], [-5.35, 1.5], [-6.5, 0.9]], [[-4.25, 3], [-5.35, 2.1], [-6.5, 1.2]]] as const;
export const STERN = { x: 0, z: -1.5, yaw: Math.PI - 0.35, w: 2.35, d: 3.3, h: 2.75, roll: 0.06 };
/** Oars in the sand that hold the strings, and the mast they come from. */
export const OARS: [number, number][] = [[8.6, 4.4], [9.6, -3.8], [3.6, -10.6], [-6.4, -9.6], [-9.8, -1.2], [-7.6, 6.6], [0.6, 9.4]], MAST = { lx: 0, lz: 0.9, h: 8.4 };
export const BISCUIT: Isle = {
  line: 'Somebody lived here. He wrote every day.', grassy: 4.3, floor: (x, z) => { const c = Math.cos(STERN.yaw), s = Math.sin(STERN.yaw), a = x - STERN.x, b = z - STERN.z; return Math.abs(a * c - b * s) < STERN.w + 0.15 && Math.abs(a * s + b * c) < STERN.d + 0.3; }, shape: flat(10.5), pal: { sand: 0xeedcb6, grass: 0xa4b878 }, woods: { palms: 2, trees: 0, giants: 0 }, mood: { haze: 0.9, calls: [['bottles', 9], ['gull', 1.5]], callsNight: [['bottles', 7]] },
  build(i, t) {
    const W = at(i), S = STERN, y = FLAT, [x, z] = W(S.x, S.z), o = { x, z, yaw: S.yaw }, wall = (lx: number, lz: number, hw: number, hd: number, y0 = y - 0.5, y1 = y + S.h - 0.2) => { const [a, b] = local(o, lx, lz); t.solid(box(a, b, y0, y1, hw, hd, S.yaw)); }; t.site('stern', x, z, { y, yaw: S.yaw, room: 5 });
    wall(-S.w, 0, 0.14, S.d); wall(S.w, 0, 0.14, S.d); wall(0, S.d, S.w, 0.14); for (const e of [-1, 1]) wall(e * 1.5, -S.d, 0.85, 0.12); wall(0, 0, S.w + 0.1, S.d, y + S.h - 0.2, y + S.h); wall(-S.w, 1.15, 0.1, S.d - 1.05, y + S.h, y + S.h + 0.75); wall(S.w, 0.5, 0.1, S.d - 0.4, y + S.h, y + S.h + 0.75); wall(0, S.d, S.w, 0.1, y + S.h, y + S.h + 1.05); wall(MAST.lx, MAST.lz, 0.22, 0.22, y, y + MAST.h); wall(-1.6, 2.2, 0.6, 0.9, y, y + 0.5); wall(1.5, 0.6, 0.42, 0.75, y, y + 0.78); wall(-1.8, -0.5, 0.3, 0.3, y, y + 0.9); wall(-1.8, -0.5, 0.1, 0.1, y + S.h, y + S.h + 1.3); wall(0, -1.55, 0.3, 0.2, y + S.h, y + S.h + 1.1); wall(1.3, 2.75, 0.3, 0.18, y + S.h, y + S.h + 1.1); RIBS.forEach((L, e) => { for (const [b, h] of L) wall((e ? 1 : -1) * 2.66, b, 0.13, 0.13, y - 0.5, y + h); });
    { const [a, b] = local(o, -S.w - 0.45, -1.7); put(i, t, 'ladder', { x: a, z: b, y, yaw: S.yaw - Math.PI / 2, h: S.h }); } t.sight('home', 'The house that sailed', 'The back half of the Patience. The front half went on without it, and they write to each other.', x, z, 6, y); const [lx, lz] = local(o, 0.9, 0.6); t.spot({ x: lx, z: lz, y, r: 1.6, label: 'Read a letter', icon: 'map', deed: 'biscuitread' });
    const [bx, bz] = local(o, 1.3, 2.75); t.site('biscuit', bx, bz, { y: y + S.h, yaw: S.yaw, room: 0 }); t.sight('biscuit', 'The last biscuit', '“I have decided not to eat it. A man needs something to look forward to.”', bx, bz, 2.6, y + S.h); t.spot({ x: bx, z: bz, y: y + S.h, r: 1.9, label: 'Salute the biscuit', icon: 'hand', deed: 'biscuitlook' });
    for (const [a, b] of OARS) { const [c, d] = W(a, b); t.site('oar', c, d, { y: i.height(c, d), room: 0.8 }); t.solid(cyl(c, d, y - 1, y + 2.6, 0.1)); } const [mx, mz] = W(-4.2, 3.9); t.sight('letters', 'Four hundred letters', 'Each in its own bottle. Every one begins with “Dear Nell” and ends with “tomorrow, then”.', mx, mz, 6, y);
    const [px, pz] = W(6.2, 7.6); t.site('mailbox', px, pz, { y: i.height(px, pz), yaw: Math.PI - 0.6, room: 1.6 }); t.solid(cyl(px, pz, y - 1, y + 1.3, 0.34)); t.spot({ x: px, z: pz, r: 2.1, label: 'Post one letter', icon: 'hand', deed: 'biscuitpost', n: t.secret('bottle', ...W(8.4, 10.4)) }); t.riddle('the post box', px, pz, 2);
    { const [a, b] = local(o, -0.4, -1.2); t.lamp(a, y + 2.1, b, { c: [0.6, 0.38, 0.18], r: 8, size: 0.7, day: 0.35 }); } t.solid(cyl(...local(o, -1.9, -5.6), y - 1, y + 2.3, 0.08), cyl(...local(o, 1.9, -5.6), y - 1, y + 2.3, 0.08)); { const [a, b] = local(o, 3.9, 1.6); put(i, t, 'junk', { k: 'barrel', x: a, z: b, y }); const [c, d] = local(o, 1.25, -4.6); put(i, t, 'junk', { k: 'chair', x: c, z: d, y, yaw: S.yaw + 0.5 }); const [e, f] = local(o, -3.9, 2.4); put(i, t, 'junk', { k: 'crates', x: e, z: f, y, yaw: 0.4 }); }
  },
};

// ── Spare Button: a brass gentleman, up to his chest in sand ──
/** How long he stays awake, in seconds. */
export const DIVER_UP = 70;
/** The diver: middle, turn, lean; the hand that sticks out of the sand; where his button has rolled to. All of him is built at this size. */
export const DIVER = { x: 0, z: -1, yaw: Math.PI + 0.25, r: 2.35, chest: 2.5, head: 4.55, R: 1.95 }, PALM = { x: -4.4, z: 5.2, y: 0.95, yaw: Math.PI - 0.36 }, LOST = { x: 17.5, z: 9.5 };
export const BUTTON: Isle = {
  line: 'A brass gentleman is stuck here. He has lost a button.', grassy: 4.4, shape: flat(9.5), pal: { sand: 0xeed9b4, grass: 0xa8bc7e }, woods: { palms: 2, trees: 0, giants: 0 }, mood: { haze: 0.85, calls: [['tick', 6], ['gull', 1.5]], callsNight: [['tick', 4], ['musicbox', 0.6]] },
  build(i, t) {
    const W = at(i), D = DIVER, y = FLAT, [x, z] = W(D.x, D.z), o = { x, z, yaw: D.yaw }; t.site('diver', x, z, { y, yaw: D.yaw, room: 5.2 }); t.solid(cyl(x, z, y - 1, y + D.chest, D.r), cyl(x, z, y + D.chest, y + D.head + D.R, D.R * 0.95)); for (const e of [-1, 1]) { const [a, b] = local(o, e * 2.3, 0.1); t.solid(cyl(a, b, y - 1, y + 1.95, 0.95)); }
    t.sight('diver', 'The brass gentleman', 'Somebody built him to walk along the bottom of the sea. He got as far as here and wound down.', x, z, 7.5, y); { const [a, b] = local(o, 0, D.r + 0.9); t.spot({ x: a, z: b, y, r: 2, label: 'Turn the key', icon: 'wheel', hold: 1.2, deed: 'diverkey' }); } { const [a, b] = local(o, 0, -D.r - 0.7); t.spot({ x: a, z: b, y, r: 2, label: 'Look at his coat', icon: 'hand', deed: 'divercoat' }); }
    const [px, pz] = W(PALM.x, PALM.z); t.site('palm', px, pz, { y, yaw: PALM.yaw, room: 2.4 }); t.solid(cyl(px, pz, y - 1, y + PALM.y, 1.0)); t.sight('palm', 'A hand, held out', 'As big as a rowing boat. It is either asking for something or offering it. It has sand in it.', px, pz, 4, y); t.spot({ x: px, z: pz, y, r: 2.6, label: 'Shake his finger', icon: 'hand', deed: 'diverhand', n: t.secret('pearl', px, pz, y + PALM.y) });
    const [bx, bz] = W(LOST.x, LOST.z), by = i.height(bx, bz); t.site('lost', bx, bz, { y: by, yaw: 0.7, room: 2.2 }); t.sight('button', 'The spare button', 'Brass, four holes, as big as a cartwheel. Somebody brave has lost it, or somebody wide.', bx, bz, 4, by); t.spot({ x: bx, z: bz, r: 2.3, label: 'Pick up the button', icon: 'hand', deed: 'diverbutton' });
    t.riddle('the brass gentleman', x, z, 3.4); put(i, t, 'junk', { k: 'tools', x: local(o, 2.6, 3.1)[0], z: local(o, 2.6, 3.1)[1], y, yaw: 0.6 }); { const [a, b] = local(o, 0, D.r + 0.95); t.site('box', a, b, { y }); t.solid(box(a, b, y - 0.3, y + 0.34, 0.75, 0.6, D.yaw)); } put(i, t, 'life', { k: 'bird', x: x + 0.3, z, y: y + D.head + D.R + 0.12, r: 0.4, n: 1 });
  },
};
