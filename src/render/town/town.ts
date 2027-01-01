import * as THREE from 'three';
import { hyp } from '../../core/math';
import { Island, islands } from '../../world/world';
import { waveHeight } from '../../world/waves';
import type { Decor } from '../../world/village';
import type { Ctx, Scenery } from '../ctx';
import type { Tier } from '../quality';
import { Lamp, LAYER, Layer, Mesher, type Steps } from './mesher';
import { near } from '../life/rig';
import { G } from '../materials';
import { TownMats, townMats } from './mats';
import { hearthMesh } from './hearth';
import { house } from './house';
import { dinghy, furnish, middle } from './square';
import { pier } from './pier';
import { fortJobs } from './fort';
import { landmark, stash } from './landmarks';
import { millSails, MILL_AXLE } from './towers';
import { lightBeam } from './beam';

/** One block of a place: a few meshes, one per layer, that are culled together. */
interface Block { m: Mesher | null; group: THREE.Group; mesh: Partial<Record<Layer, THREE.Mesh>>; x: number; z: number; r: number; fire: THREE.Mesh | null; /** has been drawn before */ sent: boolean; /** stand-ins that throw the shadows */ cast: THREE.Mesh[]; /** small goods in handfuls, each with its own place, so that only the nearest are drawn */ bits: THREE.Mesh[]; /** near and far version of walls and cloth */ lods: { o: THREE.Mesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry; /** farther still, without a graphics card */ dim: THREE.BufferGeometry }[]; /** where each handful starts in the index list */ cuts: number[]; }
/** A place that is built in one go: a village, a fort, or the landmarks of an island. */
interface Place { isl: Island; x: number; z: number; r: number; /** seen from this far beyond its edge; 0 = the usual distance of the quality level */ far: number; jobs: ((b: Block[]) => void | Steps)[]; /** the job that is half done */ now: Steps | null; blocks: Block[]; boats: { o: THREE.Mesh; d: Decor }[]; /** windmill sails, lighthouse beam, beacon of a fort */ live: { o: THREE.Object3D; far: number; move: (c: Ctx, o: THREE.Object3D) => boolean }[]; done: boolean; }

