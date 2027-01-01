import * as THREE from 'three';
import { DIVES } from '../world/layout';
import { cyl, Solid } from '../world/world';
import { TAU } from '../core/math';
import { Rng } from '../core/rng';
import { reefMats } from './reefmat';
import { chimney, ship, Site, temple } from './sunken';
import type { Plant } from './reefplan';

/**
 * Wrecks and ruins on the sea floor, one mesh each, in the order of DIVES. The meshes start empty. A site is built the first
 * time the camera comes within swimming distance, one piece per frame.
 */
interface Place { mesh: THREE.Mesh; job: Generator<void, Site> | null; ready: boolean; plants: Plant[]; vents: { x: number; y: number; z: number }[]; solid: Solid[]; }
const places: Place[] = [];
const REACH = 170;

/** Where a site breathes out air. Same places as `ventAt` in view.ts, which decides where a diver can breathe. */
const ventOf = (d: (typeof DIVES)[number], i: number) => { const a = d.yaw + (i ? 2.6 : -0.6), q = i ? 7 : 6; return { x: d.x + Math.cos(a) * q, y: d.floor, z: d.z + Math.sin(a) * q }; };

export function diveSites(): THREE.Mesh[] {
  return DIVES.map((d) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), reefMats().site); mesh.position.set(d.x, d.floor, d.z); if (d.kind === 'wreck') mesh.rotation.y = d.yaw; mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.castShadow = true; mesh.frustumCulled = false; // no size until it is built
    places.push({ mesh, job: null, ready: false, plants: [], vents: [0, 1].map((i) => ventOf(d, i)), solid: [] }); return mesh;
  });
}
function finish(p: Place, i: number, site: Site) {
  const d = DIVES[i], r = new Rng(5000 + i), c = Math.cos(d.yaw), s = Math.sin(d.yaw), turned = d.kind === 'wreck'; const out = (x: number, z: number): [number, number] => (turned ? [x * c + z * s, -x * s + z * c] : [x, z]);
  for (const v of p.vents) { const x = v.x - d.x, z = v.z - d.z; chimney(site.shape, turned ? x * c - z * s : x, 0.05, turned ? x * s + z * c : z, r); }
  p.mesh.geometry.dispose(); p.mesh.geometry = site.shape.build(0); p.mesh.frustumCulled = true;
  // each site keeps to two palettes of its own
  const rows = [(i * 2 + 2) % 5, (i * 2 + 4) % 5]; for (const q of site.spots) { if (r.next() > 0.9) continue; const k = r.pick(q.on), [nx, nz] = out(q.n[0], q.n[2]), [x, z] = out(q.p[0], q.p[2]), l = Math.hypot(nx, q.n[1], nz) || 1; p.plants.push({ k, x: d.x + x, y: d.floor + q.p[1] - 0.02, z: d.z + z, nx: nx / l, ny: q.n[1] / l, nz: nz / l, yaw: r.range(0, TAU), s: (q.s ?? 1) * r.range(0.75, 1.3), row: rows[r.chance(0.65) ? 0 : 1], shift: r.chance(0.75) ? 0 : r.int(1, 4), rnd: r.next() * 0.98 }); }
  for (const [lx, lz, y0, y1, q] of site.solid) { const [x, z] = out(lx, lz); p.solid.push(cyl(d.x + x, d.z + z, d.floor + y0, d.floor + y1, q)); }
  p.ready = true; p.job = null;
}
/** Builds the sites that come into reach, a piece per frame, faster when the camera is already there. */
export function prepareDives(x: number, z: number) {
  for (const [i, p] of places.entries()) {
    if (p.ready) continue; const d = DIVES[i], q = Math.hypot(d.x - x, d.z - z); if (q > REACH) continue; p.job ??= d.kind === 'wreck' ? ship(d, i) : temple(d, i);
    const t0 = performance.now(); do { const s = p.job.next(); if (s.done) { finish(p, i, s.value); break; } } while (q < 70 && performance.now() - t0 < 25); return;
  }
}
/** Corals and weed on the site, in world space, or null while it is not built yet. */
export function diveGrowth(i: number): Plant[] | null { const p = places[i]; return p?.ready ? p.plants : p ? null : []; }
/** Bubble vents of sites close to a point, with the squared distance. */
export function diveVents(x: number, z: number) { const out: { x: number; y: number; z: number; d: number }[] = []; for (const p of places) for (const v of p.vents) { const q = (v.x - x) ** 2 + (v.z - z) ** 2; if (q < 900) for (let k = 0; k < 3; k++) out.push({ x: v.x + Math.sin(k * 2.1) * 0.42 * k, y: v.y + 0.95 - k * 0.2, z: v.z + Math.cos(k * 2.1) * 0.42 * k, d: q + k }); } return out; }
/** What a diver bumps into besides the walls and columns that world.ts knows: the mast, the statue, bell posts, fallen stones. */
export function diveSolids(x: number, z: number, out: Solid[]) { for (const p of places) for (const q of p.solid) if ((q.x - x) ** 2 + (q.z - z) ** 2 < 260) out.push(q); }
