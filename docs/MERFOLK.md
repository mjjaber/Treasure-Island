# How the Reefborn are made

The four people of the reef are made the way sailors are (read [CHARACTERS.md](CHARACTERS.md) first): sculpted in code, baked to pictures on a light mesh, loaded as one small file, `src/render/people/mer.bin`. This page tells what is different.

| who | | wears | carries |
|---|---|---|---|
| 0 Ondri | young scout, curious, never quite still | woven kelp, red scarf | |
| 1 Kessrin | proud warden | nacre and scallop armour, coral crown, cape of net | spear |
| 2 Old Sellin | the singer, long silver hair and beard | sea silk with gold thread | shell harp |
| 3 Pim | shy gatherer, big and gentle | knitted jumper, fish-leather apron | lantern jellyfish |

## Everyday commands
```
node tools/sculpt/cli.mjs bake mer mer.hair.pim,mer.tail     # part names: tools/sculpt/parts/mer/index.ts; sheets 1-10 s, heads 30 s
node tools/sculpt/cli.mjs pack mer                           # always last
node tools/sculpt/studio/studio.mjs /tmp/out faces,body,sea,night,swim --sheets tools/sculpt/studio/mer.mjs
```
In a sheet, `{ mer: 2, x: 0, yaw: 0, play: [['sing', 3]] }` is a person; `lod: 0` forces the near mesh, `sea: 6` puts the floor of the picture 6 m under water, `bare: true` takes the prop away, `face: { lid: 1 }` holds an expression.

## Where things are
| file | what |
|---|---|
| `tools/sculpt/grid.ts` | **sheets**: parts that are a formula `at(u, v)` instead of a distance field |
| `tools/sculpt/parts/mer/people.ts` `face.ts` | the numbers of the four faces; the one head they are all made from |
| `.../tail.ts` `scales.ts` `fins.ts` `arm.ts` `hair.ts` `wear.ts` `props.ts` `build.ts` | the rest; `build.ts` has locks, plaits, pearls, scallops, flowers, cords |
| `src/render/merfolk.ts` | `class Merfolk`, all the game needs |
| `src/render/mer/people.ts` | who wears what, colours, joints, temper |
| `src/render/mer/bones.ts` `rig.ts` | 44 bones: head, arms and back of the sailors, 9 of a tail, hair, beard, cape, fins, prop |
| `src/render/mer/moves.ts` | every move |
| `src/render/mer/surface.ts` | shimmer, see-through fins, lights of the body, eyes that shine, waves in hair and fins |

## In the game
```ts
const m = new Merfolk(2); scene.add(m.root);           // order of FOLK
m.root.position.set(x, y, z); m.root.rotation.y = yaw; // y is the middle of the body; only yaw, never pitch
m.lookAt(px, py, pz); m.say(2);
m.update(dt, 'sing', speed, pitch);                    // once a frame. speed in m/s drives the strokes of the tail
m.live(mob, dt, players);                              // or this: does all of the above from a mob of type 'f'
```
Moves: `idle swim lead dart greet beckon point give sing laugh fear sit sleep`. For `sit` the root is on the edge of the rock, tail hanging down in front. `arm(false)` puts the prop away, `lamp(v)` says where their light is and how strong.

## Writing a move
A move fills `MPose` from nothing every frame: `p.p` is the pose of a sailor (`b` = body, hands), `p.f[i]` bends tail bone i forward, `p.s[i]` to the side, `p.tw` twists, `p.flap` `p.ears` spread the fins, `p.q` holds the prop, `p.glow` the lights. Start with `hover(p, m, k)` (each person's own line of the tail, breathing, fins) and `keep(p, m)` (the hand with the prop stays where it is). Hands: `hand(p, side, x, y, z, palm, fingers, ...)` in metres from the shoulder. Gliding between moves, blinking, looking, hair and capes are added by `merfolk.ts` and `rig.ts`.

## Sheets
- `mid: [a, b]` and `far: [a, b]` are **strides**: every a-th column and b-th row is kept; `[0, 0]` leaves the piece out. All columns = one strip for an open sheet, three sides for a tube. A tube with 4 columns and stride 2 is a ribbon: put its seam at the side (`turned` in `hair.ts`), or one looks along its edge.
- Many pieces share one picture (`pic`). It is baked on the first piece that shows all of it; a piece that shows only the upper part says so with `uv`.
- `sway` 0..1 says how freely a corner waves. Pictures for `kind: 3` parts (fins, jellyfish) store how solid they are in `gloss`.
- `shade` above 1.8 is a light of its own.
- du x dv must point outwards, or the piece is inside out.

## Traps
- A lid is a film between the eyeball and the fold above it. Folds deeper than the lid is thick make holes that show only when the eye closes: look at `blink` with `face: { lid: 1 }`.
- Skin under clothes is cut away by `under` (`face.ts`, `arm.ts`). New clothes must cover the same places: neck below y = 146.5, shoulders, for Kessrin and Pim also the wrists.
- Fins are in the same mesh as the body and come last in it, so that they are drawn over it. The mesh has `renderOrder` -1: the sea must be drawn after it.
- Everybody is dressed from throat to hips, in the near, middle and far mesh alike. Keep it that way.

## Budget
Near 11-13 thousand triangles, middle 3 000 (up to 22 m), far 700. One draw call each, and one for the shadow. Two pages (14 MB of graphics memory at level 2, 4 MB at level 1), 1.5 MB to download, and only when the first of them comes into view; until then `merMesh` from `mer.ts` stands in.

The game only uses `idle swim lead dart greet beckon point give sing laugh fear` so far. `sit` and `sleep` start as soon as a mob of type 'f' has that state (`src/sim/folk.ts`); for `sit` the hem of Pim's apron still needs a look from close by.
