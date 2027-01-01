/** What you hear below: bubbling air vents, a low choir in the sunken temple, old timber, and whales that are really there. */
import { sound, voices } from '../core/audio';
import { hyp } from '../core/math';
import { HOARDS } from '../world/deep';
import { DIVES } from '../world/layout';
import { ground } from '../world/world';
import { ventAt } from '../render/view';
import type { Noise } from '../world/isle';
import type { Game } from '../game';

voices({
  // a ship's rib giving way a little: a slow rising groan with wood in it, and now and then a knock
  timber: (v) => { const f = 52 + v.r * 26, d = 1.3 + v.r; v.tone(0, 'sawtooth', f, f * 1.28, 0.05, d, 0.5); v.tone(0.06, 'triangle', f * 2.02, f * 2.5, 0.05, d * 0.8, 0.4); v.air(0.1, 0.06, d, 240, 420, 'bandpass', 7, 0.5); if (v.r > 0.5) { v.tone(d + 0.5, 'sine', 120, 62, 0.16, 0.16); v.air(d + 0.5, 0.06, 0.1, 500, 220, 'bandpass', 2); } },
  // three or four long notes that slide, far apart, with their own echo
  song: (v) => { const b = 96 + v.r * 40; let t = 0; for (const [a, c, d, g] of [[1, 1.5, 1.7, 1], [1.52, 1.18, 1.3, 0.8], [0.8, 0.62, 2.1, 1.1], [1.3, 2.3, 0.9, 0.5]].slice(0, 3 + Math.round(v.r))) { for (const [e, k] of [[0, 1], [0.55, 0.3]]) { v.tone(t + e, 'sine', b * a, b * c, 0.15 * g * k, d, 0.45); v.tone(t + e, 'triangle', b * a * 2, b * c * 2, 0.035 * g * k, d * 0.8, 0.5); } t += d + 0.5; } },
  // open fifths held by many voices, swelling and sinking: nobody is singing
  choir: (v) => { const root = [110, 98, 123.5][Math.floor(v.r * 3)]; for (const [m, a, l] of [[1, 0, 0.07], [1.5, 0.5, 0.055], [2, 1.1, 0.04], [2.376, 1.9, 0.028], [3, 2.6, 0.02]]) for (const q of [0.996, 1.003]) v.tone(a, 'triangle', root * m * q, root * m * q * 1.001, l, 4.2, 2.2); },
  // a great bell, moved by the tide
  drowned: (v) => { for (const [m, a, d] of [[1, 0.3, 6], [1.19, 0.1, 4.5], [2.01, 0.16, 4], [2.74, 0.07, 2.6]]) v.tone(0, 'sine', 131 * m, 130.4 * m, a, d, 0.012); v.air(0, 0.07, 0.08, 900, 300, 'bandpass', 2); },
  // a sand grain chorus: shrimps and little claws, the sound every reef makes
  snaps: (v) => { for (let i = 0; i < 9; i++) v.air(i * 0.09 + ((i * 7.3 + v.r * 5) % 1) * 0.12, 0.035 * (0.4 + ((i * 3.7 + v.r) % 1)), 0.012, 3800, 2600, 'bandpass', 3, 0.001); },
});

export class Undersea {
  private wood = 3; private song = 8; private reef = 1; private old = 2; private places: Noise[] | null = null; constructor(private g: Game) {}
  /** The sounds that never stop, near the diver. */
  get noises(): Noise[] {
    return (this.places ??= DIVES.flatMap((d) => { const out: Noise[] = []; for (let i = 0; i < 2; i++) { const q = ventAt(d, i); out.push({ k: 'vent', x: q.x, y: ground(q.x, q.z) + 1, z: q.z, r: 15, v: 1 }); } return out; }));
  }
  update(dt: number) {
    const g = this.g, c = g.view.cam.position; if (!g.view.under) return;
    if ((this.wood -= dt) < 0) { this.wood = 4 + Math.random() * 8; let bx = 0, bz = 0, bd = 38; for (const d of [...DIVES.filter((q) => q.kind === 'wreck'), ...HOARDS]) { const q = hyp(d.x - c.x, d.z - c.z); if (q < bd) { bd = q; bx = d.x; bz = d.z; } } if (bd < 38) sound.play('timber', bx + (Math.random() - 0.5) * 12, ground(bx, bz) + 2, bz + (Math.random() - 0.5) * 12, 1.2); }
    if ((this.song -= dt) < 0) { const w = g.view.whale(); this.song = w ? 13 + Math.random() * 9 : 3; if (w) sound.play('song', w.x, w.y, w.z, 2.2); }
    if ((this.old -= dt) < 0) { this.old = 1; const d = DIVES.find((q) => q.kind === 'ruin' && hyp(q.x - c.x, q.z - c.z) < 46); if (d) { const bell = d.name.includes('Belfry'); this.old = bell ? 11 + Math.random() * 8 : 6; sound.play(bell ? 'drowned' : 'choir', d.x, ground(d.x, d.z) + (bell ? 7 : 3), d.z, 1.6); } }
    if ((this.reef -= dt) < 0) { const f = ground(c.x, c.z); this.reef = 0.5 + Math.random() * 1.2; if (f > -22 && c.y - f < 9) { const a = Math.random() * 6.28, r = 3 + Math.random() * 7; sound.play('snaps', c.x + Math.cos(a) * r, f + 0.5, c.z + Math.sin(a) * r, 0.9); } }
  }
}
