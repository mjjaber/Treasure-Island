# How people are made

Sailors are sculpted in code, far finer than a phone could draw (up to a million triangles), and then *baked*: the sculpture is measured once on your computer, and its folds, wrinkles and strands are stored as pictures on a light mesh. The game loads the result from `src/render/people/<set>.bin`. No model or picture comes from anywhere else. The people of the reef have a page of their own: [MERFOLK.md](MERFOLK.md).

```
tools/sculpt/parts/*.ts  ->  bake  ->  tools/sculpt/.cache/*.part  ->  pack  ->  src/render/people/sailor.bin  ->  the game
   the sculptures                       (not in git)                                (in git, about 1 MB)
```

## Everyday commands
```
node tools/sculpt/cli.mjs look head.a /tmp/a.png --color              # clay picture, seconds; no baking
node tools/sculpt/cli.mjs look shirt /tmp/a.png --low --wire          # the light mesh that will be made from it
      --yaw 0,-35,-90   --pitch 10   --at 0,165,-9 --tall 14 (middle and height of the view, cm)   --cell 0.1 (finer)   --size 800
node tools/sculpt/cli.mjs bake sailor head.a,shirt                    # 2-25 s per part; same input = same bytes
node tools/sculpt/cli.mjs pack sailor                                 # always last; writes the .bin
node tools/sculpt/preview/preview.mjs /tmp/out face,row --sheets my.mjs   # the same pictures without a browser, 3-10 s each
node tools/sculpt/studio/studio.mjs /tmp/out close,bust,moves         # pictures with the real light and the real moves
node tests/shots.mjs /tmp/out mine --scenes my.mjs --tier 2           # the real game (build first), see ART.md
```
A fresh checkout has no cache: run `bake sailor` once without part names (about 5 minutes; 14 parts), and `bake heads` (about 8 minutes; 62 parts) if you work on heads. Changes to `bind`, `under`, `lift`, `morphs`, `grain`, `slots` only need `pack`. Everything else needs `bake` of that part, then `pack`.

## Where things are
| file | what |
|---|---|
| `tools/sculpt/kit.ts` | the sculptor's tools: shapes, soft joins, folds, seams, strands, noise |
| `tools/sculpt/body.ts` | the body inside the clothes: joints `J` in cm, and which bone moves what (`spine`, `armBind`, `legBind`, `sided`) |
| `tools/sculpt/part.ts` | the type `Part`, every field explained |
| `tools/sculpt/parts/` | the sculptures. `extras.ts` is the shortest: read it first |
| `tools/sculpt/sets.ts` | **register parts here**: `PARTS` (by name) and `SETS` (which page each is painted on) |
| `mesh.ts` `unwrap.ts` `bake.ts` `pack.ts` | the machine; you should not need to touch it |
| `src/render/people/wardrobe.ts` | **`recipe()`: from the choices of a player to parts, colours and the shape of face and body** |
| `src/render/people/skin.ts` | the material, the `PALETTE` and what each colour is made of (`FEEL`) |
| `src/render/people/assemble.ts` | puts parts together into one mesh; `bend()` makes people stout, thin, big-nosed... |
| `src/render/people/pages.ts` | loading, texture pages, quality levels. **Register a new set in `FILES`** |
| `src/render/people/format.ts` | the file format, shared by tool and game |
| `parts/faces.ts` | the ten faces: one sculpture, a list of numbers for each face |
| `locks.ts` `parts/hairs.ts` `parts/beards.ts` `parts/strips.ts` | hair: ribbons grown over the head, and the pictures of strands they wear |
| `parts/hats.ts` `parts/trinkets.ts` | hats; eye patches, earrings, scars, tattoos |
| `src/render/people/looks.ts` | the lists of the mirror menu (faces, hairstyles, beards, trinkets) and what an old save means |
| `src/render/people/standin.ts` | who you see until the file has arrived |
| `src/render/people/folk.ts` `habits.ts` `props.ts`, `src/render/folk.ts` | the people on land: who they are, what they do, what they hold, where |
| `src/render/drifter.ts`, `src/render/people/wreck.ts` | the drowned |

## Sculpting
**Space.** Centimetres. Floor at y = 0, people face **-Z**, +X is their right. They stand straight with the arms hanging (elbows at x = 19.5). The head has its own space in `head.ts`: `p(x, y, forward)` counted from between the eyes, 1.13 times larger in the end.

