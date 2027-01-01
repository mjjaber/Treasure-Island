# How Saltlight is drawn

Notes for anyone changing the look of the game. Everything you see is made in code: no image or model files.

## The mood
Warm, painterly, generous. Rounded chunky shapes with crisp silhouettes, saturated but natural colour, big soft light, lots of small movement (leaves, grass, cloth, fish, birds, water). It should feel relaxing to just stand still and look. Never grey, never noisy, never "programmer art": no bare icosahedrons, no flat untextured boxes, no naked cylinders. All designs, names and text are original.

## Quality levels (`quality.ts`)
| | who | look |
|---|---|---|
| 0 Lowest | no graphics card | light per corner, no textures or shadows, very few triangles |
| 1 Low | weak phones, office PCs | everything, at low resolution, small shadow map, `density` 0.5 |
| 2 Medium | most phones (iPhones, good Androids) | the reference look |
| 3 High | gaming PCs, newest phones | more of everything, further away |

Design for level 2. Check 0 (must still look tidy and run without a GPU), 1 and 3.
The phone budget for the whole frame at level 2 is about 260 draw calls and 700k triangles *including* the shadow pass, at 50 fps or better. Use instancing, merge static things, hide what is far or behind.
Level 0 must stay under about 130k triangles and must not gain expensive per-pixel work.
JavaScript per frame for one module: under 0.5 ms on a desktop. Animate in vertex shaders, not by rewriting matrices of hundreds of things.
Changing level makes up to a hundred shaders and the surface textures: `ahead.ts` prepares them a few at a time while the present level goes on being drawn, and the governor changes over when they are there. It finds every material made with `makeMat` or `rawMat`. Use those, and make a material once at the start rather than when its thing first appears.

## Building blocks
- `geo.ts` **`GB`**: builds vertex-coloured meshes. `color(hex, a)`, `mat('wood')` picks the surface texture, `box/cyl/ball/lathe/tube/quad/tri`, `push/pop`, `grad` for baked darkening, `build({ smooth: 50 })` rounds the shading over edges flatter than 50 degrees (use it for anything organic or round). `color` alpha means: light it gives off (base, rig, tentacle), or how much it sways (sway).
- `surf.ts`: 16 tiling surface textures in one array (`S`: plain sand grass rock cliff dirt wood bark thatch plaster stone cloth coral metal leaf tile). Texture brightness is multiplied with the vertex colour; the same file sets how often each repeats and how shiny it is.
- `materials.ts` **`makeMat(kind, opts)`**: lit material with light, sun shadows, haze, water absorption, caustics and textures, in both looks. Hooks: `vhead/vert/wvert` (move things), `fhead/frag` (change `alb n gloss ao trans em`), `cut` (discard pixels, for leaf cards; also used for shadows), `gloss`, `trans`. Set `mesh.castShadow = true` to cast sun shadows; the matching shadow shader is made for you from the same hooks.
- `rawMat(params)`: for shaders that do not light a surface (sky, glow, water). Start with `LIGHT_GLSL`, write linear light, end with `gl_FragColor = vec4(outc(colour), a)`. `#ifdef HI` = level 1 and up, `SOFT` = 2 and up. Values above 1 glow.
- `G`: shared uniforms. `uFogP = (haze density, cloud shadow strength, under water?, seconds)`, `uWind = (x, strength, z)`, `uNight`, `uCloud` (cloud drift; the clouds and their shadows on the ground must use the same), `uMap` (height map of the sea: metres = value*32-24, for xz/2800+0.5), `uNoise` (R cell lines, G soft noise, BA its normal), `uWave*` and `uSea` for the swell.
- Colours in shaders are linear light. Vertex and instance colours: vertex colours are squared in the shader, instance colours are not (give them linear values).
- Islands: `flora.ts` (models of every plant, rock and loose thing, in a detailed and a simple version), `leafart.ts` (the painted leaf atlas and ground cover), `florashade.ts` (their shaders: wind, gusts, fading between levels), `grass.ts`, `ground.ts` (what the ground is made of at each corner), `terrain.ts`, `ambience.ts` (petals, volcano smoke), `props.ts` (chooses what is drawn; trees on the horizon are pictures taken from the models at boot). What grows where is decided in `populate()` in `world/world.ts`; the trunks and stones that block the way are listed there in `block()` and must be kept in step with the models.
- `ctx.ts`: a scenery module has `group`, `setTier(tier, T)` and `update(ctx)`.
- `post.ts`: shadow map, HDR, glow, sun rays, grading.

