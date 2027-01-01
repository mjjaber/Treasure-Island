import { sound, voices } from '../../../core/audio';
import { clamp } from '../../../core/math';
import { aimYaw, CANNON, HEAPS, HOLE, KEG, shot } from '../../../world/isles/stone/cinder';
import type { Game } from '../../../game';
import { Deed, memo, now, secret } from '../../deeds';

/** Cindertooth Fort: three letters, one cannon, and embers that will not be told. */
voices({
  hisswet: (v) => { v.air(0, 0.14, 1.1, 6200, 2400, 'bandpass', 0.8, 0.02); v.air(0.05, 0.06, 1.6, 3000, 900, 'highpass', 0.5, 0.1); },
  embercrack: (v) => { for (const t of [0, 0.11, 0.37, 0.52]) { v.air(t, 0.12, 0.035, 2600, 1200, 'bandpass', 2, 0.001); v.tone(t, 'triangle', 420 - t * 200, 160, 0.03, 0.03, 0.001); } },
  rumblelow: (v) => { v.tone(0, 'sine', 44, 36, 0.3, 3.2, 1); v.air(0, 0.16, 2.8, 160, 70, 'lowpass', 1, 0.9); },
  fuselit: (v) => { v.air(0, 0.1, 1.05, 4200, 6800, 'bandpass', 1.4, 0.03); for (let i = 0; i < 8; i++) v.air(i * 0.13, 0.06, 0.04, 5200, 3000, 'bandpass', 3, 0.001); },
  whistledown: (v) => { v.tone(0, 'sine', 1500, 520, 0.05, 1.3, 0.1); v.tone(0.02, 'sine', 1508, 528, 0.03, 1.3, 0.1); },
  ironscrape: (v) => { v.tone(0, 'sawtooth', 74, 96, 0.06, 0.5, 0.06); v.air(0, 0.14, 0.5, 700, 1100, 'bandpass', 2.5, 0.04); v.tone(0.5, 'square', 190, 120, 0.05, 0.05, 0.001); },
});
const DRAFTS: [string, string][] = [
  ['First draft', 'Dear Captain,\n\nThere has been a small bang.\n\nYou said: "Aim at the bad wall, lad, by the marks on the floor." There are EIGHT marks. You did not say which. I took the last one, as it was the nicest.\n\nMark eight is the powder tower. I know this now. We all know this now.\n\nYours in haste (and in a bush),\nthe Gunner'],
  ['Second draft', 'Dear Captain,\n\nI am writing from what is left of the tower. The view has improved.\n\nFrom up here one sees it clearly: the bad wall stands just to the LEFT of this tower. One mark. I was one mark out. Is that so much?\n\n(Yes, I have seen the hole.)\n\nYours,\nthe Gunner'],
  ['Third draft', 'Dear Captain,\n\nI tried again, on the right mark this time.\n\nAt the second notch the ball fell in the hole. At the third it landed in the battery and the last good cannons melted out of spite. ONE MORE NOTCH and I would have had that wall.\n\nBut I had run out of courage, and they had run out of chairs to hide behind. The cannon is still loaded. Somebody should.\n\nSorry, sorry, sorry,\nthe Gunner'],
];
const DIR = 'cindertooth dir', UP = 'cindertooth notch', AT = 'cindertooth shot', WALL = 'cindertooth wall';
/** Where the last cannon points, and how high. */
export const aimed = () => ({ k: clamp(Math.round(memo[DIR] ?? 2), 1, CANNON.marks), e: clamp(Math.round(memo[UP] ?? 1), 1, CANNON.steps) });
const near = (g: Game, x: number, z: number, k: number, R: number) => { const c = g.view.cam.position, d = Math.hypot(c.x - x, c.z - z); if (d < R) g.view.shake = Math.max(g.view.shake, k * (1 - d / R)); };
const MISS: Record<string, string[]> = { tower: ['The tower takes it personally. It was not the tower\'s turn.', 'Mark eight. That is how all of this started.'], battery: ['It lands in the battery, which has suffered enough.', 'So close. The bad wall is only a little further.'], sea: ['Splash. The sea has been hit worse.', 'A fine shot, if the sea was asking for it.'], ground: ['It digs a small hole next to the large one.', 'Too short. A seagull gives it three out of ten.'] };
export const CINDER_DEEDS: Record<string, Deed> = {
  'cindertooth-letter': (g, s, _i, mine) => { if (mine) g.menus.read(...DRAFTS[s.n]); },
  'cindertooth-aim': (g, s, _i, mine) => {
    const q = aimed(), side = s.n < 2; if (side) q.k += s.n ? 1 : -1; else q.e += s.n === 2 ? 1 : -1; const k = clamp(q.k, 1, CANNON.marks), e = clamp(q.e, 1, CANNON.steps), stuck = k !== q.k || e !== q.e; memo[DIR] = k; memo[UP] = e; sound.play(stuck ? 'thud' : side ? 'ironscrape' : 'ratchet', s.x, s.y + 1, s.z, stuck ? 0.5 : 1);
    if (mine) g.hud.toast(stuck ? 'It will not go any further.' : side ? `The barrel points at mark ${k}.` : `The barrel rests on notch ${e}.`);
  },
  'cindertooth-fire': (g, s, i, mine) => {
    const t = now(g); if (t - (memo[AT] ?? -99) < 4.5 && t >= (memo[AT] ?? -99)) { if (mine) g.hud.toast('Still hot. Blow on it, and wait.'); return; } const q = aimed(), b = shot(i, q.k, q.e), P = g.view.parts, was = memo[WALL] ?? 0; memo[AT] = t; memo['cindertooth shotdir'] = q.k; memo['cindertooth shotnotch'] = q.e; sound.play('fuselit', s.x, s.y + 1, s.z);
    setTimeout(() => { const [x, y, z] = b.a, w = aimYaw(q.k); P.smoke(x, y, z, -Math.sin(w) * 0.9, 0.2 + q.e * 0.1, -Math.cos(w) * 0.9, 1.3); g.view.flashAt(x, y, z, 1, 0.7, 0.35, 1.4); sound.play('cannon', x, y, z); near(g, x, z, 0.7, 40); if (b.T > 1) sound.play('whistledown', x, y + 6, z); }, 1100);
    setTimeout(() => {
      const [x, y, z] = b.b; if (b.what === 'sea') { P.splash(x, 0, z, 2.8); sound.play('splash', x, 0, z, 1.4); } else { P.chips(x, y + 0.3, z, 18, 0.5, 0.44, 0.4, 1.5); P.smoke(x, y + 0.5, z, 0, 1, 0, 1); sound.play(b.what === 'ground' ? 'thud' : 'crash', x, y, z); near(g, x, z, 0.5, 30); }
      if (b.what === 'wall' && !was) { memo[WALL] = 1; memo['cindertooth fell'] = now(g); P.boom(x, y, z, 1.1); P.chips(x, y + 1, z, 30, 0.48, 0.42, 0.4, 2.4); g.view.flashAt(x, y + 1, z, 1, 0.7, 0.4, 2); sound.play('crash', x, y, z, 1.4); setTimeout(() => sound.play('found', x, y, z), 900); if (mine) { g.hud.banner('The bad wall is down', 'Gently, as ordered'); secret(g, i, 0); } return; }
      if (b.what === 'tower') { memo['cindertooth tremble'] = now(g); sound.play('creakslow', x, y + 4, z); } if (mine) g.hud.toast(b.what === 'wall' ? 'Right through the gap. There is no wall left to be sorry about.' : MISS[b.what][Math.floor(Math.random() * 2)]);
    }, 1100 + b.T * 1000);
  },
  'cindertooth-mend': (g, s, _i, mine) => { if (!memo[WALL]) { if (mine) g.hud.toast('It is standing. Just. A cough would do it, but a cannonball is traditional.'); return; } memo[WALL] = 0; memo['cindertooth fell'] = -99; sound.play('crash', s.x, s.y + 1, s.z, 0.6); if (mine) g.hud.toast('Stone by stone, the bad wall is bad again.'); },
  'cindertooth-bucket': (g, s, _i, mine) => {
    const t = now(g), P = g.view.parts; memo['cindertooth wet' + s.n] = t; sound.play('splash', s.x, s.y + 0.6, s.z, 0.5); sound.play('hisswet', s.x, s.y + 0.6, s.z); for (let k = 0; k < 10; k++) setTimeout(() => P.add(s.x + (Math.random() - 0.5), s.y + 0.6, s.z + (Math.random() - 0.5), 0, 1.6 + Math.random(), 0, 0.5, 2.2, 1, 1, 1, 0.5, 0.7, -0.1), k * 120);
    if (!mine) return; const all = HEAPS.every((_h, k) => t - (memo['cindertooth wet' + k] ?? -99) < 90); g.hud.toast(all ? 'All three are out. For a moment. Then they are not. You are now an honorary gunner.' : ['It hisses at you and carries on.', 'The ember drinks it and asks for another.', 'Steam. Silence. Then a small, smug crackle.'][s.n % 3]); if (all) { sound.play('win', s.x, s.y, s.z, 0.6); P.spark(s.x, s.y + 1, s.z, 24, 1, 0.6, 0.25); }
  },
  'cindertooth-bell': (g, s, _i, mine) => { memo['cindertooth bell'] = now(g); for (let k = 0; k < 5; k++) setTimeout(() => sound.play('bell' + (k % 2), s.x, s.y + 2, s.z), k * 260); if (mine) g.hud.toast(['Far away somebody shouts: "WE KNOW!"', 'Nobody comes. It has been rung rather a lot.', 'One bucket in the line falls over, out of habit.'][Math.floor(Math.random() * 3)]); },
  'cindertooth-keg': (g, s, i, mine) => {
    const y = Math.atan2(-(HOLE.x - KEG[0]), -(HOLE.z - KEG[1])), P = g.view.parts; memo['cindertooth keg'] = now(g); sound.play('boom', s.x, s.y + 0.4, s.z, 0.8); P.boom(s.x, s.y + 0.4, s.z, 0.6); P.smoke(s.x, s.y + 0.4, s.z, 0, 0.6, 0, 1); g.view.flashAt(s.x, s.y + 1, s.z, 1, 0.65, 0.3, 1);
    if (mine) { const b = g.player.b; b.y += 0.4; b.vy = 13.5; b.vx = -Math.sin(y) * 15; b.vz = -Math.cos(y) * 15; b.ground = false; g.view.shake = Math.max(g.view.shake, 0.5); g.hud.toast('This is how the gunner left the tower. He recommends it.'); }
  },
};

