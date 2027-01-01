import { Forge, Slot, V } from './forge';
import { Form, lerp } from './form';
import { both, curl, DARK, IRON, pane, ROPE, round, shipLantern, strip, TAR, Yard } from './kit';
import { figurehead } from './prows';

const gold = (g: Forge, k = 1) => g.paint('gold', k).mat('metal'), iron = (g: Forge) => g.color(IRON).mat('metal');

/** Work on the outside of the hull at (z, y): local x runs along the ship, y up, z away from the planks. */
function onSide(g: Forge, F: Form, z: number, yy: number, roll: number, f: () => void) { const a = F.side(z - 0.1, yy), b = F.side(z + 0.1, yy), c = F.side(z, yy + 0.1), d = F.side(z, yy); g.push(d.x, yy, d.z, Math.atan2(b.z - a.z, a.x - b.x), -Math.atan2(d.x - c.x, 0.1), roll); f(); g.pop(); }
/** Iron sheet hammered to the shape of the hull, w long and h high. */
function sheathe(g: Forge, F: Form, z: number, yy: number, w: number, h: number, out = 0.035, nx = 3, ny = 2) { const e = (t: number, n: number) => (t === 0 ? -1.05 : t === n + 2 ? 1.05 : ((t - 1) / n) * 2 - 1); iron(g).sheet(nx + 2, ny + 2, (i, j, o) => { const a = e(i, nx), b = -e(j, ny), y = yy + (b * h) / 2, p = F.side(z + (a * w) / 2, y), edge = Math.abs(a) > 1 || Math.abs(b) > 1; o[0] = Math.max(0, p.x + (edge ? -0.01 : out)); o[1] = y; o[2] = p.z; o[3] = a * w; o[4] = b * h; o[6] = Math.max(-1, Math.min(1, a)); o[7] = Math.max(-1, Math.min(1, b)); }, { rim: [w / 2, h / 2] }); }

/** Smoothly curved planking between two heights, `rows` strakes high; with `wide` the strakes keep that width and the top edge cuts them off. */
function planking(y: Yard, zs: number[], y0: (z: number) => number, y1: (z: number) => number, rows: number, from: number, slot: Slot, paint: number, k = 1, ease = 1, wide = 0) {
  const { h, F } = y, put = (a: number, b: number, kk: number) => h.sheet(zs.length - 1, b - a, (i, j, o) => { const z = zs[i], t = Math.pow((a + j) / rows, ease), yy = lerp(y0(z), y1(z), t), p = F.side(z, yy); o[0] = p.x; o[1] = yy; o[2] = p.z; o[3] = p.z; o[4] = (wide ? from + (yy - y1(z)) / wide : from + a + j) * 0.5; o[5] = kk; });
  if (y.rich) { h.paint(slot, k, paint).mat('wood'); put(0, rows, 1); } else for (let j = 0; j < rows; j++) { h.paint(slot, k * (j % 2 ? 0.9 : 1.04), 0).mat('wood'); put(j, j + 1, 1); }
}

