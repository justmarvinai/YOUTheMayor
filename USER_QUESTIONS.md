# Questions for you

## Status

**Seven questions are open: 63**, when the interface gets its game look, **64**, when the City Ledger opens, **65**, the first needs, **66**, how homes evolve, **67**, the new synergies and the plate beside the ghost, **68**, the overlays, **and 69**, the buildings of ranks 2 to 4, Borough's needs and the shore. Their recommended defaults are applied until you say otherwise. Milestone M6 (management layer) is in development.

- 2026-12-06: you answered questions 2, 3, 4 and 5 and accepted the recommended default (★) for everything else.
- 2026-12-06: you accepted the defaults for all six follow-up questions (5a and 53 to 57) and gave permission to start coding milestone M1.
- 2026-12-06: after M1 you answered question 58 ("whatever you recommend"), connected the repository to Vercel, and gave permission to start milestone M2.
- 2026-12-06: milestone M2 ends with question 59.
- 2026-12-06: you answered question 59 ("whatever you recommend": the bold look), asked for a zoom step between the views at 1× and 3×, and gave permission to start milestone M3. The step was there already (2×), but one notch of the wheel jumped over it; now every notch is exactly one step.
- 2026-12-06: milestone M3 is finished. Question 60 is still open. M4 waits for your permission.
- 2026-12-06: you confirmed the 2× zoom step and that the frame rate is fine on your machine, even with "Build 100,000", took the recommended default for every open question (60: the gravel path stays as it is), and gave permission to start milestone M4.
- 2026-12-07: the new art of M4 is in the game (question 61): four buildings, 34 decorations, the Dirt Track, and a miniature for every item of the build bar.
- 2026-12-07: milestone M4 is finished. To bring the first rank to about ten minutes, every income was halved (decision 56). M5 waits for your permission.
- 2026-12-07: you answered question 61 ("as you recommend": the art of M4 stays as it is) and gave permission to start milestone M5.
- 2026-12-07: milestone M5 is finished, with question 62 about its new art and how busy the city is. M6 waits for your permission.
- 2026-12-07: you answered question 62 ("all your recommendation": the art and the life of M5 stay as they are), said that everything feels good but the interface is still very bare-bones and does not look like a fun game, and gave permission to start milestone M6. Question 63 answers how the interface was planned and when it gets its look.
- 2026-12-07: the first production chain and the City Ledger are in the game (review sheet `docs/art/review/m6-chain.png`). Question 64: when the Ledger opens.
- 2026-12-07: power and brownouts are in the game (review sheet `docs/art/review/m6-power.png`), then the citizens' needs (review sheet `docs/art/review/m6-needs.png`). Question 65: the first needs.
- 2026-12-07: happiness and the evolution of homes are in the game (review sheet `docs/art/review/m6-happiness.png`). Question 66: how homes evolve.
- 2026-12-07: synergies between buildings and the plate beside the ghost are in the game (review sheet `docs/art/review/m6-preview.png`). Question 67: the new synergies and what the plate says.
- 2026-12-07: the overlays are in the game (review sheet `docs/art/review/m6-overlays.png`). Question 68: when they come, where their buttons are and how they look.
- 2026-12-07: the rest of M6's buildings are in the game with Borough, the fourth rank (review sheet `docs/art/review/m6-buildings.png`). Question 69: what they do, Borough's needs and the shore.

Your answers changed the plan in three big ways:

1. **Trouble is real.** Disasters, bad events and negative effects are part of the game, kept fair by ten rules so they never feel depressing (`docs/GDD.md` section 8).
2. **An active game.** Idle income is 1% of active income, upgradeable to 25% at most, and starts after 2 hours away.
3. **About 32 hours to the top, then Prestige later.** No hard end. Prestige (a second city in a new theme) comes after 0.0.1 and is "COMING SOON" until then.

New questions that come up during development are added at the top of this file, each with a recommended default, and you are told about them.

---

# Part 0. Questions from development

### 69. Ranks 2 to 4: the rest of M6's buildings, Borough's needs, and the shore
Fifteen buildings join Village, Town and Borough, and Borough, the fourth rank, is in the game. These are the choices made; the numbers are ones M8's balancing can still move:

- **Borough** needs 1,000 citizens and a School. From Borough, homes want three new needs: Education (a School within 6 tiles), Health (a Clinic within 6) and Transit (a Bus Stop within 3). Those three buildings open a rank earlier, at Town, so you can get ready: a School placed at Town already reaches the homes around it, its card says from when homes will want it, and the Town banner says what Borough brings. Even unprepared, reaching Borough never makes the city earn less: happiness drops at most from ×2 to about ×1.6 while the rank doubles everything.
- **Village:** a Quarry cuts Stone, up to twice as much among rocks, which are its deposit (rocks of the land and rocks from the Decor tab count alike). A Fishing Hut catches more Food than a Farm Field but stands only by the water. A Park brings Leisure within 4 tiles and more Beauty than a Fountain; a Playground brings Leisure within 5 for little money.
- **Town:** a Windmill makes nothing itself, but the Farm Fields within 4 tiles grow about 47% more (at most 75%). A Brickworks fires Stone into Bricks, uses power and works up to 50% better near Quarries. A Hamster Wheel Station (cheap, little power) and a Water Wheel (more power, by the water) join the Wind Turbine; each kind's price grows with its own count, so a mix is cheapest.
- **Borough:** a Warehouse gives every material half its room again; a Trading Post sells surplus for its full value instead of half while you own one (a second adds nothing); a Water Tower brings Water within 10 tiles; a Solar Farm makes the most power.
- **The shore.** The Fishing Hut and the Water Wheel stand only with water beside one of their sides: a lake, a river or the sea. Their pictures bring their own bit of water, so they look right on any side of it, and the plate beside the ghost says why they cannot go elsewhere.
- **Materials in prices:** the School and the Trading Post cost Planks, the Clinic and the Brickworks Stone, the Water Tower and the Solar Farm Bricks, the Warehouse Planks and Bricks.
- **Cards.** A building's card now says what it does for its neighbours (the Windmill's fields, the Quarry's Brickworks, the Warehouse's room) and, for a School, Clinic or Bus Stop at Town, from which rank homes will want it.
- **The look** (up close on the review sheets `m6-works.png`, `m6-services.png` and `m6-plants.png`; together in the game on `m6-buildings.png`):
  - The works: the Quarry is a stepped grey pit with a wooden crane, the Fishing Hut a red board hut with a jetty and a rowing boat, the Windmill a whitewashed tower with turning sails, the Brickworks two bottle kilns that smoke, the Warehouse a brick shed under a curved iron roof, and the Trading Post a half-timbered shop with a sign of scales.
  - The services: the Park has a duck pond, the Playground's swing swings, the School is a red schoolhouse with a bell, the Clinic is white with a green cross, the Bus Stop has a glass shelter and a blue sign with a white bus, and the Water Tower is a wooden tank on steel legs with a red light.
  - The power plants: the Hamster Wheel Station is a hamster running in a giant red wheel, the Water Wheel a paddle wheel by its mill house, and the Solar Farm rows of panels with a sheep.
  - The Bus Stop's first sign, a red ring with a blue bar, was too close to a real transport company's emblem, so it was redrawn.
