import type { IsleArt } from './kit';
import { CINDER_ART } from './stone/cinder';
import { GRIM_ART } from './stone/grim';

/** Two drowned forts and the three havens. */
export const STONE_ART: Record<string, IsleArt> = { 'Grimlatch Fort': GRIM_ART, 'Cindertooth Fort': CINDER_ART };