export function hull(y: Yard, side: number) {
  const { F, s, g, h, rich } = y, H = F.H, n = rich ? 40 : 14, zs = F.stations(n, -H, H, [s.zq]);
  const sheer = (z: number) => F.sheer(z), wale = (z: number) => F.waist(z) + 0.12;
  h.who = F.big ? 2 : 1; both([g, h], (sd) => {
    // bottom, up to the main wale, then topsides up to the sheer
    planking(y, zs, wale, (z) => F.keel(z), rich ? 11 : 5, 0, 'hull', 0.35, 0.82, 1.15); planking(y, zs, sheer, wale, rich ? 3 : 2, 12, 'hull', 0.6, 1);
    // bulwarks: a painted strip above the sheer
    const top = (z: number) => Math.min(F.rail(z), z > s.zq + 0.12 ? s.qdY + 0.1 : 99);
    for (const [a, b] of F.runs()) {
      const q = F.stations(Math.max(2, Math.round(((b - a) / s.L) * n * 1.15)), a, b, rich ? [s.zq - 1, s.zq - 0.8, s.zq - 0.6, s.zq - 0.4, s.zq - 0.2, s.zq, s.zq + 0.11, s.zq + 0.13] : [s.zq - 0.9, s.zq - 0.45, s.zq + 0.11, s.zq + 0.13]); planking(y, q, top, sheer, 2, 16, 'trim', 0.9, 1, 1, 0.29);
      // inside face, and the top edge
      g.paint('hull', 1.08).mat('wood'); g.sheet(q.length - 1, 2, (i, j, o) => { const z = q[i], yy = lerp(top(z), (z > s.zq ? s.qdY : s.deckY) - 0.04, j / 2), p = F.inner(z, yy); o[0] = p.x; o[1] = yy; o[2] = p.z; o[3] = p.z; o[4] = j; o[5] = [1.02, 0.95, 0.62][j]; }, { flip: true });
      // end grain
      for (const [z, f] of [[a, 1], [b, 0]] as [number, number][]) { if (Math.abs(z) > H - 0.05) continue; const o1 = F.side(z, top(z)), o0 = F.side(z, sheer(z)), i1 = F.inner(z, top(z)), i0 = F.inner(z, sheer(z)), A: V = [i0.x, sheer(z) - 0.1, i0.z], B: V = [o0.x, sheer(z) - 0.1, o0.z], C: V = [o1.x, top(z), o1.z], D: V = [i1.x, top(z), i1.z]; g.paint('hull', 0.9); if (f) g.quad(B, A, D, C); else g.quad(A, B, C, D); }
    }
    for (const q of F.gaps) {
      // sill of a gun notch, or the doorstep of the gate
      const t = q.gate ? s.deckY + 0.06 : F.sill, z2 = [q.z0, (q.z0 + q.z1) / 2, q.z1]; if (!q.gate) { planking(y, z2, () => t, sheer, 1, 18, 'trim', 0.9, 0.96); g.paint('hull', 1).mat('wood').sheet(2, 1, (i, j, o) => { const yy = j ? s.deckY - 0.02 : t, p = F.inner(z2[i], yy); o[0] = p.x; o[1] = yy; o[2] = p.z; o[3] = p.z; o[4] = 0.05 + j * 0.4; o[5] = j ? 0.65 : 1; }, { flip: true }); }
      const m = (q.z0 + q.z1) / 2, pm = F.side(m, t); g.paint('trim', 0.92).mat('wood').box(pm.x - 0.06, t, m, 0.3, 0.07, q.z1 - q.z0 + 0.04, 0.02);
    }
    // wales and mouldings
    const Zm = zs.filter((z, i) => i % 2 === 0 || z < -H * 0.5 || i === zs.length - 1); h.paint('hull', 0.58, 0.2).mat('wood'); strip(h, F, Zm, wale, rich ? [[-0.02, -0.15], [0.055, -0.13], [0.075, -0.05], [0.075, 0.06], [0.055, 0.13], [-0.02, 0.15]] : [[-0.02, -0.15], [0.07, -0.1], [0.07, 0.1], [-0.02, 0.15]]);
    if (rich) { h.paint('hull', 0.66, 0.2); strip(h, F, Zm, (z) => wale(z) - 0.36, [[-0.02, -0.07], [0.04, -0.055], [0.05, 0], [0.04, 0.055], [-0.02, 0.07]]); }
    gold(g); strip(g, F, Zm, (z) => sheer(z) + 0.01, rich ? round(0.1, 0.085) : [[-0.02, -0.06], [0.07, 0], [-0.02, 0.06]]);
    if (rich) for (const [a, b] of F.runs()) { const q = F.stations(Math.max(2, Math.round(((b - a) / s.L) * 20)), a, b, [s.zq - 0.9, s.zq - 0.45]).filter((z) => z <= s.zq + 0.1 || b === H); gold(g, 0.95); strip(g, F, q, (z) => Math.min(F.rail(z) - 0.15, z > s.zq + 0.12 ? s.qdY + 0.04 : 99), round(0.055, 0.045)); }
    rails(y, sd); quarters(y); wounds(y, sd);
  }, [side]); if (side > 0) return;
  // rudder post and the wash cheeks under the counter
  g.paint('hull', 0.7).mat('wood'); { const k = F.keel(H), pts: V[] = []; for (let i = 0; i <= 5; i++) { const yy = lerp(k - 0.05, 0.75, i / 5); pts.push([0, yy, F.side(H, yy).z + F.swell(0, yy) + 0.05]); } g.tube(pts, 0.15, rich ? 7 : 4, { oval: 0.9 }); }
  // keel
  { const pts: V[] = []; for (let i = 0; i <= 8; i++) { const z = lerp(-H * 0.86, H * 0.97, i / 8), q = F.side(z, F.keel(z)); pts.push([0, F.keel(z) - 0.06, q.z]); } g.paint('hull', 0.55).tube(pts, 0.14, 4); }
}
/** Both ends of the ship: a step of its own, so that neither takes long. */
export function ends(y: Yard) { stern(y); stem(y); }