## Villages, forts and the animals in them
- `world/village.ts` decides what stands where (`planHaven`, `planFort` fill `island.decor` and add what is solid); `render/town/` builds it. `town.ts` makes each place when somebody comes near, a few milliseconds per frame, in layers (`shell furn fine pave cloth water trim`) that disappear one after another with distance. `mesher.ts` is the builder: `to(layer)`, `mat()`, `color()`, `box/tube/lathe/grid/ball`, `lamp()` for glows, `hearth()` for fires. Jobs are generators: `yield` whenever a few hundred triangles are done.
- `island.built(x, z)` says where there is floor or paving. Grass asks it; anything else that grows should too.
- `render/life/`: gulls, pelicans, parrots, crabs, lizards, hens and the cat, all built with `rig.ts`; `heard.ts` and the animals themselves make the sounds. Sounds that never stop (fire, fountain, the murmur of the tavern) are entries in `island.noises`.

## Ships
- `render/ship/` builds both kinds from `shipspec.ts`. `yard.ts` is the order of work: small steps, a light version first and the rich one (drawn within 50 m) when there is time. `cut` in the plan says which pieces can be left out from where the camera is.
- `forge.ts` **`Forge`** is the builder. Besides colour and texture it writes `rim` (where on its face a point lies, so that paint wears off at edges) and `kin` (paint slot, number of the piece, its form, number of the repair).
- Wear is one shader, `WEAR` in `mats.ts`, chosen by the surface texture: timber, metal, cloth and rope, bone and clay, lamp glass. `DECK` and `HULL` add footpaths, powder burns, rust that runs down, patches, weed and barnacles. Put age there before you add triangles. Level 0 gets its old tones from `WEAR_VERT`, without any per-pixel work.
- `g.color(hex, 0.02).mat('cloth')` is a body of many turns of rope (see `coil` in `kit.ts`). `form: 3` is a sack, or a puddle when the surface is plain.
- Every ship has a number. `luck.ts` turns it into `uSeed` for the shaders and `y.seed` / `y.roll` for the builders: which planks are odd, which repairs it has, what stands in its corners. The same number looks the same to everybody in the crew. `steps` there says what the trophies show.
- Nothing may stand on a walkway, before a station, or in the view from the wheel and along the guns. What a person could walk into needs a solid in `shipspec.ts`.
- Limits up close with everything on board: 85k triangles for the cutter, 105k for the brig; the light version 18k and 22k.

## Tales
A tale is a chain of chapters that the whole crew lives through together. Each has four files: the words and places (`world/tales.ts`, `world/soup.ts`), the host's rules (`sim/`), the pirate's side with goals, buttons, menu and news (`player/`), and what it puts into the world (`render/tale.ts`, `render/soup.ts`). The host keeps where the crew has got to in `env.tale` as `name:chapter:...`, so somebody who joins late sees the right page. Only one tale is told at a time; `save.tale` remembers the last chapter reached, and 99 once it is done.

## Looking at your work
```
npx vite build --outDir /some/dir        # or plain `npx vite build` into dist/
node tests/shots.mjs /out/dir beach,reef --tier 2 --dist /some/dir     # pictures of fixed places
node tests/shots.mjs /out/dir mine --scenes my.mjs --size 844x390      # your own viewpoints, see the top of the file
```
There is no GPU here, so pictures take a few seconds each. Look at every picture at full size and be a harsh judge: would a player say "wow"? Look close up (1-3 m), at mid range and far away.
`npx tsc --noEmit -p .` must be clean. `node tests/run.mjs sim` checks the rules; `npm test` runs everything.
