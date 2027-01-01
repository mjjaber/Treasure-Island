import type { Game } from '../../../game';
import { sound, voices } from '../../../core/audio';
import { KEY as K, TUNE } from '../../../world/isles/green/marrow';
import { Deed, memo, now, page, pages, secret } from '../../deeds';

/** Marrow Beach: W. Crumb's papers, the five flutes of the hand, and what the giant does when one is polite to it. */
const TEXT: [string, string][] = [
  ['A board by the mouth', 'THE MUSEUM OF ONE THING\nOpen always. (The mouth.)\nPlease do not feed the exhibit.\nThe way out is through the back of the head, like all good ideas.\nW. CRUMB, COLLECTOR'],
  ['On the desk', 'The hand in the south hums when the wind turns. Five fingers, six notes. I am writing it down by finger.\nFirst the LONG one. Then the LITTLE one.\nAfter that a crab ate my pencil.'],
  ['On the workbench', 'New pencil.\nThird note and fourth note: the THUMB, both times. It likes the thumb.\nLength of the exhibit, measured today: 143 of me, lying down. I had to keep getting up to count.'],
  ['Drawings on a line', '1. It, out for a walk.\n2. Its hand. A red dot over a finger for every note. I forgot to write which dot comes first.\n3. A crab, in my second-best cup.\n4. Me, for scale.'],
  ['The labels', '1: TOOTH.   2: OTHER TOOTH.   3: MY TOOTH. (Do not ask.)\n4: BOOT, LEFT. Still looking for the rest of him.\n5: TEAPOT. Came ashore warm.\n8: FUNNY BONE. Nobody laughs. I do.\n12: THE BUILDING YOU ARE STANDING IN.'],
  ['A page nailed to a post', 'From up here I can hear the end of it: the POINTER, and then the LONG one again.\nI think the last note means home.\nI asked the skull. It kept an open mind.'],
  ['A very small label', 'This one is not an exhibit. It has no number.\nPlease whisper.\nW. C.'],
];
const hollow = (v: Parameters<Parameters<typeof voices>[0][string]>[0], f: number, d = 1.1, k = 1) => { v.tone(0, 'sine', f * 0.985, f, 0.26 * k, d, 0.07); v.tone(0.02, 'triangle', f * 2, f * 2.005, 0.045 * k, d * 0.7, 0.06); v.tone(0.03, 'sine', f * 1.005, f * 1.008, 0.1 * k, d * 1.1, 0.12); v.air(0, 0.075 * k, d * 0.8, f * 3, f * 2.4, 'bandpass', 2.2, 0.05); };
voices({
  flute0: (v) => hollow(v, 523.3), flute1: (v) => hollow(v, 392), flute2: (v) => hollow(v, 261.6, 1.5), flute4: (v) => hollow(v, 659.3, 0.9),
  flute3: (v) => { v.air(0, 0.3, 0.22, 700, 260, 'bandpass', 1, 0.01); v.air(0.3, 0.36, 0.2, 620, 200, 'bandpass', 1, 0.005); v.tone(0.31, 'sawtooth', 148, 96, 0.05, 0.16, 0.01); v.air(0.62, 0.16, 0.5, 480, 220, 'bandpass', 1.4, 0.1); },
  fluteno: (v) => { v.tone(0, 'sine', 196, 131, 0.2, 1, 0.08); v.tone(0.05, 'sine', 207, 124, 0.14, 1, 0.1); v.air(0, 0.08, 0.9, 420, 200, 'bandpass', 1.5, 0.1); },
  beat: (v) => { for (const [t, k] of [[0, 1], [0.26, 0.7]]) { v.tone(t, 'sine', 62, 38, 0.5 * k, 0.26, 0.012); v.air(t, 0.12 * k, 0.1, 160, 60, 'lowpass', 1, 0.01); } },
  amber: (v) => { for (let i = 0; i < 7; i++) v.bell(i * 0.16, [72, 76, 79, 84, 79, 88, 91][i], 0.09); v.tone(0, 'sine', 70, 52, 0.4, 2.4, 0.3); v.air(0.1, 0.18, 1.8, 300, 90, 'lowpass', 1.2, 0.4); for (let i = 0; i < 5; i++) v.air(0.2 + i * 0.3 + v.r * 0.1, 0.16, 0.03, 2400, 900, 'bandpass', 3); },
  ribgong: (v) => { v.tone(0, 'sine', 98, 97, 0.36, 3, 0.006); v.tone(0, 'sine', 263, 261, 0.12, 2, 0.004); v.tone(0, 'triangle', 431, 428, 0.05, 1.1, 0.003); v.air(0, 0.12, 0.05, 1200, 400, 'bandpass', 1.4); },
  bonesong: (v) => { const S = [131, 165, 196, 262], a = S[Math.floor(v.r * 4)], b = S[Math.floor(v.r * 7.9) % 4]; for (const [t, f] of [[0, a], [1.3, b]]) { v.tone(t, 'sine', f, f * 1.01, 0.1, 1.4, 0.5); v.air(t, 0.035, 1.2, f * 3, f * 2.5, 'bandpass', 2, 0.5); } },
  rattle: (v) => { const n = 4 + Math.floor(v.r * 5); for (let i = 0; i < n; i++) { const t = i * 0.07 + (i % 3) * 0.03; v.tone(t, 'triangle', 900 + ((i * 7) % 5) * 130, 700, 0.045, 0.05, 0.001); v.air(t, 0.03, 0.015, 3200, 2000, 'bandpass', 4); } },
  hush: (v) => { for (let i = 0; i < 5; i++) v.bell(i * 0.42, [84, 81, 79, 76, 72][i], 0.07); v.air(0, 0.06, 2.4, 900, 400, 'bandpass', 0.8, 0.8); },
});
for (let n = 0; n < 8; n++) voices({ ['tooth' + n]: (v) => { const f = 262 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][n] / 12); v.tone(0, 'sine', f, f, 0.3, 0.42, 0.002); v.tone(0, 'triangle', f * 3.9, f * 3.9, 0.07, 0.09, 0.001); v.air(0, 0.1, 0.02, 2600, 1400, 'bandpass', 2); } });
const night = (g: Game) => g.env.day < 0.23 || g.env.day > 0.77;
const next = (k: string, n: number) => { const v = ((memo[K + k] ?? -1) + 1) % n; memo[K + k] = v; return v; };

