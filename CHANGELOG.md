# Changelog

All notable changes to Mayor Madness are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Version **0.0.1** will be the first full release. Development builds before it are tagged `0.0.1-dev.N`, where N is the roadmap milestone.

Entries are written for players and for the project owner: what changed and why it matters, not which files moved.

## [Unreleased]

### Added

- The project plan: game design document, content bible, economy model, skill tree design, onboarding script, interface design, technical architecture, art pipeline and decision log (all under `docs/`).
- `ROADMAP.md` with fifteen milestones leading to 0.0.1.
- `USER_QUESTIONS.md`: the open questions, each with a recommended default.
- `AGENTS.md` and `CLAUDE.md`: working rules for AI coding agents.
- The art bible and the prototype's art code, stored unchanged under `docs/art/`, with a rendered reference sheet.

Milestone M1, "Skeleton and art toolkit" (2026-12-06), the first code:

- **The project builds.** A TypeScript and Vite project with linting, unit tests, browser tests, a GitHub Actions check on every push, and the configuration for Vercel.
- **All of the prototype's art now lives in the game's code.** The pixel toolkit, the palette, every helper and every sprite: 224 sprites and 4 light glows, each with a permanent id such as `home.cottage.v2` or `civic.town-hall`.
- **Proof that nothing changed on the way.** A test runs the original art code beside the new code and compares every sprite, shadow, night light and glow pixel by pixel. A second test does the same for the finished sprite sheet in a real browser and compares it with `docs/art/reference-sheet.png`. From now on a stored fingerprint per sprite makes any accidental change to a sprite fail the tests.
- **A development page** (what the Vercel preview will show until the game exists): the prototype's sprite sheet, every sprite by id with a day and night switch and three zoom steps, and the interface kit: panels, the gold panel, five button styles with pressed states, progress bars, the Jersey 10 pixel font and the interface colours. Everything on it is drawn by code; the page loads no image files and nothing from other servers.
- **Art tools**: `npm run sheet` renders a contact sheet of any sprites, by day or by night; `tools/shot.js` takes screenshots of any page or part of a page; `npm run export:png` writes every sprite as a PNG with a manifest.
- Review sheets of this milestone are in `docs/art/review/` (all sprites by day and by night, and the interface kit).
- One new small question for the owner: 58 in `USER_QUESTIONS.md`, about the grey used for disabled buttons. Answered the same day: the grey stays.
- The owner connected the repository to Vercel; the M1 build is deployed.
- The owner gave permission to start milestone M2 (world and renderer). `AGENTS.md` now says "IN DEVELOPMENT, milestone M2".

Milestone M2, "World and renderer" (2026-12-06):

- **An endless world.** The land is generated from a seed and has no edge: meadows, forests of pine and broadleaf trees, rivers that wander into lakes and seas, beaches. Around the town centre the ground is always dry; the prototype's bay and pond are where they were.
- **The world view is now what the page shows.** Drag to move, wheel or + and - to zoom, WASD or the arrow keys to fly. Fourteen zoom steps from 16× down to 1/16. The sprite sheets of M1 moved to `?view=art` (there is a link in the corner).
- **A new renderer on the graphics card**, built so that a pixel of the art is always a whole number of screen pixels: one layer of shadows, correct overlap of everything that stands, water sparkle, drifting cloud shadows, gulls, street lamps, a day that turns to dusk and night, lit windows and soft glows, animated flags, rotors and fountains, and the little pop when something is placed.
- **Far zoom.** From 1/2 outwards the city is shown with small versions of every sprite, generated from the full-size art in the same palette. From 1/4 outwards each part of the map is drawn once into a picture and reused, with moving traffic dots by day and headlights and lit windows by night. That is what lets the whole city fit on one screen.
- **A test city of 100,000 buildings** behind the "Stress city" button. It is built in about two seconds. With it, a frame keeps the main thread busy for 0.2 to 1 ms and needs 7 to 51 draw calls at any zoom; the cost depends on the size of the screen, not of the city.
- **Temporary tools** to try things out: place a road, a cottage, a tower or a turbine, bulldoze, stop the clock at noon, dusk or night, switch between the two far-zoom looks. They are test controls, not the game's interface.
- **A debug panel** with frame rate, worst frame, main-thread time, draw calls, sprites, chunks, regions and worker jobs.
- **Proof of pixel exactness.** A browser test builds the same town a second time with the simplest possible drawing method and compares it with the graphics card's picture, pixel by pixel, at 2×, 1×, 1/2 and 1/4. Another checks that every whole zoom is the same picture enlarged.
- New tools: `npm run perf` (the 100,000-building measurement), `npm run review:world` (review sheets of the world view), `tools/terrain-map.js` (a map of the generated land), `tools/lod-sheet.js` (the small sprites side by side).
- Review sheets of this milestone are in `docs/art/review/`: both far-zoom looks by day, enlarged and by night, and close zoom by day, dusk and night.
- **One new question for the owner: 59**, the far-zoom look (bold or clean), with a recommendation.
- Not confirmed yet: 60 frames per second on real hardware. The machines this was built and tested on have no graphics card, so the frame rate could only be measured with a software renderer. The debug panel shows it on any machine.

After M2 (2026-12-06):

- **The far-zoom look is decided.** The owner chose the bold look (question 59): one step out, every building keeps its dark outline, like a tiny icon of itself. The switch between the two looks is gone, and the review tools render only this look.
- **The mouse wheel no longer skips zoom steps.** One notch is now exactly one step, whatever the browser and the mouse report. Before, a notch could count as two or three steps and jumped right over 2×, the zoom between 1× and 3× that the owner asked for, which is the zoom for managing the city. A touchpad swipe or a pinch moves a few steps at a comfortable pace.
- **Scaled displays.** On a display set to 125% or 150%, the game now opens at the zoom closest to the art bible's two pixels per art pixel, and a browser that misreports the size of the canvas can no longer stretch the picture.
- The owner gave permission to start milestone M3 (building and saving). `AGENTS.md` now says "IN DEVELOPMENT, milestone M3".

