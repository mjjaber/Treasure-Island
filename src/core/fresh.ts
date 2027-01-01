/** Old and new versions of the game meeting each other. A home-screen app has no reload button and can stay open for days, so the game fetches the new version itself. */
const DIFF = 'Your games are different versions.';
/** Somebody knocks with version `theirs`: what they are told, why ('ver': they need the new version, 'wait': their friend does), and what the host reads. */
export const clash = (theirs: number, ours: number) => theirs > ours
  ? { guest: `${DIFF} Yours is the newer one. Ask your friend to fetch it too, then knock again.`, why: 'wait', host: 'A friend knocked with a newer version of the game. Leave for the title to fetch it: your voyage is kept.' }
  : { guest: `${DIFF} Your friend has the newer one. Fetch it too, then climb aboard.`, why: 'ver', host: 'A friend knocked with an older version of the game. They have to fetch the new one first.' };
/** Is the new version needed here? Hosts from before there were reasons only send the sentence. */
export const tooOld = (why: unknown, text: string) => (why ? why === 'ver' : text.startsWith(DIFF));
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
