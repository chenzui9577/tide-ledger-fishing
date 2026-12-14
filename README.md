# Tide Ledger — 6 fishing grounds, 4 dayparts, living tides, 32 species, 18 tackle upgrades, a shop, a logbook, 12 feats, harbour orders, derby mode, and released fish who remember you

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/chenzui9577/tide-ledger-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/chenzui9577/tide-ledger-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

You keep the harbour ledger, and the harbour keeps you. Fish **6 grounds** —
Dawnmere Pond, Reedfen Marsh, Gullharbour Pier, Emberflow River, Kelpfall
Cove and the Moonlit Deep — across **4 dayparts** and 4 weathers, chasing
**32 species** for the codex. Sell your creel, fill three harbour orders a
day, and spend the coins on **18 tackle upgrades** in the shop.

**The hook:** every fish you release gets a name, grows while it is free, and
may come back to the same ground — bigger, worth more, and fighting like it
remembers your hands. Because it does. ★

## How to play

- **Cast:** hold `SPACE` or press-and-hold the water to charge, release to
  throw. Short casts land in the shallows (surface fish), long casts in the
  deep (bottom fish); the dashed arc shows the landing zone.
- **Read the bite:** nibbles dip the bobber gently — striking then scares the
  fish. When it plunges with a **!**, strike at once.
- **Fight:** hold to reel, watch the line-tension bar. When the fish gathers
  itself and surges, let go and let it run, or the line snaps.
- **Keep or release:** kept fish fill the creel for the shop and orders;
  released fish are named, grow overnight, and return bolder.
- **Progress:** XP ranks unlock new grounds; dawn and dusk bite hardest,
  rain stirs the shallows, fog brings the rare ones close. Sleep to close
  the day and read what it was worth in the ledger.
- **Keys:** `SPACE` cast / strike / reel · `1–6` ledger tabs · `M` mute ·
  `H` help. Progress saves in the browser.

## What's inside

- **6 fishing grounds**, each with its own painted scene, species pool and
  rank gate; **4 dayparts** (dawn/day/dusk/night) with changing light, sun
  and moon, lighthouse beam and lit harbour windows; **4 weathers**; and a
  **living tide** (flood/high/ebb/low on a six-hour cycle) that moves fish
  inshore, brings deep species close at high water, and stills the harbour
  at low tide.
- **32 species** with rarity, size ranges, favoured bait, depth zone, active
  hours and procedural art (shape, pattern, colours) — tracked in a codex
  with counts, personal bests and hints for the undiscovered.
- **18 tackle upgrades** (5 rods, 4 lines, 5 baits, 4 boat/ledger perks)
  that change cast reach, fight control, tension cap, bite rate and luck.
- **Harbour orders** from the inn, the smokehouse, the captain, the
  lighthouse keeper and the harbour cat, paying above market price.
- **Harbour Derby mode**: ten casts, scored on rarity, size and perfect
  hooks, with a coin purse and a personal-best board; plus perfect-strike
  timing, landing streaks that raise market value, and a visible fish shadow
  circling your bait as the bite approaches.
- **12 feats**, a day/night clock, a creel economy, synthesized sound
  (cast, plips, bite ding, reel clicks, splashes, coins) and water ambience
  — no audio or image files, everything is drawn and sounded in code.

## Run it

Static files, no build step, no network: open `game/index.html` in a desktop
browser, or serve it:

```sh
node serve.ts        # http://localhost:8080
```

Hand-in program (copies `game/` + `screenshots/` and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/index.html` — page, ledger styling, HUD and tabs
- `game/src/data.js` — every countable thing: grounds, dayparts, 32 species,
  18 upgrades, 12 feats, orders, weathers
- `game/src/state.js` — the persistent ledger: save/load, economy, codex,
  orders, feats, and the released fish who remember you
- `game/src/fishing.js` — cast → wait → read the bite → tension-duel fight
- `game/src/art.js` — procedural painting: six grounds, sky, water, angler,
  and all 32 fish
- `game/src/ui.js` — top bar, six ledger tabs, catch card, day summary
- `game/src/audio.js` — WebAudio synth sound and ambience
- `game/src/shots.js` — deterministic staging for the entry screenshots
- `game/src/main.js` — boot, input, day clock, consequences
- `main.ts` / `serve.ts` — hand-in program and local server
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed. Built for the make.fun best-fishing-game competition:
https://make.fun/bounty/best-fishing-game-20261213-1200
