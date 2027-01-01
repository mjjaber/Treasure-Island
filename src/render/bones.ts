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
