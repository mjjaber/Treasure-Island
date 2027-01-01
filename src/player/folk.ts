import { sound, voices } from '../core/audio';
import { hyp } from '../core/math';
import { save, store } from '../core/save';
import type { Game } from '../game';
import type { Ev, Mob } from '../sim/types';
import { FOLK, clearWay, folkHomes } from '../world/folk';
import { deeps } from '../world/deep';
import { SPARK } from '../world/tales';
import { owed } from './harbour';
import { I } from '../ui/icons';
import { el, esc } from '../ui/dom';

voices({
  // a voice under water: two soft tones that slide
  mer: (v) => { const b = 330 * (0.9 + v.r * 0.25); v.tone(0, 'sine', b, b * 1.5, 0.12, 0.5, 0.08); v.tone(0.22, 'sine', b * 1.5, b * 1.26, 0.1, 0.55, 0.06); v.tone(0.02, 'triangle', b / 2, b * 0.75, 0.05, 0.6, 0.1); },
  mershy: (v) => { v.tone(0, 'sine', 620, 840, 0.1, 0.14, 0.02); v.tone(0.14, 'sine', 780, 460, 0.08, 0.24, 0.02); v.air(0.02, 0.1, 0.3, 500, 1400, 'bandpass', 2); },
  // eleven seconds of a very old song
  mersong: (v) => { const N = [0, 3, 7, 5, 3, 0, -2, 0, 7, 10, 12, 10, 7, 5, 3, 0], T = [0, 0.7, 1.2, 2.1, 2.7, 3.2, 3.9, 4.4, 5.3, 5.9, 6.4, 7.5, 8.0, 8.5, 9.0, 9.6]; N.forEach((n, i) => { const f = 220 * 2 ** (n / 12), d = (T[i + 1] ?? 11) - T[i] + 0.35; v.tone(T[i], 'sine', f * 0.985, f, 0.2, d, 0.09); v.tone(T[i] + 0.02, 'sine', f * 2.003, f * 2, 0.055, d, 0.12); v.tone(T[i], 'triangle', f / 2, f / 2, 0.06, d, 0.15); if (i % 3 === 0) v.bell(T[i], 57 + n, 0.05); }); },
});

/** Meeting the Reefborn: their breath keeps you alive while you talk, they lead you to things, and they remember favours. */
export class Friends {
  private bub = 0; private said = new Map<string, number>(); private heard = 0; private tune = 0;
  constructor(private g: Game) {}
  get favours() { return save.folk; }
  has(v: number) { return this.favours[v] >= FOLK[v].wishes.length; }
  /** Share of the normal use of air. */
  get air() { return this.has(0) ? 0.66 : 1; }
  get pace() { return this.has(1) ? 1.25 : 1; }
  get dolphins() { return this.has(2); }
  /** Nearest treasure for the compass, if Pim has taught you to see it. */
  eye(x: number, z: number) { return this.has(3) ? this.g.salvage.closest(x, z, 140) : null; }
  closest(r: number): Mob | null { const b = this.g.player.b; if (this.g.player.space) return null; let m: Mob | null = null, d = r; for (const q of this.g.mobs) if (q.type === 'f') { const k = Math.hypot(q.x - b.x, q.y - b.y - 0.9, q.z - b.z); if (k < d) { d = k; m = q; } } return m; }
  private line(v: number, L: string[]) { const k = (this.said.get(L[0]) ?? Math.floor(Math.random() * L.length)) + 1; this.said.set(L[0], k); this.say(v, L[k % L.length]); }
  private say(v: number, t: string) { this.g.hud.chat(FOLK[v].name, t); }

