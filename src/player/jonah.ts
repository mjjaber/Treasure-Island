import { sound } from '../core/audio';
import { save, store } from '../core/save';
import { hyp } from '../core/math';
import type { Game } from '../game';
import type { Job } from '../sim/mate';
import { JONAH, TALES } from '../world/jonah';
import { nearestIsland } from '../world/world';
import * as THREE from 'three';

const V = new THREE.Vector3(), first = JONAH.split(' ')[0];
type Order = [id: string, label: string, em: boolean];
/** The player's side of the co-captain: finding him, asking him along, and telling him what to do. */
export class CoCaptain {
  private t = 0;
  constructor(private g: Game) {}
  /** Where he is, in the world. */
  private spot() { const d = this.g.mate; this.g.view.at(d, this.g, V); return V; }
  /** Is he there, and with us on the same deck? */
  get aboard() { const d = this.g.mate; return d.on && !!d.space && d.space === this.g.player.space; }
  /** Something to tap when we stand next to him. */
  near(x: number, y: number, z: number): { x: number; z: number; label: string } | null { const d = this.g.mate, q = d.y > -50 && this.g.view.jonah?.root.visible ? this.spot() : null; return q && Math.abs(q.y - y) < 2 && hyp(q.x - x, q.z - z) < 2.6 && !(d.on && !d.space) ? { x: q.x, z: q.z, label: `Talk to ${first}` } : null; }
  /** Where the next thing to do is, if it is somewhere a ship can take us. */
  private next() { const g = this.g, p = g.player; p.wpos(V); const s = g.myShip(), o = g.objective(V.x, V.z); return s && o.at && hyp(o.at.x - s.x, o.at.z - s.z) > 30 ? o : null; }
  step(dt: number) {
    const g = this.g, d = g.mate; if (!d.on || d.way !== 'go' || d.by !== g.me || g.away) return; this.t -= dt; if (this.t > 0) return; this.t = 1;
    const o = this.next(); if (o && o.title === d.goal) g.act(['mate', 'go', Math.round(o.at!.x * 10) / 10, Math.round(o.at!.z * 10) / 10, o.title, 1]); // it may have moved
  }
  on(text: string) { const g = this.g; g.hud.chat(first, text); g.view.jonah?.say(Math.min(4, 0.8 + text.length * 0.045)); sound.play('ui'); }

  // ───────────── orders ─────────────
  orders(): Order[] {
    const g = this.g, d = g.mate, L: Order[] = [], o = this.next(), drive = d.job === 'helm'; if (o) L.push(['go', `Sail to: ${o.title}`, true]); if (g.mark) L.push(['mark', 'Sail to my marker', true]); L.push(['home', 'Take us to port', true]);
    L.push(['clear', 'Get me a clear shot', false], ['run', 'Get us out of here', false], d.way ? ['stop', 'Stop the ship', false] : ['hold', 'Straight ahead', false]);
    if (!drive) L.push(['helm', 'Take the wheel', false]); for (const [j, l] of [['guns', 'Man the guns'], ['patch', 'Patch the leaks'], ['watch', 'Keep a lookout']] as [Job, string][]) if (d.job !== j) L.push([j, l, false]); return L;
  }
  give(id: string) {
    const g = this.g, go = (x: number, z: number, n: string) => g.act(['mate', 'go', Math.round(x * 10) / 10, Math.round(z * 10) / 10, n]); if (!this.aboard) return;
    if (id === 'go') { const o = this.next(); if (o) go(o.at!.x, o.at!.z, o.title); } else if (id === 'mark' && g.mark) go(g.mark.x, g.mark.z, 'Your marker'); else if (id === 'home') { const s = g.myShip()!, h = nearestIsland(s.x, s.z, (i) => i.type === 'haven'), D = h.dock; go(D.x + D.dx * D.len, D.z + D.dz * D.len, h.name); }
    else if (['guns', 'patch', 'watch', 'helm'].includes(id)) g.act(['mate', 'job', id]); else g.act(['mate', id]);
  }

  // ───────────── a word with him ─────────────
  /** The story that is next, and whether he trusts us with it yet. */
  private tale() { const n = save.stats.jonahTales ?? 0, trips = save.stats.jonah ?? 0; return n < TALES.length && (n < 5 || trips >= (n - 3) * 2) ? n : -1; }
  talk() {
    const g = this.g, m = g.menus, d = g.mate, met = save.stats.jonah ?? 0, b = m.card('jonah', JONAH, d.on ? 'Your co-captain' : met ? 'Waiting by your ship' : 'A sailor with one eye and no ship', 'n'), p = document.createElement('p'), row = document.createElement('div'); p.className = 'say'; row.className = 'orders'; b.append(p, row);
    const close = (f: () => void) => () => { m.close(); f(); }, story = (n: number) => { p.textContent = TALES[n]; save.stats.jonahTales = n + 1; store(); g.view.jonah?.say(6); draw(true); };
    const draw = (told = false) => {
      row.innerHTML = ''; const n = this.tale();
      if (!d.on) { if (!told) p.textContent = met ? 'Captain. Same terms as before: I steer, you do the fighting, and nobody mentions the gull.' : 'Jonah Marrow. Yes, a Jonah. Sailors say it is bad luck to have one aboard, so I come cheap: nothing at all. I steer her wherever you want to go. The fighting and the treasure are yours. Want the wheel? Just take it, and I step aside.'; row.append(m.btn('Come aboard, co-captain', 'wheel', close(() => { save.stats.jonah = met + 1; store(); g.act(['mate', 'hire']); }), 'p')); }
      else { if (!told) p.textContent = d.space && d.space === g.player.space ? 'What is it, Captain?' : 'Ready when you are, Captain.'; if (this.aboard) for (const [id, l, em] of this.orders()) row.append(m.btn(l, '', close(() => this.give(id)), em ? 'p' : '')); }
      if (n >= 0) row.append(m.btn(n ? 'Tell me another story' : 'What happened to the eye?', 'talk', () => story(n))); if (d.on) row.append(m.btn('I will manage alone', 'x', close(() => g.act(['mate', 'leave'])))); else row.append(m.btn('Not today', 'x', close(() => {})));
    }; draw(); g.view.jonah?.say(3); sound.play('page');
  }
  /** For the line under the ship's supplies. */
  status() { const g = this.g, d = g.mate, s = g.myShip(); if (!d.on || !s) return ''; if (!d.space) return `${first} is on his way`; const on: Record<string, string> = { helm: d.way === 'go' ? `sailing to ${d.goal === 'Your marker' ? 'your marker' : d.goal}` : d.way === 'run' ? 'getting us away' : d.way === 'clear' ? 'lining up a shot' : d.way === 'hold' ? 'holding her steady' : 'at the wheel', guns: 'at the guns', patch: 'patching', watch: 'on lookout' }; return `${first}: ${on[d.now] ?? 'at hand'}`; }
}
