import type { IsleArt } from './kit';
import { GLASS_ART } from './fire/glass';
import { KETTLE_ART } from './fire/kettle';

/** The volcano and the two spire islands. Each has a file of its own in the folder `fire`. */
export const FIRE_ART: Record<string, IsleArt> = { 'Kettle Isle': KETTLE_ART, Shatterglass: GLASS_ART };
