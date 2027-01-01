import type { Isle } from '../isle';
import { CINDERTOOTH } from './stone/cinder';
import { WICKHAVEN } from './stone/wick';
import { GRIMLATCH } from './stone/grim';

/** Two drowned forts and the three havens. */
export const STONE: Record<string, Isle> = { Wickhaven: WICKHAVEN, 'Grimlatch Fort': GRIMLATCH, 'Cindertooth Fort': CINDERTOOTH };
