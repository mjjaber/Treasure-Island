import { hyp } from '../core/math';
import { ground, Island, islands } from './world';

/**
 * The arms that songs are sung about: what each is called, what it does, and where it lies.
 * Ids are 'kind.name'; the part before the dot says how it is held and fought with.
 *   looks   src/render/arsenal.ts      powers   src/player/powers.ts      the trial   src/sim/legends.ts
 */
export type Power = 'wave' | 'burn' | 'moon' | 'drink' | 'bolt' | 'dawn' | 'pierce' | 'dragon';
export interface Legend { id: string; name: string; /** what it is, in one line */ what: string; /** what it does, for the armoury */ does: string; /** the rumour that leads to it */ rumour: string; power: Power; /** times the usual harm */ k: number; /** colour of its light, 0..1 */ c: [number, number, number]; /** island and the place it lies near; none: it is earned in a story */ at?: [string, string]; /** who keeps it */ keeper: string; }
export const LEGENDS: Legend[] = [
  { id: 'sword.tide', name: 'Undertow', what: 'A wave that forgot to fall.', does: 'Heavy strokes throw everybody back like surf.', rumour: 'The sea once left something beside a pool that never ripples, on the island with a spring for an eye.', power: 'wave', k: 1.25, c: [0.25, 1, 0.9], at: ['Pearl Nape', 'quiet'], keeper: 'The Ferryman of Nobody' },
  { id: 'sword.ember', name: 'Old Grudge', what: 'Black glass with a fire still arguing inside.', does: 'Sets foes alight.', rumour: 'The old smiths of Kettle Isle threw away everything they regretted. One thing they buried near the forge, and it is still hot.', power: 'burn', k: 1.25, c: [1, 0.42, 0.1], at: ['Kettle Isle', 'forge'], keeper: 'Cinder Maud' },
  { id: 'sword.moon', name: 'Thin Moon', what: 'The last slice of a night in spring.', does: 'Heavy strokes send a crescent of light flying. Stronger by night.', rumour: 'When the moon was cut, one slice fell under the Mother Tree, where the moths are.', power: 'moon', k: 1.2, c: [0.72, 0.7, 1], at: ['Mothwing Atoll', 'tree'], keeper: 'The Sleepless Bosun' },
  { id: 'sword.bone', name: 'Mother’s Tooth', what: 'Carved from the jaw of the first whale.', does: 'Every cut gives you back some strength.', rumour: 'Something that large had a mother. Look near the question mark on Marrow Beach.', power: 'drink', k: 1.3, c: [0.55, 1, 0.45], at: ['Marrow Beach', 'question'], keeper: 'Hollow Jonah' },
  { id: 'sword.storm', name: 'Weathervane', what: 'Struck by lightning seven times. It liked it.', does: 'Lightning leaps from foe to foe.', rumour: 'Lightning never strikes twice, people say. On Shatterglass it strikes where it likes, and it likes this.', power: 'bolt', k: 1.2, c: [0.5, 0.8, 1], at: ['Shatterglass', 'struck'], keeper: 'Seven-Bolt Sal' },
  { id: 'sword.dawn', name: 'Saltlight', what: 'The first lantern, hammered flat.', does: 'Throws light, heals the hand that holds it, and no dead thing can bear it.', rumour: 'It is at the end of the longest story there is.', power: 'dawn', k: 1.6, c: [1, 0.86, 0.5], keeper: '' },
  { id: 'pistol.hush', name: 'Hush', what: 'It makes no sound. The moths come anyway.', does: 'Its ball flies through everybody in the way.', rumour: 'Hang a wish on the tree in Candlewood, and listen. If you hear nothing, you are close.', power: 'pierce', k: 1.5, c: [0.5, 1, 0.75], at: ['Candlewood', 'wish'], keeper: 'Miss Whisper' },
  { id: 'scatter.wyrm', name: 'Loud Aunt', what: 'A dragon’s head on a stick, and in a bad mood.', does: 'Breathes fire.', rumour: 'Five scarecrows in Saffron Hollow, and not one crow in a mile. What are they really guarding?', power: 'dragon', k: 1.35, c: [1, 0.5, 0.15], at: ['Saffron Hollow', 'crows'], keeper: 'Uncle Cough' },
];
export const legend = (id: string) => LEGENDS.find((l) => l.id === id);
/** 'sword.tide' is held like a 'sword'. */
export const kindOf = (id: string) => { const i = id.indexOf('.'); return i < 0 ? id : id.slice(0, i); };
export interface Rest { l: Legend; n: number; i: Island; x: number; y: number; z: number; }
let found: Rest[] | null = null;
/** A flat, free piece of ground beside a place on an island; the same for everybody. */
export function beside(island: string, sight: string, from = 2): { i: Island; x: number; y: number; z: number } | null {
  const i = islands.find((q) => q.name === island), s = i?.sights.find((q) => q.id === sight); if (!i || !s) return null;
  let best: [number, number, number] | null = null, b = 1e9; for (let r = from; r < from + 24; r += 1.5) for (let a = 0; a < 6.28; a += 0.45) {
    const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r, y = ground(x, z); if (y < 1) continue; let rough = 0; for (let k = 0; k < 6; k++) rough = Math.max(rough, Math.abs(ground(x + Math.cos(k * 1.05) * 1.8, z + Math.sin(k * 1.05) * 1.8) - y)); if (rough > 1.1) continue;
    let room = 9; for (const q of i.solids) room = Math.min(room, hyp(q.x - x, q.z - z) - q.r); for (const q of i.spots) room = Math.min(room, hyp(q.x - x, q.z - z) - 1.5); if (room < 1.6) continue;
    const c = r + rough * 9 + Math.abs(y - s.y) * 2 - Math.min(room, 4); if (c < b) { b = c; best = [x, y, z]; } }
  return best && { i, x: best[0], y: best[1], z: best[2] };
}
/** Where the weapons lie. */
export function rests(): Rest[] {
  if (found) return found; const R: Rest[] = []; LEGENDS.forEach((l, n) => { const p = l.at && beside(l.at[0], l.at[1]); if (p) R.push({ l, n, ...p }); });
  return (found = R);
}
