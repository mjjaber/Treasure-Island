import { deepSolids } from '../world/deep';
import * as THREE from 'three';
import type { Ctx, Scenery } from './ctx';
import type { Tier } from './quality';
import { fbm, noise2 } from '../core/rng';
import { lerp, smooth } from '../core/math';
import { cyl, ground, islandAt, reefSolids, seabed, Solid } from '../world/world';
import { DIVES } from '../world/layout';
import { CLS, reefMats, reefU } from './reefmat';
import { coralGeo, FAR, FarShape, grassGeo, kelpGeo, RockKind, RockModel, rockModel, Species } from './coral';
import { garden, meadow, plan, Plan, Plant, rise, TILE, Weed } from './reefplan';
import { ReefLight } from './reeflight';
import { diveGrowth, diveSolids, diveVents, prepareDives } from './dives';

/** How far things reach, per quality level: near models, small things, everything (metres), cross-fade, share of plants, floor cells per tile, triangles that near models may use. */
const REACH = [
  { near: -20, small: 15, far: 34, fade: 2, dens: 0.72, cells: 12, load: 20e3 },
  { near: 9, small: 14, far: 38, fade: 1.6, dens: 0.66, cells: 24, load: 70e3 },
  { near: 11, small: 19, far: 46, fade: 1.8, dens: 0.9, cells: 36, load: 120e3 },
  { near: 19, small: 30, far: 60, fade: 2.4, dens: 1, cells: 36, load: 320e3 },
];
type Key = Species | FarShape | RockKind | 'grass' | 'kelp' | 'fKelp';
type Stand = FarShape | 'fKelp';
const SPECIES: Species[] = ['stag', 'table', 'brain', 'fan', 'tube', 'soft', 'anemone', 'leather', 'lettuce', 'clam', 'whip', 'plume', 'button', 'weed', 'starry', 'shelly'];
const ROCKS: RockKind[] = ['arch', 'head', 'mound', 'spire', 'boulders'], FARS: Stand[] = ['fBush', 'fPlate', 'fDome', 'fTube', 'fFan', 'fKelp'];
/** Near corals do not cast shadows themselves: the far model of the same size does it for them, in the shadow pass only, at a tenth of the cost. */
const CAST = new Set<Key>(ROCKS);
const ROOM: Partial<Record<Key, number>> = { grass: 1100, kelp: 90, fKelp: 320, fBush: 800, fPlate: 800, fDome: 520, fTube: 420, fFan: 420, starry: 90, shelly: 90, clam: 60 };

/** One kind of thing, drawn in one call. */
interface Batch { mesh: THREE.InstancedMesh; m: Float32Array; c: Float32Array; n: number; cap: number; /** stands in for near models in the shadow pass */ shade?: Batch; }
/** Instances of one kind in one tile: matrix (16) and colour code (3) each. */
interface Pack { k: Key; m: Float32Array; c: Float32Array; n: number; }
interface TileT { x: number; z: number; id: number; packs: Pack[]; floor: THREE.Mesh | null; plan: Plan | null; age: number; grown: boolean; job: Generator<void, void> | null; y0: number; y1: number; /** what a diver bumps into */ solid: Solid[]; }

const models = new Map<RockKind, RockModel>();
const model = (k: RockKind) => { let m = models.get(k); if (!m) models.set(k, (m = rockModel(k, 3 + ROCKS.indexOf(k)))); return m; };
let live: Reef | null = null;
/** Living things near a point, for animals that want a home: corals, anemones, clams... within `r` metres. Only knows the reef around the camera. */
export function reefSpots(x: number, z: number, r: number, want?: Species[]) { const out: Plant[] = []; if (live) for (const t of live.tiles.values()) if (t.plan && Math.hypot(t.x + TILE / 2 - x, t.z + TILE / 2 - z) < r + TILE * 0.75) for (const p of t.plan.plants) if ((!want || want.includes(p.k)) && (p.x - x) ** 2 + (p.z - z) ** 2 < r * r) out.push(p); return out; }

