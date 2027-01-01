import type { Deed } from '../../deeds';
import { sound, voices } from '../../../core/audio';
import { SH } from '../../../world/isles/blossom/saffron';
import { memo, now, page, pages, secret } from '../../deeds';

const K = (k: string) => `Saffron Hollow/${k}`;
/** Which way each scarecrow looks at first, in eighths of a turn from north over west. */
const FIRST = [1, 7, 6, 5, 3];
/** The eighth a scarecrow looks at now, and whether that is where its fear is. */
export const looks = (n: number) => (((FIRST[n] + (memo[K('c' + n)] ?? 0)) % 8) + 8) % 8, brave = (n: number) => looks(n) === SH.crows[n][2];
voices({
  shrustle: (v) => { for (let k = 0; k < 3; k++) v.air(k * 0.22 + v.r * 0.2, 0.014 + 0.01 * v.r, 0.5, 2400 + v.r * 900, 4200, 'bandpass', 0.7, 0.2); },
  shbuzz: (v) => { const f = 170 + v.r * 50; v.tone(0, 'sawtooth', f, f * 1.12, 0.007, 1.3, 0.3); v.tone(0.5, 'sawtooth', f * 1.1, f * 0.94, 0.006, 0.9, 0.2); },
  shcreak: (v) => { const f = 80 + v.r * 40; v.tone(0, 'sawtooth', f, f * 1.5, 0.012, 0.5, 0.16); v.air(0, 0.014, 0.5, 420, 640, 'bandpass', 9, 0.14); },
  /** three knocks on old wood, from inside */
  shknock: (v) => { for (const a of [0, 0.24, 0.62]) { v.tone(a, 'sine', 190, 110, 0.1, 0.1); v.air(a, 0.06, 0.05, 900, 400, 'bandpass', 2); } },
  shturn: (v) => { v.tone(0, 'sawtooth', 120, 210, 0.03, 0.4, 0.05); v.air(0, 0.07, 0.35, 520, 800, 'bandpass', 7, 0.05); v.air(0.36, 0.09, 0.07, 340, 200, 'lowpass', 1); },
  shbrave: (v) => { [67, 71, 74].forEach((n, k) => v.bell(k * 0.11, n, 0.09)); },
  shall: (v) => { [62, 66, 69, 74, 78, 81, 86].forEach((n, k) => v.bell(k * 0.12, n, 0.1)); v.air(0.3, 0.04, 1.6, 2400, 4600, 'bandpass', 0.6, 0.5); },
  shmillgo: (v) => { v.tone(0, 'sawtooth', 62, 96, 0.05, 1.1, 0.3); v.air(0.2, 0.06, 1.6, 300, 900, 'bandpass', 1.2, 0.5); v.air(0.1, 0.09, 0.08, 500, 260, 'lowpass', 1); },
  shpress: (v) => { v.tone(0, 'sawtooth', 90, 150, 0.03, 0.6, 0.1); for (let k = 0; k < 10; k++) v.tone(0.5 + k * 0.09, 'sine', 380 + k * 22, 500 + k * 26, 0.018, 0.08); },
  shyip: (v) => { v.tone(0, 'triangle', 620, 980, 0.05, 0.09, 0.01); v.tone(0.13, 'triangle', 760, 520, 0.05, 0.16, 0.01); },
  shsky: (v) => { for (let k = 0; k < 24; k++) v.bell(k * 0.4 - Math.min(k, 8) * 0.02, [74, 78, 81, 85, 86, 90][(k * 5) % 6], 0.035); v.air(0, 0.02, 9, 900, 500, 'bandpass', 5, 1); },
  shhoney: (v) => { v.tone(0, 'sine', 300, 520, 0.04, 0.3, 0.1); v.tone(0.28, 'sine', 420, 340, 0.03, 0.3, 0.05); },
});
const BOOK: [string, string][] = [
  ['Notebook of Tamsin Orrel, keeper', 'I have made five scarecrows, and every one of them has turned out to be afraid of something. I do not know where they get it. Not from me.\n\nThey are calm as long as they can SEE it. Turn them away, and they shake until their hats fall off. So: each must look straight at its own fear. I find it works for people, too.'],
  ['Notebook, on the five', 'The singed one stood too near my brick oven, once.\nThe pecked one knows exactly which tree they sit in.\nThe tied-up one holds on to his hat and glares at the mill.\nThe one with a lamp will not go in under the big tree. It is darker in there than it looks.\nThe veiled one. One sting! It was ONE sting, on the hill, and she has told everybody.'],
  ['Notebook, last page', 'The wind has gone round, and somebody has turned my scarecrows. Children, or the foxes. I have asked the foxes. They all pointed at each other, one after the next, as they do.\n\nI am moving to my sister’s by the sea. If you find this: be kind to the five. I left them something under the field, for the day they are all brave at once.'],
];
const HONEY: [string, string][] = [['It tastes of August', 'And a little of clover, smoke and somebody’s lost afternoon.'], ['It tastes of a long way home', 'One bee looks at you. You put the lid back on.'], ['It tastes of thunder', 'Far away. Not for you.']];
const puff = (g: Parameters<Deed>[0], x: number, y: number, z: number, n: number, c: [number, number, number]) => { for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, v = Math.random() * 1.2; g.view.parts.add(x, y, z, Math.cos(a) * v, 0.6 + Math.random(), Math.sin(a) * v, 0.06 + Math.random() * 0.05, 1.5 + Math.random(), c[0], c[1], c[2], 0.9, 0, 0.05, undefined, 0.6); } };
const count = (k: string) => (memo[K(k)] = (memo[K(k)] ?? 0) + 1) - 1;
export const SAFFRON_DEEDS: Record<string, Deed> = {
  /** One eighth of a turn. When each of the five can see what it is afraid of, the field gives up what it hides. */
  shcrow(g, s, i, mine) {
    const was = brave(s.n); memo[K('c' + s.n)] = (memo[K('c' + s.n)] ?? 0) + 1; memo[K('t' + s.n)] = now(g); sound.play('shturn', s.x, s.y + 1.4, s.z); puff(g, s.x, s.y + 1.4, s.z, 5, [0.9, 0.75, 0.4]); const n = [0, 1, 2, 3, 4].filter(brave).length;
    if (brave(s.n)) { setTimeout(() => sound.play('shbrave', s.x, s.y + 2, s.z), 350); if (mine && n < 5) g.hud.toast(['It can see the oven. It stops shaking.', 'It can see the crows’ tree. It stops shaking.', 'It can see the mill. It stops shaking.', 'It looks into the dark. Its lamp burns steady.', 'It can see the hives. It stops shaking.'][s.n]); } else if (was && mine) g.hud.toast('It starts to shake again.');
    if (n === 5 && !memo[K('won')]) { memo[K('won')] = now(g) || 1; setTimeout(() => sound.play('shall', i.x + SH.field.x, s.y + 2, i.z + SH.field.z, 1.4), 900); for (const [x, z] of SH.crows) puff(g, i.x + x, SH.field.y + 2.4, i.z + z, 16, [1, 0.8, 0.35]); if (mine) { g.hud.banner('All five are brave at once', 'The field sighs, and something wooden comes up between the stalks.'); secret(g, i, 0); } } else if (n < 5) memo[K('won')] = 0;
  },
  shboard: (g, _s, _i, mine) => { if (mine) { sound.play('clack'); g.menus.read('Please!', 'They only shake when they cannot see it.\nEach of them is afraid of one thing. Kindly turn them so that each can keep an eye on its own.\n\nMy notes are in the tree, first floor, by the window.\nT. Orrel'); } },
  shbook: (g, _s, _i, mine) => { sound.play('clack'); if (mine) { pages('shbook', BOOK); page(g, 'shbook', count('book') % BOOK.length); } },
  shsky: (g, s, _i, mine) => { memo[K('sky')] = now(g); sound.play('shsky', s.x, s.y + 1, s.z); if (mine) g.hud.banner('The small sky turns', 'Nine lamps go round the sea. Somebody has scratched one of them out, and then put it back.'); },
  shknock(g, s, _i, mine) {
    sound.play('shknock', s.x, s.y + 1, s.z, 1.2); if (g.view.sky.night < 0.5) { if (mine) g.hud.toast('Nobody answers. It is daytime. Some people sleep.'); return; }
    memo[K('knock')] = now(g); setTimeout(() => sound.play('shknock', s.x - 1, s.y + 0.5, s.z - 1, 0.8), 1700); if (mine) setTimeout(() => g.hud.banner('Somebody knocks back', ['Politely. A light goes on behind the door. It is a very small door.', 'You hear a very small chair being pushed back.', '“We gave at the harvest,” says a very small voice.'][count('knocks') % 3]), 2300);
  },
  shmill: (g, s, _i, mine) => { const go = (memo[K('mill')] = memo[K('mill')] ? 0 : 1); sound.play('shmillgo', s.x, s.y + 4, s.z, 1.3); if (mine) g.hud.banner(go ? 'The sails go round' : 'The sails slow down', go ? 'Inside, two big stones grind a fine, fresh breeze. You can feel it from here.' : 'The mill creaks, and counts what it has made today. Nothing. Excellent.'); },
  shhoney: (g, s, _i, mine) => { sound.play('shhoney', s.x, s.y + 1, s.z); if (mine) g.hud.banner(...HONEY[count('honey') % HONEY.length]); },
  shpress: (g, s, _i, mine) => { memo[K('press')] = now(g); sound.play('shpress', s.x, s.y + 1, s.z); if (mine) g.hud.banner('The press groans', ['Out comes cider, golden, and older than it should be. It is excellent.', 'You turn, it drips. This is the whole secret of cider.', 'A wasp arrives at once. They always know.'][count('pressed') % 3]); },
  /** Scratch all six foxes, and the old one moves her tail. */
  shfox(g, s, i, mine) {
    if (memo[K('foxes')] && now(g) - memo[K('foxes')] > 1800) { memo[K('foxes')] = 0; for (let k = 0; k < 6; k++) memo[K('f' + k)] = 0; } /* they doze off again after a good while */ memo[K('f' + s.n)] = now(g) || 1; sound.play('shyip', s.x, s.y + 0.8, s.z, s.n === 5 ? 0.7 : 1); puff(g, s.x, s.y + 1, s.z, 8, [1, 0.7, 0.3]); const n = [0, 1, 2, 3, 4, 5].filter((k) => memo[K('f' + k)]).length;
    if (n === 6 && !memo[K('foxes')]) { memo[K('foxes')] = now(g) || 1; sound.play('shall', s.x, s.y + 1, s.z); if (mine) { g.hud.banner('All the foxes are awake', 'The old one shifts her tail. She has been lying on something this whole time.'); secret(g, i, 1); } } else if (mine) g.hud.toast(n === 6 ? 'She leans into your hand. Stone is warmer than you would think.' : s.n === 5 && n < 6 ? `One eye opens. She has six in the family, and ${n} awake.` : `Its eyes light up. It goes on pointing. (${n} of 6)`);
  },
};
