import type { Game } from '../../../game';
import type { Island } from '../../../world/world';
import type { Spot } from '../../../world/isle';
import type { Deed } from '../../deeds';
import { sound, voices } from '../../../core/audio';
import { CW } from '../../../world/isles/blossom/candlewood';
import { memo, now, page, pages, secret } from '../../deeds';

const K = (k: string) => `Candlewood/${k}`, NOTES = [62, 64, 67, 69, 71, 74, 79];
/** The one song of the music box, as steps of 0.28 s: [when, note]. */
const SONG: [number, number][] = [[0, 74], [2, 78], [3, 81], [4, 83], [7, 81], [8, 78], [10, 74], [12, 76], [14, 79], [15, 78], [16, 76], [19, 74], [20, 71], [24, 69], [26, 74], [27, 76], [28, 78], [31, 76], [32, 74], [34, 71], [36, 74], [40, 86]], LOW: [number, number][] = [[0, 50], [4, 57], [8, 55], [12, 52], [16, 57], [20, 50], [24, 54], [28, 55], [32, 57], [36, 50], [40, 62]];
voices({
  cwchime: (v) => { const n = [74, 76, 79, 81, 83, 86]; for (let k = 0; k < 2 + Math.floor(v.r * 3); k++) v.bell(k * (0.16 + 0.1 * Math.sin(v.r * 40 + k)), n[Math.floor((v.r * 17 + k * 2.3) % 6)] + 12, 0.02); },
  /** a few notes of the song, as if from far away */
  cwtune: (v) => { const f = Math.floor(v.r * 3) * 7; for (let k = 0; k < 6; k++) { const q = SONG[(f + k) % SONG.length], o = SONG[f % SONG.length]; if (q[0] >= o[0]) v.bell((q[0] - o[0]) * 0.34, q[1] + 12, 0.018); } },
  cwsong: (v) => { for (const [a, n] of SONG) v.bell(a * 0.28, n + 12, 0.11); for (const [a, n] of LOW) v.bell(a * 0.28, n + 12, 0.05); for (let k = 0; k < 44; k++) v.air(k * 0.28, 0.004, 0.02, 3800, 3000, 'bandpass', 6); },
  cwcatch: (v) => { v.air(0, 0.07, 0.3, 900, 2600, 'bandpass', 1.2, 0.02); v.air(0.1, 0.03, 0.5, 1800, 1200, 'bandpass', 0.8); },
  cwout: (v) => { for (let k = 0; k < 7; k++) v.air(k * 0.09, 0.05, 0.34, 4200, 1300, 'highpass', 0.6, 0.01); v.tone(0.1, 'sine', 300, 150, 0.06, 0.9, 0.05); },
  cwpour: (v) => { for (let k = 0; k < 9; k++) v.tone(k * 0.07, 'sine', 520 + k * 46, 640 + k * 50, 0.016, 0.07); v.bell(0.9, 91, 0.03); },
  cwdoor: (v) => { v.tone(0, 'sawtooth', 210, 320, 0.014, 0.28, 0.05); v.air(0, 0.03, 0.25, 700, 1100, 'bandpass', 8, 0.04); v.air(0.34, 0.06, 0.05, 500, 300, 'lowpass', 1); },
  ...Object.fromEntries(NOTES.map((n, k) => [`cwnote${k}`, (v) => { v.bell(0, n, 0.16); v.bell(0.05, n + 12, 0.05); }])) as Record<string, (v: Parameters<Parameters<typeof voices>[0][string]>[0]) => void>,
});
const VERSE: [string, string][] = [
  ['The first stone', 'The smallest woke and lit the way,\nthe tall one rose to hold the day.\n\n(Under it, in another hand: “There are seven. Begin with the smallest. The stones go on.”)'],
  ['The second stone', 'The leaning one bent down to hear\nthe one with the bird, who sang quite near.'],
  ['The third stone', 'The round one laughed and warmed the room,\nthe sleepy one yawned at her, soft as a bloom.'],
  ['The last stone', 'And when all six had burned and shone,\nthe one who looks at the sea went on.\n\n(Under it: “If you get it wrong, they go out. They are not angry. They are particular.”)'],
];
const ORDERS: [string, string][] = [
  ['Orders, first page', 'For the baker: twelve short ones, plain.\nFor the school: one long one, so that the spelling test is finished before it is.\nFor Mother Osk, whose boat is late: one, tall. She asked what it costs. I said it had been paid.'],
  ['Orders, a page with a wax thumbprint', 'For Mother Osk: one, tall.\nFor Mother Osk: one, tall.\nFor Mother Osk: one, tall. I made it taller.\nFor Mother Osk: none needed! He walked up from the beach himself, wet to the neck, and carried her down the eighty steps.'],
  ['Orders, last page', 'For everybody at sea: one.\nI have put it on top of the old one, as always. It is getting difficult to reach.\nIf you read this and have a light on you: my seven sisters are out again. Please. It is a long way home in the dark.'],
];
const TEA: [string, string][] = [['You sit down', 'Somebody has just poured. There is nobody here.'], ['Still warm', 'You say thank you, to be safe. One of the cups says nothing, politely.'], ['A good cup', 'Plum, smoke, and a little salt. You feel better, and slightly watched.'], ['The game on the board', 'Since you last looked, white has made a move. It was a good move.'], ['Rain on the roof', 'It is not raining. You listen to it for a while anyway.']];
const DOORS: [string, string][] = [['The Patient Otter', 'Two crew, one dog. All three came home. The candle was eaten by the dog.'], ['The Good Intention', 'Never came back. Somebody still brings a new candle every spring.'], ['The Third Attempt', 'Inside is a note: “Told you.”'], ['The Salt Daughter', 'A candle, a lock of wool and a very small shoe. She is a captain now.'], ['The Borrowed Ladle', 'Home after nineteen years. They had only gone out for onions.'], ['No name on this one', 'The candle is new, and the door has been oiled. You close it quietly.'], ['The Loud Nephew', 'You can hear why they lit a candle. You can also hear why they waited a day.'], ['The Ninth Wave', 'An empty niche, swept clean. Nine people took the candle out together.']];
const puff = (g: Game, x: number, y: number, z: number, n: number, c: [number, number, number], up = 1.2) => { for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, v = Math.random() * 0.9; g.view.parts.add(x, y, z, Math.cos(a) * v, up * (0.5 + Math.random()), Math.sin(a) * v, 0.07 + Math.random() * 0.06, 1 + Math.random(), c[0], c[1], c[2], 0.9, -0.03, -0.3); } };
const count = (k: string) => (memo[K(k)] = (memo[K(k)] ?? 0) + 1) - 1, head = (s: Spot, i: Island) => { const [a, d] = CW.sisters[s.n]; return [i.x + CW.mother.x - Math.sin(a) * d, CW.mother.y + [2.6, 1.8, 2.2, 2.1, 1.3, 1.6, 2.2][s.n], i.z + CW.mother.z - Math.cos(a) * d]; };
const out = () => { for (let n = 0; n < 7; n++) memo[K('s' + n)] = 0; memo[K('won')] = 0; };
export const CANDLEWOOD_DEEDS: Record<string, Deed> = {
  /** The seven sisters want their light in the order of the poem. */
  cwsister(g, s, i, mine) {
    const [x, y, z] = head(s, i), lit = (n: number) => memo[K('s' + n)] ?? 0; if (lit(s.n)) { sound.play('cwcatch', x, y, z, 0.5); if (mine) g.hud.toast(memo[K('won')] ? 'She is burning nicely, and she knows it.' : 'She is lit already.'); return; }
    const step = CW.order.filter((n) => lit(n)).length; sound.play('cwcatch', x, y, z);
    if (CW.order[step] !== s.n) { out(); sound.play('cwout', x, y, z, 1.3); for (let n = 0; n < 7; n++) { const q = head({ ...s, n }, i); puff(g, q[0], q[1], q[2], n === s.n ? 12 : 5, [0.5, 0.48, 0.55], 0.7); } if (mine) g.hud.banner('All seven go out', step ? 'So far it was right. She was not the next one. The poem on the stones knows.' : 'They want to be lit in order. There is a poem on four stones along the paths.'); return; }
    memo[K('s' + s.n)] = 1; sound.play('cwnote' + step, x, y, z, 1.3); puff(g, x, y, z, 14, [1, 0.72, 0.3]); g.view.flashAt(x, y, z, 1, 0.65, 0.3, 1.5);
    if (step < 6) { if (mine) g.hud.toast(['One light.', 'Two lights.', 'Three. Somebody hums.', 'Four. The wax is warm.', 'Five. Nearly.', 'Six. One is still looking at the sea.'][step]); return; }
    memo[K('won')] = now(g) || 1; const mx = i.x + CW.mother.x, mz = i.z + CW.mother.z, my = CW.mother.y + CW.mother.h + 2; NOTES.forEach((_n, k) => setTimeout(() => sound.play('cwnote' + k, mx, my - 8, mz, 1.5), 500 + k * 130)); g.view.flashAt(mx, my, mz, 1, 0.7, 0.35, 5); for (let k = 0; k < 4; k++) puff(g, mx, my, mz, 20, [1, 0.8, 0.4], 2.5); if (mine) { g.hud.banner('The big candle burns', 'Every ship for thirty miles has just looked up. Something slid out of the wax.'); secret(g, i, 0); }
  },
  cwsnuff: (g, s, i, mine) => { const any = CW.order.some((n) => memo[K('s' + n)]); out(); if (any) { sound.play('cwout', s.x, s.y + 1, s.z); for (let n = 0; n < 7; n++) { const q = head({ ...s, n }, i); puff(g, q[0], q[1], q[2], 5, [0.5, 0.48, 0.55], 0.7); } } if (mine) g.hud.toast(any ? 'You say good night to all seven. They go out politely.' : 'They are out already.'); },
  cwverse: (g, s, _i, mine) => { sound.play('cwnote' + s.n, s.x, s.y + 1, s.z, 0.5); if (mine) { pages('cwverse', VERSE); page(g, 'cwverse', s.n); } },
  cworders: (g, _s, _i, mine) => { sound.play('clack'); if (mine) { pages('cworders', ORDERS); page(g, 'cworders', count('orders') % ORDERS.length); } },
  cwtea: (g, s, _i, mine) => { sound.play('cwpour', s.x, s.y + 0.5, s.z); if (mine) { g.player.emote = 'sit'; g.hud.banner(...TEA[count('tea') % TEA.length]); } },
  cwwish: (g, s, i, mine) => { const n = count('wish'), x = i.x + CW.wish.x, y = CW.wish.y, z = i.z + CW.wish.z; sound.play('cwchime', s.x, s.y + 3, s.z, 2); for (let k = 0; k < 26; k++) g.view.parts.add(x + (Math.random() - 0.5) * 9, y + 4 + Math.random() * 3, z + (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 0.6, -0.3, (Math.random() - 0.5) * 0.6, 0.06 + Math.random() * 0.04, 4, 1, 0.66, 0.74, 0.9, 0, 0.04); if (n % 7 === 6) sound.play('cwnote6', x, y + 4, z, 1.5); if (mine) g.hud.banner(n % 7 === 6 ? 'A bell rings by itself' : 'You tie a ribbon', n % 7 === 6 ? 'Somewhere, somebody has just got what they wanted. Probably onions.' : ['You do not say the wish out loud. That is the rule.', 'The tree takes it. It has room for one more. It always has.', 'Somebody next to you once wished for dry socks. So do you.'][n % 3]); },
  cwlampup: (g, s, _i, mine) => { memo[K('lamp')] = now(g); sound.play('cwcatch', s.x, s.y + 1, s.z); sound.play('cwnote' + (count('lamps') % 7), s.x, s.y + 2, s.z, 0.6); if (mine) g.hud.banner('Up it goes', 'It climbs past the trees and keeps climbing. Somebody at sea will see it.'); },
  cwbox: (g, s, _i, mine) => { const d = now(g) - (memo[K('song')] ?? -99); if (d >= 0 && d < 12) { if (mine) g.hud.toast('Shh. It is still singing.'); return; } memo[K('song')] = now(g); sound.play('clack', s.x, s.y, s.z); sound.play('cwsong', s.x, s.y + 1, s.z, 1.3); if (mine) g.hud.banner('The music box clears its throat', 'It has not forgotten a note. It has only forgotten why it was sad.'); },
  cwdoor: (g, s, _i, mine) => { sound.play('cwdoor', s.x, s.y + 1, s.z); if (mine) g.hud.banner(...DOORS[count('door') % DOORS.length]); },
};
