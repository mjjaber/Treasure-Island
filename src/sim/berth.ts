/** The harbour brings the ship round, or fits out another one. What becomes of the things aboard. */
import { hyp } from '../core/math';
import { type Island, nearestIsland } from '../world/world';
import type { Sim } from './sim';
import { type ShipS, spec } from './types';

/** From further off than this only the ship comes: a hold full of treasure has to be sailed home. Nothing comes along from a ship that is going down. */
export const inReach = (s: { x: number; z: number; sink?: number }, h: Island) => !s.sink && hyp(s.x - h.dock.x - h.dock.dx * h.dock.len, s.z - h.dock.z - h.dock.dz * h.dock.len) < 300;
/** Ask before the old ship is gone. The answer stows everything on the new one, or leaves it afloat on air bags and says where. */
export function restow(S: Sim, old: ShipS | undefined, h: Island): (s: ShipS) => void {
  if (!old) return () => {}; const near = inReach(old, h), L = S.items.filter((i) => i.space === old.id && !i.holder).map((i) => ({ i, x: i.x, y: i.y, z: i.z }));
  return (s) => {
    // supplies were paid for, so they move house: fitting out the other ship and then this one again must not fill the hold for nothing. What goes down is lost
    if (!old.sink) for (const k of ['balls', 'planks', 'food'] as const) s[k] = old[k]; if (!L.length) return;
    if (!near) { for (const { i } of L) i.bag = true; S.ev('toast', 0, `${old.sink ? 'The old ship was going down. Her treasure' : 'Too far for the treasure to come along. It'} floats on air bags near ${nearestIsland(old.x, old.z).name}.`); return; }
    const a = spec(old), b = spec(s); for (const { i, x, y, z } of L) S.dropAt(i, x * (b.B / a.B), s.kind === old.kind ? y : (y < a.deckY - 0.4 ? b.holdY : y > a.qdY - 0.1 ? b.qdY : b.deckY) + 0.3, z * (b.L / a.L), s.id);
  };
}
