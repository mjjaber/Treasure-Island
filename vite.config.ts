import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, Plugin } from 'vite';
/** Tells the service worker which files this version is made of, so that it can store them all for playing offline. */
const offline = (): Plugin => { let out = ''; return { name: 'offline', apply: 'build', configResolved(c) { out = resolve(c.root, c.build.outDir); }, closeBundle() {
  const all = (readdirSync(out, { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && !f.name.startsWith('.')).map((f) => join(f.parentPath, f.name).slice(out.length + 1).replaceAll('\\', '/')).sort(), files = all.filter((f) => f !== 'sw.js' && f !== 'index.html' && !f.startsWith('music/'));
  const h = createHash('sha256'); for (const f of all) h.update(f).update(readFileSync(join(out, f))); const sw = join(out, 'sw.js'), a = readFileSync(sw, 'utf8'), b = a.replace("V = 'dev', FILES = []", `V = '${h.digest('hex').slice(0, 10)}', FILES = ${JSON.stringify(files)}`);
  if (a === b) throw new Error('sw.js has no place for the list of files'); writeFileSync(sw, b);
} }; };
// Relative base: the build works from any path (GitHub Pages project sites, itch.io, a plain folder on a web host).
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  plugins: [offline()],
});
