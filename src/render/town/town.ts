import * as THREE from 'three';
import { hyp, TAU } from '../../core/math';
import { Island, islands } from '../../world/world';
import { waveHeight } from '../../world/waves';
import type { Decor } from '../../world/village';
import type { Ctx, Scenery } from '../ctx';
import type { Tier } from '../quality';
import { Lamp, LAYER, Layer, Mesher } from './mesher';
import { TownMats, townMats } from './mats';
import { hearthMesh } from './hearth';
import { house } from './house';
import { dinghy, furnish, middle } from './square';
import { pier } from './pier';

/** One block of a place: a few meshes, one per layer, that are culled together. */
interface Block { m: Mesher | null; group: THREE.Group; mesh: Partial<Record<Layer, THREE.Mesh>>; x: number; z: number; r: number; fire: THREE.Mesh | null; }
/** A place that is built in one go: a village, a fort, or the landmarks of an island. */
interface Place { isl: Island; x: number; z: number; r: number; /** seen from this far beyond its edge; 0 = the usual distance of the quality level */ far: number; jobs: ((b: Block[]) => void)[]; blocks: Block[]; boats: { o: THREE.Mesh; d: Decor }[]; done: boolean; }

/** Everything people built, on every island. Geometry is made when it is first needed, a few milliseconds per frame. */
export class Town implements Scenery {
  group = new THREE.Group(); private places: Place[] = []; private T!: Tier; private tier = 2; private mats: TownMats = townMats();
  constructor() {
    for (const i of islands) if (i.type === 'haven') this.haven(i);
    for (const p of this.places) if (p.isl.id === 0) while (!p.done) this.work(p); // the harbour where everyone starts
  }
  private place(isl: Island, x: number, z: number, r: number, far: number, n: number, jobs: Place['jobs']) { const p: Place = { isl, x, z, r, far, blocks: Array.from({ length: n }, (_, k) => ({ m: new Mesher(isl.id * 31 + k * 7 + 3), group: new THREE.Group(), mesh: {}, x, z, r, fire: null })), boats: [], done: false, jobs: [] }; p.jobs = [...jobs, () => { const all: Lamp[] = p.blocks.flatMap((b) => b.m!.lamps); p.jobs = p.blocks.map((b) => () => this.finish(p, b, all)); }]; this.places.push(p); return p; }
  /** A village in five blocks: its middle, three quarters with two houses each, and the pier. */
  private haven(i: Island) {
    const P = i.plaza, H = i.buildings.filter((b) => b.kind !== 'dock'), pierKinds = new Set(['pierlamp', 'dbarrel', 'dcrate', 'dpots', 'coil', 'crane', 'cargo', 'netpile', 'pbench', 'dinghy']);
    const parts: Decor[][] = [[], [], []]; for (const d of i.decor) if (d.k !== 'heart' && !pierKinds.has(d.k)) { let best = 0, b = 1e9; H.forEach((h, k) => { const q = hyp(h.x - d.x, h.z - d.z); if (q < b) { b = q; best = k; } }); parts[best >> 1].push(d); }
    const p = this.place(i, P.x, P.z, 42, 0, 5, [(b) => middle(b[0].m!, i), ...H.map((h, k) => (b: Block[]) => house(b[1 + (k >> 1)].m!, h, i.id % 3)), ...parts.map((l, k) => (b: Block[]) => furnish(b[1 + k].m!, i, l)), (b) => pier(b[4].m!, i)]);
    for (const d of i.decor) if (d.k === 'dinghy') p.jobs.splice(-1, 0, () => { const m = new Mesher(d.v + 5); dinghy(m, d.v); const o = new THREE.Mesh(m.geo('furn')!, this.mats.solid); o.castShadow = true; p.boats.push({ o, d }); this.group.add(o); });
  }
  private work(p: Place) { const j = p.jobs.shift(); if (j) j(p.blocks); if (!p.jobs.length) p.done = true; }
  private finish(p: Place, b: Block, lamps: Lamp[]) {
    const m = b.m!.bake(lamps), M = this.mats, box = new THREE.Box3(), c = new THREE.Vector3(); b.m = null;
    for (const l of Object.keys(LAYER) as Layer[]) {
      const g = m.geo(l); if (!g) continue; g.computeBoundingBox(); box.union(g.boundingBox!); const o = new THREE.Mesh(g, l === 'cloth' ? M.cloth : l === 'water' ? M.water : l === 'fine' ? M.fine : l === 'shell' ? M.solid : M.furn); o.matrixAutoUpdate = false; o.castShadow = l === 'shell' || l === 'furn' || l === 'cloth'; b.mesh[l] = o; b.group.add(o);
    }
    box.getCenter(c); b.x = c.x; b.z = c.z; b.r = hyp(box.max.x - c.x, box.max.z - c.z); b.fire = hearthMesh(m.hearths, false); if (b.fire) b.group.add(b.fire); this.group.add(b.group);
  }
  setTier(tier: number, T: Tier) {
    this.T = T; this.tier = tier; const M = this.mats, F = [[46, 60], [80, 105], [140, 180], [220, 260]][tier], f = [[0, 1], [22, 30], [34, 46], [70, 90]][tier]; M.furnFade.value.set(F[0], F[1]); M.fineFade.value.set(f[0], f[1]);
  }
  update(c: Ctx) {
    const M = this.mats; let time = 3; // milliseconds of building work allowed in this frame
    for (const p of this.places) {
      const d = hyp(p.x - c.cam.x, p.z - c.cam.z) - p.r, lim = c.under ? 90 : Math.max(p.far, this.T.structD);
      if (!p.done) { if (d < lim + 200) { const t0 = performance.now(); while (!p.done && time > 0) { this.work(p); time -= performance.now() - t0; } } if (!p.done) continue; }
      for (const b of p.blocks) {
        const e = hyp(b.x - c.cam.x, b.z - c.cam.z) - b.r, s = b.mesh; b.group.visible = e < lim; if (!b.group.visible) continue;
        for (const l of ['furn', 'trim', 'pave', 'fine', 'water'] as const) { const o = s[l]; if (!o) continue; const fade = l === 'fine' ? M.fineFade.value : M.furnFade.value; o.visible = e < fade.y && !(l === 'fine' && this.tier === 0) && !(l === 'pave' && c.under); if (l !== 'water') o.material = e + b.r * 2 < fade.x ? M.solid : l === 'fine' ? M.fine : M.furn; }
        if (b.fire) b.fire.visible = !c.under && e < 330;
      }
      for (const { o, d: q } of p.boats) { // tied to the pier, riding the same waves as everything else
        o.visible = hyp(q.x - c.cam.x, q.z - c.cam.z) < 200; if (!o.visible) continue; const s = Math.sin(q.yaw), k = Math.cos(q.yaw), a = waveHeight(q.x, q.z, c.t), bow = waveHeight(q.x - s * 1.1, q.z - k * 1.1, c.t), side = waveHeight(q.x + k * 0.5, q.z - s * 0.5, c.t);
        o.position.set(q.x, a * 0.9 + 0.06 + Math.sin(c.t * 0.9 + q.x) * 0.02, q.z); o.rotation.set(Math.atan2(bow - a, 1.1) * 0.7 + Math.sin(c.t * 0.8 + q.z) * 0.015, q.yaw + Math.sin(c.t * 0.31 + q.x) * 0.05, Math.atan2(side - a, 0.5) * 0.45 + Math.sin(c.t * 1.1 + q.x) * 0.03, 'YXZ');
      }
    }
    void TAU;
  }
}
