import { Rng } from '../../core/rng';
import { lerp, sat, smooth, TAU } from '../../core/math';
import { box, cyl, Island, Solid } from '../world';
import type { Tools, Zone } from '../isle';

/**
 * The island kit, world side. `put(i, t, kind, {...})` places one building block: it gets its collision, its lamp, its noise
 * and (for lifts and ladders) its air right here, and it is remembered, so that `Stuff.all()` in render/isles/stuff draws
 * exactly the same thing. Lengths are metres, places are world metres, colours 0xrrggbb. `y` is the foot of a thing and
 * is the ground if left out. Forward is (-sin yaw, -cos yaw), right is (cos yaw, -sin yaw). See "The island kit" in docs/ART.md.
 */
export type P3 = [number, number, number];
export interface At { x: number; z: number; y?: number; yaw?: number; /** changes the random details */ seed?: number; /** draw it in `far` too, seen from the sea */ far?: boolean }
/** A block of stone for `rock`: middle, half sizes, turn. `e`: 0 = a block with crisp edges, 1 = round. `flat`: a level top one can stand on. `solid: false`: can be walked through. */
export interface Body { x: number; y: number; z: number; rx: number; ry: number; rz: number; yaw?: number; /** leans to its right */ roll?: number; e?: number; flat?: boolean; solid?: boolean }
export interface RockP { bodies: Body[]; /** carved out of it: tunnels, mouths, windows */ holes?: Body[]; /** size of the smallest detail, 0.45 */ cell?: number; /** 0..1, 0.6 */ moss?: number; /** colours; the island's own stone if left out */ col?: number; col2?: number; seed?: number; far?: boolean; /** thickness of its beds, 1.1 */ bed?: number }
export type FireK = 'torch' | 'wall' | 'brazier' | 'candles' | 'camp' | 'bare';
export type JunkK = 'bedroll' | 'crates' | 'jars' | 'books' | 'skull' | 'tankards' | 'net' | 'tools' | 'boat' | 'sign' | 'grave' | 'barrel' | 'chest' | 'basket' | 'bones' | 'chair' | 'anchor' | 'lantern';
export type LifeK = 'butterfly' | 'bird' | 'lizard' | 'frog' | 'koi' | 'crab';
export type MoteK = 'dust' | 'spores' | 'fireflies' | 'moths' | 'embers' | 'drips' | 'glints' | 'ash';

