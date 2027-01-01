/** Old and new versions of the game meeting each other. A home-screen app has no reload button and can stay open for days, so the game fetches the new version itself. */
const DIFF = 'Your games are different versions.';
/** Somebody knocks with version `theirs`: what they are told, why ('ver': they need the new version, 'wait': their friend does), and what the host reads. Older versions show the guest's sentence and no button with it, so it says how. */
export const clash = (theirs: number, ours: number) => theirs > ours
  ? { guest: `${DIFF} Yours is the newer one. Ask your friend to close the game and open it again, then knock once more.`, why: 'wait', host: 'A friend knocked with a newer version of the game. Leave for the title to fetch it: your voyage is kept.' }
  : { guest: `${DIFF} Your friend has the newer one. Close the game, open it again, then climb aboard.`, why: 'ver', host: 'A friend knocked with an older version of the game. They have to fetch the new one first.' };
/** What the guest reads when turned away. Hosts from before there were reasons send only a sentence, for both sides; not knowing reasons makes them the older one for certain. */
export const turned = (why: unknown, text: string) => (!why && text.startsWith(DIFF) ? clash(1, 0).guest : text);
/** Fetch the newest version. With a crew code, the way to that crew is kept. */
export async function renew(code = '') {
  try { if (code) history.replaceState(null, '', `${location.pathname}${location.search}#join=${code}`); await Promise.race([navigator.serviceWorker?.getRegistration().then((r) => r?.update()), new Promise((r) => setTimeout(r, 3000))]); } catch { /* the reload is what counts */ } location.reload();
}
/** Is there a newer page on the server, one that starts another script than ours? */
async function outdated() {
  const me = document.querySelector('script[type=module][src*="assets/"]')?.getAttribute('src'); if (!me) return false;
  try { const r = await fetch('./?now=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return false; const t = await r.text(); return t.includes('assets/') && !t.includes(me.slice(me.indexOf('assets/'))); } catch { return false; }
}
/** On a quiet title nobody minds a reload. `quiet` is asked again after the answer has come. */
export async function freshen(quiet: () => boolean) { if (quiet() && (await outdated()) && quiet()) location.reload(); }
