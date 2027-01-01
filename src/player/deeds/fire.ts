import type { Deed } from '../deeds';
import { GLASS_DEEDS } from './fire/glass';
import { KETTLE_DEEDS } from './fire/kettle';
import { WIDOW_DEEDS } from './fire/widows';

/** What one can do on the volcano and the two spire islands. */
export const FIRE_DEEDS: Record<string, Deed> = { ...KETTLE_DEEDS, ...GLASS_DEEDS, ...WIDOW_DEEDS };