/** The sea floor and everything that grows on it. */
export class Reef implements Scenery {
  group = new THREE.Group(); tiles = new Map<number, TileT>(); private bed = new SeabedView(); private batch = new Map<Key, Batch>(); private light = new ReefLight(); private tier = 2; private R = REACH[2]; private last = { x: 1e9, y: 0, z: 0, yaw: 0, pitch: 0, mode: -1 }; private dirty = true; private todo: Key[] = []; /** near models come closer in crowded places, slowly, so that the cross-fade hides it */ private crowd = 0.75; private lush = 2; private pl = Array.from({ length: 4 }, () => new THREE.Vector3());
  constructor() {
    live = this; this.group.add(this.bed.group, this.light.group); reefMats();
    // models are made one by one in the first seconds of the game
    this.todo = [...ROCKS, ...SPECIES, ...FARS, 'grass', 'kelp'];
  }
  setTier(tier: number, _T: Tier) {
    const old = this.R; this.tier = tier; this.R = REACH[tier]; const R = this.R; reefU.uReef.value.set(R.near, R.small, R.far, R.fade); this.light.setTier(tier); this.dirty = true;
    if (old.cells !== R.cells) for (const [k, t] of this.tiles) { this.drop(t); this.tiles.delete(k); }
    for (const [k, b] of this.batch) b.mesh.castShadow = this.casts(k);
    const g = this.batch.get('grass'); if (g && (tier > 0) !== (this.lush > 0)) { g.mesh.geometry.dispose(); g.mesh.geometry = tier ? grassGeo(20) : grassGeo(9, 2.6); } this.lush = tier;
  }
  /** Models still to be made. */ get busy() { return this.todo.length > 0; }
  private casts(k: Key) { return this.tier > 0 && CAST.has(k); }
  private make(k: Key) {
    const M = reefMats(), rock = (ROCKS as Key[]).includes(k), geo = rock ? model(k as RockKind).geo : k === 'grass' ? (this.tier ? grassGeo(20) : grassGeo(9, 2.6)) : k === 'kelp' || k === 'fKelp' ? kelpGeo(k === 'fKelp') : coralGeo(k as Species), mat = rock ? M.rock : k === 'grass' ? M.grass : k === 'kelp' || k === 'fKelp' ? M.kelp : k === 'fan' || k === 'plume' || k === 'weed' || k === 'fFan' ? M.lace : M.solid;
    const add = (g: THREE.BufferGeometry, cap: number): Batch => { const mesh = new THREE.InstancedMesh(g, mat, cap); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; this.group.add(mesh); return { mesh, m: mesh.instanceMatrix.array as Float32Array, c: mesh.instanceColor.array as Float32Array, n: 0, cap }; };
    const b = add(geo, ROOM[k] ?? (rock ? 70 : 220)); b.mesh.castShadow = this.casts(k); this.batch.set(k, b); if ((FARS as Key[]).includes(k)) { b.shade = add(k === 'fKelp' ? kelpGeo(true, CLS.rock) : coralGeo(k as FarShape, CLS.near), k === 'fKelp' ? 320 : 260); b.shade.mesh.castShadow = true; b.shade.mesh.layers.set(1); } this.dirty = true;
  }
  update(c: Ctx) {
    const { cam, under } = c, R = this.R; prepareDives(cam.x, cam.z); this.bed.update(cam.x, cam.z, under); this.light.update(c);
    // from above, the reef shows through clear shallow water close by
    const near = under || (cam.y < 26 && c.shore < 75), reach = under ? R.far : near ? Math.min(R.far, 44) : 0; if (this.todo.length && (near || c.t % 0.5 < 0.05 || c.shore < 200)) this.make(this.todo.shift()!);
    this.stream(c, near ? reach + TILE * 0.75 : 0, under);
    let growing = false; for (const t of this.tiles.values()) if (t.plan && !t.grown) { t.age += c.dt; if (t.age > 1) t.grown = true; growing = true; }
    const l = this.last, mode = under ? 1 : near ? 0 : -1; if (!growing && !this.dirty && !this.ease(c.dt, under) && mode === l.mode && Math.hypot(cam.x - l.x, cam.y - l.y, cam.z - l.z) < 0.5 && Math.abs(Math.sin((c.yaw - l.yaw) / 2)) < 0.025 && Math.abs(c.pitch - l.pitch) < 0.05) return;
    Object.assign(l, { x: cam.x, y: cam.y, z: cam.z, yaw: c.yaw, pitch: c.pitch, mode }); this.dirty = false; this.gather(c, reach, under);
  }

  /** Moves the end of the near models towards what the triangle allowance can pay for. True while it is moving. */
  private ease(dt: number, under: boolean) {
    if (!under || this.R.near < 0) return false; let n = 0; for (const [k, b] of this.batch) if ((SPECIES as Key[]).includes(k)) n += (b.mesh.geometry.index!.count / 3) * b.n; const q = n / this.R.load, go = q > 1 ? -Math.min(1, (q - 1) * 2 + 0.15) : q < 0.8 && this.crowd < 1 ? Math.min(0.5, (0.8 - q) * 1.5) : 0;
    if (!go) return false; const old = this.crowd; this.crowd = Math.max(0.5, Math.min(1, old + go * dt * 0.45)); return this.crowd !== old;
  }

