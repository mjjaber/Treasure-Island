import { sound, voices } from '../../../core/audio';
import { CANDLE, napNow, naps, ORDER, postAt, ROW, SHIPS } from '../../../world/isles/stone/wick';
import { Deed, memo, now, secret } from '../../deeds';

/** Wickhaven: lamps for lost ships, a candle that is never finished, and a cat with seven addresses. */
voices({
  beesong: (v) => { v.tone(0, 'sawtooth', 208, 232, 0.012, 1.6, 0.5); v.tone(0.1, 'sawtooth', 313, 290, 0.008, 1.7, 0.6); v.tone(0.9, 'sawtooth', 226, 196, 0.01, 1.3, 0.4); },
  softbell: (v) => { v.bell(0, 74, 0.09); v.bell(0.7, 81, 0.05); },
  bubblepot: (v) => { for (const [t, f] of [[0, 190], [0.16, 260], [0.3, 170], [0.52, 310]]) v.tone(t, 'sine', f, f * 1.9, 0.07, 0.09, 0.005); },
  lightup: (v) => { v.air(0, 0.14, 0.35, 900, 3600, 'bandpass', 0.9, 0.04); v.tone(0.06, 'sine', 392, 588, 0.06, 0.5, 0.03); v.bell(0.1, 79, 0.07); },
  puffout: (v) => { v.air(0, 0.24, 0.5, 1800, 320, 'bandpass', 0.8, 0.02); v.tone(0.05, 'sine', 330, 165, 0.05, 0.5, 0.02); },
  greatflame: (v) => { v.air(0, 0.3, 2.6, 260, 1500, 'lowpass', 0.8, 0.9); [60, 67, 72, 76, 79].forEach((m, k) => v.bell(0.3 + k * 0.16, m, 0.16)); v.tone(0, 'sine', 65, 131, 0.22, 2.4, 0.6); },
  dipwax: (v) => { v.tone(0, 'sine', 210, 120, 0.12, 0.2, 0.01); v.air(0.02, 0.1, 0.3, 700, 300, 'lowpass', 1, 0.02); v.tone(0.35, 'sine', 380, 640, 0.05, 0.08, 0.005); v.tone(0.47, 'sine', 330, 600, 0.04, 0.07, 0.005); },
});
const BOOK: [string, string] = ['The book of lost ships', 'Light them as they left us, the first one first.\n\nBUTTER DUCK, went down in the year the cat was born. The cat denies it.\n\nMILD SURPRISE, our latest. It was one.\n\nPATIENT ANNA, the very first. She waited for the tide, and the tide came.\n\nOLD CERTAINTY, one year after the cat. She was quite sure of herself.\n\nSECOND HELPING. You can work that one out.\n\nIf you light a wrong one, all go out. They were sailors. They dislike a queue that is not a queue.'];
/** Lanterns that somebody let go: the picture side picks them up. */
export const sent: { x: number; y: number; z: number; t: number }[] = [];
const LIT = 'wickhaven lit';
export const WICK_DEEDS: Record<string, Deed> = {
  'wickhaven-page': (g, _s, _i, mine) => { if (mine) g.menus.read(...BOOK); },
  'wickhaven-ship': (g, s, i, mine) => {
    const n = memo[LIT] ?? 0, P = g.view.parts; if (n >= ORDER.length) { memo[LIT] = 0; sound.play('puffout', s.x, s.y + 2, s.z); if (mine) g.hud.toast('You let them sleep. All five go out, one sigh after the other.'); return; }
    if (ORDER.slice(0, n).includes(s.n)) { if (mine) g.hud.toast(`The "${SHIPS[s.n]}" is burning already, thank you.`); return; }
    const [px, pz] = postAt(s.n), x = i.x + px, z = i.z + pz; if (ORDER[n] !== s.n) { memo[LIT] = 0; memo['wickhaven out'] = now(g); sound.play('puffout', x, ROW.y + 2, z); for (let k = 0; k < 5; k++) { const [a, b] = postAt(k); P.add(i.x + a, ROW.y + 2.2, i.z + b, 0, 0.9, 0, 0.3, 1.8, 0.8, 0.8, 0.8, 0.5, 0.5, -0.05); } if (mine) g.hud.toast(n ? 'A cold little wind. All the lamps go out. That was not the order.' : `The "${SHIPS[s.n]}" was not the first. It goes out again.`); return; }
    memo[LIT] = n + 1; sound.play('lightup', x, ROW.y + 2, z); P.spark(x, ROW.y + 2.1, z, 10, 1, 0.75, 0.35); if (n + 1 < ORDER.length) { if (mine) g.hud.toast(`"${SHIPS[s.n]}", number ${n + 1}. The flame stands quite still.`); return; }
    memo['wickhaven flare'] = now(g); setTimeout(() => sound.play('greatflame', i.x + CANDLE.x, CANDLE.top + 1, i.z + CANDLE.z, 1.6), 400); setTimeout(() => sound.play('greatflame', x, ROW.y + 2, z, 0.6), 500); if (mine) { g.hud.banner('All five are home', 'The great candle bows to them'); secret(g, i, 0); }
  },
  'wickhaven-dip': (g, s, _i, mine) => { const n = ((memo['wickhaven dips'] ?? 0) % 14) + 1; memo['wickhaven dips'] = n; memo['wickhaven dipped'] = now(g); sound.play('dipwax', s.x, s.y + 1, s.z); if (mine) g.hud.toast(n === 14 ? 'Fourteen. It is now a bollard. They take it away and give you a new string.' : n === 13 ? 'Thirteen dips. Somebody behind you draws in a sharp breath.' : n === 12 ? 'Twelve dips. A perfect candle. Stop now.' : ['One dip. It is a string with hopes.', `${n} dips. It is getting a figure.`, `${n} dips. Warm, smooth, slightly crooked. Like the mayor.`][n === 1 ? 0 : 1 + (n % 2)]); },
  'wickhaven-honey': (g, s, _i, mine) => { const P = g.view.parts; sound.play('beesong', s.x, s.y + 1, s.z, 2); for (let k = 0; k < 14; k++) P.add(s.x, s.y + 1.2, s.z, (Math.random() - 0.5) * 3, Math.random() * 1.5, (Math.random() - 0.5) * 3, 0.045, 1.4, 1, 0.7, 0.15, -1, 0, -0.3); if (mine) { g.player.hp = Math.min(100, g.player.hp + 15); g.hud.toast(['They vote. You may have one spoon.', 'It tastes of clover, candles and a long argument.', 'A bee sits down on your nose, thinks about it, and leaves.'][Math.floor(Math.random() * 3)]); } },
  'wickhaven-snuffer': (g, s, _i, mine) => { memo['wickhaven snuffer'] = now(g); sound.play('bell1', s.x, s.y + 3, s.z); setTimeout(() => sound.play('softbell', s.x, s.y + 3, s.z, 2), 350); if (mine) g.hud.toast(['For emergencies. Nobody has agreed yet on what an emergency is.', 'The great candle ducks a little. You saw it.'][Math.floor(Math.random() * 2)]); },
  'wickhaven-lantern': (g, s, _i, mine) => { sent.push({ x: s.x - 0.2, y: s.y + 1.5, z: s.z, t: now(g) }); sound.play('lightup', s.x, s.y + 1.5, s.z, 0.7); if (mine) g.hud.toast(['It takes your wish and does not ask questions.', 'Up it goes. Somewhere a gull changes its plans.', 'It wobbles, thinks about it, and decides for the sky.'][Math.floor(Math.random() * 3)]); },
  'wickhaven-first': (g, s, _i, mine) => { memo['wickhaven own'] = Math.min(9, (memo['wickhaven own'] ?? 0) + 1); sound.play('lightup', s.x, s.y + 0.4, s.z, 0.8); g.view.parts.spark(s.x, s.y + 0.6, s.z + 0.8, 6, 1, 0.75, 0.35); if (mine) g.hud.toast('Your candle takes the flame and stands among the others. It is the newest old thing here.'); },
  'wickhaven-cat': (g, s, i, mine) => {
    const L = naps(i), k = napNow(now(g), L.length), key = 'wickhaven cat' + k; sound.play(Math.random() < 0.3 ? 'meow' : 'purr', s.x, s.y + 0.6, s.z, 1.3); memo['wickhaven purr'] = now(g); const was = memo[key] ?? 0; memo[key] = 1; const n = L.reduce((a, _q, j) => a + (memo['wickhaven cat' + j] ?? 0), 0); if (!mine) return;
    if (!was && n === 3) { g.hud.toast('The cat looks towards the beehives, then at you, then away. It has left you something there.'); secret(g, i, 1); } else g.hud.toast(was ? ['It allows this. For now.', 'You are warm, and you may stay.'][Math.floor(Math.random() * 2)] : ['The cat of Wickhaven. It has seven addresses and no time.', 'It purrs like a small ship. It will be somewhere else soon.', 'It knows you now. Find it somewhere else, it likes to be looked for.'][Math.min(2, n - 1)]);
  },
};