- **Not yet.** The other buildings of ranks 3 and 4 in the content list (Orchard, Dairy Ranch, Mine, Steel Mill, Greenhouse, Tax Office, Bandstand, Library, Coal Plant) come with the content waves of M10, as the roadmap has them; the Fire and Police Stations come with trouble in M7.

- ★ **A.** As built and shown on the review sheet `docs/art/review/m6-buildings.png`.
- **B.** Change any of it: say which (for example the needs already opening with their buildings at Town, other numbers, or another look for a building).

**Answer:** none yet; the default (A) is applied, as you asked for new questions.

### 68. The overlays: when they come, where their buttons are, and how they look
Five overlays now show what the city is made of: Needs, Synergy, Beauty, Power and Productivity. These are the choices made:

- **When.** At Town, together with power. Village already brings the Ledger, the needs and happiness, and the design wants one new idea per rank; by Town there are needs, synergies and power for the overlays to show.
- **Where.** A column of five buttons at the top right, under the Saves and Settings buttons. The design put them in the corner of a minimap; there is no minimap yet, and they can move there when one comes. One overlay is on at a time: its button turns gold and its legend opens beside it. Its own button, the legend's close button or Escape turns it off. There are no keys for them yet.
- **How they look.** The whole city goes dark and grey under a veil, and what the overlay is about is coloured over it. Needs: homes with the need in green, and the reach of what brings it tinted in that need's colour with an edge. Synergy: gold for buildings that get a bonus from their neighbours, green for those that give one, and lines from the selected building or the one in hand. Beauty: four steps of pink on the ground. Power: gold for what uses it, pale blue for what makes it. Productivity: from grey through teal to gold. Whatever means "missing" (a home without the need, a building with nothing near that it likes, a spot with no bonus) is light grey with darker stripes, so it reads without colour too. Buildings keep their own shading under the colour, by day and by night.
- **The legend.** A small panel with a swatch for each colour, drawn like the rest of the art, and the counts where the game keeps them (homes with and without the need, buildings that use and make power). The Needs legend also chooses which need it shows.
- **Not yet.** Risk comes with the City Watch in M7. Land stays with the Land tool, which already shows it.

- ★ **A.** As built and shown on the review sheet `docs/art/review/m6-overlays.png`.
- **B.** Change any of it: say which (for example the overlays already at Village, keys for them, or a lighter veil).

**Answer:** none yet; the default (A) is applied, as you asked for new questions.

### 67. The new synergies, and what the plate beside the ghost says
Some buildings now work better near others, and while you place or move a building a plate beside its ghost says what it would do at that exact spot, before you click. These are the choices made; the numbers are ones M8's balancing can still move:

- **The synergies.** A Bakery near Farm Fields (fresh bread), a Sawmill near Lumber Camps and a Workshop near Sawmills (a short haul): about +20% with one within 4 tiles, +32% with two, never quite +50%. A faster Sawmill takes more Wood too. The Lumber Camp near trees stays as it was. They are only bonuses: nothing works worse apart.
- **A cap on all of them together:** +150% for one building. Nothing in M6 reaches it; it is there for later buildings with several synergies.
- **What the plate says.** What the building would earn or make there; each bonus the spot gives with a green tick ("2 Farm Fields +32%", "Road +25%"); dimmed with an arrow the bonuses it could get there and does not ("Beside a road: +25%"); for a home, its needs there and how happy it would be; for a Well, whom it would reach; for a decoration, how many buildings it would make prettier; for a building being moved, the same number where it stands now.
- **When it steps aside.** On a spot that is taken (the ghost is red) and for a building whose spot changes nothing, such as a Wind Turbine, there is no plate. Off your land or on water it says why the building cannot go there.

- ★ **A.** As built and shown on the review sheet `docs/art/review/m6-preview.png`.
- **B.** Change any of it: say which (for example other synergies, a shorter plate, or no dimmed hints).

**Answer:** none yet; the default (A) is applied, as you asked for new questions.

### 66. How homes evolve: which needs count, the fee, and how a home says it is ready
From Village a home is happy from 0 to 100: 50 to start, up to 50 more for the share of its needs that are met, less while the citizens are hungry or in a brownout. Its happiness scales its rent from ×0.6 to ×2, and the citizens' average scales everything the city earns and makes. A Cottage can now evolve into a Townhouse in place. These are the choices made, all of them numbers that M8's balancing can still move:

