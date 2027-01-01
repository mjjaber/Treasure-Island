// Plain numbers, without three.js, so that the offline sculptor can use them too.
/** The skeleton shared by sailors and drifters. Left is -X, everybody faces -Z. */
export const B = {
  hips: 0, waist: 1, chest: 2, head: 3, uarmL: 4, farmL: 5, handL: 6, uarmR: 7, farmR: 8, handR: 9, thighL: 10, shinL: 11, footL: 12, thighR: 13, shinR: 14, footR: 15,
  /** springy bits: coat tails, hat feather or pony tail, beard or scarf, whatever hangs from the belt (the lantern of a drifter) */
  tailL: 16, tailR: 17, plume: 18, beard: 19, swing: 20,
  /** face */ jaw: 21, brow: 22, lid: 23, eyeL: 24, eyeR: 25, /** four fingers, turning at the knuckles */ fingL: 26, fingR: 27,
  /** half the twist between forearm and hand, so that the wrist does not wring like a cloth (baked people only) */ twistL: 28, twistR: 29,
} as const;
export const NB = 30;

/** Your own arms: both look alike, `n` bones each, left first. `fing` is the middle finger; the older model moves all three outer fingers with it. */
export const AB = { upper: 0, fore: 1, hand: 2, fing: 3, tip: 4, index: 5, indexTip: 6, thumb: 7, thumbTip: 8, ring: 9, ringTip: 10, little: 11, littleTip: 12, n: 13 } as const;
/** Lengths of your own arms (metres), and how much larger than life they are drawn. */
export const UPPER = 0.302, FORE = 0.27, HK = 1.08;
/** Where those bones turn, seen from the wrist: towards the palm side, up, back. The numbers are the joints of tools/sculpt/parts/hand.ts. */
export const PIVOT: [number, number, number][] = [[0, FORE + UPPER, 0], [0, FORE, 0], [0, 0, 0], ...[[-0.35, 8.4, 1.02], [0.47, 12.46, 1.0], [-0.35, 8.4, 3.15], [0.39, 12.05, 3.07], [0.55, 2.9, 3.1], [1.75, 7.1, 5.75], [-0.35, 8.4, -1.1], [0.42, 12.19, -1.04], [-0.35, 8.4, -3.05], [0.26, 11.42, -2.91]].map(([u, v, w]): [number, number, number] => [(u / 100) * HK, (-v / 100) * HK, (-w / 100) * HK])];