Milestone M3, "Building and saving" (2026-12-06):

- **A city of your own.** A new city starts with its Town Hall and 3 by 3 plots of land around it (48 by 48 tiles), and gets a generated name such as "Fernfield". The Town Hall can be moved but never demolished.
- **A temporary build bar** at the bottom of the screen: roads, every building and the tools. The real build bar, with icons, prices and counts, comes with coins in M4.
- **Every click is shown before it happens.** A see-through ghost of the building, green tiles where it fits and red where it does not. A status line above the bar says what the tool does, and why a click did nothing.
- **Roads, and a new gravel path.** Click for one tile or drag a line with one bend. They join up by themselves, and roads bring their street lamps. The gravel path is new art; question 60 asks the owner whether it stays as it is.
- **Bulldoze, move, undo.** The bulldozer clears the top thing on a tile, or everything in a box you drag (trees only where nothing is built). Move picks a building up and puts it down somewhere else. Ctrl+Z or the Undo button takes back the last 100 actions.
- **Land.** You build on your own land. The Land tool shows the plots for sale in gold; until coins exist, buying one is free. While you build, land you do not own is dimmed and the edge of yours is drawn.
- **Selecting** a building puts pulsing brackets round it and offers Next look, Move and Demolish. Picking is exact to the pixel, so a tall tower is selected where you see it.
- **Keyboard:** B bulldoze, V move, R next look, Esc cancel, Delete demolish, Ctrl+Z undo, F3 the debug panel.
- **Touch**, at a basic level: tap to build, tap twice for a road, one finger pans, two fingers zoom one whole step at a time.
- The debug panel folds away behind a small "Debug" button. "Build 100,000" now opens a test city of its own, so the stress test never ends up in a real city.
- A day now lasts 12 minutes, as the game design says (it was 4 minutes for testing in M2).
- **Your city is saved.** It saves itself every 30 seconds, when you switch to another tab and when the page closes, and the next visit opens it where you left it, seen from the same place. Saving packs the city in the background, so even a large one never makes a frame stutter.
- **Three save slots**, each keeping its last three saves: if the newest one ever cannot be read, the one before it is loaded and the game says so.
- **The Saves panel**, opened with the Saves button under the city's name: play another slot, start a new city, export a slot to a `.mayor` file, import one, delete a slot, or save now. Anything that would replace or delete a city asks once more. The city panel shows when the city was last saved.
- **Saves will keep working.** Every save carries a version number, and loading brings an older save up to date step by step. A sample save of this first version is stored with the tests, so any later change that could not read it fails them.
- **One tab saves.** If the game is open in a second tab, that tab shows the city but does not save, and says so: two tabs would otherwise overwrite each other's city every 30 seconds.
- A test city is never saved. "Build 100,000" saves your city first, and Play in the Saves panel brings you back to it. Pages opened with a seed or a stress city in the address never touch the saves.
- **The acceptance check of M3 is a browser test** that runs on every push: build a small town with the build bar, reload, everything is where it was and seen from the same place; export, delete and import, and the town is back. Other tests refuse a file that is not a save, and check that a second tab does not save.
- M3 is finished. M4 waits for the owner's permission; `AGENTS.md` now says "WAITING FOR THE OWNER".

After M3 (2026-12-06):

- The owner confirmed the 2× zoom step and that the frame rate is fine on a real machine, even in the 100,000-building test city, and took the recommended default for every open question: the gravel path stays as it is (question 60).
- The owner gave permission to start milestone M4 (first playable loop). `AGENTS.md` now says "IN DEVELOPMENT, milestone M4".

Milestone M4, "First playable loop" (2026-12-07):

