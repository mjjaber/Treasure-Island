# Treasure Island

Home of **Saltlight**, a co-op pirate adventure that runs in a browser, on phones first.

Crew a ship with up to three friends, sail between islands, dig up treasure, dive on wrecks, fight sharks, raiders and the kraken, and sell the haul in a haven. There is no server, no account and nothing to install. The world, names, art and music are original; every model, texture and sound is made by the code when the game starts, so the whole download is about 400 KB.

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
| Put down what you carry | Button above the yellow one | `R` |
| Chart, contract, call out, crew | Top buttons | `M`, `Tab`, `T`, `P` |
| Change view | View, at the wheel | `V` |

Gamepads work too. On a phone, use *Add to Home Screen* to play full screen and offline.

**Play with friends:** tap *Invite friends* and send the link, show the QR code, or read out the six-letter code. The game runs on the host's device, so the host should keep it on screen. Phones connect to each other directly; on strict networks the game switches to an encrypted relay by itself. Finding each other uses the free public PeerJS service and, for the relay, free public MQTT brokers.

## What is in it

- Two ships, the cutter and the brigantine: sails, wind, anchor, wheel, cannons, holes to patch and water to bail
- Twenty islands: three havens with traders and a tavern, two forts, jungles, atolls, a volcano and sandbars
- Three companies to work for: treasure maps and riddles, bounties, and dives
- Wrecks and sunken ruins to dive, sharks, the kraken, a giant shark, skeleton crews, raider ships, storms, fog and night
- Cutlass, pistol, scattergun, shovel, spyglass, squeezebox, fishing rod and powder kegs
- Looks for your pirate and your ship, reputation with each company, and a logbook, saved in the browser

## Work on it

```sh
npm install
npm run dev        # play it locally
npm test           # builds, then runs everything: rules, a full voyage by a bot, a crew of three, phone layouts
npm run test:sim   # only the rules, in about a second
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