/** Turned post of a railing. */
const post = (g: Forge, h: number, r: number, rich: boolean) => g.paint('trim', 1.05).mat('wood').lathe(rich ? [[r * 0.65, 0], [r * 1.15, h * 0.34], [r * 0.45, h * 0.8], [r * 0.85, h]] : [[r * 0.7, 0], [r, h * 0.36], [r * 0.6, h]], rich ? 5 : 4);
/** Cap rails, timber heads, posts at the openings, and the balustrade round the quarterdeck. */
function rails(y: Yard, sd: number) {
  const { F, s, g, rich, ghost } = y, H = F.H, CAP: [number, number][] = rich ? [[0.06, -0.04], [0.085, 0], [0.075, 0.045], [0.03, 0.075], [-0.19, 0.075], [-0.23, 0.045], [-0.24, -0.03]] : [[0.08, -0.04], [0.06, 0.07], [-0.21, 0.07], [-0.24, -0.03]];
  for (const [a, b] of F.runs()) {
    const q = F.stations(Math.max(2, Math.round(((b - a) / s.L) * (rich ? 46 : 12))), a, b, rich ? [s.zq - 1, s.zq - 0.8, s.zq - 0.6, s.zq - 0.4, s.zq - 0.2, s.zq] : [s.zq - 0.95, s.zq - 0.6, s.zq - 0.3, s.zq]); if (ghost && b === H) { /* the stern rail of a raider is broken: a stretch is missing */ const z0 = lerp(s.zq, H, 0.42), z1 = lerp(s.zq, H, 0.66); g.paint('trim', 1.06).mat('wood'); strip(g, F, q.filter((z) => z < z0), (z) => F.rail(z), CAP, { ends: true }); strip(g, F, q.filter((z) => z > z1), (z) => F.rail(z), CAP, { ends: true }); } else { g.paint('trim', 1.06).mat('wood'); strip(g, F, q, (z) => F.rail(z), CAP, { ends: true }); } 
    if (rich) { // stubby timber heads inside the bulwark
      const e = Math.min(b, s.zq - 0.3); for (let z = a + 0.42; z < e - 0.3; z += F.big ? 0.98 : 0.86) { if (F.bow(z) > 0.9) continue; const p = F.inner(z, s.deckY + 0.45, 0.19), t = F.inner(z, F.rail(z) - 0.1, 0.19), ht = F.rail(z) - s.deckY - 0.05; g.paint('hull', 0.86).push((p.x + t.x) / 2, s.deckY + ht / 2, p.z, 0, 0, Math.atan2(p.x - t.x, ht)).box(0, 0, 0, 0.13, ht, 0.13, 0).pop(); }
      // waterway: the heavy plank where deck and side meet
      const w = F.stations(Math.max(2, Math.round(((e - a) / s.L) * 24)), a, e); if (e > a) { g.paint('hull', 0.74); g.sheet(w.length - 1, 2, (i, j, o) => { const z = w[i], p = F.inner(z, s.deckY + 0.1); o[0] = Math.max(0, p.x - [0, 0.1, 0.13][j]); o[1] = s.deckY + [0.12, 0.1, 0][j]; o[2] = p.z; o[3] = z; o[4] = 0.06 + j * 0.15; o[5] = [0.7, 1, 0.7][j]; }, { flip: true }); }
    }
  }
 
  // posts at the openings, each with a turned knob
  for (const q of F.gaps) for (const z of [q.z0 - 0.06, q.z1 + 0.06]) { if (!rich && !q.gate) continue; const r = F.rail(z), p = F.side(z, r), tall = q.gate ? 0.3 : 0.06; g.paint('trim', 0.94).mat('wood').box(p.x - 0.07, (s.deckY + r + tall) / 2, p.z, 0.25, r + tall - s.deckY + 0.06, 0.15, 0.025); if (q.gate) { gold(g).push(p.x - 0.07, r + tall, p.z).lathe(rich ? [[0.11, 0], [0.11, 0.03], [0.05, 0.055], [0.09, 0.095], [0.096, 0.15], [0.06, 0.2], [0, 0.222]] : [[0.1, 0], [0.09, 0.13], [0, 0.2]], rich ? (F.big ? 7 : 10) : 5).pop(); } }
  // balustrade
  // turned posts where they are still whole, sticks and gaps where they are not
  const z0 = s.zq + 0.35, st = rich ? 0.3 : 0.9; for (let z = z0, k = sd > 0 ? 0 : 3; z < H - 0.1; z += st, k++) { if (ghost && z > lerp(s.zq, H, 0.4) && z < lerp(s.zq, H, 0.68) && k % 4) continue; const p = F.side(z, s.qdY + 0.4), t = F.rail(z), h = t - s.qdY - 0.11, r = 0.055, q = k % 9; if (q === 5) continue; g.push(p.x - 0.1, s.qdY + 0.09, p.z); if (!rich) g.paint('trim', 1).mat('wood').box(0, h / 2, 0, 0.08, h, 0.08, 0); else if (q === 2 || q === 6) g.color(q === 2 ? 0x8d6844 : 0x6d5a44).mat('wood').push(0, 0, 0, 0.3, q === 2 ? 0.13 : -0.08).box(0, h / 2, 0, 0.07, h + 0.03, 0.06, 0).pop(); else post(g, h, r, rich); g.pop(); }
  // newel where the quarterdeck rail begins, with a lantern on the cutter and a big finial on the brig
  { const z = s.zq + 0.12, r = F.rail(z), p = F.side(z, r); g.paint('trim', 0.94).mat('wood').box(p.x - 0.09, (s.deckY + r + 0.12) / 2, p.z, 0.24, r + 0.14 - s.deckY, 0.22, 0.03); gold(g).push(p.x - 0.09, r + 0.13, p.z).lathe(rich ? [[0.13, 0], [0.13, 0.03], [0.06, 0.06], [0.095, 0.11], [0.1, 0.165], [0.07, 0.225], [0.02, 0.27], [0, 0.28]] : [[0.13, 0], [0.06, 0.06], [0.1, 0.15], [0, 0.28]], rich ? (F.big ? 8 : 10) : 5).pop(); }
}