- **Coins.** Everything now costs coins and a new city starts with 60. A building's price grows by 7% with each one of its type, and the bulldozer gives back exactly what the last one cost, so building and removing again never loses anything. Roads and paths have a flat price per tile; moving is free. Undo puts the coins back too. Coins are stored as very large numbers, so a city can earn without limit.
- **Numbers that stay readable.** 1,234 becomes 1.23K, then M, B, T and on to Dc; beyond that the game writes 1.23e36.
- **The city earns.** Homes pay rent for every citizen, a quarter more beside a road. Market Stalls earn more with homes in reach and twice as much while the city has Food. Farm fields make that Food. Every tenth of a second the city adds it all up, without ever going through its buildings one by one, so a city of any size costs the same.
- **Bonuses that multiply.** Ten, 25, 50 and more of one type double that type; type upgrades double it again; every City Rank doubles everything.
- **Crops grow.** A field shows its crop: wheat, pumpkins or lavender. It grows through four stages in a minute and starts again, drawn by the graphics card, so a thousand fields cost nothing. A ripe field can be harvested by hand for a second helping.
- **Saves of the last version still load.** The save format is now version 2; a version 1 town comes back with 60 coins and its fields planted at their own times. The stored version 1 sample save is tested for this.
- **The HUD.** The temporary build bar of M3 is gone. A top bar shows the city's name and rank, the coins with the income per second, the citizens and, once the city has fields or stalls, its Food. Hovering a number says what it means. Under it sits the next City Rank: what it still needs, a segmented progress bar, what it will open, and a gold "Become a Village!" button once the city is ready. Claiming the rank doubles everything the city earns.
- **The build bar.** Tabs for Roads, Homes, Shops and Farms, with more as ranks open them. Each item is a slot with its miniature, its price and how many the city has. Prices are rounded up, so a price you can see is one you can pay, and they turn red when the coins are not there yet. Hovering a slot says what the building does with the city's bonuses as they are now, and when its next ×2 comes. Bulldoze, Move, Land (from Village) and Undo sit at the end of the tabs.
- **The selection card.** A click on a building opens a card beside it: what it earns, and where that number comes from, layer by layer: its base, every building of its type (upgrades, milestones, the next ×2), this spot (road, beauty, customers), Food for a stall, and the city's rank. Buttons for the next look, Move, and Demolish with the coins it gives back. The Town Hall's card has no Demolish button.
- **Harvest with a click.** Clicking a ripe field harvests it on the spot; the status line says how much Food it gave.
- The Land tool's hint says what the next plot costs.
- Crops are drawn at exactly the stage the economy counts, even at the very edge of a stage: planting times are now whole milliseconds, like the graphics card's clock.
- **Bonus bubbles.** While you play, a coin bubble comes over a building on screen every seven seconds, at most four at a time. A click pops it for 30 seconds of that building's income; one left alone pays a quarter of that by itself after 30 seconds. The coins fly in an arc to the counter, which counts them as they land, and the amount floats up from the bubble in the pixel font. Over a bubble the pointer becomes a hand, whatever tool is in it.
- **Wheat bubbles** mark the ripe fields on screen. A click on one harvests the field, and the Food floats up in green.
- **Count milestones are celebrated.** The building that makes 10, 25, 50 and so on of its type shows a ×2 and a ring of sparkles, and the status line says what doubled.
- **The upgrades panel.** An Upgrades button comes at the bottom right with the first upgrade on offer, with a badge counting the ones the city can pay for; U opens it too. Nine upgrades so far, three each for the Cottage, the Market Stall and the Farm Field, each doubling its type for good, with names such as Window Boxes, Scarecrows and Haggling Lessons.
- **A new rank is celebrated.** Claiming it glides the camera to the Town Hall, fireworks go up over it, confetti falls over the screen and a gold banner under the top bar says what the rank brings. The banner goes by itself after 12 seconds, or with "Hooray!".
- **A slot shines** for a moment when the city can first afford its item.
- One panel at a time: the upgrades panel and the save panel close each other, and Escape closes the one that is open.
- **Welcome back.** A city keeps earning while nobody plays it, but very little: 1% of what it earns in play, from the third hour away, for seven days at most. When you come back, a panel under the top bar says how long you were away and what the city earned meanwhile, with a word from Dindelflute, the old mayor, and the coins rain into the counter. It counts a closed game, a tab left in the background and a computer that went to sleep alike. Nothing else happens while you are away.
- **A title screen**, temporary until the real one in M11: the game's name in gold pixel letters over your city, which sways gently behind it. Continue plays the city you left, and says its name, rank and time played. New City starts a city in the next empty save slot; when all three hold a city, it asks which one makes way, and then asks once more. Nothing is played or saved while the title is up, so a new city is kept only once you start it.
- **Saves of the last version still load.** The save format is now version 3: each city keeps when it was last played. An older save counts the time away from when it was written. A version 2 sample save now sits beside the version 1 one in the tests.
- A browser test plays the return: a city is built and saved, the page reloads, the clock moves on five hours, and the welcome pays three hours at 1%. Another fills all three slots and replaces one from the title screen.
- **Four new buildings, drawn new in the style of the art bible.** The Lemonade Stand, a small shop for the very first minutes; the Bakery, which like the Market Stall earns twice as much while the city has Food, and the General Store, both from Village; and the Well, from the start. The Bakery and the Store have lit windows at night, the stand a little lantern.
- **The Fountain** can be built from Village, priced for the road to Town, which asks for one.
- **Beauty.** The Well, the Fountain and every decoration give Beauty to the buildings within three tiles. Beauty raises what they earn, by up to half as much again; each point adds a little less than the one before, so a few decorations near a building do most of the work. A building's card says how much its spot gets from Beauty.
- **Decorations: 20 kinds in 34 looks.** Garden trees, pines, bushes, flower beds, rocks, mushrooms, planters, topiary, benches, a picnic table, a bird bath, a sundial, a statue of a pigeon, a duck pond, a post box, a flag pole that flies the Town Hall's flag, hay bales, a scarecrow, a beehive and a hay cart. They have small flat prices; eleven are there from the start and nine come with Village.
- **The Decor tab** sorts them into Garden, Park, Street and Farm, with All first.
- **The Dirt Track**, a road for one coin a tile from the start. It joins roads and gravel paths, and a home beside it earns a tenth more (a road gives a quarter).
- **Every item in the build bar has its miniature**, the gravel path and all the new items included.
- **R keeps the look you choose.** While building, R steps to the next look, and everything placed after it keeps that look until you pick another item. Without R each new building gets a look at random, as before.
- The next City Rank names the buildings it opens and counts its decorations: "Opens Bakery, General Store, Fountain, 9 new decorations, …".
- Review sheets of the new art are in `docs/art/review/`: the four buildings by day and by night, every decoration, and the Dirt Track joining roads and paths. A browser test checks the Decor tab, a look chosen with R, and Beauty on a home's card.
- **Half the income, for a first rank in about ten minutes.** Every building now earns half what it did: a Cottage 0.08 coins a second instead of 0.16, a Market Stall 0.4 instead of 0.8, the Town Hall's tax 0.1. Prices stay. Scripted players on the real game reached Village in 2.5 to 5 minutes before; they take 4.5 to 8 now, so a first-timer should arrive in about ten. On the way there the next purchase is never more than about a minute away.
- M4 is finished. M5 waits for the owner's permission; `AGENTS.md` now says "WAITING FOR THE OWNER".