- **Which needs count.** Any of the needs open at the city's rank, met in full: a Well or a Fountain in reach, Food while the citizens have all they want, and from Town Power and Goods while fully supplied. A Village cottage evolves with Food and Water, or Food and Leisure.
- **The fee.** 100 coins and 10 Wood for the first Townhouse, 7% more coins for each Townhouse the city has (the Wood grows at half that pace, like other material prices). A Townhouse houses 12 citizens instead of 4, each paying a little more rent. Apartments come at Borough (4 needs, 2,000 coins and 20 Planks), the Glass Tower at Big City (6 needs, 40,000 coins and 30 Bricks).
- **Nothing is lost.** Demolishing an evolved home gives back its fee and what its way there costs now, and Ctrl+Z takes an evolution back. Homes never go back down by themselves.
- **How it is offered.** A home's card shows its next tier with a picture, what it gains and how many needs it takes, and a gold Evolve button with the price, faded until it can evolve, with what is missing. An arrow bubble floats over up to four homes on screen that can evolve now, and a click on it evolves that home. Later milestones can automate it.
- **The faces.** The happiness plate in the top bar and a home's card show a face: it smiles from 75 and frowns below 40.

- ★ **A.** As built and shown on the review sheet `docs/art/review/m6-happiness.png`.
- **B.** Change any of it: say which (for example no arrow bubbles, or a cheaper or dearer fee).

**Answer:** none yet; the default (A) is applied, as you asked for new questions.

### 65. The first needs: which come when, how far they reach, how much citizens eat
From Village a home has needs. Its card shows them in a row, met with a green tick or faded with a red badge, and each one's tip says what would bring it. Happiness, the next item of M6, will turn them into income. These are the choices made, all of them numbers that M8's balancing can still move:

- **When.** Water, Leisure and Food at Village; Power and Goods at Town. Education, Health and Transit come with the School, the Clinic and the Bus Stop later in M6; Safety, Culture and Shopping later still.
- **How far.** A Well reaches the homes within 4 tiles, a Fountain within 6, counted as a square around the building, the way Beauty counts.
- **How much.** Each citizen wants 0.005 Food and 0.002 Goods a second. A Village of 50 citizens wants half of what one Farm Field makes there. Running out of Food is hunger (the Ledger says so, the news says so once, and later it costs some happiness); running out of Goods is only a need that is not met. Nobody eats while you are away.
- **Nature is pretty.** Every tree or bush within 3 tiles of a building adds half a point of Beauty, at most 4 points (about +20%, as much as two Flower Beds).
- **The icons.** A drop of water for Water and a purple balloon for Leisure (review sheet `docs/art/review/m6-needs.png`).

- ★ **A.** As built and shown on the review sheet.
- **B.** Change any of it: say which.

**Answer:** none yet; the default (A) is applied, as you asked for new questions.

### 64. When the City Ledger opens
The content bible opens the City Ledger at Borough (rank 4), together with policies and the first disasters. But the stockpile's room and the first production chain (Lumber Camp, Sawmill) already arrive at Village (rank 2). From then on a building can run short of what it takes, and the Ledger is the screen that says why a line is short and what to build.

- ★ **A.** At Village, with the stockpile. The Ledger is the window onto the materials, which are that rank's one new idea, so it adds no second idea. Its button's badge counts the short lines.
- **B.** At Borough, as planned. Until then the materials in the top bar (amber when short, with a tip) are all the player has.

**Answer:** none yet; the default (A) is applied, as you asked for new questions. Say so if you would rather have B.

### 63. When the interface gets its game look
You said the interface is still very bare-bones and does not look like a fun game. How it was planned: M4 built a first working HUD (the top bar, the rank, the build bar, the building card, the upgrades panel, the banners) from the parts the art bible defines (panels, buttons, slots, progress bars, the Jersey 10 type), and the development panels (Debug, Saves, Stress city) and a temporary title screen sit beside it. Each milestone adds its own panels: materials, the City Ledger and the overlays in M6, the City Watch in M7, and so on. M11 brings the real title screen, settings and save screens. A pass that gives the whole interface its look as a game (an icon for every number, tab and tool, a build bar of big pictures with prices, a top bar that reads at a glance, more motion) was not planned as such: it would have fallen to the polish of M14, which is far too late.

- ★ **A.** Do it now, as the first item of M6: icons drawn in code for every number, tab, tool and panel; a top bar with the city's name on a banner and its rank as a badge; a build bar of big picture cards with their prices; panel buttons with badges; the development panels out of the way. You get a review sheet of the new look first. The new panels of M6 (materials, the Ledger, overlays, the placement preview) are then built in it.
- **B.** After M6, as a short milestone of its own.
- **C.** Keep the plan: the title and settings in M11, the rest in the polish of M14.

**Answer:** none yet; the default (A) is applied, as you asked for new questions. Say so if you would rather have B or C.

### 62. The new art of M5, and how busy the city is
Milestone M5 brings the city to life, with new art drawn in the style of the art bible next to your reference citizens and car (which are unchanged). Five sheets in `docs/art/review/`:

- `m5-particles.png`: chimney smoke (a small puff from homes and the bakery, a thick plume from the workshop that bends to the right), the dust of a building put up, and the dark smoke and sparks a damaged building will have from M7.
- `m5-thought.png`: the bubble with a citizen's name and thought, by day, at night and at zoom 1, and its trail of two puffs.
- `m5-boats-blimp.png`: rowing boats, sailing boats in four colours, fishing boats, a cargo ship, their foam, and the blimp, by day and at night.
- `m5-folk-fleet.png`: children, adults in three kinds of hat, workers in overalls; buses, delivery vans and lorries from every side, by day and at night with their headlights.
- `m5-life.png`: all of it in a town of 1,500 buildings left alone for two minutes at zoom 3 by day and at night, at zoom 1 and at zoom 1/4.

Choices worth a look: about one person in eight is a child and one in five wears a hat; vans, lorries and buses are a small share of the traffic (so a village has only cars); a dense town shows about half of the people its formula asks for at zoom 3, because many trips leave the area around the screen.

- ★ **A.** Keep it all.
- **B.** Change a figure, a vehicle, a boat or the blimp (say which and what you see).
- **C.** Busier or calmer streets: more or fewer people or vehicles out at a time.
- **D.** Change the smoke: more, less, or a different colour.

**Answer (2026-12-07):** "All your recommendation": A, the art and the life of M5 stay as they are.

