// What the studio takes pictures of. Look: [skin, outfit, hair, hat, beard, build]. See the types in studio.ts.
const P = Math.PI, L = [1, 4, 1, 0, 0, 0], RED = [0, 1, 0, 1, 0, 1], GREY = [2, 7, 3, 0, 0, 2], DARK = [3, 4, 5, 0, 0, 0];
const one = (x, yaw, look = L, o = {}) => ({ look, x, yaw: P + yaw, seed: 3, ...o }), face = (o = {}) => ({ size: [1600, 800], cam: [0, 1.66, 1.5], at: [0, 1.625, 0], fov: 20, chars: [one(-0.27, 0), one(0, -0.65), one(0.27, -1.45)], ...o });
const bust = { size: [1500, 1000], cam: [0, 1.5, 1.9], at: [0, 1.32, 0], fov: 28, chars: [one(-0.38, -0.3), one(0.38, 0.5)] };
export default {
  // the face at the distance of a talk, then closer than anybody will ever come
  close: { size: [1100, 1000], cam: [0.1, 1.67, 0.62], at: [0, 1.635, 0], fov: 30, chars: [one(0, 0)] }, three: { size: [1100, 1000], cam: [0.28, 1.62, 0.95], at: [0, 1.56, 0], fov: 28, chars: [one(0, -0.15)] },
  eyes: { size: [1400, 700], cam: [0.06, 1.66, 0.62], at: [0, 1.66, 0], fov: 9, chars: [one(0, 0)] }, nose: { size: [1400, 900], cam: [0.1, 1.6, 0.62], at: [0, 1.625, 0], fov: 10, chars: [one(0, 0)] },
  mood: face({ chars: [one(-0.27, -0.3, L, { face: { sm: 0.9, jaw: 0.3 } }), one(0, -0.3, L, { face: { lid: 1 } }), one(0.27, -0.3, L, { face: { sm: -0.9, wo: -1 } })] }), skins: face({ chars: [one(-0.27, -0.3, [2, 1, 0, 0, 0, 0]), one(0, -0.3, [4, 1, 4, 0, 0, 1]), one(0.27, -0.3, [5, 1, 3, 0, 0, 2])] }),
  // light: noon from all sides, sunset, a lantern at night, storm
  noon: face(), sunset: face({ day: 0.765 }), night: face({ day: 0, lamps: [[0.9, 1.5, 0.9, 6, 1.7, 0.95, 0.42]] }), bust, dusk: { ...bust, day: 0.765 }, lamp: { ...bust, day: 0, lamps: [[0.9, 1.5, 0.9, 6, 1.7, 0.95, 0.42]] }, storm: { ...bust, day: 0.5, storm: 1 },
  // whole bodies, outfits and builds
  body: { size: [1800, 1000], cam: [0, 1.15, 5.2], at: [0, 0.95, 0], fov: 22, chars: [one(-1.05, 0), one(-0.35, -0.6), one(0.35, -1.5), one(1.05, 3.1)] }, busts: { size: [1900, 900], cam: [0, 1.5, 2.6], at: [0, 1.4, 0], fov: 20, chars: [one(-0.66, 0.3, RED), one(0, -0.5, DARK), one(0.66, 0.5, GREY)] },
  fits: { size: [1900, 1000], cam: [0, 1.15, 6], at: [0, 0.95, 0], fov: 20, chars: [one(-1.5, 0.2, RED), one(-0.9, -0.6, [1, 1, 1, 1, 0, 1]), one(-0.3, -0.2, DARK), one(0.3, 0.6, GREY), one(0.9, -1.4, [4, 7, 2, 1, 0, 0]), one(1.5, 3.1, [5, 1, 4, 1, 0, 1])] },
  legs: { size: [1500, 1000], cam: [0, 0.7, 2.2], at: [0, 0.45, 0], fov: 28, chars: [one(-0.4, -0.3), one(0.4, -1.2)] }, hands: { size: [1500, 800], cam: [0, 1, 1.3], at: [0, 0.95, 0], fov: 28, chars: [one(-0.3, -1.3, L, { hold: 'sword' }), one(0.35, 1.2)] },
  // in motion: where cloth tears, pinches or shows the sky
  moves: { size: [1800, 1000], cam: [0, 1.2, 5.6], at: [0, 0.95, 0], fov: 25, chars: [one(-1.5, -0.6, L, { play: [['walk', 1.3, 5]] }), one(-0.75, -1.3, L, { play: [['walk', 1.2, 1.8]] }), one(0, -0.5, L, { hold: 'sword', play: [['idle', 1], ['idle', 0.16, 0, 0, 0, 'swing']] }), one(0.8, -0.7, L, { play: [['sit', 1.5]] }), one(1.55, -0.3, L, { play: [['cheer', 1.3]] })] },
  gaps: { size: [1800, 1000], cam: [0, 1.5, 4.6], at: [0, 1, 0], fov: 22, chars: [one(-1.1, -1, L, { play: [['cheer', 1.3]] }), one(-0.3, -0.5, L, { play: [['climb', 1.3, 1]] }), one(0.5, -0.6, L, { play: [['sit', 1.5]] }), one(1.2, 2.4, L, { seed: 5, hold: 'crate', play: [['carry', 1.3, 1.2]] })] },
  swim: { size: [1800, 1000], cam: [0, 1.3, 5.5], at: [0, 0.9, 0], fov: 28, chars: [one(-1.6, -1.2, L, { play: [['swim', 2, 1.5]] }), one(-0.4, -0.5, L, { play: [['dig', 1.3]] }), one(0.6, 0.4, L, { play: [['helm', 1.5, 0, 0, 0.6]] }), one(1.7, -0.4, L, { play: [['dance', 1.3]] })] },
  // the lighter meshes, enlarged, and the lowest quality level
  mid: { size: [1800, 1000], cam: [0, 1.3, 7.5], at: [0, 0.95, 0], fov: 16, chars: [one(-0.8, -0.4), one(0, 0), one(0.8, -1.2)] }, far: { size: [1800, 800], cam: [0, 1.3, 26], at: [0, 0.95, 0], fov: 4.4, chars: [one(-0.8, -0.4), one(0, 0), one(0.8, -1.2)] },
  tier0: { tier: 0, size: [1800, 1000], cam: [0, 1.15, 4], at: [0, 0.95, 0], fov: 28, chars: [one(-0.8, -0.4), one(0, 0), one(0.8, -1.2)] }, stand: { size: [1800, 1000], cam: [0, 1.15, 4], at: [0, 0.95, 0], fov: 28, chars: [-0.8, 0, 0.8].map((x, i) => one(x, -0.6 * i, L, { stand: true })) },
};
