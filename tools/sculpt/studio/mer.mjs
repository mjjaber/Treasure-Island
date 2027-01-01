// Pictures of the Reefborn: node tools/sculpt/studio/studio.mjs <out dir> [names] --sheets tools/sculpt/studio/mer.mjs
// 0 Ondri the scout, 1 Kessrin the warden, 2 old Sellin the singer, 3 Pim the gatherer. The origin is where the hips are.
const P = Math.PI, one = (mer, x, yaw = 0, o = {}) => ({ look: [], mer, x, yaw: P + yaw, ...o }), all = (d, yaw = 0, o = {}) => [0, 1, 2, 3].map((m) => one(m, (m - 1.5) * d, yaw, o));
const head = (o = {}) => ({ size: [1900, 760], cam: [0, 0.78, 3.1], at: [0, 0.7, 0], fov: 17, lod: 0, chars: all(0.62, -0.35, { bare: true }), ...o }), body = (o = {}) => ({ size: [2000, 1100], cam: [0, 0.1, 5.7], at: [0, -0.22, 0], fov: 28, lod: 0, chars: all(1.3, -0.45), ...o }), sea = { sea: 7 };
const LAMP = { day: 0, lamps: [[0.6, 1.3, 1.6, 7, 1.5, 0.95, 0.45]] };
export default {
  // faces at the distance of a talk, from three sides, and very close
  faces: head(), front: head({ chars: all(0.62, 0, { bare: true }) }), sides: head({ chars: all(0.62, -1.4, { bare: true }) }), backs: head({ chars: all(0.62, 2.9, { bare: true }) }),
  close: { size: [1500, 1100], cam: [0.06, 0.76, 0.62], at: [0, 0.735, 0], fov: 32, chars: [one(0, 0, -0.25, { bare: true })] }, close1: { size: [1500, 1100], cam: [0.06, 0.78, 0.66], at: [0, 0.77, 0], fov: 32, chars: [one(1, 0, -0.25, { bare: true })] }, close2: { size: [1500, 1100], cam: [0.06, 0.76, 0.66], at: [0, 0.73, 0], fov: 34, chars: [one(2, 0, -0.25, { bare: true })] }, close3: { size: [1500, 1100], cam: [0.06, 0.72, 0.62], at: [0, 0.68, 0], fov: 32, chars: [one(3, 0, -0.25, { bare: true })] },
  bust: head({ size: [2000, 1000], cam: [0, 0.6, 3.6], at: [0, 0.45, 0], fov: 21, chars: all(0.8, -0.4) }),
  // whole bodies
  body: body(), bodyside: body({ chars: all(1.3, -1.5) }), bodyback: body({ chars: all(1.3, 2.7) }),
  // in the water: day, evening, night with a lantern, night without
  sea: body(sea), deep: body({ sea: 24 }), seaface: head(sea), night: body({ ...sea, ...LAMP }), dark: body({ ...sea, day: 0 }), nightface: head({ ...sea, day: 0, lamps: [[0.9, 1.1, 1.3, 6, 1.5, 0.95, 0.45]] }),
  // moves
  swim: body({ ...sea, size: [2000, 1200], cam: [0, 0.5, 6.6], at: [0, 0, 0], chars: [[1, 0.9], [2.2, 3], [3.4, 5.6], [4.3, 6.6]].map(([t, v], i) => one(i, (i % 2) * 2.9 - 1.45, -1.3, { y: i < 2 ? 0.75 : -0.75, play: [[v > 6 ? 'dart' : v > 5 ? 'lead' : 'swim', t, v]] })) }),
  strip: body({ ...sea, size: [2100, 1200], cam: [0, 0.3, 9.5], at: [0, 0, 0], chars: [0, 1, 2, 3, 4, 5].map((i) => one(0, (i % 3) * 2.5 - 2.5, -1.5, { y: i < 3 ? 0.9 : -0.9, play: [['swim', 3 + i * 0.22, 3]] })) }),
  hello: body({ ...sea, chars: [0, 1, 2, 3].map((m) => one(m, (m - 1.5) * 1.3, -0.2, { play: [['idle', 1], ['greet', 1.3]] })) }), sing: body({ ...sea, chars: all(1.3, -0.3, { play: [['idle', 1], ['sing', 3.4]] }) }), give: body({ ...sea, chars: all(1.3, -0.5, { play: [['idle', 1], ['give', 1.5]] }) }), beckon: body({ ...sea, chars: all(1.3, -0.4, { play: [['idle', 1], ['beckon', 1.0]] }) }), point: body({ ...sea, chars: all(1.5, -0.7, { play: [['idle', 1], ['point', 1.2]] }) }), laugh: body({ ...sea, chars: all(1.3, -0.3, { play: [['idle', 1], ['laugh', 1.6]] }) }), fear: body({ ...sea, chars: all(1.3, -0.3, { play: [['idle', 1], ['fear', 1.6]] }) }), sleep: body({ ...sea, chars: all(1.3, -0.9, { play: [['sleep', 5]] }) }), sit: body({ chars: all(1.4, -0.7, { play: [['sit', 4]] }) }), turn: body({ ...sea, size: [2000, 1200], cam: [0, 2.2, 8], chars: [one(0, -2, -1.2, { play: [['swim', 3, 3.2, 0, 1.6]] }), one(1, 0.2, -0.8, { play: [['swim', 3, 3.2, 0.5, -1.4]] }), one(3, 2.2, -1.2, { play: [['swim', 3, 2, -0.5, 1]] })] }),
  // the lighter meshes, enlarged, and the lowest level
  mid: body({ ...sea, cam: [0, 0.4, 13], fov: 13, lod: 1 }), far: body({ cam: [0, 0.4, 30], fov: 5.6, lod: 2 }), tier0: body({ ...sea, tier: 0, lod: 1 }), tier1: body({ ...sea, tier: 1 }), group: body({ ...sea, cam: [1, 0.8, 8], fov: 34, chars: [one(0, -1.8, -0.3, { play: [['beckon', 2]] }), one(1, 0.1, 0.2, { z: -0.9 }), one(2, 1.6, -0.6, { z: 0.2, play: [['sing', 4]] }), one(3, 3, 0.5, { z: -1.2 })] }),
};
