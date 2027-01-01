import { sound, voices } from '../../../core/audio';
import { DIVER_UP, DOOR, TEA_STAY, VIEWS } from '../../../world/isles/shallows/bars';
import type { Deed } from '../../deeds';
import { memo, now, page, pages, secret } from '../../deeds';
import { dark } from './moth';

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
voices({
  // Nobody hums, cups, sleeping crabs, clapping crabs, bottles in the wind, and a slow brass heart
  hmm: (v) => { const n = [[55, 57, 60], [60, 57, 55], [52, 55, 57]][Math.floor(v.r * 3)]; n.forEach((m, i) => v.tone(i * 0.42, 'triangle', hz(m), hz(m) * 1.01, 0.045, 0.5, 0.12)); },
  clink2: (v) => { const m = 95 + Math.floor(v.r * 5); v.bell(0, m, 0.045); v.air(0, 0.03, 0.03, 6000, 4200, 'bandpass', 3, 0.002); if (v.r > 0.5) v.bell(0.16 + v.r * 0.1, m + 3, 0.03); },
  crabsnore: (v) => { v.air(0, 0.035, 0.6, 900, 1700, 'bandpass', 6, 0.3); for (let i = 0; i < 5; i++) v.tone(0.75 + i * 0.07, 'sine', 900 + i * 60, 1300 + i * 60, 0.014, 0.05, 0.01); },
  crabclap: (v) => { for (let i = 0; i < 34; i++) v.air(i * 0.055 + v.r * 0.03 * (i % 3), 0.11 * (1 - i / 44), 0.022, 2100 + (i % 5) * 420, 1400, 'bandpass', 3, 0.001); },
  crabgasp: (v) => { v.air(0, 0.1, 0.22, 700, 2600, 'bandpass', 1, 0.1); v.bell(0.5, 98, 0.1); v.bell(0.62, 93, 0.05); },
  pour: (v) => { for (let i = 0; i < 9; i++) v.tone(i * 0.11, 'sine', 380 + i * 46, 520 + i * 60, 0.045, 0.1, 0.02); v.air(0, 0.05, 1, 1400, 2600, 'bandpass', 2, 0.1); },
  bottles: (v) => { const P = [74, 76, 79, 81, 83, 86, 88]; for (let i = 0; i < 2 + v.r * 3; i++) v.bell(i * (0.17 + v.r * 0.12), P[Math.floor((v.r * 97 + i * 3.7) % 7)], 0.045 - i * 0.006); },
  letterbox: (v) => { v.air(0, 0.16, 0.06, 1800, 900, 'bandpass', 2, 0.002); v.tone(0, 'triangle', 330, 240, 0.08, 0.14, 0.004); v.air(0.3, 0.05, 0.5, 2400, 900, 'bandpass', 1, 0.1); },
  knock: (v) => { for (const a of [0, 0.19, 0.44]) { v.tone(a, 'triangle', 190, 120, 0.26, 0.09, 0.002); v.air(a, 0.12, 0.04, 900, 500, 'bandpass', 1.5, 0.001); } },
  dooropen: (v) => { for (let i = 0; i < 5; i++) { const f = 120 + i * 26 + v.r * 20; v.tone(i * 0.17, 'sawtooth', f, f * 1.18, 0.022, 0.16, 0.05); } v.air(0, 0.1, 0.06, 1500, 900, 'bandpass', 2, 0.002); v.air(0.5, 0.12, 2.4, 300, 1100, 'bandpass', 0.8, 0.8); },
  doorshut: (v) => { v.tone(0, 'sine', 92, 60, 0.3, 0.24, 0.003); v.air(0, 0.16, 0.12, 700, 260, 'lowpass', 1, 0.002); v.air(0.09, 0.08, 0.03, 2600, 1800, 'bandpass', 3, 0.001); },
  tick: (v) => { for (const a of [0, 1.1]) { v.air(a, 0.05, 0.018, 3200, 2200, 'bandpass', 5, 0.001); v.tone(a, 'triangle', 780, 620, 0.03, 0.04, 0.001); } },
  brass: (v) => { v.bell(0, 43, 0.24); v.bell(0.01, 50, 0.12); v.air(0, 0.14, 0.08, 1500, 600, 'bandpass', 1, 0.002); v.air(0.5, 0.05, 0.9, 260, 180, 'lowpass', 1, 0.2); },
  windup: (v) => { for (let i = 0; i < 11; i++) { v.air(i * 0.085, 0.13, 0.02, 2500 + i * 90, 1700, 'bandpass', 4, 0.001); v.tone(i * 0.085, 'square', 130 + i * 7, 118 + i * 7, 0.02, 0.03, 0.002); } },
  musicbox: (v) => { const T: [number, number][] = [[79, 0], [84, 0.3], [88, 0.6], [86, 0.9], [84, 1.2], [79, 1.5], [81, 1.9], [84, 2.2], [79, 2.5]]; for (const [n, a] of T) v.bell(a, n, 0.05); },
  /** He wakes: a deep breath of steam, wheels, and then his tune, which slows down at the end. */
  diverwake: (v) => { v.air(0, 0.24, 1.6, 300, 1900, 'bandpass', 0.8, 0.5); v.tone(0.2, 'sine', 49, 65, 0.2, 2, 0.8); for (let i = 0; i < 16; i++) v.air(0.4 + i * 0.1, 0.06, 0.02, 2900, 1900, 'bandpass', 5, 0.001); const T: [number, number][] = [[72, 0], [76, 0.3], [79, 0.6], [84, 0.9], [83, 1.35], [79, 1.65], [81, 1.95], [76, 2.25], [77, 2.7], [81, 3], [84, 3.3], [88, 3.6], [86, 4.05], [83, 4.35], [84, 4.8], [72, 4.8], [76, 5.4], [79, 6.1], [84, 7]]; for (const [n, a] of T) { v.bell(2 + a, n, 0.13); v.bell(2.01 + a, n - 12, 0.05); } },
});