/** Cabin windows in the ship's side. The brig gets a proper quarter gallery: a little glazed balcony on each quarter. */
function quarters(y: Yard) {
  const { F, s, g, rich, big } = { ...y, big: y.F.big }, H = F.H, face = (z: number, yy: number, out: number): [V, number, number] => { const a = F.side(z - 0.1, yy), b = F.side(z + 0.1, yy), c = F.side(z, yy + 0.1), d = F.side(z, yy); return [[d.x + out, yy, d.z], Math.atan2(b.z - a.z, -(b.x - a.x)) - 0, Math.atan2(d.x - c.x, 0.1)]; };
  if (!big) { for (const t of [0.34, 0.68]) { const z = lerp(s.zq, H, t), [p, yaw] = face(z, s.deckY + 0.5, 0.02); g.push(p[0], p[1], p[2], yaw); pane(y, g, 0.5, 0.56, { bars: 1 }); g.pop(); } return; }
  const zc = H - 1.75, hw = 1.05, out = 0.62, y0 = F.sheer(zc) - 0.25, y1 = s.qdY + 0.12, base = F.side(zc, (y0 + y1) / 2).x - 0.05;
  // the bay: a half oval plan, tapering to a carved drop below and a domed roof above
  const prof: [number, number][] = [[0.02, y0 - 0.95], [0.18, y0 - 0.72], [0.42, y0 - 0.42], [0.82, y0 - 0.12], [1, y0], [1, y1], [1.12, y1 + 0.04], [1.12, y1 + 0.12], [0.9, y1 + 0.26], [0.5, y1 + 0.42], [0.02, y1 + 0.5]];
  const ring = (a: number, r: number, yy: number): V => { const q = Math.cos(a), w = Math.sin(a), dz = F.side(zc, yy).z - zc; return [base + Math.pow(Math.abs(w), 0.8) * out * r, yy, zc + dz - q * hw * (0.35 + 0.65 * r)]; }, n = rich ? 12 : 6;
  for (const [a, b, slot, k, metal] of [[0, 4, 'hull', 0.95, 0], [4, 5, 'trim', 1, 0], [5, 7, 'gold', 1, 1], [7, 10, 'trim', 0.8, 0]] as [number, number, Slot, number, number][]) { g.paint(slot, k).mat(metal ? 'metal' : 'wood'); g.sheet(n, b - a, (i, j, o) => { const v = ring((i / n) * Math.PI, prof[a + j][0], prof[a + j][1]); o[0] = v[0]; o[1] = v[1]; o[2] = v[2]; o[3] = (i / n) * 3; o[4] = (a + j) * 0.5; }, { flip: true }); }
  for (const a of [0.24, 0.5, 0.76]) { const t = a * Math.PI, v = ring(t, 1, y0 + 0.28), u = ring(t + 0.05, 1, y0 + 0.28), w = ring(t - 0.05, 1, y0 + 0.28), yaw = Math.atan2(u[2] - w[2], -(u[0] - w[0])); g.push(v[0], v[1], v[2], yaw); pane(y, g, 0.5, y1 - y0 - 0.5, { bars: 2 }); g.pop(); }
  gold(g); g.tube(Array.from({ length: n + 1 }, (_, i) => ring((i / n) * Math.PI, 1.02, y0)), 0.05, rich ? 6 : 4); g.push(base + 0.14, y0 - 0.95, zc).ball(0, 0, 0, 0.1, 0.14, 0.1, rich ? 8 : 5).pop(); g.push(base + 0.1, y1 + 0.5, zc + 0.3).lathe([[0.09, 0], [0.05, 0.08], [0.09, 0.17], [0, 0.3]], rich ? 8 : 5).pop();
}

