# Mayor Madness: Roadmap to 0.0.1

Version **0.0.1 is the first full release.** Everything before it is a development build, tagged `0.0.1-dev.N` where N is the milestone number. Electron and Steam start after 0.0.1.

## Where we are

| | |
|---|---|
| **Current milestone** | M6 Management layer: finished on 2026-12-07. M7 waits for the owner's permission. |
| **Status** | M6 is finished, and its acceptance check passed in the running game (review sheet `docs/art/review/m6-check.png`). All nine items are done: the interface's look as a game (question 63; review sheet `docs/art/review/m6-interface.png`), the stockpile of materials with room and the sale of surplus, the first production chain (Lumber Camp, Sawmill, Workshop, General Store) with the City Ledger (review sheet `docs/art/review/m6-chain.png`), power with brownouts (review sheet `docs/art/review/m6-power.png`), the citizens' needs with Beauty from nature (review sheet `docs/art/review/m6-needs.png`), happiness with the evolution of homes (review sheet `docs/art/review/m6-happiness.png`), synergies with a cap on their total and the plate beside the ghost that says what a spot would yield (review sheet `docs/art/review/m6-preview.png`), the five overlays (review sheet `docs/art/review/m6-overlays.png`), and ranks 2 → 4: fifteen new buildings with their art, Borough with three new needs, and buildings that stand by the water (review sheet `docs/art/review/m6-buildings.png`). M5 is finished and the owner kept its art (question 62). |
| **Open with the owner** | Question 63, when the interface gets its look; question 64, when the City Ledger opens; question 65, the first needs; question 66, how homes evolve; question 67, the new synergies and the plate beside the ghost; question 68, the overlays; question 69, the buildings of ranks 2 to 4, Borough's needs and the shore. All seven defaults are applied. Whether the interface now looks like a fun game, which the owner asked for at the start of M6, is for the owner to judge. |
| **Next action** | Wait for the owner. M7 (breakdowns, trouble and minigames) needs its own permission. |

Permission is given milestone by milestone. M7 does not start until the owner says so.

## How to use this file

- Work milestones in order. Each ends with something playable on a Vercel preview and a short entry in `CHANGELOG.md`.
- Tick a box when the item is done **and** its acceptance check passes.
- Sizes are relative effort: S, M, L, XL. They are not time estimates.
- If a decision changes, record it in `docs/DECISIONS.md` and adjust the affected items here.

## Overview

| # | Milestone | Size | Result |
|---|---|---|---|
| M0 | Planning | M | This plan, approved |
| M1 | Skeleton and art toolkit | M | Project builds and deploys; all prototype art ported and verified |
| M2 | World and renderer | XL | An infinite landscape you can fly over at any zoom, with a 100,000-building stress city at 60 fps |
| M3 | Building and saving | L | Place, move and remove buildings and roads on owned land; it persists |
| M4 | First playable loop | L | Hamlet to Village: homes, farms, shops, coins, bubbles, costs, HUD, idle income |
| M5 | Life | L | Citizens, traffic, smoke, animation, sky; the city feels alive |
| M6 | Management layer | L | Materials, power, needs, two-sided happiness, evolution, synergy, overlays |
| M7 | Breakdowns, trouble and minigames | L | Twelve minigames, Overclock, the City Watch, small troubles, Damaged and repair |
| M8 | Progression | XL | Ranks, upgrades, Mayor levels, the Master Plan, first full balance pass |
| M9 | Citizens' wants, events and disasters | XL | Requests, council, policies, good and bad events, disasters, dilemmas, weather, achievements, album |
| M10 | Content waves | XL | The full building and decoration lists, landmarks, biomes |
| M11 | Onboarding and title | L | Dindelflute, the tutorial, the handbook, the title screen, settings |
| M12 | Audio | M | Sound effects, music, ambience |
| M13 | Scale tools and late game | L | Brushes, blueprints, drones, Madness content, the Prestige "COMING SOON" panel, photo mode |
| M14 | Polish and release | L | Balance, performance, accessibility, QA, **0.0.1** |

Art is drawn throughout, in the milestone that first needs it (see the "Art" line in each milestone). M10 is the big content push, not the first time new art appears.

---

## M0. Planning