  step(dt: number) {
    const g = this.g, p = g.player; if (!p.swim || p.space) return; const m = this.closest(7); if (!m) return; g.hint('folk');
    // near them you can breathe
    if (g.view.under) { p.air = Math.min(1, p.air + dt * 0.45); this.bub -= dt; if (this.bub < 0) { this.bub = 0.12; const P = g.view.cam.position, a = Math.random() * 6.3; g.view.parts.add(P.x + Math.cos(a) * 0.7, P.y - 0.3 + Math.random() * 0.6, P.z + Math.sin(a) * 0.7, 0, 0.3, 0, 0.03 + Math.random() * 0.03, 1.2, 0.75, 1, 0.95, 0.5); } }
    if (!m.a && this.favours[m.v] > 0) { m.a = 1; g.act(['folk', m.id, 'calm']); }
  }
  uses(add: (x: number, z: number, r: number, u: { label: string; icon: string; hold?: number; run: () => void }) => void) {
    const g = this.g, m = this.closest(4.2); if (!m || m.st === 'flee') return; const F = FOLK[m.v], w = F.wishes[this.favours[m.v]], k = g.player.carryK; if (g.player.carry && w && Array.isArray(w.want) && w.want.includes(k)) add(m.x, m.z, 4.2, { label: `Give it to ${F.name}`, icon: 'heart', run: () => { const to = owed(g); if (to) g.hud.toast(`That one is promised to ${to}. ${F.name} would like one that is yours to give.`); else g.act(['folk', m.id, 'gift', (w.want as string[]).join()]); } }); else if (m.st !== 'lead') add(m.x, m.z, 4.2, { label: `Talk to ${F.name}`, icon: 'talk', run: () => this.talk(m) });
  }
  talk(m: Mob) {
    const g = this.g, F = FOLK[m.v], M = g.menus, n = this.favours[m.v], w = F.wishes[n]; g.act(['folk', m.id, 'bow']); sound.play('mer', m.x, m.y, m.z);
    if (w?.want === 'calm') { this.favour(m.v); return; }
    const b = M.card('folk', F.name, F.title, 'n', true), say = el(`<p class="say">“${esc(w ? w.ask : F.talk[Math.floor(Math.random() * F.talk.length)])}”</p>`), s = el('<div class="stack" style="width:100%"></div>'), go = (f: () => void) => () => { M.close(); f(); }; let k = Math.floor(Math.random() * F.talk.length);
    b.append(say); if (w) b.append(el(`<p class="wish">${I.heart}<span>${esc(F.name)} would like ${esc(w.short)}.</span></p>`)); else b.append(el(`<p class="wish">${I.star}<span><b>${esc(F.boon.name)}.</b> ${esc(F.boon.text)}</span></p>`));
    if (m.v === 2 && g.tale.k === SPARK) s.append(M.btn('Ask about the ninth lamp', 'fire', go(() => g.tale.ask(m)), 'p'));
    s.append(M.btn('Show me something that shines', 'chest', go(() => this.follow(m)), 'p')); if (m.v === 2) s.append(M.btn('Sing for me', 'bell', go(() => { this.heard = 0; g.act(['folk', m.id, 'sing']); })));
    if (/pearl/.test(g.player.carryK)) s.append(M.btn('Sell the pearl, for a good price', 'coin', go(() => { g.act(['folk', m.id, 'sell']); })));
    s.append(M.btn('Tell me something', 'talk', () => { k = (k + 1) % F.talk.length; say.textContent = `“${F.talk[k]}”`; sound.play('mer', m.x, m.y, m.z, 0.7); }), M.btn('Farewell', 'wave', go(() => this.say(m.v, F.bye)))); b.append(s);
  }
  /** Off to the closest treasure that can be reached by water. The warden knows the way to the great hoards. */
  private follow(m: Mob) {
    const g = this.g, gone = new Set((g.env.deep ?? '').split(',')), L = deeps().filter((q) => q.k !== 'hoard' && !gone.has(String(q.id)) && hyp(q.x - m.x, q.z - m.z) < (q.of >= 0 && this.favours[m.v] > 1 ? 420 : 230) && hyp(q.x - m.x, q.z - m.z) > 6).sort((a, b) => hyp(a.x - m.x, a.z - m.z) - (a.of >= 0 ? 260 : 0) - hyp(b.x - m.x, b.z - m.z) + (b.of >= 0 ? 260 : 0)), q = L.find((k) => clearWay(m.x, m.z, k.x, k.z));
    if (!q) { this.say(m.v, 'There is nothing left near here. You have been thorough.'); return; } g.act(['folk', m.id, 'lead', q.id]);
  }
  private favour(v: number) { const g = this.g, F = FOLK[v], n = this.favours[v], w = F.wishes[n]; if (!w) return; this.favours[v] = n + 1; save.gold += w.gold; save.stats.earned = (save.stats.earned ?? 0) + w.gold; save.stats.favours = (save.stats.favours ?? 0) + 1; store(); this.say(v, w.thanks); sound.play('found'); g.hud.toast(`${F.name} gave you ${w.gold} gold`, 'gold'); if (this.has(v)) { setTimeout(() => this.say(v, F.full), 3500); g.hud.banner(F.boon.name, F.boon.text); } }
  on(e: Ev, mine: boolean) {
    const v = +e[2], g = this.g, F = FOLK[v]; if (!F) return; const m = g.mobs.find((q) => q.type === 'f' && q.v === v), at = () => [m?.x, m?.y, m?.z] as const;
    switch (e[3]) {
      case 'hail': if (mine) { this.line(v, F.hail); if (!save.seen[`folk/${F.name}`]) { save.seen[`folk/${F.name}`] = 1; store(); g.hud.banner(F.name, F.title); } } sound.play('mer', ...at()); break;
      case 'shy': if (mine) { g.hud.toast(`${F.name} is shy. Put your weapon away and swim slowly.`); } sound.play('mershy', ...at()); break;
      case 'hurt': sound.play('mershy', ...at()); this.say(v, 'Ow! What was that for?'); break;
      case 'gift': if (mine) this.favour(v); sound.play('mer', ...at()); break;
      case 'lead': this.say(v, ['Follow me! Try to keep up!', 'Come. Behind me, and no splashing.', 'This way. I will hum so you can find me.', 'I know one. Come, quietly.'][v]); sound.play('mer', ...at()); break;
      case 'here': if (mine) this.say(v, ['There! See it? See it?', 'There. I was never here.', 'Here we are. What do you see?', 'There it is. Is it not lovely?'][v]); sound.play('mer', ...at()); break;
      case 'song': sound.play('mersong', +e[4], +e[5], +e[6], 1.6); this.heard = 1; break;
      case 'sung': if (mine) { g.player.hp = 100; g.player.air = 1; g.hud.toast('The song closes every wound.', 'gold'); if (FOLK[v].wishes[this.favours[v]]?.want === 'song') this.favour(v); } break;
    }
  }
  /** For the tests and the picture tool. */
  homes = folkHomes;
}
