import type { Deed } from '../deeds';
import { THORN_DEEDS } from './green/thornback';
import { MARROW_DEEDS } from './green/marrow';
import { NAPE_DEEDS } from './green/nape';

/** Thornback, Marrow Beach, Pearl Nape: what happens when somebody uses a spot there. */
export const GREEN_DEEDS: Record<string, Deed> = { ...THORN_DEEDS, ...MARROW_DEEDS, ...NAPE_DEEDS };