export interface Pieces {
  /** Falling water along `path`, from the lip down to the foot; `w` wide. `mist`: 0..2 at the foot. */
  fall: { path: P3[]; w: number; mist?: number; tint?: number; seed?: number; far?: boolean };
  /** A stream along `path` (on the surface of the water), `w` wide, flowing at `speed` m/s. */
  stream: { path: P3[]; w: number; speed?: number; depth?: number; tint?: number };
  /** Still water at height y: round (`r`) or any outline (`edge`, offsets from the middle). `splash` = [x, z, radius] where something falls in. `flow` = [x, z] m/s. */
  pool: At & { r?: number; edge?: [number, number][]; depth?: number; tint?: number; flow?: [number, number]; splash?: P3; /** light from below, 0..1 */ glow?: number; /** a ring of stones around it, this big (metres) */ rim?: number };
  /** A river of lava along `path`, or a pool of it (x, z, r). */
  lava: { path?: P3[]; w?: number; x?: number; y?: number; z?: number; r?: number; speed?: number; /** how much dark crust, 0..1 */ crust?: number };
  /** Steam or smoke that rises `h` metres. With `every` and `lasts` (seconds) it comes and goes. */
  steam: At & { r?: number; h?: number; n?: number; col?: number; dense?: number; every?: number; lasts?: number; at?: number };
  /** A column of hot water, `h` high, for `lasts` out of `every` seconds. Lifts whoever stands in it. */
  geyser: At & { h: number; r?: number; every: number; lasts: number; at?: number; lift?: number };
  /** Fire. torch = on a pole, wall = bracket (yaw points away from the wall), brazier, camp = campfire, candles = `n` of them within `r`, bare = just the flame. */
  fire: At & { k: FireK; s?: number; n?: number; r?: number; /** colour of the flame, for ghosts and magic */ col?: number; /** no light of its own */ dark?: boolean };
  /** Crystals: `n` shards within `r`, up to `h` tall. `glow` 0..1 from inside. */
  crystal: At & { n?: number; r?: number; h: number; col: number; col2?: number; glow?: number; /** lean outwards, 0..1 */ open?: number; /** grow along this direction instead of up */ up?: P3; solid?: boolean };
  /** A mass of natural rock. Use `stack`, `arch`, `cliff`, `pile` and `cave` to make one. */
  rock: RockP;
  /** A wall of worn stones. `worn` 0 = new, 1 = a few stones left. `glyph`: a carved band, with a colour it glows. */
  wall: At & { len: number; h: number; t?: number; worn?: number; moss?: number; col?: number; glyph?: number | true };
  /** `n` steps up along yaw, from its foot. */
  stairs: At & { n: number; w: number; rise?: number; run?: number; worn?: number; moss?: number; col?: number };
  /** A column. `broken` = share that is missing, `fallen`: pieces of it lie beside it. */
  column: At & { h: number; r?: number; broken?: number; fallen?: boolean; moss?: number; col?: number; glyph?: number | true };
  /** An archway of wedge stones: `w` wide inside, `h` to where the curve begins. */
  gate: At & { w: number; h: number; t?: number; broken?: number; moss?: number; col?: number; glyph?: number | true };
  /** Paving: y is its top. */
  floor: At & { w: number; d: number; round?: boolean; worn?: number; moss?: number; col?: number; slab?: number; /** ring of glyphs on a round floor */ glyph?: number | true };
  /** A rope bridge from a to b. */
  bridge: { a: P3; b: P3; w?: number; sag?: number; /** share of planks that are missing */ gaps?: number; seed?: number };
  /** Planks along a path, on posts. */
  walk: { path: P3[]; w?: number; rail?: boolean; seed?: number };
  /** Climb by walking into it. Stands at (x, z) and leans towards yaw. */
  ladder: At & { h: number; rope?: boolean };
  /** A platform on posts: y is its top. `rails`: any of n e s w (n = forward). */
  deck: At & { w: number; d: number; rails?: string; roof?: boolean };
  /** Things that hang from the line a-b: leaf = leafy vines, moss = a grey-green curtain, root = bare roots. */
  vines: { a: P3; b: P3; len: number; n?: number; k?: 'leaf' | 'moss' | 'root'; flower?: number; seed?: number };
  /** Ivy on an upright face: (x, y, z) is the middle of its foot, yaw looks away from the face. */
  ivy: At & { w: number; h: number; full?: number; flower?: number };
  /** Cloth. banner = hangs from a bar at y; flags = small ones on a line a-b; sail = a canopy between four corners. */
  cloth: { k: 'banner' | 'flags' | 'sail'; x?: number; y?: number; z?: number; yaw?: number; w?: number; h?: number; a?: P3; b?: P3; n?: number; corners?: [P3, P3, P3, P3]; /** sail: posts under its corners */ poles?: boolean; sag?: number; col?: number; col2?: number; cols?: number[]; torn?: number; seed?: number };
  /** Small drifting things in a box: middle (y = its bottom), half sizes rx, rz, height h. */
  motes: At & { k: MoteK; rx: number; rz?: number; h: number; n?: number; col?: number; size?: number };
  /** Shafts of light that fall from (x, y, z), `len` long. They follow the sun unless `dir` is given. */
  beam: At & { len: number; w: number; n?: number; r?: number; dir?: P3; col?: number };
  /** Small animals around a place. Birds sit at the height of the ground (or y) and fly up when somebody comes close. koi: y = the water. */
  life: At & { k: LifeK; n?: number; r: number; col?: number };
  /** What people leave behind. */
  junk: At & { k: JunkK; s?: number; n?: number; col?: number };
  /** A stone to read. Draws lines of old letters. */
  plaque: At & { k?: 'stone' | 'flat' | 'wood'; s?: number; glow?: number; moss?: number };
  /** Moving parts for riddles. `key` is the name of a number in `memo`, see `lively`. lever: 0 or 1. */
  lever: At & { key: string; s?: number };
  /** memo[key] = the moment (crew's clock) it was last rung. */
  bell: At & { key: string; s?: number; /** hangs from something else: only the bell */ bare?: boolean };
  /** A stone that sinks when memo[key] is 1, and lights up. */
  press: At & { key: string; r?: number; glow?: number; sign?: number };
  /** Something to turn: memo[key] = how many steps of 1/sides it has turned. */
  dial: At & { key: string; sides?: number; s?: number; k?: 'head' | 'disc'; sign?: number; glow?: number };
  /** A door of stone, open when memo[key] is 1. It blocks the way until then. */
  door: At & { key: string; w: number; h: number; t?: number; k?: 'sink' | 'slide'; glyph?: number | true; moss?: number };
}
export type Kind = keyof Pieces;
export interface Put<K extends Kind = Kind> { k: K; p: Pieces[K]; }
/** Things that change how one can walk while the game runs: doors that open, geysers that come and go. */
export interface Gate { key?: string; solid?: Solid; top?: number; zone?: Zone; p?: Pieces['geyser'] }