  // ---------------------------------------------------------------- tiles
  /** Keep the tiles around the camera built: a slice of work every frame, closest first. */
  private stream(c: Ctx, reach: number, under: boolean) {
    const { cam } = c, a = Math.floor(cam.x / TILE), b = Math.floor(cam.z / TILE), n = Math.ceil(reach / TILE); let best: TileT | null = null, bd = 1e9, hole = false;
    if (reach > 0) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const id = (a + i + 500) * 1000 + b + j + 500, x = (a + i) * TILE, z = (b + j) * TILE, d = Math.hypot(x + TILE / 2 - cam.x, z + TILE / 2 - cam.z); if (d > reach) continue; let t = this.tiles.get(id); if (!t) { t = { x, z, id, packs: [], floor: null, plan: null, age: 0, grown: false, job: null, y0: 0, y1: 0, solid: [] }; t.job = this.build(t, a + i, b + j, d); this.tiles.set(id, t); } if (t.job && d < bd) { bd = d; best = t; } if (t.job && d < 30) hole = true; }
    // normally about a tenth of a frame; more right after a jump, when nothing is there yet
    if (best?.job) { const t0 = performance.now(), ms = hole && under ? Math.max(6, c.dt * 300) : Math.min(8, Math.max(1, c.dt * 90)); while (performance.now() - t0 < ms) if (best.job.next().done) { best.job = null; this.dirty = true; break; } }
    const keep = reach > 0 ? reach + TILE * 1.2 : 130; for (const [k, t] of this.tiles) if (Math.hypot(t.x + TILE / 2 - cam.x, t.z + TILE / 2 - cam.z) > keep) { this.drop(t); this.tiles.delete(k); this.dirty = true; }
  }
  private drop(t: TileT) { if (t.floor) { this.group.remove(t.floor); t.floor.geometry.dispose(); } }
  private *build(t: TileT, tx: number, tz: number, dist: number): Generator<void, void> {
    let lo = 99, hi = -99; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const y = ground(t.x + (i / 4) * TILE, t.z + (j / 4) * TILE); lo = Math.min(lo, y); hi = Math.max(hi, y); } t.y0 = lo; t.y1 = hi; if (lo > -1) return; yield;
    const p: Plan = yield* plan(tx, tz, model, this.R.dens);
    for (const [i, d] of DIVES.entries()) if (Math.abs(d.x - t.x - TILE / 2) < 40 && Math.abs(d.z - t.z - TILE / 2) < 40) { let g = diveGrowth(i); while (!g) { yield; g = diveGrowth(i); } for (const q of g) if (Math.floor(q.x / TILE) === tx && Math.floor(q.z / TILE) === tz) p.plants.push(q); }
    yield* this.floor(t); yield; this.pack(t, p); for (const q of p.rocks) { const c = Math.cos(q.yaw), s = Math.sin(q.yaw); for (const [x, z, r, h] of model(q.k).cores) t.solid.push(cyl(q.x + (x * c + z * s) * q.s, q.z + (-x * s + z * c) * q.s, q.y - 1, q.y + h * q.s, r * q.s * 0.9)); } t.plan = p; t.grown = dist > this.R.far + TILE * 0.3;
  }
  /** Turn the plan into numbers for the graphics card. */
  private pack(t: TileT, p: Plan) {
    const by = new Map<Key, Plant[]>(); for (const q of p.plants) { const l = by.get(q.k); if (l) l.push(q); else by.set(q.k, [q]); }
    for (const [k, l] of by) { const m = new Float32Array(l.length * 16), c = new Float32Array(l.length * 3); l.forEach((q, i) => { let ax = Math.cos(q.yaw), az = Math.sin(q.yaw); const { nx, ny, nz, s } = q; /* x axis = up x heading, z axis = x axis x up */ let xx = ny * az, xy = nz * ax - nx * az, xz = -ny * ax; const e = Math.hypot(xx, xy, xz) || 1; xx /= e; xy /= e; xz /= e; ax = xy * nz - xz * ny; const ay = xz * nx - xx * nz; az = xx * ny - xy * nx; m.set([xx * s, xy * s, xz * s, 0, nx * s, ny * s, nz * s, 0, ax * s, ay * s, az * s, 0, q.x, q.y, q.z, 1], i * 16); c.set([q.row * 8 + q.shift + q.rnd, 1, 1], i * 3); }); t.packs.push({ k, m, c, n: l.length }); }
    const turn = (k: Key, l: { x: number; y: number; z: number; yaw: number; s: number; rnd: number; h?: number }[]) => { if (!l.length) return; const m = new Float32Array(l.length * 16), c = new Float32Array(l.length * 3); l.forEach((q, i) => { const a = Math.cos(q.yaw) * q.s, b = Math.sin(q.yaw) * q.s; m.set([a, 0, -b, 0, 0, q.s, 0, 0, b, 0, a, 0, q.x, q.y, q.z, 1], i * 16); c.set([q.rnd * 0.98, q.h ?? 1, 1], i * 3); }); t.packs.push({ k, m, c, n: l.length }); };
    for (const k of ROCKS) turn(k, p.rocks.filter((q) => q.k === k)); turn('grass', p.grass as Weed[]); turn('kelp', p.kelp);
  }
  /** The detailed sheet of sand and reef rock. It follows the ground exactly, a little above it, so the two never flicker. */
  private *floor(t: TileT): Generator<void, void> {
    const N = this.R.cells, W = N + 1, c = TILE / N, S = W + 2, Y = new Float32Array(S * S), G = new Float32Array(S * S), B = new Float32Array(S * S);
    for (let j = 0; j < S; j++) { for (let i = 0; i < S; i++) { const x = t.x + (i - 1) * c, z = t.z + (j - 1) * c, y = ground(x, z), g = garden(x, z, y), o = j * S + i; B[o] = y; G[o] = g; Y[o] = y + rise(x, z, y, g); } if (j % 6 === 5) yield; }
    const pos = new Float32Array(W * W * 3), nor = new Int8Array(W * W * 4), col = new Uint8Array(W * W * 4), aux = new Uint8Array(W * W * 4), ix: number[] = [], v = new THREE.Vector3();
    for (let j = 0; j < W; j++) { for (let i = 0; i < W; i++) {
      const o = j * W + i, q = (j + 1) * S + i + 1, x = t.x + i * c, z = t.z + j * c, y = Y[q], g = G[q]; pos[o * 3] = i * c; pos[o * 3 + 1] = y; pos[o * 3 + 2] = j * c; v.set(Y[q - 1] - Y[q + 1], 2 * c, Y[q - S] - Y[q + S]).normalize(); nor[o * 4] = v.x * 127; nor[o * 4 + 1] = v.y * 127; nor[o * 4 + 2] = v.z * 127;
      const hollow = (Y[q - 1] + Y[q + 1] + Y[q - S] + Y[q + S]) / 4 - y; sandCol(x, z, B[q], 1 - Math.max(-0.1, Math.min(0.3, hollow * 1.6)), col, o * 4); const edge = noise2(x * 0.5, z * 0.5, 71);
      aux[o * 4 + 1] = Math.min(255, smooth(0.08, 0.62, g) * 255); aux[o * 4 + 2] = g > 0.3 ? 0 : meadow(x, z, B[q]) * (1 - g) * 235; aux[o * 4 + 3] = Math.min(255, (smooth(0.02, 0.2, g) * 0.75 * (0.5 + edge) + Math.max(0, fbm(x * 0.09, z * 0.09, 2, 72) - 0.62) * 2.2) * 255);
      if (i < N && j < N) { const e = Y[q] - B[q], f = Y[q + 1] - B[q + 1], h = Y[q + S] - B[q + S], k = Y[q + S + 1] - B[q + S + 1]; if (e > 0 || f > 0 || h > 0 || k > 0) ix.push(o, o + W, o + 1, o + 1, o + W, o + W + 1); }
    } if (j % 12 === 11) yield; }
    if (!ix.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); geo.setAttribute('aux', new THREE.BufferAttribute(aux, 4, true)); geo.setIndex(ix); geo.computeBoundingSphere();
    t.floor = new THREE.Mesh(geo, reefMats().floor); t.floor.position.set(t.x, 0, t.z); t.floor.updateMatrix(); t.floor.matrixAutoUpdate = false; t.floor.visible = false; this.group.add(t.floor);
  }

  // ---------------------------------------------------------------- what to draw
  /** Copy what can be seen into the draw lists. Runs when the camera has moved or turned a little, not every frame. */
  private gather(c: Ctx, reach: number, under: boolean) {
    const { cam } = c, R = this.R, P = this.pl; for (const b of this.batch.values()) { b.n = 0; if (b.shade) b.shade.n = 0; } reefSolids.length = 0;
    // four planes of the view, slightly widened
    { const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), f = [-sy * cp, sp, -cy * cp], r = [cy, 0, -sy], u = [sy * sp, cp, cy * sp], h = c.fov / 2, v = Math.atan(Math.tan(h) * (innerHeight / innerWidth)); const set = (q: THREE.Vector3, a: number[], k: number, an: number) => q.set(a[0] * k * Math.cos(an) + f[0] * Math.sin(an), a[1] * k * Math.cos(an) + f[1] * Math.sin(an), a[2] * k * Math.cos(an) + f[2] * Math.sin(an)); set(P[0], r, 1, h); set(P[1], r, -1, h); set(P[2], u, 1, v); set(P[3], u, -1, v); }
    const sees = (x: number, y: number, z: number, m: number) => { for (let i = 0; i < 4; i++) if (x * P[i].x + y * P[i].y + z * P[i].z < -m) return false; return true; };
    // from above the near models are kept for the last few metres
    const near = under ? R.near * (R.near > 0 ? this.crowd : 1) : Math.min(R.near, 12), small = under ? R.small * lerp(1, this.crowd, 0.6) : Math.min(R.small, 13), dens = R.dens; reefU.uReef.value.set(near, small, reach || R.far, R.fade); const vents: { x: number; y: number; z: number; d: number }[] = [], shade = under && this.tier > 0;
    for (const t of this.tiles.values()) {
      if (under) for (const q of t.solid) if ((q.x - cam.x) ** 2 + (q.z - cam.z) ** 2 < 260) reefSolids.push(q);
      const dx = t.x + TILE / 2 - cam.x, dz = t.z + TILE / 2 - cam.z, d = Math.hypot(dx, dz), on = reach > 0 && d < reach + TILE * 0.72 && (under || t.y1 > -13) && sees(dx, (t.y0 + t.y1) / 2 - cam.y, dz, TILE * 0.72 + (t.y1 - t.y0) / 2 + 3); if (t.floor) t.floor.visible = on; if (!on || !t.plan) continue; const plant = t.grown ? 1 : smooth(0.3, 1, t.age), stone = t.grown ? 1 : smooth(0, 0.35, t.age); // first the rock, then what grows on it
      for (const p of t.packs) {
        const weed = p.k === 'grass' || p.k === 'kelp', far: [Stand, number, number] | undefined = p.k === 'kelp' ? ['fKelp', 1, 0] : FAR[p.k as Species], A = this.batch.get(p.k), F = far ? this.batch.get(far[0]) : undefined; if (!A) continue; const tall = p.k === 'kelp' ? 8 : 2.6, rock = A.cap === 70, g = rock ? stone : plant, lim = rock ? reach : p.k === 'grass' ? small * 1.3 : p.k === 'starry' || p.k === 'shelly' ? small * 0.62 : far ? near : small, l2 = (lim + 0.7) ** 2, n0 = (near - R.fade - 0.7) ** 2, skip = !far && !weed && !rock && this.tier === 0 && p.k !== 'clam' && p.k !== 'plume' && p.k !== 'leather';
        if (skip) continue; for (let i = 0; i < p.n; i++) {
          const o = i * 16, x = p.m[o + 12] - cam.x, y = p.m[o + 13] - cam.y, z = p.m[o + 14] - cam.z, q = x * x + y * y + z * z, code = p.c[i * 3], rnd = code - Math.floor(code); if (!rock && rnd > dens) continue; if (q > (reach + 0.7) ** 2) continue; if (!sees(x, y + (p.k === 'kelp' ? 4 : 0), z, tall + (rock ? 2.5 : 0))) continue;
          if (lim > 0 && q < l2 && A.n < A.cap) { const k = A.n++; for (let e = 0; e < 16; e++) A.m[k * 16 + e] = p.m[o + e]; A.c[k * 3] = code; A.c[k * 3 + 1] = p.c[i * 3 + 1]; A.c[k * 3 + 2] = g; }
          if (!F || !far) continue; const put = (B: Batch, s: number) => { const k = B.n++; for (let e = 0; e < 12; e++) B.m[k * 16 + e] = p.m[o + e] * s; for (let e = 12; e < 16; e++) B.m[k * 16 + e] = p.m[o + e]; let cd = code; if (far[2]) { const row = Math.floor(code / 8), sh = Math.floor(code) - row * 8; cd = row * 8 + ((sh + far[2]) % 5) + rnd; } B.c[k * 3] = cd; B.c[k * 3 + 1] = p.c[i * 3 + 1]; B.c[k * 3 + 2] = g; };
          if ((near < 0 || q > n0) && q < (reach * (0.6 + 0.4 * rnd)) ** 2 && F.n < F.cap) put(F, far[1]);
          if (shade && (q < l2 || weed) && F.shade!.n < F.shade!.cap) put(F.shade!, weed ? 1 : far[1] * 0.95);
        }
      }
      if (under) for (const v of t.plan.vents) { const q = (v.x - cam.x) ** 2 + (v.z - cam.z) ** 2; if (q < 26 * 26) vents.push({ ...v, d: q }); }
    }
    const send = (b: Batch) => { const m = b.mesh; m.count = b.n; m.visible = b.n > 0; if (!b.n) return; for (const [A, k] of [[m.instanceMatrix, 16], [m.instanceColor!, 3]] as const) { A.clearUpdateRanges(); A.addUpdateRange(0, b.n * k); A.needsUpdate = true; } };
    for (const [k, b] of this.batch) { send(b); b.mesh.castShadow = under && this.casts(k); if (!b.mesh.castShadow) b.mesh.layers.disable(1); /* the shadow pass draws everything on layer 1 */ if (b.shade) send(b.shade); }
    if (under) { diveSolids(cam.x, cam.z, reefSolids); deepSolids(cam.x, cam.z, reefSolids); for (const v of diveVents(cam.x, cam.z)) vents.push(v); vents.sort((a, b) => a.d - b.d); this.light.setVents(vents); }
  }
}
/** Colour of the sand: warm by the shore like the beach above it, pale and clean further down. */
function sandCol(x: number, z: number, y: number, k: number, out: Uint8Array, o: number) {
  const s = islandAt(x, z, -1), w = s?.pal.sandWet ?? 0xcfc09a, t = smooth(-1.2, -4.5, y), d = smooth(-9, -24, y), n = 0.94 + 0.12 * noise2(x * 0.05, z * 0.05, 19), q = k * n; const C = [[16, 240, 186], [8, 226, 186], [0, 200, 176]];
  for (let i = 0; i < 3; i++) { const [b, clean, deep] = C[i]; out[o + i] = Math.max(0, Math.min(255, lerp(lerp((w >> b) & 255, clean, t), deep, d) * q)); } out[o + 3] = 0;
}