After M4 (2026-12-07):

- The owner kept the art of M4 as it is (question 61) and gave permission to start milestone M5 (life). `AGENTS.md` now says "IN DEVELOPMENT, milestone M5".

Milestone M5, "Life" (2026-12-07):

- **Ways for people and cars.** Citizens and cars will move on a road graph that reads the roads, tracks and paths the player lays: people walk on the pavements of roads, in the ruts of dirt tracks and down the middle of paths, step from a path onto the road it meets, and go in and out of buildings at their front door. Cars keep to their lane, on asphalt only. In a hamlet without roads, people stroll across open grass between the houses instead.
- **Citizens.** People come out of the front doors of homes, walk along the pavements of the roads, the ruts of dirt tracks and the middle of paths, and go into shops, the workshop, the Town Hall and other homes. Now and then someone stops for a moment. How many are out depends on how many people live around the part of the city on screen: a hamlet has a few, a big city a crowd. In a hamlet without roads they stroll across the grass from house to house. They live only near the camera, at zoom 1/2 and closer, and change nothing in the city; further out the traffic dots stay.
- **Traffic.** Cars drive on asphalt roads in the right-hand lane, turn at junctions, keep their distance from the car in front, wait a moment when a junction is busy, and have headlights at night. They pull out of homes on a road and drive in from beyond the edge of the screen. Cars wanted per city block follow the population too, and never more than one for every ten tiles of road.
- **Smoke and dust.** Cottages, townhouses and the bakery let a small puff of smoke out of the chimney every second or so; the workshop's tall chimney sends up a thick plume that bends to the right as it rises. A building that is put up throws a puff of tan dust along its front as it pops into place. The dark smoke and sparks of a damaged building are drawn already and wait for trouble (M7). The coins and confetti of the particle list came with M4. All of it is worked out from the clock for the chimneys on screen, so it costs nothing elsewhere in the city.
- **Animated buildings checked in the game:** the fountain's water, the Town Hall's flag, the turbine's rotor and crops that grow through their four stages.
- Review sheet `docs/art/review/m5-particles.png`, and a new tool page, `tools/particles.html`, that draws every kind of particle enlarged.
- **Talk to a citizen.** Click someone walking by and they stop, and a thought bubble over their head gives their name (Barnaby Crumpet, Hattie Honeycutt and so on) and what is on their mind. More often than not it is a hint at what their part of town is short of, with what would put it right: a road or a path to their door, a road instead of a path (houses on a road pay more rent), a flower bed or a tree near home, a shop within reach, or farms when the market stalls run out of Food. A hint only ever asks for something the city can already build. Otherwise they say where they are going (each shop, the workshop and the Town Hall have their own lines, homes are either home or a visit) or what they make of the time of day or the town. Clicking the same person again brings another thought. Escape, or a click anywhere else, lets them walk on. Near the top of the screen the bubble hangs below them instead. The pointer turns into a hand over a citizen.
- Review sheet `docs/art/review/m5-thought.png`: the bubble by day, by night, under the top bar and at zoom 1, and its two puffs close up. The puffs are new interface art, drawn in the panel's colours.
- **Boats on the water.** Rowing boats with a citizen at the oars, sailing boats in four colours, fishing boats with a net and a mast light, and on wide water a cargo ship stacked with containers. They come out wherever there is water near the camera, at every zoom: one or two on the bay by the town, eight or nine on a lake that fills the screen, a dozen or more on the open sea, never more than forty. Twice the water does not bring twice the boats, so big water stays calm to look at. They keep a tile or more off the shore, change course now and then, bear away from a boat ahead of them, slow down and turn round where the water ends, and leave a little foam behind them while they move. Water seen for the first time has its first boats out at once; later ones come in from beyond the edge of the screen. At night the fishing boats and the cargo ship show their lights.
- **The blimp.** Every few minutes of play a white and red blimp drifts across the screen, high over everything, its propeller turning and its shadow sliding over the city far below. At night its gondola windows are lit and its red beacon flashes. It cannot be clicked yet: from M9 it brings a gift.
- New art for both, 54 sprites: four rowing looks with two frames each, four sailing boats, two fishing boats and the cargo ship, each both ways round; foam in three sizes and three frames; the blimp both ways with three frames of propeller. Review sheet `docs/art/review/m5-boats-blimp.png`.
- **More kinds of townsfolk.** About one person in eight is now a child, shorter than the grown-ups, some with bunches; about one in five wears a hat: a straw sun hat with a coloured band, a flat cap or a knitted bobble hat. Someone who sets out for the workshop goes in overalls, with a hard hat or bare-headed. A click finds a child or someone in a tall hat by the whole of them, and the thought bubble sits over the hat.
- **Buses, vans and lorries.** A white delivery van drives to the shops and a lorry, with a white or wooden box, to the workshop; the bus sets out from the Town Hall on a round of the town, stops by the homes now and then, and comes back to it. Each comes only where such a building has its door on a road, and only to a small share of the traffic, so a village still has only cars and a busy town gets one of each or more. Where roads lead beyond the edge of the screen they drive in from there; in a town seen whole they pull out of a shop, the workshop or the Town Hall. Every vehicle keeps the room its length needs from the one in front, lorries and buses are a little slower than cars, and all of them have headlights at night. A vehicle that finds nowhere to go once out of sight now drives on out of town instead of circling.
- New art for them, 93 sprites: nine adults in hats, six children and four workers with three frames each; three buses, three vans and three lorries, each from both sides, the front and behind. Review sheet `docs/art/review/m5-folk-fleet.png`.
- **The city's life follows the computer.** When the game runs below 50 frames a second and the people, traffic, boats and smoke are a real part of the reason (they take 15% of each frame or more), their numbers step down on their own to 70%, then 50%, then 35%, and they step back up once there is room. Nobody vanishes: people over the new number go home as their trips end, and each change waits 15 seconds for the last one to show. Where a frame is slow for another reason (a weak graphics chip, a large screen, a display that shows 30 frames a second), fewer people would not help, so the city keeps all its life. In the stress city on the development machine everything that moves takes about half a millisecond of a frame, so most computers will never see a step. The debug panel shows the level and that cost ("Detail 100% (automatic)"). The Settings screen (M11) will add fixed levels; until then `?quality=0.5` fixes one for testing.
- **Busy from the first moment.** A place seen for the first time, such as the city just opened, now has its people and cars about on screen at once. Before, nearly all of them were put just beyond the edge of the screen and walked in over the first ten seconds, so a city opened onto empty streets.
- **The milestone's check.** The game was left alone for two minutes at a time in a town of 1,500 buildings: at zoom 3 by day and at night, at zoom 1 and at zoom 1/4, with the clock running and the automatic performance setting on. People, cars, vans, lorries and buses came and went the whole time (at zoom 1, some 1,900 people and 600 vehicles in two minutes), nobody stood still for more than about three seconds, the boats sailed, the blimp came over in every run, the detail stayed at 100% and nothing went wrong. Review sheet `docs/art/review/m5-life.png`.
- M5 is finished. M6 waits for the owner's permission; `AGENTS.md` now says "WAITING FOR THE OWNER".

