import type { Deed } from '../deeds';
import { KETTLE_DEEDS } from './fire/kettle';

/** What one can do on the volcano and the two spire islands. */
export const FIRE_DEEDS: Record<string, Deed> = { ...KETTLE_DEEDS };
