import * as THREE from 'three';
import { islands } from '../../world/world';
import type { Ctx, Scenery } from '../ctx';
import { BLOSSOM_ART } from './blossom';
import { FIRE_ART } from './fire';
import { GREEN_ART } from './green';
import { IsleArt, Kit } from './kit';
import { NINTH_ART } from './ninth';
import { SHALLOWS_ART } from './shallows';
import { STONE_ART } from './stone';

const ART: Record<string, IsleArt> = {};
interface Shown { far: Kit | null; near: Kit | null; work: Generator<unknown, void> | null; live: ((c: Ctx) => void) | null; ready: boolean; }
const drop = (k: Kit) => { k.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !m.geometry.userData.shared) m.geometry.dispose(); }); k.group.removeFromParent(); };
/** The places that make each island itself: built when you come near, put away when you leave. */
export class Isles implements Scenery {
  group = new THREE.Group(); private at = islands.map((): Shown => ({ far: null, near: null, work: null, live: null, ready: false })); private tier = 2;
  constructor() { Object.assign(ART, GREEN_ART, BLOSSOM_ART, FIRE_ART, SHALLOWS_ART, STONE_ART, NINTH_ART); }
  setTier(t: number) { if (t === this.tier) return; this.tier = t; for (const s of this.at) { if (s.far) drop(s.far); if (s.near) drop(s.near); Object.assign(s, { far: null, near: null, work: null, live: null, ready: false }); } }
  update(c: Ctx) {
    let busy = false; for (let k = 0; k < islands.length; k++) {
      const i = islands[k], art = ART[i.name], s = this.at[k]; if (!art) continue; const d = Math.hypot(i.x - c.cam.x, i.z - c.cam.z) - i.r, farD = this.tier ? 900 : 480, nearD = this.tier ? 130 : 70;
      const showFar = d < farD && !(c.under && d > 60); if (showFar && !s.far && art.far && !busy) { s.far = new Kit(i, this.tier); art.far(s.far); this.group.add(s.far.group); busy = true; } if (s.far) s.far.group.visible = showFar;
      if (d < nearD && !s.near && art.near && !busy) { s.near = new Kit(i, this.tier); const w = art.near(s.near); s.work = w ?? null; this.group.add(s.near.group); busy = true; if (!w) this.done(s, art); }
      else if (s.work && !busy) { const t0 = performance.now(); busy = true; while (s.work && performance.now() - t0 < 4) if (s.work.next().done) { s.work = null; this.done(s, art); } }
      if (d > nearD + 90 && s.near) { drop(s.near); Object.assign(s, { near: null, work: null, live: null, ready: false }); } if (s.near) { s.near.group.visible = d < nearD; if (s.near.group.visible) s.live?.(c); }
    }
  }
  /** Finish everything at once (pictures, loading behind a black screen). */
  rush(c: Ctx) { for (let n = 0; n < 2000; n++) { this.update(c); if (!this.at.some((s) => s.work)) break; } }
  private done(s: Shown, art: IsleArt) { s.ready = true; s.live = art.live?.(s.near!) ?? null; }
}
