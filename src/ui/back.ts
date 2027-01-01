import type { Game } from '../game';
/**
 * The phone's Back button, and the swipe from the edge. While playing there is one entry of our own in the browser's history,
 * so Back does not leave the game: it closes the open card, or else lets go of the station (or the dolphin), or else opens the pause card,
 * and from there the next one leaves. Browsers only count entries made at a touch, so after use it is made again at the next
 * one; two Backs without a touch between them leave, and the logbook keeps the voyage. On the title nothing is held back.
 */
export function backButton(g: Game) {
  const ours = () => !!(history.state as { play?: number } | null)?.play, ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // on an iPhone an entry of ours would bring the swipe back to where there is none, right under the walking thumb
  const may = !ios || (history.length > 1 && !(navigator as unknown as { standalone?: boolean }).standalone); let held = ours(), calm = 0;
  const hold = () => { if (held || !may || g.mode !== 'play') return; history.pushState({ play: 1 }, ''); held = true; };
  addEventListener('pointerup', hold, true); addEventListener('click', hold); addEventListener('keydown', hold, true);
  addEventListener('popstate', () => {
    if (ours()) { held = true; return; } if (!held || location.hash.includes('join=')) return; held = false; const M = g.menus;
    if (g.mode !== 'play') { if (M.is('joining')) g.cancelJoin(); if (M.open) M.back(); else history.back(); return; }
    if (M.open) M.back(); else if (g.player.pal.riding) g.player.pal.letGo(); else if (g.player.st) g.player.unstation(); else M.pause();
    if (!M.is('pause') && !ios) hold(); // an iPhone would never count this one, not even after a touch
  });
  // in full screen, Android takes the first Back for itself and only leaves full screen. Coming back from another app looks the same, hence the pause.
  document.addEventListener('visibilitychange', () => { calm = performance.now() + 1500; });
  document.addEventListener('fullscreenchange', () => { const M = g.menus; if (!document.fullscreenElement && !document.hidden && performance.now() > calm && g.input.touch && g.mode === 'play' && M.open && !M.is('settings')) M.back(); });
}