**A sculpture is a function** `(x, y, z) => distance to the surface`, negative inside. Combine: `smin(a, b, k)` melts two together over k cm, `smax(a, -b, k)` cuts b out of a with a soft edge, `Math.max` cuts hard. Adding a small number makes a dent, subtracting makes a bump: `d - 0.3 * folds(...)`. Distances must stay roughly true (never steeper than about 1.3), or the skin gets holes. Most useful:
- bodies and tubes: `column(rows)` and `limb(rows)` with rows `[y, half width, half depth, x, z]`; `egg`, `rod`, `slab`, `ring`; `both(f)` mirrors
- cloth: `folds(direction, across, along, seed)`, `pull(centre, axis, n, radius, seed)` for folds that run to a button or armpit, `seam(paths)` with a groove and stitches, `onto(surface, 'front', points)` lays a line on a surface
- hair and brows: `strokes(list)`: tapered strands along curves, thousands are fine
- skin: `lines` for creases, `specks` for freckles and sun spots (not `noise`, which makes crosses), `fbm` for blotches
- `within(centre, radius, f)` skips work far away. Make every function return early when it is far from the surface: baking speed is your patience.

**Layers and paint.** A part is a list of layers (shirt + buttons). The nearest layer wins and paints. Paint is not a colour: a part names up to four `slots` of the palette; `o.b o.c o.d` are the shares of the 2nd to 4th, the 1st gets the rest. `o.shade` 1 = plain, less = dirt, more = faded. `o.gloss` 0..1. Given to you: `o.edge` (sharp edge here: wear) and `o.deep` (groove: dirt). This is why one shirt can have every colour. `worn()` in `clothes.ts` ages any cloth.

**Light mesh.** It is simplified from `hull` if given, else from the sculpture. Give a hull without buttons, stitches, strands and small folds, and let the picture carry them. `tris: [near, mid, far]`. `focus` says where triangles matter (eyelids 3, hidden chest 0.3). Never give the hull two thin sheets with air between: they get torn apart; make it solid (see the collar). `depth` is how far (cm) the baker looks for the sculpture from the hull.

**Flattening.** `charts` say how the surface is unrolled: `around(point on the axis, radius, where it is cut open)` for tubes, `flat(direction)` for the rest, `sixWays()` last to catch leftovers, each with `where` and `scale` (texels relative to the part; less for what is hidden or behind). The report says `n triangles in m pieces, x% too small`: more than about 100 pieces or 2% means a wrong chart, usually a cut in a visible place. `texel` = texels per cm: face 15, hair 11, clothes 6-7.

**Movement.** `bind` returns `[bone a, bone b, share of b]`. Use the functions of `body.ts`: everybody must use the same or clothes tear apart. A jump in the weights is a rip in the cloth.

**Clothes over clothes.** `under: { waistcoat: sdf }` drops triangles of this part that are entirely inside that shape while it is worn, and tucks the rim in. Test against a shape a little smaller than the garment. `lift` (cm) pushes an outer garment outwards on the coarse meshes, where two layers would cut through each other (waistcoat 0.3, belt and sash 0.8). `near` = other things that throw shade. `keep` cuts away what nobody can see; the inside of cloth is drawn as a dark lining by itself, so garments need **no** inner side.

**Both sides alike**: `mirror: true`, sculpt only +X (hands, sleeves, boots).

**Faces.** `morphs: [smile, worry]` move points for the two expressions. The mouth is sculpted slightly open and is shut by `shut` of the joints (`wardrobe.ts`); lids close by turning `blink`. A new head must keep the eyes at the same place (`EYE`), or needs its own joints. `headHull` has no nostrils: they are paint.

**Hair** needs `grain` (the way the strands run), slot 1 = `hair`, and `under: { headscarf: ... }` like `hair.ts`. The head hides its scalp under `hair.short`; add new hair to `under` of `head.ts` too.

## Heads (set `heads`)
**A face is a row of numbers** in `FACES` of `faces.ts`: jaw, chin, nose, brow bone, cheekbones, lids, lips, ears, and `age`, `laugh`, `frown`, `stubble`, `freckles`, `spots`, `rosy`... 0 = the mate (`head.b`). Only the right half is sculpted (`half: true`); the halves meet exactly at x = 0, and `skew` in `looks.ts` makes them differ again in the game. To add a face: a line in `FACES`, a line in `FACE_LIST` (at the **end**: saves store the number), bake, pack. All faces share eyes, teeth, neck and chest (`eye.b`, `teeth.b`, `bust`), and the mouth is always in reach of the same jaw.

