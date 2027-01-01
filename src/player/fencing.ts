import { clamp, hyp } from '../core/math';

/**
 * The art of the blade, in numbers: what each stroke does, which follows which, and how a raised blade takes a blow.
 * How they look is told in two other places, by the same numbers: src/player/hands.ts (your own arms) and
 * src/render/moves.ts (the whole body, for your crew and the view from behind).
 */
export interface Stroke { name: string; dmg: number; reach: number; /** how far aside it still hits: cosine of the widest angle */ arc: number; /** goes through everybody in the way */ all?: boolean; cool: number; /** carries you forward, metres per second */ push?: number; /** when it lands, seconds after it begins */ at: number; }
export const STROKES: Stroke[] = [
  { name: 'cut', dmg: 22, reach: 2.5, arc: 0.6, cool: 0.4, at: 0.13 }, { name: 'back cut', dmg: 22, reach: 2.5, arc: 0.6, cool: 0.4, at: 0.13 },
  { name: 'chop', dmg: 38, reach: 2.9, arc: 0.62, all: true, cool: 0.74, push: 1.5, at: 0.23 }, { name: 'thrust', dmg: 28, reach: 3.3, arc: 0.86, all: true, cool: 0.46, push: 3, at: 0.15 },
  { name: 'rising cut', dmg: 25, reach: 2.6, arc: 0.55, cool: 0.42, at: 0.15 }, { name: 'sweep', dmg: 30, reach: 2.9, arc: -0.1, all: true, cool: 0.74, at: 0.22 },
  { name: 'lunge', dmg: 42, reach: 3.7, arc: 0.72, all: true, cool: 0.8, push: 9, at: 0.16 }, { name: 'plunge', dmg: 44, reach: 3, arc: 0.3, all: true, cool: 0.78, at: 0.2 },
];
export const THRUST = 3, LUNGE = 6, PLUNGE = 7;
/** What follows what when the strokes come quickly. It takes two rounds before anything comes back in the same order. */
const CHAIN = [0, 1, 4, 3, 5, 1, 0, 3, 4, 2];
/** Longer than this between two strokes, and one begins anew. */
const PAUSE = 1.15, PARRY = 0.3, RIPOSTE = 1.6;

export class Fencer {
  private n = 0; private rest = 9; /** the blade is raised */ up = false; /** for how long */ private t = 0; /** strength left to hold blows, 0..1 */ poise = 1; private numb = 0; private open = 0;
  /** True for a moment after a parry: the answer hurts twice as much. */
  get answer() { return this.open > 0; }
  get weary() { return this.numb > 0; }
  update(dt: number, want: boolean) { this.rest += dt; this.numb -= dt; this.open -= dt; const up = want && this.numb <= 0; if (up && !this.up) this.t = 0; this.up = up; this.t += dt; this.poise = Math.min(1, this.poise + dt * (up ? 0.1 : 0.4)); }
  /** Which stroke comes next. */
  next(running: boolean, falling: boolean) { if (this.rest > PAUSE) this.n = 0; this.rest = 0; this.up = false; return running ? LUNGE : falling ? PLUNGE : CHAIN[this.n++ % CHAIN.length]; }
  /** The harm of one stroke, once: the answer to a parry is spent with it. */
  spend() { const k = this.open > 0 ? 2 : 1; this.open = 0; return k; }
  /**
   * A blow falls. (kx, kz) is the way it pushes, `yaw` where we look, both in the same space.
   * Gives the harm that gets through and what happened to the rest.
   */
  take(n: number, kx: number, kz: number, yaw: number, why: string): { n: number; how: '' | 'parry' | 'block' | 'break' } {
    const l = hyp(kx, kz); if (!this.up || (why !== 'blade' && why !== 'shot') || l < 0.01) return { n, how: '' };
    if ((-Math.sin(yaw) * kx - Math.cos(yaw) * kz) / l > -0.25) return { n, how: '' }; // from the side or behind
    if (this.t < PARRY && why === 'blade') { this.open = RIPOSTE; this.poise = Math.min(1, this.poise + 0.3); return { n: 0, how: 'parry' }; }
    this.poise -= clamp(n * 0.022, 0.15, 0.6); if (this.poise > 0) return { n: why === 'blade' ? n * 0.1 : n * 0.4, how: 'block' };
    this.poise = 0.3; this.numb = 1.3; this.up = false; return { n: n * 0.5, how: 'break' };
  }
}
