import type { Game } from '../../../game';
import { sound, voices } from '../../../core/audio';
import { KEY as K, reached, SLUICES, waysOf } from '../../../world/isles/green/nape';
import { Deed, memo, now, page, pages, secret } from '../../deeds';

/** Pearl Nape: three sluices, a pearl that wants its water back, and a gardener who is never in. */
const TEXT: [string, string][] = [
  ['On the lip of the shell', 'THREE GUESTS USED TO BRING MY WATER.\nThe FIRST came slowly and carried its house.\nThe other two I have forgotten. I have been asleep since they stopped calling.\n(Smaller, scratched in later:) Ask the gardener. Ask the quiet pool.'],
  ['The garden book', 'Orchids: fed. Boots: wet. Pearl: snoring.\nThe old stone stair is dry again, somebody has been turning the sluices. I do remember the SECOND guest: never the same shape two nights running.\nThe third went to live behind the hill, where the water goes to be alone. I do not go there. It is its day off.'],
  ['Behind the moss', 'I was the THIRD guest. I stood on one leg and looked down my nose at everybody.\nFrom here the water walks to her by itself.\nTurn all three, and be kind. She wakes up slowly.'],
  ['A painted board', 'PEARL NAPE\nMind the steps, they are pools.\nMind the pools, they are good for you.\nThe big leaves are stronger than they look. So are you.\nFor the gardener please ring the bell. (There is no bell. He is not in.)'],
];
type V = Parameters<Parameters<typeof voices>[0][string]>[0];
const tube = (v: V, f: number) => { v.tone(0, 'sine', f, f * 0.998, 0.34, 0.5, 0.002); v.tone(0, 'triangle', f * 2.76, f * 2.7, 0.07, 0.12, 0.001); v.air(0, 0.12, 0.03, f * 4, f * 2, 'bandpass', 3); };
[196, 220, 262, 294, 330, 392, 440].forEach((f, n) => voices({ ['bamboo' + n]: (v) => tube(v, f) }));
voices({
  sluice: (v) => { v.air(0, 0.34, 0.9, 260, 150, 'lowpass', 2, 0.08); for (let i = 0; i < 6; i++) v.air(0.08 + i * 0.14 + v.r * 0.03, 0.22, 0.06, 620, 240, 'bandpass', 2.5); v.tone(0.9, 'sine', 92, 66, 0.35, 0.3, 0.006); },
  rush: (v) => { v.air(0, 0.3, 2.6, 500, 1500, 'bandpass', 0.7, 0.7); v.air(0.3, 0.2, 2.2, 1800, 900, 'bandpass', 1, 0.5); for (let i = 0; i < 7; i++) v.tone(0.3 + i * 0.22 + v.r * 0.1, 'sine', 420 + ((i * 5) % 7) * 80, 900, 0.05, 0.07, 0.01); },
  pearlwake: (v) => { for (let i = 0; i < 9; i++) v.bell(i * 0.3, [64, 71, 76, 80, 83, 88, 83, 92, 95][i], 0.1); v.tone(0, 'sine', 82, 82.6, 0.3, 4.5, 1.4); v.tone(0.4, 'sine', 123.5, 124, 0.18, 4, 1.4); v.air(0, 0.06, 4, 700, 2200, 'bandpass', 0.8, 1.6); },
  plink: (v) => { const f = 700 + v.r * 900; v.tone(0, 'sine', f * 0.7, f, 0.12, 0.09, 0.004); v.tone(0.11, 'sine', f * 0.95, f * 1.3, 0.05, 0.06, 0.004); },
  bowl: (v) => { const f = [196, 220, 262, 294][Math.floor(v.r * 3.99)]; v.tone(0, 'sine', f, f, 0.14, 4.2, 0.02); v.tone(0, 'sine', f * 2.71, f * 2.7, 0.045, 2.4, 0.01); v.tone(0, 'sine', f * 1.004, f * 1.004, 0.1, 4, 0.3); },
  sip: (v) => { for (let i = 0; i < 4; i++) v.tone(i * 0.17, 'sine', 320 + i * 30, 620 + i * 40, 0.13, 0.08, 0.02); v.air(0, 0.06, 0.7, 1400, 700, 'bandpass', 1, 0.1); },
});
const night = (g: Game) => g.env.day < 0.23 || g.env.day > 0.77;
const next = (k: string, n: number) => { const v = ((memo[K + k] ?? -1) + 1) % n; memo[K + k] = v; return v; };
const SIGN: Record<string, string> = { snail: 'the snail', moon: 'the moon', heron: 'the heron', frog: 'the frog', flower: 'the flower' };

