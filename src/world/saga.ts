import { hyp } from '../core/math';
import { DIVES } from './layout';
import { beside } from './legends';
import { ground } from './world';

/**
 * The Map With No Edge: the greatest treasure hunt there is, and the story the whole game leans on.
 *   host's side  src/sim/saga.ts      pirate's side  src/player/saga.ts      to look at  src/render/saga.ts      the map  src/ui/edge.ts
 */
export interface Part { /** name of the chapter */ title: string; /** what to do */ text: string; /** the piece found at its end, and what is drawn on it */ piece?: [string, string]; /** said when the chapter begins: speaker, words */ say: [string, string][]; /** the page of the story, for the map */ page: string; }
export const BOTTLE = 0, CRAB = 1, HILL = 2, SONG = 3, QUICK = 4, WIDOW = 5, MAGPIE = 6, COLD = 7, NIGHT = 8, DUEL = 9, KEY = 10, MORNING = 11;
export const REED = 'Captain Halcyon Reed', RIVAL = 'The Second Opinion';
export const SAGA: Part[] = [
  { title: 'A bottle with your name on it', text: 'Something glows at the Row of Lost Lamps in Wickhaven.', page: 'There is a lamp in the Row for every ship that did not come home. Under the oldest one lies a bottle. Your name is on it. It was written three hundred years ago.',
    say: [['', 'In the Row of Lost Lamps, one lamp has just lit itself.']] },
  { title: 'The crab who would be a ship', text: 'Old Pincer on Marrow Beach wears a piece of the map in its shell.', piece: ['The Claw', 'a claw holding a coin'], page: 'The letter says: “I have taken the one thing that is worth taking. I cut the map in seven and gave it to seven who never give anything back. Begin with the crab. Bring patience. Captain Halcyon Reed.”',
    say: [[REED, 'If you can read this, I am three hundred years late for supper. Begin with the crab.']] },
  { title: 'The hill that stood up', text: 'Tom Cairn sleeps by the sundial on Old Molar. Wake him.', piece: ['The Hill', 'a hill with a beard'], page: 'The crab had used it as wallpaper. On the back stands: “Tom Cairn has the next. He is a good listener, chiefly because he is a hill. Aim for the heart when he shows it.”',
    say: [[REED, 'Well done. The crab was the polite one.']] },
  { title: 'Six singers out of order', text: 'Learn the song of the glass choir on Shatterglass.', piece: ['The Song', 'five bells and an ear'], page: 'Tom Cairn kept it behind his heart, folded very small. “The third I gave to a song. It opens to those who listen first and play second. Most people do it the other way round.”',
    say: [[REED, 'Listen first. Then play. I was never any good at that, either.']] },
  { title: 'Somebody was quicker', text: 'Captain Sabine Quick has stolen the next piece. Sink the Second Opinion.', piece: ['The Sail', 'a ship that is late'], page: 'In the glass there was only a visiting card: “Sabine Quick, Captain. Too slow, darling.” She has been reading over your shoulder since Wickhaven.',
    say: [['Sabine Quick', 'Too slow, darling! I shall send you a postcard from the treasure.']] },
  { title: 'The one who waited', text: 'Lady Undertow walks by the drowned bells of the Three Widows, at night.', piece: ['The Ring', 'a ring, drawn with great care'], page: 'The piece from the Second Opinion is different. There is no joke on it. “The fifth I gave to Maren. I told her I would be back before breakfast.”',
    say: [[REED, 'Be kind to her, if she lets you. It is me she is angry with.']] },
  { title: 'What the magpie kept', text: 'Dive to the wreck of the Magpie. Something shines beside it.', piece: ['The Feather', 'a feather, upside down'], page: 'When she fell apart into foam there was a ring on the sand, and the piece folded through it. “Before breakfast,” somebody had written on it, over and over.',
    say: [['Lady Undertow', 'Tell her the kettle is still on.']] },
  { title: 'The long cold', text: 'The last piece lies under the serpent, in the Cold Coil far to the north.', piece: ['The Knot', 'a knot that bites'], page: 'Six. The crew of the Magpie had nailed theirs to the mast, where they could not lose it. Then they lost the ship. “The seventh is in the worst place I know. I am sorry. It had to be.”',
    say: [[REED, 'I tied the last one into a knot. The knot has teeth.']] },
  { title: 'The map with no edge', text: 'Take the ship out to sea tonight, and follow the lights on the water.', page: 'Seven pieces. They pull together by themselves, and then the map goes on, over the edge of the paper, over the table, out through the door and across the sea. It is a road.',
    say: [['', 'The seven pieces close like a hand. The map does not stop at the edge any more.'], [REED, 'There. Now you see why I could not write it down.']] },
  { title: 'The captain is at home', text: 'Halcyon Reed is on your deck. Show her what you have learned.', page: 'In the far east, where the night is thinnest, seven stones came up out of the sea. And somebody stepped over your rail as if it were hers.',
    say: [[REED, 'Seven for seven! Now the eighth: me. I will not give it to somebody I can beat.']] },
  { title: 'The greatest treasure of all time', text: 'Turn the key.', page: 'She laughed when she lost. She has not laughed for three hundred years, and it rolled over the water like a barrel. Then she gave you the key.',
    say: [[REED, 'Oh, well struck! Here. My arms are tired. Turn it, before I change my mind.']] },
  { title: 'The first morning', text: '', page: 'It was never gold. Long ago somebody wanted to sell the mornings, one by one, to those who could pay. So Halcyon Reed stole the very first one, the one all others are made of, and hid it where no one could put a price on it. Now it is out. It is everybody’s. There was a good deal of gold as well.',
    say: [] },
];
/** Notes of the glass bells on Shatterglass, and their colours. */
export const BELLS: [number, number][] = [[62, 0xff6a5c], [66, 0xffc24a], [69, 0x7af08a], [73, 0x5ac8ff], [76, 0xd08aff]];
/** Far in the east, where the sun comes up. */
export const DOOR = { x: 965, z: 0, r: 92 };
/** Where the seven stones stand, and where the chest comes up. */
export const stone = (i: number) => { const a = -Math.PI / 2 + Math.PI * (0.3 + 1.4 * (i / 6)); return { x: DOOR.x + Math.sin(a) * DOOR.r, z: DOOR.z + Math.cos(a) * DOOR.r, a }; };
export const HOARD = { x: DOOR.x + 56, z: DOOR.z };
export interface Spot { x: number; y: number; z: number; }
let P: { lamp: Spot; choir: Spot; bells: Spot[]; magpie: Spot } | null = null;
export function sagaPlaces() {
  if (P) return P; const a = beside('Wickhaven', 'row', 3)!, c = beside('Shatterglass', 'choir', 3)!, q = DIVES[5], rough = (x: number, z: number) => Math.abs(ground(x + 1.2, z) - ground(x - 1.2, z)) + Math.abs(ground(x, z + 1.2) - ground(x, z - 1.2)); let m = { x: q.x + 12, z: q.z }, b = 1e9;
  for (let k = 0; k < 60; k++) { const t = k * 0.7, r = 10 + (k % 5) * 1.6, x = q.x + Math.cos(t) * r, z = q.z + Math.sin(t) * r, v = rough(x, z) + k * 0.004; if (v < b) { b = v; m = { x, z }; } }
  const at = (x: number, z: number) => ({ x, z, y: ground(x, z) }); return (P = { lamp: at(a.x, a.z), choir: at(c.x, c.z), bells: BELLS.map((_, i) => { const t = (i / 5) * 6.283 + 0.4; return at(c.x + Math.sin(t) * 2.7, c.z + Math.cos(t) * 2.7); }), magpie: at(m.x, m.z) });
}
export const atDoor = (x: number, z: number) => hyp(x - DOOR.x, z - DOOR.z);
