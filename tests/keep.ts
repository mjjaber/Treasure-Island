/** What is kept on the device: two pages of the logbook that leave each other alone, and what the game remembers after the phone ran out of room. In Node, with a pretend storage. */
import { Logbook } from '../src/player/logbook';
import { lose, recall, watch } from '../src/core/loss';
import { clash, turned } from '../src/core/fresh';
import { PROTO } from '../src/net/net';
import { Sim } from '../src/sim/sim';
import { buildWorld } from '../src/world/world';
import type { Game } from '../src/game';

let bad = 0; const ok = (c: unknown, m: string) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; }; buildWorld();
const DAY = 86400000, page = (k: string) => JSON.parse(localStorage.getItem(k) ?? 'null'), edit = (k: string, o: object) => localStorage.setItem(k, JSON.stringify({ ...page(k), ...o }));
const pirate = { b: { x: 1, y: 2, z: 3 }, yaw: 0, space: 0, hp: 80, tool: 'sword', dead: 0, place() {}, setTool() {} };
/** Just as much of the game as the logbook looks at. */
const game = (o: object) => { const g = { mode: 'play', sim: null, net: { role: 'solo', code: '' }, uid: 'me', me: 1, players: new Map([[1, {}]]), player: pirate, orders: new Set(), mark: null, went: '', menus: { joining(c: string) { g.went = 'crew ' + c; } }, carryOn() { g.went = 'sea'; }, openCrew() {}, ...o }; return g; };
const own = () => { const s = new Sim(); s.spawnShip('cutter', [0, 0, 0, 0], "Wren's Lantern", 0); return game({ sim: s }); }, guest = (code: string) => game({ net: { role: 'client', code }, uid: 'guest7' }), book = (g: object) => new Logbook(g as Game);

book(own()).write(); const sea = localStorage.getItem('saltlight.sea'); ok(book(own()).read()?.text.startsWith("Wren's Lantern"), 'an own voyage is written down');
const v = guest('EHG42M'); book(v).write(); ok(localStorage.getItem('saltlight.sea') === sea, 'visiting a friend leaves it alone'); const way = book(v).read(true); ok(way?.code === 'EHG42M' && way.uid === 'guest7', 'the way back to the crew has a page of its own, with the name the host knows');
ok(book(v).resume(true) && v.went === 'crew EHG42M', 'it leads back to the crew'); const o = own(); ok(book(o).resume() && o.went === 'sea', 'and the other one back to the own ship');
edit('saltlight.crew', { at: Date.now() - DAY / 4 }); ok(!book(v).read(true) && !page('saltlight.crew') && !!book(v).read(), 'a way back that is hours old is dropped, and only that'); book(v).write(); book(v).clear(true); ok(!book(v).read(true) && !!book(v).read(), 'the end of the friend’s voyage is not the end of yours');
edit('saltlight.sea', { at: Date.now() - DAY * 31 }); ok(!book(v).read(), 'an own voyage is kept for thirty days'); book(own()).write(); ok(page('saltlight.sea').v === 5, 'pages from before this number had its own meaning can still be read: raise PAGE only if old seas really cannot be');
edit('saltlight.sea', { guest: true, code: 'OLDONE' }); ok(!book(v).read(), 'a guest’s page from before there were two is no voyage');

// running out of room for the picture
const auto = { tier: 2, max: 2 }, T = 1e12; localStorage.clear(); let r = recall(-1, auto, T); ok(r.tier === 2 && r.max === 2 && !r.say && !r.rest, 'a good phone starts with the rich picture');
lose(2, T); r = recall(-1, auto, T + 9000); ok(r.tier === 1 && r.max === 1 && !r.rest && /simpler/.test(r.say), 'after running out of room it starts one level lower, and says so'); r = recall(-1, auto, T + DAY / 2); ok(r.tier === 1 && !r.say, 'it stays lower for the day without talking about it'); r = recall(-1, auto, T + DAY + 1); ok(r.tier === 2 && r.max === 2, 'and tries again the day after');
lose(2, T); const two = lose(1, T + 200000); r = recall(-1, auto, T + 209000); ok(two.n === 2 && r.rest && r.tier === 0 && /Close other apps/.test(r.say), 'twice in a few minutes: it no longer goes straight back into play, and says what to do'); ok(lose(1, T + DAY / 24).n === 1, 'an hour later is not in a row'); ok(!recall(-1, auto, T + DAY).rest, 'and the rest is over');
localStorage.clear(); lose(3, T); r = recall(3, auto, T + 9000); ok(r.back && r.tier === 2 && /Auto/.test(r.say), 'a level picked by hand goes back to Auto'); r = recall(3, auto, T + 99000); ok(!r.back && r.tier === 3, 'picked again after the warning, it is obeyed'); localStorage.clear(); lose(2, T, -1); r = recall(3, auto, T + DAY / 2); ok(!r.back && r.tier === 3 && !r.say, 'and so is a level that was picked after Auto had run out of room');
localStorage.clear(); localStorage.setItem('saltlight.run', '{"tier":2}'); r = recall(-1, auto, T); ok(r.tier === 1 && /closed/.test(r.say), 'a page that was killed in play left its mark: one level lower'); ok(!localStorage.getItem('saltlight.run') && recall(-1, auto, T + 1000).tier === 1, 'the mark counts once');
localStorage.clear(); lose(0, T); ok(recall(-1, { tier: 0, max: 0 }, T + 9000).say === '', 'the plainest picture cannot get plainer, so nothing is promised');
// the mark that tells a killed page from one that was put away
localStorage.clear(); const on: Record<string, () => void> = {}, D = document as unknown as { hidden: boolean; hasFocus(): boolean; addEventListener(n: string, f: () => void): void }, marked = () => !!localStorage.getItem('saltlight.run'); let eyes = true, tier = 1; D.hasFocus = () => eyes; D.addEventListener = (n, f) => { on[n] = f; }; (globalThis as unknown as typeof D).addEventListener = (n, f) => { on[n] = f; };
watch(() => tier); ok(marked(), 'the mark stands as soon as the picture is being made'); eyes = false; on.blur(); ok(!marked(), 'looking at the list of open apps takes it away: who closes the game there has not run out of memory'); eyes = true; on.focus(); ok(marked(), 'back in the game it stands again'); D.hidden = true; on.visibilitychange(); ok(!marked(), 'another app takes it away'); D.hidden = false; on.visibilitychange(); on.pagehide(); ok(!marked(), 'and so does leaving the page'); tier = -1; on.focus(); ok(!marked(), 'on the title there is none');
// two versions
const live = 'Your games are different versions. Both of you, reload the page.'; ok(clash(PROTO - 1, PROTO).why === 'ver' && clash(PROTO + 1, PROTO).why === 'wait', 'only the one with the old version is offered the new one'); ok(/an older version/.test(turned(undefined, live)) && turned('full', 'That crew is full.') === 'That crew is full.' && turned('ver', clash(1, 2).guest) === clash(1, 2).guest, 'a host from before there were reasons is the older one'); ok(/open it again/.test(clash(3, PROTO).guest), 'the version people have now has no button for it, so the sentence says how');
(globalThis as unknown as { process: { exit(n: number): void } }).process.exit(bad ? 1 : 0);
