import { sound, voices } from '../core/audio';
import { hyp } from '../core/math';
import { save, store } from '../core/save';
import type { Game } from '../game';
import type { Ev, Mob } from '../sim/types';
import { el, esc } from '../ui/dom';
import { waveHeight } from '../world/waves';
import { Soup } from './soup';
import { CLIMB, FIGHT, KINDLE, LENS, LIGHT, LIT, ninth, NINTH_LAMP, SPARK, talePlaces, WICK } from '../world/tales';

voices({
  // a wet finger on the rim of a glass as big as a barrel
  glassring: (v) => { for (const [f, a] of [[523, 0.12], [1046, 0.07], [1571, 0.045], [2349, 0.02]]) v.tone(0, 'sine', f * 0.998, f, a, 2.6, 0.25); v.bell(0.02, 84, 0.05); },
  page: (v) => { v.air(0, 0.14, 0.22, 2600, 900, 'bandpass', 1.2); v.bell(0.16, 62, 0.07); v.bell(0.34, 69, 0.06); v.bell(0.6, 74, 0.05); },
  rowbell: (v) => { v.bell(0, 79, 0.1); v.bell(0.02, 91, 0.03); },
  oars: (v) => { v.air(0, 0.1, 0.16, 300, 700, 'bandpass', 2); v.air(0.34, 0.16, 0.5, 900, 300, 'lowpass', 1); },
  // the wick catches, the glass wakes up, and nine notes climb
  kindle: (v) => { v.air(0, 0.3, 0.9, 200, 2400, 'bandpass', 0.8); v.tone(0.1, 'sine', 65, 98, 0.28, 3.4, 0.5); [45, 52, 57, 61, 64, 69, 73, 76, 81].forEach((n, i) => { v.bell(0.5 + i * 0.24, n, 0.1); v.tone(0.5 + i * 0.24, 'triangle', 440 * 2 ** ((n - 69) / 12), 440 * 2 ** ((n - 69) / 12), 0.045, 4.2 - i * 0.24, 0.4); }); },
});
type Use = { label: string; icon: string; hold?: number; run: () => void };
/** The pirate's side of a tale: what to do next, things to use on the way, voices, and the reward. */
export class Tale {
  private bell = 3; private oar = 0; private later: [number, () => void][] = [];
  /** the other tale */ soup: Soup;
  constructor(private g: Game) { this.soup = new Soup(g); }
  /** Chapter, or -1. */
  get k() { const t = this.g.env.tale; return t?.startsWith('lamp:') ? +t.split(':')[1] : -1; }
  get done() { return (save.tale.lamp ?? 0) >= 99; }
  places = talePlaces; home = ninth;
  /** A new sea: open the book where it was left. Only the host's book counts. */
  begin() { this.later = []; if (!this.g.sim) return; const n = save.tale.lamp ?? 0, m = save.tale.soup ?? 0, now = save.tale.now; /* 0: put away at the keeper's, 1 or 2: this one was open last */ if (m >= 99) this.g.act(['soup', 'friend']); else if (m > 0 && now !== 0 && (now === 2 || !n || n >= 99)) this.g.act(['soup', 'begin', m - 1]); if (n >= 99) this.g.act(['tale', 'lit']); else if (n > 0 && now !== 0) this.g.act(['tale', 'begin', n - 1]); }
  objective(wx: number, wz: number): { title: string; text: string; strong: boolean; at?: { x: number; z: number } } | null {
    const k = this.k, c = NINTH_LAMP[k]; if (this.soup.k >= 0) return this.soup.objective(wx, wz); if (!c || k === LIT) return null; const P = talePlaces(), e = this.g.env, title = c.title, strong = k === LIGHT ? !!e.gx : k > LIGHT;
    if (k === LIGHT) { if (!e.gx) return { title, text: c.text, strong }; const at = { x: e.gx, z: e.gz! }, d = hyp(at.x - wx, at.z - wz); return { title, text: d > 260 ? 'It is waiting for you.' : 'Follow the little light. Let it lead.', strong, at: d > 200 ? at : undefined }; }
    return { title, text: c.text, strong, at: k === LENS ? P.lens : k === WICK ? P.wick : k === SPARK ? P.sellin : k === FIGHT ? P.foot : P.lamp };
  }
  uses(x: number, y: number, z: number, add: (x: number, z: number, r: number, u: Use) => void) {
    this.soup.uses(x, y, z, add); const k = this.k; if (k < 0 || this.g.player.carry) return; const P = talePlaces(), at = (q: { x: number; y: number; z: number }, r: number, h: number) => hyp(q.x - x, q.z - z) < r && Math.abs(q.y - y) < h, go = (w: string) => () => this.g.act(['tale', w]);
    if (k === LENS && at(P.lens, 3.2, 3)) add(P.lens.x, P.lens.z, 3.2, { label: 'Lift the glass', icon: 'hand', hold: 1.6, run: go('lens') }); else if (k === WICK && at(P.wick, 3.3, 2.5)) add(P.wick.x, P.wick.z, 3.3, { label: 'Open the tin box', icon: 'hand', hold: 1.4, run: go('wick') });
    else if (k === CLIMB && at(P.lamp, 3.4, 1.5)) add(P.lamp.x, P.lamp.z, 3.4, { label: 'Set the glass', icon: 'hand', hold: 2, run: go('set') }); else if (k === KINDLE && at(P.lamp, 3.4, 1.5)) add(P.lamp.x, P.lamp.z, 3.4, { label: 'Light the lamp', icon: 'fire', hold: 2.4, run: go('light') });
  }
  /** What the keeper of the tavern has to say about it. */
  offer(s: HTMLElement) {
    const g = this.g, M = g.menus, n = save.tale.lamp ?? 0; save.tips.story = 1; this.soup.offer(s); if (n >= 99 || this.soup.k >= 0) return; if (this.k >= 0) { s.append(M.btn('The ninth lamp', 'fire', () => { const c = NINTH_LAMP[this.k], b = M.card('tale', 'The Ninth Lamp', c.title, 'n'); b.append(el(`<p class="say">${esc(c.text || 'It burns.')}</p>`), M.btn('Back to the sea', 'sail', () => M.close(), 'p'), M.btn('Put the tale away for now', 'x', () => { g.act(['tale', 'stop']); M.close(); })); })); return; }
    s.append(M.btn('Why are there only eight lamps?', 'fire', () => {
      const b = M.card('tale', 'The Ninth Lamp', 'A tale for one crew and a whole evening', 'n'); for (const t of ['“Count the lights from my pier on a clear night. Eight. My grandmother counted nine.”', '“There was a rock in the south with a lamp on it, and a woman named Ysolde Tarn who kept it. One night it went out, and afterwards somebody scratched it off every chart there was.”', '“And since then, in every storm, sailors see a small light, rowing. The ones who follow it come home.”']) b.append(el(`<p class="say">${esc(t)}</p>`));
      b.append(M.btn(n > 0 ? 'Go on with the tale' : 'Somebody should light it again', 'sail', () => { M.close(); g.act(['tale', 'begin', Math.max(0, n - 1)]); }, 'p'), M.btn('Not tonight', '', () => M.close()));
    }));
  }
  /** Old Sellin knows something. */
  ask(m: Mob) {
    const M = this.g.menus, b = M.card('tale', 'Old Sellin', 'about the ninth lamp', 'n', true); for (const t of ['“The ninth! Oh, I used to sing to it. It was a very good listener.”', '“When they put it out, one spark jumped into the sea sooner than go dark. I caught it. I have kept it under my tongue for thirty years. It is why I talk like this.”', '“Here. It is still warm. Do not swallow.”']) b.append(el(`<p class="say">${esc(t)}</p>`));
    b.append(M.btn('Hold out your hand', 'hand', () => { M.close(); sound.play('mer', m.x, m.y, m.z); this.g.act(['tale', 'spark']); }, 'p'));
  }
  on(e: Ev, mine: boolean) {
    if (this.soup.on(e, (s, f) => this.after(s, f))) return; const g = this.g, h = g.hud, w = String(e[2]), P = talePlaces(); if (w === 'stop') { save.tale.now = 0; store(); return; } if (w === 'seen') { h.banner('There!', 'A small light, rowing where nobody rows.'); sound.play('rowbell', g.env.gx, 1, g.env.gz, 2); return; } if (w === 'wait') { h.toast('The little light is waiting for you.'); return; } if (w === 'vane') { h.banner('Orrin Vane', 'who put it out'); sound.play('thunder'); return; }
    const k = +e[3], c = NINTH_LAMP[k]; if (!c) return; if (!this.done && k + 1 > (save.tale.lamp ?? 0) && k < LIT) save.tale.lamp = k + 1; if (!this.done && k < LIT) { save.tale.now = 1; store(); } const X = g.view.parts;
    if (k === LIT) { this.finale(); return; } this.after(k === LENS ? 0 : 1.4, () => { h.banner(c.title, c.text); sound.play('page'); }); (c.say ?? []).forEach(([n, t], i) => this.after(0.1 + i * 3, () => h.chat(n, t)));
    if (k === WICK) { sound.play('glassring', P.lens.x, P.lens.y, P.lens.z, 1.4); for (let i = 0; i < 16; i++) X.add(P.lens.x + Math.random() - 0.5, P.lens.y + 0.3, P.lens.z + Math.random() - 0.5, 0, 0.6 + Math.random(), 0, 0.05 + Math.random() * 0.05, 1.6, 0.8, 1, 1, 0.5); } if (k === SPARK) { sound.play('found', P.wick.x, P.wick.y, P.wick.z); X.spark(P.wick.x, P.wick.y + 0.6, P.wick.z, 16, 0.5, 0.8, 1); }
    if (k === LIGHT && mine) X.spark(g.player.b.x, g.player.b.y + 1, g.player.b.z, 20, 1, 0.7, 0.3); if (k === FIGHT) { sound.play('glassring', P.lamp.x, P.lamp.y + 1.5, P.lamp.z, 2.4); X.spark(P.lamp.x, P.lamp.y + 1.8, P.lamp.z, 24, 0.7, 0.95, 1); } if (k === KINDLE) sound.play('win');
  }
  private after(s: number, f: () => void) { this.later.push([s, f]); }
  private finale() {
    const g = this.g, h = g.hud, P = talePlaces().lamp, first = !this.done; sound.play('kindle'); g.view.flashAt(P.x, P.y + 2, P.z, 1, 0.8, 0.45, 2.5); g.view.parts.spark(P.x, P.y + 1.9, P.z, 50, 1, 0.8, 0.4); save.tale.lamp = 99; const gold = first ? 3000 : 800; save.gold += gold; save.stats.earned = (save.stats.earned ?? 0) + gold; save.stats.tales = (save.stats.tales ?? 0) + 1; store();
    this.after(1.5, () => h.banner('The ninth lamp burns', 'So that nobody has to find the way alone.')); this.after(7.5, () => h.chat('', 'Far away, one after another, eight small lights answer.')); this.after(13, () => h.chat('Ysolde Tarn', 'Oh. There you are. I was beginning to think I had miscounted.')); this.after(19, () => h.chat('Ysolde Tarn', 'My arms are very tired. I think I shall go home now. Mind the lamp, will you?'));
    this.after(27, () => { if (first) h.banner('Keeper of the lamp', 'Your own small lantern now shines twice as far.'); h.toast(`${gold} gold, and a place on every chart`, 'gold'); sound.play('win'); });
  }
  step(dt: number) {
    const g = this.g, e = g.env; g.view.torch = (this.done ? 2 : 1) * g.pets.glow; for (const q of [...this.later]) if ((q[0] -= dt) <= 0) { this.later.splice(this.later.indexOf(q), 1); q[1](); }
    if (e.gx && (this.k === LIGHT || this.k === LIT)) { const c = g.view.cam.position, d = hyp(e.gx - c.x, e.gz! - c.z); this.bell -= dt; this.oar -= dt; if (this.bell < 0) { this.bell = 6.5; if (d < 420) sound.play('rowbell', e.gx, waveHeight(e.gx, e.gz!, e.t) + 1, e.gz!, 2.2); } if (this.oar < 0) { this.oar = 2.51; if (d < 90) sound.play('oars', e.gx, 0.5, e.gz!, 1.2); } }
  }
}
