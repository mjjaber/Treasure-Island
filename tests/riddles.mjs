/** How each riddle is solved by somebody who has read what there is to read: [what, number of the treasure, steps]. The steps run in the page; `w` is the walker of walk.mjs. What is known from where stands beside it. */
/** Press it until the game says the right thing. */
const until = `async (w, deed, n, re, max = 12) => { for (let k = 0; k < max; k++) { const from = w.said.length; await w.use(deed, n); if (re.test(w.said.slice(from).join(' | '))) return; } throw new Error(deed + ' ' + n + ' never said ' + re); }`;
const steps = (f) => { const s = f.toString(); return { toString: () => `async (w) => { const until = ${until}; await (${s})(w, until); }` }; };
export const RIDDLES = {
  Thornback: [
    // the stone: strike while the last one glows, wait at REST; behind the water: toad, toad, REST; upstairs: bird, monkey, REST, toad
    ['the three drums', 0, steps(async (w) => { for (const n of [0, 1, 2]) await w.use('thornread', n); const D = [[0, 0], [0, 0], [2, 1], [1, 0], [0, 1]]; for (const [n, rest] of D) { if (rest) await w.wait(1.6); await w.use('thorndrum', n); } })],
    ['the sneeze', 1, steps(async (w) => { await w.use('thornnose'); w.day = 0.9; await w.wait(7); await w.use('thornnose'); })]],
  'Marrow Beach': [
    // the desk: long, little; the workbench: thumb, thumb; the page on the hill: pointer, long
    ['the five flutes', 0, steps(async (w) => { for (const n of [1, 2, 5]) await w.use('marrowread', n); for (const n of [2, 4, 0, 0, 1, 2]) await w.use('marrowflute', n); })],
    ['a flower for the Little One', 1, steps(async (w) => { await w.use('marrowread', 6); w.day = 0.9; await w.use('marrowflower'); })]],
  'Pearl Nape': [
    // the lip: the first carried its house; the book: never the same shape; behind the moss: stood on one leg
    ['the three sluices', 0, steps(async (w, until) => { for (const n of [0, 1, 2]) await w.use('naperead', n); for (const k of [0, 1, 2]) await w.use('napesluice', k); await until(w, 'napesluice', 0, /to the snail/); await until(w, 'napesluice', 1, /to the moon/); await until(w, 'napesluice', 2, /to the heron|bowl of the shell|Good morning/); })],
    ['a lamp on the water', 1, steps(async (w) => { w.day = 0.9; await w.use('napelamp'); })]],
  Candlewood: [
    // four stones: smallest, tall, leaning, the one with the bird, round, sleepy, far-looking
    ['the seven sisters', 0, steps(async (w) => { for (const n of [0, 1, 2, 3]) await w.use('cwverse', n); await w.use('cwsnuff'); await w.use('cwsister', 0); for (const n of [4, 0, 2, 3, 1, 5, 6]) await w.use('cwsister', n); })]],
  'Saffron Hollow': [
    ['five scarecrows', 0, steps(async (w, until) => { await w.use('shboard'); await w.use('shbook'); for (const n of [0, 1, 2, 3, 4]) { await w.use('shcrow', n); await until(w, 'shcrow', n, /can see|into the dark|brave/); } })],
    ['the foxes', 1, steps(async (w) => { w.env.t += 1900; for (const n of [0, 1, 2, 3, 4, 5]) await w.use('shfox', n); })]],
  'Old Molar': [
    // the last wall: three stones on from the fish, the way the sun goes
    ['the hour the lamp went out', 0, steps(async (w, until) => { await w.use('ompaint', 2); await until(w, 'omhand', null, /fish/, 14); for (let k = 0; k < 3; k++) await w.use('omhand'); await w.use('omring'); w.env.t += 1900; })],
    ['the hour of the moon', 1, steps(async (w, until) => { w.day = 0.95; await w.use('ompaint', 2); await until(w, 'omhand', null, /moon/, 14); await w.use('omring'); w.env.t += 1900; })]],
  'Kettle Isle': [
    // heard at night: low, high, middle, highest, lowest
    ['the song of the organ', 0, steps(async (w) => { for (const n of [1, 3, 2, 4, 0]) await w.use('kettlepipe', n); })],
    // three breaths, the moon pours a key, and it has to drink
    ['the key of the smiths', 1, steps(async (w) => { for (const n of [0, 1, 2]) await w.use('kettletablet', n); for (const n of [0, 1, 0]) await w.use('kettlebellows', n); await w.use('kettlesluice', 1); await w.wait(5); await w.use('kettlequench'); })]],
  Shatterglass: [
    ['four mirrors', 0, steps(async (w, until) => { for (const k of ['open', 'm0', 'm1', 'm2', 'm3']) w.forget('Shatterglass/' + k); await w.use('glassread', 0); for (const [n, re] of [[0, /second mirror/], [1, /to the third/], [2, /last mirror catches/], [3, /heart opens/]]) { await w.use('glassturn', n); await until(w, 'glassturn', n, re); } })],
    // small ones first
    ['the glass choir', 1, steps(async (w) => { await w.use('glassread', 1); for (const n of [1, 3, 0, 5, 2, 4]) await w.use('glasssing', n); w.forget('Shatterglass/choir'); })]],
  'The Three Widows': [
    ['three lamps before the first burns out', 0, steps(async (w) => { await w.use('widowread', 3); if (w.memo('The Three Widows/open')) await w.use('widowlamp', 0); for (const n of [0, 1, 2]) await w.use('widowlamp', n); })],
    // at their feet: Kind Regard, Marigold Ann, Long Way Home
    ['the bells of three ships', 1, steps(async (w) => { for (const n of [0, 1, 2, 4]) await w.use('widowread', n); for (const n of [1, 2, 4]) await w.use('widowbell', n); w.forget('The Three Widows/called'); })]],
  'Mothwing Atoll': [
    // after dark, from the thin moon to the round one
    ['five moons', 0, steps(async (w) => { await w.use('mothstone'); w.day = 0.95; w.env.t += 300; for (const n of [0, 1, 2, 3, 4]) await w.use('mothlamp', n); await w.wait(10); })]],
  Hushwater: [
    // the diary: from the loudest down to the quietest
    ['three bells', 0, steps(async (w) => { for (let k = 0; k < 5; k++) await w.use('hushdiary'); w.env.t += 400; for (const n of [0, 1, 2]) await w.use('hushbell', n); await w.wait(15); })]],
  "Nobody's Inch": [['all the views of the door', 0, steps(async (w) => { await w.use('inchpost'); for (let k = 0; k < 7; k++) { await w.use('inchdoor'); await w.wait(17); } })]],
  'The Crumb': [['tea with manners', 0, steps(async (w) => { await w.use('tearules'); w.env.t += 200; for (const n of [0, 1, 2, 3]) await w.use('tea', n); await w.wait(4); })]],
  'Last Biscuit': [['a letter is posted', 0, steps(async (w) => { for (let k = 0; k < 3; k++) await w.use('biscuitread'); w.env.t += 700; await w.use('biscuitpost'); await w.wait(16); })]],
  'Spare Button': [['the brass gentleman wakes', 0, steps(async (w) => { await w.use('divercoat'); await w.use('diverbutton'); await w.use('divercoat'); w.env.t += 200; for (let k = 0; k < 3; k++) await w.use('diverkey'); await w.wait(12); })]],
  Wickhaven: [
    // the book: Patient Anna, Second Helping, Butter Duck, Old Certainty, Mild Surprise
    ['five lost ships', 0, steps(async (w) => { await w.use('wickhaven-page'); await w.use('wickhaven-ship', 1); for (const n of [2, 4, 0, 3, 1]) await w.use('wickhaven-ship', n); })]],
  'Port Ember': [
    // the whale shows it: gold, red, green, blue, violet
    ['the tune of the whale', 0, steps(async (w) => { await w.use('ember-whale'); w.env.t += 1900; for (const n of [2, 0, 3, 1, 4]) await w.use('ember-bell', n); })]],
  Gullsrest: [['four weather vanes', 0, steps(async (w, until) => { await w.use('gullsrest-post', 2); w.env.t += 1900; for (const [n, re] of [[0, /duck now looks at the harbour|cries out/], [1, /owl now looks at the mountain|cries out/], [2, /hen now looks at the rising sun|cries out/], [3, /stork now looks at the setting sun|cries out/]]) await until(w, 'gullsrest-vane', n, re, 6); })]],
  // the rules: the days of cells 5, 2 and 3: seven, four, nine
  'Grimlatch Fort': [['cell 7', 0, steps(async (w) => { await w.use('grimlatch-page', 1); for (const n of [5, 2, 3]) await w.use('grimlatch-cell', n); if (w.memo('grimlatch door')) await w.use('grimlatch-bolt'); for (const [n, t] of [[0, 7], [1, 4], [2, 9]]) for (let k = 0; k < t; k++) await w.use('grimlatch-wheel', n); await w.use('grimlatch-bolt'); })]],
  // the letters: one mark to the left of mark eight, one notch more than the third
  'Cindertooth Fort': [['the bad wall', 0, steps(async (w, until) => { for (const n of [0, 1, 2]) await w.use('cindertooth-letter', n); if (w.memo('cindertooth wall')) await w.use('cindertooth-mend'); if (w.memo('cindertooth dir') !== 7) await until(w, 'cindertooth-aim', 1, /mark 7/); if (w.memo('cindertooth notch') !== 4) await until(w, 'cindertooth-aim', 2, /notch 4/); await w.use('cindertooth-fire'); await w.wait(6); })]],
};
