// Drifters in the real game: node tests/shots.mjs <out> haunt,hauntN,broken,brokenN --scenes tools/sculpt/studio/haunt.scenes.mjs --frames 60
// Five of them stand before you on the village green of the first haven; `broken` beats them one after the other, so that the picture shows every stage of falling apart.
const five = (day, broken) => `const g = saltlight, h = g.world.islands.find((i) => i.type === 'haven'), P = h.plaza, a = 2.2, at = (d, s) => [P.x + Math.cos(a) * d - Math.sin(a) * s, P.z + Math.sin(a) * d + Math.cos(a) * s], E = at(3, 0);
  for (const m of [...g.sim.mobs]) if (m.type === 'd') g.sim.mobs.splice(g.sim.mobs.indexOf(m), 1);
  const M = [0, 1, 4, 2, 3].map((v, i) => { const [x, z] = at(7.4 - (v === 4 ? 0.5 : 0) + Math.abs(i - 2) * -0.4, (i - 2) * 1.35); return { m: g.sim.mob('d', x, z, v), x, z }; });
  let n = 0; const hold = () => { n++; M.forEach((q, i) => { if (q.m.hp <= 0) return; q.m.x = q.x; q.m.z = q.z; q.m.st = 'go'; q.m.cd = 9; q.m.yaw = Math.atan2(q.x - E[0], q.z - E[1]); if (${broken ? 1 : 0} && n > [20, 34, 44, 50, 54][i]) { q.m.v === 4 ? (q.m.hp = 1) : 0; g.sim.hurt(q.m, 999, 0, 0, 0); } }); if (n < 240) requestAnimationFrame(hold); }; hold();
  return { at: [E[0], 0, E[1]], yaw: Math.PI * 1.5 - a, pitch: -0.1, day: ${day}, bare: 1 }`;
export default { haunt: five(0.42, false), hauntN: five(0.95, false), broken: five(0.42, true), brokenN: five(0.95, true) };
