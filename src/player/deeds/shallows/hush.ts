import { sound, voices } from '../../../core/audio';
import type { Deed } from '../../deeds';
import { memo, now, page, pages, secret } from '../../deeds';
import { BELLS, HUSH_STAY, JETTY, YARD } from '../../../world/isles/shallows/hush';

voices({
  // one far bird, water that drips from a roof, a bell that may be out at sea, and the three bells: a shout, a word, a breath
  loon: (v) => { const f = 560 + v.r * 90; v.tone(0, 'sine', f, f * 1.02, 0.07, 0.5, 0.18); v.tone(0.52, 'sine', f * 1.02, f * 1.5, 0.11, 0.55, 0.06); v.tone(1.0, 'sine', f * 1.5, f * 1.12, 0.1, 1.5, 0.08); v.tone(1.9, 'sine', f * 1.12, f * 1.02, 0.03, 1.4, 0.3); },
  drip: (v) => { const f = 900 + v.r * 900; v.tone(0, 'sine', f, f * 1.9, 0.07, 0.07, 0.004); v.tone(0.045, 'sine', f * 0.7, f * 1.25, 0.03, 0.12, 0.01); if (v.r > 0.6) v.tone(0.32, 'sine', f * 1.15, f * 2.1, 0.035, 0.06, 0.004); },
  farbell: (v) => { v.bell(0, 45, 0.05); v.bell(2.6, 45, 0.03); },
  hush0: (v) => { for (let n = 0; n < 7; n++) { v.bell(n * 0.13, n % 2 ? 84 : 88, 0.34 * (1 - n * 0.09)); v.air(n * 0.13, 0.05, 0.03, 5200, 3000, 'bandpass', 2, 0.002); } },
  hush1: (v) => { v.bell(0, 62, 0.34); v.bell(0.01, 69, 0.1); v.tone(0, 'triangle', 146, 145, 0.08, 1.8, 0.01); v.bell(1.5, 62, 0.2); },
  hush2: (v) => { v.tone(0, 'sine', 49, 48.6, 0.3, 4.6, 0.05); v.tone(0, 'sine', 73.6, 73, 0.1, 3.6, 0.2); v.bell(0, 38, 0.1); v.air(0, 0.05, 1.8, 160, 90, 'lowpass', 1, 0.5); },
  /** The water shakes its head. */
  hushno: (v) => { v.air(0, 0.11, 0.9, 1500, 420, 'bandpass', 0.9, 0.12); v.air(0.5, 0.07, 1.2, 900, 300, 'bandpass', 0.9, 0.3); v.tone(0.2, 'sine', 196, 174, 0.05, 1.1, 0.2); },
  /** Three ships’ bells, one after the other, each a little nearer. */
  hushyes: (v) => { [[57, 0, 0.07], [60, 1.9, 0.11], [64, 3.9, 0.16], [57, 6.2, 0.1], [60, 6.5, 0.12], [64, 6.8, 0.14], [69, 7.5, 0.12]].forEach(([n, a, k]) => { v.bell(a, n, k); v.bell(a + 0.02, n + 12, k * 0.3); }); for (const f of [110, 165]) v.tone(5.5, 'sine', f, f * 1.01, 0.06, 4, 1.8); },
  sockchime: (v) => { [91, 86, 93, 88, 98, 84, 91].forEach((n, i) => v.bell(i * (0.05 + v.r * 0.02), n, 0.13 - i * 0.012)); },
  hushbreath: (v) => { v.air(0, 0.1, 1.2, 300, 900, 'bandpass', 1.5, 0.7); v.air(2.1, 0.09, 1.3, 800, 260, 'bandpass', 1.5, 0.1); v.tone(3, 'sine', 98, 92, 0.06, 1.2, 0.3); },
  hushoil: (v) => { v.air(0, 0.14, 0.5, 300, 2200, 'bandpass', 0.8, 0.05); [57, 64, 69].forEach((n, i) => v.bell(0.1 + i * 0.14, n, 0.07)); },
  earhorn: (v) => { v.air(0, 0.13, 3, 340, 520, 'bandpass', 3, 1); v.air(1, 0.07, 2.4, 760, 460, 'bandpass', 4, 0.8); v.bell(2.2, 45, 0.09); v.tone(3.2, 'sine', 233, 220, 0.03, 0.9, 0.3); },
});
const DIARY: [string, string][] = [
  ['The diary of Ansel Quill, 1', 'I am the last one here. I do not mind. Somebody has to keep the lamps.\n\nThe year of the long fog we rang all the bells for nine days, so that our three boats would find the way home. We rang so well that nobody could hear a thing.\n\nOn the tenth day old Brenna said: what if they have been calling back?'],
  ['The diary of Ansel Quill, 2', 'So we stopped, and listened, and we have been listening ever since. That is why one speaks softly here. It is not a rule. It is manners.\n\nThen the legs of the lower street gave way. It went down very slowly, with the lamps still burning. Nobody was hurt, and nobody shouted.'],
  ['The diary of Ansel Quill, 3', 'About the bells.\nPIP hangs on the lookout by the net loft. Pip is as big as a soup pot, and when Pip speaks the gulls leave.\nOLD MAUD is in the leaning tower. You can talk while she rings, if you must.\nDEEP TOM went down with the lower street. He is as big as a cow and has hardly any voice at all. You hear him in your knees.'],
  ['The diary of Ansel Quill, 4', 'I know now how one calls somebody home.\nNot everything at once. First you shout, so that they turn their heads. Then you speak, so that they come nearer. And then you whisper, so that they know it is you.\n\nFrom the loudest down to the quietest. I am too old to dive for Tom. Whoever reads this: you look like a swimmer.'],
  ['The diary of Ansel Quill, 5', 'Three plates are on the shelf. Three lanterns are on the hill. The kettle is full.\n\nIf they come and I am out: the key is under the mat. It is the lower street’s mat, I am afraid. We all kept our keys there.'],
];
const BOARD: [string, string][] = [['Notices, pinned up with care', 'LOST: one village, lower half. If found, please leave it where it is.\n\nFOUND: a cough. Owner may collect it quietly.\n\nCHOIR: Tuesdays. We think the song very hard together.\n\nTO THE BOY WITH THE DRUM: we know.\n\nANSEL QUILL has moved to the last house on the north boards. His diary is open. He says that anyone may read it, and somebody should.']];
const SIT = ['You sit. The water is so still that the sky has to hold its breath.', 'Far out, one bird asks a question. Nobody has the answer.', 'Drip. A long time nothing. Drip. It is the best concert you have been to.', 'You hear your own hat. You never knew it made a sound.'];
const HORN = ['Waves. Somebody’s oar. Somebody who hums, badly, and a long way off.', 'A kettle, on some other island. It is nearly done.', '“… left a bit”, says a very small voice. “No, the other left.”'];
const KEEP = 'Hushwater/';

