import type { Part } from './part';
import { eyeA, headA } from './parts/head';
import { hairShort } from './parts/hair';
/** Every part the sculptor knows, by name. */
export const PARTS: Record<string, () => Part> = { 'head.a': headA, 'eye.a': eyeA, 'hair.short': hairShort };
/** Sets and their pages. Everything on one page shares 1024 x 1024 texels. */
export const SETS: Record<string, string[][]> = { sailor: [['head.a', 'eye.a', 'hair.short']] };
