import { sound, voices } from '../../../core/audio';
import { BELLS, BURN, CHAPEL, DOOR, FRAME, inChapel, lampOf, THEIRS, WIDOWS } from '../../../world/isles/fire/widows';
import type { Game } from '../../../game';
import type { Deed } from '../../deeds';
import { memo, now, page, pages, secret } from '../../deeds';

const K = 'The Three Widows/', get = (k: string) => memo[K + k] ?? 0, set = (k: string, v: number) => { memo[K + k] = v; };
const say = (g: Game, mine: boolean, t: string, cls = '') => { if (mine) g.hud.toast(t, cls); };
type V = Parameters<Parameters<typeof voices>[0][string]>[0];
/** A ship's bell: a clear strike with a long, slightly crooked hum. */
const bell = (f: number) => (v: V) => { v.air(0, 0.12, 0.03, 4200, 2000, 'bandpass', 1); for (const [m, a, d] of [[1, 0.26, 3.6], [2.0, 0.16, 2.6], [2.74, 0.12, 1.7], [4.07, 0.06, 0.9], [0.5, 0.1, 4.2]]) v.tone(0.002, 'sine', f * m, f * m * 0.9985, a, d, 0.003); };
voices({
  widowwind: (v) => { const f = 330 + v.r * 120; v.air(0, 0.14, 3.6, f, f * 1.5, 'bandpass', 9, 1.4); v.air(0.6, 0.09, 3, f * 1.5, f * 1.12, 'bandpass', 12, 1.2); v.air(0, 0.08, 3.4, 500, 260, 'lowpass', 0.7, 1); },
  widowbuoy: (v) => { bell(392)({ ...v, tone: (...a: Parameters<V['tone']>) => { a[4] *= 0.3; v.tone(...a); } } as V); v.tone(1.1 + v.r, 'sine', 392, 391, 0.03, 2.4, 0.003); },
  widowflame: (v) => { v.air(0, 0.4, 0.5, 300, 1400, 'bandpass', 0.8, 0.06); v.air(0.15, 0.25, 1.4, 700, 300, 'lowpass', 0.7, 0.2); v.tone(0.1, 'sine', 196, 294, 0.1, 1.2, 0.2); },
  widowout: (v) => { v.air(0, 0.3, 0.6, 1200, 200, 'bandpass', 0.9, 0.02); v.tone(0, 'sine', 220, 110, 0.12, 1.1, 0.02); },
  widowtick: (v) => v.tone(0, 'triangle', 880, 860, 0.05, 0.09, 0.003),
  widowgulls: (v) => { for (let i = 0; i < 9; i++) { const t = i * (0.12 + v.r * 0.09), f = 1150 + ((i * 173 + v.r * 900) % 620); v.tone(t, 'sawtooth', f, f * 0.66, 0.035, 0.26, 0.02); v.tone(t + 0.02, 'sine', f * 1.01, f * 0.68, 0.06, 0.28, 0.02); } v.air(0.1, 0.22, 2.2, 700, 1100, 'bandpass', 0.8, 0.3); },
  widowhorn: (v) => { for (const [d, a] of [[0, 0.2], [2.6, 0.12]]) { v.tone(d, 'triangle', 98, 97, a, 2, 0.4); v.tone(d, 'sine', 196, 195, a * 0.5, 1.9, 0.5); } },
  ...Object.fromEntries(BELLS.map((b, i) => ['widowbell' + i, bell(523 / b.s)])),
});
const STONES: [string, string][] = [
  ['At the feet of the eldest', 'SHE WAS THE FIRST TO WAIT.\nHer ship was the Kind Regard.\nShe said: I will keep a light on until he is home. Then she found that one light is a lonely thing.'],
  ['At the feet of the tall one', 'SHE CAME SECOND.\nHer ship was the Marigold Ann.\nShe said: where one light fails, let there be two.'],
  ['At the feet of the youngest', 'SHE CAME LAST, AND RAN ALL THE WAY.\nHer ship was the Long Way Home. The name should have warned her.\nShe said: three, then. And let none of them burn alone.'],
  ['Beside the door', 'THREE LAMPS IN THREE PAIRS OF HANDS.\nA lamp up there has oil for eighty breaths, no more, unless its sisters burn as well.\nThe bridges are there for a reason. So is the wind: where the ground breathes, step in and be carried.\nWhen all three look out to sea together, this door looks away.'],
  ['The name boards', 'Five boards, sanded by the sea:\nSECOND SUPPER - KIND REGARD - MARIGOLD ANN - OLD GRATITUDE - LONG WAY HOME\n\nUnderneath, in chalk: “Three of these have somebody waiting. Call those, in the order the women came. Leave the others in peace, they went down singing.”'],
];
const SAT = ['The tea is exactly right.', 'Out there, for a moment, a sail. No. A cloud.', 'You put the cup down. It is full again. You say thank you, to be safe.'];
/** Is the lamp of widow n burning? */
export const burning = (n: number, t: number) => !!memo[K + 'open'] || t - (memo[K + 'lamp' + n] || -1e5) < BURN;

