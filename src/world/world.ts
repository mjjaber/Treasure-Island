import { Rng, fbm, noise2, ridge } from '../core/rng';
import { clamp, hyp, lerp, smooth, TAU, sat } from '../core/math';
import { DIVES, IslandDef, ISLANDS } from './layout';
import { setDepthFn, setOpen } from './waves';
import { Isle, ISLES, loadIsles, Noise, Secret, Sight, Site, Spot, Tools, Woods, Zone } from './isle';
import { Decor, planFort, planHaven } from './village';

export const CELL = 2;
export const SEA_FLOOR = -27;

/** Solid thing you can bump into or stand on. `hw`=0 means a cylinder of radius hd. */
export interface Solid { x: number; z: number; y0: number; y1: number; hw: number; hd: number; c: number; s: number; r: number; }
export const box = (x: number, z: number, y0: number, y1: number, hw: number, hd: number, yaw = 0): Solid => ({ x, z, y0, y1, hw, hd, c: Math.cos(yaw), s: Math.sin(yaw), r: Math.hypot(hw, hd) });
export const cyl = (x: number, z: number, y0: number, y1: number, r: number): Solid => ({ x, z, y0, y1, hw: 0, hd: r, c: 1, s: 0, r });

export const PROP_TYPES = ['palm', 'palmB', 'tree', 'treeB', 'pine', 'cypress', 'bloom', 'bush', 'bushF', 'fern', 'banana', 'monst', 'creeper', 'log', 'drift', 'mush', 'shells', 'rockS', 'rockM', 'rockL', 'pebble', 'stump', 'crate', 'barrel', 'post'] as const;
export type PropType = (typeof PROP_TYPES)[number];
/** `tilt`: leans this far (radians) towards its own +z side, for things that lie on a slope. */
export interface Prop { t: PropType; x: number; y: number; z: number; yaw: number; s: number; tint: number; tilt?: number; }

export interface Landmark { kind: string; label: string; x: number; z: number; y: number; yaw: number; }
export interface Npc { id: number; role: 'mapwright' | 'lamplighter' | 'tidekeeper' | 'shipwright' | 'outfitter' | 'keeper' | 'harbour'; name: string; x: number; y: number; z: number; yaw: number; }
export interface Building { kind: 'hut' | 'tavern' | 'dock' | 'stall' | 'fort' | 'tower' | 'hutruin'; x: number; y: number; z: number; yaw: number; s: number; v: number; }

export interface Palette { sand: number; sandWet: number; grass: number; grass2: number; rock: number; rock2: number; }
const PAL: Record<string, Palette> = {
  haven: { sand: 0xe2c48f, sandWet: 0xb99668, grass: 0x84a958, grass2: 0x629350, rock: 0x9a8a80, rock2: 0x6f6468 },
  jungle: { sand: 0xe6cb98, sandWet: 0xbd9c6e, grass: 0x78a552, grass2: 0x46804e, rock: 0x8d8078, rock2: 0x5f585e },
  atoll: { sand: 0xeed9b6, sandWet: 0xcbab82, grass: 0x8aa76c, grass2: 0x6c9a58, rock: 0xb8a596, rock2: 0x8c7a78 },
  spires: { sand: 0xd9c2a4, sandWet: 0xa98d74, grass: 0x769468, grass2: 0x5f7c54, rock: 0x77708a, rock2: 0x4c4862 },
  mesa: { sand: 0xe3b884, sandWet: 0xc4966a, grass: 0xa0a36a, grass2: 0x7b8f52, rock: 0xbf8a6a, rock2: 0x8e5c50 },
  volcano: { sand: 0x736870, sandWet: 0x443e48, grass: 0x6c8c48, grass2: 0x476a42, rock: 0x554a54, rock2: 0x342e3a },
  fort: { sand: 0xd6c09c, sandWet: 0xa58a6a, grass: 0x7d9a52, grass2: 0x5a7c48, rock: 0x7f7c80, rock2: 0x56545e },
  bar: { sand: 0xeed7ac, sandWet: 0xc8a97c, grass: 0x80a46c, grass2: 0x78aa50, rock: 0xa89a8c, rock2: 0x7c7070 },
  bloomA: { sand: 0xe9ccb4, sandWet: 0xbf9682, grass: 0x7aa86a, grass2: 0x4f8468, rock: 0x8c7c92, rock2: 0x5f5470 },
  bloomB: { sand: 0xe5c68e, sandWet: 0xba945f, grass: 0xc8a050, grass2: 0xa67c42, rock: 0x94806e, rock2: 0x665650 },
};

const TREES = new Set<PropType>(['tree', 'treeB', 'bloom', 'pine', 'cypress', 'palm', 'palmB']);
/** What grows on each kind of island: palms, trees and giant trees per hectare-and-a-bit, which trees, how lush and how tropical; above `high` metres only pines. */
const WOODS: Record<Exclude<IslandDef['type'], 'bar'>, Woods> = {
  jungle: { palms: 48, trees: 165, giants: 9, kinds: [['tree', 6], ['palm', 1], ['palmB', 1]], lush: 1.7, tropic: 1, high: 99 },
  bloom: { palms: 24, trees: 140, giants: 0, kinds: [['bloom', 9], ['cypress', 1], ['tree', 0.8]], lush: 1.25, tropic: 0.25, high: 99 },
  atoll: { palms: 95, trees: 46, giants: 0, kinds: [['palm', 2], ['palmB', 2], ['tree', 1]], lush: 0.95, tropic: 0.8, high: 99 },
  haven: { palms: 42, trees: 66, giants: 2.5, kinds: [['tree', 5], ['bloom', 1], ['palm', 1]], lush: 0.95, tropic: 0.5, high: 24 },
  spires: { palms: 30, trees: 90, giants: 0, kinds: [['pine', 4], ['cypress', 3]], lush: 0.8, tropic: 0, high: 4 },
  mesa: { palms: 32, trees: 95, giants: 0, kinds: [['cypress', 2], ['pine', 3]], lush: 0.75, tropic: 0, high: 12 },
  volcano: { palms: 42, trees: 95, giants: 2, kinds: [['tree', 4], ['palm', 1], ['pine', 1]], lush: 0.9, tropic: 0.5, high: 13 },
  fort: { palms: 26, trees: 62, giants: 0, kinds: [['tree', 2], ['cypress', 2], ['pine', 1]], lush: 0.7, tropic: 0.2, high: 99 },
};

