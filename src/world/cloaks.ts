import type { Save } from '../core/save';
/** Cloaks. The number of a cloak is its place in the list; it travels in look[13], the dye of the clothes in look[14]. */
export interface CloakKind { name: string; what: string; cost: number; /** not for sale: how it is earned, and whether it has been */ how?: string; won?: (s: Save) => boolean; /** two colours for the button, clasp */ c: [number, number, number]; glow?: boolean; }
export const CLOAKS: CloakKind[] = [
  { name: 'No cloak', what: '', cost: 0, c: [0, 0, 0] },
  { name: 'Harbour wool', what: 'Thick, teal, and mended by somebody who cared.', cost: 150, c: [0x2f7f86, 0xe0a63c, 0xb9853e] },
  { name: 'Peppermint', what: 'Made from the awning of a sweet shop. The shop wants it back.', cost: 300, c: [0xf2e6cf, 0xd8485a, 0xe8c05a] },
  { name: 'Old koi', what: 'Scale over scale, like the fish that gave its blessing and nothing else.', cost: 550, c: [0xf0702c, 0xfbeedb, 0xe8c05a] },
  { name: 'Hundred eyes', what: 'Peacock silk. It looks back.', cost: 900, c: [0x137a78, 0x5a3fae, 0xf0c44a] },
  { name: 'Moon jelly', what: 'Rings of soft light go down it all night long.', cost: 1600, c: [0xd877c8, 0x6fd6f2, 0xcfe6f6], glow: true },
  { name: 'A piece of the night', what: 'Cut from the sky on a clear evening. The stars still work.', cost: 2800, c: [0x16183f, 0xffe7a6, 0xdfe6ff], glow: true },
  { name: 'The green curtain', what: 'Northern lights, folded once and sewn at the shoulder.', cost: 0, how: 'For whoever lights the ninth lamp.', won: (s) => s.tale.lamp === 99, c: [0x123a4c, 0x4af0b0, 0x8ffbe0], glow: true },
  { name: 'Slow fire', what: 'It has been burning for years and is in no hurry.', cost: 0, how: 'For whoever the firebird rides with.', won: (s) => s.pets.includes(10), c: [0x3a1512, 0xff7a24, 0xffb040], glow: true },
  { name: 'The first morning', what: 'What the sea looks like when you have found everything.', cost: 0, how: 'For whoever finds the greatest treasure of all time.', won: (s) => s.tale.saga === 99, c: [0xffb25a, 0xf2688a, 0xffe9a8], glow: true },
  // not in the shop: what is left of the cloaks of drowned captains
  { name: 'Wrack', what: '', cost: -1, c: [0x2f3b2c, 0x5a6a3c, 0x7a5a34] }];
export const WRACK = CLOAKS.length - 1, MORNING_CLOAK = WRACK - 1;
export const cloakOf = (l: ArrayLike<number> | undefined) => { const n = l?.[13] ?? 0; return n > 0 && n < WRACK ? n : 0; };
export const hasCloak = (s: Save, n: number) => !n || s.cloaks.includes(n) || !!CLOAKS[n].won?.(s);