export const NAPE_DEEDS: Record<string, Deed> = {
  /** Turn a sluice one way on. Water runs as far as the turns are right; the picture shows it (render/isles/green/nape). */
  napesluice(g, s, i, mine) {
    const was = reached(waysOf(memo)), w = (waysOf(memo)[s.n] + 1) % 3; memo[K + 's' + s.n] = w; const q = SLUICES[s.n], n = reached(waysOf(memo)), to = q.ways[w].sign; sound.play('sluice', s.x, s.y + 1, s.z, 1.5); g.view.shake = Math.max(g.view.shake, 0.05); if (was >= s.n) setTimeout(() => sound.play('rush', i.x + q.ways[w].to[0], s.y, i.z + q.ways[w].to[2], w ? 0.7 : 1.2), 700);
    if (n < 3) { if (mine) g.hud.toast(was < s.n ? `It points to ${SIGN[to]}. No water has come this far yet.` : w ? `The water runs to ${SIGN[to]}, and over the edge.` : `The water runs to ${SIGN[to]}, and on down the stair!`); return; }
    const first = memo[K + 'pearl'] !== 1; memo[K + 'pearl'] = 1; setTimeout(() => { sound.play('pearlwake', i.x, 5, i.z - 59, 2.4); g.view.shake = Math.max(g.view.shake, 0.12); }, 4200); if (!mine) return; sound.play('win'); g.hud.banner(first ? 'The bowl of the shell fills' : 'Good morning again', first ? 'Down in the lagoon somebody opens one eye. Go and look.' : 'She likes the water. She likes you, too.'); secret(g, i, 0); secret(g, i, 2);
  },
  naperead(g, s, _i, mine) { sound.play('clack', s.x, s.y + 1, s.z); if (!mine) return; pages('nape', TEXT); page(g, 'nape', s.n); },
  napedrink(g, s, _i, mine) { sound.play('sip', s.x, s.y + 1, s.z); g.view.parts.spark(s.x, s.y + 1, s.z, 6, 0.6, 1, 1); if (mine) g.hud.toast(['Cold, with a taste of stone and a little of Tuesday.', 'Your knees feel ten years younger. The rest of you is jealous.', 'The spring says nothing. It says it very well.'][next('sip', 3)]); },
  napeorchid(g, s, _i, mine) { sound.play('plink', s.x, s.y + 1, s.z); g.view.parts.spark(s.x - 0.5, s.y + 1.6, s.z, 8, 1, 0.75, 0.9); if (mine) g.hud.toast(['Vanilla, rain, and somebody else\'s holiday.', 'This one smells of warm bread. It has no explanation.', 'It sniffs back.', 'Pepper! You sneeze. Forty flowers say nothing, politely.'][next('smell', 4)]); },
  /** Stops the wheel, and its tune, for a moment. */
  napewheel(g, s, _i, mine) { memo[K + 'hold'] = now(g) || 0.01; sound.play('sluice', s.x, s.y + 1, s.z, 0.6); if (mine) g.hud.toast(['You hold it. The tune waits, one foot in the air.', 'It stops. The whole hill leans in to hear why.', 'You let go. It carries on from where it was. So should we all.'][next('wheel', 3)]); },
  /** A lamp for everyone who is out at sea. By night one comes back. */
  napelamp(g, s, i, mine) { memo[K + 'lamp'] = now(g) || 0.01; sound.play('bowl', s.x, s.y + 0.5, s.z, 1.5); g.view.parts.spark(s.x - 1.4, s.y, s.z - 0.7, 8, 1, 0.8, 0.4); if (!mine) return; if (!night(g)) { g.hud.toast('It sails off, pale in the sun. By night somebody might see it.'); return; } g.hud.banner('Somewhere out there, somebody waves', 'The water brings back what the lamp was lit for. Look beside the jetty.'); secret(g, i, 1); },
};
