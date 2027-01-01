import { sound, voices } from '../../../core/audio';
import { inForge, MOULDS, TUNE } from '../../../world/isles/fire/kettle';
import type { Game } from '../../../game';
import type { Spot } from '../../../world/isle';
import type { Deed } from '../../deeds';
import { memo, now, page, pages, secret } from '../../deeds';

const K = 'Kettle Isle/', get = (k: string) => memo[K + k] ?? 0, set = (k: string, v: number) => { memo[K + k] = v; };
/** Seconds since something happened. */ const ago = (g: Game, k: string) => now(g) - (memo[K + k] || -1e5);
/** Heat of the forge: every breath of the bellows adds a third, and it cools by itself. */
const heat = (g: Game) => Math.max(0, get('heat') - (now(g) - get('heatAt')) * 0.012);

voices({
  kettlerumble: (v) => { v.tone(0, 'sine', 46, 31, 0.5, 2.6, 0.6); v.air(0.1, 0.34, 2.4, 110, 60, 'lowpass', 0.8, 0.7); v.air(0.9, 0.12, 1.1, 300, 120, 'bandpass', 1.2, 0.3); },
  kettledrip: (v) => { const f = 700 + v.r * 500; for (let i = 0; i < 3; i++) v.tone(i * (0.16 + v.r * 0.1), 'sine', f * (1 + i * 0.12), f * 1.9, 0.05, 0.07, 0.004); },
  kettleanvil: (v) => { v.air(0, 0.4, 0.09, 2600, 900, 'bandpass', 0.8); v.tone(0, 'sine', 120, 62, 0.5, 0.35); for (const [f, a, d] of [[523, 0.3, 2.2], [1247, 0.2, 1.5], [1980, 0.13, 1.0], [3120, 0.07, 0.6]]) v.tone(0.005, 'sine', f * (1 + v.r * 0.006), f, a, d, 0.003); },
  kettledunk: (v) => { v.tone(0, 'sine', 150, 96, 0.5, 0.24, 0.003); v.tone(0, 'triangle', 233, 205, 0.22, 0.3, 0.003); v.tone(0.01, 'sine', 611, 590, 0.1, 0.16, 0.003); v.air(0, 0.3, 0.07, 900, 300, 'bandpass', 1); },
  kettlebreath: (v) => { v.air(0, 0.34, 0.7, 260, 820, 'bandpass', 0.9, 0.18); v.air(0.5, 0.3, 0.9, 120, 260, 'lowpass', 0.8, 0.2); v.tone(0, 'sawtooth', 84, 62, 0.03, 0.4, 0.1); },
  kettlepour: (v) => { v.air(0, 0.3, 3, 240, 420, 'lowpass', 1, 0.3); for (let i = 0; i < 9; i++) v.tone(0.1 + i * 0.27 + v.r * 0.1, 'sine', 150 + ((i * 37) % 60), 90, 0.08, 0.16, 0.02); },
  ...Object.fromEntries([38, 45, 50, 54, 57].map((n, i) => [`kettlepipe${i}`, (v: Parameters<Parameters<typeof voices>[0][string]>[0]) => { const f = 440 * Math.pow(2, (n - 69) / 12); v.air(0, 0.2, 1.3, f * 2, f * 2.05, 'bandpass', 14, 0.12); v.air(0, 0.07, 1.0, 3200, 2600, 'highpass', 0.5, 0.06); v.tone(0, 'triangle', f * 0.99, f, 0.2, 1.5, 0.12); v.tone(0, 'sine', f * 2, f * 2.003, 0.07, 1.3, 0.16); v.tone(0.02, 'sine', f * 3, f * 3, 0.025, 1.0, 0.2); }])),
});

const TABLETS: [string, string][] = [
  ['First tablet of the smiths', 'FIRE IS A LAZY ANIMAL.\nOne breath and it opens an eye. Three good breaths, quickly, and it gets up.\nUse both bellows. Your arms will complain. They always do.'],
  ['Second tablet of the smiths', 'OF THE THREE GATES\nThe wave pours an anchor, for those who wish to stay.\nThe star pours a spoon, for those who wish to eat.\nThe moon pours a key, for those who have been locked out again.'],
  ['Third tablet of the smiths', 'A HOT KEY OPENS NOTHING.\nLet it drink first. Then hold it up where the door can see it, and do not stand in the way.\n\nPS: whoever took the big spoon, we know it was you.'],
];
const TAGS: [string, string][] = [['Tags, in five kinds of handwriting', 'BELL, LARGE. Says “dunk”.\nSWORD. Cooled too quickly and took it personally.\nWHEEL. Nobody remembers for which machine. It was a big one.\nNAILS. No wall was ever that thick.\nFORK. We do not talk about the fork.']];
const SOUP = ['Onion, mostly. And something that winked.', 'It has improved. Or you have got worse.', 'Hot, brown and friendly. You feel better.', 'A button! Whose button? Best not ask.'];
const say = (g: Game, mine: boolean, t: string, cls = '') => { if (mine) g.hud.toast(t, cls); };

