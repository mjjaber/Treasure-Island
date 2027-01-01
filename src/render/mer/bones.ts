// Plain numbers, without three.js, so that the offline sculptor can use them too.
import { B } from '../bones';
/**
 * The skeleton of the Reefborn: head, arms and back are those of the sailors, so the same solver moves them.
 * Where sailors have legs and coat tails there are eight bones of a tail; a ninth and the long soft things follow after the last sailor bone.
 */
export const MB = {
  ...B, tail: [10, 11, 12, 13, 14, 15, 16, 17, 30], /** locks of hair: three groups, each of two bones: behind, left, right */ hair: [18, 31, 32, 33, 34, 35], /** beard or the front of a collar */ beard: 19, beard2: 36, /** cape or ribbons: three bones down the back */ cape: [20, 37, 38], /** fins at the hips and the ears, left then right */ hipL: 39, hipR: 40, earL: 41, earR: 42, /** whatever belongs to this person: spear, harp, lantern jellyfish */ prop: 43,
} as const;
export const NMB = 44;
/** Heights of the joints of the tail in metres, in the modelling pose. The hips are at 0.9. */
export const TAIL_Y = [0.8, 0.61, 0.42, 0.24, 0.06, -0.12, -0.3, -0.48, -0.66];