/** The open sea floor in the distance, built lazily in big tiles while the camera is under water. */
export class SeabedView {
  group = new THREE.Group(); private tiles = new Map<number, THREE.Mesh>(); private T = 96; private N = 20;
  update(x: number, z: number, on: boolean) {
    this.group.visible = on; if (!on) return; const T = this.T, a = Math.floor(x / T), b = Math.floor(z / T); let made = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (a + i + 500) * 1000 + b + j + 500; if (!this.tiles.has(k) && made < 1) { const m = this.make((a + i) * T, (b + j) * T); this.tiles.set(k, m); this.group.add(m); made++; } }
    for (const [k, m] of this.tiles) { const far = Math.hypot(m.position.x + T / 2 - x, m.position.z + T / 2 - z); if (far > T * 3.2) { this.group.remove(m); m.geometry.dispose(); this.tiles.delete(k); } }
  }
  private make(x0: number, z0: number) {
    const { T, N } = this, W = N + 1, c = T / N, pos = new Float32Array(W * W * 3), nor = new Float32Array(W * W * 3), col = new Uint8Array(W * W * 4), aux = new Uint8Array(W * W * 4), ix: number[] = [], v = new THREE.Vector3();
    const H = (x: number, z: number) => { const y = seabed(x, z); return islandAt(x, z, -3) ? y - 1.2 : y; };
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = x0 + i * c, z = z0 + j * c, o = j * W + i, y = H(x, z); pos.set([i * c, y, j * c], o * 3); v.set(H(x - 2, z) - H(x + 2, z), 4, H(x, z - 2) - H(x, z + 2)).normalize(); nor.set([v.x, v.y, v.z], o * 3); sandCol(x, z, y, 1, col, o * 4); aux[o * 4 + 1] = smooth(0.08, 0.62, garden(x, z, y)) * 255; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * W + i; ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(aux, 4, true)); g.setIndex(ix); g.computeBoundingSphere(); const m = new THREE.Mesh(g, reefMats().coarse); m.position.set(x0, 0, z0); return m;
  }
}
