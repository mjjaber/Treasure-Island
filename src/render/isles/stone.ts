import type { IsleArt } from './kit';
import { CINDER_ART } from './stone/cinder';
import { GRIM_ART } from './stone/grim';
import { WICK_ART } from './stone/wick';
import { EMBER_ART } from './stone/ember';
import { GULL_ART } from './stone/gull';

/** Two drowned forts and the three havens. */
export const STONE_ART: Record<string, IsleArt> = { Wickhaven: WICK_ART, 'Port Ember': EMBER_ART, Gullsrest: GULL_ART, 'Grimlatch Fort': GRIM_ART, 'Cindertooth Fort': CINDER_ART };
