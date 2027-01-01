// The game with the sample island of the kit in place of Hushwater. Only for looking at; it is never shipped.
//   npx vite build --config tests/kit/vite.config.ts --outDir /tmp/kit-dist
//   node tests/shots.mjs /tmp/kit-shots rocks,fire --dist /tmp/kit-dist --scenes tests/kit/scenes.mjs
import { defineConfig } from 'vite';
import path from 'path';
const here = import.meta.dirname, root = path.resolve(here, '../..');
export default defineConfig({
  root, base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1200, emptyOutDir: true },
  plugins: [{ name: 'kit-island', enforce: 'pre', resolveId(id, from) { if (!from || !/\/shallows$/.test(id)) return; return path.join(here, from.includes('/src/world/') ? 'world.ts' : from.includes('/src/render/') ? 'art.ts' : 'deeds.ts'); } }],
});
