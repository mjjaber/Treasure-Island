/** Checks on what people wear: old saves keep their clothes, every part is in a file, and nobody is too heavy for a phone. */
import fs from 'fs';
import { inflateRawSync } from 'zlib';
import { MAGIC, readBlock, type PartData } from '../src/render/people/format';
import { buildOf, BUILDS, fitOf, FITS, setsFor, wornBy } from '../src/render/people/outfits';
import { COATS, OUTFITS, type Look } from '../src/render/sailor';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; }
const DIR = 'src/render/people/', LIMIT = [8600, 3000, 850]; // triangles below the chin: near, across a deck, far away
/** The meshes of a file. It starts with a magic number, the length of this block, the number of pictures and their lengths. */
const open = (set: string): PartData[] => { const b = fs.readFileSync(`${DIR}${set}.bin`), n = b.readUInt32LE(4), at = 12 + 4 * b.readUInt32LE(8); if (b.readUInt32LE(0) !== MAGIC) throw new Error(`${set}.bin is something else`); return readBlock(inflateRawSync(b.subarray(at, at + n))).parts; };
export function outfitTests({ ok, test }: Kit) {
  const look = (o: number, b = 0): Look => [1, o, 1, 0, 0, b];
  test('old saves keep their clothes and their build', () => {
    ok(FITS.length === OUTFITS.length && COATS.length === OUTFITS.length, 'every outfit has parts, colours and a swatch'); ok(['Harbour coat', 'Red waistcoat', 'Plum coat', 'Amber jacket', 'Green waistcoat', "Captain's coat", 'Rose jacket', 'Brown waistcoat'].every((n, i) => FITS[i].name === n), 'the first eight are where they always were');
    ok(BUILDS[1].name === 'Stout' && BUILDS[2].name === 'Lean', 'so are the builds'); for (const v of [-1, 99, FITS.length]) ok(fitOf(look(v)) && buildOf(look(0, v)), `number ${v} from a newer or broken save still dresses somebody`);
  });
  const files = new Map<string, PartData[]>(); test('every outfit is in the files and light enough', () => {
    for (let o = 0; o < FITS.length; o++) { const worn = wornBy(look(o)), have = setsFor(worn).flatMap((s) => { if (!files.has(s)) files.set(s, open(s)); return files.get(s)!; }), sum = [0, 0, 0];
      for (const w of worn) { const p = have.find((q) => q.name === w); ok(p, `${FITS[o].name}: ${w} is in ${setsFor(worn).join(' or ')}`); if (p) for (let l = 0; l < 3; l++) { const hid = p.hide?.[l], bits = (p.under ?? []).reduce((a, g, i) => a | (worn.includes(g) ? 1 << i : 0), 0); let n = p.index[l].length / 3; if (hid) for (let t = 0; t < hid.length; t++) if (hid[t] & bits) n--; sum[l] += n * (p.mirror ? 2 : 1); } }
      for (let l = 0; l < 3; l++) ok(sum[l] > 0 && sum[l] <= LIMIT[l], `${FITS[o].name}: ${sum[l]} triangles at distance ${l}, at most ${LIMIT[l]}`); }
  });
  test('the clothes are a small download', () => { const kb = ['wear', 'coats'].reduce((a, s) => a + fs.statSync(`${DIR}${s}.bin`).size / 1024, 0); ok(kb < 2200, `${kb.toFixed(0)} kB`); });
}