export const KETTLE_DEEDS: Record<string, Deed> = {
  /** A low pipe of the organ: it sings when one steps on it. The night song, played back, opens something. */
  kettlepipe: (g, s, i, mine) => { const n = s.n; set('key', n); set('keyAt', now(g)); set('hand', now(g)); sound.play('kettlepipe' + n, s.x, s.y + 3, s.z, 1.3); g.view.parts.smoke(s.x, s.y + 0.2, s.z, 0, 1, 0, 0.5); const at = ago(g, 'tuneAt') < 12 ? get('tune') : 0, ok = TUNE[at] === n ? at + 1 : TUNE[0] === n ? 1 : 0; set('tune', ok); set('tuneAt', now(g)); if (ok === TUNE.length) { set('tune', 0); sound.play('rise', s.x, s.y, s.z); if (mine) { secret(g, i, 0); g.hud.banner('The organ is pleased', 'Something slides out between the pipes.'); } } },
  kettletablet: (g, s, _i, mine) => { sound.play('clack', s.x, s.y + 1, s.z); if (!mine) return; pages('kettle', TABLETS); page(g, 'kettle', s.n); },
  /** Three breaths within half a minute make the fire hot enough. */
  kettlebellows: (g, s, _i, mine) => { if (ago(g, 'pump' + s.n) < 1.1) return; const h = Math.min(1.25, heat(g) + 0.36); set('pump' + s.n, now(g)); set('heat', h); set('heatAt', now(g)); sound.play('kettlebreath', s.x, s.y + 1, s.z, 1.2); if (h > 0.95) sound.play('kettlerumble', s.x, s.y + 2, s.z, 0.8); say(g, mine, h < 0.5 ? 'The fire opens one eye.' : h < 0.95 ? 'The fire sits up.' : 'The fire is wide awake. Now, quickly: a gate!'); },
  /** A gate lets the melt run into its mould, if it is hot enough. */
  kettlesluice: (g, s, _i, mine) => { const t = now(g); if (get('hot')) { sound.play('thud', s.x, s.y, s.z); say(g, mine, 'One mould at a time. This one is still glowing.'); return; } if (heat(g) < 0.8) { sound.play('clack', s.x, s.y, s.z); say(g, mine, 'Only a sulky red crust. The fire wants more breath.'); return; } set('gate', s.n + 1); set('cast', s.n + 1); set('hot', 1); set('pour', t); set('heat', 0.3); set('heatAt', t); sound.play('crank', s.x, s.y, s.z); sound.play('kettlepour', s.x, s.y, s.z, 1.3); say(g, mine, 'It runs! Let it fill the mould, then give it water.'); },
  /** Cold water on hot iron. The key opens the vault; the others are at least good work. */
  kettlequench: (g, s, i, mine) => {
    sound.play('splash', s.x, s.y + 1, s.z); if (!get('hot') || ago(g, 'pour') < 4) { say(g, mine, get('hot') ? 'Not yet. Let the mould fill first.' : 'Cold water, and nothing to cool with it.'); return; }
    const c = get('cast'); set('hot', 0); set('cold', now(g)); set('gate', 0); sound.play('sizzle', s.x, s.y, s.z, 1.6); const f = MOULD(s, c - 1); for (let k = 0; k < 7; k++) g.view.parts.smoke(f[0] + Math.sin(k * 2.4) * 0.8, s.y + 0.4, f[1] + Math.cos(k * 2.4) * 0.8, 0, 1.6, 0, 1.2);
    if (c === 2) { if (!get('vault')) sound.play('win'); set('vault', 1); sound.play('crank', s.x, s.y, s.z); if (mine) { secret(g, i, 1); g.hud.banner('The smiths’ key', 'It is cold, it is black, and behind you a door has noticed.'); } } else say(g, mine, c === 1 ? 'A very fine anchor. It opens nothing at all.' : 'A very fine spoon, for a very large mouth. Not a key.');
  },
  /** Supper in the kettle. */
  kettlesoup: (g, s, _i, mine) => { sound.play('kettledrip', s.x, s.y + 1, s.z, 2); if (!mine) return; const n = get('soup'); set('soup', n + 1); g.player.hp = Math.min(100, g.player.hp + 30); g.hud.toast(SOUP[n % SOUP.length]); },
  /** The bell that never went to church. */
  kettledunk: (g, s, _i, mine) => { const n = get('dunk'); set('dunk', n + 1); set('dunkAt', now(g)); sound.play('kettledunk', s.x, s.y + 1.5, s.z, 1.5); for (let k = 0; k < 5; k++) g.view.parts.smoke(s.x + Math.sin(k * 2.4) * 1.2, s.y + 2.6, s.z + Math.cos(k * 2.4) * 1.2, 0, -0.5, 0, 0.5); say(g, mine, ['“Dunk”, says the bell.', '“Dunk.” It is doing its best.', '“Dunk.” Somewhere a smith hides his face.'][n % 3]); },
  kettletags: (g, s, _i, mine) => { sound.play('clack', s.x, s.y + 1, s.z); if (!mine) return; pages('kettletags', TAGS); page(g, 'kettletags', 0); },
  kettlepots: (g, s, _i, mine) => { sound.play('clack', s.x, s.y + 1, s.z); say(g, mine, '“Stand ON it when it spits. Bend your knees. Think of something nice.”'); },
  /** The seat on the crag, with a view and somebody's savings under it. */
  kettleperch: (g, _s, i, mine) => { const was = get('perch'); set('perch', 1); if (!mine) return; g.player.emote = 'sit'; if (!was) { secret(g, i, 2); g.hud.toast('There is something taped under the seat.'); } },
};
/** Middle of a mould, seen from the chain that waters it. */
const MOULD = (s: Spot, n: number): [number, number] => { const c = inForge(-6.4, 9.6), q = inForge(MOULDS[n][0], MOULDS[n][1]); return [s.x + q[0] - c[0], s.z + q[1] - c[1]]; };
