import { Rng, fbm, noise2, ridge } from '../core/rng';
import { clamp, hyp, lerp, smooth, TAU, sat } from '../core/math';
import { DIVES, IslandDef, ISLANDS } from './layout';
import { setDepthFn } from './waves';

export const CELL = 2;
export const SEA_FLOOR = -27;

/** Solid thing you can bump into or stand on. `hw`=0 means a cylinder of radius hd. */
export interface Solid { x: number; z: number; y0: number; y1: number; hw: number; hd: number; c: number; s: number; r: number; }
export const box = (x: number, z: number, y0: number, y1: number, hw: number, hd: number, yaw = 0): Solid => ({ x, z, y0, y1, hw, hd, c: Math.cos(yaw), s: Math.sin(yaw), r: Math.hypot(hw, hd) });
export const cyl = (x: number, z: number, y0: number, y1: number, r: number): Solid => ({ x, z, y0, y1, hw: 0, hd: r, c: 1, s: 0, r });

export const PROP_TYPES = ['palm', 'palmB', 'tree', 'pine', 'bloom', 'bush', 'fern', 'grass', 'rockS', 'rockM', 'rockL', 'flower', 'coralA', 'coralB', 'kelp', 'coralC', 'stump', 'crate', 'barrel', 'post'] as const;
export type PropType = (typeof PROP_TYPES)[number];
export interface Prop { t: PropType; x: number; y: number; z: number; yaw: number; s: number; tint: number; }

export interface Landmark { kind: string; label: string; x: number; z: number; y: number; yaw: number; }
export interface Npc { id: number; role: 'mapwright' | 'lamplighter' | 'tidekeeper' | 'shipwright' | 'outfitter' | 'keeper' | 'harbour'; name: string; x: number; y: number; z: number; yaw: number; }
export interface Building { kind: 'hut' | 'tavern' | 'dock' | 'stall' | 'fort' | 'tower' | 'hutruin'; x: number; y: number; z: number; yaw: number; s: number; v: number; }

export interface Palette { sand: number; sandWet: number; grass: number; grass2: number; rock: number; rock2: number; }
const PAL: Record<string, Palette> = {
  haven: { sand: 0xf0d6a0, sandWet: 0xc9a673, grass: 0x8fb84e, grass2: 0x5f9a4a, rock: 0x9a8a80, rock2: 0x6f6468 },
  jungle: { sand: 0xf5deac, sandWet: 0xcfae7c, grass: 0x6fae48, grass2: 0x3a8448, rock: 0x8d8078, rock2: 0x5f585e },
  atoll: { sand: 0xfbe6c4, sandWet: 0xdcbc90, grass: 0xa6c65a, grass2: 0x74a84e, rock: 0xb8a596, rock2: 0x8c7a78 },
  spires: { sand: 0xd9c2a4, sandWet: 0xa98d74, grass: 0x8c9f5a, grass2: 0x66804e, rock: 0x77708a, rock2: 0x4c4862 },
  mesa: { sand: 0xf2c992, sandWet: 0xc4966a, grass: 0xc0b050, grass2: 0x8f9a48, rock: 0xcd7a52, rock2: 0x94483e },
  volcano: { sand: 0x6a6068, sandWet: 0x443e48, grass: 0x6c8c48, grass2: 0x476a42, rock: 0x554a54, rock2: 0x342e3a },
  fort: { sand: 0xd6c09c, sandWet: 0xa58a6a, grass: 0x7d9a52, grass2: 0x5a7c48, rock: 0x7f7c80, rock2: 0x56545e },
  bar: { sand: 0xfbe6bc, sandWet: 0xd8b98a, grass: 0x9cc25a, grass2: 0x78aa50, rock: 0xa89a8c, rock2: 0x7c7070 },
  bloomA: { sand: 0xf7dcc4, sandWet: 0xcfa48e, grass: 0x7aa86a, grass2: 0x4f8468, rock: 0x8c7c92, rock2: 0x5f5470 },
  bloomB: { sand: 0xf3d79c, sandWet: 0xc8a068, grass: 0xd7a840, grass2: 0xb0803a, rock: 0x94806e, rock2: 0x665650 },
};

