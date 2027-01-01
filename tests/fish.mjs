/** Goes fishing with the real buttons on a phone: cast, wait, strike, reel, keep, read the log, sell. Runs faster than real time. */
import { launch, ok, open, done } from './lib.mjs';
const url = process.env.URL, b = await launch(), { p, errs } = await open(b, url, { w: 844, h: 390 }), shots = process.env.SHOTS;
p.setDefaultTimeout(8000); await p.getByRole('button', { name: 'Set sail' }).tap();
await p.evaluate(() => {
  const g = saltlight, v = g.view, d = g.world.islands[0].dock; window.requestAnimationFrame = () => 0; let n = 0; const S = v.sync.bind(v), R = v.render.bind(v); v.sync = (...a) => { if (n % 12 === 0) S(...a); }; v.render = (...a) => { if (n % 12 === 0) R(...a); };
  window.T = { A: g.player.angler, step(ms = 33.3) { n++; g.sim.env.day = 0.45; g.frame(ms); }, async until(f, max) { for (let t = 0; t < max; t += 0.0333) { if (f()) return true; T.step(); if (n % 40 === 0) await new Promise((r) => setTimeout(r, 0)); } return f(); }, label: () => (document.getElementById('use').hidden ? '' : document.querySelector('#use .l').textContent), shown: (id) => !document.getElementById(id).hidden };
  T.pier = () => g.player.place(d.x + d.dx * (d.len - 1.5), 1.6, d.z + d.dz * (d.len - 1.5), 0, d.yaw); T.pier();
});
const E = (f, a) => p.evaluate(f, a), until = (f, max) => E(`T.until(${f.toString()}, ${max})`);
// a finger on a button, held while the game runs on
const finger = async (sel, f, max = 1) => { const q = await p.locator(sel).boundingBox(); await p.mouse.move(q.x + q.width / 2, q.y + q.height / 2); await p.mouse.down(); const r = f ? await until(f, max) : await E(() => T.step()); await p.mouse.up(); await E(() => T.step()); return r; };

ok(await until(() => T.label() === 'Cast a line', 4), 'standing still on a pier offers a cast');
await finger('#use'); ok(await until(() => saltlight.player.tool === 'rod' && T.A.st >= 2, 4), 'one tap takes out the rod and casts'); ok(await until(() => T.A.st === 3, 4), 'the float lands');
await finger('#alt'); ok(await until(() => T.A.st === 0, 3), 'the line can be reeled in again');
await finger('#bf', () => T.A.st === 1 && T.A.line.k > 0.7, 3); const far = await E(() => { const L = T.A.line, b = saltlight.player.b; return Math.hypot(L.x - b.x, L.z - b.z); }); ok(far > 9.5, `holding longer casts further (${far.toFixed(1)} m)`); ok(await until(() => T.A.st === 3, 4), 'and it lands');

let caught = 0; for (let tries = 0; tries < 5 && !caught; tries++) {
  if (await E(() => T.A.st === 0)) await finger('#bf', () => T.A.st === 1, 1); if (!(await until(() => T.A.st === 4, 30))) continue; if (!tries) { ok(await E(() => T.step() || (T.shown('fring') && T.shown('fbang'))), 'a bite is hard to miss'); if (shots) await p.screenshot({ path: `${shots}/fish-bite.png` }); }
  await finger('#bf'); if (!(await E(() => T.A.st === 5))) continue;
  // hold to wind, let go when the line complains, lean away from the fish
  const q = await p.locator('#bf').boundingBox(); let x = q.x + 42; await p.mouse.move(x, q.y + 42); await p.mouse.down(); let down = true;
  for (let k = 0; k < 160 && (await E(() => T.A.st === 5)); k++) { const s = await E(() => { for (let i = 0; i < 5; i++) T.step(); return { k: T.A.tension, a: T.A.against, l: T.A.line.lean }; }); if (s.k > 0.8 && down) { await p.mouse.up(); down = false; } else if (s.k < 0.55 && !down) { x = q.x + 42; await p.mouse.move(x, q.y + 42); await p.mouse.down(); down = true; } if (down && s.a && s.l * s.a < 0.5) { x += Math.sign(s.a) * 30; await p.mouse.move(x, q.y + 42); } }
  if (down) await p.mouse.up(); if (await until(() => T.A.st === 7, 4)) caught = 1;
}
ok(caught, 'a fish is landed'); await until(() => T.A.t > 0.6, 2); const name = await p.locator('#fcard h2').textContent(); ok(name.length > 3 && (await p.locator('#fcard .new').count()) === 1, `the card says what it is: ${name}, new to the log`);
for (const s of ['.keep', '.free']) { const r = await p.locator(`#fcard ${s}`).boundingBox(); ok(r.height >= 44 && r.y + r.height < 390 && r.x + r.width < 844, `${s} is big enough and on the screen`); } if (shots) await p.screenshot({ path: `${shots}/fish-card.png` });
await p.locator('#fcard .keep').tap(); await until(() => saltlight.world.save.creel.length > 0, 2); const s1 = await E(() => ({ creel: saltlight.world.save.creel.length / 2, n: saltlight.world.save.stats.fish, host: saltlight.sim.fishery.creel(1).length, card: !!document.getElementById('fcard') })); ok(s1.creel === 1 && s1.host === 1 && s1.n === 1 && !s1.card, 'kept: one fish in the creel, here and with the host');