- [x] Read the art bible and the reference code; render the reference sprites
- [x] Game design document, content bible, economy, skill tree, tutorial, interface, architecture, art pipeline, decision log
- [x] `CLAUDE.md`, `AGENTS.md`, `ROADMAP.md`, `CHANGELOG.md`, `README.md`
- [x] `USER_QUESTIONS.md` with recommended defaults
- [x] Owner answers the questions (2, 3, 4 and 5 answered; defaults accepted for the rest)
- [x] Documents updated with the answers; decisions marked Accepted
- [x] Owner answers the follow-up questions 5a and 53 to 57 (defaults accepted)
- [x] **Owner gives permission to start coding** (M1, on 2026-12-06)

## M1. Skeleton and art toolkit

Goal: a project that builds, tests and deploys, with the prototype's art running in it unchanged.

- [x] Vite, TypeScript strict, Biome, Vitest, Playwright; npm scripts for dev, build, test, lint, typecheck
- [x] GitHub Actions workflow: typecheck, lint, test, build, and the browser tests
- [x] Vercel configuration (`vercel.json`)
- [x] First preview deployment (the owner connected the repository on 2026-12-06; Vercel reports the build of the M1 commit as successful)
- [x] Port `Pix`, palette, random and colour helpers to `src/core` and `src/art`
- [x] Port every building helper and every prototype sprite; sprite registry with stable ids (224 sprites and 4 glows)
- [x] `tools/sheet.html`, `tools/shot.js`, `tools/export-png.js` working against the TypeScript art
- [x] Snapshot test: ported sprites are pixel-identical to `docs/art/art-reference.js`
- [x] Sprite hash test for future changes
- [x] A bare page that shows the in-game sprite sheet
- [x] Self-hosted Jersey 10; UI frames, buttons and bars generated and shown on a test page

Acceptance: `npm run build` and `npm test` pass in CI; the preview URL shows the sprite sheet, identical to `docs/art/reference-sheet.png`.

State of the acceptance check: met. Build and tests pass in CI, the site is deployed on Vercel, and "identical to `docs/art/reference-sheet.png`" is proven by a browser test against the production build, pixel for pixel.

## M2. World and renderer

Goal: prove the hardest technical promise first.

- [x] WebGL2 context, shader and buffer utilities, atlas packer (colour, night, shadow)
- [x] Camera: integer zoom levels, snapped origin, pan, zoom toward the cursor, keyboard and mouse
- [x] Infinite seeded terrain: height field, water classes, sand, grass tones, forests, rivers and lakes
- [x] Ground chunk painter in a worker, texture cache with a memory limit
- [x] Nature objects from the terrain (trees, bushes, rocks) with jitter and variants
- [x] Instanced sprite batches per region with depth-buffer sorting
- [x] Shadow pass composited once; water sparkle; cloud shadows; gulls
- [x] Day and night grade; night light layer; stepped glows; street lamps
- [x] Shader-driven frame animation and placement pop-in
- [x] Stress city generator and a performance scene with an automated frame-time check
- [x] Far zoom: half-size sprite generation in two candidate styles, region impostors, traffic dots
- [x] Debug overlay: frame time, draw calls, instances, chunks
- [x] **Decision gate:** show the owner far-zoom renders in both styles and close zoom by day and night; lock the far-zoom look. *Renders shown on 2026-12-06 (question 59); the owner chose the bold look the same day.*

Acceptance: 100,000 synthetic buildings; 60 fps at 2× zoom and at 1/8 zoom on the reference machine; pixel-perfect at every integer zoom (screenshots compared with the reference look).

How the acceptance stands:

- **100,000 buildings: met.** Generated in about 2 seconds; the renderer's cost per frame does not depend on the size of the city (0.2 ms of main-thread time at 2×, 0.5 ms at 1/8, 7 to 51 draw calls).
- **Pixel-perfect: met and tested.** A browser test compares the GPU's picture with a plain painter's algorithm, texel by texel, at 2×, 1×, 1/2 and 1/4, and checks that every whole zoom is the same scene enlarged by whole pixels.
- **60 fps on the reference machine: not yet confirmed.** The development machine has no graphics card, so the frame rate itself could not be measured here. Everything the game controls is far inside the budget, and the test enforces 60 fps whenever it runs on a machine with a GPU. The owner's look at the debug panel settles it.

