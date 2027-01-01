import type { Deed } from '../deeds';
import { CANDLEWOOD_DEEDS } from './blossom/candlewood';
import { SAFFRON_DEEDS } from './blossom/saffron';
/** Candlewood, Saffron Hollow, Old Molar: what happens when somebody uses a spot there. */
export const BLOSSOM_DEEDS: Record<string, Deed> = { ...CANDLEWOOD_DEEDS, ...SAFFRON_DEEDS };