/** The stern: curved boards, a gallery of lit windows between pilasters, carved crest, and the crook with the big lantern. */
function stern(y: Yard) {
  const { F, s, g, h, rich, ghost } = y, big = F.big, n = rich ? 12 : 6, top = (sx: number) => F.rail(F.H) + 0.1 + (big ? 0.62 : 0.5) * Math.pow(Math.max(0, Math.cos(sx * 1.5)), 1.6), yA = s.deckY + 0.02, yB = s.qdY + 0.12;
  const boards = (f: Forge, y0: (x: number) => number, y1: (x: number) => number, rows: number, back = 0) => f.sheet(n, rows, (i, j, o) => { const sx = (i / n) * 2 - 1, yy = lerp(y0(sx), y1(sx), j / rows), p = F.stern(sx * (back ? 0.985 : 1), yy, back); o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; o[3] = p[0]; o[4] = j * 0.5; }, { flip: !!back });
  h.paint('hull', 0.85, 0.4).mat('wood'); boards(h, () => F.keel(F.H), () => yA, rich ? 9 : 4); h.paint('trim', 0.94, 0.9); boards(h, () => yA, () => yB, rich ? 4 : 2); h.paint('hull', 1.02, 0.7); boards(h, () => yB, top, rich ? 4 : 2); g.paint('hull', 1.02).mat('wood'); boards(g, () => s.qdY - 0.05, top, rich ? 3 : 2, -0.15);
  // heavy corner timbers where side and stern meet; they also cover the seam
  h.paint('hull', 0.7, 0.3).mat('wood'); for (const a of [-1, 1]) { const k = F.keel(F.H), m = rich ? 7 : 4; h.tube(Array.from({ length: m + 1 }, (_, i): V => { const yy = lerp(k - 0.03, yA, i / m), p = F.stern(a, yy), q = F.side(F.H, yy); return [a * Math.max(a * p[0], q.x) - a * 0.03, yy, p[2] - 0.03]; }), 0.085, rich ? 6 : 4); }
  // rim of the taffrail
  const rim = Array.from({ length: n + 1 }, (_, i) => { const sx = (i / n) * 2 - 1, p = F.stern(sx * 1.01, top(sx)); return [p[0], p[1], p[2] - 0.07] as V; }); g.paint('trim', 1.1).tube(rim, 0.125, rich ? 8 : 5, { oval: 0.8 }); if (rich) { gold(g); g.tube(rim.map((p): V => [p[0], p[1] - 0.17, p[2] + 0.09]), 0.028, 5); }
  // local frame on the boards: x across, y up along the rake, z out
  const on = (sx: number, yy: number, f: () => void) => { const p = F.stern(sx, yy), a = F.stern(sx - 0.05, yy), b = F.stern(sx + 0.05, yy), c = F.stern(sx, yy + 0.1), yaw = -Math.atan2(b[2] - a[2], b[0] - a[0]), pitch = Math.atan2(c[2] - p[2], 0.1); g.push(p[0], p[1], p[2], yaw, pitch); f(); g.pop(); };
  const W = F.side(F.H, s.qdY - 0.4).x, cnt = big ? 5 : 3, ww = ((W * 2) / cnt) * 0.66, wy = s.deckY + 0.22, wh = s.qdY - s.deckY - 0.28;
  for (let i = 0; i < cnt; i++) { const sx = ((i + 0.5) / cnt) * 2 - 1; on(sx * 0.95, wy, () => pane(y, g, ww, wh, { bars: 2 })); }
  for (let i = 0; i <= cnt; i++) on(((i / cnt) * 2 - 1) * 0.95, wy - 0.16, () => { // pilasters, each ending in a scroll
    gold(g, 0.92); g.box(0, wh * 0.52, 0.05, 0.13, wh + 0.08, 0.12, 0.03).box(0, wh + 0.12, 0.08, 0.2, 0.1, 0.18, 0.025).box(0, 0.02, 0.08, 0.2, 0.1, 0.18, 0.025); if (rich) g.ball(0, -0.1, 0.07, 0.08, 0.11, 0.08, 8); });
  const lineAt = (yy: number, r: number, slot: () => void, out = 0.03, wide = 1.0) => { slot(); g.tube(Array.from({ length: n + 1 }, (_, i) => F.stern(((i / n) * 2 - 1) * wide, yy, out)), r, rich ? 5 : 4); };
  lineAt(yA, 0.085, () => gold(g)); lineAt(yB, 0.1, () => gold(g)); if (rich) lineAt(yB + 0.14, 0.045, () => g.paint('trim', 1.15).mat('wood'), 0.03); lineAt(F.waist(F.H) + 0.1, 0.13, () => g.paint('hull', 0.6).mat('wood'), -0.02);
  // carved crest over the gallery: a shell between two big scrolls
  on(0, yB + 0.24, () => { gold(g); if (rich) { for (let i = -4; i <= 4; i++) { const a = i * 0.3, l = 0.5 - Math.abs(i) * 0.03; g.tube([[Math.sin(a) * 0.06, 0.02, 0.06], [Math.sin(a) * l * 0.55, Math.cos(a) * l * 0.55, 0.12], [Math.sin(a) * l, Math.cos(a) * l, 0.05]], [0.03, 0.062, 0.05], 6, { up: [0, 0, 1] }); } g.ball(0, 0.03, 0.1, 0.11, 0.09, 0.08, 10); for (const d of [-1, 1]) { curl(y, g, [d * 0.2, -0.02, 0.05], big ? 0.27 : 0.22, d, 1.4, 0.22, Math.PI * 0.9); curl(y, g, [d * (big ? 0.85 : 0.68), -0.02, 0.04], big ? 0.2 : 0.16, d, 1.3, 0.22, Math.PI * 0.9); g.tube([[d * 0.18, 0, 0.05], [d * (big ? 1.3 : 0.95), 0.03, 0.04], [d * (big ? 2 : 1.5), 0.0, 0.03]], [0.05, 0.04, 0.015], 5, { up: [0, 0, 1] }); } } else g.ball(0, 0.15, 0.06, 0.4, 0.26, 0.06, 6); });
  // ledge under the windows: a walkway with its own railing on the brig, brackets on the cutter
  const dep = big ? 0.62 : 0.3; g.paint('trim', 0.9).mat('wood'); g.sheet(n, 3, (i, j, o) => { const sx = ((i / n) * 2 - 1) * (big ? 1.02 : 0.98), p = F.stern(sx, yA - 0.02), q = [[0, 0.03], [dep, 0.03], [dep, -0.08], [0, -0.09]][j]; o[0] = p[0]; o[1] = yA + q[1]; o[2] = p[2] + q[0]; o[3] = p[0]; o[4] = j * 0.5 + 0.1; }, { flip: true }); gold(g); g.tube(Array.from({ length: n + 1 }, (_, i) => { const p = F.stern(((i / n) * 2 - 1) * (big ? 1.02 : 0.98), yA); return [p[0], yA - 0.02, p[2] + dep] as V; }), 0.06, rich ? 6 : 4);
  for (let i = 0; i <= cnt; i++) { const sx = ((i / cnt) * 2 - 1) * 0.9, p = F.stern(sx, yA - 0.1); g.push(p[0], yA - 0.1, p[2] - 0.02); gold(g, 0.9); if (rich) { g.push(0, 0, 0, -Math.PI / 2); g.plate([[0, 0], [dep * 0.92, 0], [dep * 0.9, -0.08], [dep * 0.55, -0.16], [dep * 0.34, -0.34], [0.12, -0.56], [0, -0.62]], 0.13, 0.03); g.pop(); } else g.box(0, -0.2, dep * 0.3, 0.12, 0.4, dep * 0.6, 0); g.pop(); }
  if (big) { const rl = 0.5, pt = (sx: number): V => { const p = F.stern(sx * 1.02, yA); return [p[0], yA, p[2] + dep - 0.06]; }; g.paint('trim', 1.12).mat('wood'); for (let i = 0, k = rich ? 20 : 5; i <= k; i++) { if (i % 11 === 6) continue; const p = pt((i / k) * 2 - 1); g.push(p[0], yA + 0.03, p[2], 0, 0, i % 7 === 3 ? 0.14 : 0); post(g, rl - 0.06, 0.045, rich); g.pop(); } gold(g); g.tube(Array.from({ length: n + 1 }, (_, i) => { const p = pt((i / n) * 2 - 1); return [p[0], yA + rl, p[2]] as V; }), 0.055, rich ? 6 : 4); }
  // name board: three little medallions
  if (rich) for (const sx of [-0.55, 0.55]) on(sx, yB + 0.42, () => { gold(g); g.push(0, 0, 0.03, 0, Math.PI / 2).lathe([[0.17, 0], [0.18, 0.03], [0.13, 0.05], [0.12, 0.03], [0, 0.05]], 12).pop(); });
  // the crook: a carved hook that holds the big stern lantern over the deck
  const L = s.lantern, b = F.stern(0, top(0) - 0.35), z0 = b[2] - 0.14, hook: V[] = [[0, b[1] - 0.2, z0], [0.03, b[1] + 0.35, z0 + 0.1], [0.1, lerp(b[1], L.y, 0.62), z0 + 0.16], [0.03, L.y + 0.52, z0 + 0.02], [-0.03, L.y + 0.92, z0 - 0.3], [-0.02, L.y + 0.9, L.z - 0.08], [0, L.y + 0.62, L.z - 0.3], [0, L.y + 0.44, L.z - 0.16], [0, L.y + 0.56, L.z - 0.02]];
  g.paint('trim', 1).mat('wood').tube(smoothLine(hook, rich ? 3 : 1), taper(0.17, 0.045, (hook.length - 1) * (rich ? 3 : 1) + 1), rich ? 8 : 5, { up: [1, 0, 0] }); if (rich) { iron(g); for (const t of [0.34, 0.62]) { const yy = lerp(b[1], L.y, t); g.push(0.09, yy, z0 + 0.14, 0, 0.1).lathe([[0.15, -0.05], [0.18, -0.03], [0.18, 0.03], [0.15, 0.05]], 9).pop(); } g.color(ROPE).mat('cloth').push(0.06, lerp(b[1], L.y, 0.48), z0 + 0.13, 0, 0.1).lathe([[0.15, 0], [0.18, 0.03], [0.155, 0.056], [0.18, 0.084], [0.155, 0.112], [0.18, 0.14], [0.15, 0.17]], 9).pop(); }
  // corner lanterns on standing brackets, knocked askew long ago; then a row of spikes, so that nobody climbs in over the stern
  for (const d of big || ghost ? [-1, 1] : [1]) { const p = F.stern(d * 0.96, top(1)), q: V = [p[0] * 1.03, p[1] + 0.28, p[2] + 0.02], c = big ? 1.35 : 1.05; g.paint('trim', 1).mat('wood').tube([[p[0], p[1] - 0.15, p[2] - 0.1], [p[0] * 1.05, p[1] + 0.08, p[2] + 0.06], q], [0.08, 0.06, 0.05], rich ? 7 : 4); g.push(...q, 0.3, d > 0 ? 0.1 : -0.13, d > 0 ? -0.19 : 0.07); gold(g).lathe([[0.05, 0], [0.15, 0.06], [0.15, 0.09], [0, 0.09]], rich ? 8 : 5); shipLantern(y, g, 0, 0.73 * c, 0, c, true); g.pop(); }
  for (let i = -3; i <= 3; i++) { if (i === 0 || (ghost && i === 2) || (!rich && i % 2 === 0)) continue; const sx = i * 0.27, p = F.stern(sx, top(sx)), l = 0.3 + 0.1 * ((i * i) % 3); iron(g).push(p[0], p[1] + 0.06, p[2] - 0.07, 0, 0.3, -sx * 0.45 + ((i + 3) % 3 - 1) * 0.07).lathe([[0.06, 0], [0.06, 0.04], [0.032, 0.07], [0.026, l * 0.6], [0, l]], rich ? 5 : 3).pop(); }
}
/**
 * Repairs that stand out from the planks: iron sheets and crude boards at places where the sea or a ball once got in. Each
 * has a number (Forge.who), and every ship shows only about half of them, chosen by its seed.
 */