// ── Nobody's Inch ──
const SEEN = ['It is just a door. Behind it is the beach. You feel a little silly.', 'Snow. It smells of pine, and of somebody’s soup.', 'The bottom of the sea. Something very big goes by, and nods.', 'Poppies, and a mill with nothing to grind today.', 'No floor at all. Only stars. You hold on to the door frame.', 'A corridor full of doors. Far away, one of them closes quickly.', 'Somebody is looking through a door, with their back to you. You wave. So do they.', 'It is morning in there already. Somebody has put the kettle on.'];
const KNOCK = ['“Come in”, says Nobody.', 'Nobody answers. He has a pleasant voice.', 'You knock. A chair is pushed back. Nobody comes to the door.', 'You wait politely. Nobody is in a hurry.'];
const POST: [string, string][] = [
  ['To Nobody, from a lighthouse', 'Dear Nobody,\n\nThank you for the lovely evening. I talked and you listened. That is rare these days.\n\nYou left your hat. I have sent it after you.\n\nThe keeper'],
  ['To Nobody, from the harbour office', 'Sir,\n\nour books say that Nobody may build on this sandbar.\n\nCongratulations.\n\nPS: We have noticed that you have only built the door. The form for walls is enclosed.'],
  ['To Nobody, a bill', 'For the repair of four walls and one roof (not found): 0 gold.\nFor coming all this way: 2 gold.\nFor the view: nothing. It was a different one each time.\n\nTo be paid by: Nobody.'],
  ['To whoever reads other people’s letters', 'I do not mind.\n\nThe first time, it is only a door. That is its little joke. Open it again. And again. There are six, and then there is something for you.\n\nAt night it only does mornings. I like mornings.\n\nYours, N.'],
];
const CHAIR = ['Oh. Oh, that is a good chair.', 'You will get up in a minute. Or in two.', 'From here one can see everything one needs: a door.'], GRASS = ['It is a very good blade of grass.', 'You do not step on it. Well done.', 'You think it has grown. Nobody else has noticed.'];
const INCH = "Nobody's Inch/", CRUMB = 'The Crumb/', BIS = 'Last Biscuit/', DIV = 'Spare Button/';
const turn = (k: string, n: number) => { const q = memo[k] ?? 0; memo[k] = q + 1; return q % n; };

