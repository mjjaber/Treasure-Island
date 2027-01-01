import { CINDER_PARTS } from './cinder';
import { GRIM_PARTS } from './grim';
/** Every island of this group piece by piece, for measuring what it costs. */
export const PARTS: Record<string, Record<string, unknown>> = { 'Grimlatch Fort': GRIM_PARTS, 'Cindertooth Fort': CINDER_PARTS };
