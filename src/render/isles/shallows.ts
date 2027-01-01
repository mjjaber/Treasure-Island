import type { IsleArt } from './kit';
/** Mothwing Atoll, Hushwater, Nobody's Inch, The Crumb, Last Biscuit, Spare Button: how their places look. */
export const SHALLOWS_ART: Record<string, IsleArt> = {
  "Nobody's Inch": {
    near(k) { k.blocks((g) => { for (const s of k.sites('chair')) { g.push(s.x, s.y, s.z, s.yaw); g.mat('wood').color(0x6a4630).box(0, 0.45, 0, 0.5, 0.06, 0.48).box(0, 0.85, 0.22, 0.5, 0.75, 0.05); for (const a of [-0.21, 0.21]) for (const b of [-0.2, 0.2]) g.box(a, 0.22, b, 0.05, 0.44, 0.05); g.pop(); } }); },
  },
};