After M5 (2026-12-07):

- The owner kept the art and the life of M5 as they are (question 62), said that the interface still looks bare-bones and not like a fun game, and gave permission to start milestone M6 (management layer). `AGENTS.md` now says "IN DEVELOPMENT, milestone M6".
- Question 63: the interface gets its look as a game first in M6, before M6 adds its panels (the recommended default, applied).

Milestone M6, "Management layer" (2026-12-07):

- **The interface looks like a game now** (question 63). Everything is still drawn in code at boot, like the city.
  - The city has a plate at the top left: a gold medal with its City Rank, its name in gold letters on a red ribbon, and under them the goal of the next rank with a progress bar, ticks for what is done and a short "Opens ... and 3 more" (the whole list is in its tip).
  - Coins, citizens and food sit on sunk plates at the top; the coins are in the large size with a big coin.
  - Fifteen new icons drawn for the interface: a traffic cone for roads, a house, a stall, a civic building, a tree, a bulldozer, move, land, undo, restyle, hint, done, problem, saves and settings. Every tab, tool, panel and status message has one.
  - The build bar is a row of picture cards: each item stands on a small grass plinth, with its price on a plate under it and a badge with how many are built. An item the city cannot pay for yet is shown faded.
  - Tall buttons for the big choices: the Upgrades button (gold, with a red badge for how many are on offer), the claim of a new rank, "Hooray!", and "New City" or "Continue" on the title screen, which are now gold.
  - The card of a building shows its picture, its income with a coin, and buttons with icons. The upgrades panel shows a picture for each upgrade and the price on a gold button.
  - A new rank's banner has its title on a big ribbon and comes in under the city's plate, so it never covers it, even on a small screen.
  - Saves and the development panels moved to two small buttons at the top right (a disk and a gear). A city that is not being saved says so on a red plate under them.
  - Every piece of the interface casts a hard shadow to the bottom right, like the buildings, so it stands off the map.
  - Review sheet, before and after on the same city: `docs/art/review/m6-interface.png`.
- **The stockpile.** Food is now the first material of a shared stockpile that will hold Wood, Stone, Planks, Bricks and Goods as their buildings arrive.
  - Every producer and processor has a recipe: what it takes and gives each second. A processor runs as fast as its scarcest input allows; a shortage never slows a building that does not use that material. A chain fills from the bottom up in one tick.
  - From Village the stockpile has room for so much of each material (500 Food to start). What does not fit is sold by itself for half its value, and the income in the top bar includes it. A Hamlet keeps all its Food, as before; becoming a Village sells any surplus at once.
  - The Food plate in the top bar shows how full its room is with a thin line, which turns gold when it is full and selling. Its tip says how much is made and used each second, and what the surplus earns.
  - Warehouses (more room) and a Trading Post (a better price) only need their buildings, which come later in M6.
  - Save format 4. Older saves load as they were: their Food moves into the stockpile. A stored sample save of format 3 proves it.
- **The first production chain**, with new art (review sheet `docs/art/review/m6-chain.png`).
  - Two new buildings at Village. The **Lumber Camp** fells Wood: a log cabin with a sawhorse, a stump with an axe and a pile of logs. The **Sawmill** turns Wood into Planks; its saw turns in the open door.
  - A Lumber Camp fells more among trees. Each tree within 3 tiles adds about 8%, a little less for each one after the first, up to twice as much in a forest. Trees of the forest count, and so do Garden Trees and Pines from the Decor tab, so a camp in an open meadow can have a grove of its own. A felled tree counts at once (a road or a building on it, the bulldozer), and undo plants it back.
  - From Town the **Workshop** can be built. It turns Planks into Goods, and the General Store sells the Goods: its stock bonus comes with them.