/** The same mesh without its narrow triangles (rounded edges, leaves, nails): for shadows, and for what is far away. Shares all corners. */
function thin(g: THREE.BufferGeometry, min: number) {
  const P = g.getAttribute('position').array, ix = g.index!.array as Uint16Array, out = new (ix.constructor as Uint16ArrayConstructor)(ix.length); let n = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], wx = ux - vx, wy = uy - vy, wz = uz - vz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z > min * min * Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz)) { out[n++] = ix[i]; out[n++] = ix[i + 1]; out[n++] = ix[i + 2]; }
  }
  const q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.getAttribute(k)); q.setIndex(new THREE.BufferAttribute(out.slice(0, n), 1)); q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere; return q;
}
/** Everything people built, on every island. Geometry is made when it is first needed, a few milliseconds per frame. */
export class Town implements Scenery {
  group = new THREE.Group(); private places: Place[] = []; private T!: Tier; private tier = 2; private mats: TownMats = townMats(); private fresh: Place | null = null; private lite = false;
  constructor(tier: number) { this.lite = tier === 0; this.plan(); }
  /** Which places there are. Nothing is built yet, apart from a first bit of the harbour where everyone starts. */
  private plan() {
    for (const i of islands) { if (i.type === 'haven') this.haven(i); else if (i.type === 'fort') this.fort(i); else if (i.landmarks.length || i.stashes.length) this.wild(i); }
    // what does not fit into this short time follows in the first frames
    const t0 = performance.now(), p = this.places.find((q) => q.isl.id === 0); while (p && !p.done && performance.now() - t0 < 35) this.work(p);
  }
  private place(isl: Island, x: number, z: number, r: number, far: number, n: number, jobs: Place['jobs']) { const p: Place = { isl, x, z, r, far, blocks: Array.from({ length: n }, (_, k) => ({ m: new Mesher(isl.id * 31 + k * 7 + 3, this.lite), group: new THREE.Group(), mesh: {}, x, z, r, fire: null, sent: false, cast: [], bits: [], lods: [], cuts: [0] })), boats: [], live: [], done: false, jobs: [], now: null }; p.jobs = [...jobs, () => { const all: Lamp[] = p.blocks.flatMap((b) => b.m!.lamps); p.jobs = p.blocks.map((b) => () => this.finish(b, all)); }]; this.places.push(p); return p; }
  /** A village in five blocks: its middle, three quarters with two houses each, and the pier. */
  private haven(i: Island) {
    const P = i.plaza, H = i.buildings.filter((b) => b.kind !== 'dock'), pierKinds = new Set(['pierlamp', 'dbarrel', 'dcrate', 'dpots', 'coil', 'crane', 'cargo', 'netpile', 'pbench', 'dinghy']);
    const parts: Decor[][] = [[], [], []]; for (const d of i.decor) if (d.k !== 'heart' && !pierKinds.has(d.k)) { let best = 0, b = 1e9; H.forEach((h, k) => { const q = hyp(h.x - d.x, h.z - d.z); if (q < b) { b = q; best = k; } }); parts[best >> 1].push(d); }
    const p = this.place(i, P.x, P.z, 42, 0, 5, [(b) => middle(b[0].m!, i), ...H.map((h, k) => (b: Block[]) => house(b[1 + (k >> 1)].m!, h, i.id % 3)), ...parts.map((l, k) => (b: Block[]) => furnish(b[1 + k].m!, i, l)), (b) => pier(b[4].m!, i)]);
    for (const d of i.decor) if (d.k === 'tower') p.jobs.splice(-1, 0, () => this.towerParts(p, d)); else if (d.k === 'dinghy') p.jobs.splice(-1, 0, () => { const m = new Mesher(d.v + 5, this.lite); dinghy(m, d.v); const o = new THREE.Mesh(m.geo('furn')!, this.mats.solid); o.castShadow = true; o.visible = false; p.boats.push({ o, d }); this.group.add(o); });
  }
  /** A fort in three blocks: gate side, the other walls, keep and yard. */
  private fort(i: Island) {
    const J = fortJobs(i), at = (k: number) => (k === 3 || k === 4 || k === 5 || k === 6 || k === 9 ? 0 : k < 9 ? 1 : 2), p = this.place(i, i.x, i.z, 34, 460, 3, [...J.map((f, k) => (b: Block[]) => f(b[at(k)].m!)), (b) => i.stashes.forEach((s, n) => stash(b[2].m!, s, n))]);
    p.jobs.splice(-1, 0, () => { const q = i.fortPoint(0, 8), o = hearthMesh([{ kind: 'ghost', x: q.x, y: 29.9, z: q.z, s: 3.6 }], false)!; this.group.add(o); p.live.push({ o, far: 900, move: (c) => c.env.fort === i.id && !c.env.vault }); });
  }
  /** Landmarks and hidden barrels of an island without people. */
  private wild(i: Island) { this.place(i, i.x, i.z, i.r, 0, 1, [...i.landmarks.map((l) => (b: Block[]) => landmark(b[0].m!, l, i)), (b) => i.stashes.forEach((s, n) => stash(b[0].m!, s, n))]); }
  private towerParts(p: Place, d: Decor) {
    if (d.v === 0) { const m = new Mesher(9, this.lite); millSails(m); const o = new THREE.Mesh(m.geo('furn')!, this.mats.solid), s = Math.sin(d.yaw), k = Math.cos(d.yaw); o.castShadow = true; o.position.set(d.x + MILL_AXLE[2] * s, d.y + MILL_AXLE[1], d.z + MILL_AXLE[2] * k); let a = 0.4; p.live.push({ o, far: 500, move: (c) => { a += c.dt * (0.16 + 0.22 * G.uWind.value.y); o.rotation.set(0, d.yaw, a, 'YXZ'); return !c.under; } }); this.group.add(o); }
    if (d.v === 2) { const o = lightBeam(); o.position.set(d.x, d.y + 11.5, d.z); p.live.push({ o, far: 900, move: (c) => { o.rotation.set(0, c.t * 0.32, 0); return c.night > 0.25 && !c.under; } }); this.group.add(o); }
  }
  /** One step of building work, a few milliseconds at most. */
  private work(p: Place) {
    if (!p.now) { const r = p.jobs.shift()?.(p.blocks); if (r) p.now = r; }
    if (p.now) { if (!p.now.next().done) return; p.now = null; }
    for (const b of p.blocks) if (b.m) { const n = b.m.bufs[LAYER.fine].ni; if (n - b.cuts[b.cuts.length - 1] > 3000) b.cuts.push(n); }
    p.done = !p.jobs.length;
  }
  private *finish(b: Block, lamps: Lamp[]): Steps {
    const m = b.m!; yield* m.bake(lamps); const M = this.mats, box = new THREE.Box3(), c = new THREE.Vector3(); b.m = null; b.group.visible = false;
    for (const l of Object.keys(LAYER) as Layer[]) {
      yield; const g = m.geo(l); if (!g) continue; yield; if (l === 'fine') { this.scatter(b, g); continue; } g.computeBoundingBox(); box.union(g.boundingBox!); const o = new THREE.Mesh(g, l === 'cloth' ? M.cloth : l === 'water' ? M.water : l === 'shell' ? M.solid : M.furn); o.matrixAutoUpdate = false; b.mesh[l] = o; b.group.add(o);
      yield; if (l === 'shell' || l === 'cloth' || (this.lite && (l === 'furn' || l === 'trim'))) b.lods.push({ o, near: g, far: thin(g, l === 'shell' ? 0.16 : this.lite && l !== 'cloth' ? 0.14 : 0.22), dim: this.lite ? thin(g, 0.36) : g });
      if (l === 'cloth') o.castShadow = true; else if (l === 'shell' || l === 'furn') { const s = new THREE.Mesh(thin(g, 0.05), M.solid); s.matrixAutoUpdate = false; s.castShadow = true; s.layers.set(1); b.cast.push(s); b.group.add(s); } // layer 1: only the sun sees it (post.ts)
    }
    box.getCenter(c); b.x = c.x; b.z = c.z; b.r = hyp(box.max.x - c.x, box.max.z - c.z); b.fire = hearthMesh(m.hearths, this.lite); if (b.fire) b.group.add(b.fire); this.group.add(b.group);
  }
  /** Cut the small goods of a block into the handfuls that were made together; they share their corners. */
  private scatter(b: Block, g: THREE.BufferGeometry) {
    const ix = g.index!.array as Uint16Array, P = g.getAttribute('position').array, C = b.cuts, end = ix.length; if (end - C[C.length - 1] > 0) C.push(end);
    for (let k = 0; k < C.length - 1; k++) {
      const q = new THREE.BufferGeometry(), B = new THREE.Box3(), v = new THREE.Vector3(), part = ix.slice(C[k], C[k + 1]); for (const n of ['position', 'normal', 'color', 'uv', 'lay', 'ext']) q.setAttribute(n, g.getAttribute(n)); q.setIndex(new THREE.BufferAttribute(part, 1)); for (let i = 0; i < part.length; i++) B.expandByPoint(v.fromArray(P, part[i] * 3)); q.boundingBox = B; q.boundingSphere = B.getBoundingSphere(new THREE.Sphere());
      const o = new THREE.Mesh(q, this.mats.fine); o.matrixAutoUpdate = false; b.bits.push(o); b.group.add(o);
    }
  }
  setTier(tier: number, T: Tier) {
    if (this.lite !== (tier === 0)) { // plain and full versions are different meshes: build again
      this.lite = tier === 0; this.fresh = null; this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); this.group.clear(); this.places = []; this.plan(); }
    this.T = T; this.tier = tier; const M = this.mats, F = [[34, 46], [80, 105], [140, 180], [220, 260]][tier], f = [[0, 1], [14, 20], [18, 25], [44, 58]][tier]; M.furnFade.value.set(F[0], F[1]); M.fineFade.value.set(f[0], f[1]);
  }
  update(c: Ctx) {
    const M = this.mats; let sent = false, time = 3; // milliseconds of building work allowed in this frame
    if (this.fresh && (M.born.value += Math.min(c.dt, 0.05) * 1.3) >= 1) this.fresh = null;
    for (const p of this.places) {
      const d = hyp(p.x - c.cam.x, p.z - c.cam.z) - p.r, lim = c.under ? 90 : Math.max(p.far, this.T.structD);
      if (!p.done) { if (d < lim + 200) { const t0 = performance.now(), ms = d < 150 ? 9 : time; while (!p.done && performance.now() - t0 < ms) this.work(p); time -= performance.now() - t0; if (time < 0) time = 0; } if (!p.done) continue; if (d < lim) { this.fresh = p; M.born.value = 0; } }
      const young = this.fresh === p;
      for (const b of p.blocks) {
        const e = hyp(b.x - c.cam.x, b.z - c.cam.z) - b.r, s = b.mesh; b.group.visible = e < lim && (b.sent || !sent); if (!b.group.visible) continue; if (!b.sent) b.sent = sent = true; // new meshes go to the graphics card one block per frame
        b.group.scale.y = c.under ? 1 : Math.max(0.02, near(e, lim, 50)); // at the edge of view houses sink into their island instead of vanishing
        for (const o of b.bits) { const q = o.geometry.boundingSphere!, k = hyp(q.center.x - c.cam.x, q.center.z - c.cam.z) - q.radius; o.visible = this.tier > 0 && !young && k < M.fineFade.value.y; o.material = k + q.radius * 2 < M.fineFade.value.x ? M.solid : M.fine; }
        if (s.shell) s.shell.material = young ? M.bornSolid : M.solid; if (s.cloth) s.cloth.material = young ? M.bornCloth : M.cloth;
        for (const q of b.lods) q.o.geometry = this.lite ? (e > 22 ? q.dim : e > 7 ? q.far : q.near) : e > 190 ? q.far : q.near; // without a graphics card a picture is a few hundred dots wide: narrow things would not be seen anyway
        for (const q of b.cast) q.visible = e < 90;
        for (const l of ['furn', 'trim', 'pave', 'water'] as const) { const o = s[l]; if (!o) continue; const fade = M.furnFade.value; o.visible = e < fade.y && !(l === 'pave' && c.under); if (l !== 'water') o.material = young ? M.bornSolid : e + b.r * 2 < fade.x ? M.solid : M.furn; }
        if (b.fire) b.fire.visible = !c.under && e < 330;
      }
      for (const l of p.live) l.o.visible = d < l.far && l.move(c, l.o);
      for (const { o, d: q } of p.boats) { // tied to the pier, riding the same waves as everything else
        o.visible = hyp(q.x - c.cam.x, q.z - c.cam.z) < 200; if (!o.visible) continue; const s = Math.sin(q.yaw), k = Math.cos(q.yaw), a = waveHeight(q.x, q.z, c.t), bow = waveHeight(q.x - s * 1.1, q.z - k * 1.1, c.t), side = waveHeight(q.x + k * 0.5, q.z - s * 0.5, c.t);
        o.position.set(q.x, a * 0.9 + 0.06 + Math.sin(c.t * 0.9 + q.x) * 0.02, q.z); o.rotation.set(Math.atan2(bow - a, 1.1) * 0.7 + Math.sin(c.t * 0.8 + q.z) * 0.015, q.yaw + Math.sin(c.t * 0.31 + q.x) * 0.05, Math.atan2(side - a, 0.5) * 0.45 + Math.sin(c.t * 1.1 + q.x) * 0.03, 'YXZ');
      }
    }
  }
}
