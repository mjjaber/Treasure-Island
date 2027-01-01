import type { Deed } from '../deeds';
import { CANDLEWOOD_DEEDS } from './blossom/candlewood';
import { MOLAR_DEEDS } from './blossom/molar';
import { SAFFRON_DEEDS } from './blossom/saffron';
/** Candlewood, Saffron Hollow, Old Molar: what happens when somebody uses a spot there. */
export const BLOSSOM_DEEDS: Record<string, Deed> = { ...CANDLEWOOD_DEEDS, ...SAFFRON_DEEDS, ...MOLAR_DEEDS };
