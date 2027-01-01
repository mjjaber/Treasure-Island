import { sound, voices } from '../../../core/audio';
import { STAY } from '../../../world/isles/shallows/moth';
import type { Deed } from '../../deeds';
import { memo, now, page, pages, secret } from '../../deeds';
import type { Game } from '../../../game';

voices({
  // a lamp that snores, a thread of silk that is plucked, big soft wings, and the gate humming to itself
  drowse: (v) => { const f = 92 + v.r * 26; v.tone(0, 'sine', f, f * 1.12, 0.1, 1.1, 0.5); v.air(0, 0.022, 1, 300, 620, 'bandpass', 2, 0.5); v.tone(1.5, 'sine', f * 1.1, f * 0.82, 0.08, 1.2, 0.35); v.air(1.5, 0.02, 1.1, 700, 300, 'bandpass', 2, 0.25); },
  silk: (v) => { const n = [74, 76, 79, 81, 86][Math.floor(v.r * 5)]; v.bell(0, n, 0.05); if (v.r > 0.4) v.bell(0.34, n + 5, 0.035); if (v.r > 0.75) v.bell(0.8, n - 2, 0.03); },
  flutter: (v) => { const n = 5 + Math.floor(v.r * 6); for (let i = 0; i < n; i++) v.air(i * (0.075 + v.r * 0.03), 0.045 * Math.sin(((i + 1) / (n + 1)) * Math.PI), 0.05, 520 + v.r * 300, 240, 'bandpass', 1.2, 0.012); },
  moonhum: (v) => { for (const [m, a] of [[1, 0.09], [1.5, 0.05], [2.01, 0.03]]) v.tone(0, 'sine', 110 * m, 110.6 * m, a, 2.6, 1.4); },
  lampwake: (v) => { v.air(0, 0.1, 0.3, 900, 3800, 'bandpass', 0.8, 0.08); [62, 69, 74, 78].forEach((n, i) => v.bell(0.12 + i * 0.11, n, 0.1)); v.tone(0.1, 'triangle', 220, 294, 0.05, 1, 0.3); },
  gutter: (v) => { for (let i = 0; i < 4; i++) v.air(i * 0.16, 0.12, 0.12, 2600 - i * 420, 500, 'bandpass', 1, 0.01); [69, 65, 62].forEach((n, i) => v.tone(0.1 + i * 0.22, 'triangle', 440 * 2 ** ((n - 69) / 12), 430 * 2 ** ((n - 70) / 12), 0.07, 0.34, 0.03)); v.air(0.7, 0.09, 1.2, 420, 160, 'lowpass', 0.8, 0.3); },
  moonrise: (v) => { [50, 57, 62, 66, 69, 74, 78, 81].forEach((n, i) => v.bell(i * 0.26, n, 0.13)); for (const f of [110, 165, 220]) v.tone(0, 'sine', f, f * 1.01, 0.1, 3.4, 1.6); v.air(0.4, 0.06, 2.6, 500, 2600, 'bandpass', 0.6, 1.2); },
});
const ASLEEP = ['The lamp is asleep. It snores a little. Come back after dark.', 'You tap on the silk. “Mmmf”, says the lamp. It is far too early.', 'Fast asleep. Somebody has written on it: NOT BEFORE DARK.', 'The lamp pulls its silk over its head. Night first, then light.', 'This one is asleep, and smiling. Better not.'];
const GROWS = ['', 'A thin moon wakes. High above you, big wings turn round.', 'Two lamps. She is coming round the lagoon.', 'Three. You can hear her now: like a sail being folded.', 'Four lamps. One moon is missing, and it is a round one.'];
const NOTES: [string, string][] = [
  ['The stone of the five moons', 'She follows the moon as it grows:\nthin, then fatter, then half a cheese,\nthen nearly round, then round.\nShow her the small ones first.\nA full moon at the wrong time sends her home,\nand who could blame her.\n\n(Under this, scratched with a knife:)\nNOT BEFORE DARK, you oaf.'],
  ['The weaver’s notes, first page', 'Day 3. The silk here is better than any silk. It is also warm, which silk is not supposed to be.\nDay 5. Somebody big goes round the tree at night. I have offered her tea. She has offered me nothing, but politely.\nDay 9. Under every lamp there is a little moon. Five lamps, five moons. I am a weaver, I notice patterns.'],
  ['The weaver’s notes, later', 'Day 20. Lit the lamp on the eastern beach, because it was nearest. It has a round moon on it. She came half way, thought about it, and went home. All my lamps went out. I said a word.\nDay 21. So: not the round one first.\nDay 22. Begin with the thin one, under her own tree. Of course. One starts at the beginning.'],
  ['The weaver’s notes, last page', 'Day 23. She sat on the gate with her wings open, and the gate had a moon in it. I have put down my shuttle.\nYou cannot weave that. I have been trying to weave that all my life.\nIf you find the sail: it wants to be finished. Or used. Or slept in. It does not mind.\nGone to sea. Back before dark.'],
];
/** Dark enough for lamps and moths? */
export const dark = (g: Game) => g.env.day > 0.8 || g.env.day < 0.2;
export const MOTH_DEEDS: Record<string, Deed> = {
  /** Five lamps, lit from the thin moon to the full one, lead the great moth round the lagoon to the gate. */
  mothlamp: (g, s, i, mine) => {
    const k = i.name + '/', t = now(g); let n = memo[k + 'n'] ?? 0; if (!dark(g)) { sound.play('drowse', s.x, s.y + 2, s.z); if (mine) g.hud.toast(ASLEEP[s.n]); return; }
    if (n === 5) { if (t - memo[k + 'at'] < STAY + 10) { if (mine) g.hud.toast('She is at the gate. She has all the light she wants.'); return; } n = 0; }
    if (s.n < n) { if (mine) g.hud.toast('It burns already, and looks pleased with itself.'); return; }
    if (s.n > n) { memo[k + 'from'] = n; memo[k + 'n'] = 0; memo[k + 'bad'] = s.n; memo[k + 'at'] = t; sound.play('gutter', s.x, s.y + 2, s.z, 1.2); if (mine) g.hud.toast(n ? 'The wrong moon. She turns back, and the lamps go out.' : 'It flares and goes out. She likes her moons thin at first.'); return; }
    memo[k + 'from'] = n; memo[k + 'n'] = ++n; memo[k + 'bad'] = -1; memo[k + 'at'] = t; sound.play('lampwake', s.x, s.y + 2, s.z, 1.2); g.view.flashAt(s.x, s.y + 2.3, s.z, 1, 0.8, 0.5, 0.7);
    if (n < 5) { if (mine) g.hud.toast(GROWS[n]); return; }
    const q = i.spots.find((e) => e.deed === 'mothgate')!; setTimeout(() => sound.play('moonrise', q.x, q.y + 4, q.z, 1.6), 7000); if (mine) { g.hud.toast('The full moon. Look at the gate!', 'gold'); setTimeout(() => secret(g, i, q.n), 12500); }
  },
  mothgate: (g, s, i, mine) => { sound.play('bell2', s.x, s.y + 1, s.z, 0.5); if (!mine) return; const up = memo[i.name + '/n'] === 5 && now(g) - memo[i.name + '/at'] < STAY; g.hud.toast(up ? 'She looks down at you. It feels like being counted, kindly.' : dark(g) ? 'The ring hums. It is waiting for somebody with wings.' : 'The ring hums, very low. It says: later.'); },
  mothnest: (g, s, i, mine) => { sound.play('silk', s.x, s.y, s.z, 2); if (mine) secret(g, i, s.n); },
  mothwhisper: (g, s, _i, mine) => { sound.play(dark(g) ? 'flutter' : 'drowse', s.x, s.y + 6, s.z, 1.6); if (mine) g.hud.toast(dark(g) ? 'Nobody home. Somewhere above the lagoon, somebody sneezes dust.' : '“Mmm”, says the leaf, and folds itself a little tighter.'); },
  mothstone: (g, _s, _i, mine) => { sound.play('clack'); if (mine) { pages('mothwing', NOTES); page(g, 'mothwing', 0); } },
  mothnotes: (g, _s, i, mine) => { sound.play('page'); if (!mine) return; pages('mothwing', NOTES); const k = i.name + '/page', n = memo[k] ?? 0; memo[k] = n + 1; page(g, 'mothwing', 1 + (n % 3)); },
  mothwing: (g, s, _i, mine) => { sound.play('clack', s.x, s.y, s.z); sound.play('moonhum', s.x, s.y, s.z); if (mine) g.hud.toast('You put the stone straight. A small warm wind goes by.'); },
};
