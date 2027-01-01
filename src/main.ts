import '@fontsource/grenze-gotisch/latin-700.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-800.css';
import './ui/style.css';
import { View } from './render/view';
import { detect } from './render/quality';
import { Input, isTouch } from './core/input';
import { Hud } from './ui/hud';
import { Game } from './game';
import { save } from './core/save';
import { sound } from './core/audio';

const $ = (id: string) => document.getElementById(id)!;
async function boot() {
  const bar = $('boot').querySelector('i')!, msg = $('boot').querySelector('p')!, prog = (p: number, s: string) => { bar.style.width = p * 100 + '%'; msg.textContent = s; };
  if (isTouch) document.body.classList.add('touch'); const q = new URLSearchParams(location.search), d = detect(), tier = q.has('tier') ? +q.get('tier')! : save.set.tier >= 0 ? save.set.tier : d.tier;
  const view = new View(); try { await view.init($('c') as HTMLCanvasElement, tier, prog, Math.max(tier, d.max)); } catch (e) { msg.textContent = 'Your browser could not start 3D graphics. Try updating it, or turn on hardware acceleration in its settings.'; console.error(e); return; } if (save.set.tier >= 0 || q.has('tier')) view.gov.auto = q.has('auto');
  const input = new Input($('c'), $('zone'), $('stick'), $('stick').firstElementChild as HTMLElement); input.sens = save.set.sens; input.invert = save.set.invert; const hud = new Hud(input), game = new Game(view, input, hud); sound.setVol(save.set.vol, save.set.mus); game.showTitle();
  // every shader is made ready behind the loading bar, so that nothing stutters when it first comes into view
  game.frame(16); try { await view.pipe.warm(view.scene, view.cam, (k) => prog(0.92 + 0.07 * k, 'Trimming the lamps')); } catch (e) { console.warn(e); }
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]); game.menus.title(); const wake = () => sound.start(); addEventListener('pointerdown', wake, { once: true }); addEventListener('keydown', wake, { once: true });
  let last = performance.now(); const loop = (now: number) => { requestAnimationFrame(loop); const ms = now - last; last = now; if (ms <= 0) return; game.frame(ms); }; requestAnimationFrame((n) => { last = n - 16; loop(n); }); prog(1, 'Ready'); setTimeout(() => { $('boot').style.opacity = '0'; setTimeout(() => $('boot').remove(), 650); }, 120);
  $('c').addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (game.mode === 'play') sessionStorage.setItem('saltlight.back', '1'); setTimeout(() => location.reload(), 800); }); // phones take the graphics away when they need the room
  if (sessionStorage.getItem('saltlight.back')) { sessionStorage.removeItem('saltlight.back'); game.log.resume(); }
  (window as unknown as { saltlight: unknown }).saltlight = game;
  if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {})); if (document.readyState === 'complete' && 'serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js').catch(() => {});
}
void boot();