const LM: [string, string][] = [
  ['idol', 'the listening idol'], ['ribs', 'the whale ribs'], ['arch', 'the stone arch'], ['lanterntower', 'the dead lantern tower'],
  ['deadtree', 'the hanging tree'], ['bow', 'the stranded bow'], ['well', 'the dry well'], ['circle', 'the ring of teeth'], ['anchor', 'the giant anchor'],
];

export class Island {
  readonly name: string; readonly x: number; readonly z: number; readonly r: number; readonly type: IslandDef['type'];
  readonly def: IslandDef; readonly half: number; readonly n: number; readonly h: Float32Array; readonly pal: Palette;
  readonly id: number; readonly hidden: boolean;
  solids: Solid[] = []; props: Prop[] = []; landmarks: Landmark[] = []; npcs: Npc[] = []; buildings: Building[] = [];
  /** Lamps. `c` colour, `r` reach in metres, `size` of the glow, `day` how bright in daylight, `p` how strong (1 if left out). */
  lanterns: { x: number; y: number; z: number; c?: [number, number, number]; r?: number; size?: number; day?: number; p?: number }[] = [];
  /** What makes this island its own, see isle.ts. */
  readonly isle: Isle; sites: Site[] = []; sights: Sight[] = []; spots: Spot[] = []; zones: Zone[] = []; secrets: Secret[] = []; noises: Noise[] = []; private ways: [number, number][][] = [];
  /** Good places to bury things, stash barrels and stand enemies. */
  digs: { x: number; z: number }[] = []; spawns: { x: number; z: number }[] = []; stashes: { x: number; y: number; z: number; yaw: number }[] = [];
  dock = { x: 0, z: 0, dx: 1, dz: 0, yaw: 0, y: 1.35, len: 30 };
  plaza = { x: 0, z: 0 };
  path: { x: number; z: number }[] = [];
  flat: { x: number; z: number; r: number; y: number }[] = [];
  /** Furniture of villages and forts, see village.ts. */
  decor: Decor[] = [];
  grid = new Map<number, Solid[]>();
  peak = 0;