export const MARROW_DEEDS: Record<string, Deed> = {
  /** One finger of the hand. The ring finger only coughs. */
  marrowflute(g, s, i, mine) {
    const t = now(g), step = t - (memo[K + 'last'] ?? -1e5) > 14 ? 0 : memo[K + 'step'] ?? 0; memo[K + 'last'] = t; memo[K + 'blow' + s.n] = t || 0.01; sound.play('flute' + s.n, s.x, s.y + 1.5, s.z, 1.4); g.view.parts.smoke(s.x, s.y + 1.6, s.z, 0.3, 0.5, 0.2, 0.25);
    if (s.n !== TUNE[step]) { const again = s.n === TUNE[0]; memo[K + 'step'] = again ? 1 : 0; if (step > 0) { memo[K + 'bad'] = t; setTimeout(() => sound.play('fluteno', i.x + 57, s.y + 2, i.z + 51, 1), 500); } if (mine) { if (s.n === 3) g.hud.toast('The ring finger coughs. There is sand in it.'); else if (step > 1) g.hud.toast(again ? 'Not that one. But it would do nicely as a beginning.' : 'The hand sighs. From the beginning, then.'); } return; }
    const n = step + 1; memo[K + 'step'] = n; if (n < TUNE.length) return; memo[K + 'step'] = 0; const was = memo[K + 'heart'] === 1; memo[K + 'heart'] = 1;
    setTimeout(() => { sound.play('beat', i.x + 38, 4, i.z + 12, 2); g.view.shake = Math.max(g.view.shake, 0.2); }, 900); if (!was) setTimeout(() => sound.play('amber', i.x + 38, 4, i.z + 12, 2), 1700); if (mine) { sound.play('win'); g.hud.banner(was ? 'It hums along' : 'Something under the ribs opens', was ? 'It knows this one.' : 'The heart was listening. Go and look.'); secret(g, i, 0); }
  },
  marrowread(g, s, _i, mine) { sound.play('clack', s.x, s.y + 1, s.z); if (!mine) return; pages('marrow', TEXT); page(g, 'marrow', s.n); },
  marrowheart(g, s, _i, mine) { sound.play('beat', s.x, s.y + 1, s.z, 1.5); setTimeout(() => sound.play('beat', s.x, s.y + 1, s.z, 1.1), 1500); g.view.shake = Math.max(g.view.shake, 0.06); if (mine) g.hud.toast(memo[K + 'heart'] === 1 ? 'Wide open. The beetle has the better half.' : night(g) ? 'One beat. A long pause. One more. It is in no hurry.' : 'Warm as bread. It seems to be waiting for a tune.'); },
  /** Every tooth has its note. */
  marrowteeth(g, s) { const n = next('tooth', 14); for (const [k, d] of [[0, 0], [2, 130]]) { const q = n + k; setTimeout(() => sound.play('tooth' + (q < 8 ? q : Math.max(0, 14 - q)), s.x, s.y + 2, s.z, 1.3), d); } g.view.parts.spark(s.x, s.y + 1.6, s.z, 4, 1, 0.95, 0.8); },
  marrowrib(g, s, _i, mine) { sound.play('ribgong', s.x, s.y + 1, s.z, 1.7); g.view.shake = Math.max(g.view.shake, 0.08); if (mine && next('rib', 3) === 0) g.hud.toast('The whole chest answers. Somewhere below, sand runs out of a vertebra.'); },
  marrowcrab(g, s, _i, mine) { sound.play('rattle', s.x, s.y, s.z, 1.4); const n = next('crab', 5); if (mine) g.hud.toast(['The crab in the teacup takes your button and gives you a wet look.', 'Your button is now worth one bell. You do not get the bell.', 'The crab in the boot bids two pebbles. Somebody gasps, sideways.', 'The market closes. The market opens. Everyone has moved one shell on.', 'You get a button for it. It is your button.'][n]); },
  /** A flower for the small one. By night it gives something back. */
  marrowflower(g, s, i, mine) { const x = i.x - 38, z = i.z + 57; memo[K + 'flower'] = now(g) || 0.01; sound.play('hush', x, s.y + 0.5, z, 1.2); for (let k = 0; k < 6; k++) g.view.parts.spark(x + Math.cos(k) * 1.6, s.y + 0.4, z + Math.sin(k) * 1.6, 3, 0.6, 0.95, 1); if (!mine) return; if (!night(g)) { g.hud.toast('One more flower in the ring. Small ones sleep deepest by day. Come back after dark.'); return; } g.hud.banner('It turns over in its sleep', 'Something was lying under it. It wants you to have that.'); secret(g, i, 1); },
  marrowamber(g, s, _i, mine) { sound.play('capnote', s.x, s.y + 1, s.z, 0.8); if (mine) g.hud.toast(['A gnat, mid-sentence.', 'A feather of a bird that nobody has met.', 'A bubble of very old air. It looks relaxed.', 'A single ant, carrying something. It nearly made it.', 'Another, smaller, lump of amber.'][next('amber', 5)]); },
};
