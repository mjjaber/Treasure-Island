import { sound, voices } from '../core/audio';
import { hyp } from '../core/math';
import { save, store } from '../core/save';
import type { Game } from '../game';
import type { Ev } from '../sim/types';
import { el, esc } from '../ui/dom';
import { INKWELL } from '../world/layout';
import { CARRY, COOK, FULL, ONIONS, onionSpots, SOUP } from '../world/soup';
import { islands } from '../world/world';
import * as THREE from 'three';

voices({
  onion: (v) => { v.tone(0, 'sine', 180, 420, 0.2, 0.16, 0.01); v.air(0.02, 0.2, 0.18, 400, 1800, 'bandpass', 1.5); v.tone(0.2, 'sine', 620, 700, 0.07, 0.6, 0.08); },
  potgong: (v) => { for (const t of [0, 0.34, 0.68]) { v.bell(t, 50, 0.22); v.tone(t, 'triangle', 148, 139, 0.12, 0.5, 0.005); v.air(t, 0.2, 0.05, 1800, 900, 'bandpass', 2); } },
  // rude, long, and deeply content
  slurp: (v) => { v.air(0, 0.5, 2.6, 300, 1500, 'bandpass', 3); v.tone(0, 'sawtooth', 62, 150, 0.1, 2.5, 0.2); for (let i = 0; i < 12; i++) v.tone(0.2 + i * 0.19, 'sine', 130 + i * 16, 240 + i * 24, 0.12, 0.13, 0.02); v.tone(2.8, 'sine', 90, 44, 0.4, 0.5, 0.02); },
  krakenhum: (v) => { [[0, 55, 73], [1.3, 73, 65], [2.5, 65, 82], [3.9, 82, 55]].forEach(([t, a, b]) => { v.tone(t, 'sine', a, b, 0.42, 1.6, 0.3); v.tone(t, 'triangle', a * 2, b * 2, 0.12, 1.6, 0.35); v.tone(t, 'sine', a * 3.01, b * 3, 0.05, 1.5, 0.4); }); },
  spill: (v) => { v.air(0, 0.4, 0.5, 1400, 300, 'lowpass', 1); v.bell(0.1, 47, 0.14); for (let i = 0; i < 5; i++) v.air(0.35 + i * 0.12, 0.12, 0.07, 800, 500, 'bandpass', 2); },
});
type Use = { label: string; icon: string; hold?: number; run: () => void };
const V = new THREE.Vector3(), CALM = 4;
/** The pirate's side of Soup for a Kraken. */
export class Soup {
  constructor(private g: Game) {}
  private part(n: number) { const t = this.g.env.tale; return t?.startsWith('soup:') ? +(t.split(':')[n] ?? 0) : -1; }
  /** Chapter, or -1. */ get k() { return this.part(1); } /** onions pulled up (bits), or how full the pot is */ get val() { return this.part(2); } /** number of the pot among the items, 0 when it is empty */ get pot() { return this.part(3); }
  get done() { return (save.tale.soup ?? 0) >= 99; }
  places = onionSpots;
  private item() { return this.g.items.find((i) => i.id === this.pot); }
  /** The pot is on deck, the ship lies quietly in the Inkwell: call it to the table. */
  private ready() { const s = this.g.myShip(), i = this.item(); return !!s && !!i && i.space === s.id && !i.holder && this.g.player.space === s.id && hyp(s.x - INKWELL.x, s.z - INKWELL.z) < INKWELL.r * 0.9 && s.v < CALM; }
  objective(wx: number, wz: number): { title: string; text: string; strong: boolean; at?: { x: number; z: number } } | null {
    const k = this.k, c = SOUP[k], g = this.g; if (!c || k === FULL) return null; const keeper = islands.filter((i) => i.type === 'haven').map((i) => i.npcs.find((n) => n.role === 'keeper')!).filter(Boolean).sort((a, b) => hyp(a.x - wx, a.z - wz) - hyp(b.x - wx, b.z - wz))[0], title = c.title;
    if (k === ONIONS) { const L = onionSpots().filter((_, i) => !(this.val & (1 << i))).sort((a, b) => hyp(a.x - wx, a.z - wz) - hyp(b.x - wx, b.z - wz)), n = 3 - L.length; return { title, text: n ? `${n} of 3. They like warm ground.` : c.text, strong: false, at: L[0] }; }
    if (k === COOK) { const n = Math.min(3, save.creel.length / 2); return { title, text: n < 3 ? `${n} of 3 in your creel. Cast a line anywhere.` : 'Take everything to the keeper of a tavern.', strong: false, at: n < 3 ? undefined : keeper }; }
    if (k === CARRY) { if (!this.pot) return { title: 'An empty pot', text: 'Any keeper will fill it again.', strong: false, at: keeper }; const s = g.myShip(), i = this.item(), d = s ? hyp(s.x - INKWELL.x, s.z - INKWELL.z) : 999, full = `The pot is ${this.val}% full. `; if (i?.holder && s) return { title, text: full + 'Put it down on the deck.', strong: true, at: g.player.space ? undefined : s }; return { title, text: full + (this.ready() ? 'Bang on it!' : d < INKWELL.r * 0.9 ? 'Lie still here.' : 'Sail gently to the Inkwell.'), strong: true, at: d < INKWELL.r * 0.9 ? undefined : INKWELL }; }
    return { title, text: c.text, strong: true };
  }
  uses(x: number, y: number, z: number, add: (x: number, z: number, r: number, u: Use) => void) {
    const k = this.k, g = this.g; if (k === ONIONS && !g.player.space && !g.player.carry) onionSpots().forEach((q, i) => { if (!(this.val & (1 << i)) && hyp(q.x - x, q.z - z) < 3 && Math.abs(q.y - y) < 2.5) add(q.x, q.z, 3, { label: 'Pull up the onion', icon: 'hand', hold: 1.2, run: () => g.act(['soup', 'onion', i]) }); });
    if (k === CARRY && !g.player.carry && this.ready()) { const i = this.item()!; g.view.at(i, g, V); if (hyp(V.x - x, V.z - z) < 3.2) add(V.x, V.z, 3.2, { label: 'Bang on the pot', icon: 'bell', hold: 1.1, run: () => { sound.play('potgong', V.x, V.y, V.z, 1.6); g.act(['soup', 'ring']); } }); }
  }
  offer(s: HTMLElement) {
    const g = this.g, M = g.menus, k = this.k; if (k < 0) { if (this.done || g.env.tale) return; s.append(M.btn('What does a kraken eat?', 'pot', () => { const n = save.tale.soup ?? 0, b = M.card('tale', 'Soup for a Kraken', 'A tale for one crew and a steady hand', 'n'); for (const t of ['“Sailors, they say. Nonsense. I have asked around. It has never once finished one.”', '“That animal is not wicked. It is hungry. And in three hundred years, all that anybody has brought it is cannonballs.”', '“My mother had a recipe. Fire onions, three fish, and a pot you could bathe in. Somebody would have to carry it out there. Without spilling.”']) b.append(el(`<p class="say">${esc(t)}</p>`)); b.append(M.btn(n > 0 ? 'Go on with the soup' : 'I will bring it lunch', 'sail', () => { M.close(); g.act(['soup', 'begin', Math.max(0, n - 1)]); }, 'p'), M.btn('I would rather not', '', () => M.close())); })); return; }
    const fish = save.creel.length / 2; if (k === COOK) s.append(M.btn(fish >= 3 ? 'Three onions, three fish' : 'About that soup', 'pot', () => { if (fish < 3) { g.hud.toast('It needs three fish. Any kind. They all taste of fish.'); return; } M.close(); g.act(['soup', 'cook']); }, fish >= 3 ? 'p' : '')); else if (k === CARRY && !this.pot) s.append(M.btn('I spilled it. All of it', 'pot', () => { M.close(); g.act(['soup', 'cook']); g.hud.chat('The keeper', 'I made extra. I have met sailors before.'); }, 'p'));
    else s.append(M.btn('About that soup', 'pot', () => { const b = M.card('tale', 'Soup for a Kraken', SOUP[k].title, 'n'); b.append(el(`<p class="say">${esc(SOUP[k].text)}</p>`), M.btn('Back to work', 'sail', () => M.close(), 'p'), M.btn('Leave it for another day', 'x', () => { g.act(['soup', 'stop']); M.close(); })); }));
  }
  /** Returns false if the news was not about soup. */
  on(e: Ev, later: (s: number, f: () => void) => void): boolean {
    const g = this.g, h = g.hud, w = String(e[2]), s = g.myShip(), at = () => [s?.x, 2, s?.z] as const, P = g.view.parts;
    switch (w) {
      case 'onion': { const q = onionSpots()[+e[3]]; sound.play('onion', q.x, q.y, q.z); P.spark(q.x, q.y + 0.5, q.z, 12, 1, 0.5, 0.2); P.chips(q.x, q.y + 0.1, q.z, 10, 0.3, 0.22, 0.18, 0.7); return true; }
      case 'spilt': h.banner('That was the soup', 'It is mostly on the deck now. Any keeper has more.'); sound.play('spill'); return true;
      case 'lost': h.toast('The soup has gone into the sea. The fish are delighted.'); sound.play('spill'); return true;
      case 'took': sound.play('creak', ...at(), 1.4); return true;
      case 'slurp': sound.play('slurp', ...at(), 2.2); g.view.shake = Math.max(g.view.shake, 0.5); if (s) for (let i = 0; i < 40; i++) { const a = Math.random() * 6.3, d = 9 + Math.random() * 8; P.add(s.x + Math.cos(a) * d, 0.2, s.z + Math.sin(a) * d, 0, 1.5 + Math.random() * 2, 0, 0.12 + Math.random() * 0.2, 1.4, 0.75, 0.9, 0.95, 0.5, 2); } return true;
      case 'hum': sound.play('krakenhum', ...at(), 2.6); h.chat('', 'Something very large is humming.'); return true;
      case 'hello': h.banner('An old friend', 'Many arms, all of them waving'); sound.play('krakenhum', ...at(), 2); return true;
    }
    if (w !== 'soup') return false; const k = +e[3], c = SOUP[k]; if (!c) return true; if (!this.done && k < FULL && k + 1 > (save.tale.soup ?? 0)) save.tale.soup = k + 1; save.tale.now = 2; store();
    if (k === FULL) { const first = !this.done, gold = first ? 1500 : 400; save.tale.soup = 99; save.gold += gold; save.stats.earned = (save.stats.earned ?? 0) + gold; save.stats.tales = (save.stats.tales ?? 0) + 1; store(); h.banner('A full kraken', 'It has licked the pot clean, and would like you to have a few things.'); sound.play('win'); later(6, () => { h.banner('A friend with many arms', 'The kraken leaves your ship in peace, unless you shoot first.'); h.toast(`${gold} gold, and nobody was eaten`, 'gold'); }); return true; }
    later(k ? 1.2 : 0, () => { h.banner(c.title, c.text); sound.play('page'); }); (c.say ?? []).forEach(([n, t], i) => later(0.1 + i * 3, () => h.chat(n, t))); return true;
  }
}
