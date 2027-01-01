/** The relay when phones drop their lines: the real net.ts in Node, against a broker on this machine. No browser, no internet. */
import { build } from 'esbuild'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url'; import { broker } from './broker.mjs'; import { ok, done, ROOT } from './lib.mjs';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'saltlight-net-')), file = path.join(tmp, 'net.mjs'); await build({ entryPoints: [path.join(ROOT, 'src/net/net.ts')], bundle: true, platform: 'node', format: 'esm', outfile: file, external: ['peerjs'], logLevel: 'error' }); globalThis.window = globalThis; const { Net } = await import(pathToFileURL(file).href);
const br = await broker(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, t = 9000) => { for (const e = Date.now() + t; Date.now() < e; await wait(40)) if (f()) return true; return false; };
/** One side of a crew: writes down all it hears. The host answers a knock the way the game does. */
const side = () => { const q = { heard: [], opened: 0, closed: [], resync: 0 }; q.net = new Net({ open: (l) => { q.opened++; q.link = l; if (q.net.role === 'client') l.send(['hi', { uid: 1 }]); }, msg: (l, m) => { q.heard.push(m[0]); if (q.net.role === 'host' && m[0] === 'hi' && !m[1].probe) { l.pid = 2; l.send(['ok', {}]); } else if (q.net.role === 'host' && m[1]?.probe) l.send(['yo']); }, close: (l, why) => q.closed.push(why), status: (s) => q.heard.push('.' + s), resync: () => { q.resync++; } }); q.net.brokers = [br.url]; q.net.relayOnly = true; return q; };
const knock = async (code) => { const g = side(); await g.net.join(code); return [g, await until(() => g.heard.includes('ok'))]; };
const door = () => br.lines().find((w) => w.topic?.endsWith('/h')); // the host's line
const host = side(); await host.net.host('ABCDEF'); ok(await until(() => host.heard.includes('.open')), 'the host is open'); const [a, in1] = await knock('ABCDEF'); ok(in1, 'a friend comes aboard'); const mine = br.lines().find((w) => w !== door());
// knocking before the door is there: the host's page is still loading
const early = side(), late = side(); void early.net.join('LATEST'); await wait(1200); await late.net.host('LATEST'); ok(await until(() => early.heard.includes('ok'), 7000), 'a friend who knocks too early is heard a little later'); early.net.stop(); late.net.stop(); await until(() => br.lines().length === 2);
// the host looks at another app: the phone cuts the line
door().terminate(); ok(await until(() => !door()), 'the line is cut'); await wait(40); host.net.wake(); ok(await until(door), 'back on screen, the host has a new line'); await wait(200);
host.heard.length = 0; a.net.links[0].send(['p', 1]); ok(await until(() => host.heard.includes('p')), 'the friend aboard is still heard'); a.heard.length = 0; host.net.all(['e', []]); ok(await until(() => a.heard.includes('e')), 'and still hears the host'); ok(!host.closed.length && !a.closed.length, 'nobody was thrown out'); ok(host.resync === 1, 'the host tells everything again');
const [b, in2] = await knock('ABCDEF'); ok(in2, 'and another friend can still come aboard');
// the line breaks while the game is in front: nobody calls wake()
door().terminate(); await until(() => !door()); ok(await until(door), 'a line that breaks in play is picked up again'); await wait(200); const [c, in3] = await knock('ABCDEF'); ok(in3, 'and the door is open again');
// the same for a guest
host.heard.length = 0; const was = host.resync; mine.terminate(); await wait(60); ok(await until(() => host.resync > was), 'a guest whose line broke asks for the whole state'); a.net.links[0].send(['p', 2]); ok(await until(() => host.heard.includes('p')) && a.opened === 1 && !a.closed.length, 'over the same link');
// a line that is dead without anybody having been told
const old = door(); old.deaf = true; host.net.wake(); ok(await until(() => door() && door() !== old, 12000), 'a dead line is noticed on coming back and replaced');
// a crew that was given up for another one: its knock, still on the way, must not arrive next to the new one
const other = side(); await other.net.host('BCDEFG'); await until(() => other.heard.includes('.open')); const d = side(); void d.net.join('BCDEFG'); d.net.stop(); await d.net.join('ABCDEF'); ok(await until(() => d.heard.includes('ok')), 'changing one’s mind leads to the other crew'); await wait(1500); ok(!other.heard.includes('hi') && d.opened === 1, 'and the first one hears nothing of it'); d.net.stop(); other.net.stop(); await wait(400);
// leaving is told at once, not found out after 14 seconds
await wait(200); host.net.stop(); ok(await until(() => [a, b, c].every((q) => q.closed.includes('left')), 3000), 'everybody hears that the host has left'); ok(await until(() => !door()), 'the host has hung up'); await wait(2500); ok(!door(), 'and does not call again'); for (const q of [a, b, c]) q.net.stop(); await wait(400); ok(!br.lines().length, 'nor does anybody else');
br.close(); fs.rmSync(tmp, { recursive: true }); done();
