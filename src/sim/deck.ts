import type { ShipSpec } from '../world/shipspec';
/** A piece of a way. aboard: on the ship, in her own measure. */
export interface Leg { x: number; y: number; z: number; aboard: boolean; k: 'walk' | 'hop' | 'swim'; }
/** From one place on a ship to another: down the steps of the quarterdeck, along the free side, down the hatch. */
export function wayOn(sp: ShipSpec, d: { x: number; y: number; z: number }, x: number, y: number, z: number): Leg[] {
    const L: Leg[] = [], lv = (v: number) => (v > (sp.qdY + sp.deckY) / 2 ? 2 : v > (sp.deckY + sp.holdY) / 2 ? 1 : 0); let at = lv(d.y); const to = lv(y), a = (Math.abs(x) > 0.3 ? x : d.x) < 0 ? -1 : 1, qs = Math.ceil((sp.qdY - sp.deckY) / 0.34), add = (px: number, py: number, pz: number) => L.push({ x: px, y: py, z: pz, aboard: true, k: 'walk' });
    const top = () => add(a * 1.9, sp.qdY, sp.zq + 0.5), foot = () => add(a * 1.9, sp.deckY, sp.zq - 0.34 * (qs - 1) - 0.3), hatch = () => add(0, sp.deckY, sp.hatch.z1 + 0.25), hold = () => add(0, sp.holdY, sp.hatch.z0 - 0.35);
    if (at === 2 && to < 2) { top(); foot(); at = 1; } else if (at === 0 && to > 0) { add(a * 1.25, sp.holdY, sp.hatch.z0 - 0.35); hold(); hatch(); at = 1; }
    if (at === 1 && to === 2) { add(a * 1.3, sp.deckY, sp.zq - 1.6); foot(); top(); } else if (at === 1 && to === 0) { add(a * 1.3, sp.deckY, sp.hatch.z1 + 0.25); hatch(); hold(); }
    if (to < 2) { const px = L.length ? L[L.length - 1].z : d.z, py = to ? sp.deckY : sp.holdY; if (Math.abs(px - z) > 1.2) { add(a * 1.3, py, px); add(a * 1.3, py, z); } } add(x, y, z); return L;
}