### 61. The new art of M4: four buildings, the first decorations, the Dirt Track
Milestone M4 brings the first content drawn new for this game, in the style of the art bible and with its helpers; your reference art is unchanged. Three sheets in `docs/art/review/`:

- `m4-village-buildings.png`: the Lemonade Stand (a big parasol over a tiny counter, white or pink stripes, a lantern at night), the Bakery (a gold pretzel on a bracket, a shop window with loaves that glows all night, chimney smoke), the General Store (a sign board under the eaves, a porch with barrels and crates) and the Well (a stone ring, a little roof on two posts, the rope and a bucket). Each has two looks. Then the same on a high street at zoom 5, by day and by night, and the miniatures of the build bar.
- `m4-decorations.png`: 20 kinds in 34 looks. 30 are drawn new; the prototype's three bushes and its rock are offered as decorations too. Garden trees in five looks, a pine, flower beds in five colours, a planter, a stone urn of lavender, two topiaries, mushrooms; benches in wood, teal and white, a picnic table, a bird bath, a sundial, a statue of a pigeon, a duck pond (2×2); a post box, a flag pole that flies the Town Hall's flag; hay bales, a scarecrow, a beehive, a hay cart. Then a little park at zoom 3 and 5, by day and by night, and the Decor tab.
- `m4-dirt-track.png`: the cheapest way, a band of bare earth with two wheel ruts and a strip of grass between them. The 16 tiles at 8× next to road pieces, a loop round the park at zoom 1, and far zoom.

Choices worth a look: the Dirt Track is wider than the gravel path (12 pixels against 8) because carts use it; the pigeon statue is meant as the first joke of the decorations; the Bakery's and the Store's miniatures are drawn again, simpler, because the buildings themselves are too detailed at 24 pixels.

- ★ **A.** Keep it all.
- **B.** Change a building (say which and what you see: colours, size, a detail).
- **C.** Change a decoration, or ask for a different one in its place.
- **D.** Change the Dirt Track: narrower, lighter, or without the strip of grass.

**Answer (2026-12-07):** "As you recommend": A, the art of M4 stays as it is.

### 60. The gravel path (art, milestone M3)
Milestone M3 lets you paint roads and paths, so the game needed its first path. The content list has a Gravel Path (rank 2, people only), so that is the one I drew: a new sprite family, not a change to your reference art. The sheet is `docs/art/review/m3-gravel-path.png`: the 16 auto-tiles at 8× by day and night, and a little square with a fountain, cottages and a lane to the road at zoom 1, 3 and 5.

How it is made: 8 pixels wide inside the 16 pixel tile, so grass shows on both sides. It looks worn into the ground: the edge under the grass on the north and west is in shade, the far edge catches the light. Light and dark grains, and now and then a small grey stone. Only existing ramps (lime for the gravel, stone for the pebbles), so no new ramp. A path runs right up to a road, and the road keeps its pavement on that side. Paths get no street lamps and no cars.

- ★ **A.** Keep it.
- **B.** Make it wider: 10 pixels, as wide as the asphalt of a road.
- **C.** Change the colour: warmer and more yellow (closer to sand) or cooler and greyer (closer to the pavement).
- **D.** Something else (tell me what you see).

**Answer (2026-12-06):** "Go with your recommended default": A, the gravel path stays as it is.

### 59. The far-zoom look (decision gate of milestone M2)
When you zoom out past 1×, the game shows small versions of every sprite: half size at 1/2, then quarter, eighth and sixteenth. They are generated from the full-size art, in the same palette, with hard pixels. The one open choice is what happens to the dark outline. The renders are in `docs/art/review/`: `m2-far-zoom-true-size.png` (as the game shows it), `m2-far-zoom-enlarged.png` (the same, enlarged 3×) and `m2-far-zoom-night.png`. In the running game the "Far look" buttons switch between the two.

- ★ **A. Bold.** At 1/2 every building keeps a full dark outline, like a tiny icon of itself. The view one step out looks like the close view, only smaller: same contrast, buildings clearly separated. At 1/4 the pavements of the streets show as light lines, which makes the street grid very easy to read.
- **B. Clean.** No outlines at any distance, only the bodies of the sprites. Lighter and softer, a little like a model of the city. At 1/4 the streets are dark lines and the picture is calmer, but buildings blend into each other more at 1/2.

At 1/8 and 1/16 the two are nearly the same. I recommend A because the outline is the signature of this art style, and the step from 1× to 1/2 is the one players will use most. If you like A but find the light street lines at 1/4 too bright, say so; that is a small change. If you would like to see a third variant (for example A at 1/2 and B from 1/4), I can render it.

**Answer (2026-12-06):** "Whatever you recommend": A, bold. The game now has this one far-zoom look; the "Far look" buttons are gone.

### 58. The grey for disabled buttons
The art bible says disabled buttons use "a grey ramp" but does not list its colours, and new ramps need your agreement. For milestone M1 I chose six muted violet-greys that sit between the panel colours: `#1f1d2e`, `#2c2a40`, `#353349`, `#434159`, `#55536c`, `#6a6883`. You can see the result as the "Disabled" button in `docs/art/review/m1-interface-kit.png`, next to the four other button styles.

- ★ **A.** Keep it.
- **B.** Change it (tell me how: lighter, a more neutral grey, closer to the slate buttons, ...).

**Answer (2026-12-06):** recommended default ★ accepted. The grey stays.

---

# Part 1. Follow-up questions (answered)

### 5a. The 2-hour rule for idle income
You wrote: "Idle income starts after 2 hours of being away/closed game." I can read that in two ways, and they differ in what the first 2 hours are worth.

| | Game closed, first 2 hours | Game closed, after 2 hours | Game open, nobody touching it |
|---|---|---|---|
| ★ **A** (in the plan) | Nothing | Idle rate (1% to 25%) | Normal income for 2 hours, then the idle rate |
| **B** | Normal income | Idle rate (1% to 25%) | Normal income for 2 hours, then the idle rate |

- ★ **A.** Closing the game earns nothing for 2 hours, then the idle rate. This is the stricter reading and fits "idle earnings should be very low" best.
- **B.** The first 2 hours away still pay normally (a grace period), and only then does income drop to the idle rate. Friendlier, but a player who checks in every 2 hours would lose almost nothing by not playing.
- **C.** Something else (tell me).

