import { Vector3 } from 'three';
import { sound, voices } from '../core/audio';
import { hyp } from '../core/math';
import { save, store } from '../core/save';
import type { Game } from '../game';
import type { Ev } from '../sim/types';
import { BELLS, BOTTLE, DOOR, DUEL, HOARD, KEY, MAGPIE, MORNING, NIGHT, QUICK, REED, RIVAL, SAGA, sagaPlaces, SONG, WIDOW, COLD, CRAB, HILL } from '../world/saga';
import { lair } from '../sim/foes';
import { COIL } from '../world/layout';
import { NIGHTBIRD } from '../world/pets';

voices({
  // a wet finger on a bell of glass
  ...Object.fromEntries(BELLS.map(([m], i) => ['glassbell' + i, (v: V) => { const q = 2 ** ((m - 69) / 12); for (const [f, a, d] of [[440, 0.22, 2.2], [880, 0.07, 1.6], [1214, 0.05, 1.1], [2376, 0.03, 0.5]]) v.tone(0, 'sine', f * q, f * q, a, d, 0.004); }])),
  wrongbell: (v) => { v.tone(0, 'triangle', 190, 120, 0.2, 0.5, 0.01); v.air(0, 0.1, 0.2, 2500, 700, 'bandpass', 1); },
  // seven stones come up out of the sea
  sevenrise: (v) => { v.tone(0, 'sine', 30, 44, 0.5, 7, 1.5); v.air(0, 0.4, 7, 160, 700, 'lowpass', 1); [38, 45, 50, 54, 57, 62, 66].forEach((n, i) => { v.bell(0.8 + i * 0.75, n, 0.16); v.bell(0.8 + i * 0.75, n + 12, 0.07); }); },
  // and there was light
  firstlight: (v) => { v.tone(0, 'sine', 73, 73, 0.4, 7, 1.2); [50, 57, 62, 66, 69, 74, 78, 81, 86].forEach((n, i) => { v.bell(i * 0.17, n, 0.1); v.tone(i * 0.17, 'triangle', 440 * 2 ** ((n - 69) / 12), 440 * 2 ** ((n - 69) / 12), 0.05, 6 - i * 0.2, 0.8); }); v.air(0, 0.25, 3.5, 300, 5200, 'bandpass', 0.7); },
  keyturn: (v) => { for (let i = 0; i < 5; i++) { v.air(i * 0.16, 0.14, 0.05, 1900, 1200, 'bandpass', 5); v.tone(i * 0.16, 'square', 130 + i * 24, 90, 0.05, 0.05); } v.tone(0.95, 'sine', 62, 38, 0.6, 1.6, 0.01); v.bell(0.95, 50, 0.2); },
});
type V = Parameters<Parameters<typeof voices>[0][string]>[0];
type Use = { label: string; icon: string; hold?: number; run: () => void };
const NAMES = ['red', 'golden', 'green', 'blue', 'violet'];
/** The pirate's side of The Map With No Edge: what to do next, what to touch on the way, who speaks, and what it is worth. */
export class SagaTale {
  private later: [number, () => void][] = []; /** which bell rings now, for the picture: seconds left */ lit = [0, 0, 0, 0, 0]; /** seconds since the stones began to rise, since the lid began to open */ rose = -1; open = -1; private tipped = 0;
  constructor(private g: Game) {}
  /** Chapter, or -1. */
  get k() { return (this.g.env.saga ?? 0) - 1; }
  get done() { return (save.tale.saga ?? 0) >= 99; }
  /** Pieces of the map in the pocket, 0..7. */
  get pieces() { return this.done ? 7 : Math.max(0, Math.min(7, (this.k >= 0 ? this.k : (save.tale.saga ?? 1) - 1) - 1)); }
  begin() { this.later = []; this.rose = this.open = -1; this.lit.fill(0); if (!this.g.sim || this.done || save.tale.sagaOff) return; this.g.act(['saga', 'begin', Math.max(0, (save.tale.saga ?? 1) - 1)]); }
  private ship() { return this.g.ships.find((s) => s.name === RIVAL && s.team === 1 && !s.sink); }
  where(k = this.k): { x: number; z: number } | undefined {
    const P = sagaPlaces(); if (k === BOTTLE) return P.lamp; if (k === SONG) return P.choir; if (k === MAGPIE) return P.magpie; if (k === QUICK) return this.ship(); if (k === COLD) return COIL; if (k === NIGHT) return DOOR; const b = k === CRAB ? 1 : k === HILL ? 4 : k === WIDOW ? 5 : -1; return b >= 0 ? lair(b) ?? undefined : undefined;
  }
  objective(wx: number, wz: number): { title: string; text: string; strong: boolean; at?: { x: number; z: number } } | null {
    const k = this.k, c = SAGA[k]; if (!c || k === MORNING) return null; const at = this.where(), d = at ? hyp(at.x - wx, at.z - wz) : 0, strong = k >= NIGHT && !!this.g.player.space && hyp(DOOR.x - wx, DOOR.z - wz) < 900; let text = c.text;
    if (k === SONG && d < 30) text = 'Stand between the bells and hum. Then play back what you hear.'; if (k === QUICK) text = at ? 'There she is! Cannons are on both sides.' : 'Sail out to open water. She cannot resist a race.'; if (k === WIDOW && d < 120 && this.g.view.sky.night < 0.6) text = 'She comes when it is dark. It will not be long.'; if (k === NIGHT && !this.g.player.space) text = 'Board your ship.'; if (k === DUEL && !this.g.mobs.some((m) => m.name === REED)) text = 'Stay on deck. Somebody is coming.'; if (k === MAGPIE && d < 40) text = 'Dive. It lies on the sand beside the wreck.';
    return { title: c.title, text, strong, at: k > NIGHT ? undefined : at };
  }
  uses(x: number, y: number, z: number, add: (x: number, z: number, r: number, u: Use) => void) {
    const k = this.k, g = this.g; if (k < 0 || g.player.carry) return; const P = sagaPlaces(), near = (q: { x: number; y: number; z: number }, r: number, h = 3) => hyp(q.x - x, q.z - z) < r && Math.abs(q.y - y) < h;
    if (g.player.space) { if (k === KEY && hyp(x - DOOR.x, z - DOOR.z) < 200) add(x, z, 3, { label: 'Turn the key', icon: 'hand', hold: 2.6, run: () => g.act(['saga', 'key']) }); return; }
    if (k === BOTTLE && near(P.lamp, 3.2)) add(P.lamp.x, P.lamp.z, 3.2, { label: 'Open the bottle', icon: 'hand', hold: 1.4, run: () => g.act(['saga', 'bottle']) });
    else if (k === MAGPIE && near(P.magpie, 3.6, 4)) add(P.magpie.x, P.magpie.z, 3.6, { label: 'Take what shines', icon: 'hand', hold: 1.4, run: () => g.act(['saga', 'feather']) });
    else if (k === SONG) { let b = -1, bd = 1.7; P.bells.forEach((q, i) => { const d = hyp(q.x - x, q.z - z); if (d < bd && Math.abs(q.y - y) < 3) { b = i; bd = d; } }); if (b >= 0) add(P.bells[b].x, P.bells[b].z, 1.8, { label: `Ring the ${NAMES[b]} bell`, icon: 'hand', run: () => g.act(['saga', 'bell', b]) }); else if (near(P.choir, 3)) add(P.choir.x, P.choir.z, 3, { label: 'Hum, and listen', icon: 'hand', run: () => g.act(['saga', 'hum']) }); }
  }
  private after(s: number, f: () => void) { this.later.push([s, f]); }
  private tone(n: number, loud = 1) { const q = sagaPlaces().bells[n]; this.lit[n] = 0.55; sound.play('glassbell' + n, q.x, q.y + 1.5, q.z, loud); this.g.view.parts.spark(q.x, q.y + 1.6, q.z, 5, ((BELLS[n][1] >> 16) & 255) / 255, ((BELLS[n][1] >> 8) & 255) / 255, (BELLS[n][1] & 255) / 255); }
  on(e: Ev) {
    const g = this.g, h = g.hud, w = String(e[2]), n = (i: number) => +e[i];
    if (w === 'stop') { save.tale.sagaOff = 1; store(); return; }
    if (w === 'song') { const s = String(e[3]); h.toast(n(4) ? 'Another verse. Listen.' : 'The choir hums. Listen.'); [...s].forEach((c, i) => this.after(0.9 + i * 0.72, () => this.tone(+c))); this.after(1.1 + s.length * 0.72, () => h.toast('Now you.')); return; }
    if (w === 'bell') { if (n(4) < 0) { const q = sagaPlaces().bells[n(3)]; sound.play('wrongbell', q.x, q.y + 1.5, q.z); this.lit[n(3)] = 0.3; h.toast('Not quite. Stand in the middle and hum to hear it again.'); } else this.tone(n(3)); return; }
    if (w === 'verse') { sound.play('win'); this.after(1, () => h.toast(n(3) === 1 ? 'They liked that. Hum again, there is more.' : 'They are quite excited. One more verse.', 'gold')); return; }
    if (w === 'quick') { h.banner(RIVAL, 'Captain Sabine Quick, always there first'); h.chat('Sabine Quick', 'Yoo-hoo! Looking for this?'); sound.play('bell'); return; }
    if (w === 'rise') { this.rose = 0; sound.play('sevenrise', DOOR.x, 2, DOOR.z, 3); g.view.shake = Math.max(g.view.shake, 1.2); h.banner('The seven stones', 'One for each who never gave it back'); return; }
    if (w === 'half') { h.chat(REED, 'Oh, this is fun! Lads! Come and lose with me!'); return; }
    const k = n(3), c = SAGA[k]; if (w !== 'part' || !c) return; const fresh = !this.done && k + 1 > (save.tale.saga ?? 0); delete save.tale.sagaOff;
    if (k === MORNING) { this.morning(!this.done); return; } if (!this.done) { if (k + 1 > (save.tale.saga ?? 0)) save.tale.saga = k + 1; store(); } const got = SAGA[k - 1]?.piece;
    if (k === CRAB && fresh) sound.play('page'); if (got && fresh) { g.player.wpos(W); sound.sting(k === NIGHT ? 'triumph' : 'wonder'); g.view.parts.spark(W.x, W.y + 1.4, W.z, 34, 1, 0.82, 0.4); g.view.flashAt(W.x, W.y + 1.5, W.z, 1, 0.8, 0.4, 2); this.after(2.2, () => h.banner(`${got[0]}: piece ${k - 1} of 7`, got[1][0].toUpperCase() + got[1].slice(1))); this.after(7.5, () => { h.toast(c.title, 'gold'); if (!this.tipped++) h.tip('The great map is in your satchel: open the menu and look at it.', 6); }); } else this.after(k ? 0.5 : 9, () => h.toast(c.title, 'gold'));
    c.say.forEach(([who, t], i) => this.after((k ? 5 : 9.5) + i * 4, () => h.chat(who, t))); if (k === DUEL) { this.after(5.5, () => h.banner(REED, 'three hundred years late for supper')); if (this.rose < 0) this.rose = 0; } if (k === KEY) { sound.sting('wonder'); this.after(1, () => h.banner('She laughs', 'and puts a key into your hand')); }
  }
  /** What it was all about. */
  private morning(first: boolean) {
    const g = this.g, h = g.hud, gold = first ? 10000 : 2500; this.open = 0; g.finale = g.env.t + 88; sound.play('keyturn'); g.view.shake = Math.max(g.view.shake, 0.8); save.tale.saga = 99; delete save.tale.sagaOff; save.gold += gold; save.stats.earned = (save.stats.earned ?? 0) + gold; save.stats.tales = (save.stats.tales ?? 0) + 1; store();
    this.after(3, () => h.banner('The first morning', 'It was never gold')); this.after(4, () => { sound.play('firstlight', HOARD.x, 6, HOARD.z, 2); g.view.flashAt(HOARD.x, 10, HOARD.z, 1, 0.8, 0.5, 6); g.view.shake = Math.max(g.view.shake, 1); });
    this.after(12, () => h.chat(REED, 'They were going to sell them, you know. The mornings. One by one, to whoever could pay.')); this.after(19, () => h.chat(REED, 'So I took the first one, the one all the others are made of. Look at it. Just look at it.'));
    this.after(27, () => h.chat(REED, 'And now it is everybody’s again. You did that.')); this.after(34, () => h.chat('', 'Far in the west, on the shore of the Three Widows, a kettle begins to sing.')); this.after(40, () => h.chat(REED, 'Is that … she kept the kettle on? All this time? Excuse me. I am late for breakfast.'));
    this.after(47, () => { if (first) g.powers.gain('sword.dawn'); }); this.after(55, () => { if (first) g.pets.gain(NIGHTBIRD); }); this.after(63, () => { h.banner('The greatest treasure of all time', `${gold.toLocaleString('en')} gold, and every morning from now on`); sound.sting(); }); this.after(72, () => h.toast('There is treasure floating all around the ship!', 'gold'));
  }
  step(dt: number) {
    const V = this.g.view.saga; V.rose = this.rose; V.open = this.open; V.lit = this.lit; this.g.view.sky.want = V.sky;
    for (const q of [...this.later]) if ((q[0] -= dt) <= 0) { this.later.splice(this.later.indexOf(q), 1); q[1](); } for (let i = 0; i < 5; i++) this.lit[i] = Math.max(0, this.lit[i] - dt); const k = this.k;
    if (k >= DUEL) { if (this.rose < 0) this.rose = 60; this.rose += dt; } else this.rose = -1; if (k === MORNING) { if (this.open < 0) this.open = 30; this.open += dt; if (this.open > 3.6 && this.open < 70 && Math.random() < dt * 30) { const a = Math.random() * 6.283, v = 3 + Math.random() * 9; this.g.view.parts.add(HOARD.x + Math.cos(a) * 3, 9, HOARD.z + Math.sin(a) * 3, Math.cos(a) * v, 14 + Math.random() * 14, Math.sin(a) * v, 0.25 + Math.random() * 0.4, 3.4, 1, 0.78, 0.3, -1, 0, 9); } } else this.open = -1;
  }



}
const W = new Vector3();
