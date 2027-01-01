import { sound, voices } from '../../core/audio';
import { hyp } from '../../core/math';
import type { Ctx } from '../ctx';

voices({
  cluck: (v) => { const f = 480 + v.r * 120; for (let i = 0; i < 2 + Math.floor(v.r * 3); i++) { v.tone(i * 0.16, 'triangle', f, f * 1.35, 0.05, 0.05, 0.008); v.air(i * 0.16, 0.03, 0.04, 1500, 1100, 'bandpass', 4, 0.004); } },
  hencry: (v) => { for (let i = 0; i < 4; i++) v.tone(i * 0.11, 'sawtooth', 560 + i * 60 + v.r * 80, 760 + i * 90, 0.028, 0.08, 0.01); v.tone(0.46, 'sawtooth', 980, 620, 0.035, 0.26, 0.02); for (let i = 0; i < 5; i++) v.air(i * 0.07, 0.07, 0.05, 900, 500, 'bandpass', 1, 0.01); },
  cheep: (v) => { for (let i = 0; i < 2 + Math.floor(v.r * 3); i++) v.tone(i * 0.14, 'sine', 3300 + v.r * 500, 4200, 0.018, 0.06, 0.01); },
  purr: (v) => { for (let i = 0; i < 34; i++) v.air(i * 0.048, 0.07 * Math.sin((i / 34) * Math.PI), 0.03, 190 + (i > 17 ? 50 : 0), 120, 'lowpass', 1, 0.006); },
  meow: (v) => { const f = 520 + v.r * 90; v.tone(0, 'sawtooth', f, f * 1.5, 0.03, 0.2, 0.06); v.tone(0.17, 'sawtooth', f * 1.5, f * 0.85, 0.03, 0.36, 0.02); },
  // two mugs meet, and somebody is pleased about it
  clink: (v) => { v.bell(0, 84 + Math.floor(v.r * 4), 0.04); v.bell(0.02, 91, 0.02); if (v.r > 0.55) for (let i = 0; i < 4; i++) v.tone(0.3 + i * 0.16, 'triangle', 210 - i * 14 + v.r * 40, 165 - i * 12, 0.035, 0.1, 0.02); },
});
/** What a village sounds like besides its animals: mugs, a windmill that could do with some oil, boats that rub against the pier. */
export class Heard {
  private next = [2, 3, 4, 3]; private t = 0;
  update(c: Ctx) {
    this.t += c.dt; const i = c.isl; if (i.type !== 'haven' || hyp(i.plaza.x - c.cam.x, i.plaza.z - c.cam.z) > 90) return; const day = c.night < 0.5;
    const now = (k: number, gap: number, at: { x: number; y: number; z: number } | undefined, r: number, n: string, v: number) => { if (this.t < this.next[k]) return; this.next[k] = this.t + gap * (0.5 + Math.random()); if (at && hyp(at.x - c.cam.x, at.z - c.cam.z) < r) sound.play(n, at.x, at.y, at.z, v); };
    now(0, day ? 11 : 4, i.decor.find((d) => d.k === 'terrace'), 24, 'clink', 1); if (i.id === 0) now(1, 5, i.decor.find((d) => d.k === 'tower'), 30, 'creak', 1.4); now(2, 6, { x: i.dock.x + i.dock.dx * i.dock.len * 0.6, y: 0.4, z: i.dock.z + i.dock.dz * i.dock.len * 0.6 }, 22, Math.random() < 0.5 ? 'creak' : 'lap', 1.3); if (day && c.storm < 0.4) now(3, 12, i.decor.find((d) => d.k === 'notice'), 22, 'parrot', 1);
  }
}
