import { fx, fz, hyp } from '../core/math';
import { deeps } from './deep';
import { DIVES } from './layout';
import { ground, islands } from './world';

/** The Reefborn: people who live under the Lantern Sea and have opinions about everybody who lives on it. */
export type Wish = { /** kinds of loot that will do, or something to happen near them */ want: string[] | 'song' | 'calm'; ask: string; short: string; thanks: string; gold: number };
export interface Folk { name: string; title: string; hail: string[]; talk: string[]; wishes: Wish[]; /** what three favours earn */ boon: { name: string; text: string }; full: string; bye: string; }
export const FOLK: Folk[] = [
  { name: 'Ondri', title: 'Scout of the Reefborn', hail: ['You kick like a dropped spoon! Do it again!', 'You came back. I told everyone you would. Nobody believed me.', 'Is it true you sleep lying down?'],
    talk: ['I have counted every plank of this wreck. Nine hundred and four. Yesterday it was nine hundred and six.', 'Your ship looks like a big slow fish from below. A kind one.', 'The dolphins say your people are mostly noise and elbows. I said: not all of them.', 'I went up to the air once. It was all edges.'],
    wishes: [{ want: ['crate'], ask: 'Bring me something that has never been wet. A crate of spice would do. I want to know what dry smells like.', short: 'a crate of spice', thanks: 'It smells like being yelled at! I love it.', gold: 250 },
      { want: ['keg'], ask: 'Now one of your loud barrels. I will not light it. I will only look at it in a lighting sort of way.', short: 'a powder keg', thanks: 'I shall call it Gerald.', gold: 400 },
      { want: ['core', 'bosscore'], ask: 'The Drifters carry little lights they have no right to. Bring one down. It should see the reef before it goes home.', short: 'a stolen light', thanks: 'Look. Even the shrimp have come to see. I will swim it home myself, I promise.', gold: 700 }],
    boon: { name: 'Gill-kiss', text: 'Your breath lasts half as long again.' }, full: 'There. I breathed on your lamp. You will last longer down here now. Do not ask how.', bye: 'Race you! I already won.' },
  { name: 'Kessrin', title: 'Warden of the Drowned Belfry', hail: ['You may look. You may not chip.', 'Keep your feet off the mosaic.', 'You again. Good. The sharks were getting bored.'],
    talk: ['Three bells, and people always strike the loud one first. Low, then high, then middle. I never said so.', 'Your grandparents rang these for weddings. Then the sea came in, and nobody thought to ring for that.', 'Gold does not rust and does not rot. That is exactly what is wrong with it.', 'When a clam opens, it is trusting you. When it shuts, it has met you.'],
    wishes: [{ want: ['relic'], ask: 'The urns from the wrecks were ours first. Bring me one, whole.', short: 'a drowned urn', thanks: 'Somebody is in this one. Thank you for bringing my great-aunt home.', gold: 350 },
      { want: ['idol'], ask: 'There is a small stone that listens. It should be listening here.', short: 'a listening idol', thanks: 'Careful what you say now. It repeats things, in about four hundred years.', gold: 600 },
      { want: ['maw', 'pearl'], ask: 'Something hunts the deep water and has no manners at all. Bring me its jaw. Or the pearl of the one with the arms.', short: 'the Gallowmaw’s jaw or the kraken’s pearl', thanks: 'Then it is true. Tonight the whole reef sleeps with its doors open. Because of you.', gold: 2500 }],
    boon: { name: 'Warden’s stroke', text: 'You swim a quarter faster.' }, full: 'Hold out your hand. Now push the water as if it were a door. Yes. Like that, always.', bye: 'Swim straight. Touch nothing. Come back.' },
  { name: 'Old Sellin', title: 'Singer of the Sunken Choir', hail: ['Hush a moment. It is nearly the good part.', 'Ah, lungs! I had a cousin with lungs.', 'Sit. Well. Float, then.'],
    talk: ['At night I sing at the top, where the song can get out. By day I keep it down here so it does not go stale.', 'There were forty of us in the choir. Now there is me, and a grouper who comes in late.', 'The lights in the sky are only very high jellyfish. I have thought about this a great deal.', 'A storm is a choir too. It has simply never rehearsed.'],
    wishes: [{ want: 'song', ask: 'Ask me for a song, and then stay until it is over. Nobody ever stays until it is over.', short: 'somebody who listens to the whole song', thanks: 'You stayed. Well. Now I shall have to learn a second one.', gold: 200 },
      { want: ['moonpearl', 'nightpearl'], ask: 'I have lost a tooth. A pearl would fit. A plain one, I am not a show-off.', short: 'a pearl', thanks: 'How do I look? No, do not tell me. I feel magnificent.', gold: 450 },
      { want: ['relic2'], ask: 'One of our bells was carried off. Small, green, with a voice like a cold morning.', short: 'a choir bell', thanks: 'That is her. That is the very one. Oh, listen to her.', gold: 900 }],
    boon: { name: 'The calling verse', text: 'Dolphins come almost as soon as you are in the water.' }, full: 'I will teach you four notes. The dolphins know them. They will be there before you have finished.', bye: 'Mind the silence on your way out.' },
  { name: 'Pim', title: 'Gatherer of the gardens', hail: ['...oh. You are soft today.', 'I saw you. I nearly hid. I did not, though.', 'Slowly. Slowly is good.'],
    talk: ['If you hum, the small ones come out of the coral.', 'I put back two for every one I take. The reef can count.', 'Pearls are only a clam being patient with something annoying.', 'My garden is that one. And that one. They do not know it is a garden.'],
    wishes: [{ want: 'calm', ask: 'You have teeth on your belt. Come to me with empty hands, and do not rush.', short: 'a visitor with no blade or pistol in hand', thanks: 'There. That was not so hard. You even have a nice face.', gold: 200 },
      { want: ['moonpearl'], ask: 'Could you find me a moon pearl? The clam by my house only ever bites me.', short: 'a moon pearl', thanks: 'It is warm! It was just asleep. I will keep it under my pillow. It is a sponge.', gold: 500 },
      { want: ['nightpearl'], ask: 'There are dark ones too. Only a few. They shine when nobody is looking.', short: 'a night pearl', thanks: 'I am not going to cry. It is only that you would not see it down here if I did.', gold: 1100 }],
    boon: { name: 'Gatherer’s eye', text: 'While you swim, your compass shows the nearest treasure on the sea floor.' }, full: 'Look at the sand the way I do. Sideways. Now you will always see where something is lying.', bye: 'Go gently. Mind the little ones.' },
];
let homes: { x: number; z: number; y: number }[] | null = null;
/** Where each of them lives. Needs the finished world. */
export function folkHomes() {
  if (homes) return homes; const at = (d: number, a: number, r: number) => { const q = DIVES[d]; return { x: q.x + fx(q.yaw + a) * r, z: q.z + fz(q.yaw + a) * r, y: q.floor + 3.4 }; };
  // Pim keeps house by the pair of clams that lie closest together in clear shallow water
  const C = deeps().filter((q) => q.k === 'clam' && q.y < -4.2 && !DIVES.some((d) => hyp(d.x - q.x, d.z - q.z) < 60) && !islands.some((i) => i.type === 'haven' && hyp(i.x - q.x, i.z - q.z) < i.r + 90)); let best = C[0], bd = 1e9; for (const a of C) for (const b of C) if (a.id < b.id) { const d = hyp(a.x - b.x, a.z - b.z); if (d > 9 && d < bd) { bd = d; best = a; } }
  let p = { x: best.x + 5, z: best.z }; for (let k = 0; k < 16; k++) { const x = best.x + Math.cos(k * 0.393) * 5.5, z = best.z + Math.sin(k * 0.393) * 5.5; if (ground(x, z) < ground(p.x, p.z)) p = { x, z }; }
  return (homes = [at(0, 1.3, 12), at(2, 2.2, 9), at(4, 0.4, 8), { ...p, y: ground(p.x, p.z) + 1.9 }]);
}
/** Open water all the way from here to there? */
export function clearWay(x0: number, z0: number, x1: number, z1: number) { const d = hyp(x1 - x0, z1 - z0), n = Math.ceil(d / 4); for (let i = 1; i < n; i++) if (ground(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n) > -2.9) return false; return true; }