export const HUSH_DEEDS: Record<string, Deed> = {
  /** Three bells, from the loudest to the quietest: a shout, a word, a whisper. Then three boats come home. */
  hushbell: (g, s, i, mine) => {
    const t = now(g), b = BELLS[s.n]; let n = memo[KEEP + 'n'] ?? 0; memo[KEEP + 'bell' + s.n] = t; sound.play('hush' + s.n, s.x, b.y + 1, s.z, s.n === 2 ? 1.6 : 1.3);
    if (n === 3) { if (t - memo[KEEP + 'at'] < HUSH_STAY) { if (mine) g.hud.toast('They are home. You ring anyway, because it is nice.'); return; } n = memo[KEEP + 'n'] = 0; }
    if (s.n === n - 1) return;
    if (s.n !== n) { memo[KEEP + 'n'] = s.n === 0 ? 1 : 0; memo[KEEP + 'at'] = t; memo[KEEP + 'bad'] = t; if (s.n === 0) { if (mine) g.hud.toast('Once more from the start. Pip has been heard. Everywhere.'); return; } setTimeout(() => sound.play('hushno', s.x, 1, s.z, 1.3), 900); if (mine) g.hud.toast(n ? 'The mist shakes its head. That was not the next quieter one.' : 'The mist shakes its head. A whisper is no use before the shout.'); return; }
    memo[KEEP + 'n'] = ++n; memo[KEEP + 'at'] = t; if (n < 3) { if (mine) g.hud.toast(n === 1 ? 'Pip has been heard. Everywhere. Out in the mist, a head turns.' : 'Maud says it in a normal voice. Something comes nearer and listens.'); return; }
    const jx = i.x + JETTY.x, jz = i.z + JETTY.z; setTimeout(() => sound.play('hushyes', jx, 2, jz, 1.8), 2200); if (mine) { g.hud.toast('A whisper. And out in the mist, somebody answers.', 'gold'); setTimeout(() => secret(g, i, 0), 15500); }
  },
  hushdiary: (g, _s, i, mine) => { sound.play('page'); if (!mine) return; pages('hush', DIARY); const k = i.name + '/page', n = memo[k] ?? 0; memo[k] = (n + 1) % DIARY.length; page(g, 'hush', n); },
  hushboard: (g, _s, _i, mine) => { sound.play('page'); if (mine) { pages('hushboard', BOARD); page(g, 'hushboard', 0); } },
  hushsit: (g, _s, i, mine) => { if (!mine) return; g.player.emote = 'sit'; const k = i.name + '/sit', n = memo[k] ?? 0; memo[k] = n + 1; g.hud.toast(memo[KEEP + 'n'] === 3 && now(g) - memo[KEEP + 'at'] < HUSH_STAY ? 'Three boats, three lanterns. Somebody in one of them is snoring.' : SIT[n % SIT.length]); setTimeout(() => sound.play(n % 2 ? 'loon' : 'drip'), 1400); },
  hushmat: (g, s, i, mine) => { sound.play('bubble', s.x, s.y, s.z); if (mine) { g.hud.toast('Four keys, and something that rolls.'); secret(g, i, s.n); } },
  hushroots: (g, s, i, mine) => { sound.play('hushbreath', s.x, s.y + 1, s.z); if (mine) { g.hud.toast('You hold your breath. So does the tree. Then it lets go of something.'); secret(g, i, s.n); } },
  hushoil: (g, _s, i, mine) => { sound.play('hushoil', i.x + YARD.x, YARD.y + 2, i.z + YARD.z); memo[KEEP + 'oil'] = now(g); if (mine) g.hud.toast(memo[KEEP + 'n'] === 3 && now(g) - memo[KEEP + 'at'] < HUSH_STAY ? 'You turn them down a little. They have done their work.' : 'They burn higher. If anybody is out there, they can see this.'); },
  hushhorn: (g, s, i, mine) => { sound.play('earhorn', s.x, s.y + 1, s.z); if (!mine) return; const k = i.name + '/horn', n = memo[k] ?? 0; memo[k] = n + 1; g.hud.toast(memo[KEEP + 'n'] === 3 ? 'Somebody puts three cups on a table. That is all. That is plenty.' : HORN[n % HORN.length]); },
  hushsock: (g, s, i, mine) => { sound.play('sockchime', s.x, s.y + 2.5, s.z, 1.4); memo[i.name + '/sock'] = now(g); if (mine) g.hud.toast('It tells you everything at once. You put the sock back on.'); },
};