const LM: [string, string][] = [
  ['idol', 'the listening idol'], ['ribs', 'the whale ribs'], ['arch', 'the stone arch'], ['lanterntower', 'the dead lantern tower'],
  ['deadtree', 'the hanging tree'], ['bow', 'the stranded bow'], ['well', 'the dry well'], ['circle', 'the ring of teeth'], ['anchor', 'the giant anchor'],
];

export class Island {
  readonly name: string; readonly x: number; readonly z: number; readonly r: number; readonly type: IslandDef['type'];
  readonly def: IslandDef; readonly half: number; readonly n: number; readonly h: Float32Array; readonly pal: Palette;
  readonly id: number;
  solids: Solid[] = []; props: Prop[] = []; landmarks: Landmark[] = []; npcs: Npc[] = []; buildings: Building[] = [];
  lanterns: { x: number; y: number; z: number }[] = [];
  /** Good places to bury things, stash barrels and stand enemies. */
  digs: { x: number; z: number }[] = []; spawns: { x: number; z: number }[] = []; stashes: { x: number; y: number; z: number; yaw: number }[] = [];
  dock = { x: 0, z: 0, dx: 1, dz: 0, yaw: 0, y: 1.35, len: 30 };
  plaza = { x: 0, z: 0 };
  path: { x: number; z: number }[] = [];
  flat: { x: number; z: number; r: number; y: number }[] = [];
  grid = new Map<number, Solid[]>();
  peak = 0;