export const WIDOW_DEEDS: Record<string, Deed> = {
  /** Three lamps, each with oil for a minute and a bit. When all of them burn at once they stay lit, and the door sinks. Touch one again to put them all out and start over. */
  widowlamp: (g, s, i, mine) => {
    const t = now(g), l = lampOf(WIDOWS[s.n]), x = i.x + l[0], z = i.z + l[1]; if (get('open')) { set('open', 0); for (let k = 0; k < 3; k++) set('lamp' + k, 0); sound.play('widowout', x, s.y + 2, z, 1.4); say(g, mine, 'You pinch out the wick. Below, a door remembers its duty.'); return; }
    const was = [0, 1, 2].filter((k) => k !== s.n && burning(k, t)).length; set('lamp' + s.n, t); sound.play('widowflame', x, s.y + 2, z, 1.5); g.view.parts.spark(x, l[2] + 0.5, z, 26, 1, 0.75, 0.3); g.view.parts.smoke(x, l[2] + 0.8, z, 0, 1, 0, 0.7);
    if (was === 2) { set('open', 1); set('opened', t); sound.play('win'); sound.play('crank', i.x + DOOR.x, DOOR.y + 1, i.z + DOOR.z, 1.6); sound.play('widowhorn', i.x, 10, i.z + 120, 2); if (mine) { secret(g, i, 0); g.hud.banner('Three lights, none alone', 'Far out, something answers. Between the women, a stone door steps aside.'); } return; }
    say(g, mine, was ? 'Two are burning! Quickly now, the last one.' : 'It burns. Eighty breaths of oil. Across the bridge!');
  },
  widowread: (g, s, _i, mine) => { sound.play('clack', s.x, s.y + 1, s.z); if (!mine) return; pages('widows', STONES); page(g, 'widows', s.n); },
  /** Ring the bells of the three ships, in the order the widows came. The birds have opinions about it. */
  widowbell: (g, s, i, mine) => {
    const t = now(g); set('bell' + s.n, t); sound.play('widowbell' + s.n, s.x, s.y + 2.4, s.z, 1.5); if (t - get('fly') > 40) { set('fly', t); sound.play('widowgulls', s.x, s.y + 12, s.z, 1.4); } const at = t - (get('rungAt') || -1e5) < 15 ? get('rung') : 0, ok = THEIRS[at] === s.n ? at + 1 : THEIRS[0] === s.n ? 1 : 0; set('rung', ok); set('rungAt', t);
    if (ok === THEIRS.length) { set('rung', 0); set('call', t); sound.play('widowhorn', s.x - 30, 4, s.z + 40, 2.2); const [x, z] = inChapel(FRAME.r, FRAME.f - 2.2); g.view.parts.spark(i.x + x, CHAPEL.y + 0.5, i.z + z, 20, 0.6, 0.8, 1); if (!get('called')) { sound.play('rise'); if (mine) secret(g, i, 1); } set('called', 1); say(g, mine, 'From far out at sea a horn answers. Something has been left behind the bells.'); }
    else if (ok) say(g, mine, ['', 'Out at sea, something listens.', 'A second light turns its head.'][ok]); else if (at) say(g, mine, 'That one went down singing. Nobody turns around.');
  },
  widowlisten: (g, s, i, mine) => { sound.play('widowwind', s.x, s.y + 2, s.z, 1.6); if (!get('wept')) { set('wept', 1); if (mine) { secret(g, i, 2); g.hud.toast('Drip. Drip. Clink. That last one was not water.'); } return; } say(g, mine, 'Drip. Drip. It has a rhythm, but it will not be hurried.'); },
  /** Hundreds of birds go up at once. */
  widowclap: (g, s, _i, mine) => { const t = now(g); sound.play('clack', s.x, s.y + 1.4, s.z, 1.4); if (t - get('fly') < 25) { say(g, mine, 'They are already up, and already complaining.'); return; } set('fly', t); sound.play('widowgulls', s.x, s.y + 9, s.z, 2); say(g, mine, 'The whole rock takes off and discusses your manners.'); },
  widowsit: (g, _s, _i, mine) => { if (!mine) return; const n = get('sat'); set('sat', n + 1); g.player.emote = 'sit'; g.player.hp = Math.min(100, g.player.hp + 20); g.hud.toast(SAT[n % SAT.length]); },
};
