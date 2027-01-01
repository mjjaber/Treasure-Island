import type { Isle } from '../isle';
import { CINDERTOOTH } from './stone/cinder';
import { GULLSREST } from './stone/gull';
import { EMBER } from './stone/ember';
import { WICKHAVEN } from './stone/wick';
import { GRIMLATCH } from './stone/grim';

/** Two drowned forts and the three havens. */
export const STONE: Record<string, Isle> = { Wickhaven: WICKHAVEN, 'Port Ember': EMBER, Gullsrest: GULLSREST, 'Grimlatch Fort': GRIMLATCH, 'Cindertooth Fort': CINDERTOOTH };
