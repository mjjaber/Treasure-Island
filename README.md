# Treasure Island

Home of **Saltlight**, a co-op pirate adventure that runs in a browser, on phones first.

Crew a ship with up to three friends, sail between islands, ride out storms with waves as tall as houses, dig up treasure, dive on wrecks and coral gardens, hold on to a dolphin's fin, fight sharks, raiders and the kraken, go fishing, and sell the haul in a haven. There is no server, no account and nothing to install. The world, names and art are original: the sea, islands, ships, textures and sounds are made by the code when the game starts, and the people are sculpted by code in `tools/sculpt` and baked beforehand. The game starts after about 1.3 MB; the people follow while you play, about 6.5 MB in all, and after the first visit everything but the recorded songs is kept on the device.

## Put it online

1. Merge this branch into `main`.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`, or open **Actions → Publish to GitHub Pages → Run workflow**.

The game appears at `https://<your-name>.github.io/<repository>/`. Every later push to `main` tests and republishes it. GitHub Pages on a private repository needs a paid plan; a public repository is free.

## Play

Take a contract from a trader, raise the anchor, let out the sails, follow the red mark on the compass, and bring the loot home to the harbourmaster.

| | Phone | Keyboard |
| --- | --- | --- |
| Walk, swim, steer | Left thumb | `W A S D` |
| Look | Right thumb | Mouse |
| Use the tool in your hand | Big round button | Left click |
| Interact | Yellow button | `E` |
| Change tool | Satchel | `1` to `8`, wheel, `Q` |
| Jump, swim up, swim down | Arrow buttons | `Space`, `C` |
| Put down what you carry; under water, send it up on an air bag | Button above the yellow one | `R` |
| Sprint | Push the thumb all the way forward | `Shift` |
| On a dolphin: find treasure, let go | Seek, Let go | `R`, `E` |
| Creel: the fish you caught | In the pause menu | `B` |
| Chart, contract, call out, crew | Top buttons | `M`, `Tab`, `T`, `P` |
| Change view | View, at the wheel | `V` |

Gamepads work too. On a phone, use *Add to Home Screen* to play full screen and offline.

**Play with friends:** tap *Play with friends* and share the link. You are the host; whoever taps the link is in your crew. There is no code to type. The game runs on the host's device, so the host should keep it on screen. Phones connect to each other directly; on strict networks the game switches to an encrypted relay by itself. Finding each other uses the free public PeerJS service and, for the relay, free public MQTT brokers.

## What is in it

- Two ships, the cutter and the brigantine: sails, wind, anchor, wheel, cannons (climb in and fire yourself ashore), holes to patch and water to bail
- Twenty islands and one that is hidden: three havens with traders and a tavern, two forts, jungles, atolls, a volcano and sandbars
- Villages under upturned hulls, with shops, market carts, a tavern, hens, a cat, parrots on the notice board, and lanterns strung over the square at night
- A sea made from a real wave spectrum: calm in harbours, and up to seventy feet from trough to crest in the worst storms, with sea legs to match
- Coral gardens full of fish, with whales, rays, turtles and glowing jellyfish
- Dolphins that let you hold their fin and will take you to treasure if you ask
- The Reefborn, four people of the sea with their own homes, who talk, trade, sing, and want things
- Chests that open: sell them shut for a sure price, or lift the lid for gold, gems, supplies, something to wear, and now and then poison dust or the drowned owners
- A crew for hire in every tavern: a gunner for each cannon, a carpenter who patches and bails, a rigger, a cook and a purser. They are paid once, can be trained, and go with you to the next ship
- Fittings for the ship (plating, sails, guns, hold), the brigantine, outfits and parrots to buy, and a Captain's ledger with seven ranks that always names the next thing to save for
- Jonah Marrow, a co-captain with one eye and too many stories: ask him on the pier, and he steers her to the contract, to your marker or home while you fight. Take the wheel and he steps aside at once, to man a gun, patch the leaks or keep a lookout. Nobody has to hire him
- Treasure on the sea floor: giant clams with pearls, buried chests, and three guarded hoards
- Fishing with a rod, rare fish, cook's orders, and a stove on board
- An atlas that fills up as you find each island's places and secrets
- The main story, *The Map With No Edge*: a map torn in seven, seven pieces in seven different adventures, and the biggest treasure there is
- Two tales with chapters, told by the tavern keepers: *The Ninth Lamp*, a voyage through a storm to a lighthouse that is on no chart, and *Soup for a Kraken*, in which somebody finally brings it lunch
- Three companies to work for: treasure maps and riddles, bounties, and dives, and on every board three jobs with a grin: a lantern race, strange creatures to clear out, and a goose called Gerald
- A great white whale to hunt with cannon and harpoon, or to spare
- Seven strange foes, among them snapping chests, hat-stealing birds, a walking cairn and a sea serpent, besides the drowned and their captains
- Swordplay with several cuts, blocking and parrying, and legendary weapons to find
- Birds that ride on your shoulder, from a parrot to a phoenix
- Ten cloaks that move like cloth, some of them glowing, and twelve dyes for every outfit
- A sky that changes: northern lights, comets, odd moons, and fireworks over the harbours on feast nights and whenever you win something
- Nineteen pirate songs by other musicians, free to use and streamed when wanted ([credits](public/music/CREDITS.txt)), and a small orchestra in the code with a piece for every moment, which also plays without a network
- Wrecks and sunken ruins to dive, sharks, the kraken, a giant shark, skeleton crews, raider ships, storms, fog and night
- Cutlass, pistol, scattergun, shovel, spyglass, squeezebox, fishing rod and powder kegs
- Looks for your pirate and your ship, reputation with each company, all saved in the browser
- A logbook that keeps the voyage: if the phone closes the page, the title screen offers the way back, with the ship, the loot, the tale and the crew as you left them

## Work on it

```sh
npm install
npm run dev        # play it locally
npm test           # builds, then runs everything: rules, a full voyage by a bot, crews of two and three, every quality level, phone layouts, a lost connection, and playing offline
npm run test:sim   # only the rules and what is saved, in a few seconds
npm run bench      # frame rate with no graphics card (add: -- width height slowdown)
npm run build      # the finished site, in dist/
```

The browser tests need Playwright with Chromium: `npm install -g playwright && npx playwright install chromium`.

| Folder | What it holds |
| --- | --- |
| `src/sim` | The rules. Runs on the host and has no graphics in it |
| `src/world` | Islands, waves, ships, contracts |
| `src/render` | Everything you see, and the governor that keeps the frame rate up |
| `src/player` | The first-person pirate |
| `src/net` | Connections between players |
| `src/ui`, `src/core` | Screens, sound, input and saving |

The picture adjusts itself to hold 60 frames per second: it lowers the resolution first, then detail. Add `?tier=0` to `?tier=3` to the address to start at a given quality level, or pick one in Settings.
