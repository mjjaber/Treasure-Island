import type { Deed } from '../../deeds';
import { sound, voices } from '../../../core/audio';
import { OM } from '../../../world/isles/blossom/molar';
import { memo, now, secret } from '../../deeds';

const K = (k: string) => `Old Molar/${k}`, SCALE = [57, 60, 62, 64, 67, 69, 72];
/** Where the stone hand points now: one of the twelve signs. */
export const hour = () => (8 + (memo[K('hand')] ?? 0)) % 12;
const pipe = (v: Parameters<Parameters<typeof voices>[0][string]>[0], at: number, n: number, k: number, d: number) => { const f = 440 * 2 ** ((n - 69) / 12); v.tone(at, 'sine', f * 0.99, f, k, d, 0.18); v.tone(at, 'triangle', f * 2, f * 2.005, k * 0.16, d * 0.8, 0.24); v.air(at, k * 0.5, d, f * 2, f * 2.1, 'bandpass', 7, 0.15); };
voices({
  omflute: (v) => { const a = Math.floor(v.r * 5); pipe(v, 0, SCALE[a], 0.022, 1.6); pipe(v, 1.1, SCALE[(a + 2) % 7], 0.018, 1.5); if (v.r > 0.5) pipe(v, 2.2, SCALE[(a + 4) % 7], 0.016, 2.4); },
  ombird: (v) => { v.tone(0, 'sawtooth', 240, 190, 0.014, 0.22, 0.03); v.tone(0.3, 'sawtooth', 220, 260, 0.01, 0.16, 0.03); },
  omdust: (v) => { v.air(0, 0.012, 2.4, 500 + v.r * 500, 1400, 'bandpass', 1.4, 0.9); },
  omdrum: (v) => { for (const a of [0, 0.5, 0.75, 1.5, 2, 2.25]) { v.tone(a, 'sine', 110, 62, 0.05, 0.24); v.air(a, 0.01, 0.05, 300, 160, 'lowpass', 1); } },
  omgrind: (v) => { v.air(0, 0.14, 0.9, 130, 240, 'lowpass', 1.2, 0.1); v.air(0.05, 0.05, 0.8, 700, 480, 'bandpass', 2, 0.1); v.tone(0.86, 'sine', 90, 52, 0.16, 0.24); v.air(0.86, 0.1, 0.1, 420, 200, 'lowpass', 1); },
  omgong: (v) => { for (const [m, k, d] of [[1, 0.13, 3.2], [2.03, 0.06, 2.4], [2.76, 0.05, 1.8], [4.1, 0.025, 1]]) v.tone(0, 'sine', 98 * m, 97.4 * m, k, d); v.air(0, 0.08, 0.08, 900, 300, 'bandpass', 1); },
  omyes: (v) => { [45, 52, 57, 61, 64, 69, 73, 76, 81].forEach((n, k) => v.bell(0.2 + k * 0.13, n + 12, 0.1)); v.air(0, 0.08, 2.6, 160, 900, 'bandpass', 0.8, 1); },
  omrock: (v) => { for (let k = 0; k < 5; k++) { v.tone(k * 0.42, 'sine', 76, 44, 0.13 / (1 + k * 0.5), 0.2); v.air(k * 0.42, 0.06 / (1 + k * 0.5), 0.12, 380, 190, 'lowpass', 1); } },
  omsip: (v) => { for (let k = 0; k < 4; k++) v.tone(k * 0.14, 'sine', 420 + k * 60, 620 + k * 70, 0.025, 0.1); v.bell(0.7, 93, 0.03); },
  ...Object.fromEntries(SCALE.map((n, k) => [`ompipe${k}`, (v) => pipe(v, 0, n, 0.09, 1.8)])) as Record<string, (v: Parameters<Parameters<typeof voices>[0][string]>[0]) => void>,
});
const PAINT: [string, string][] = [
  ['The first wall', 'Nine lamps, all the way round the sea. Next to every lamp stands a very small person. They are all waving.'],
  ['The second wall', 'The ninth lamp is black. A hand as big as a hill lies over it. In the corner somebody has painted themselves, running here.'],
  ['The last wall', 'Twelve stones, and a finger of stone in the middle. Where it points, the paint has come off.\n\nUnder it somebody has scratched: “We stopped it at the hour the lamp went out. Three stones on from the fish, the way the sun goes.”'],
];
/** What the stones say when it is not the right hour. */
const WRONG = ['Breakfast, says the stone.', 'Early. The bird agrees.', 'Close to lunch. Something is missing. Three somethings.', 'Time to wash your hands, says the stone.', 'High water, says the stone, and is right.', '', 'The boat has left, says the stone.', 'Time for going round in circles.', 'Too late for the sun, too early for wishes.', 'Sideways o’clock.', 'Not now, says the stone. Come back when it is dark.', 'Time to light the lamp. If only.'];
const TUNE = [0, 2, 4, 5, 4, 2, 3, 1, 0, 4, 6, 5];
const count = (k: string) => (memo[K(k)] = (memo[K(k)] ?? 0) + 1) - 1;
export const MOLAR_DEEDS: Record<string, Deed> = {
  ompaint: (g, s, _i, mine) => { sound.play('omdust', s.x, s.y + 1, s.z, 2); if (!mine) return; const night = s.n === 2 && g.view.sky.night > 0.5; g.menus.read(PAINT[s.n][0], PAINT[s.n][1] + (night ? '\n\nAnd now that it is dark, another picture shines through between the colours: the finger on the moon, and under it something small and round.' : s.n === 2 ? '\n\nThere is a large empty patch beside it. Who paints a large empty patch?' : '')); },
  omwall: (g, _s, _i, mine) => { if (!mine) return; sound.play('clack'); g.menus.read('Scratched into the clay', 'The ninth lamp has gone out. We have all gone down to the coast. Somebody must show the ships where the rocks are, and we have a great many candles.\n\nWe stopped the stone finger at that hour, so that nobody forgets. What we could not carry is under it.\n\nPlease water the cactus. No, really. Once is enough.'); },
  omhand(g, s, i, mine) { memo[K('hand')] = ((memo[K('hand')] ?? 0) + 1) % 12; memo[K('turned')] = now(g); const x = i.x + OM.dial.x, z = i.z + OM.dial.z; sound.play('omgrind', x, s.y + 1, z); for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28; g.view.parts.add(x + Math.cos(a) * 1.4, s.y + 0.5, z + Math.sin(a) * 1.4, Math.cos(a) * 0.5, 0.3, Math.sin(a) * 0.5, 0.16, 1.2, 0.85, 0.72, 0.5, 0.4, 0.2, 0); } if (mine) g.hud.toast(`The finger points at the ${OM.signs[hour()]}.`); },
  omring(g, s, i, mine) {
    const h = hour(), night = g.view.sky.night > 0.5, x = i.x + OM.dial.x, z = i.z + OM.dial.z; memo[K('gong')] = now(g); sound.play('omgong', s.x, s.y + 1.2, s.z, 1.3);
    const good = (k: 'won' | 'moon', n: number, a: string, b: string) => { const t = now(g), first = t - (memo[K(k + 'paid')] || -1e5) > 1800; if (first) memo[K(k + 'paid')] = t || 1; memo[K(k)] = t || 1; setTimeout(() => sound.play('omyes', x, s.y + 1, z, 1.3), 700); g.view.flashAt(x, s.y + 2, z, 1, 0.8, 0.45, 5); for (let q = 0; q < 50; q++) { const e = Math.random() * 6.28, r = 7.4; g.view.parts.add(x + Math.cos(e) * r, s.y + 0.6, z + Math.sin(e) * r, 0, 1.5 + Math.random() * 2, 0, 0.09, 2, 1, 0.8, 0.4, 0.9, -0.03, -0.2); } if (mine) { g.hud.banner(a, first ? b : 'The stone remembers you. It hums a little.'); if (first) secret(g, i, n); } };
    if (h === OM.answer) good('won', 0, 'The hour the lamp went out', 'The eye opens. Twelve stones hum, and the floor gives back what was left here.'); else if (h === OM.night && night) good('moon', 1, 'The hour of the moon', 'The finger is silver now, and something small and round rolls out from under it.'); else if (mine) g.hud.banner('The stone says no', h === OM.night ? WRONG[10] : WRONG[h]);
  },
  ombow: (g, s, _i, mine) => { memo[K('bow')] = now(g); sound.play('ombird', s.x, s.y + 1, s.z, 2); setTimeout(() => sound.play('ombird', s.x + 2, s.y + 1, s.z - 2, 1.6), 900); if (mine) { g.player.emote = 'wave'; g.hud.banner('You bow. They all bow back', ['“After you,” says their silence. They have never been so well treated.', 'The chairman makes a note: not yet. He underlines it twice.', 'One of them offers you a seat. It is a bone. It is meant kindly.'][count('bows') % 3]); } },
  ompush: (g, s, _i, mine) => { memo[K('push')] = now(g); sound.play('omrock', s.x, s.y + 2, s.z, 1.3); if (mine) g.hud.banner('It moves. Everything stops breathing', ['It comes back. It always comes back. You wipe your forehead.', 'Somebody has carved a tally at its foot: 4,112 pushes. You add one.', 'For a moment it thinks about it. Then it stays. Good rock.'][count('pushes') % 3]); },
  omflute: (g, s, _i, mine) => { const n = count('pipe'); memo[K('blow')] = now(g); memo[K('tone')] = TUNE[n % 12] % 5; sound.play('ompipe' + TUNE[n % 12], s.x + 1.5, s.y + 2, s.z, 1.3); if (mine && n % 12 === 0) g.hud.toast('You cover a hole. The wind looks for another one.'); if (mine && n % 12 === 11) g.hud.banner('That was a whole tune', 'The wind repeats it, far out over the sea, and gets one note wrong on purpose.'); },
  omdrink: (g, s, _i, mine) => { sound.play('omsip', s.x, s.y + 0.5, s.z); if (mine) g.hud.banner('You drink a little sky', g.view.sky.night > 0.5 ? 'You may have swallowed a star. It is cold, and it tickles.' : 'Cold, and faintly blue. A small cloud goes round your teeth.'); },
};