const all = new WeakMap<Island, { put: Put[]; gates: Gate[] }>();
const of = (i: Island) => { let l = all.get(i); if (!l) all.set(i, (l = { put: [], gates: [] })); return l; };
/** Everything `put` on an island, and the doors and geysers among it. */
export const putOn = (i: Island) => of(i);

/** A number of its own for every place. */
export const seedOf = (p: { x?: number; z?: number; seed?: number; path?: P3[]; a?: P3 }) => p.seed ?? (Math.abs(Math.round((p.x ?? p.a?.[0] ?? p.path?.[0][0] ?? 0) * 31 + (p.z ?? p.a?.[2] ?? p.path?.[0][2] ?? 0) * 57)) % 9973) + 1;
/** From a thing's own (right, back) metres to the world. */
export const local = (p: { x: number; z: number; yaw?: number }, lx: number, lz: number): [number, number] => { const c = Math.cos(p.yaw ?? 0), s = Math.sin(p.yaw ?? 0); return [p.x + lx * c + lz * s, p.z - lx * s + lz * c]; };
/** Height of a ruined wall at u (0..1 along it), in metres. */
export const wallTop = (p: Pieces['wall'], u: number) => { const w = p.worn ?? 0.4, q = seedOf(p), n = Math.sin(u * 5.1 + q) * 0.5 + Math.sin(u * 11.7 + q * 2.3) * 0.3 + Math.sin(u * 23 + q * 1.7) * 0.2; return p.h * Math.max(0.16, 1 - w * (0.55 + 0.6 * n + 0.35 * Math.abs(u - 0.5) * 2)); };
/** Is a geyser (or steam) at work, 0..1? `t` = seconds on the crew's clock. The same sum runs in the shaders. */
export const spout = (p: { every?: number; lasts?: number; at?: number }, t: number) => { if (!p.every) return 1; const q = (((t + (p.at ?? 0)) % p.every) + p.every) % p.every, l = p.lasts ?? 3; return smooth(0, 0.5, q) * smooth(l + 0.6, l, q); };
/** How deep a rope bridge hangs at u, in metres below the straight line. */
export const sagAt = (p: Pieces['bridge'], u: number) => (p.sag ?? Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]) * 0.07) * 4 * u * (1 - u);

