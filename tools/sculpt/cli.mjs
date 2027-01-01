// The sculptor's workbench. See docs/CHARACTERS.md.
//   node tools/sculpt/cli.mjs look head.a [out.png] [--cell 0.2] [--yaw 0,-35,-90] [--at 0,165,0] [--tall 34] [--color] [--low]
//   node tools/sculpt/cli.mjs bake <set> [part,part]      sculpt and bake parts (slow; results are cached in tools/sculpt/.cache)
//   node tools/sculpt/cli.mjs pack <set>                  lay the baked parts out on pages and write src/render/people/<set>.bin
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { pathToFileURL } from 'url';
const here = path.dirname(new URL(import.meta.url).pathname), req = createRequire(import.meta.url), out = path.join(here, '.cache', `run-${process.pid}.mjs`); fs.mkdirSync(path.dirname(out), { recursive: true });
await req('esbuild').build({ entryPoints: [path.join(here, 'main.ts')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', external: ['playwright*'], banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" } });
try { const m = await import(pathToFileURL(out)); await m.main(process.argv.slice(2), here); } finally { fs.rmSync(out, { force: true }); }
process.exit(0);