  constructor(def: IslandDef, id: number) {
    this.def = def; this.id = id; this.name = def.name; this.x = def.x; this.z = def.z; this.r = def.r; this.type = def.type; this.hidden = !!def.hidden;
    this.half = Math.ceil((def.r * 1.5 + 30) / (CELL * 24)) * CELL * 24;
    this.n = (this.half * 2) / CELL + 1;
    this.h = new Float32Array(this.n * this.n);
    this.isle = ISLES[def.name] ?? { line: '' }; this.pal = { ...(def.type === 'bloom' ? (def.seed % 2 ? PAL.bloomB : PAL.bloomA) : PAL[def.type]), ...this.isle.pal };
    this.plan();
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) {
      const v = this.shape(i * CELL - this.half, j * CELL - this.half);
      this.h[j * this.n + i] = v;
    }
    if (def.type !== 'spires' && def.type !== 'volcano' && def.type !== 'mesa' && !this.isle.bare) this.soften(); for (const v of this.h) if (v > this.peak) this.peak = v;
    this.populate();
    for (const s of this.solids) {
      const gx0 = Math.floor((s.x - s.r - 0.6) / 8), gx1 = Math.floor((s.x + s.r + 0.6) / 8), gz0 = Math.floor((s.z - s.r - 0.6) / 8), gz1 = Math.floor((s.z + s.r + 0.6) / 8);
      for (let a = gx0; a <= gx1; a++) for (let b = gz0; b <= gz1; b++) { const k = a * 4096 + b; const l = this.grid.get(k); if (l) l.push(s); else this.grid.set(k, [s]); }
    }
  }

  private plan() {
    const { def } = this;
    if (def.type === 'haven') {
      const a = def.dock ?? 0, dx = Math.cos(a), dz = Math.sin(a);
      this.dock = { x: this.x + dx * def.r * 0.7, z: this.z + dz * def.r * 0.7, dx, dz, yaw: Math.atan2(-dx, -dz), y: 1.35, len: 44 };
      this.plaza = { x: this.x + dx * def.r * 0.28, z: this.z + dz * def.r * 0.28 };
    }
  }

  private shape(x: number, z: number): number {
    const { def } = this, s = def.seed, r = def.r;
    const bed = seabed(this.x + x, this.z + z);
    const d0 = hyp(x, z); if (d0 > this.half - 1) return bed;
    const a = Math.atan2(z, x), ca = Math.cos(a), sa = Math.sin(a);
    let wob = 0.74 + 0.5 * fbm(ca * 1.6 + 5, sa * 1.6 + 5, 3, s);
    let h: number;
    const N = (f: number, o = 4, k = 0) => fbm((this.x + x) * f, (this.z + z) * f, o, s + k);
    if (def.type === 'haven') {
      const dd = (x * this.dock.dx + z * this.dock.dz) / r, side = (-x * this.dock.dz + z * this.dock.dx) / r;
      wob = lerp(wob, 0.86, sat(dd * 1.4));
      const e = 1 - d0 / (r * wob);
      h = coast(e, r, 0.3) + smooth(0.06, 0.2, e) * 1.1;
      const back = smooth(-0.02, -0.5, dd + side * 0.18 - 0.05) * smooth(0.1, 0.42, e);
      h += back * (10 + 24 * ridge((this.x + x) * 0.014, (this.z + z) * 0.014, 4, s));
      // deep water in front of the dock
      h = Math.min(h, lerp(99, -7.5, smooth(0.86, 1.12, dd) * smooth(0.62, 0.35, Math.abs(side))));
    } else if (def.type === 'atoll') {
      const gap = smooth(0.35, 0.75, Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))));
      const ring = 1 - Math.abs(d0 / r - 0.78 - 0.12 * (N(0.02) - 0.5)) / (0.2 + 0.1 * N(0.013, 2, 9));
      h = lerp(-4.2, 4.2 + 6 * N(0.03, 3, 3), smooth(-0.35, 0.95, ring * lerp(-0.6, 1, gap)));
      if (d0 > r * 0.8) h = Math.min(h, coast(1 - d0 / (r * 1.08), r, 0.34) + 5);
      const mid = 1 - d0 / (r * 0.24); h = Math.max(h, coast(mid, r * 0.24, 0.6) + smooth(0.2, 0.9, mid) * 5);
    } else if (def.type === 'bar') {
      const e = 1 - d0 / (r * wob); h = coast(e, r, 0.17) + smooth(0.2, 0.9, e) * 1.2;
    } else {
      const e = 1 - d0 / (r * wob);
      h = coast(e, r, def.type === 'spires' ? 0.5 : 0.3);
      const inn = smooth(0.1, 0.42, e);
      if (def.type === 'jungle') {
        h += inn * (3 + 30 * Math.pow(ridge((this.x + x) * 0.011, (this.z + z) * 0.011, 4, s), 1.8)) + smooth(0.45, 0.85, e) * 12 * N(0.02, 2, 4);
      } else if (def.type === 'bloom') {
        h += inn * (2 + 20 * N(0.016, 3, 2)) + smooth(0.5, 0.95, e) * 9;
      } else if (def.type === 'mesa') {
        // two flat tables above each other, each ending in a cliff with a few gaps to climb through
        const m = N(0.016, 2, 5) * 0.55 + e * 0.85, gap = smooth(0.62, 0.76, noise2((this.x + x) * 0.03, (this.z + z) * 0.03, s + 44)) * 0.22, t = smooth(0.52, 0.58 + gap, m) * 20 + smooth(0.82, 0.87 + gap, m) * 15;
        h += inn * (1.5 + t) + N(0.06, 2, 8) * inn * 1.6;
      } else if (def.type === 'volcano') {
        const c = 1 - d0 / (r * 0.72); h += inn * 2 + Math.pow(sat(c), 1.35) * 66 * (0.75 + 0.5 * ridge(ca * 2.2 + 3, sa * 2.2 + 3, 3, s));
        const cr = d0 / (r * 0.17); if (cr < 1.25) h = Math.min(h, lerp(30, h, smooth(0.72, 1.25, cr)));
      } else if (def.type === 'spires') {
        h += inn * 2 + N(0.05, 3, 1) * 2 * inn;
        for (let i = 0; i < 3; i++) {
          const aa = s + i * 2.3, px = Math.cos(aa) * r * 0.36, pz = Math.sin(aa) * r * 0.36, q = hyp(x - px, z - pz) + (N(0.07, 2, i) - 0.5) * 10, w = 13 + i * 4;
          h += smooth(w, w * 0.45, q) * (26 + i * 11) + smooth(w * 0.6, 0, q) * 7;
        }
      } else if (def.type === 'fort') {
        h += inn * (3 + 9 * N(0.02, 3, 3)); h = lerp(h, 9, smooth(36, 27, d0));
        const ramp = smooth(6.5, 3.5, Math.abs(x * Math.sin(s) - z * Math.cos(s))) * smooth(-2, 6, x * Math.cos(s) + z * Math.sin(s));
        h = lerp(h, lerp(9, 1.6, smooth(24, r * 0.78, d0)), ramp * smooth(r * 0.9, r * 0.7, d0));
      }
    }
    // ledges: hillsides step up in beds of rock here and there, with plain slopes between them to walk up
    const ledge = { jungle: 0.75, mesa: 0.3, bloom: 0.6, haven: 0.6, volcano: 0.35, atoll: 0, bar: 0, spires: 0, fort: 0 }[def.type];
    if (ledge && h > 3.5) { const st = 5.5, q = (h + (noise2((this.x + x) * 0.05, (this.z + z) * 0.05, s + 33) - 0.5) * 4) / st, f = q - Math.floor(q); h += (smooth(0.3, 0.8, f) - f) * st * ledge * smooth(0.4, 0.62, noise2((this.x + x) * 0.027, (this.z + z) * 0.027, s + 21)) * smooth(3.5, 7, h); }
    h += (N(0.13, 2, 12) - 0.5) * 0.7 * smooth(-3, 2, h); if (this.isle.shape) h = this.isle.shape(x, z, h, this);
    const k = smooth(this.half - 2, this.half - 26, d0);
    return lerp(bed, Math.max(h, bed), k);
  }

  /** Soil has no sharp tips: round off humps that stick out from their surroundings. */
  private soften() {
    const { n, h } = this; for (let t = 0; t < 2; t++) { const o = h.slice(); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, v = o[k]; if (v < 2.5) continue; const m = (o[k - 1] + o[k + 1] + o[k - n] + o[k + n]) / 4, e = v - m - 0.14; if (e > 0) h[k] = v - e * 0.75; } }
  }

  /** Exact height of the rendered triangle mesh. */
  height(wx: number, wz: number): number {
    const u = (wx - this.x + this.half) / CELL, v = (wz - this.z + this.half) / CELL;
    const i = Math.floor(u), j = Math.floor(v), n = this.n;
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return seabed(wx, wz);
    const a = u - i, b = v - j, k = j * n + i, h = this.h;
    const h10 = h[k + 1], h01 = h[k + n];
    return a + b <= 1 ? h[k] + (h10 - h[k]) * a + (h01 - h[k]) * b : h[k + n + 1] + (h01 - h[k + n + 1]) * (1 - a) + (h10 - h[k + n + 1]) * (1 - b);
  }
  slope(x: number, z: number) { const e = 1.5; return hyp(this.height(x + e, z) - this.height(x - e, z), this.height(x, z + e) - this.height(x, z - e)) / (2 * e); }
  inside(x: number, z: number, m = 0) { const h = this.half + m; return Math.abs(x - this.x) < h && Math.abs(z - this.z) < h; }

  private addProp(t: PropType, x: number, z: number, s: number, rng: Rng, y = this.height(x, z)) { this.props.push({ t, x, y, z, yaw: rng.range(0, TAU), s, tint: rng.range(0.82, 1.12) }); }

  private populate() {
    const rng = new Rng(this.def.seed * 7919), { r, type } = this;
    if (type === 'haven') this.buildHaven(rng);
    if (type === 'fort') this.buildFort(rng);
    const busy: { x: number; z: number; r: number }[] = [];
    for (const b of this.buildings) busy.push({ x: b.x, z: b.z, r: b.kind === 'fort' ? 30 : b.kind === 'dock' ? 10 : 7.5 * b.s });
    if (type === 'haven') busy.push({ x: this.plaza.x, z: this.plaza.z, r: 13 });
    if (type === 'haven') for (const d of this.decor) if (d.y > 0) busy.push({ x: d.x, z: d.z, r: d.k === 'lamp' ? 0.8 : d.k === 'tower' ? 5 : 2 });
    const free = (x: number, z: number, m: number) => busy.every((b) => d2s(b.x - x, b.z - z) > (b.r + m) * (b.r + m));
    if (this.isle.build) this.isle.build(this, this.tools(rng, busy, free));
    // landmarks used by riddles
    if (type !== 'haven' && type !== 'bar' && type !== 'fort') {
      const kinds = [...LM]; const want = 4 - this.landmarks.length;
      for (let t = 0, got = 0; t < 900 && got < want; t++) {
        const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * r * 0.85, x = this.x + Math.cos(a) * d, z = this.z + Math.sin(a) * d, y = this.height(x, z);
        if (y < 1.5 || y > 20 || this.slope(x, z) > 0.35 || !free(x, z, 16)) continue;
        const [kind, label] = kinds.splice(Math.floor(rng.next() * kinds.length), 1)[0];
        const yaw = rng.range(0, TAU); this.landmarks.push({ kind, label, x, z, y, yaw }); busy.push({ x, z, r: 7 }); got++;
        if (kind === 'idol') this.solids.push(cyl(x, z, y - 1, y + 5, 1.5));
        if (kind === 'lanterntower') this.solids.push(cyl(x, z, y - 1, y + 11, 2));
        if (kind === 'deadtree') this.solids.push(cyl(x, z, y - 1, y + 8, 0.7));
        if (kind === 'well') this.solids.push(cyl(x, z, y - 1, y + 1, 1.5));
        if (kind === 'anchor') this.solids.push(cyl(x, z, y - 1, y + 5, 0.9));
        if (kind === 'bow') this.solids.push(box(x, z, y - 1, y + 4, 2, 4, yaw));
        if (kind === 'circle') for (let i = 0; i < 7; i++) this.solids.push(cyl(x + Math.cos(i / 7 * TAU) * 5, z + Math.sin(i / 7 * TAU) * 5, y - 1, y + 3, 0.7));
        if (kind === 'arch') for (const o of [-3.4, 3.4]) this.solids.push(cyl(x + Math.cos(yaw) * o, z - Math.sin(yaw) * o, y - 1, y + 6, 1.3));
        if (kind === 'ribs') for (let i = -2; i <= 2; i++) for (const o of [-2.4, 2.4]) this.solids.push(cyl(x + Math.cos(yaw) * o + Math.sin(yaw) * i * 1.8, z - Math.sin(yaw) * o + Math.cos(yaw) * i * 1.8, y - 1, y + 3, 0.3));
      }
    }
    // vegetation and rocks. Whatever takes up room goes into a coarse grid, so that looking for free spots stays quick
    const area = (r * r) / (100 * 100), room = new Map<number, { x: number; z: number; r: number }[]>(), cell = (v: number) => Math.floor(v / 10);
    const claim = (x: number, z: number, q: number) => { const k = cell(x) * 4096 + cell(z), l = room.get(k); if (l) l.push({ x, z, r: q }); else room.set(k, [{ x, z, r: q }]); };
    const open = (x: number, z: number, m: number) => { if (!free(x, z, m)) return false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = room.get((cell(x) + a) * 4096 + cell(z) + b); if (l) for (const o of l) if (d2s(o.x - x, o.z - z) < (o.r + m) * (o.r + m)) return false; } return true; };
    if (type !== 'haven' && type !== 'bar' && type !== 'fort') this.trails(); for (const w of this.ways) this.pave(w.map(([x, z]) => ({ x: this.x + x, z: this.z + z })), 0.35); if (type !== 'haven') for (const p of this.path) claim(p.x, p.z, 0.9);
    const woods: Prop[] = [], U = (x: number, z: number) => noise2(x * 0.045, z * 0.045, this.def.seed);
    /** Sizes of trunks and stones that block the way, in step with the models in render/flora.ts. */
    const block = (p: Prop) => {
      const q = p.s, T = { palm: 0.3, palmB: 0.34, tree: 0.52, treeB: 1.15, bloom: 0.42, pine: 0.36, cypress: 0.42, stump: 0.5 }[p.t as string]; if (T) this.solids.push(cyl(p.x, p.z, p.y - 1, p.y + (p.t === 'stump' ? 0.58 : 7) * q, T * q));
      const ball = (x: number, z: number, h: number, R: number) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); this.solids.push(cyl(p.x + (x * c + z * s) * q, p.z + (z * c - x * s) * q, p.y - 2, p.y + h * q, R * q)); };
      if (p.t === 'rockM') { ball(0, 0, 1.5, 1.2); ball(1.15, 0.65, 0.66, 0.6); } if (p.t === 'rockL') { ball(0, 0, 3.95, 2.45); ball(2.2, 1.1, 2.1, 1.6); ball(-1.9, -1.1, 1.65, 1.45); } if (p.t === 'log') for (const x of [-1.3, -0.45, 0.4, 1.25]) ball(x, 0, 0.5, 0.4);
    };
    type Want = false | [PropType, number];
    /** Try spots until `count` things stand. `near`: only within this distance of a tree. `pad`: room it needs. `lie`: follow the slope. */
    const scatter = (count: number, pad: number, want: (y: number, sl: number, n: number) => Want, o: { near?: number; lie?: boolean; tries?: number } = {}) => {
      if (o.near && !woods.length) return; count = Math.round(count);
      for (let t = 0, made = 0; t < count * (o.tries ?? 14) && made < count; t++) {
        let x: number, z: number; const a = rng.range(0, TAU);
        if (o.near) { const w = woods[Math.floor(rng.next() * woods.length)], d = rng.range(1.3, o.near); x = w.x + Math.cos(a) * d; z = w.z + Math.sin(a) * d; } else { const d = Math.sqrt(rng.next()) * r * 1.35; x = this.x + Math.cos(a) * d; z = this.z + Math.sin(a) * d; }
        if (type === 'volcano' && d2s(x - this.x, z - this.z) < (r * 0.25) ** 2) continue; // nothing grows in the crater
        const y = this.height(x, z), g = want(y, this.slope(x, z), U(x, z)); if (!g || !open(x, z, pad)) continue;
        this.addProp(g[0], x, z, g[1], rng); made++; const p = this.props[this.props.length - 1];
        if (o.lie) { const e = 0.8, gx = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e), gz = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e), k = hyp(gx, gz); p.tilt = Math.atan(k); if (k > 0.06) p.yaw = Math.atan2(-gx, -gz); }
        block(p); if (pad > 0.25) claim(x, z, pad); if (TREES.has(p.t)) woods.push(p);
      }
    };
    const some = (...l: [PropType, number][]): PropType => { let q = rng.next() * l.reduce((a, b) => a + b[1], 0); for (const [t, w] of l) if ((q -= w) < 0) return t; return l[0][0]; }, R = (a: number, b: number) => rng.range(a, b);
    if (this.isle.bare) scatter(26, 0.5, (y, sl) => y > -2.5 && y < 7.5 && sl < 1 && [some(['rockS', 3], ['pebble', 2], ['rockM', 1]), R(0.6, 1.4)]);
    else if (type === 'bar') {
      scatter(3, 2, (y) => y > 1.1 && [some(['palm', 1], ['palmB', 1]), R(0.8, 1.15)]); scatter(4, 0.9, (y) => y > 1.7 && [some(['bush', 1], ['bushF', 1]), R(0.6, 0.95)]); scatter(1, 1.5, (y) => y > 0.5 && y < 1.5 && ['drift', R(0.9, 1.3)], { lie: true }); scatter(1, 2, (y) => y > -1.5 && y < 0.6 && ['rockM', R(0.7, 1)]);
      scatter(5, 0.6, (y) => y > -1.5 && y < 1.1 && ['rockS', R(0.7, 1.5)]); scatter(12, 0.3, (y) => y > 0.35 && y < 1.5 && [some(['shells', 2], ['pebble', 1]), R(0.8, 1.25)], { lie: true });
    } else {
      const L = { ...WOODS[type], ...this.isle.woods }, lush = L.lush;
      // palms lean over the beach, denser behind it
      scatter(L.palms * area, 2, (y, sl, n) => y > 1.5 && y < 5 && sl < 0.5 && (y > 2 || n > 0.55) && [some(['palm', 1], ['palmB', 1]), R(0.82, 1.28)]);
      if (L.giants) scatter(L.giants * area, 5, (y, sl, n) => y > 5 && y < 26 && sl < 0.5 && n > 0.42 && ['treeB', R(0.82, 1.15)], { tries: 60 });
      scatter(L.trees * area, 2.5, (y, sl, n) => y > 3.4 && y < 40 && sl < 0.78 && (n > 0.34 || rng.chance(0.12)) && [y > L.high ? some(['pine', 3], ['cypress', 1]) : some(...L.kinds), R(0.74, 1.3)], { tries: 24 });
      scatter(7 * area * lush, 1.6, (y, sl) => y > 3.2 && y < 26 && sl < 0.45 && [some(['log', 3], ['stump', 2]), R(0.8, 1.2)], { near: 7, lie: true });
      // undergrowth: thick under the trees, looser in the open
      scatter(95 * area * lush, 0.7, (y, sl) => y > 2.5 && y < 34 && sl < 0.95 && [some(['bush', 3], ['bushF', 1.3]), R(0.7, 1.45)]); scatter(120 * area * lush, 0.5, (y, sl) => y > 2.9 && y < 34 && sl < 0.95 && [some(['bush', 2], ['fern', 5], ['monst', L.tropic * 3], ['bushF', 0.5]), R(0.75, 1.4)], { near: 5 });
      if (L.tropic) scatter(34 * area * L.tropic, 1, (y, sl) => y > 2.5 && y < 20 && sl < 0.6 && ['banana', R(0.8, 1.25)], { near: 8 });
      scatter(16 * area * lush, 0.3, (y, sl) => y > 3.4 && y < 30 && sl < 0.6 && ['mush', R(0.8, 1.5)], { near: 3 });
      // stones: boulders under the slopes and in the surf, small ones everywhere
      const stony = type === 'spires' || type === 'fort' || type === 'mesa' ? 1.6 : 1;
      scatter(9 * area * stony, 4.2, (y, sl) => y > -5 && y < 16 && sl < 1 && (sl > 0.28 || y < -0.4) && ['rockL', R(0.6, 1.35)]); scatter(26 * area * stony, 2, (y, sl) => y > -3 && y < 34 && sl < 0.95 && (sl > 0.3 || rng.chance(0.22)) && ['rockM', R(0.6, 1.5)]);
      scatter(44 * area, 0.6, (y, sl) => y > -1.5 && y < 26 && sl < 1.05 && (sl > 0.2 || rng.chance(0.5)) && ['rockS', R(0.6, 1.5)]); scatter(70 * area, 0.25, (y, sl) => y > 0.3 && y < 20 && sl < 0.7 && ['pebble', R(0.7, 1.7)], { lie: true });
      // leaves that creep over the edges of cliffs
      scatter(85 * area * Math.max(0.6, lush), 0.6, (y, sl) => y > 2.5 && y < 40 && sl > 0.72 && sl < 2.4 && (type !== 'volcano' || y < 20) && ['creeper', R(0.9, 1.9)], { lie: true, tries: 30 });
      // what the sea leaves behind
      scatter(4.5 * area, 1.6, (y, sl) => y > 0.55 && y < 1.7 && sl < 0.35 && ['drift', R(0.8, 1.5)], { lie: true, tries: 40 }); scatter(58 * area, 0.25, (y, sl) => y > 0.3 && y < 1.6 && sl < 0.4 && ['shells', R(0.75, 1.3)], { lie: true, tries: 30 });
    }
    // dig sites, enemy spawns, barrels
    for (let t = 0; t < 1400 && (this.digs.length < 22 || this.spawns.length < 14 || this.stashes.length < 9); t++) {
      const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * r, x = this.x + Math.cos(a) * d, z = this.z + Math.sin(a) * d, y = this.height(x, z), sl = this.slope(x, z);
      if (y < 1.3 || y > 24 || sl > 0.42 || !open(x, z, 1.2)) continue;
      if (type === 'fort' && hyp(x - this.x, z - this.z) < 32) continue;
      const k = t % 3;
      if (k === 0 && this.digs.length < 22) this.digs.push({ x, z });
      else if (k === 1 && this.spawns.length < 14) this.spawns.push({ x, z });
      else if (k === 2 && this.stashes.length < 9 && type !== 'bar') { const yaw = rng.range(0, TAU); this.stashes.push({ x, y, z, yaw }); this.solids.push(cyl(x, z, y - 1, y + 1.05, 0.5)); busy.push({ x, z, r: 1.5 }); }
    }
  }

  private tools(rng: Rng, busy: { x: number; z: number; r: number }[], free: (x: number, z: number, m: number) => boolean): Tools {
    const keep = (x: number, z: number, r: number) => { busy.push({ x, z, r }); }, T: Tools = {
      rng, free, keep,
      find: (o) => { const [lo, hi] = o.y ?? [1.5, 20], r = o.r ?? 3; for (let t = 0; t < (o.tries ?? 400); t++) { const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * (o.near ? o.near[2] : this.r * 1.1), x = (o.near ? o.near[0] : this.x) + Math.cos(a) * d, z = (o.near ? o.near[1] : this.z) + Math.sin(a) * d, y = this.height(x, z); if (y >= lo && y <= hi && this.slope(x, z) <= (o.slope ?? 0.4) && free(x, z, r)) return { x, y, z }; } return null; },
      site: (k, x, z, o = {}) => { const s: Site = { k, x, z, y: o.y ?? this.height(x, z), yaw: o.yaw ?? 0, s: o.s ?? 1, n: o.n ?? 0 }; this.sites.push(s); if (o.room) keep(x, z, o.room); return s; },
      solid: (...s) => { this.solids.push(...s); }, trail: (...p) => { this.ways.push(p); }, prop: (t, x, z, s) => this.addProp(t, x, z, s, rng),
      sight: (id, name, text, x, z, r = 9, y = this.height(x, z)) => { this.sights.push({ id, name, text, x, y, z, r }); },
      spot: (s) => { this.spots.push({ ...s, y: s.y ?? this.height(s.x, s.z), n: s.n ?? 0 }); }, zone: (q) => { this.zones.push(q); },
      secret: (loot, x, z, y = this.height(x, z)) => this.secrets.push({ x, y, z, loot }) - 1,
      riddle: (label, x, z, r = 7) => { this.landmarks.push({ kind: 'own', label, x, z, y: this.height(x, z), yaw: 0 }); keep(x, z, r); },
      bald: (x, z, r, k = 1) => { this.bald.push([x, z, r, k]); },
      noise: (k, x, y, z, r, v = 1) => { this.noises.push({ k, x, y, z, r, v }); },
      lamp: (x, y, z, o = {}) => { this.lanterns.push({ x, y, z, ...o }); },
    }; return T;
  }
  /** Worn trails from the beach past the landmarks; they only colour the ground and keep plants away. */
  private trails() {
    const L = [...this.landmarks].sort((a, b) => Math.atan2(a.z - this.z, a.x - this.x) - Math.atan2(b.z - this.z, b.x - this.x)); if (!L.length) return;
    const f = L[0], a = Math.atan2(f.z - this.z, f.x - this.x); let d = hyp(f.x - this.x, f.z - this.z); while (d < this.r * 1.3 && this.height(this.x + Math.cos(a) * d, this.z + Math.sin(a) * d) > 1.3) d += 2;
    this.pave([{ x: this.x + Math.cos(a) * d, z: this.z + Math.sin(a) * d }, ...L]);
  }
  private pave(way: { x: number; z: number }[], bend = 1) {
    for (let i = 1; i < way.length; i++) { const p = way[i - 1], q = way[i], len = hyp(q.x - p.x, q.z - p.z), n = Math.max(2, Math.ceil(len / 1.7)), nx = -(q.z - p.z) / (len || 1), nz = (q.x - p.x) / (len || 1); for (let k = 0; k <= n; k++) { const t = k / n, o = (noise2(t * len * 0.035, i * 7.3, this.def.seed + 50) - 0.5) * Math.min(34, len * 0.5) * bend * Math.sin(t * Math.PI), x = lerp(p.x, q.x, t) + nx * o, z = lerp(p.z, q.z, t) + nz * o; if (this.height(x, z) > 1 && this.slope(x, z) < 0.8) this.path.push({ x, z }); } }
  }

  private put(kind: Building['kind'], x: number, z: number, yaw: number, s = 1, v = 0, y = this.height(x, z)) { const b: Building = { kind, x, y, z, yaw, s, v }; this.buildings.push(b); return b; }
  /** Level the ground around a spot so that buildings sit on it. */
  private level(x: number, z: number, r: number, y: number) {
    const n = this.n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const wx = this.x - this.half + i * CELL, wz = this.z - this.half + j * CELL, k = smooth(r + 7, r, hyp(wx - x, wz - z));
      if (k > 0) this.h[j * n + i] = lerp(this.h[j * n + i], y, k);
    }
  }
  /** Floors and caves of an island's own: x, z, radius, how bare. */ private bald: [number, number, number, number][] = [];
  /** How much floor or paving covers the ground here: 0 wild, 1 nothing can grow. */
  built(x: number, z: number) {
    if (this.isle?.floor?.(x - this.x, z - this.z)) return 1;
    for (const q of this.bald) if (hyp(x - q[0], z - q[1]) < q[2]) return q[3];
    if (this.type !== 'haven' && this.type !== 'fort') return 0; const P = this.plaza, D = this.dock; let w = 0;
    for (const b of this.buildings) { if (b.kind === 'dock') continue; const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z, lx = (dx * c - dz * s) / b.s, lz = (dx * s + dz * c) / b.s, [hw, z0, z1] = b.kind === 'fort' ? [4.9, -4.9, 4.9] : [3.3, -3.1, 3.9]; if (Math.abs(lx) < hw && lz > z0 && lz < z1) return 1; }
    if (this.type === 'haven') { const px = x - P.x, pz = z - P.z, out = px * D.dx + pz * D.dz, side = Math.abs(px * D.dz - pz * D.dx); w = smooth(12.9, 11.3, hyp(px, pz)); if (out > 0 && out < hyp(D.x - P.x, D.z - P.z) + 1) w = Math.max(w, smooth(2.1, 1.4, side)); }
    return w;
  }
  private local(x: number, z: number, yaw: number, lx: number, lz: number) { const c = Math.cos(yaw), s = Math.sin(yaw); return { x: x + lx * c + lz * s, z: z - lx * s + lz * c }; }

  private buildHaven(rng: Rng) {
    const D = this.dock, P = this.plaza, { dx, dz } = D, sx = -dz, sz = dx;
    this.level(P.x, P.z, 24, 3.4);
    // find the shore on the dock line and hang the pier out over deep water
    let d0 = 0; for (let d = 10; d < this.r * 1.4; d += 1) if (this.height(this.x + dx * d, this.z + dz * d) < 1.2) { d0 = d; break; }
    D.x = this.x + dx * (d0 - 3); D.z = this.z + dz * (d0 - 3); D.len = Math.max(36, this.r * 1.0 - d0 + 30);
    const mid = { x: D.x + dx * D.len / 2, z: D.z + dz * D.len / 2 };
    this.buildings.push({ kind: 'dock', x: D.x, y: D.y, z: D.z, yaw: D.yaw, s: D.len, v: 0 });
    this.solids.push(box(mid.x, mid.z, D.y - 0.35, D.y, 2, D.len / 2, D.yaw));
    const end = { x: D.x + dx * (D.len - 3), z: D.z + dz * (D.len - 3) };
    this.solids.push(box(end.x, end.z, D.y - 0.35, D.y, 7, 3, D.yaw));
    for (const q of [-6.3, 6.3]) this.lanterns.push({ x: end.x + sx * q, y: D.y + 2.75, z: end.z + sz * q });
    this.lanterns.push({ x: D.x + sx * 1.8, y: D.y + 2.75, z: D.z + sz * 1.8 });
    const names: [Npc['role'], string][] = this.def.seed === 11 ? [['mapwright', 'Orla Finch'], ['lamplighter', 'Brother Tallow'], ['tidekeeper', 'Mim Saltgrass'], ['shipwright', 'Dunstan Oakes'], ['outfitter', 'Pella Quill'], ['keeper', 'Big Agnes']]
      : this.def.seed === 23 ? [['mapwright', 'Cassius Thorne'], ['lamplighter', 'Sister Ember'], ['tidekeeper', 'Yusef Marl'], ['shipwright', 'Hanna Beck'], ['outfitter', 'Lucky Tobias'], ['keeper', 'Old Nan Pepper']]
      : [['mapwright', 'Wren Halloway'], ['lamplighter', 'Father Gutter'], ['tidekeeper', 'Isla Brack'], ['shipwright', 'Tomas Reed'], ['outfitter', 'Fen Marlowe'], ['keeper', 'Cook Barnaby']];
    const R = 15.5;
    names.forEach(([role, name], i) => {
      const a = Math.atan2(dz, dx) + 0.72 + (i / 5) * (TAU - 1.44), x = P.x + Math.cos(a) * R, z = P.z + Math.sin(a) * R;
      const yaw = Math.atan2(-(P.x - x), -(P.z - z));
      const tav = role === 'keeper'; const b = this.put(tav ? 'tavern' : 'hut', x, z, yaw, tav ? 1.12 : 1, i, 3.4);
      const S = b.s; for (const [lx, lz, hw, hd] of [[-2.9, 0.6, 0.22, 3], [2.9, 0.6, 0.22, 3], [0, 3.5, 3.1, 0.22], [-2.35, -2.3, 0.75, 0.2], [2.35, -2.3, 0.75, 0.2]] as const) { const q = this.local(x, z, yaw, lx * S, lz * S); this.solids.push(box(q.x, q.z, 2, 7.4, hw * S, hd * S, yaw)); }
      const c = this.local(x, z, yaw, 0, -0.35 * S); this.solids.push(box(c.x, c.z, 2, 4.45, 1.5 * S, 0.35, yaw));
      const n = this.local(x, z, yaw, 0, 1 * S); this.npcs.push({ id: this.id * 10 + i, role, name, x: n.x, y: 3.5, z: n.z, yaw });
      const l = this.local(x, z, yaw, 1.9 * S, -3 * S); this.lanterns.push({ x: l.x, y: 5.9, z: l.z });
    });
    const hb = { x: D.x + sx * 1.1 + dx * (D.len - 9), z: D.z + sz * 1.1 + dz * (D.len - 9) };
    this.npcs.push({ id: this.id * 10 + 9, role: 'harbour', name: 'Harbourmaster ' + rng.pick(['Crumb', 'Pike', 'Loomis', 'Dray']), x: hb.x, y: D.y, z: hb.z, yaw: Math.atan2(sx, sz) });
    for (let d = 0; d <= 1; d += 0.1) this.path.push({ x: lerp(P.x, D.x, d), z: lerp(P.z, D.z, d) });
    planHaven(this, { box, cyl });
    for (const d of this.decor) { if (d.k === 'fire') this.noises.push({ k: 'fire', x: d.x, y: d.y, z: d.z, r: 17, v: 0.9 }); if (d.k === 'heart' && this.id) this.noises.push({ k: 'fall', x: d.x, y: d.y + 1, z: d.z, r: 22, v: 0.4 }); if (d.k === 'terrace') this.noises.push({ k: 'crowd', night: true, x: d.x, y: d.y + 1, z: d.z, r: 30, v: 0.9 }); }
  }

  private buildFort(rng: Rng) {
    const y = 9, W = 22, gate = Math.atan2(-Math.cos(this.def.seed), -Math.sin(this.def.seed));
    this.put('fort', this.x, this.z, gate, 1, 0, y);
    const wall = (lx: number, lz: number, hw: number, hd: number, h: number, y0 = y - 2) => { const p = this.local(this.x, this.z, gate, lx, lz); this.solids.push(box(p.x, p.z, y0, y + h, hw, hd, gate)); return p; };
    wall(-W, 0, 1, W, 5); wall(W, 0, 1, W, 5); wall(0, W, W, 1, 5); wall(-13, -W, 9, 1, 5); wall(13, -W, 9, 1, 5);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = this.local(this.x, this.z, gate, a * W, b * W); this.solids.push(cyl(p.x, p.z, y - 3, y + 7, 3)); this.lanterns.push({ x: p.x, y: y + 9.2, z: p.z }); }
    // keep with the vault inside; its door is opened by the sim
    wall(-5, 8, 0.6, 6, 8); wall(5, 8, 0.6, 6, 8); wall(0, 14, 5.6, 0.6, 8); wall(-3.4, 2, 2, 0.6, 8); wall(3.4, 2, 2, 0.6, 8);
    for (let i = 0; i < 10; i++) { const a = rng.range(0, TAU), d = rng.range(9, 18), p = { x: this.x + Math.cos(a) * d, z: this.z + Math.sin(a) * d }; this.spawns.push(p); }
    for (const [lx, lz] of [[-17, 12], [16, 15], [-15, -14]] as const) { const p = this.local(this.x, this.z, gate, lx, lz); this.stashes.push({ x: p.x, y, z: p.z, yaw: 0 }); this.solids.push(cyl(p.x, p.z, y - 1, y + 1.05, 0.5)); }
    planFort(this, { box, cyl }, gate, W, y);
  }
  /** Fort-local to world. */
  fortPoint(lx: number, lz: number) { const b = this.buildings[0]; return this.local(b.x, b.z, b.yaw, lx, lz); }
}
const d2s = (x: number, z: number) => x * x + z * z;