type Take = { [K in Kind]?: (p: Pieces[K], i: Island, t: Tools, g: Gate[]) => void };
const between = (a: P3, b: P3, u: number): P3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
/** Level boxes under a strip from a to b, so that one can walk along it. */
const strip = (a: P3, b: P3, w: number, t: Tools, h: (u: number) => number, thick = 0.25) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(L / 1.4), Math.ceil(Math.abs(b[1] - a[1]) / 0.3)), yaw = Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, q = between(a, b, u), y = h(u); t.solid(box(q[0], q[2], y - thick, y, w / 2 + 0.05, L / n / 2 + 0.12, yaw)); } };
/** Bare earth instead of grass within r: pools, paving and cave floors. */
const bare = (i: Island, t: Tools, x: number, z: number, r: number) => { const P: [number, number][] = [[x - i.x, z - i.z]]; for (let q = Math.max(0.3, r - 1.6); q > 0.2; q -= 1.8) { const n = Math.max(3, Math.round(q * 2.6)); for (let k = 0; k <= n; k++) P.push([x - i.x + Math.cos((k / n) * TAU) * q, z - i.z + Math.sin((k / n) * TAU) * q]); } t.trail(...P); };
/** What stands on a slope must reach down to the lowest ground under it, or one sees daylight below the stone. */
const root = (b: Body, i: Island) => { const c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0), foot = b.y - b.ry; let lo = i.height(b.x, b.z); for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = u * b.rx, z = v * b.rz; lo = Math.min(lo, i.height(b.x + x * c + z * s, b.z - x * s + z * c)); } const gap = foot - lo; if (gap < -0.15 || gap > 1.7 || lo < -3) return; const d = (gap + 0.45) / 2; b.y -= d; b.ry += d; };
const TAKE: Take = {
  fall: (p, _i, t) => { const e = p.path[p.path.length - 1], a = p.path[0], h = a[1] - e[1]; t.noise('fall', e[0], e[1] + 1, e[2], 18 + h * 1.5, Math.min(1.3, 0.35 + p.w * 0.12 + h * 0.03)); },
  pool: (p, i, t) => { if (Math.abs(p.y! - i.height(p.x, p.z)) > 1.6) return; const r = p.r ?? Math.max(...p.edge!.map(([x, z]) => Math.hypot(x, z))) * 0.85; bare(i, t, p.x, p.z, r); },
  stream: (p, i, t) => { t.trail(...p.path.map((q): [number, number] => [q[0] - i.x, q[2] - i.z])); const q = p.path[p.path.length >> 1]; t.noise('fall', q[0], q[1], q[2], 11, 0.22); },
  lava: (p, i, t) => { if (p.path) t.trail(...p.path.map((q): [number, number] => [q[0] - i.x, q[2] - i.z])); else bare(i, t, p.x!, p.z!, (p.r ?? 3) + 1); const q = p.path ? p.path[p.path.length >> 1] : ([p.x!, p.y!, p.z!] as P3); t.noise('lava', q[0], q[1], q[2], 24, 0.8); for (const e of p.path && p.path.length > 2 ? [p.path[1], p.path[p.path.length - 2]] : [q]) t.lamp(e[0], e[1] + 1, e[2], { c: [0.7, 0.2, 0.04], r: 11, size: 0, day: 0.05 }); },
  geyser: (p, _i, t, g) => { const z: Zone = { k: 'lift', x: p.x, z: p.z, r: (p.r ?? 0.8) + 0.35, y0: p.y! - 1, y1: p.y! + p.h, p: p.lift ?? 7 }; t.zone(z); t.noise('hiss', p.x, p.y!, p.z, 16, 0.5); g.push({ zone: z, top: z.y1, p }); },
  steam: (p, _i, t) => { if ((p.h ?? 4) < 7) t.noise('hiss', p.x, p.y!, p.z, 8, 0.25); },
  fire: (p, i, t) => {
    if ((p.k === 'candles' || p.k === 'camp') && Math.abs(p.y! - i.height(p.x, p.z)) < 0.3) bare(i, t, p.x, p.z, p.k === 'camp' ? 1.6 : (p.r ?? 0.5) * 0.9);
    const s = p.s ?? 1, c = p.col ? ([((p.col >> 16) & 255) / 255, ((p.col >> 8) & 255) / 255, (p.col & 255) / 255].map((v) => 0.06 + v * 0.55) as P3) : ([0.62, 0.33, 0.13] as P3), up = { torch: 2.05, wall: 0.42, brazier: 1.25, candles: 0.95, camp: 0.9, bare: 0.5 }[p.k] * s, [x, z] = p.k === 'wall' ? local(p, 0, -0.34 * s) : [p.x, p.z];
    if (!p.dark) t.lamp(x, p.y! + up, z, { c: p.k === 'candles' ? (c.map((v) => v * 0.6) as P3) : c, r: { torch: 10, wall: 9, brazier: 12, candles: 6, camp: 13, bare: 7 }[p.k] * Math.sqrt(s), size: p.k === 'candles' ? 0 : 0.9 * s, day: 0.04 }); if (p.k === 'camp' || p.k === 'brazier') t.noise('fire', x, p.y! + 0.4, z, 9, 0.8);
    if (p.k === 'torch') t.solid(cyl(p.x, p.z, p.y! - 1, p.y! + 1.9 * s, 0.12)); if (p.k === 'brazier') t.solid(cyl(p.x, p.z, p.y! - 1, p.y! + 1 * s, 0.42 * s)); if (p.k === 'camp') t.solid(cyl(p.x, p.z, p.y! - 1, p.y! + 0.35 * s, 0.5 * s));
  },
  crystal: (p, _i, t) => { if (p.solid === false || p.up) return; if (p.h > 0.9) t.solid(cyl(p.x, p.z, p.y! - 1, p.y! + p.h * 0.8, Math.max(0.3, Math.min((p.r ?? 0.5) * 0.7, p.h * 0.3)))); if (p.glow) { const q = (s: number) => ((p.col >> s) & 255) / 255 * p.glow! * 0.55; t.lamp(p.x, p.y! + p.h * 0.5, p.z, { c: [q(16), q(8), q(0)], r: 5 + p.h * 2, size: 0, day: 0.03 }); } },
  rock: (p, i, t) => { for (const b of p.bodies) root(b, i); const low = (p.holes ?? []).filter((h) => h.y - h.ry < i.height(h.x, h.z) + 0.6); if (low.length > 1) t.trail(...low.map((h): [number, number] => [h.x - i.x, h.z - i.z])); for (const b of p.bodies) { if (b.solid === false) continue; const q = Math.min(1, Math.min(b.rx, b.ry, b.rz) / 3) * 0.3, rx = b.rx - q, rz = b.rz - q, y1 = b.y + b.ry - (b.flat ? 0 : 0.15); t.solid((b.e ?? 0.3) > 0.65 && Math.abs(rx - rz) < 0.6 ? cyl(b.x, b.z, b.y - b.ry, y1, ((rx + rz) / 2) * 0.94) : box(b.x, b.z, b.y - b.ry, y1, rx * 0.96, rz * 0.96, b.yaw ?? 0)); } },
  wall: (p, _i, t) => { const n = Math.max(1, Math.round(p.len / 1.6)); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, [x, z] = local(p, (u - 0.5) * p.len, 0), h = wallTop(p, u); if (h > 0.25) t.solid(box(x, z, p.y! - 1.2, p.y! + h, p.len / n / 2, (p.t ?? 0.6) / 2, p.yaw ?? 0)); } },
  stairs: (p, _i, t) => { const r = p.rise ?? 0.28, d = p.run ?? 0.42; for (let k = 0; k < p.n; k++) { const [x, z] = local(p, 0, -(k + 0.5) * d); t.solid(box(x, z, p.y! - 1.5, p.y! + (k + 1) * r, p.w / 2, d / 2 + 0.02, p.yaw ?? 0)); } },
  column: (p, _i, t) => { const h = p.h * (1 - (p.broken ?? 0)), r = p.r ?? 0.42; t.solid(cyl(p.x, p.z, p.y! - 1, p.y! + 0.3, r * 1.45), cyl(p.x, p.z, p.y! - 1, p.y! + h, r)); if (p.fallen) { const [x, z] = local(p, 1.1 + h * 0.2, 0.6); t.solid(box(x, z, p.y! - 1, p.y! + r * 1.55, Math.max(0.5, p.h * 0.16), r * 0.8, (p.yaw ?? 0) + 0.4)); } },
  gate: (p, _i, t) => { const d = p.t ?? 0.8, pw = 0.42 + p.w * 0.1; for (const s of [-1, 1]) { const [x, z] = local(p, s * (p.w / 2 + pw / 2), 0); t.solid(box(x, z, p.y! - 1.2, p.y! + p.h * (s > 0 && p.broken ? 1 - p.broken * 0.6 : 1) + (p.broken ? 0 : 0.3), pw / 2, d / 2, p.yaw ?? 0)); } if (!p.broken) t.solid(box(p.x, p.z, p.y! + p.h + p.w * 0.36, p.y! + p.h + p.w / 2 + pw, p.w / 2 + pw * 0.6, d / 2, p.yaw ?? 0)); },
  floor: (p, i, t) => { if (p.y! - i.height(p.x, p.z) < 0.7) bare(i, t, p.x, p.z, Math.max(p.w, p.d) * 0.5); t.solid(p.round ? cyl(p.x, p.z, p.y! - 1.5, p.y!, p.w / 2) : box(p.x, p.z, p.y! - 1.5, p.y!, p.w / 2, p.d / 2, p.yaw ?? 0)); },
  bridge: (p, _i, t) => { strip(p.a, p.b, (p.w ?? 1.1), t, (u) => lerp(p.a[1], p.b[1], u) - sagAt(p, u), 0.2); },
  walk: (p, _i, t) => { for (let k = 1; k < p.path.length; k++) strip(p.path[k - 1], p.path[k], p.w ?? 1.3, t, (u) => lerp(p.path[k - 1][1], p.path[k][1], u)); },
  ladder: (p, _i, t) => { t.zone({ k: 'lift', x: p.x, z: p.z, r: 0.62, y0: p.y! - 0.5, y1: p.y! + p.h + 1, p: 2.6 }); },
  deck: (p, _i, t) => { const W = p.w / 2, D = p.d / 2, y = p.y!, r = p.rails ?? ''; t.solid(box(p.x, p.z, y - 0.3, y, W, D, p.yaw ?? 0)); const rail = (lx: number, lz: number, hw: number, hd: number) => { const [x, z] = local(p, lx, lz); t.solid(box(x, z, y, y + 0.95, hw, hd, p.yaw ?? 0)); }; if (r.includes('n')) rail(0, -D + 0.06, W, 0.07); if (r.includes('s')) rail(0, D - 0.06, W, 0.07); if (r.includes('e')) rail(W - 0.06, 0, 0.07, D); if (r.includes('w')) rail(-W + 0.06, 0, 0.07, D); for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, z] = local(p, a * (W - 0.12), b * (D - 0.12)); t.solid(cyl(x, z, y - 8, y - 0.3, 0.13)); } },
  cloth: (p, i, t) => { if (p.poles) for (const [x, y, z] of p.corners!) t.solid(cyl(x, z, i.height(x, z) - 1, y, 0.1)); },
  junk: (p, _i, t) => { const s = p.s ?? 1, q = ({ crates: [0.62, 1.05], barrel: [0.36, 0.95], boat: [0, 0], chest: [0.42, 0.5], anchor: [0.3, 1.2], sign: [0.1, 1.6], grave: [0.3, 0.8], chair: [0.3, 0.45], jars: [0.3, 0.55] } as Partial<Record<JunkK, [number, number]>>)[p.k]; if (!q) return; if (p.k === 'boat') { t.solid(box(p.x, p.z, p.y! - 1, p.y! + 0.5 * s, 0.62 * s, 1.55 * s, p.yaw ?? 0)); return; } t.solid(cyl(p.x, p.z, p.y! - 1, p.y! + q[1] * s, q[0] * s)); },
  plaque: (p, _i, t) => { if (p.k !== 'flat') t.solid(box(p.x, p.z, p.y! - 1, p.y! + 1.3 * (p.s ?? 1), 0.5 * (p.s ?? 1), 0.2, p.yaw ?? 0)); },
  lever: (p, _i, t) => { t.solid(box(p.x, p.z, p.y! - 1, p.y! + 0.5 * (p.s ?? 1), 0.3 * (p.s ?? 1), 0.36 * (p.s ?? 1), p.yaw ?? 0)); },
  bell: (p, _i, t) => { const s = p.s ?? 1; if (!p.bare) for (const q of [-1, 1]) { const [x, z] = local(p, q * 0.75 * s, 0); t.solid(cyl(x, z, p.y! - 1, p.y! + 2.3 * s, 0.13 * s)); } },
  dial: (p, _i, t) => { const s = p.s ?? 1; t.solid(cyl(p.x, p.z, p.y! - 1, p.y! + (p.k === 'disc' ? 0.95 : 1.7) * s, 0.55 * s)); },
  door: (p, _i, t, g) => { const s = box(p.x, p.z, p.y! - 1, p.y! - 1, p.w / 2, (p.t ?? 0.45) / 2, p.yaw ?? 0); t.solid(s); g.push({ key: p.key, solid: s, top: p.y! + p.h }); },
};
/** Place one building block on an island: collision, lamp, sound and picture in one go. Returns its settings with the height filled in. */
export function put<K extends Kind>(i: Island, t: Tools, k: K, p: Pieces[K]): Pieces[K] {
  const a = p as At; if (a.y === undefined && a.x !== undefined && !('path' in p && p.path)) a.y = i.height(a.x, a.z); const o = of(i); (TAKE[k] as ((p: Pieces[K], i: Island, t: Tools, g: Gate[]) => void) | undefined)?.(p, i, t, o.gates); o.put.push({ k, p } as never); return p;
}

