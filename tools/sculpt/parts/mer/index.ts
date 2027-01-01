import type { Part } from '../../part';
import { FACES, headOf } from './people';
import { tail } from './tail';
import { armFins, fins } from './fins';
import { arm } from './arm';
import * as hair from './hair';
import * as wear from './wear';
import * as props from './props';

/** Everything the Reefborn are made of, by name. */
export const MER_PARTS: Record<string, () => Part> = {
  'mer.tail': tail, 'mer.fins': fins, 'mer.armfins': armFins, 'mer.arm': arm,
  'mer.hair.ondri': hair.ondri, 'mer.hair.kessrin': hair.kessrin, 'mer.hair.sellin': hair.sellin, 'mer.hair.pim': hair.pim,
  'mer.wear.ondri': wear.ondri, 'mer.wear.kessrin': wear.kessrin, 'mer.cape.kessrin': wear.capeKessrin, 'mer.wear.sellin': wear.sellin, 'mer.wear.pim': wear.pim,
  'mer.spear': props.spear, 'mer.harp': props.harp, 'mer.jelly': props.jelly,
  ...Object.fromEntries(FACES.flatMap((f, i) => [[`mer.head.${f.name}`, () => headOf(i).part()], [`mer.eye.${f.name}`, () => headOf(i).eyes()], [`mer.teeth.${f.name}`, () => headOf(i).teeth()]])),
};
/** Two pages: heads, arm and hair; and everything else. */
export const MER_PAGES: string[][] = [
  [...FACES.flatMap((f) => [`mer.head.${f.name}`, `mer.eye.${f.name}`, `mer.teeth.${f.name}`, `mer.hair.${f.name}`]), 'mer.arm'],
  ['mer.tail', 'mer.fins', 'mer.armfins', 'mer.wear.ondri', 'mer.wear.kessrin', 'mer.cape.kessrin', 'mer.wear.sellin', 'mer.wear.pim', 'mer.spear', 'mer.harp', 'mer.jelly'],
];
