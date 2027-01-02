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
import { save, store } from './core/save';
import { sound } from './core/audio';
import { lose, recall, rest, watch } from './core/loss';
import { backButton } from './ui/back';

const $ = (id: string) => document.getElementById(id)!;
async function boot() {
  const bar = $('boot').querySelector('i')!, msg = $('boot').querySelector('p')!, prog = (p: number, s: string) => { bar.style.width = p * 100 + '%'; msg.textContent = s; };
  if (isTouch) document.body.classList.add('touch'); const q = new URLSearchParams(location.search), d = detect(), last = recall(q.has('tier') ? -1 : save.set.tier, d), tier = q.has('tier') ? +q.get('tier')! : last.tier; if (last.back) { save.set.tier = -1; store(); }
  const view = new View(); let game: Game | undefined, shown = -1e9; document.addEventListener('visibilitychange', () => { shown = performance.now(); if (!document.hidden) void game?.freshen(); });
  // Phones take the graphics away when they need the room. In the background that happens to every page; in front of you it means that the picture was too much.
  $('c').addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); const L = !document.hidden && performance.now() - shown > 3000 ? lose(view.gov?.tier ?? tier, undefined, save.set.tier) : null; try { if (L && L.n > 1) sessionStorage.removeItem('saltlight.back'); else if (game?.mode === 'play') sessionStorage.setItem('saltlight.back', game.sim ? 'sea' : 'crew'); } catch { /* blocked: then back to the title */ }
    if (!L || L.n < 4) { setTimeout(() => location.reload(), 800); return; } rest();
  });
  let ready = false; watch(() => (!isTouch ? -1 : !ready ? tier : game!.mode === 'play' ? view.gov.tier : -1));
  try { await view.init($('c') as HTMLCanvasElement, tier, prog, q.has('tier') ? Math.max(tier, d.max) : last.max); } catch (e) { msg.textContent = 'Your browser could not start 3D graphics. Try updating it, or turn on hardware acceleration in its settings.'; console.error(e); return; } if (save.set.tier >= 0 || q.has('tier')) view.gov.auto = q.has('auto');
  const input = new Input($('c'), $('zone'), $('stick'), $('stick').firstElementChild as HTMLElement); input.sens = save.set.sens; input.invert = save.set.invert; const hud = new Hud(input); game = new Game(view, input, hud); sound.setVol(save.set.vol, save.set.mus); game.showTitle();
  // every shader is made ready behind the loading bar, so that nothing stutters when it first comes into view
  game.frame(16); try { await view.pipe.warm(view.scene, view.cam, (k) => prog(0.92 + 0.07 * k, 'Trimming the lamps')); } catch (e) { console.warn(e); }
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]); game.menus.title(last.say); backButton(game);
  // a call, an alarm or another app can silence the sound at any time, and only a touch may bring it back (on an iPhone: the end of one)
  const wake = () => { if (document.hidden) return; sound.start(); for (const a of document.querySelectorAll('audio')) if (a.paused) a.play().catch(() => {}); }; for (const n of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, wake, true);
  if (/[?&]again=\d/.test(location.search)) history.replaceState(history.state, '', location.pathname + location.search.replace(/[?&]again=\d+/, '') + location.hash); // see index.html
  let was = performance.now(); const loop = (now: number) => { requestAnimationFrame(loop); const ms = now - was; was = now; if (ms <= 0) return; game!.frame(ms); }; requestAnimationFrame((n) => { was = n - 16; loop(n); }); prog(1, 'Ready'); ready = true; setTimeout(() => { $('boot').style.opacity = '0'; setTimeout(() => $('boot').remove(), 650); }, 120);
  let back: string | null = null; try { back = sessionStorage.getItem('saltlight.back'); sessionStorage.removeItem('saltlight.back'); } catch { /* blocked */ } if (back && !last.rest && game.log.resume(back === 'crew') && last.say) hud.tip(last.say, 9);
  (window as unknown as { saltlight: unknown }).saltlight = Object.assign(game, { sound });
  if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {})); if (document.readyState === 'complete' && 'serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js').catch(() => {});
}
void boot();