/** Coast profile: e is 0 at the waterline, positive inland, in units of island radius. */
function coast(e: number, r: number, slope: number) {
  const m = e * r;
  if (m < 0) { const d = -m; return -Math.min(d * slope * smooth(0, 9, d) + d * 0.09 + Math.max(0, d - 26) * 0.5, 60); }
  return Math.min(m * 0.2, 2.1) + smooth(9, 22, m) * 0.9;
}

export function seabed(x: number, z: number) {
  let h = SEA_FLOOR + (fbm(x * 0.012, z * 0.012, 3, 900) - 0.5) * 13 + (noise2(x * 0.06, z * 0.06, 5) - 0.5) * 1.6;
  for (const d of DIVES) { const q = hyp(x - d.x, z - d.z); if (q < 90) h = lerp(h, d.floor + (noise2(x * 0.08, z * 0.08, 77) - 0.5) * 1.5, smooth(90, 34, q)); }
  return h;
}

export const islands: Island[] = [];
export const MAP_N = 1024, MAP_HALF = 1400;
/** Height map of the whole sea, for shore foam, shallow water and wave damping. 0..255 = -24..+8 m */
export const heightMap = new Uint8Array(MAP_N * MAP_N);
const enc = (h: number) => clamp(Math.round(((h + 24) / 32) * 255), 0, 255);