// ── The Crumb ──
const MANNERS = ['You sit. Eight hats are tipped. The chair is a little low.', 'You pour for your neighbour first. She blushes, as far as one can see.', '“Nice weather”, you say. A long silence. Then everybody nods.', 'Cake! Eight guests clap with both claws.'];
const SHAME = ['You are already sitting. In their thoughts, at least.', 'One sits down first. One puts down the pot. Eight pairs of eyes.', 'The weather? Already? Somebody drops a spoon.', 'Cake? Before the weather? The music stops. There was no music.'];
const RULES: [string, string][] = [['House rules', '1.  One sits down before one does anything else.\n\n2.  One pours, and never for oneself first.\n\n3.  One says something about the weather. It need not be true.\n\n4.  Then, and only then, cake.\n\n5.  Nobody is to mention soup.']];

// ── Last Biscuit ──
const LETTERS: [string, string][] = [
  ['Day 4', 'Dear Nell,\n\nI am well. I have half a ship, which is more than most people have. The front half went on with the cook, the flour and my other boot.\n\nI have found a dry place for the paper. Please do not worry.\n\nMore tomorrow, then.\nTobias'],
  ['Day 31', 'Dear Nell,\n\nI have made a kitchen. It has a shelf, and on the shelf there is a biscuit. It is the last one. I look at it on Sundays.\n\nThe crabs next door have invited me to tea, but I have no hat.\n\nMore tomorrow, then.\nTobias'],
  ['Day 118', 'Dear Nell,\n\nI put this one in a bottle and took it down to the water. Then I thought: what if it reaches you, and you come, and the kitchen is untidy?\n\nSo I have hung it up instead. It makes a nice sound.\n\nMore tomorrow, then.\nTobias'],
  ['Day 290', 'Dear Nell,\n\nthe wind is in the letters tonight. They have a little light of their own when it is dark, have I told you that?\n\nI think I know now why I write. It is not for the answer. It is so that there are two of us.\n\nMore tomorrow, then.\nTobias'],
  ['Day 402', 'Dear Nell,\n\nA SAIL. I have put on the good shirt.\n\nI cannot take four hundred letters with me. I can hardly carry the one. If somebody finds them: please post one for me. It does not matter which. They all say the same thing.\n\nI am coming to say it myself.\nTobias\n\nPS: The biscuit stays. It has earned it.'],
];