- **Some buildings cost materials as well as coins.** The Bakery costs 10 Wood, the General Store 10 Planks, the Sawmill 20 Wood and the Workshop 25 Planks.
  - Each one more costs a little more. The materials grow much more slowly than the coins.
  - The price on a build-bar card shows them with their icons, in red while the stockpile is short. Trying to build without them says what is missing.
  - Demolishing gives back exactly what the last one cost, materials included. Undoing a demolition needs them back.
- **The City Ledger** opens at Village together with the stockpile. Open it with the L key, the Ledger button at the bottom right, or a click on a material in the top bar.
  - It has one line for each material the city has, makes or uses. A line shows how much is stored and how full its room is, then what is made, used and gained a second.
  - A line turns amber when the buildings that use the material want more than there is, and it says what to build. It follows the chain down: Planks that are short for want of Wood say "Short of Wood to make it: build 1 more Lumber Camp". The number of buildings it asks for comes from what one of them makes where the city has them.
  - A material that nothing in the city can make yet says at which rank its building opens.
  - A line that is fine says whether there is enough, how long the stock will last, or what the surplus sells for.
  - The button's badge counts the amber lines.
- The card of a works says what it makes a second, beside the icon of the material. A "Supplied" line shows how well each input is supplied, and a Lumber Camp's card counts its trees.
- Seven new icons: Wood, Stone, Planks, Bricks, Goods, the Ledger, and the Industry tab, which showed Food's wheat until now. There are two new build-bar miniatures too.
- Fixed: a chain that made exactly what it used counted as a hair short (a rounding error), so the Ledger would have asked for a building that was not needed.
- One new question for the owner: 64, when the City Ledger opens. The content bible had it at Borough; the default puts it at Village, with the stockpile.
- **Power** arrives at Town (review sheet `docs/art/review/m6-power.png`).
  - The **Wind Turbine** can be built from the Power tab for 600 coins. Each one supplies 10 power.
  - The Bakery and the General Store use 1 power, the Sawmill 2, the Workshop 3 and the Bank 4. While the supply covers what they want, they make twice as much; with 70% covered, 70% more. A works that makes more also takes more of what it uses.
  - A new plate in the top bar shows power supplied/wanted: white while covered, amber while short, red in a brownout. Its tip says how much more the buildings that use power make, and while it is short, how many turbines to build. A click on it opens the City Ledger, where the power has the first line.
  - With less than half covered it is a **brownout**. The city is told once when it starts and once when it is over. By night the windows of the buildings that use power flicker, each on its own clock; far out, the whole city's lights dip now and then. The buildings still make more than with no power at all, and the brownout ends by itself once there is enough.
  - A city with no power plant has no brownout: power is a bonus to grow into, so reaching Town never brings trouble before there was a chance to build a turbine. Homes will also lose a little happiness in a brownout once happiness arrives, later in M6.
  - The build bar says what a building supplies or uses, and its card has a Power line ("×2, 100% of what it wants"). A turbine's card says what it supplies and how the grid stands.
- The Ledger's hints say "Build 1 Wind Turbine" (or Lumber Camp, and so on) while the city has none, and "1 more" once it has some.
- **The citizens' needs** arrive at Village (review sheet `docs/art/review/m6-needs.png`).
  - From Village homes want Water, Leisure and Food; from Town also Power and Goods. More needs come with the School, the Clinic and the Bus Stop later in M6.
  - A **Well** brings Water to the homes within 4 tiles of it, a **Fountain** brings Leisure to the homes within 6. Both are as pretty as before.
  - A home's card has a row of its needs: a green tick when met, faded with a red badge when not, and "2 of 3 met". Each one's tip says what would bring it, such as "Water: not met. Wells within 4 tiles bring it."
  - The card of a Well or a Fountain says how many homes and citizens it reaches. The build bar says what each brings, once homes want it.
  - Citizens use Food (from Village) and Goods (from Town) from the stockpile: a cottage of four wants 0.02 Food a second. The City Ledger says how much the citizens want.
  - When the Food runs short the citizens go **hungry**: the Ledger's Food line turns amber and says what to build, and the city is told once when it starts and once when it is over. Homes will lose some happiness while hungry once happiness arrives, the next item of M6. Running out of Goods only leaves that need unmet.
  - Nobody eats while you are away, so nothing runs short while nobody plays.
  - A citizen whose home has no Water or Leisure nearby may say so when you click them.
  - Two new icons: a drop of water and a balloon for Leisure.
- **Trees and bushes are pretty.** Every tree or bush within 3 tiles of a building that earns or makes something adds a little Beauty: half a point each, at most 4 points (about +20%). A cottage at the edge of the wood earns a little more; clearing the trees is always allowed and only gives up that bonus.
- One new question for the owner: 65, the first needs (which come when, how far a Well and a Fountain reach, how much citizens eat, and Beauty from nature). The defaults are applied.
- **Happiness** arrives at Village with the needs (review sheet `docs/art/review/m6-happiness.png`).
  - Every home is happy from 0 to 100. It starts at 50, its needs met raise it toward 100, and hunger (up to 20) and a brownout (up to 10) lower it. A need the city supplies counts as far as it is supplied.
  - A home's happiness scales its rent: ×0.6 at 0, ×1 at 50, ×2 at 100. The citizens' average scales everything the city earns and makes in the same way, so a happy city earns up to twice as much and an unhappy one never less than 60%.
  - A new plate in the top bar shows the citizens' happiness with a face: it smiles from 75, frowns below 40 and is content between. Its tip says what happiness multiplies and where it comes from.
  - A home's card has a Happiness line among its multipliers, its City line says what the citizens' happiness adds, and its row of needs ends with the home's own face.
  - A Hamlet's homes want nothing yet: they stay at 50 and nothing changes there.
