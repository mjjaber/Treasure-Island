import { CINDER_PARTS } from './cinder';
import { GRIM_PARTS } from './grim';
import { WICK_PARTS } from './wick';
/** Every island of this group piece by piece, for measuring what it costs. */
export const PARTS: Record<string, Record<string, unknown>> = { 'Grimlatch Fort': GRIM_PARTS, 'Cindertooth Fort': CINDER_PARTS, Wickhaven: WICK_PARTS };