// ── shapes for `rock` ──
type Spread = Omit<RockP, 'bodies' | 'holes'>;
/** A sea stack or pillar: wide at the foot, waisted, with a cap. */
export const stack = (p: At & { h: number; r: number; lean?: number } & Spread): RockP => { const R = new Rng(seedOf(p)), B: Body[] = [], n = Math.max(3, Math.round(p.h / 3)), y0 = (p.y ?? 0) - 1, ly = (p.h + 1) / n, a = R.range(0, TAU), L = p.lean ?? 0.12; for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, w = p.r * (1.12 - 0.55 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5) + (k === n - 1 ? 0.06 : 0) + R.range(-0.08, 0.1)), d = u * u * p.h * L; B.push({ x: p.x + Math.cos(a) * d + R.range(-0.12, 0.12) * p.r, y: y0 + ly * (k + 0.5), z: p.z + Math.sin(a) * d + R.range(-0.12, 0.12) * p.r, rx: w, ry: ly * 0.62, rz: w * R.range(0.82, 1), yaw: R.range(0, TAU), roll: R.range(-0.16, 0.16), e: 0.3 }); } const q = R.range(0, TAU); B.push({ x: p.x + Math.cos(q) * p.r * 1.15, y: y0 + 1.1 + p.h * 0.06, z: p.z + Math.sin(q) * p.r * 1.15, rx: p.r * 0.6, ry: 1 + p.h * 0.07, rz: p.r * 0.5, yaw: q, e: 0.35 }); return { ...p, bodies: B }; };
/** A natural arch across yaw: `w` wide and `h` high inside; you walk through along yaw. */
export const arch = (p: At & { w: number; h: number; d?: number; thick?: number } & Spread): RockP => {
  const R = new Rng(seedOf(p)), y = p.y ?? 0, d = (p.d ?? 2.6) / 2, k = p.thick ?? 1.6 + p.w * 0.12, yaw = p.yaw ?? 0, at = (lx: number, ly: number, lz: number, rx: number, ry: number, rz: number, o: Partial<Body> = {}): Body => { const [x, z] = local(p, lx, lz); return { x, y: y + ly, z, rx, ry, rz, yaw: yaw + R.range(-0.12, 0.12), e: 0.3, ...o }; };
  const B = [at(-p.w / 2 - k * 0.62, p.h * 0.42 - 0.6, R.range(-0.3, 0.3), k * 0.8, p.h * 0.62 + 0.6, d * 1.1), at(p.w / 2 + k * 0.5, p.h * 0.4 - 0.6, R.range(-0.3, 0.3), k * 0.66, p.h * 0.6 + 0.6, d), at(-p.w * 0.12, p.h + k * 0.34, 0, p.w / 2 + k * 0.95, k * 0.56, d * 0.92), at(-p.w * 0.36, p.h + k * 0.85, R.range(-0.2, 0.2), p.w * 0.34 + k * 0.3, k * 0.42, d * 0.8), at(-p.w / 2 - k * 1.5, 0.4, d * 0.5, k * 0.6, 1.1, k * 0.5, { e: 0.4 }), at(p.w / 2 + k * 1.25, 0.1, -d * 0.6, k * 0.5, 0.9, k * 0.55, { e: 0.4 })];
  return { ...p, bodies: B, holes: [at(0, p.h * 0.5 - 0.4, 0, p.w / 2, p.h * 0.5 + 0.5, d * 3, { e: 0.75, yaw })] };
};
/** A cliff along a line of points [x, foot, z], rising to `h`, `d` thick, with ledges and boulders at its foot. Its back is towards the right of the line. */
export const cliff = (p: { path: P3[]; h: number; d?: number } & Spread): RockP => {
  const R = new Rng(seedOf(p)), B: Body[] = [], d = p.d ?? 4; for (let k = 1; k < p.path.length; k++) { const a = p.path[k - 1], b = p.path[k], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 3.6)), yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), nx = -(b[2] - a[2]) / L, nz = (b[0] - a[0]) / L; for (let j = 0; j < n; j++) { const u = (j + 0.5) / n, q = between(a, b, u), h = p.h * R.range(0.78, 1.08), o = R.range(0, 1.1), w = L / n / 2 + 0.7; B.push({ x: q[0] + nx * (d / 2 + o), y: q[1] + h / 2 - 1, z: q[2] + nz * (d / 2 + o), rx: w, ry: h / 2 + 1, rz: d / 2, yaw: yaw + R.range(-0.16, 0.16), e: 0.25 }); if (R.chance(0.7)) { const g = h * R.range(0.2, 0.5); B.push({ x: q[0] + nx * (o + 0.5) + R.range(-0.8, 0.8), y: q[1] + g / 2 - 0.6, z: q[2] + nz * (o + 0.5), rx: w * R.range(0.4, 0.7), ry: g / 2 + 0.6, rz: 1.1, yaw: yaw + R.range(-0.3, 0.3), e: 0.3 }); } } } return { ...p, bodies: B };
};
/** Fallen boulders within `r`, the biggest `h` high. */
export const pile = (p: At & { r: number; h: number; n?: number } & Spread): RockP => { const R = new Rng(seedOf(p)), B: Body[] = [], n = p.n ?? 7; for (let k = 0; k < n; k++) { const q = k / n, s = p.h * (0.62 - 0.44 * Math.sqrt(q)) * R.range(0.85, 1.15), a = k * 2.4 + R.range(-0.4, 0.4), d = k ? p.r * Math.sqrt(q) * R.range(0.8, 1.05) : 0; B.push({ x: p.x + Math.cos(a) * d, y: (p.y ?? 0) + s * R.range(0.3, 0.55), z: p.z + Math.sin(a) * d, rx: s * R.range(0.85, 1.25), ry: s * R.range(0.65, 0.9), rz: s * R.range(0.75, 1.05), yaw: R.range(0, TAU), e: 0.38 }); } return { cell: Math.max(0.2, Math.min(0.45, p.h * 0.16)), ...p, bodies: B }; };
/**
 * A cave over a gully: cut the gully with `carve` in `shape`, and give the same line here (world metres, [x, z, floor]). `r`: half its width, `h`: height inside.
 * The first point is the mouth, with a lip that hangs over; `end: 'shut'` closes the other end, `'open'` makes it a tunnel. `sky`: a hole in the roof at this share of the way.
 */