- **Homes evolve.** A Cottage with two of its needs met in full can become a **Townhouse** in its place, for 100 coins and 10 Wood: 12 citizens instead of 4, who each pay a little more rent. Each Townhouse after the first costs a little more.
  - Apartments (from Borough, 4 needs met) and the Glass Tower (from Big City, 6) follow the same way.
  - A home's card shows its next tier with its picture: what it gains, how many of the needs it takes are met (with a tick or an alert), and a gold Evolve button with the price, faded until it can evolve, with what is missing. A tier of a later rank says when it comes.
  - A small arrow bubble floats over up to four homes on screen that can evolve now. A click on it evolves the home.
  - The new home pops in with its dust, its new citizens rise over it as "+8" in teal sparkles, and the status line says "Townhouse! 8 more citizens moved in." Ctrl+Z takes it back.
  - Homes never go back down. Demolishing an evolved home gives back its fee and what it took to get there, so trying things out costs nothing.
  - New art: miniatures of the Townhouse, the Apartments and the Glass Tower, three faces and the arrow bubble. No existing sprite changed.
- Fixed: the pictures in a building's card and in the upgrades panel were drawn at one and a half times their size, which smudges pixels. They are at twice their size now, like every other picture in the interface.
- One new question for the owner: 66, how homes evolve (which needs count, the fee, the arrow bubbles and the faces). The defaults are applied.
- **Synergies** (review sheet `docs/art/review/m6-preview.png`). Some buildings work better near others, always as a bonus, never as a rule:
  - A **Bakery** near Farm Fields: fresh from the fields, about +20% with one field within 4 tiles and +32% with two, never quite +50%.
  - Each link of the chain near the one before it, a short haul: a **Sawmill** near Lumber Camps and a **Workshop** near Sawmills, the same amounts. A faster Sawmill also takes more Wood, as power already does.
  - A Lumber Camp near trees, as before.
  - All of a building's synergies together are at most +150%, so a tuned city does better than a messy one but never runaway better.
- **The plate beside the ghost.** While you place or move a building, a small plate beside its ghost says what it would do at that exact spot, before you click:
  - what it would earn or make there ("Earns 12 a second here");
  - each bonus the spot gives it with a green tick ("2 Farm Fields +32%", "Road +25%", "Customers +10%", "Beauty +16%"), and dimmed with an arrow the ones it could have and has not ("Beside a road: +25%", "Farm Fields within 4 tiles: up to +50%");
  - for a home from Village, its needs there with ticks and badges and how happy it would be;
  - for a Well, how many homes and citizens it would reach; for a decoration, how many buildings it would make prettier; for a Farm Field, Lumber Camp or Sawmill, how many buildings near it it would help;
  - for a building being moved, what it does where it stands now, to compare;
  - off your land or on water, why it cannot go there. On a spot that is taken it steps aside: the red ghost says enough.
  - It never takes a click: the click goes to the city.
- A building's card notes when its synergies reach their limit together.
- One new question for the owner: 67, the new synergies and the plate beside the ghost. The defaults are applied.
- **Overlays** arrive at Town (review sheet `docs/art/review/m6-overlays.png`). Five buttons at the top right, under the Saves and Settings buttons, each turn one on: the whole city goes dark and grey, and what the overlay is about lights up in colour over it.
  - **Needs:** which homes have the need (green) and which do not (grey with stripes), the buildings that bring it, and how far they reach, tinted in the need's colour with an edge. The legend chooses Water or Leisure and counts the homes with and without it.
  - **Synergy:** gold for buildings that get a bonus from their neighbours, striped grey for those that could but have nothing they like near, green for those that give one. Select a building, or take one in hand, to see its links: gold lines to what helps it, green to what it helps.
  - **Beauty:** the ground in four steps of pink, from +2% to +30% or more, from decorations and nature. The decorations keep their colours.
  - **Power:** gold for what uses power (striped while it is short), pale blue for what makes it, and how much is supplied.
  - **Productivity:** how much its spot multiplies what each building earns or makes, from striped grey (nothing) through teal to gold (×2 or more), to find the best and the weakest spots.
  - One overlay is on at a time. Its button turns gold and a legend opens beside it with a swatch for each colour and the counts. The button again, the legend's close button or Escape turns it off.
  - Anything that means "missing" is grey with stripes, so the overlays read without colour vision too. Buildings keep their own shading under the colour, by night as well as by day.
  - They hold in a city of any size: in the test city of 100,000 buildings an overlay keeps a frame's work on the main thread under 2 ms at every zoom.
  - Two new icons: linked rings for Synergy and rising bars for Productivity.
- One new question for the owner: 68, the overlays (when they come, where their buttons are and how they look). The default is applied.
- **Fifteen new buildings for Village, Town and Borough** (review sheet `docs/art/review/m6-buildings.png`), each with its picture, a miniature for the build bar and its own little animation where it has one:
  - **Village:** a **Quarry** cuts Stone, more among rocks (a rock from the Decor tab counts as well as one of the land); a **Fishing Hut** catches Food by the water; a **Park** brings Leisure and is prettier than a Fountain; a **Playground** brings Leisure cheaply, with a swing that swings.
  - **Town:** a **Windmill** makes the Farm Fields around it grow about half as much again; a **Brickworks** fires Stone into Bricks and works better near a Quarry; a **School**, a **Clinic** and a **Bus Stop** bring Education, Health and Transit; a **Hamster Wheel Station** and a **Water Wheel** make power beside the Wind Turbine.
  - **Borough:** a **Warehouse** gives every material half its room again; a **Trading Post** sells your surplus for its full value instead of half; a **Water Tower** brings Water ten tiles around; a **Solar Farm** makes the most power.
