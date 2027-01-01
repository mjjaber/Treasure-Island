import type { IsleArt } from './kit';
import { CINDER_ART } from './stone/cinder';
import { GRIM_ART } from './stone/grim';
import { WICK_ART } from './stone/wick';

/** Two drowned forts and the three havens. */
export const STONE_ART: Record<string, IsleArt> = { Wickhaven: WICK_ART, 'Grimlatch Fort': GRIM_ART, 'Cindertooth Fort': CINDER_ART };