function wounds(y: Yard, sd: number) {
  const { F, g, rich } = y, H = F.H, n0 = sd > 0 ? 10 : 30, L = (t: number) => lerp(-H, H, t); if (!rich) return;
  const at: [number, number, number, number][] = sd > 0 ? [[0.16, -0.75, 0.9, 0.5], [0.3, -0.5, 1, 0], [0.55, -0.62, 0.8, 0.55], [0.7, -0.35, 1.1, 0], [0.86, -0.7, 0.95, 0.6], [0.47, -1.15, 1, 0]] : [[0.13, -0.5, 1, 0], [0.24, -0.9, 0.85, 0.55], [0.43, -0.45, 1.1, 0], [0.62, -0.8, 1, 0.5], [0.76, -0.5, 1, 0], [0.9, -0.95, 0.8, 0.6]];
  at.forEach(([t, dy, w, h], i) => { const z = L(t), yy = F.sheer(z) + dy; g.who = n0 + i * 3; if (h) sheathe(g, F, z, yy, w, h); else onSide(g, F, z, yy, 0, () => { for (const [u, v, a, l, c] of [[0.05, 0.2, 0.06, 1, 0x8d7350], [-0.06, 0, -0.04, 1.15, 0x6b5138], [0.03, -0.2, 0.09, 0.95, 0xa08a62]]) g.color(c).mat('wood').push(u, v, 0.03, 0, 0, a * (i % 2 ? 1 : -1)).box(0, 0, 0, l * w, 0.17, 0.05, 0.012).pop(); }); });
  g.who = 0;
}
/** Catmull-Rom through points. */
export function smoothLine(p: V[], sub: number): V[] {
  if (sub < 2) return p; const o: V[] = []; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < sub; k++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], t = k / sub, f = (q: number) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1), f(2)]); } o.push(p[p.length - 1]); return o;
}
export const taper = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => lerp(a, b, i / (n - 1)));