- **Borough**, the fourth rank, needs 1,000 citizens and a School. From Borough, homes want three new needs: **Education, Health and Transit**. The School, the Clinic and the Bus Stop open a rank earlier, at Town, so you can get ready: a School placed at Town already reaches the homes around it, and at Town the rank plate names Borough's new needs first (it names what a rank brings besides buildings first now, so it is never hidden behind "and 2 more").
- **By the water.** The Fishing Hut and the Water Wheel stand only with water beside them: a lake, a river or the sea. Their pictures bring their own bit of water, so they look right on any side of it. Away from the water the ghost turns red and the plate beside it says why it cannot go there.
- **Stone and Bricks in prices.** A Clinic and a Brickworks cost Stone; a Water Tower and a Solar Farm cost Bricks; a Warehouse costs Planks and Bricks.
- **A card says what a building does for its neighbours.** A Windmill's card says how much more the fields near it grow, a Quarry's that it helps the Brickworks, a Warehouse's how much room it adds. A School at Town says that homes will want Education from Borough on.
- **Placing a School shows whom it reaches.** When a building that brings a need is placed, the need's icon rises over the homes around it that have it now, and the status line says how many ("10 homes nearby have Education now."). The icons are as big as the ones in the bubbles over buildings, so they stand out beside the houses at every zoom.
- **An open panel and an overlay no longer cover each other.** Opening the Upgrades or the Ledger turns the overlay off, and turning an overlay on closes the panel: one panel at a time, as the interface's rules ask, and an overlay's legend counts as one. From Town an open panel stands to the left of the overlay buttons instead of over them.
- Three new need icons: an open book for Education, a green cross on a white sign for Health (never a red one) and a bus for Transit.
- **The art of the fifteen**, drawn in code like the rest (review sheets `docs/art/review/m6-works.png`, `m6-services.png` and `m6-plants.png` up close, and `m6-buildings.png` all together in the game). The Windmill's sails, the hamster's wheel and the Water Wheel turn, the Playground's swing swings, and the Fishing Hut and the Brickworks smoke. At night the windows light up, and so do the Clinic's cross, the kilns' mouths and the Water Tower's red light. The Bus Stop's sign is a blue plate with a white bus: the first version was too close to a real transport company's emblem.
- A new tool for the art loop: `tools/scene.js` stands chosen buildings in the world by a road, and the ones that need the shore by a lake.
- One new question for the owner: 69, the buildings of ranks 2 to 4, Borough's needs and the shore. The default is applied.
- **The milestone's check**, in the running game (review sheet `docs/art/review/m6-check.png`):
  - **Every amber line in the Ledger says what to build.** In a Borough where every chain and the power are short, the five amber lines read "Build 1 Wind Turbine.", "Build 1 Lumber Camp.", "Build 1 Quarry." and, for Planks and Goods, "Short of Wood to make it: build 1 Lumber Camp."
  - **Placing a School visibly changes the homes around it.** Placed from the build bar among fifteen cottages, with the Needs overlay on Education: the plate beside the ghost says "Education for 9 homes here", the click raises a book over each of the nine homes in its reach, the status line says "9 homes nearby have Education now.", the overlay turns those nine green (0 → 9 with, 15 → 6 without), and their cards tick Education.
  - The check found two faults, both fixed: the open Ledger covered two of the overlay buttons, and the rising books were too small to see beside the houses.
- M6 is finished. M7 waits for the owner's permission; `AGENTS.md` now says "WAITING FOR THE OWNER".

### Changed

The plan was updated on 2026-12-06 with the owner's answers to questions 2, 3, 4 and 5. Every other question keeps its recommended default.

- **Trouble is now a real part of the game.** The earlier "bonuses only" design is replaced by "Trouble, never heartbreak": two-sided happiness, shortages that hurt, a City Watch with five risk gauges, small local troubles, bad-luck events, ten announced disasters and Mayor's Dilemmas. Civic buildings now protect as well as please.
- **Ten fair-trouble rules** keep it from ever feeling depressing: nothing built is destroyed (buildings become Damaged and can be repaired), progress never goes backwards, everything resolves by itself, disasters are announced, harm is capped, there is always a silver lining, nothing bad happens while you are away, and layout is never punished.
- **Idle income is very low.** 1% of active income, upgradeable to at most 25%, starting after 2 hours away. This replaces the earlier 50% to 100% offline earnings.
- **Shorter road to the top, no hard end.** A first playthrough reaches Absolute Madness, the Prestige Level 1 threshold, after about 30 to 35 hours (was about 120). Madness Levels continue endlessly.
- **Prestige moves to an update after 0.0.1.** It never wipes and will unlock a second city in a new theme. In 0.0.1 it is shown as "COMING SOON" with a progress bar. Re-elections, Golden Keys and the City Charter are removed from 0.0.1.
- Saves and content are planned for several cities and themes from the first version, so the Prestige update will not break saves.
- New content in the plan: Weather Station, Pumping Station, Insurance Office, Emergency HQ, protective decorations, two emergency minigames ("Douse It", "Patch It"), a Trouble family of achievements.
- The roadmap changed to match: trouble arrives in M7, events and disasters in M9, the Prestige teaser in M13.
- `AGENTS.md`: the "carrots only" rule is replaced by the fair-trouble rules.
- `docs/DECISIONS.md`: decisions marked Accepted; two superseded (10 and 11); five added (19 to 23).
- `USER_QUESTIONS.md`: answers recorded; six follow-up questions added (5a and 53 to 57).

- The owner accepted the defaults for the six follow-up questions (5a and 53 to 57) and gave permission to start coding milestone M1. `AGENTS.md` now says "IN DEVELOPMENT, milestone M1".
