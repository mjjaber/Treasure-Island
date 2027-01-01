/** The parts of the picture that follow a rule: aiming dots, deck shadows, and the kraken in a storm. */
import * as THREE from 'three';
import type { Sim } from '../src/sim/sim';
import { Ev, PlayerS, spec } from '../src/sim/types';
import { arc, DOTS } from '../src/sim/arc';
import { BALL_G, BALL_V, muzzle, shipMat, tentacle } from '../src/sim/shipmath';
import { ground } from '../src/world/world';
import { setStorm, waveHeight } from '../src/world/waves';
import { Pin } from '../src/render/pin';
import { fx, fz } from '../src/core/math';
type Kit = { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; mk: (k?: 'cutter' | 'brig') => { s: Sim; p: PlayerS }; run: (s: Sim, sec: number, f?: () => boolean | void) => Ev[] };
export function drawTests({ ok, test, mk, run }: Kit) {
  const P = new THREE.Vector3(), D = new THREE.Vector3(), OUT = { x: -510, z: 870 };
  /** A ship out at sea in the middle of a storm that does not pass. */
  const gale = (kind: 'cutter' | 'brig' = 'cutter') => { const q = mk(kind), m = q.s.mine!; q.s.quiet = true; (q.s as unknown as { stormT: number }).stormT = 1e9; Object.assign(q.s.env, { storm: 1, sx: OUT.x, sz: OUT.z, t: 420 }); setStorm(q.s.env); Object.assign(m, { ...OUT, anchor: 1, anchorDown: true, sail: 0, sailT: 0 }); return { ...q, m }; };
  const calm = () => setStorm({ storm: 0, sx: 0, sz: 0 });
  test('the aiming dots end where the shot will, in any sea', () => {
    for (const kind of ['cutter', 'brig'] as const) {
      const { s, m } = gale(kind); let n = 0, none = 0, far = 0; run(s, 5); run(s, 120, () => {
        Object.assign(m, { ...OUT, holes: 0, water: 0 }); if (Math.floor(s.env.t * 2) === Math.floor((s.env.t - 1 / 30) * 2)) return; muzzle(m, 0, 0, 0.1, P, D); let last = -1; const at = new THREE.Vector3(), c = arc(P, D, BALL_V, BALL_G, s.env.t, (i, x, y, z) => { last = i; at.set(x, y, z); }); n++; if (!c) { none++; return; } ok(last === c - 1, 'dots in a row'); if (c === DOTS) return;
        // the ball itself, as the host flies it
        const b = P.clone(), v = D.clone().multiplyScalar(BALL_V); let t = s.env.t; for (; t < s.env.t + 7; t += 1 / 90) { v.y -= BALL_G / 90; b.addScaledVector(v, 1 / 90); if (b.y < Math.max(waveHeight(b.x, b.z, t), ground(b.x, b.z))) break; } if (b.distanceTo(at) > BALL_V * 0.13 * 1.6 + 2) far++;
      }); ok(none < n * 0.03, `${kind}: no dots at all in ${none} of ${n}`); ok(far < n * 0.05, `${kind}: the last dot is far from the splash in ${far} of ${n}`);
    } calm();
    for (const pull of [BALL_G, 17]) { let low = 9; P.set(OUT.x, 3, OUT.z); D.set(0.8, 0.6, 0); const c = arc(P, D, 40, pull, 50, (_i, x, y, z) => { low = Math.min(low, y - waveHeight(x, z, 50)); }); ok(c > 5 && (c === DOTS || low < 8), `${c} dots with a pull of ${pull}`); ok(low > -1.5, 'none of them deep under water'); }
  });
  test('shadows on the deck stand still while the ship sails, rolls and pitches', () => {
    const { s, m } = gale(), pin = new Pin(), cast = new THREE.Matrix4(), u = new THREE.Matrix4(), now = new THREE.Matrix4(), other = new THREE.Matrix4(), on = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(); run(s, 3);
    cast.makeScale(1 / 92, 1 / 92, 1 / 380).multiply(new THREE.Matrix4().lookAt(new THREE.Vector3(50, 90, 30), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).invert()); let worst = 0, free = 0;
    for (let k = 0; k < 120; k++) { shipMat(m, now); u.copy(cast); pin.cast(u, now); const old = now.clone(), w = { x: m.x, z: m.z, y: m.y, yaw: m.yaw, pitch: m.pitch, roll: m.roll }; on.set(Math.sin(k) * 2, 1.5, Math.cos(k) * 6); a.copy(on).applyMatrix4(old).applyMatrix4(cast); s.step(1 / 60); m.x = w.x + fx(m.yaw) * 11 / 60; m.z = w.z + fz(m.yaw) * 11 / 60; shipMat(m, now); b.copy(on).applyMatrix4(now); free = Math.max(free, a.distanceTo(P.copy(b).applyMatrix4(cast)) * 92); pin.hold(u, now); worst = Math.max(worst, a.distanceTo(b.applyMatrix4(u)) * 92); }
    ok(free > 0.1, `left alone they would jump by ${free.toFixed(2)} m`); ok(worst < 0.002, `they move ${worst.toFixed(4)} m on the deck`);
    pin.cast(cast, now); pin.hold(u, other); ok(u.equals(cast), 'stepping over to another ship does not throw them about'); pin.hold(u, null); ok(u.equals(cast), 'nor does going ashore'); calm();
  });
  test('a kraken rides the storm waves, and still goes away', () => {
    const { s, m, p } = gale('brig'); p.space = m.id; const P4 = [0, 1, 2, 3].map(() => new THREE.Vector3()); let arms = 0, root = 0, n = 0, head = 0, heads = 0, seen = false, gone = false; s.quiet = false; s.startKraken(m);
    run(s, 60, () => { Object.assign(m, { ...OUT, holes: 0, water: 0, sink: 0 }); for (const q of s.mobs) { if (q.type === 't' && q.st !== 'sink' && q.st !== 'rise') { tentacle(q, m, s.env.t, P4); arms++; root = Math.max(root, Math.abs(P4[0].y + 5 - waveHeight(q.x, q.z, s.env.t))); } if (q.type === 'k') { seen = true; if (q.t > 5 && q.t < 11) { heads++; if (Math.abs(q.y + 0.5 - waveHeight(q.x, q.z, s.env.t)) < 1.2) head++; } n = Math.max(n, q.t); } } if (seen && !s.mobs.some((q) => q.type === 'k')) gone = true; });
    ok(arms > 50 && root < 0.01, `arms start ${root.toFixed(2)} m off their depth`); ok(heads > 50 && head > heads * 0.95, `the head is at the surface ${head} of ${heads} times`); ok(gone && n < 20, `and dives after ${n.toFixed(0)} s`); calm();
    const q = mk(), c = q.s.mine!; Object.assign(c, OUT); q.s.startKraken(c); run(q.s, 4); const arm = q.s.mobs.find((k) => k.type === 't')!; tentacle(arm, c, q.s.env.t, P4); ok(arm.st !== 'rise' ? Math.abs(P4[0].y + 5) < 1e-6 : P4[0].y <= -5, 'in fair weather it stays where it was'); void spec;
  });
}
