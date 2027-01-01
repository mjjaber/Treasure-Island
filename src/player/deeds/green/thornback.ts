import type { Game } from '../../../game';
import type { Spot } from '../../../world/isle';
import { sound, voices } from '../../../core/audio';
import { Deed, memo, now, page, pages, secret } from '../../deeds';

/** The song of the three drums: which drum, and whether the line says REST after it. The glow of a drum lasts GLOW seconds. */
const SONG: [number, boolean][] = [[0, false], [0, true], [2, false], [1, true], [0, false]], GLOW = 2.3, K = 'Thornback/';
const TEXT: [string, string][] = [
  ['A standing stone', 'THREE VOICES, ONE DOOR.\nStrike the next drum while the last one still glows.\nBut where the song says REST, keep your hands still until the glow is gone.\nThe song begins where the water shuts the door behind you. It ends where the neighbours live upstairs.\n(Scratched below, with a knife: I have tried just knocking. No.)'],
  ['Painted behind the water', 'A toad. A toad. Then a circle with a line through it, which is how they wrote REST.\nUnderneath, a row of very small people, running. They are either dancing or late.\n(After this the wall is too wet to hold paint.)'],
  ['Carved on a board, upstairs', 'I hear those drums from up here whenever some fool finds them. I know the end by heart:\nBIRD. MONKEY. REST. TOAD.\nThe beginning is down by the waterfall and none of my business.\nPS: Wipe your feet. It is a long way to sweep.'],
  ['The Painted Room', 'First wall: it comes out of the sea, and everyone is cross about the waves.\nSecond wall: somebody has the idea with the drums. It lies down to listen.\nThird wall: it is asleep. Trees grow on it. Nobody can remember which hill it was.\nThe last painter has signed with a toad.'],
  ['A board on the beach', 'WELCOME TO THORNBACK.\nPlease do not shout.\nPlease do not ring, bang, or blow anything near the long hill.\nPlease do not ask why.'],
];
voices({
  drum0: (v) => { v.tone(0, 'sine', 92, 46, 0.55, 0.9, 0.003); v.tone(0, 'triangle', 184, 88, 0.16, 0.25, 0.002); v.air(0, 0.2, 0.06, 420, 160, 'lowpass', 1); v.tone(0.02, 'sine', 47, 44, 0.3, 1.6, 0.02); },
  drum1: (v) => { v.tone(0, 'sine', 165, 98, 0.45, 0.6, 0.003); v.tone(0, 'triangle', 330, 190, 0.13, 0.18, 0.002); v.air(0, 0.16, 0.05, 900, 300, 'bandpass', 1.2); },
  drum2: (v) => { v.tone(0, 'sine', 294, 208, 0.36, 0.4, 0.002); v.tone(0, 'triangle', 588, 392, 0.12, 0.12, 0.002); v.air(0, 0.14, 0.035, 2200, 900, 'bandpass', 1.6); },
  drumno: (v) => { v.tone(0, 'triangle', 120, 52, 0.3, 0.3, 0.004); v.air(0, 0.3, 0.22, 500, 90, 'lowpass', 0.8); v.tone(0.16, 'triangle', 98, 44, 0.25, 0.4, 0.004); },
  grind: (v) => { for (let i = 0; i < 9; i++) v.air(i * 0.28 + v.r * 0.05, 0.3, 0.34, 210 - i * 9, 90, 'lowpass', 1.4, 0.04); v.tone(0, 'sine', 38, 33, 0.4, 2.8, 0.3); v.air(2.6, 0.5, 0.5, 260, 60, 'lowpass', 1); },
  snore: (v) => { v.air(0, 0.2, 1.9, 90, 210, 'lowpass', 2.4, 1.3); v.tone(0.1, 'sawtooth', 41, 47, 0.05, 1.6, 0.8); v.air(2.5, 0.16, 2.2, 260, 80, 'lowpass', 1.5, 0.5); },
  whoop: (v) => { const n = 3 + Math.floor(v.r * 3); for (let i = 0; i < n; i++) v.tone(i * 0.27, 'sine', 380 + i * 45, 760 + i * 70, 0.06 + i * 0.012, 0.2, 0.05); v.tone(n * 0.27, 'sine', 900, 480, 0.08, 0.5, 0.05); },
  clicker: (v) => { const n = 5 + Math.floor(v.r * 6), f = 2600 + v.r * 1500; for (let i = 0; i < n; i++) v.air(i * 0.055, 0.045, 0.02, f, f * 0.9, 'bandpass', 9); },
  sneeze: (v) => { v.air(0, 0.22, 0.8, 200, 900, 'bandpass', 1, 0.7); v.air(0.95, 0.75, 0.7, 1400, 180, 'lowpass', 0.8, 0.005); v.tone(0.95, 'sine', 120, 38, 0.5, 0.9, 0.005); },
  purr: (v) => { for (let i = 0; i < 16; i++) v.tone(i * 0.075, 'sine', 46, 40, 0.22 * Math.sin(((i + 1) / 17) * Math.PI), 0.07, 0.01); },
  knock: (v) => { for (const i of [0, 0.22]) { v.tone(i, 'triangle', 230, 150, 0.2, 0.09, 0.002); v.air(i, 0.16, 0.04, 900, 400, 'bandpass', 2); } },
  knockback: (v) => { for (const i of [0, 0.25, 0.62]) { v.tone(i, 'sine', 128, 92, 0.24, 0.16, 0.004); v.air(i, 0.1, 0.06, 300, 160, 'lowpass', 1); } },
  capnote: (v) => { const s = [0, 3, 5, 7, 10, 12][Math.floor(v.r * 6)]; v.bell(0, 64 + s, 0.13); v.bell(0.12, 71 + s, 0.06); v.air(0, 0.05, 0.3, 1500, 500, 'bandpass', 1, 0.05); },
});
const night = (g: Game) => g.env.day < 0.23 || g.env.day > 0.77;
const say = (g: Game, n: number) => { pages('thorn', TEXT); page(g, 'thorn', n); };
export const THORN_DEEDS: Record<string, Deed> = {
  /** Strike a drum: the right one, at the right moment after the last one. */
  thorndrum(g, s, i, mine) {
    const t = now(g), step = memo[K + 'beat'] ?? 0, last = memo[K + 'last'] ?? -1e5, gap = t - last, solved = memo[K + 'door'] === 1; memo[K + 'last'] = t; memo[K + 'hit' + s.n] = t || 0.01; sound.play('drum' + s.n, s.x, s.y + 1, s.z, 1.5); g.view.parts.spark(s.x, s.y + 1, s.z, 6, 1, 0.7, 0.3); g.view.shake = Math.max(g.view.shake, s.n ? 0.05 : 0.12);
    const late = gap > 12, rest = step > 0 && SONG[step - 1][1], good = step === 0 || late ? s.n === SONG[0][0] : s.n === SONG[step][0] && (rest ? gap > GLOW - 0.15 : gap < GLOW + 0.35);
    if (!good) { if (step > 0 && !late) { memo[K + 'bad'] = t; setTimeout(() => sound.play('drumno', s.x, s.y + 1, s.z, 1.1), 150); if (mine && step > 1) g.hud.toast(s.n !== SONG[step][0] ? 'Wrong voice. The lights over the door go out.' : rest ? 'Too soon: the last drum was still glowing.' : 'Too late: the glow was gone.'); } memo[K + 'beat'] = 0; return; }
    const n = late ? 1 : step + 1; memo[K + 'beat'] = n; if (n < SONG.length) { setTimeout(() => sound.play('bell' + Math.min(2, n - 1), s.x, s.y + 3, s.z, 0.5), 120); return; }
    memo[K + 'beat'] = 0; if (!solved) { memo[K + 'door'] = 1; sound.play('grind', i.x + 42, 14, i.z - 12, 1.6); g.view.shake = Math.max(g.view.shake, 0.35); setTimeout(() => sound.play('snore', s.x, s.y + 1, s.z, 1.4), 2600); } if (mine) { g.hud.banner('The door lies down', solved ? 'It was open already, but that was beautifully played.' : 'Up the worn steps. Mind your head.'); sound.play('win'); secret(g, i, 0); }
  },
  thornread: (g, s, _i, mine) => { sound.play('clack', s.x, s.y + 1, s.z); if (mine) say(g, s.n); },
  /** It is asleep. By night a tickle makes it sneeze, and things come out. */
  thornnose(g, s, i, mine) {
    const t = now(g), x = i.x + 88, y = 3.2, z = i.z + 95.5; if (t - (memo[K + 'nose'] || -1e5) < 6) return; memo[K + 'nose'] = t || 0.01; if (!night(g)) { sound.play('purr', x, y, z, 1.4); g.view.shake = Math.max(g.view.shake, 0.1); if (mine) g.hud.toast('A rumble, deep down. It is fast asleep. Perhaps it sleeps lighter at night.'); return; }
    sound.play('sneeze', x, y, z, 1.8); setTimeout(() => { g.view.shake = Math.max(g.view.shake, 0.4); for (let k = 0; k < 14; k++) g.view.parts.smoke(x + Math.random() * 2, y - 0.3, z - 1, 2 + Math.random() * 3, 0.5 + Math.random(), -1 + Math.random() * 2, 0.5); }, 950); if (mine) { setTimeout(() => g.hud.banner('Bless you', 'Something round came out. Best not to think about from where.'), 1300); secret(g, i, 1); }
  },
  thornegg(g, s, _i, mine) { const t = now(g); sound.play('knock', s.x - 1, s.y + 1, s.z, 1.2); if (!night(g)) { if (mine) g.hud.toast('Solid stone. Warm solid stone.'); return; } memo[K + 'egg'] = t || 0.01; setTimeout(() => sound.play('knockback', s.x, s.y + 1, s.z, 1.3), 900); setTimeout(() => sound.play('knockback', s.x + 2, s.y + 1, s.z + 2, 0.8), 1700); if (mine) setTimeout(() => g.hud.toast('Something knocked back. Twice.'), 2000); },
  thorncap(g, s) { memo[K + 'cap'] = now(g); sound.play('capnote', s.x, s.y + 2, s.z, 1); for (let k = 0; k < 3; k++) g.view.parts.spark(s.x + Math.random() * 2 - 1, s.y + 2.2, s.z + Math.random() * 2 - 1, 5, 0.4, 1, 0.8); },
  thornglass(g, _s, i, mine) { if (!mine) return; sound.play('click'); const L = ['Three sails, a whale, and somebody fishing with the wrong end of the rod.', 'You can see your own ship. Somebody left a lamp on.', 'Down there is the temple. From up here it looks like a cake.', 'A gull looks back at you, much bigger than expected.'], n = (memo[K + 'glass'] = (memo[K + 'glass'] ?? -1) + 1); g.hud.toast(night(g) ? 'Lamps on the water, all the way out. And the eye at the end of the beach is open.' : L[n % L.length]); void i; },
};
