import { sound, voices } from '../../../core/audio';
import { CODE, DAYS } from '../../../world/isles/stone/grim';
import { Deed, memo, now, secret } from '../../deeds';

/** Grimlatch Fort: the wheels of cell 7, the warden's papers, things that clink. */
voices({
  chainclink: (v) => { for (const [t, f] of [[0, 2100], [0.07, 2650], [0.16, 1900]]) v.tone(t, 'triangle', f, f * 0.97, 0.05, 0.12, 0.002); v.air(0, 0.03, 0.1, 5200, 3600, 'bandpass', 3, 0.002); },
  creakslow: (v) => { v.tone(0, 'sawtooth', 92, 128, 0.028, 0.9, 0.25); v.tone(0.1, 'sawtooth', 187, 246, 0.014, 0.8, 0.3); v.tone(1.15, 'sawtooth', 120, 88, 0.024, 0.7, 0.2); },
  moan: (v) => { v.tone(0, 'sine', 196, 174, 0.05, 2.2, 0.7); v.tone(0.1, 'sine', 294, 262, 0.03, 2, 0.8); v.tone(0.4, 'triangle', 233, 220, 0.018, 1.8, 0.8); },
  crow: (v) => { for (const t of [0, 0.34, 0.66]) { v.tone(t, 'sawtooth', 620, 430, 0.05, 0.2, 0.02); v.air(t, 0.04, 0.16, 1500, 900, 'bandpass', 2, 0.01); } },
  ratchet: (v) => { for (let i = 0; i < 4; i++) { v.tone(i * 0.055, 'square', 320 + i * 22, 180, 0.05, 0.035, 0.001); v.air(i * 0.055, 0.1, 0.03, 3000, 1800, 'bandpass', 2, 0.001); } },
  biglock: (v) => { v.bell(0, 31, 0.5); v.tone(0, 'sine', 62, 48, 0.5, 2.4, 0.004); v.tone(0.02, 'triangle', 148, 139, 0.18, 1.8, 0.01); v.air(0, 0.25, 0.3, 900, 240, 'lowpass', 1, 0.002); },
  keysfall: (v) => { for (let i = 0; i < 11; i++) v.tone(i * 0.045 + (i % 3) * 0.02, 'triangle', 1500 + ((i * 733) % 1900), 1400, 0.05, 0.14, 0.002); },
});
const PAGES: [string, string][] = [
  ['A board on the beach', 'FOUND: one key, large.\n\nWill the owner please collect it. We have moved it eleven feet since spring and we are tired.\n\nP.S. It does not fit anything. We asked around.'],
  ['Rules of the house', '1. No leaving.\n2. No asking when.\n3. No singing after the second verse. There is no second verse.\n\n17. Guests must be back in their cells by sunset. If locked out, knock.\n\n44. The wheels on cell 7 are nobody\'s business.\n45. They are also NOT set to the days scratched in cells 5, 2 and 3, in that order. Stop guessing.\n\n46. Whoever wrote "nice try" on the big padlock: it was a nice try.\n\n399. Spoons are to be counted nightly.\n400. We are short of spoons.'],
  ['Scratched into the rock', 'DAY 4003. THROUGH!\n\nSpoons used: 211. Forks used: 1, by mistake.\n\nIt is a fine evening and the sea is right outside. None of us can swim.\n\nDAY 4004. Learned to swim. Dive under the wall in the round cellar, go west, hold your breath and do not think about soup.'],
];
const CELL = ['', 'Cell 1: twelve days scratched, and a drawing of a ship. The ship looks better fed than he was.', 'Cell 2: four days. Then a neat line: "Left by mistake. Very sorry."', 'Cell 3: nine days, and nine reviews of the soup. All of them: "wet".', 'Cell 4: thirty-one days, and a game of noughts and crosses. He was losing. He was alone.', 'Cell 5: seven days, and a heart with "Mother" in it. Mother was the warden.', 'Cell 6: two days. He scratched "I could get used to this" and was thrown out.'];
const W = (k: number) => 'grimlatch wheel' + k, DOOR = 'grimlatch door', digit = (k: number) => (((memo[W(k)] ?? 0) % 10) + 10) % 10;
export const GRIM_DEEDS: Record<string, Deed> = {
  'grimlatch-page': (g, s, _i, mine) => { if (mine) g.menus.read(...PAGES[s.n]); },
  'grimlatch-knock': (g, s, _i, mine) => { memo['grimlatch knock'] = now(g); sound.play('biglock', s.x, s.y + 7, s.z); if (mine) g.hud.toast(['It says "bong". That is a no.', 'Somewhere inside, something turns over and goes back to sleep.', 'Every chain on the island answers.'][Math.floor(Math.random() * 3)]); },
  'grimlatch-swing': (g, s) => { memo['grimlatch swing'] = now(g); sound.play('creakslow', s.x, s.y + 4, s.z); sound.play('chainclink', s.x, s.y + 4, s.z); },
  'grimlatch-keys': (g, s, _i, mine) => { const n = (memo['grimlatch keys'] = (memo['grimlatch keys'] ?? 0) + 1); sound.play('keysfall', s.x, s.y + 1.5, s.z); if (mine) g.hud.toast([`Key number ${n * 7 - 6} of four hundred. It opens the drawer with the other keys.`, 'This one is a spoon with ambitions.', 'This one opens nothing, but it does so with great style.', 'This one is labelled "not this one".'][n % 4]); },
  'grimlatch-cell': (g, s, _i, mine) => { sound.play('page', s.x, s.y + 1, s.z); if (mine) g.hud.toast(CELL[s.n]); },
  'grimlatch-wheel': (g, s) => { memo[W(s.n)] = (memo[W(s.n)] ?? 0) + 1; sound.play('ratchet', s.x, s.y + 1.2, s.z); void g; },
  'grimlatch-bolt': (g, s, i, mine) => {
    if (memo[DOOR]) { memo[DOOR] = 0; for (let k = 0; k < 3; k++) memo[W(k)] = 0; sound.play('clack', s.x, s.y + 1, s.z); if (mine) g.hud.toast('Cell 7 falls shut. The wheels spin back to nothing.'); return; }
    if (CODE.every((c, k) => DAYS[c] === digit(k))) { memo[DOOR] = 1; sound.play('crank', s.x, s.y + 1, s.z); setTimeout(() => sound.play('found', s.x, s.y + 1, s.z), 500); if (mine) { g.hud.toast('The bolt slides back as if it had been waiting for manners.'); secret(g, i, 0); } return; }
    memo['grimlatch rattle'] = now(g); sound.play('chainclink', s.x, s.y + 1, s.z); sound.play('thud', s.x, s.y + 1, s.z, 0.5); if (mine) g.hud.toast(`The bolt does not move at ${digit(0)} - ${digit(1)} - ${digit(2)}. It enjoys this.`);
  },
  'grimlatch-bell': (g, s, _i, mine) => { memo['grimlatch bell'] = now(g); sound.play('bell0', s.x, s.y + 2, s.z); if (mine) g.hud.toast('Roll call. Nobody is missing. Nobody is here, either.'); },
};