Two details I assumed, both ★: a browser tab in the background counts as "closed", and time away is counted for at most 7 days.

**Answer (2026-12-06):** recommended default ★ accepted.

### 53. A trouble level setting
- ★ **A.** Yes, per city, changeable at any time: **Calm** (trouble half as often and milder), **Normal**, **Mayhem** (more trouble, bigger rewards). It lets cozy players and management fans both enjoy the same game.
- **B.** No setting. One tuned level for everyone.

**Answer (2026-12-06):** recommended default ★ accepted.

### 54. How hard may trouble hit?
The plan's limits: a building can be **Damaged** (out of service until repaired, and it repairs itself for free if you wait) but is never destroyed. You never lose citizens, a City Rank or anything you bought. A coin loss is never more than a few minutes of income. At most about a tenth of the city is out of service at once.
- ★ **A.** These limits. Trouble costs time and attention, never your work.
- **B.** Harder. Disasters can destroy buildings (rebuilt at a discount) and citizens can move away.
- **C.** Softer. Nothing ever goes fully out of service; trouble only slows things down.

**Answer (2026-12-06):** recommended default ★ accepted.

### 55. Unhappy citizens
- ★ **A.** Happiness works in both directions. Met needs raise production up to ×2. Unmet needs and trouble can lower it, to ×0.6 at the very worst. A city that is simply left alone sits at ×1.
- **B.** Bonus only. Happiness can never lower production; trouble only affects the buildings it hits.

**Answer (2026-12-06):** recommended default ★ accepted.

### 56. Prestige in 0.0.1
- ★ **A.** A Prestige button is visible from City rank with a "COMING SOON" ribbon. Its panel teases other-themed skylines and shows a progress bar toward Prestige Level 1. Progress counts when the update arrives.
- **B.** Show it only once the player reaches Absolute Madness.
- **C.** Hide Prestige completely until the update.

I assumed ★ that Prestige Level 1 is earned by reaching the last City Rank, Absolute Madness (about 32 hours). Tell me if you imagine a different condition.

**Answer (2026-12-06):** recommended default ★ accepted.

### 57. Themes for the second city
- ★ **A.** The teaser hints at four themes (Steampunk, Medieval, Wild West, Cyberpunk) without promising an order. We choose the first one when the update is planned.
- **B.** You already know which theme comes first (tell me).

**Answer (2026-12-06):** recommended default ★ accepted.

---

# Part 2. The original questions, with your answers

## How I understood your brief

