import { defineConfig } from 'vite';
// Relative base: the build works from any path (GitHub Pages project sites, itch.io, a plain folder on a web host).
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