export const BARS_DEEDS: Record<string, Deed> = {
  /** The door opens on another place every time. At night it opens on the morning. All of them seen: a secret. */
  inchdoor: (g, s, i, mine) => {
    const t = now(g); if (memo[INCH + 'open']) { if (mine) g.hud.toast('It is open already. That is the view for now.'); return; } const nightly = dark(g), v = nightly ? 7 : turn(INCH + 'n', VIEWS); memo[INCH + 'open'] = 1; memo[INCH + 'at'] = t; memo[INCH + 'view'] = v; sound.play('dooropen', s.x, s.y + 1.2, s.z, 1.3);
    setTimeout(() => { memo[INCH + 'open'] = 0; sound.play('doorshut', s.x, s.y + 1, s.z, 1.3); }, DOOR.shut * 1000); if (!mine) return; setTimeout(() => g.hud.toast(SEEN[v], v === 7 ? 'gold' : undefined), 900); if (v === VIEWS - 1) setTimeout(() => { g.hud.toast('That was the last one. Nobody has seen them all. Now you have, too.', 'gold'); secret(g, i, s.n); }, 7000);
  },
  inchknock: (g, s, _i, mine) => { sound.play('knock', s.x, s.y + 1.4, s.z); if (mine) { const n = turn(INCH + 'knock', KNOCK.length); setTimeout(() => g.hud.toast(KNOCK[n]), 1100); } },
  inchpost: (g, _s, _i, mine) => { sound.play('letterbox'); if (mine) { pages('inch', POST); page(g, 'inch', turn(INCH + 'post', POST.length)); } },
  inchchair: (g, s, _i, mine) => { if (dark(g)) { sound.play('hmm', s.x, s.y + 1, s.z); if (mine) g.hud.toast('Nobody is sitting there. You say sorry. He turns a page.'); return; } if (mine) { g.player.emote = 'sit'; g.hud.toast(CHAIR[turn(INCH + 'chair', CHAIR.length)]); } },
  inchgrass: (g, _s, _i, mine) => { if (mine) g.hud.toast(GRASS[turn(INCH + 'grass', GRASS.length)]); },

  /** Good manners in the right order: sit, pour, weather, cake. */
  tea: (g, s, i, mine) => {
    const t = now(g); let n = memo[CRUMB + 'n'] ?? 0; if (n === 4) { if (t - memo[CRUMB + 'at'] < TEA_STAY) { if (mine) g.hud.toast(s.n === 3 ? 'One slice each. The guest in the top hat is counting.' : 'They are still clapping. It is hard to hear you.'); return; } n = 0; } if (t - (memo[CRUMB + 'at'] ?? -999) > 150) n = 0;
    if (s.n < n) { if (mine) g.hud.toast(s.n ? 'You have done that, and very nicely.' : SHAME[0]); return; }
    if (s.n > n) { memo[CRUMB + 'n'] = 0; memo[CRUMB + 'bad'] = memo[CRUMB + 'at'] = t; sound.play('crabgasp', i.x, s.y + 1, i.z, 1.4); if (mine) g.hud.toast(n && s.n === 3 ? SHAME[3] : n ? 'That was not the next thing. They look into their cups. Start again.' : SHAME[s.n]); return; }
    memo[CRUMB + 'n'] = ++n; memo[CRUMB + 'at'] = t; sound.play(['clink2', 'pour', 'clink2', 'crabclap'][s.n], i.x, s.y + 1, i.z, 1.5); if (mine) { if (s.n === 0) g.player.emote = 'sit'; g.hud.toast(MANNERS[s.n], n === 4 ? 'gold' : undefined); if (n === 4) { sound.play('eat'); setTimeout(() => secret(g, i, 0), 3600); } }
  },
  tearules: (g, _s, _i, mine) => { sound.play('page'); if (mine) { pages('tea', RULES); page(g, 'tea', 0); } },
  crumb: (g, s, _i, mine) => { sound.play('clink2', s.x, s.y + 1, s.z); if (mine) g.hud.toast(memo[CRUMB + 'n'] === 4 ? 'They have lifted the lid for you. You touch it. It is a crumb.' : ['It is a crumb. You feel honoured, and a little hungry.', 'Raisin? No. One must not guess.'][turn(CRUMB + 'look', 2)]); },
  crabhat: (g, s, _i, mine) => { memo[CRUMB + 'hat'] = now(g); sound.play('crabclap', s.x, s.y, s.z, 0.5); if (mine) g.hud.toast(['You lend them your hat. Number 14 is so happy that he walks forwards.', 'Number 15 would like it with a feather.', 'Number 212 has brought a book.'][turn(CRUMB + 'queue', 3)]); },

  biscuitread: (g, _s, _i, mine) => { sound.play('page'); const n = turn(BIS + 'page', LETTERS.length); memo[BIS + 'read'] = Math.max(memo[BIS + 'read'] ?? 0, n + 1); if (!mine) return; pages('biscuit', LETTERS); page(g, 'biscuit', n); },
  /** One of the letters goes on its way, and something comes back. */
  biscuitpost: (g, s, i, mine) => {
    const t = now(g), k = BIS + 'post'; if ((memo[BIS + 'read'] ?? 0) < 3) { if (mine) g.hud.toast('You should know what you are posting. Read a few first, at the desk.'); return; } if (t - (memo[k] ?? -9999) < 600) { if (mine) g.hud.toast('One is enough for today. The others like it here.'); return; }
    memo[k] = t; sound.play('letterbox', s.x, s.y + 1, s.z); setTimeout(() => sound.play('splash', s.x + 9, 0, s.z + 11, 0.4), 2600); if (mine) { g.hud.toast('Off it goes. It bobs, it turns round once, and it knows the way.'); const q = i.secrets[s.n]; setTimeout(() => { sound.play('bottles', q.x, q.y, q.z, 2); g.hud.toast('Something clinks on the beach. That was quick.', 'gold'); secret(g, i, s.n); }, 15000); }
  },
  biscuitlook: (g, s, _i, mine) => { sound.play('clink2', s.x, s.y + 1, s.z); if (mine) g.hud.toast(['You salute. The biscuit says nothing, with great dignity.', 'It looks back. It has seen more than you have.'][turn(BIS + 'salute', 2)]); },

  /** A button, a coat, and three turns of the key: the brass gentleman wakes and opens his hand. */
  diverbutton: (g, s, _i, mine) => { const has = memo[DIV + 'got']; if (!has) { memo[DIV + 'got'] = 1; sound.play('brass', s.x, s.y, s.z, 0.6); } if (mine) g.hud.toast(has ? (memo[DIV + 'fit'] ? 'Only a round dent in the sand now.' : 'You have it already. It is under your arm. All of it.') : 'You roll it out of the sand. It is as heavy as a good breakfast.'); },
  divercoat: (g, s, _i, mine) => { if (memo[DIV + 'fit']) { if (mine) g.hud.toast('Very smart. He could go to a wedding.'); return; } if (!memo[DIV + 'got']) { if (mine) g.hud.toast('Two big buttons, and between them a bit of thread. One is missing.'); return; } memo[DIV + 'fit'] = now(g); sound.play('brass', s.x, s.y + 1, s.z, 1.2); if (mine) g.hud.toast('It fits. Deep inside, somebody goes “tock”.'); },
  diverkey: (g, s, i, mine) => {
    const t = now(g), k = DIV + 'wind', up = memo[DIV + 'up'] ?? -999; if (!memo[DIV + 'fit']) { memo[DIV + 'slip'] = t; sound.play('windup', s.x, s.y + 1.4, s.z, 0.6); if (mine) g.hud.toast('The key slips. A small plate says: NOT WITH AN OPEN COAT.'); return; } if (t - up < DIVER_UP) { if (mine) g.hud.toast('He is awake. It would be rude to wind him now.'); return; } if (t - up < DIVER_UP + 6) return;
    if (memo[k] === 3) memo[k] = 0; const n = (memo[k] = (memo[k] ?? 0) + 1); memo[DIV + 'turn'] = t; sound.play('windup', s.x, s.y + 1.4, s.z, 1.2); if (n < 3) { if (mine) g.hud.toast(n === 1 ? 'Click, click, click. Something heavy lifts itself a little.' : 'Once more. You can hear him think.'); return; }
    memo[DIV + 'up'] = t + 1; setTimeout(() => sound.play('diverwake', i.x, s.y + 3, i.z, 1.8), 900); if (mine) { g.hud.toast('A light behind the glass. He looks for whoever that was.', 'gold'); const q = i.spots.find((e) => e.deed === 'diverhand')!; setTimeout(() => secret(g, i, q.n), 11500); }
  },
  diverhand: (g, s, _i, mine) => { sound.play('brass', s.x, s.y, s.z, 0.4); if (mine) g.hud.toast(now(g) - (memo[DIV + 'up'] ?? -999) < DIVER_UP ? 'He shakes your whole arm, and is very careful about it.' : 'You shake a finger. It is cold, and polite.'); },
};