- "MASSIVE, no limit" means an **endless map** and an engine built so that a city of hundreds of thousands of buildings still runs smoothly, and can be seen whole when zoomed out.
- "Inflated incremental" means **numbers that grow to absurd sizes** (far beyond trillions), with many bonuses multiplying each other.
- "Light management" means a few simple balances (materials, power, citizens' needs) and trouble to handle (fires, crime, the odd disaster). **Corrected by your answer to 3:** I first wrote that neglect is never punished. Now neglect has consequences, but they are temporary and never destroy anything.
- The art is **all drawn by code** in the exact style of your art instructions. No image files.
- 0.0.1 is the **first full release** on Vercel. Electron and Steam come after it and are not built now.

---

## A. Vision and scope

### 1. Tone
The plan is cozy and whimsical, getting sillier as the city grows (a hamster-wheel power station early, a space elevator and a giant rubber duck late).
- ★ **A.** Cozy with absurd humour that escalates.
- **B.** Cozy and grounded. Keep everything realistic, no sci-fi or silly buildings.
- **C.** Full madness from the first minute.

**Answer (2026-12-06):** recommended default ★ accepted.

### 2. Prestige (the "start again stronger" layer most incremental games have)
In this game the city is the reward, so I would not wipe it.
- ★ **A.** **No wipe.** "Re-elections": you win a new term, get permanent perks, and the city stays exactly as it is.
- **B.** Classic reset: found a new city from scratch with a big multiplier. The old city is kept as a save you can visit.
- **C.** Both: A in 0.0.1, B added later as "found a second city in the region".

**Your answer (2026-12-06):** A, no wipe. You added: prestiging should take a while to reach, and it unlocks a second city in a different biome or theme (for example Steampunk, Medieval, Wild West or Cyberpunk). Because that needs a ton of new building designs, Prestige comes in an update after 0.0.1 and is "COMING SOON" until then.

**Applied:** re-elections, Golden Keys and the City Charter are removed from 0.0.1. The game shows a Prestige "COMING SOON" panel, and saves are prepared for several cities. See `docs/GDD.md` 6.19, decisions 20 and 23, and follow-ups 56 and 57.

### 3. Fail states
- ★ **A.** None at all. No bankruptcy, no disasters, nobody leaves, nothing burns down.
- **B.** Rare cosmetic "disasters" that are really bonus events (a friendly monster wanders through and leaves a gift).

**Your answer (2026-12-06):** neither option. There should be disasters and random positive and negative events. They should never feel extremely depressing, but there should be negative effects, otherwise there is not much management to handle.

**Applied:** a full trouble system (City Watch, small troubles, bad-luck events, ten disasters, Mayor's Dilemmas, two-sided happiness) held in check by ten fair-trouble rules. There is still no way to lose the game. See `docs/GDD.md` 6.9 and 8, `docs/CONTENT.md` 14, `docs/ECONOMY.md` 8, decision 19, and follow-ups 53 to 55.

### 4. How long should the game last?
Active play time to reach the final City Rank the first time. After that the game continues endlessly with "Madness Levels".
- **A.** About 40 hours.
- ★ **B.** About 120 hours of active play (months for someone who checks in twice a day).
- **C.** Much longer. Make it a game for a year.

And the start: ★ reach the second rank in about 10 minutes and the third in about 40.

**Your answer (2026-12-06):** no hard end; only Prestige later. A full first playthrough from the start to Prestige Level 1 should take around 30 to 35 hours of play.

**Applied:** the twelve City Ranks are paced so that the last one, Absolute Madness, is reached at about 32 hours, and that is the Prestige Level 1 threshold. Endless Madness Levels follow. The start keeps the default (second rank in about 10 minutes, third in about 40). See `docs/ECONOMY.md` 10 and decision 22.

### 5. Idle versus active
- ★ **A.** Both work. Idle income never stops. Playing actively is about 3 to 5 times faster. Offline earnings start at 2 hours and 50% and can be upgraded to several days and 100%.
- **B.** Mostly idle. Active play adds little.
- **C.** Mostly active. Offline earnings are small.

**Your answer (2026-12-06):** idle earnings should be very low. Start with 1% of the active playing income, upgradeable to 25% at most. Idle income starts after 2 hours of being away or with the game closed.

**Applied:** `docs/ECONOMY.md` 9, `docs/GDD.md` 6.20, decision 21. The skill-tree branch "Clockwork Mayor" is where most of the 1% to 25% is earned. One detail needs your confirmation: follow-up 5a.

### 6. How do buildings get placed?
- ★ **A.** **You place everything yourself,** with tools that scale: drag-to-paint roads, brushes that place rows and areas, copy-and-paste blueprints, and late-game drones that build a blueprint for you.
- **B.** Zoning, as in SimCity: you paint residential, commercial and industrial zones and buildings appear by themselves. Less control, less clicking.
- **C.** A with an optional zoning tool for players who want it (more work for me, later milestone).

**Answer (2026-12-06):** recommended default ★ accepted.

### 7. Roads
- ★ **A.** Optional. Buildings work anywhere. A building touching a road gets a bonus, and roads carry the traffic that makes the city look alive.
- **B.** Required. A building must touch a road to work.
- **C.** Purely decorative, no bonus.

**Answer (2026-12-06):** recommended default ★ accepted.

### 8. Land
- ★ **A.** You own a starting area and **buy more land plot by plot**. It is a satisfying money sink and gives a steady goal. The map itself is endless.
- **B.** No land buying. Build anywhere on the endless map from the start.

**Answer (2026-12-06):** recommended default ★ accepted.

### 9. How many materials?
- **Lean:** 6 (Food, Wood, Stone, Planks, Bricks, Goods).
- ★ **Standard:** 11 in five tiers, unlocked gradually (adds Ore, Steel, Glass, Tech, and late-game Stardust).
- **Deep:** 16 or more, with longer production chains.

**Answer (2026-12-06):** recommended default ★ accepted.

### 10. Negative neighbours
- ★ **A.** None. A factory next to homes costs nothing. Only positive bonuses exist.
- **B.** Mild ones (factories slightly reduce nearby Beauty). More "city builder", but it punishes some layouts.

**Answer (2026-12-06):** recommended default ★ accepted. Still true after your answer to 3: there is no negative adjacency. Trouble depends on what protects a building, never on what stands next to it.

### 11. Sandbox mode
A separate save with unlimited money and everything unlocked, for pure building.
- ★ **A.** Yes, in 0.0.1 if time allows (it is cheap to build).
- **B.** Not needed.

**Answer (2026-12-06):** recommended default ★ accepted. The sandbox has no trouble at all.

### 12. Content amount for 0.0.1
Proposed in `docs/CONTENT.md`: about **115 functional buildings**, **17 landmarks**, **250+ decorations**, **12 minigames**, **10 disasters**, **350 skill nodes**, **400 upgrades**, **150 achievements**, **12 advisors**, **5 biomes**. Every sprite is hand-coded and reviewed, so this is the biggest part of the work.
- ★ **A.** This amount.
- **B.** Smaller first release (about 60 buildings, 120 decorations), more in updates.
- **C.** Even more. Tell me what to add.

Anything you want that is missing from `docs/CONTENT.md`? Anything in it you dislike?

**Answer (2026-12-06):** recommended default ★ accepted. The numbers in the question are updated to the plan as it stands after your answers.

---

## B. World and camera

### 13. Shape of the world
- ★ **A.** An endless mainland with lakes, rivers, forests and coasts.
- **B.** An endless sea of islands (more bridges and harbours, more water).
- **C.** One very large but finite map.

**Answer (2026-12-06):** recommended default ★ accepted.

### 14. Biomes in 0.0.1
- ★ **A.** Meadow, forest and coast near the start. Desert and snow far out, each with a few own buildings and decorations.
- **B.** Only meadow, forest and coast. Other biomes in updates.
- **C.** More. Tell me which (jungle, volcanic, swamp, candy land…).

**Answer (2026-12-06):** recommended default ★ accepted.

### 15. Zooming far out
Your art instructions require whole-number zoom so pixels stay crisp. To see a giant city whole, the camera must go below 1×, which breaks that rule. My plan is to treat far zoom as its own designed view.
- ★ **A.** Allow zoom levels 1/2, 1/4, 1/8 and 1/16 with specially generated small sprites that keep the palette and the crisp look. **I will show you rendered examples of two styles before locking this.**
- **B.** Same, but smooth (blended) shrinking, like a photo of the city from a plane.
- **C.** No zoom below 1×. A separate full-screen map shows the whole city as coloured blocks instead.

**Answer (2026-12-06):** recommended default ★ accepted. I still show you rendered examples of both styles in milestone M2 before the look is locked.

### 16. Changing the land
- ★ **A.** A late-game tool to fill water and dig ponds. Trees can be cut and planted at any time.
- **B.** Full terraforming from early on.
- **C.** None. The land is what it is.

**Answer (2026-12-06):** recommended default ★ accepted.

### 17. Seasons
Spring, summer, autumn and winter looks multiply the art work.
- ★ **A.** Not in 0.0.1. First big update after release.
- **B.** In 0.0.1 (I would reduce other content to make room).
- **C.** Never.

**Answer (2026-12-06):** recommended default ★ accepted.

### 18. Very tall sprites
Your art instructions limit a sprite to about 57 pixel rows (3.5 tiles) above its footprint "without the user agreeing", because tall sprites hide what is behind them. Landmarks such as a space elevator or a sky needle want more.
- ★ **A.** Keep the limit for normal buildings. Allow landmarks and the largest late-game buildings (footprint 3×3 or bigger) to go taller, each one checked in a street scene.
- **B.** Keep the limit for everything.
- **C.** Relax it generally for late-game towers too.

**Answer (2026-12-06):** recommended default ★ accepted.

### 19. World seed
- ★ **A.** A random world for every new city, with the option to type a seed and to share yours.
- **B.** The same hand-tuned world for everyone.

**Answer (2026-12-06):** recommended default ★ accepted.

---

## C. Art and characters

### 20. New colours
New materials (snow, desert rock, neon signs, copper patina, lava glow) need new colour ramps. Your instructions allow this if they follow the ramp rule.
- ★ **A.** Yes. I add ramps by the rule and show each on a contact sheet.
- **B.** Ask me before each new ramp.

**Answer (2026-12-06):** recommended default ★ accepted.

### 21. Dindelflute
Proposed: round, elderly, enormous white moustache, top hat with a gold band, mayoral sash over a plum tailcoat, a small flute in his breast pocket that he plays badly when pleased. Warm, proud, theatrical, forgetful. Mayor for 43 years, retired last Tuesday, has not left the building. He wants a statue of himself.
- ★ **A.** That is him.
- **B.** Changes (tell me: age, look, personality, a first name, anything he must or must not be).

**Answer (2026-12-06):** recommended default ★ accepted.

### 22. Citizens
- ★ **A.** The prototype's people plus some variety: hats, children, workers, joggers, pets later.
- **B.** Keep exactly the prototype's people.

**Answer (2026-12-06):** recommended default ★ accepted.

### 23. Logo
- ★ **A.** "MAYOR MADNESS" in chunky gold pixel letters with a plum outline, a tiny skyline growing from the top of the letters and a mayoral sash across the M. Drawn by code. I will show you two or three versions.
- **B.** You have a logo or a direction in mind (describe it or send it).

**Answer (2026-12-06):** recommended default ★ accepted. I show you two or three versions before one is chosen.

### 24. Interface style
- ★ **A.** The dark indigo pixel panels with gold accents from your art instructions.
- **B.** A lighter style (parchment and wood).

**Answer (2026-12-06):** recommended default ★ accepted.

### 25. The prototype
Your art file mentions a prototype called "Pixelopolis". I only have its art code.
- ★ **A.** Start the game code fresh and reuse only the art.
- **B.** You will send the prototype's game code too, because there are things in it you want kept.

Is there anything about how the prototype played that I should know, good or bad?

**Answer (2026-12-06):** recommended default ★ accepted. The side question (anything about how the prototype played) is unanswered; tell me any time.

### 26. Name
The game is "Mayor Madness" and the repository is "YOUTheMayor".
- ★ **A.** Title: **Mayor Madness**. No subtitle.
- **B.** Use "YOU the Mayor" as a subtitle or tagline.
- **C.** Something else.

**Answer (2026-12-06):** recommended default ★ accepted.

---

## D. Technology and project

### 27. Technology
Proposed: TypeScript, Vite, my own WebGL renderer (needed for a city without limits), a small library (Preact) for menus and panels, and no game engine. Details and reasons are in `docs/ARCHITECTURE.md` and `docs/DECISIONS.md`.
- ★ **A.** Approved. You choose the tools.
- **B.** I have requirements (a specific engine, framework or plain JavaScript).

**Answer (2026-12-06):** recommended default ★ accepted.

### 28. Devices
- ★ **A.** Desktop browsers with mouse and keyboard. Touch works at a basic level (pinch, drag, tap) but there is no phone layout in 0.0.1.
- **B.** Phones and tablets must be fully supported in 0.0.1.

**Answer (2026-12-06):** recommended default ★ accepted.

### 29. Minimum machine
- ★ **A.** 60 frames per second on a typical 2020 laptop with built-in graphics at 1080p, with automatic quality scaling below that.
- **B.** Aim lower (older office PCs).
- **C.** Aim higher (assume a gaming PC).

**Answer (2026-12-06):** recommended default ★ accepted.

### 30. Saves
- ★ **A.** Saved in the browser on the player's device, three slots, with export and import of a save file. Cloud saves come with Steam later.
- **B.** Cloud saves with accounts in 0.0.1 (needs a backend such as Supabase and a login; more work and ongoing cost).

**Answer (2026-12-06):** recommended default ★ accepted.

### 31. Analytics
- ★ **A.** None. The game makes no network requests at all.
- **B.** Anonymous usage statistics (for example Vercel Analytics) to see how far players get.

**Answer (2026-12-06):** recommended default ★ accepted.

### 32. Vercel
I will prepare the project so Vercel can deploy it with no settings. Someone has to connect the GitHub repository in the Vercel dashboard once.
- ★ **A.** You connect the repository. `main` is the live game, every other branch gets a preview link that I use to show you milestones.
- **B.** Already connected (tell me the project name or URL).
- **C.** Something else (custom domain, password-protected previews…).

**Answer (2026-12-06):** recommended default ★ accepted. **This one will need you:** at the start of milestone M1, connect the GitHub repository in the Vercel dashboard once. I will remind you then.

### 33. How I deliver work
The repository is empty and I am working on the branch `claude/determined-keller-8jvuyl`.
- ★ **A.** I push each milestone to a branch and open a pull request when you ask. You merge into `main`.
- **B.** I push directly to `main`.

**Answer (2026-12-06):** recommended default ★ accepted.

### 34. Repository and licences
- ★ **A.** Private repository, proprietary game. I only use third-party code under permissive licences (MIT and similar), and the font Jersey 10 (Open Font License).
- **B.** Different (open source, other rules).

**Answer (2026-12-06):** recommended default ★ accepted.

### 35. Languages
- ★ **A.** English only in 0.0.1, with all text prepared so other languages can be added easily.
- **B.** English and German in 0.0.1.
- **C.** Other languages (which?).

**Answer (2026-12-06):** recommended default ★ accepted.

### 36. Sound and music
You did not mention audio. A game like this needs it.
- ★ **A.** Sound effects and simple chiptune music generated by code (no files, fits the all-code approach). The music can be replaced later.
- **B.** Code-generated sound effects, and you provide the music.
- **C.** No audio in 0.0.1.

**Answer (2026-12-06):** recommended default ★ accepted.

### 37. Accessibility
- ★ **A.** Colour-blind-safe overlays, an option to reduce motion and flashes, interface scaling, no time pressure anywhere. Key rebinding after 0.0.1.
- **B.** Key rebinding in 0.0.1 as well.

**Answer (2026-12-06):** recommended default ★ accepted. Adjusted by your answer to 3: trouble brings mild time pressure (a warning countdown, a fire to douse). It is always optional, because everything resolves by itself, and the Calm trouble level halves it.

### 38. Who can play the web version?
- ★ **A.** The full game is public on Vercel while it is developed and at 0.0.1. No monetisation in the web version. Steam is the paid version later.
- **B.** The web version becomes a limited demo once Steam is planned.
- **C.** Keep it private (password) until you say otherwise.

**Answer (2026-12-06):** recommended default ★ accepted.

### 39. Will saves survive updates?
- ★ **A.** From 0.0.1 on, always. Before 0.0.1, development builds may occasionally reset saves.
- **B.** Saves must also survive every development build (possible, but it slows early development).

**Answer (2026-12-06):** recommended default ★ accepted.

### 40. Testing
- ★ **A.** Automatic tests for the game rules, the save system and the art (so sprites cannot change by accident), plus a performance check with a 100,000-building city.
- **B.** Minimal testing, move faster.

**Answer (2026-12-06):** recommended default ★ accepted.

---

## E. Game feel

### 41. Day and night
- ★ **A.** A full day takes 12 minutes. Night has lit windows and small themed bonuses. A setting turns it off (always day).
- **B.** Longer days (24 minutes or more).
- **C.** Follow the player's real clock.

**Answer (2026-12-06):** recommended default ★ accepted.

### 42. Collecting
- ★ **A.** Income always flows by itself. Buildings also pop **bonus bubbles** you can click for extra. Ignored bubbles pay out a smaller amount by themselves. Later, an advisor collects them for you.
- **B.** Classic: buildings fill up and stop until you click to collect. More clicking, a little punishing.

**Answer (2026-12-06):** recommended default ★ accepted.

### 43. Breakdowns
- ★ **A.** About one every 90 seconds of play, at most three waiting at once regardless of city size, never while away. A broken building runs at half speed and fixes itself after three minutes. Fixing it yourself gives a strong one-minute boost.
- **B.** More frequent and more important.
- **C.** Rarer.

**Answer (2026-12-06):** recommended default ★ accepted. Breakdowns stay as described. Troubles and disasters come on top of them (see 3).

### 44. Minigames
Ten are planned (`docs/CONTENT.md` section 13): tighten bolts, match wires, stop the needle in the green, twist pipes, scrub grime, shoo crows, repeat lights, pump a handle, sort parcels, flip fuses. Each takes 3 to 8 seconds and cannot be lost.
- ★ **A.** Good.
- **B.** Changes (add, remove, make them harder or longer).

**Answer (2026-12-06):** recommended default ★ accepted. Two emergency minigames were added for the trouble system: "Douse It" (fires) and "Patch It" (after earthquakes). That makes twelve.

### 45. Citizens
To allow a city without limits, the people and cars you see are **decoration**: they are spawned around the camera to match the local population, but they are not individually simulated and do not affect income.
- ★ **A.** Fine.
- **B.** I want real individual citizens with homes and jobs (this limits city size considerably).

**Answer (2026-12-06):** recommended default ★ accepted.

### 46. Big numbers
- ★ **A.** Short names first (K, M, B, T, Qa, Qi … Dc), then scientific (1.23e36). A setting switches to scientific everywhere.
- **B.** Scientific from the start.
- **C.** Long made-up names all the way (million, billion … vigintillion …).

**Answer (2026-12-06):** recommended default ★ accepted.

### 47. Game speed
- ★ **A.** No speed buttons. It is an idle game; time is the resource. The game pauses only inside a minigame or a tutorial step.
- **B.** Pause and 2× / 3× buttons.

**Answer (2026-12-06):** recommended default ★ accepted: no speed buttons. The reason changed with your answer to 5: this is now an active game, and speed buttons would only shorten it.

### 48. Save slots
- ★ **A.** Three cities.
- **B.** One.
- **C.** Unlimited.

**Answer (2026-12-06):** recommended default ★ accepted.

### 49. How much does Dindelflute talk?
- ★ **A.** A short guided tutorial (about 8 minutes, skippable), a few lines whenever a new system unlocks, occasional funny remarks that can be switched off.
- **B.** Much more: a running commentary and story.
- **C.** Much less: tutorial only.

**Answer (2026-12-06):** recommended default ★ accepted.

### 50. Your references
Which games should this feel like, and which should it not? (For example: Cookie Clicker, Idle Miner, SimCity, Townscaper, Pocket City, Anno, Stardew Valley's look…) One or two words per game is enough.

**Answer:** none yet, and none is needed to proceed. If a game comes to mind that this should or should not feel like, tell me any time.

### 51. Age rating
- ★ **A.** Family friendly. No violence, no adult themes. The casino and pub are cartoonish.
- **B.** Remove gambling and alcohol buildings entirely.

**Answer (2026-12-06):** recommended default ★ accepted.

### 52. Steam, later
Nothing is built for Steam before 0.0.1, but I can respect constraints now so the port is easy.
- ★ **A.** Support any window from 1280×720 up, including ultrawide and Steam Deck's 1280×800. Controller support comes with the Steam version.
- **B.** Other constraints you already know about.

**Answer (2026-12-06):** recommended default ★ accepted.

---

## Anything else?

If there is something you imagine in this game that you have not seen anywhere in the plan, write it here. It is much cheaper to add it now than after the systems are built.

**Answer:** nothing added so far. This stays open for as long as the project runs.