  constructor(def: IslandDef, id: number) {
    this.def = def; this.id = id; this.name = def.name; this.x = def.x; this.z = def.z; this.r = def.r; this.type = def.type;
    this.half = Math.ceil((def.r * 1.5 + 30) / (CELL * 24)) * CELL * 24;
    this.n = (this.half * 2) / CELL + 1;
    this.h = new Float32Array(this.n * this.n);
    this.pal = def.type === 'bloom' ? (def.seed % 2 ? PAL.bloomB : PAL.bloomA) : PAL[def.type];
    this.plan();
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) {
      const v = this.shape(i * CELL - this.half, j * CELL - this.half);
      this.h[j * this.n + i] = v; if (v > this.peak) this.peak = v;
    }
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
        const m = N(0.018, 3, 5) + e * 0.5; let t = smooth(0.52, 0.58, m) * 12 + smooth(0.72, 0.77, m) * 12 + smooth(0.92, 0.96, m) * 9;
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
    h += (N(0.13, 2, 12) - 0.5) * 0.7 * smooth(-3, 2, h);
    const k = smooth(this.half - 2, this.half - 26, d0);
    return lerp(bed, Math.max(h, bed), k);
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
    const free = (x: number, z: number, m: number) => busy.every((b) => d2s(b.x - x, b.z - z) > (b.r + m) * (b.r + m));
    // landmarks used by riddles
    if (type !== 'haven' && type !== 'bar' && type !== 'fort') {
      const kinds = [...LM]; const want = 4;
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
    // vegetation and rocks
    const area = (r * r) / (100 * 100);
    const scatter = (count: number, pad: number, ok: (x: number, z: number, y: number, sl: number, n: number) => false | [PropType, number], solid?: (p: Prop) => Solid | null) => {
      let made = 0;
      for (let t = 0; t < count * 14 && made < count; t++) {
        const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * r * 1.35, x = this.x + Math.cos(a) * d, z = this.z + Math.sin(a) * d, y = this.height(x, z);
        const g = ok(x, z, y, this.slope(x, z), noise2(x * 0.045, z * 0.045, this.def.seed));
        if (!g || !free(x, z, pad)) continue;
        this.addProp(g[0], x, z, g[1], rng); made++;
        const p = this.props[this.props.length - 1]; const s = solid?.(p); if (s) this.solids.push(s);
        if (pad > 0.5) busy.push({ x, z, r: pad });
      }
    };
    const trunk = (p: Prop) => cyl(p.x, p.z, p.y - 1, p.y + 7 * p.s, 0.38 * p.s);
    const rock = (k: number) => (p: Prop) => cyl(p.x, p.z, p.y - 2, p.y + k * 0.62 * p.s, k * 0.72 * p.s);
    if (type === 'bar') { scatter(3, 2, (_x, _z, y) => y > 1.1 && ['palm', rng.range(0.9, 1.3)], trunk); scatter(10, 0, (_x, _z, y) => y > 1.2 && ['grass', rng.range(0.7, 1.2)]); scatter(5, 1, (_x, _z, y) => y > -2 && y < 1 && ['rockS', rng.range(0.7, 1.6)]); }
    else {
      const lush = type === 'jungle' ? 1.25 : type === 'bloom' ? 1.1 : type === 'volcano' ? 0.45 : type === 'spires' ? 0.4 : type === 'mesa' ? 0.5 : type === 'fort' ? 0.5 : type === 'haven' ? 0.55 : 0.5;
      scatter(Math.round(34 * area * (type === 'volcano' ? 0.5 : 1)), 2.2, (_x, _z, y, sl) => y > 1.2 && y < 4.6 && sl < 0.5 && [rng.chance(0.5) ? 'palm' : 'palmB', rng.range(0.85, 1.35)], trunk);
      scatter(Math.round(92 * area * lush), 2.6, (_x, _z, y, sl, n) => y > 4 && y < 34 && sl < 0.75 && n > 0.36 && [type === 'bloom' ? 'bloom' : type === 'mesa' || type === 'spires' ? 'pine' : type === 'volcano' ? 'pine' : rng.chance(0.75) ? 'tree' : 'palmB', rng.range(0.8, 1.5)], trunk);
      scatter(Math.round(120 * area * lush), 0.6, (_x, _z, y, sl) => y > 2.8 && y < 34 && sl < 0.9 && [rng.chance(0.55) ? 'bush' : 'fern', rng.range(0.7, 1.5)]);
      scatter(Math.round(420 * area * lush), 0, (_x, _z, y, sl, n) => y > 2.7 && y < 32 && sl < 0.6 && n > 0.25 && [rng.chance(0.86) ? 'grass' : 'flower', rng.range(0.7, 1.4)]);
      scatter(Math.round(22 * area), 3, (_x, _z, y, sl) => y > -3 && y < 30 && (sl > 0.3 || rng.chance(0.25)) && ['rockM', rng.range(0.7, 1.7)], rock(2));
      scatter(Math.round(8 * area * (type === 'spires' || type === 'fort' ? 2 : 1)), 5, (_x, _z, y, sl) => y > -5 && y < 14 && (sl > 0.25 || y < 0) && ['rockL', rng.range(0.7, 1.5)], rock(4.4));
      scatter(Math.round(30 * area), 0.5, (_x, _z, y) => y > -1 && y < 12 && ['rockS', rng.range(0.6, 1.6)]);
    }
    scatter(Math.round(150 * area), 0, (_x, _z, y, _s, n) => y < -2.2 && y > -19 && (n > 0.42 ? [rng.pick(['coralA', 'coralB', 'coralC', 'coralA'] as const), rng.range(0.7, 2)] : y < -4 ? ['kelp', rng.range(0.7, 1.5)] : false));
    // dig sites, enemy spawns, barrels
    for (let t = 0; t < 1400 && (this.digs.length < 22 || this.spawns.length < 14 || this.stashes.length < 9); t++) {
      const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * r, x = this.x + Math.cos(a) * d, z = this.z + Math.sin(a) * d, y = this.height(x, z), sl = this.slope(x, z);
      if (y < 1.3 || y > 24 || sl > 0.42 || !free(x, z, 1.6)) continue;
      if (type === 'fort' && hyp(x - this.x, z - this.z) < 32) continue;
      const k = t % 3;
      if (k === 0 && this.digs.length < 22) this.digs.push({ x, z });
      else if (k === 1 && this.spawns.length < 14) this.spawns.push({ x, z });
      else if (k === 2 && this.stashes.length < 9 && type !== 'bar') { const yaw = rng.range(0, TAU); this.stashes.push({ x, y, z, yaw }); this.solids.push(cyl(x, z, y - 1, y + 1.05, 0.5)); busy.push({ x, z, r: 1.5 }); }
    }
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
    for (let i = 0; i < 12; i++) { const a = rng.range(0, TAU), q = { x: P.x + Math.cos(a) * rng.range(9, 12), z: P.z + Math.sin(a) * rng.range(9, 12) }; const t = rng.chance(0.5) ? 'crate' : 'barrel'; if (Math.abs((q.x - P.x) * sx + (q.z - P.z) * sz) < 4) continue; this.addProp(t, q.x, q.z, 1, rng, 3.4); this.solids.push(cyl(q.x, q.z, 2, 4.4, 0.55)); }
    for (let i = 0; i < 7; i++) { const u = rng.range(0.1, 0.8), sd = rng.chance(0.5) ? 1.45 : -1.45, q = { x: D.x + dx * D.len * u + sx * sd, z: D.z + dz * D.len * u + sz * sd }; this.addProp(rng.chance(0.5) ? 'crate' : 'barrel', q.x, q.z, 0.85, rng, D.y); this.solids.push(cyl(q.x, q.z, D.y, D.y + 0.9, 0.45)); }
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
  if (islands.length) return;
  ISLANDS.forEach((d, i) => { islands.push(new Island(d, i)); progress?.((i + 1) / ISLANDS.length); });
  const px = (MAP_HALF * 2) / MAP_N;
  const fill = (x0: number, x1: number, z0: number, z1: number, f: (x: number, z: number) => number) => {
    const i0 = Math.max(0, Math.floor((x0 + MAP_HALF) / px)), i1 = Math.min(MAP_N - 1, Math.ceil((x1 + MAP_HALF) / px)), j0 = Math.max(0, Math.floor((z0 + MAP_HALF) / px)), j1 = Math.min(MAP_N - 1, Math.ceil((z1 + MAP_HALF) / px));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = enc(f((i + 0.5) * px - MAP_HALF, (j + 0.5) * px - MAP_HALF)); if (v > heightMap[j * MAP_N + i]) heightMap[j * MAP_N + i] = v; }
  };
  for (const s of islands) fill(s.x - s.half, s.x + s.half, s.z - s.half, s.z + s.half, (x, z) => s.height(x, z));
  for (const d of DIVES) fill(d.x - 92, d.x + 92, d.z - 92, d.z + 92, seabed);
  setDepthFn(mapDepth); indexGround();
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
export function solidsNear(x: number, z: number): Solid[] { for (const d of DIVES) if (Math.abs(x - d.x) < 24 && Math.abs(z - d.z) < 24) return wreckSolids; const s = islandAt(x, z); if (!s) return NONE; return s.grid.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) ?? NONE; }
export const wreckSolids: Solid[] = [];
for (const d of DIVES) {
  const put = (lx: number, lz: number, hw: number, hd: number, y0: number, y1: number) => { const c = Math.cos(d.yaw), s = Math.sin(d.yaw); wreckSolids.push(box(d.x + lx * c + lz * s, d.z - lx * s + lz * c, d.floor + y0, d.floor + y1, hw, hd, d.yaw)); };
  if (d.kind === 'ruin') for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; wreckSolids.push(cyl(d.x + Math.cos(a) * 11, d.z + Math.sin(a) * 11, d.floor - 2, d.floor + 7, 1)); }
  else { put(-3.3, 0, 0.3, 6, -1, 3); put(3.3, 1.5, 0.3, 5, -1, 3); }
}