**Four movements** (`morphs`): smile, worry, strain (teeth shown, nose and eyes screwed up), puffed cheeks. Uniforms: `uFace` = smile, worry, lid, strain; `uFace2` = puff, smile to one side, brows to one side, shadow of the beard. Where skin is pushed together its folds get deeper by themselves (`vIn.w`). `expression()` in `character.ts` decides, `mien` glides. `character.startle()` makes big eyes, `say(seconds)` talks, `hurt()` grimaces.

**What is worn on a head fits every head.** Hair, beards, hats and trinkets are made on `head.b`. Each head stores how it differs (`fit`), and `assemble.ts` moves everything with a `.` in its name that hangs on a bone of the face (not `teeth`, `bust`, `eye`) along with it. So: sculpt on `skinOf('head.b')`, and look at it on the cook (round), the captain (narrow) and the bruiser (wide).

**Hair is a list of locks** (`Lock` in `locks.ts`): a line, a width, a strip. `cut({...})` in `hairs.ts` plants roots `gap` cm apart and lets them `grow`: `flow` = where they want to go, `lift` = height over the skin along the way, `free` = height over the floor below which they just hang. Three layers: 0 closes the head and is all that is left far away, 1 is the haircut, 2 (thin strands) is only for close up. Nothing is see-through. Roots carry the movement of the face, so beards follow the jaw. Baking a hairstyle takes a second. Budget near by: hair 2000-3500 triangles, beard 400-3600 (the two long ones), then thinned with `SPARE` and `BROAD`. Short hair needs few locks: the scalp is painted, and the skin under a beard is darkened in the shader (`shadow`).

**Hats** sit on `band()`, the same line for all. `HATTED` says what disappears under each: hair above the rim, and the skull (3 cm higher).

**Scars and tattoos** are drawings on small flat sheets (`ink.*`), held against the head in the shader: `SCAR_INK` and `TATTOO_INK` in `wardrobe.ts` say where (metres from between the eyes) and how large. At most two at a time. Level 0 leaves them out.

## Adding an option, step by step
1. Write the part in `tools/sculpt/parts/`, register it in `PARTS` and on a page of a set in `SETS`.
2. `look` until the clay is right from all sides, then `look --low --wire`, then `bake`, `pack`.
3. In `recipe()` add its name to `parts` for the right option and give its slots a colour (`dyes`), then take the option out of the line that returns null. **Everything `recipe()` returns null for is drawn by the older model**, so the game is complete at every step: outfits 0 2 3 5 6, hats 2-6 and beards are still old.
4. Studio pictures, then the game at levels 0-3.

Names: `kind.variant` in lower case (`head.b`, `hair.long`, `beard.full`), plain words for clothes (`coat`, `apron`). Variety comes cheaply from `FACES` in `wardrobe.ts` (jaw, chin, nose, hook, brow, cheek) before you need a new head.

## People on land
Every trader and neighbour is one line in `src/render/people/folk.ts`: face, hair, beard, hat, skin, clothes, colours, build, mood, what they hold and what they do all day. `folkRecipe(name)` turns the line into a recipe. In the list of clothes `a|b` means "the first of these that exists" and `a?` "only if it exists", so a person can already ask for a garment that is still to be sculpted. A name with a number (`Granny Petrel#1`) is a cousin for the next harbour: same trade and taste, other face, hair, skin and colours.

| to change | go to |
|---|---|
| who somebody is | a line of `P` in `people/folk.ts`; the name of a trader must be the one in `world/world.ts` |
| what they do | `people/habits.ts`: one function per habit, same rules as `moves.ts`. Seated ones get the height of the seat as `wheel` |
| what they hold | `people/props.ts`, with a grip in `items.ts` (`two: true` = between both hands) |
| where they are, whom they talk to, when they greet | `src/render/folk.ts`: `spots()` reads the plan of the village (`world/village.ts`) |
| aprons, cowls, shawls, hats, tools of the trades | `tools/sculpt/parts/folk.ts`, set `folk` |

