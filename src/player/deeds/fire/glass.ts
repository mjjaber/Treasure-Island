import { sound, voices } from '../../../core/audio';
import { CHOIR, MIRRORS, ORDER, RIGHT, SIDES, START } from '../../../world/isles/fire/glass';
import type { Game } from '../../../game';
import type { Deed } from '../../deeds';
import { memo, now, page, pages, secret } from '../../deeds';

const K = 'Shatterglass/', get = (k: string) => memo[K + k] ?? 0, set = (k: string, v: number) => { memo[K + k] = v; };
const say = (g: Game, mine: boolean, t: string, cls = '') => { if (mine) g.hud.toast(t, cls); };
/** A glass bell: three clean partials that ring for a long time. */
const ring = (f: number, d = 2.6, a = 0.22) => (v: Parameters<Parameters<typeof voices>[0][string]>[0]) => { v.tone(0, 'sine', f, f * 1.001, a, d, 0.03); v.tone(0.01, 'sine', f * 2.01, f * 2.012, a * 0.35, d * 0.7, 0.02); v.tone(0.01, 'sine', f * 3.02, f * 3.02, a * 0.14, d * 0.4, 0.01); v.tone(0.02, 'sine', f * 1.004, f * 0.998, a * 0.5, d * 1.1, 0.25); };
/** Notes of the six singers, smallest (highest) first. */
const NOTES = [81, 78, 76, 73, 71, 69].map((n) => 440 * Math.pow(2, (n - 69) / 12));
voices({
  glasschime: (v) => { const P = [1, 1.125, 1.25, 1.5, 1.667]; for (let i = 0; i < 3; i++) { const f = 1180 * P[Math.floor(v.r * 97 + i * 2.3) % 5]; v.tone(i * (0.13 + v.r * 0.2), 'sine', f, f, 0.06, 1.6, 0.004); v.tone(i * (0.13 + v.r * 0.2), 'sine', f * 2.76, f * 2.76, 0.018, 0.6, 0.002); } },
  glasshum: (v) => { const f = 110 * [1, 1.25, 1.5][Math.floor(v.r * 3)]; v.tone(0, 'sine', f, f * 1.002, 0.16, 3.4, 1.1); v.tone(0, 'sine', f * 2.003, f * 2, 0.09, 3.2, 1.3); v.tone(0.2, 'sine', f * 3.01, f * 3, 0.03, 2.6, 1.0); },
  glassgrind: (v) => { v.air(0, 0.16, 0.34, 900, 1500, 'bandpass', 3, 0.05); v.tone(0.02, 'triangle', 420, 560, 0.05, 0.3, 0.06); v.tone(0.32, 'sine', 1560, 1540, 0.08, 0.5, 0.003); },
  glasszap: (v) => { v.air(0, 0.3, 0.12, 5200, 2200, 'highpass', 0.7); for (let i = 0; i < 6; i++) v.air(i * 0.04 + v.r * 0.02, 0.18, 0.025, 3000 + i * 500, 1500, 'bandpass', 4); v.tone(0.02, 'square', 96, 92, 0.05, 0.22, 0.01); },
  glasschord: (v) => NOTES.forEach((f, i) => { const t = 0.5 + i * 0.16; v.tone(t, 'sine', f, f, 0.12, 4.2 - i * 0.16, 0.03); v.tone(t, 'sine', f * 2.01, f * 2.01, 0.03, 2.4, 0.02); v.tone(1.6, 'sine', f / 2, f / 2, 0.05, 3.4, 0.8); }),
  ...Object.fromEntries(NOTES.map((f, i) => ['glassnote' + i, ring(f)])), ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => ['glassray' + i, ring(220 * [1, 1.25, 1.5, 1.875, 2][i], 3.4, 0.24)])),
});
const DIARY: [string, string][] = [['The notebook of a patient man', 'Day 1. No lightning.\nDay 2. No lightning.\nDay 9. Ate the last biscuit. Named the jars.\nDay 15. A cloud! It was a gull.\nDay 22. Real clouds. Holding the rod up high to help.\n\nDay 22, later. IT WORKS. Hair very interesting. Going home to tell everyone.']];
const STONES: [string, string][] = [
  ['Scratched on a pane', 'THE OLD EYE WANTS TO LOOK THE CRACKED EGG IN THE HEART.\nIt cannot bend. So its light must: four mirrors, one after the other, each handing it to the next.\nA mirror that has the light, glows. A mirror without it is only furniture.'],
  ['Scratched on a smaller pane', 'THE CHOIR\nSmall ones first, or they sulk. Then the next in size, then the next. The bass comes last and bows longest.\nBegin again at any time. They have nowhere to be.'],
];
/** How many mirrors the light reaches in a row, counted from the eye. */
export const chain = () => { let n = 0; while (n < MIRRORS.length && (memo[K + 'm' + n] ?? START[n]) === RIGHT[n]) n++; return n; };