/** Stem post, the knee that carries the figurehead, and the curved head rails. */
function stem(y: Yard) {
  const { F, g, rich } = y, H = F.H, R = F.rail(-H), seg = rich ? 10 : 5, pts: V[] = []; for (let i = 0; i <= seg; i++) { const yy = lerp(F.keel(-H) + 0.08, R + 0.06, i / seg); pts.push([0, yy, F.side(-H, yy).z - 0.02]); } g.paint('hull', 0.62).mat('wood').tube(pts, 0.14, rich ? 8 : 4, { up: [1, 0, 0] });
  const fz = F.side(-H, R).z, yf = R - 1.0, d = -fz - H; // the bow post's height and reach
  // knee: cut from thick timber, in the plane of the keel
  const K: [number, number][] = [[0, -0.35], [0.32, 0.05], [0.5, 0.5], [0.78, yf - 0.5], [1.2, yf - 0.12], [1.5 + d * 0.4, yf + 0.12], [1.42 + d * 0.4, yf + 0.3], [1.1, yf + 0.34], [d + 0.1, yf + 0.52], [d, yf + 0.6], [0, 0.6]];
  g.paint('hull', 0.72).push(0, 0, -H - 0.02, Math.PI / 2).plate(K.map(([a, b]) => [a + (b < 0.6 ? 0 : 0), b]), 0.2, 0.05).pop();
  both([g], () => { // head rails sweep from the bow up to the figurehead
    for (const [q, r, slot] of [[0, 0.06, 0], [0.42, 0.045, 1]] as [number, number, number][]) { if (!rich && q) continue; const z = -H + 1.15, yy = F.sheer(z) + 0.05 - q * 0.9, a = F.side(z, yy), m = F.side(-H + 0.4, yy - 0.12); if (slot) g.paint('hull', 1.1).mat('wood'); else gold(g); g.tube(smoothLine([[a.x + 0.05, yy, a.z], [m.x + 0.13, yy - 0.2, m.z - 0.3], [0.24, yf - 0.02 - q * 0.45, -H - 0.72], [0.12, yf + 0.16 - q * 0.45, -H - 1.25 - d * 0.35 + q * 0.5]], rich ? 4 : 2), taper(r * 0.5, r * 1.15, rich ? 13 : 7), rich ? 6 : 4, { oval: 0.7, up: [1, 0, 0] }); }
    if (rich) { gold(g); g.push(0.12, yf - 0.42, -H - 0.5, Math.PI / 2, 0, 0.55); curl(y, g, [0, 0, 0], 0.17, 1, 1.4, 0.2); curl(y, g, [-0.12, -0.16, 0], 0.13, -1, 1.3, 0.2); g.pop(); }
    // hawse hole with an iron lip
    const hz = -H + 1.1, hy = F.sheer(hz) - 0.32, p = F.side(hz, hy), yaw = Math.atan2(F.side(hz + 0.1, hy).z - F.side(hz - 0.1, hy).z, -(F.side(hz + 0.1, hy).x - F.side(hz - 0.1, hy).x)); g.push(p.x, hy, p.z, yaw, Math.PI / 2); g.color(0x0c0a0c).mat('plain').disc([0, 0.02, 0], [0, 1, 0], 0.14, 8); g.color(IRON).mat('metal').ring(0, 0.02, 0, 0.15, 0.045, rich ? 12 : 7, 5); g.pop();
  });
  g.push(0, yf + 0.3, -H - 1.25 - d * 0.35); figurehead(y); g.pop();
  ram(y);
}
/** The bow is shod with iron: a cutwater, straps, a beak for other people's ships, and stakes along the shoulders. */
function ram(y: Yard) {
  const { F, g, rich } = y, H = F.H, k = F.big ? 1.3 : 1, zs = (yy: number) => F.side(-H, yy).z - 0.02, lo = F.keel(-H) + 0.3, hi = F.rail(-H) - 0.55, m = rich ? 8 : 4; iron(g);
  g.tube(Array.from({ length: m + 1 }, (_, i): V => { const yy = lerp(lo, hi, i / m); return [0, yy, zs(yy) - 0.05]; }), Array.from({ length: m + 1 }, (_, i) => (i % 2 && rich ? 0.135 : 0.155)), rich ? 7 : 4, { up: [1, 0, 0] });
  const yy = 0.62 * k, z = zs(yy); g.push(0, yy, z, Math.PI / 2); const P: [number, number][] = [[-0.25, -0.42], [0.12, -0.36], [0.5, -0.2], [0.95, 0.06], [1.32, 0.42], [0.98, 0.3], [0.72, 0.27], [0.62, 0.46], [0.42, 0.3], [0.1, 0.36], [-0.2, 0.34]]; g.plate(P.map(([a, b]) => [a * k, b * k]), 0.24 * k, 0.07); g.pop();
  both([g], () => { iron(g); for (const t of rich ? [0.42, 0.95, 1.9] : [0.7]) { const z1 = -H + t * k, n = rich ? 7 : 3, a = F.sheer(z1) - 0.12, b = t < 0.6 ? 0.1 : 0.35, w = t > 1.5 ? 0.17 : 0.2; g.sheet(3, n, (i, j, o) => { const u = [-1.1, -1, 1, 1.1][i], q = lerp(a, b, j / n), p = F.side(z1 + (u * w) / 2, q); o[0] = Math.max(0.02, p.x + (i % 3 ? 0.04 : -0.01)); o[1] = q; o[2] = p.z; o[3] = q; o[4] = u * 0.1; o[6] = Math.max(-1, Math.min(1, u)); o[7] = (j / n) * 2 - 1; }, { rim: [w / 2, (a - b) / 2] }); }
    for (let i = 0; i < 3; i++) { const z1 = -H + (1.05 + i * 0.85) * k, l = (0.72 - i * 0.12) * k; onSide(g, F, z1, F.sheer(z1) - 0.16, 0, () => { g.push(0, 0, 0, 0.5, -0.55); g.color(i === 1 ? 0x8d6844 : DARK).mat('wood').cyl([0, 0, -0.05], [0, 0, l * 0.66], 0.075, 0.055, rich ? 6 : 4, false); iron(g).cyl([0, 0, l * 0.6], [0, 0, l * 1.12], 0.07, 0.006, rich ? 6 : 4, false); if (rich) g.color(i % 2 ? ROPE : TAR).mat('cloth').push(0, 0, 0.1, 0, Math.PI / 2).lathe([[0.07, 0], [0.1, 0.03], [0.08, 0.056], [0.1, 0.084], [0.07, 0.11]], 7).pop(); g.pop(); }); } });
}