To add a neighbour: a line in `P`, the name at the end of `NEIGHBOURS`, a place at the end of `spots()`. Traders walk up to their counter here, not in `world.ts`. A conversation is a `Talk`: one speaks (`say()` moves mouth and hands), the others look at the speaker. `Character.regard` is what somebody looks at: `null` whoever comes by, `false` the work, or a place.

## Drifters
`src/render/drifter.ts` has the recipes of the five kinds, `haunt.ts` their moves, `people/wreck.ts` how they fall apart, `tools/sculpt/parts/drift.ts` and `driftwear.ts` the wood and what hangs on it (set `drifter`; helpers for grain, cracks and knots in `tools/sculpt/wood.ts`). Three things are theirs alone, all in the `DRIFT` branch of the shader in `skin.ts`:
- **The lantern** is a light: `ember.uHeart` is its colour and strength, and wood near it is lit from inside. Gaps between the ribs are real, and small holes in cloth and wood are cut out where the paint is darkest, so the light comes through.
- **Cracks**: `ember.uWreck.z` is how beaten they are, 0..1. The worse, the wider they open along the grain, and the light shows in them.
- **Falling apart**: with `uWreck.x` on, every bone is a piece of its own (`PIECE`), flies, lands and crumbles into embers (`uWreck.y`). Nothing new is made for it: same mesh, same draw call.

## Pages and budgets
- A page is 1024 x 1024 texels and costs about 7 MB of graphics memory at level 2, 2 MB at level 1. Limit for everybody together: 40 MB, so **at most 5 pages**; the sailor uses 2, both 87-89% full. `pack` fails above about 88% and lists the biggest parts. For new parts start a new set with its own page.
- All `.bin` files together: under 4 MB. The sailor is 1 MB for 2 pages and 14 parts.
- A dressed person: 12 000 triangles up to 6 m, 4 000 up to 25 m, 1 200 beyond. Everybody is **one** draw call (plus one for the shadow, one for what they hold).
- Level 0 draws the middle mesh up close with light per corner and only the paint page.
- New parts for a look mean a new mesh; about 5-15 ms on a desktop, made once and shared by everyone with the same look.

## Looking at it
`studio.mjs` has sheets for every check (`sheets.mjs`): `close three eyes nose mood skins` (face), `noon sunset night storm dusk lamp` (light), `body busts fits legs hands`, `moves gaps swim` (cloth in motion), `mid far tier0 stand`. Be a harsh judge: name the three worst things, fix them, look again. After every change in `skin.ts` run `node tools/sculpt/studio/shaders.mjs`: it compiles the shaders of everybody at every level in a few seconds (a person whose shader fails is simply not there). `village.scenes.mjs` and `haunt.scenes.mjs` are viewpoints for `tests/shots.mjs`: the corners of the villages, and the five drifters whole and falling apart. What usually goes wrong:

| you see | because |
|---|---|
| smears, dripping stitches | bad chart: seen from a slant, or cut open where it shows |
| black or white shards between two garments | the upper one is too close, or `under` is too generous: shrink it, add `lift` |
| a web under a raised arm, a rip at the elbow | jump in `bind`, or not using `armBind` |
| sky-coloured spots at the hairline | the scalp is hidden too close to the edge of the hair |
| a hard edge in the colour on a round cheek | the light mesh is more than `depth` from the sculpture there: more `focus`, or `depth`. The bake looks further by itself, up to 2.6 × `depth` |
| a plait looks like a twisted rag | rings were left out (`bends` in `locks.ts` drops those on a straight line): give its locks `whole: true` |
| a lock stabs through a hat | its roots are dropped by `under`, its end is not: lower `stab` of the hair (cm) |
| dark triangles | corners in a hole: make the hull calmer, or `focus` there |
| bluish shine in a crease | `o.gloss` too high: wet-looking holes mirror the sky |
| torn edges | a detail thinner than two `cell`s |
| dark patches on a collar or cuff | its two sides have crossed on the light mesh: drop the unseen one with `keep` |
| square holes | an early `return` in the sculpture that forgets a shape further out (`if (far from the shirt) return` cut off the collar), or distances that grow too fast |

Talking: `character.say(seconds)` moves the mouth. Surprise: `character.startle()` for one, `view.startle(x, z, metres)` for everybody near an explosion, a find or the kraken; lightning and long falls do it by themselves. Smile and brows follow the action (`expression()` in `character.ts`), on top of `mood` in the recipe.