export const GLASS_DEEDS: Record<string, Deed> = {
  glassread: (g, s, _i, mine) => { sound.play('clack', s.x, s.y + 1, s.z); if (!mine) return; pages('glass', STONES); page(g, 'glass', s.n); },
  glassnotes: (g, s, _i, mine) => { sound.play('clack', s.x, s.y + 1, s.z); g.view.parts.spark(s.x, s.y + 1.2, s.z, 9, 0.6, 0.8, 1); if (!mine) return; pages('glassnotes', DIARY); page(g, 'glassnotes', 0); },
  /** Turn a mirror by one notch. When all four hand the light on, the heart of the egg opens. */
  glassturn: (g, s, i, mine) => {
    const k = K + 'm' + s.n, before = chain(); memo[k] = ((memo[k] ?? START[s.n]) + 1) % SIDES; sound.play('glassgrind', s.x, s.y + 2, s.z); const n = chain(); if (n > before) { sound.play('glassray' + n, s.x, s.y + 3, s.z, 1.5); g.view.parts.spark(s.x, s.y + 3, s.z, 16, 0.7, 1, 1); }
    if (n === MIRRORS.length) { if (!get('open')) { sound.play('win'); sound.play('glassray4', i.x + 2, 8, i.z - 27, 2); g.view.parts.spark(i.x + 2, 7.5, i.z - 25, 40, 1, 0.6, 0.85); if (mine) { secret(g, i, 0); g.hud.banner('The heart opens', 'The egg takes a deep breath of light and shows what it was hiding.'); } } set('open', 1); return; }
    set('open', 0); if (n > before) say(g, mine, ['', 'The light jumps to the second mirror.', 'And on it goes, to the third.', 'The last mirror catches it. Almost there.'][n]); else if (before > n) say(g, mine, 'The light lets go and wanders off.');
  },
  /** One of the singers. Smallest to tallest wakes the whole choir. */
  glasssing: (g, s, i, mine) => {
    const size = ORDER.indexOf(s.n), at = now(g) - (get('sungAt') || -1e5) < 20 ? get('sung') : 0, ok = size === at ? at + 1 : size === 0 ? 1 : 0; sound.play('glassnote' + size, s.x, s.y + 1.5, s.z, 1.4); set('s' + s.n, now(g)); set('sung', ok); set('sungAt', now(g)); g.view.parts.spark(s.x, s.y + CHOIR[s.n][2], s.z, 6, 0.6, 0.9, 1);
    if (ok === CHOIR.length) { set('sung', 0); ORDER.forEach((c, n) => set('s' + c, now(g) + 0.5 + n * 0.16)); sound.play('glasschord', i.x + 9, s.y + 1.5, i.z - 67, 1.4); if (!get('choir')) { sound.play('rise'); if (mine) secret(g, i, 1); } set('choir', 1); say(g, mine, 'The whole choir holds the chord. Something rolls out of the sand.'); }
    else if (!ok && at > 0) say(g, mine, 'A rude silence. They want to start again, small ones first.');
  },
  glasstree: (g, s, _i, mine) => { const wild = g.view.sky.night > 0.5; sound.play('glasszap', s.x, s.y + 2, s.z, 1.3); g.view.parts.spark(s.x, s.y + 1.4, s.z, 22, 0.7, 0.8, 1); set('tree', now(g)); if (mine) { const b = g.player.b, f = wild ? 7 : 4; b.vx += Math.sin(g.player.yaw) * f; b.vz += Math.cos(g.player.yaw) * f; if (b.ground) { b.vy = 3.4; b.ground = false; } g.hud.toast(wild ? 'It remembers the whole storm, and tells you at once.' : 'A small one. Your hair will be interesting until supper.'); } },
  glassegg: (g, s, _i, mine) => { sound.play('glasshum', s.x, s.y + 1, s.z, 2); say(g, mine, ['A very slow heartbeat. Or your own, and you are nervous.', 'It hums the same note as its big sister.', 'Something in there turned over and went back to sleep.'][Math.floor(now(g) / 7) % 3]); },
};
