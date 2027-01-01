import { TAU } from '../core/math';
import { mixHex, Sculpt, tone, V3 } from './sculpt';

/** A pearl with the colours of a soap bubble. */
export function pearl(g: Sculpt, x: number, y: number, z: number, R: number, night = false, seg = 24) {
  const [a0, a1, a2] = night ? [0x3a3f6e, 0x2f7a86, 0x7a4a9a] : [0xf3ecf6, 0xbfe0ee, 0xf6cfe0]; g.mat('plain', 1, 'eye').shell((a, v) => { const e = (v - 0.5) * Math.PI, c = Math.cos(e); return [x + Math.sin(a) * c * R, y + Math.sin(e) * R, z - Math.cos(a) * c * R]; }, seg, Math.round(seg * 0.6), { col: (a, v) => mixHex(mixHex(a0, a1, 0.5 + 0.5 * Math.sin(a * 2 + v * 5)), a2, 0.5 + 0.5 * Math.sin(v * 7 - a)) });
}
/** As carried: on a scrap of its shell. */
export const pearlGoods = (night: boolean) => (g: Sculpt) => { pearl(g, 0, 0.05, 0, 0.15, night); g.mat('coral', 3).color(night ? 0x54406a : 0xe8b8a8).patch((u, v) => { const a = u * TAU, r = 0.05 + v * 0.17 * (1 + 0.1 * Math.cos(a * 7)); return [Math.sin(a) * r, -0.12 + v * v * 0.1, -Math.cos(a) * r] as V3; }, 28, 4, { thick: 0.014, back: 0xfaf0ec, col: (_, v) => tone(night ? 0x54406a : 0xe8b8a8, 0.75 + v * 0.4) }); };