Not in M2, on purpose: touch pinch-zoom (with the input work of M3), particles and moving agents (M5), biomes (M10), recovery from a lost graphics context and a fallback without workers (M14).

## M3. Building and saving

- [x] World data: land plots, the condition field of the entity table, nature changes as a per-chunk diff (chunks, tile arrays and the basic entity table exist since M2)
- [x] Placement rules, ghost with validity, pixel-accurate picking, selection brackets
- [x] Roads and paths with auto-tiling, drag to paint, lamp posts
- [x] Bulldoze, move, undo
- [x] Land ownership: starting area, plot purchase, land overlay
- [x] Save and load: format v1 (a mayor's career holding a list of cities; one city in 0.0.1), IndexedDB, compression in a worker, autosave, three slots, export and import, rolling backups
- [x] Migration framework with its first test
- [x] Temporary build bar
- [x] Touch input: one finger pans, two fingers zoom in whole steps

Acceptance: build a small town, reload the page, everything is where it was; export, wipe and import restores it.

## M4. First playable loop

- [x] Simulation core: fixed tick, scheduler, seeded random streams, modifier system
- [x] Coins as `Decimal`; number formatting; cost curves; refunds
- [x] Homes and population; rent
- [x] Farm fields with growth stages and harvest; Food
- [x] Shops with the customer bonus
- [x] Bonus bubbles with a per-screen cap; coins flying to the counter; floating numbers
- [x] HUD v1: coins, income, population, rank bar; build bar v1 with mini icons, prices, counts
- [x] Selection card with the multiplier breakdown
- [x] First type upgrades and count milestones
- [x] City Rank 1 → 2 with a celebration
- [x] Idle income (1% of active income, starting after 2 hours away, counted for up to 7 days) and the "Welcome back" panel
- [x] Temporary title screen (Continue, New City)
- [x] Art: Lemonade Stand, Bakery, General Store, Well, Dirt Track, first 30 decorations

Acceptance: a new player reaches Village in about 10 minutes without instructions, and wants to keep going.

Checked on 2026-12-07 with scripted players on the real simulation: 4.5 to 8 minutes to Village, after every income was halved (decision 56). Whether it makes a person want to keep going is for the owner to judge.

## M5. Life

- [x] Road graph for agents
- [x] Citizens: spawn by local population, walk pavements, enter and leave buildings, budgets
- [x] Vehicles: lanes, junction turns, spacing, headlights at night
- [x] Particles: chimney smoke, dust, sparks, coins, confetti
- [x] Animated buildings wired up (fountain, turbine, flag, crops)
- [x] Clicking a citizen shows a name and a thought
- [x] Blimp crossing (not clickable yet), boats on water
- [x] Performance settings: automatic scaling of agents and particles
- Art: citizen extras (hats, children, workers) ✔, bus, van, truck ✔ (in traffic, 2026-12-07); boats and blimp ✔ (drawn with the item above)

Acceptance: leave the game alone for two minutes and it is pleasant to watch at zoom 1, 3 and 1/4.

Checked on 2026-12-07 in the built game, in a town of 1,500 buildings with the clock running and the automatic performance setting on: two minutes each at zoom 3 by day and at night, at zoom 1 and at zoom 1/4. People and vehicles of every kind came and went the whole time, nobody stood still for more than about three seconds, boats sailed and the blimp crossed in every run, the detail stayed at 100%, and there were no errors. Of the people the formula of decision 57 asks for, about half are out at a time at zoom 3 and three quarters at zoom 1, because many trips leave the area around the screen; the first view shows the same, so the streets do not fill up after a city opens. The check found one fault, now fixed: a place seen for the first time had put its people beyond the edge of the screen. Whether it is pleasant to watch is for the owner to judge (`docs/art/review/m5-life.png`).

## M6. Management layer

- [x] The interface's look as a game (question 63): icons for every number, tab, tool and panel; the top bar with the city's banner and rank badge; a build bar of big picture cards with prices; panel buttons with badges; the development panels out of the way
- [x] Materials, recipes, stockpile, storage, auto-sale of surplus
- [x] Production chain to Planks and Goods; City Ledger panel
- [x] Power supply and demand; brownouts when power is short
- [x] Aura grids; coverage needs; supply needs (a Food shortage hurts); Beauty
- [x] Two-sided home happiness (needs raise it, trouble lowers it); city happiness factor from ×0.6 to ×2; evolution of homes
- [x] Synergy system with caps; ghost preview of the placement's yield
- [x] Overlays: needs, synergy, beauty, power, productivity
- [x] Ranks 2 → 4
- Art: Lumber Camp ✔, Quarry ✔, Sawmill ✔, miniatures of the Townhouse, Apartments and Glass Tower ✔, Fishing Hut ✔, Windmill ✔, Brickworks ✔, Park ✔, Playground ✔, School ✔, Clinic ✔, Bus Stop ✔, Water Tower ✔, Hamster Wheel Station ✔, Water Wheel ✔, Solar Farm ✔, Warehouse ✔, Trading Post ✔

Acceptance: every amber line in the Ledger tells the player what to build; placing a school visibly changes the homes around it.

Checked on 2026-12-07 in the running game (`docs/art/review/m6-check.png`). In a Borough where every chain and the power are short, the Ledger has five amber lines and each names the building to put up: a Wind Turbine for Power, a Lumber Camp for Wood, a Quarry for Stone, and a Lumber Camp for Planks and Goods, whose Wood is short. A School placed from the build bar among fifteen cottages, with the Needs overlay on Education: the plate beside its ghost says it would bring Education to 9 homes, the click raises a book over each of them, the status line says "9 homes nearby have Education now.", the overlay's count goes from 0 to 9 homes with Education, and their cards tick it. The check found two faults, now fixed: the open Ledger covered two of the overlay buttons (an overlay and a panel are no longer open together, decision 86), and the rising books were too small to see beside the houses.

## M7. Breakdowns, trouble and minigames

Goal: things go wrong, and putting them right is fun.

- [ ] Breakdown scheduler with caps and auto-resolve; broken looks and dark smoke
- [ ] Minigame window framework (pixel canvas, input, result)
- [ ] Ten repair minigames
- [ ] Overclock effect and visuals; rewards
- [ ] Repair Depot; golden breakdowns
- [ ] Risk: per-chunk counts of unprotected buildings from the aura grids; the five gauges (Fire, Crime, Illness, Traffic, Unrest)
- [ ] City Watch panel and badge; Risk overlay; "jump to the next trouble"
- [ ] Small troubles: fire, crime wave, flu, traffic jam, burst pipe, pests; pacing, caps and self-resolving
- [ ] The Damaged condition; repair by click, "Repair all", crews in range, and by waiting
- [ ] Emergency minigames: "Douse It" and "Patch It"
- [ ] Guards: no trouble while away, during the tutorial, inside a minigame or just after loading
- [ ] A test for each of the ten fair-trouble rules
- Art: minigame scenes, the `damaged(p)` transform, fire, smoke and scaffolding overlays, Repair Depot, Fire Station, Police Station

Acceptance: each minigame is understood without text and finished in under 8 seconds by a first-time player. A test city with no civic cover at all still grows under Normal trouble; a well-covered one sees few troubles.

## M8. Progression

- [ ] All twelve ranks with requirements, rewards and celebrations; Town Hall looks
- [ ] Upgrades shop with generated tiers and unique upgrades
- [ ] Mayor XP, levels, points; Mayor's Momentum
- [ ] Master Plan: data, layout function, canvas interface, search, respec
- [ ] First 200 nodes; all keystone rules implemented
- [ ] Basic line and area brushes (needed to playtest the later ranks; the full tool set comes in M13)
- [ ] Balance simulator (with trouble and idle time in its player profiles); first full pass against the pacing table
- [ ] Statistics screen
- Art: skill-node icons, rank banners, City Hall and Capitol looks

Acceptance: the simulator's time-to-rank is within 25% of the targets up to Metropolis; a hand-played first two hours feel right.

## M9. Citizens' wants, events and disasters

- [ ] Dialogue box and portrait system
- [ ] Requests: templates, generator, board, tracker, rewards
- [ ] City Council: hiring, levels, automations (including crew dispatch)
- [ ] Policies and slots
- [ ] Good events: clickable blimp, festival, market day, visitors, meteor shower and the rest of the list
- [ ] Bad luck cards
- [ ] Disaster framework: forecast, warning banner, impact, recovery, one at a time with a calm period, relief payment, Rebuild Boom
- [ ] The ten disasters, unlocked by rank
- [ ] Mayor's Dilemmas: the card system and the first 20 cards; strikes (which are settled through a dilemma)
- [ ] Trouble level per city: Calm, Normal, Mayhem
- [ ] Weather with visuals and small bonuses
- [ ] Achievements and the City Album
- Art: council portraits, request characters, festival props, weather and disaster effects (storm, lightning, flood water, tornado, meteor, giant pigeon), Weather Station, Pumping Station, Insurance Office, Emergency HQ, achievement icons

Acceptance: fifteen minutes of play always includes at least one request, one event and one reason to open the council or the City Watch. A disaster handled well ends roughly even; a disaster ignored costs only a few minutes of income; playtesters describe trouble as exciting, not as frustrating.

## M10. Content waves

Each wave: draw the family, review sheet for the user, definitions, strings, balance.

- [ ] Wave A: remaining shops
- [ ] Wave B: remaining industry and the chain to Steel, Glass and Tech
- [ ] Wave C: remaining civic and transit
- [ ] Wave D: remaining power
- [ ] Wave E: home tiers 5 and 6 and the special homes
- [ ] Wave F: decorations to 250+
- [ ] Wave G: landmarks with staged construction and their animations
- [ ] Wave H: road and path types, bridges, boardwalk
- [ ] Wave I: desert and snow biomes with their sets
- [ ] Remaining skill nodes (to about 350), upgrades (to about 400), requests, dilemma cards (to about 40), achievements

Acceptance: `docs/CONTENT.md` is fully ticked; every sprite has passed the art checklist and has a review sheet.

## M11. Onboarding and title

- [ ] Dindelflute portrait with expressions and world sprite
- [ ] Tutorial step engine, spotlight and arrow
- [ ] The opening sequence and every unlock lesson (including the scripted first fire and first storm); To-Do list; hints
- [ ] Mayor's Handbook
- [ ] Title screen: showcase city, camera path, logo, menu, Dindelflute, loading bar
- [ ] Settings screen complete; save slots screen; credits
- [ ] Final text pass for voice and humour

Acceptance: someone who has never seen the game reaches Town using only what the game tells them.

## M12. Audio

- [ ] Sound engine and effect synthesiser; about 60 effects
- [ ] Music: main theme and day and night variations
- [ ] Ambience that follows zoom and time of day
- [ ] Volume settings; mute in background

## M13. Scale tools and late game

- [ ] Brushes completed: area evolve and upgrade, cost preview
- [ ] Blueprints: capture, library, stamp, cost preview
- [ ] Construction Drones
- [ ] Prestige panel: "COMING SOON" teaser, progress bar toward Prestige Level 1, progress stored in the save
- [ ] Proof that the save and the content registry accept a second city and a second theme (a test with dummy data), so the Prestige update will not break saves
- [ ] Madness ring of the Master Plan; Stardust; Madness Levels
- [ ] Photo mode with whole-city export
- [ ] Terraforming tool: fill water, dig ponds (late game)
- [ ] Sandbox mode: a separate save with unlimited coins, everything unlocked and no trouble (if time allows)

Acceptance: a 20,000-building city can be extended by 1,000 buildings in under a minute of input.

## M14. Polish and release

- [ ] Second and third balance passes with all three player profiles; a first playthrough reaches Absolute Madness in 30 to 35 hours of play
- [ ] Trouble tuning at Calm, Normal and Mayhem against the fair-trouble rules
- [ ] Performance pass on the reference machine and a weak one; memory check with a huge city
- [ ] Accessibility pass
- [ ] Save migration tests from every dev build still in use
- [ ] Browser check: Chrome, Edge, Firefox, Safari
- [ ] Error handling: a crash never loses a save; the renderer recovers from a lost graphics context; a main-thread fallback if workers cannot start
- [ ] Bug bash from a full playthrough
- [ ] Release notes; `CHANGELOG.md`; tag `v0.0.1`; production deployment

---

## After 0.0.1

In rough order, to be confirmed with the owner at release:

1. Electron and Steam (achievements, cloud saves, Steam Deck).
2. **The Prestige update:** Prestige Level 1 unlocks a second city in a new theme (Steampunk, Medieval, Wild West and Cyberpunk are the candidates), with its own full set of buildings and decorations. The first city stays. Further levels add further themes.
3. Seasons, more biomes and landmarks, more disasters, more languages, key rebinding and controller support, mod support.
