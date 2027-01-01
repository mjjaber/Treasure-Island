import * as THREE from 'three';
import { AB, B, FORE, HK, UPPER } from '../bones';
import { smooth } from '../../core/math';
import type { Look } from '../sailor';
import { assemble, levelOf, PLAIN, Recipe } from './assemble';
import { buildOf, setsFor, wornBy } from './outfits';
import { part, ready, want } from './pages';
import { bodyDyes } from './wardrobe';

/**
 * Your own two arms in first person, from the same sculpts as everybody else's: hands with their rings, and the sleeves
 * of the chosen outfit. They use the finest mesh of each part and another skeleton (AB in bones.ts) in which every finger
 * bends, and are moved to where src/player/hands.ts expects them: wrist at the origin, a little larger than life.
 */
const SEEN = /^(hand|trinkets|frill|sleeve\..*)$/, WRIST = [0.195, 0.878, 0.012];
/** Bones of the body that an arm part may hang on, and what they are here. */
const MINE: Record<number, number> = { [B.chest]: AB.upper, [B.uarmL]: AB.upper, [B.uarmR]: AB.upper, [B.farmL]: AB.fore, [B.farmR]: AB.fore, [B.twistL]: AB.fore, [B.twistR]: AB.fore, [B.handL]: AB.hand, [B.handR]: AB.hand, [B.fingL]: AB.fing, [B.fingR]: AB.fing };

const recipeOf = (l: Look): Recipe => { const parts = wornBy(l).filter((p) => SEEN.test(p)); return { sets: setsFor(parts), parts, dyes: bodyDyes(l), shape: { ...PLAIN, ...buildOf(l), tall: 0 }, mood: 0 }; };
/** True once the arms of this look can be made. Asks for what is missing. */
export function armsReady(l: Look) { let all = true; for (const s of setsFor(wornBy(l))) if (!ready(s)) { want(s); all = false; } return all; }
/** The arms and their colours. `fine`: for everything but the lowest quality level. */
export function ownArms(l: Look, fine: boolean): { g: THREE.BufferGeometry; dyes: Recipe['dyes'] } | null {
  const r = recipeOf(l), level = fine ? 3 : 0, g = assemble(r, level); if (!g) return null; const P = g.attributes.position as THREE.BufferAttribute, K = g.attributes.skin as THREE.BufferAttribute, p = P.array as Float32Array, k = K.array as Uint8Array; let v = 0;
  for (const name of r.parts) { const d = part(name)!.d, n = d.verts[levelOf(d, level)]!; for (const m of d.mirror ? [1, -1] : [1]) for (let i = 0; i < n; i++, v++) {
    const s = d.pos[i * 3] * m < 0 ? -1 : 1, b = s > 0 ? AB.n : 0; let y = (p[v * 3 + 1] - WRIST[1]) * HK; const far = FORE + UPPER * 0.72; if (y > far) y = far + (y - far) * 5; // the shoulder end is drawn out of the picture
    const thin = HK * (1 - 0.2 * smooth(0.02, 0.2, y)); // so close to the eye a wide sleeve would hide what the hand does
    p[v * 3] = (p[v * 3] - s * WRIST[0]) * thin; p[v * 3 + 1] = y; p[v * 3 + 2] = (p[v * 3 + 2] - WRIST[2]) * thin; if (d.own) { k[v * 4] = d.own[i * 3] + b; k[v * 4 + 1] = d.own[i * 3 + 1] + b; k[v * 4 + 2] = d.own[i * 3 + 2]; } else { k[v * 4] = (MINE[k[v * 4]] ?? AB.fore) + b; k[v * 4 + 1] = (MINE[k[v * 4 + 1]] ?? AB.fore) + b; }
  } } return { g, dyes: r.dyes };
}
