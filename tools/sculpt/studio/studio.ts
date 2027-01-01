import * as THREE from 'three';
import { G, initMaterials, initTextures, M, setLook } from '../../../src/render/materials';
import { Pipeline } from '../../../src/render/post';
import { makeSurf } from '../../../src/render/surf';
import { Sky } from '../../../src/render/sky';
import { TIERS } from '../../../src/render/quality';
import { Character, buildAtOnce } from '../../../src/render/character';
import { ALL, ready, setPages, want } from '../../../src/render/people/pages';
import { GB } from '../../../src/render/geo';
import { Hands, HandState } from '../../../src/player/hands';

/** One person in a picture. Everything but `look` can be left out. */
interface Person {
  /** as saved by the player: skin, outfit, hair, hat, beard, build */ look: number[]; role?: string; scale?: number; x?: number; y?: number; z?: number; /** PI = towards the camera */ yaw?: number; /** same number, same habits: keeps pictures comparable */ seed?: number; hold?: string;
  /** moves before the picture is taken: [name, seconds, speed, look up/down, wheel, 'swing' or 'hurt' at its start] */ play?: [string, number, number?, number?, number?, string?][];
  /** fixes parts of the face: sm smile, wo worry, jaw, lid, ex ey eyes */ face?: Record<string, number>; /** true: the stand-in that is seen while the files load */ stand?: boolean;
}
interface Sheet { size?: [number, number]; cam?: number[]; at?: number[]; fov?: number; /** time: 0 midnight, 0.42 noon, 0.76 sunset */ day?: number; storm?: number; /** quality level */ tier?: number; /** lanterns: x y z reach r g b */ lamps?: number[][]; chars: Person[];
  /** your own arms in front of the camera: look, what they hold, and [seconds, speed, aim 0/1, 'swing' at its start] */ own?: { look: number[]; kind?: string; state?: HandState; play?: [number, number?, number?, string?][] }; }

const canvas = document.getElementById('c') as HTMLCanvasElement, r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1); r.info.autoReset = false; buildAtOnce(true);
initTextures(); const pipe = new Pipeline(r); setLook({ hi: true, soft: true, detail: true, nl: 4 }); initMaterials(); G.uSurf.value = makeSurf(r, 512); setPages(r, 2);
const scene = new THREE.Scene(), sky = new Sky(1), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 4800), Y = 20; /* high above the sea, out of the haze */ sky.clouds.visible = false; scene.add(sky.group, cam);
const sand = new GB(); sand.mat('sand').color(0xd8c090).box(0, -0.5, 0, 80, 1, 80); const floor = new THREE.Mesh(sand.build(), M.base); floor.position.y = Y; scene.add(floor); let crew: Character[] = [], hands: Hands | null = null;

(window as unknown as { studio: (s: Sheet) => Promise<unknown> }).studio = async (s) => {
  const t0 = performance.now(); await Promise.all(ALL.map((n) => new Promise<void>((q) => { const go = () => (ready(n) ? q() : want(n, go)); go(); }))); const load = performance.now() - t0, [w, h] = s.size ?? [1200, 600], tier = s.tier ?? 2, T = TIERS[tier]; r.setSize(w, h, false); setLook({ hi: T.hi, soft: T.soft, detail: T.detail, nl: T.lights }); setPages(r, tier); pipe.configure(T.hi, { shadow: T.shadow, radius: 6, msaa: T.msaa, rays: false, every: 1 }); pipe.resize(w, h);
  for (const c of crew) c.dispose(); crew = []; for (const u of G.uLp.value) u.set(0, -999, 0, 1); (s.lamps ?? []).forEach((l, i) => { G.uLp.value[i].set(l[0], Y + l[1], l[2], l[3]); G.uLc.value[i].set(l[4], l[5], l[6]); });
  const c = s.cam ?? [0, 1.1, 5], l = s.at ?? [0, 0.95, 0]; cam.fov = s.fov ?? 30; cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(c[0], Y + c[1], c[2]); cam.lookAt(l[0], Y + l[1], l[2]); G.uCam.value.copy(cam.position); // before anybody moves: the distance decides how fine they are made
  for (const q of s.chars) {
    const a = new Character(q.look as never, q.scale ?? 1, (q.role ?? '') as never); a.root.position.set(q.x ?? 0, Y + (q.y ?? 0), q.z ?? 0); a.root.rotation.set(0, q.yaw ?? Math.PI, 0); scene.add(a.root); crew.push(a); if (q.seed !== undefined) a.seed(q.seed); if (q.hold) a.hold(q.hold); const inner = a as unknown as { dress: () => void; face: (p: { b: object }, dt: number, n: string) => void }; if (q.stand) inner.dress = () => {};
    if (q.face) { const f = inner.face.bind(a); inner.face = (p, dt, n) => { f(p, dt, n); Object.assign(p.b, q.face); }; }
    for (const [name, sec, speed = 0, look = 0, wheel = 0, ev] of q.play ?? [['idle', 1]]) { if (ev === 'swing') a.swing(); if (ev === 'hurt') (a as unknown as { hurt?: () => void }).hurt?.(); for (let k = 0; k < Math.round(sec * 60); k++) a.update(1 / 60, name as never, speed, look, wheel); } }
  hands?.dispose(); hands = null; if (s.own) { const o = s.own; hands = new Hands(cam); hands.look(o.look as never); hands.state = o.state ?? {}; for (const [sec, speed = 0, aim = 0, ev] of [[0.8], ...(o.play ?? [])] as [number, number?, number?, string?][]) { if (ev === 'swing') hands.swing(); for (let k = 0; k < Math.round(sec * 60); k++) hands.update(1 / 60, o.kind ?? '', true, speed, 0, 0, !!aim, false); } }
  scene.updateMatrixWorld(true); sky.update(cam.position, s.day ?? 0.42, 12, s.storm ?? 0, 0, false, -5); G.uFogP.value.y = 0; (pipe as unknown as { frame: number }).frame = 0; r.info.reset(); pipe.render(scene, cam, false);
  return { load, people: crew.map((a) => { const g = a.mesh.geometry; return (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3; }), calls: r.info.render.calls, tris: r.info.render.triangles };
};
