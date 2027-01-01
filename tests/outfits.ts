/** Checks on what people wear: old saves keep their clothes, every part is in a file, and nobody is too heavy for a phone. */
import fs from 'fs';
import { inflateRawSync } from 'zlib';
import { bent, PLAIN } from '../src/render/people/assemble';
import { MAGIC, readBlock, type PartData } from '../src/render/people/format';
import { buildOf, BUILDS, fitOf, FITS, setsFor, wornBy } from '../src/render/people/outfits';
import { B } from '../src/render/rig';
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
  // where a step to the right ends up to the left, cloth is turned inside out and shines like a hole: it happened on the middle seam of the trousers
  test('no build folds the body over itself', () => {
    const areas: [string, number, number, number, number, number][] = [['leg', B.thighR, -0.22, 0.22, 0.05, 1], ['trunk', B.hips, -0.24, 0.24, 0.7, 1.5], ['chest', B.chest, -0.24, 0.24, 0.9, 1.5], ['arm', B.farmR, 0.1, 0.3, 0.8, 1.4], ['hand', B.handR, 0.1, 0.3, 0.65, 0.95], ['head', B.head, -0.11, 0.11, 1.5, 1.8]], e = 0.002;
    for (const k of BUILDS) { const s = { ...PLAIN, ...k.shape }; for (const [n, b, x0, x1, y0, y1] of areas) { let least = 9; for (let x = x0 + e / 3; x <= x1; x += e) /* every gap is stepped over, the middle too */ for (let y = y0; y <= y1; y += 0.01) for (const z of [-0.1, 0.1]) { const p = bent(s, b, x, y, z); least = Math.min(least, (bent(s, b, x + e, y, z)[0] - p[0]) / e, (bent(s, b, x, y + e, z)[1] - p[1]) / e, (bent(s, b, x, y, z + e)[2] - p[2]) / e); } ok(least > 0.3, `${k.name}, ${n}: a step stays a step (${least.toFixed(2)})`); } }
  });
  test('the clothes are a small download', () => { const kb = ['wear', 'coats'].reduce((a, s) => a + fs.statSync(`${DIR}${s}.bin`).size / 1024, 0); ok(kb < 2200, `${kb.toFixed(0)} kB`); });
}