export const cave = (p: { line: P3[]; r: number; h: number; thick?: number; end?: 'shut' | 'open'; sky?: number } & Spread): RockP => {
  const R = new Rng(seedOf({ x: p.line[0][0], z: p.line[0][1], seed: p.seed })), B: Body[] = [], H: Body[] = [], k0 = p.thick ?? 1.8, N = p.line.length;
  for (let k = 1; k < N; k++) {
    const a = p.line[k - 1], b = p.line[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3.4)), yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    for (let j = 0; j < n; j++) { const u = (j + 0.5) / n, x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), f = lerp(a[2], b[2], u), hl = L / n / 2 + 0.8, t = k0 * R.range(0.85, 1.3), q = { yaw: yaw + R.range(-0.08, 0.08), e: 0.3 };
      B.push({ x: x + rx * R.range(-0.5, 0.5), y: f + p.h + t * 0.45, z: z + rz * R.range(-0.5, 0.5), rx: p.r + 1.7 + R.range(0, 0.7), ry: t * 0.55 + 0.3, rz: hl, ...q, roll: R.range(-0.13, 0.13) }); for (const s of [-1, 1]) B.push({ x: x + rx * s * (p.r + 1.3), y: f + p.h * 0.4 - 0.4, z: z + rz * s * (p.r + 1.3), rx: 1.4, ry: p.h * R.range(0.5, 0.66) + 0.7, rz: hl, yaw: yaw + R.range(-0.2, 0.2), e: 0.3, roll: -s * R.range(0.06, 0.2) });
      H.push({ x, y: f + p.h * 0.45 - 0.3, z, rx: p.r * R.range(0.92, 1.1), ry: p.h * 0.5 + 0.35 + R.range(-0.1, 0.25), rz: L / n / 2 + 0.9, yaw, e: 0.8 }); }
  }
  const a = p.line[0], b = p.line[1], yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), fx = -Math.sin(yaw), fz = -Math.cos(yaw), e = p.line[N - 1]; H.push({ x: a[0] - fx * 2, y: a[2] + p.h * 0.45 - 0.3, z: a[1] - fz * 2, rx: p.r * 1.1, ry: p.h * 0.5 + 0.35, rz: 2.4, yaw, e: 0.8 });
  const M = (lx: number, ly: number, lz: number, rx: number, ry: number, rz: number, o: Partial<Body>): Body => ({ x: a[0] + Math.cos(yaw) * lx - fx * lz, y: a[2] + ly, z: a[1] - Math.sin(yaw) * lx - fz * lz, rx, ry, rz, yaw: yaw + R.range(-0.25, 0.25), e: 0.33, solid: false, ...o }), h = p.h, r = p.r;
  B.push(M(-0.2 * r, h + k0 * 0.55, -0.4, r * 0.95, k0 * 0.5, 1.5, { roll: 0.14 }), M(0.75 * r, h + k0 * 0.25, -0.2, r * 0.7, k0 * 0.5, 1.2, { roll: -0.3 }), M(-0.5 * r, h + k0 * 1.15, -2, r * 0.8, k0 * 0.5, 1.5, { roll: -0.1 }));
  B.push(M(-r - 1.4, h * 0.42, -0.3, 1.25, h * 0.62, 1.5, { roll: 0.2, solid: true }), M(r + 1.5, h * 0.3, 0.1, 1.3, h * 0.48, 1.4, { roll: -0.24, solid: true }), M(-r - 2.5, h * 0.14, 0.9, 1.1, h * 0.34, 1.0, { roll: 0.3, solid: true }), M(r + 2.3, h * 0.05, 1.3, 0.95, h * 0.26, 0.85, { roll: -0.2, yaw: yaw + 0.6, solid: true }), M(-r - 0.7, 0.05, 1.5, 0.6, 0.5, 0.55, { roll: 0.2, yaw: yaw + 0.9, solid: true }));
  if ((p.end ?? 'shut') === 'shut') { const q = p.line[N - 2], l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, ex = (e[0] - q[0]) / l, ez = (e[1] - q[1]) / l; B.push({ x: e[0] + ex * 2, y: e[2] + p.h * 0.5, z: e[1] + ez * 2, rx: p.r + 1.6, ry: p.h * 0.5 + 1.4, rz: 1.9, yaw: Math.atan2(-ex, -ez), e: 0.35 }); } if (p.sky !== undefined) { const q = p.sky * (N - 1), k = Math.min(N - 2, Math.floor(q)), s = p.line[k], w = p.line[k + 1], u = q - k; H.push({ x: lerp(s[0], w[0], u), y: lerp(s[2], w[2], u) + p.h + 1.5, z: lerp(s[1], w[1], u), rx: p.r * 0.6, ry: 4, rz: p.r * 0.75, yaw, e: 0.7 }); }
  return { ...p, bodies: B, holes: H };
};
/** Points of a closed, wavy outline for `pool` (offsets from its middle). */
export const blob = (rx: number, rz: number, seed: number, wild = 0.22): [number, number][] => { const a = seed * 1.7, b = seed * 2.9; return Array.from({ length: 22 }, (_, k) => { const t = (k / 22) * TAU, q = 1 + wild * (0.6 * Math.sin(t * 2 + a) + 0.45 * Math.sin(t * 3 + b) + 0.2 * Math.sin(t * 5 + a + b)); return [Math.cos(t) * rx * q, Math.sin(t) * rz * q]; }); };