await E(() => saltlight.menus.fish.log()); ok((await p.locator('.tile:not(.unmet)').count()) === 1 && (await p.locator('.tile').count()) === 27, 'the log knows one fish of 27'); await p.locator('.tile:not(.unmet)').tap(); ok((await p.locator('.fishpage h2').textContent()) === name, 'and has a page about it'); await p.locator('.card .x').tap(); await p.locator('.card .x').tap();
await E(() => { const g = saltlight, n = g.world.islands[0].npcs.find((q) => q.role === 'keeper'); g.player.place(n.x + 1, n.y, n.z, 0, 0); T.step(); g.menus.talk(n); }); await p.getByRole('button', { name: /Sell fish/ }).tap(); const gold = await E(() => saltlight.world.save.gold); await p.getByRole('button', { name: /Sell 1 fish/ }).tap(); const s2 = await E(() => ({ gold: saltlight.world.save.gold, left: saltlight.world.save.creel.length })); ok(s2.gold > gold && s2.left === 0, `sold for ${s2.gold - gold} gold`);
ok(!errs.length, `no errors ${errs.slice(0, 2).join(' ')}`);

// the same with keys and a mouse: E casts, the button strikes and reels, A and D lean, R lets it go
const desk = await open(b, url, { w: 1280, h: 720, touch: false }), q = desk.p; q.setDefaultTimeout(8000); await q.getByRole('button', { name: 'Set sail' }).click();
await q.evaluate(() => { const g = saltlight, v = g.view, d = g.world.islands[0].dock; window.requestAnimationFrame = () => 0; v.sync = v.render = () => {}; window.step = (k = 1) => { for (let i = 0; i < k; i++) g.frame(33.3); }; g.player.place(d.x + d.dx * (d.len - 1.5), 1.6, d.z + d.dz * (d.len - 1.5), 0, d.yaw); step(60); });
await q.keyboard.press('KeyE'); const cast = await q.evaluate(() => { for (let i = 0; i < 150 && saltlight.player.angler.st < 3; i++) step(); return saltlight.player.angler.st; }); ok(cast === 3, 'E casts on a keyboard');
await q.evaluate(() => { const a = saltlight.player.angler; a.fish = { s: 0, g: 300 }; a.hook(); step(2); }); await q.mouse.move(640, 360); await q.mouse.down(); const lean = await q.evaluate(() => { const g = saltlight, a = g.player.angler, t0 = a.progress; step(20); return a.progress > t0; }); ok(lean, 'holding the mouse button winds in');
const got = await q.evaluate(() => { const g = saltlight, a = g.player.angler; for (let i = 0; i < 900 && a.st === 5; i++) { g.input.press('fire', a.tension < 0.8); step(); } step(60); return a.st; }); await q.mouse.up(); ok(got === 7, 'and lands the fish'); await q.keyboard.press('KeyR'); const free = await q.evaluate(() => { step(60); const g = saltlight; return { st: g.player.angler.st, creel: g.world.save.creel.length, rep: g.world.save.rep.tide }; }); ok(free.st === 0 && free.creel === 0 && free.rep > 0, `R lets it go, and the Tidekeepers notice (+${free.rep})`); ok(!desk.errs.length, `no errors at the desk ${desk.errs.slice(0, 2).join(' ')}`);
await b.close(); done();
