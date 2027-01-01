import { sound, voices } from '../core/audio';
import { hyp } from '../core/math';
import type { Mob } from '../sim/types';
import { waveHeight } from '../world/waves';

voices({
  // a fin cutting the top off the water, close enough to hear
  finhiss: (v) => { v.air(0, 0.16, 1.1, 700, 2100, 'bandpass', 0.8, 0.4); v.air(0.5, 0.09, 0.9, 2100, 800, 'bandpass', 0.8, 0.2); },
  jaws: (v) => { v.air(0, 0.5, 0.09, 2400, 500, 'bandpass', 1.2); v.tone(0, 'square', 130, 60, 0.18, 0.09, 0.004); v.air(0.09, 0.3, 0.4, 900, 250, 'lowpass', 0.8); },
  // tons of water running off something that should not be this tall
  armrise: (v) => { v.tone(0, 'sine', 38, 78, 0.5, 2, 0.5); v.tone(0.1, 'triangle', 76, 120, 0.1, 1.8, 0.5); v.air(0.1, 0.4, 2.2, 500, 1700, 'bandpass', 0.5, 0.6); for (let i = 0; i < 9; i++) v.air(1 + i * 0.16 + v.r * 0.1, 0.12, 0.14, 1700 - i * 90, 700, 'bandpass', 2); },
  armwind: (v) => { v.air(0, 0.3, 1.5, 180, 620, 'bandpass', 1.6, 1); v.tone(0.1, 'sine', 50, 92, 0.24, 1.4, 0.8); },
  // a hull being hugged
  squeezed: (v) => { const f = 64 + v.r * 26; v.tone(0, 'sawtooth', f, f * 1.5, 0.12, 1, 0.4); v.tone(0.15, 'sawtooth', f * 1.51, f * 1.2, 0.07, 0.9, 0.3); v.air(0, 0.14, 1, 420, 760, 'bandpass', 9, 0.3); for (let i = 0; i < 3; i++) v.air(0.3 + i * 0.21 + v.r * 0.1, 0.3, 0.03, 2600, 1100, 'bandpass', 3); },
  breath: (v) => { v.air(0, 0.5, 1.9, 130, 340, 'lowpass', 2, 0.8); v.air(1.8, 0.4, 1.7, 340, 110, 'lowpass', 2, 0.3); v.tone(0.2, 'sine', 41, 33, 0.3, 2.8, 0.8); },
});
/** The voices of everything large and hungry. Listens to what the creatures do; each crew member hears it from where they stand. */
export class Beasts {
  private was = new Map<number, { st: string; next: number }>(); private t = 0;
  step(dt: number, mobs: Mob[], x: number, z: number, time: number) {
    this.t += dt; for (const id of this.was.keys()) if (!mobs.some((m) => m.id === id)) this.was.delete(id);
    for (const m of mobs) {
      if (m.type !== 's' && m.type !== 't' && m.type !== 'k' && m.type !== 'm') continue; const d = hyp(m.x - x, m.z - z); if (d > 90) continue;
      let w = this.was.get(m.id); const now = m.type === 't' && m.t < 0 ? 'wait' : m.st, turned = w?.st !== now; if (!w) this.was.set(m.id, (w = { st: '', next: this.t + 1 + Math.random() * 2 })); w.st = now; const y = m.type === 't' ? 4 : m.y, say = (n: string, loud = 1, again = 0) => { sound.play(n, m.x, y, m.z, loud); if (again) w!.next = this.t + again * (0.8 + Math.random() * 0.4); }, due = this.t > w.next;
      if (m.type === 't') { if (turned && now === 'rise') say('armrise', 1.5); else if (turned && (now === 'slam' || now === 'sip')) say('armwind', now === 'slam' ? 1.4 : 0.8); else if (now === 'wrap' && due) say('squeezed', 1.5, 1.7); }
      else if (m.type === 'k') { if (due && m.y > -6) say('breath', 1.8, 4.6); }
      else if (due && d < 34 && m.y > waveHeight(m.x, m.z, time) - 1.7) say('finhiss', m.type === 'm' ? 2 : 1, 3.4);
    }
  }
}