export function buildWorld(progress?: (p: number) => void) {
  if (islands.length) return; loadIsles();
  ISLANDS.forEach((d, i) => { islands.push(new Island(d, i)); progress?.((i + 1) / ISLANDS.length); });
  const px = (MAP_HALF * 2) / MAP_N;
  const fill = (x0: number, x1: number, z0: number, z1: number, f: (x: number, z: number) => number) => {
    const i0 = Math.max(0, Math.floor((x0 + MAP_HALF) / px)), i1 = Math.min(MAP_N - 1, Math.ceil((x1 + MAP_HALF) / px)), j0 = Math.max(0, Math.floor((z0 + MAP_HALF) / px)), j1 = Math.min(MAP_N - 1, Math.ceil((z1 + MAP_HALF) / px));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = enc(f((i + 0.5) * px - MAP_HALF, (j + 0.5) * px - MAP_HALF)); if (v > heightMap[j * MAP_N + i]) heightMap[j * MAP_N + i] = v; }
  };
  for (const s of islands) fill(s.x - s.half, s.x + s.half, s.z - s.half, s.z + s.half, (x, z) => s.height(x, z));
  for (const d of DIVES) fill(d.x - 92, d.x + 92, d.z - 92, d.z + 92, seabed);
  setDepthFn(mapDepth); setOpen(MAP_HALF, (x, z) => { let d = 1e9; for (const s of islands) d = Math.min(d, hyp(x - s.x, z - s.z) - s.r); return smooth(35, 215, d); }); indexGround();
}
/** Water depth from the map (bilinear), positive below sea level. */
export function mapDepth(x: number, z: number) {
  const u = ((x + MAP_HALF) / (MAP_HALF * 2)) * MAP_N - 0.5, v = ((z + MAP_HALF) / (MAP_HALF * 2)) * MAP_N - 0.5;
  const i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= MAP_N - 1 || j >= MAP_N - 1) return 24;
  const a = u - i, b = v - j, k = j * MAP_N + i, m = heightMap;
  const h = (m[k] * (1 - a) + m[k + 1] * a) * (1 - b) + (m[k + MAP_N] * (1 - a) + m[k + MAP_N + 1] * a) * b;
  return 24 - (h / 255) * 32;
}
let last: Island | null = null;
/** The island a point belongs to. Terrain tiles may overlap at sea, so the closest shore wins. */
export function islandAt(x: number, z: number, m = 0): Island | null {
  if (last && last.inside(x, z, m) && hyp(x - last.x, z - last.z) < last.r) return last;
  let b: Island | null = null, bd = 1e9; for (const s of islands) if (s.inside(x, z, m)) { const d = hyp(x - s.x, z - s.z) - s.r; if (d < bd) { bd = d; b = s; } } if (b) last = b; return b;
}
const GC = 80, GN = 34; let grid: Island[][] = []; const indexGround = () => { grid = Array.from({ length: GN * GN }, () => []); for (const s of islands) for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = (i - GN / 2) * GC, z = (j - GN / 2) * GC; if (x < s.x + s.half && x + GC > s.x - s.half && z < s.z + s.half && z + GC > s.z - s.half) grid[j * GN + i].push(s); } };
/** Height of the land or the sea floor. Where tiles overlap the higher one is what you stand on. */
export function ground(x: number, z: number) { const i = Math.floor(x / GC + GN / 2), j = Math.floor(z / GC + GN / 2), L = i >= 0 && j >= 0 && i < GN && j < GN ? grid[j * GN + i] : undefined; let y = -1e9; if (L) for (const s of L) if (s.inside(x, z)) { const h = s.height(x, z); if (h > y) y = h; } return y > -1e8 ? y : seabed(x, z); }
export function nearestIsland(x: number, z: number, f: (i: Island) => boolean = () => true) {
  let b: Island = islands[0], bd = 1e18; for (const s of islands) { if (!f(s)) continue; const d = d2s(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b;
}
/** Solids around a point (static world). */
const NONE: Solid[] = [];
export const extraSolids: Solid[] = [];
/** Rocks on the sea floor around the diver, kept up to date by the reef (render/reef.ts). */
export const reefSolids: Solid[] = [];
export function solidsNear(x: number, z: number): Solid[] { for (const d of DIVES) if (Math.abs(x - d.x) < 24 && Math.abs(z - d.z) < 24) return wreckSolids; const s = islandAt(x, z); if (!s) return NONE; return s.grid.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) ?? NONE; }
export const wreckSolids: Solid[] = [];
for (const d of DIVES) {
  const put = (lx: number, lz: number, hw: number, hd: number, y0: number, y1: number) => { const c = Math.cos(d.yaw), s = Math.sin(d.yaw); wreckSolids.push(box(d.x + lx * c + lz * s, d.z - lx * s + lz * c, d.floor + y0, d.floor + y1, hw, hd, d.yaw)); };
  if (d.kind === 'ruin') for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; wreckSolids.push(cyl(d.x + Math.cos(a) * 11, d.z + Math.sin(a) * 11, d.floor - 2, d.floor + 7, 1)); }
  else { put(-3.3, 0, 0.3, 6, -1, 3); put(3.3, 1.5, 0.3, 5, -1, 3); }
}
