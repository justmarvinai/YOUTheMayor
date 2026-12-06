# Mayor Madness: Game Design Document

Status: **accepted direction** (owner's answers of 2026-12-06 applied: questions 2, 3, 4 and 5 answered, recommended defaults accepted for the rest). A few follow-up points are open in `USER_QUESTIONS.md` and are marked **(Q n)** here.

Related documents: `CONTENT.md` (every building, item and list), `ECONOMY.md` (formulas and pacing), `SKILL_TREE.md`, `TUTORIAL.md`, `UI_UX.md`, `ARCHITECTURE.md`, `art/ART_INSTRUCTIONS.md`.

---

## 1. The game in one page

**Mayor Madness** is an inflated incremental city builder for the browser (later Steam). The eccentric former mayor, Dindelflute, hands you the keys to a sleepy hamlet. You place buildings on a top-down pixel-art map, earn coins, buy upgrades, keep your citizens happy, deal with whatever goes wrong, and expand, until the hamlet is an absurd, endless megacity that is alive at every zoom level.

- **Genre:** incremental with a light management layer. It is a game you **play**: the city earns almost nothing while you are away.
- **View:** 3/4 top-down pixel art on a 16 px tile grid, exactly as defined in the art bible.
- **Length:** about 30 to 35 hours from the first cottage to the Prestige threshold. There is no hard end.
- **Platform:** desktop browser, deployed on Vercel. Electron and Steam come after 0.0.1.
- **Audience:** people who like Cookie Clicker-style growth and people who like building and decorating a city, in the same game.

What makes it different from other incremental games: the numbers are attached to a place. Every upgrade is visible in a city you designed, the city has no size limit, and it needs a mayor.

## 2. Design pillars

Every feature is checked against these six. If a feature fights a pillar, the feature changes.

1. **Madness of scale.** The city has no cap. Every system must work with 50 buildings and with 500,000.
2. **Numbers go up.** There is always something affordable soon. Bonuses multiply each other. Coins reach absurd magnitudes.
3. **Alive at every zoom.** People, traffic, smoke, lights, weather and sky life. Zooming all the way out is a reward.
4. **Trouble, never heartbreak.** Things go wrong and need a mayor: shortages, unhappy citizens, fires, storms, bad luck. Every setback is temporary, announced, answerable and proportionate. Nothing you built is ever destroyed and no progress is ever erased.
5. **Your city, your way.** Free placement. Optimal layouts exist but are optional. Layout is never punished. Decoration is a first-class activity.
6. **Hand-made by code.** All world art follows the art bible and looks like one hand drew it.

A seventh, quieter rule: **simple first.** One new idea is introduced at a time, and each system has one screen and one sentence that explains it.

## 3. Tone

Warm, playful, a little absurd. The early game is a storybook village. As the city grows, the content gets stranger: a hamster-wheel power station, a statue of Dindelflute that he commissioned himself, a space elevator, a colossal rubber duck. Trouble follows the same curve: early on a chimney fire and a flu, later a tornado that leaves a cow on a roof and a giant pigeon that perches on your tallest tower. The humour is in names, flavour text, citizen requests and Dindelflute's commentary. Family friendly.

## 4. Core loops

| Loop | Length | What the player does | What they get |
|---|---|---|---|
| Touch | seconds | Pop bonus bubbles, play a repair minigame, douse a fire, click the blimp, place a building | Coins, a boost, a satisfying sound and animation |
| Build | minutes | Spend coins on buildings, upgrades and land; answer a request; decide a dilemma | Higher income, a prettier city |
| Rule | minutes | Watch the City Watch gauges, cover gaps, fix shortages, prepare for and recover from disasters | A stable, happy city that produces far more |
| Grow | a session | Reach the next City Rank, unlock a building family, spend Mayor Points, start a landmark | New mechanics and content |
| Legacy | the whole game | Finish landmarks and the album, reach Absolute Madness, climb Madness Levels, later Prestige | Permanent multipliers and bragging rights |

**This is an active game.** Income flows at full rate while you play. When you are away it nearly stops (section 6.20).

## 5. The first hour

This is the experience the tutorial and the early balance must produce.

| Time | What happens |
|---|---|
| 0:00 | Title screen. New City. Dindelflute hands over the key in front of the Town Hall. |
| 0:01 | Pan and zoom. Lay a road. Place three cottages. Citizens move in and start walking around. |
| 0:03 | First coins. Pop rent bubbles. Buy a farm field, watch it grow, harvest it. |
| 0:06 | Market stall turns food and neighbours into coins. First type upgrade. First decoration with its small bonus. |
| 0:10 | **Village.** Lumber camp and quarry. The workshop breaks down (scripted) and the first minigame fixes it. |
| 0:20 | A fountain satisfies a need and a cottage evolves into a townhouse. First land plot bought. |
| 0:40 | **Town.** Skill tree opens. Wind turbine and power. The requests board. The City Watch opens and the first small fire (scripted, harmless) is doused. First advisor hired. |
| 1:00 | Around 80 buildings, a few thousand coins per second, automation starting. The player knows every core system, has handled their first bit of trouble, and has a long list of things they want next. |

## 6. Systems

Each system has a priority: **Core** (the game does not work without it), **Extended** (planned for 0.0.1), **Stretch** (0.0.1 if time allows, otherwise later).

### 6.1 World and land (Core)

- The world is an **endless, seeded, procedurally generated mainland**: meadows, forests, lakes, rivers, beaches and sea, painted per pixel with smooth coasts as in the art reference. Each new city gets a random seed that can be typed in and shared.
- Terrain matters lightly: fishing huts need a coast, lumber camps like nearby trees, quarries and mines are stronger on deposit tiles. Bridges cross water. A late-game tool fills water and digs ponds. Trees can be cut and planted at any time.
- **Land plots.** You start with a 48×48 tile area around the Town Hall. More land is bought one 16×16 plot at a time, each a little more expensive than the last. Unowned land is visible and beautiful, but you cannot build there yet. Plots can contain small surprises (a deposit, a ruin, a hidden gift).
- Far from the start, the landscape changes into other **biomes** (desert, snow) with a few buildings and decorations of their own.
- A day lasts 12 real minutes with dawn, day, dusk and night. Windows, lamps and headlights come on at night. A setting keeps it always day.

### 6.2 Building and placement (Core)

- Pick from the build bar, see a ghost, click to place. Buildings pop in with the squash animation from the art bible.
- **Placement is free.** No building requires a road, power line or pipe to function.
- The ghost shows what this exact spot would yield ("+35% from 2 farms, +25% road") and what it would be exposed to ("no fire cover here") before you click. This is how optimisation and protection are taught without a manual.
- **Move is free. Demolish refunds 100%.** Experimenting costs nothing.
- **Tools for scale** arrive as the city grows, because nobody should click 10,000 times:
  - Drag to paint roads, paths, fences and hedges (auto-tiling).
  - Line and area brushes that place many buildings in one drag (Borough rank).
  - **Blueprints:** save any rectangle of your city as a stamp and paste it elsewhere for the summed cost (Borough rank).
  - Area upgrade, area evolve and "repair all" actions.
  - Construction Drones that fill in a queued blueprint by themselves (Madness tier).
- Undo for the last placement actions.

### 6.3 Currencies and stats (Core)

| Name | What it is | Where it comes from | What it is for |
|---|---|---|---|
| **Coins** | The main currency. Grows to absurd numbers. | Rent, shops, selling materials, events | Buildings, upgrades, land, advisors, repairs |
| **Population** | Number of citizens. Never shrinks. | Homes | City Rank, shop customers |
| **Happiness** | 0 to 100%, per home and city-wide. Neutral at 50%. | Up from fulfilled needs, down from trouble and shortages | A global production multiplier, from ×0.6 to ×2 |
| **Power** | Supply and demand, no stockpile | Power buildings | Doubles the output of powered buildings |
| **Materials** | Stockpiled goods in tiers | Production buildings | Building costs, processing, requests, repairs, selling |
| **Mayor XP / Level** | Your personal level | Almost every action | Mayor Points |
| **Mayor Points** | Skill currency | Levels, ranks, achievements | The Master Plan skill tree |

### 6.4 Buildings (Core)

Around 115 functional building types plus 17 landmarks, in seven families, unlocked by City Rank. The full list is in `CONTENT.md`.

| Family | Role | Examples |
|---|---|---|
| **Homes** | Population and rent. Evolve in place when needs are met. | Cottage, Townhouse, Apartments, Glass Tower, Arcology |
| **Shops** | Coins. Earn more with more residents nearby. | Market Stall, Bakery, Cinema, Mall |
| **Industry** | Materials. Raw producers and processors. | Farm, Lumber Camp, Sawmill, Steel Mill |
| **Civic** | Fulfil a need in a radius **and** protect that area from the matching trouble. | Fountain, School, Clinic, Fire Station, Bus Stop |
| **Power and storage** | Power supply, material storage, trade. | Wind Turbine, Solar Farm, Warehouse, Harbour |
| **Landmarks** | One per city, huge, built in stages, city-wide bonus. | Clock Tower, Ferris Wheel, Space Elevator |
| **Decor and nature** | Beauty in a small radius. Hundreds of items. | Trees, benches, statues, hedges, plazas |

Design rules for buildings:

- Each building does one thing that fits in one sentence.
- Homes are the only buildings with per-building levels (they evolve and change sprite). Everything else improves through **type-wide upgrades** ("all Bakeries ×2") and **count milestones** (own 10, 25, 50, 100… of a type for ×2 each). This keeps a huge city manageable.
- Costs rise per type with each one you own. Decorations and roads have flat prices so creativity is never taxed.

### 6.5 Synergy: the optional puzzle (Core)

Buildings and decorations give bonuses to specific neighbours within a radius.

- Examples: a bakery earns more near farms. A shop earns more with more residents nearby. A lumber camp works faster near trees. Homes are happier near parks. A building next to a road gets a delivery bonus. Decorations raise Beauty, which lifts rent and shop tips.
- **There are no negative adjacencies.** A factory next to a house costs nothing; it just gains nothing. Trouble in this game comes from events, shortages and missing protection, never from how you arranged your city.
- Bonuses have caps and diminishing returns, so a messy city still does well and a tuned city does better, but never ten times better.
- Overlays show coverage and synergy lines on demand.

### 6.6 Needs and happiness (Core)

Citizens have needs. Meeting them makes citizens happy, and happy citizens are productive. Trouble makes them unhappy.

- **Coverage needs** are met by a civic building within range of a home: Water, Leisure, Education, Health, Safety, Culture, Transit, Shopping.
- **Supply needs** are city-wide: Food, Goods, Power.
- **Beauty** comes from decorations and nature near the home.
- **Happiness is two-sided.** A home starts neutral at 50%. Each met need raises it, toward 100%. Trouble lowers it: hunger when Food runs short, brownouts when Power runs short, and local problems such as a crime wave, a flu or a recent disaster. **(Q 55)**
- A happy home pays more rent; an unhappy one pays less.
- **Evolution:** when enough needs are met, a home can evolve to the next tier (Cottage → Townhouse → Apartments → Tower → …) for a fee. Later this can be automated. Homes never devolve.
- The city's average happiness is a global production multiplier: ×1.0 at neutral, up to ×2.0 when everything is met (higher through the skill tree), and down to ×0.6 at worst.
- If happiness stays very low, a **strike** can start in one building family until you deal with it.
- New needs appear one at a time as the city ranks up.

### 6.7 Wants: the requests board (Extended)

Citizens also ask for things. Requests are small quests with funny writing.

- "My kids have nowhere to play. Could we get a playground near Elm Corner?"
- "The festival committee needs 500 planks."
- "Mayor, I counted. We have 49 bakeries. It hurts to look at."
- Up to five are open at once. They do not expire and can be dismissed. Rewards: coins, materials, XP, a temporary happiness lift, a temporary city-wide boost, sometimes a unique decoration.
- Most are generated from templates that look at your actual city. Some are hand-written story chains from Dindelflute and the council.
- Clicking any walking citizen shows a name and a thought, which often hints at a local need or risk.

### 6.8 Breakdowns and minigames (Core)

Buildings occasionally break. Fixing one is a 3 to 8 second minigame that cannot really be failed.

- About one every 90 seconds of play, never while you are away. At most three wait at once, no matter how big the city is.
- A broken building runs at half output. If you ignore it, the city repairs it by itself after three minutes.
- Fixing it yourself is rewarded: the building and its neighbours are **Overclocked** (×3 for 60 seconds), plus XP and coins. Breakdowns are opportunities.
- Ten repair minigames at launch, matched to building families, plus two emergency minigames for trouble (section 6.9). The list is in `CONTENT.md`.
- Automation: Repair Depots fix things in their radius, and the Chief Engineer advisor eventually fixes everything. Rare **golden breakdowns** with big rewards remain for players who enjoy the minigames.

### 6.9 Trouble: negative events and disasters (Core)

This is the heart of the management layer. Without it there would be nothing to rule.

**The City Watch.** One panel with five risk gauges: Fire, Crime, Illness, Traffic and Unrest. Each gauge is simply the share of your city that is not protected against that risk, and each has a one-line hint ("42% of buildings have no fire cover"). A risk overlay shows the unprotected areas on the map. Lowering the gauges is the management game.

**Protection.** Every civic coverage building does two jobs: it fulfils a need (a bonus) and it protects its radius against the matching trouble.

| Cover | Protects against |
|---|---|
| Safety (Fire Station, Police Station) | Fires, crime waves |
| Health (Clinic, Hospital) | Flu waves, epidemics |
| Water (Well, Water Tower, Pumping Station) | Burst pipes, drought effects, floods |
| Transit and roads | Traffic jams |
| Leisure, Culture and general happiness | Unrest and strikes |

**Small troubles** are local and fairly frequent: a fire in an unprotected building, a crime wave in a shopping street, a flu in a district, a traffic jam, a burst pipe, pests on the fields, a brownout when power is short. Each lasts a few minutes, lowers output or happiness in its area, and has a simple answer: a quick minigame, an action, or nothing at all if emergency crews are in range. They strike **unprotected** areas; a well-covered city sees few.

**Disasters** are rare, city-scale set pieces unlocked by rank: thunderstorm, heatwave, flood, blackout, market crash, epidemic, earthquake, tornado, meteor, and at Madness ranks a giant pigeon and mischievous UFOs. Each has three phases:

1. **Warning.** The sky darkens, a siren sounds, Dindelflute or the Safety Chief speaks up. There is always time to prepare (a "Batten down" action, a quick purchase, or simply having cover).
2. **Impact.** Buildings in the affected area can become **Damaged**: they stop working and look the part (dark windows, soot, cracks, floodwater).
3. **Recovery.** Repair by clicking (a small cost), with "Repair all", through crews from depots and stations in range, or by waiting: everything repairs itself for free eventually.

**Silver linings.** Every disaster leaves something good: a relief payment (larger with an Insurance Office), a **Rebuild Boom** (+25% production for a few minutes after the last repair), and often a themed gift (rain helps the farms, a meteor leaves a deposit, the giant pigeon drops a golden feather). A disaster handled well ends roughly even. A disaster ignored costs a few minutes of reduced income.

**Mayor's Dilemmas (Extended).** Every so often a decision card arrives with two or three options, each with a trade-off. "The workers want a raise." "A circus wants the park for a week." "A film crew wants to blow up a warehouse. Tastefully." There is no wrong answer, only different ones.

**A trouble level** can be chosen per city: Calm, Normal or Mayhem. Sandbox mode has none. **(Q 53)**

The rules that keep all of this fair are in section 8.

### 6.10 Power (Core, simple)

One city-wide number: supply versus demand. Powered buildings produce double. If supply covers 70% of demand, the bonus is 70% of double. Below 50% supply the city has **brownouts**: lights flicker at night and homes lose some happiness until supply catches up. Power buildings escalate from windmills to a fusion reactor to something silly.

### 6.11 Materials and production chains (Core, simple)

- Eleven materials in five tiers: Food, Wood, Stone → Planks, Bricks, Ore → Steel, Glass, Goods → Tech → Stardust.
- Producers make them, processors convert them, the city stockpile holds them. There is no logistics simulation: one shared stockpile, no trucks to route.
- Uses: building costs for higher tiers, upgrades, landmark stages, requests, repairs after disasters, feeding and supplying citizens, and selling.
- If a processor lacks input it slows down proportionally. If storage is full, the surplus is sold automatically.
- **Food is a real need.** If the city produces less Food than its citizens eat, they go hungry and happiness drops until supply recovers. Nobody leaves and nobody starves; they grumble.
- A **City Ledger** screen shows every flow in green or amber, with a one-line hint for each amber line ("Build 2 more sawmills").

### 6.12 City Rank (Core)

The spine of progression. Twelve ranks, then endless Madness Levels. **There is no hard end.**

Hamlet → Village → Town → Borough → City → Big City → Metropolis → Megacity → Megalopolis → Gigalopolis → Ecumenopolis → **Absolute Madness** → Madness Level 2, 3, 4…

Each rank needs a population and one or two other goals, and each one celebrates loudly: fireworks, a new Town Hall look at some ranks, a global multiplier, new buildings, and usually one new system. Ranks are how the game stays simple: nothing is shown before it is needed. A first playthrough reaches Absolute Madness, and with it the Prestige threshold, after about 30 to 35 hours of play.

### 6.13 Upgrades (Core)

A shop of one-time purchases in the Cookie Clicker tradition: type upgrades, global upgrades, synergy upgrades, click and bubble upgrades, resilience upgrades. Around 400, most generated from tier tables, some unique and funny. New ones appear as you approach being able to afford them.

### 6.14 Mayor level and the Master Plan (Core)

- Almost everything gives Mayor XP. Each level gives a Mayor Point.
- The **Master Plan** is the massive skill tree: around 350 nodes in eight branches around a central node, with an outer "Madness" ring of game-changing keystones. Details in `SKILL_TREE.md`.
- Respec is free. Experimenting is encouraged.

### 6.15 City Council: advisors (Extended)

Twelve characters with portraits, each hired once and levelled up. Each owns one area and one automation.

Examples: Penny Pinchworth, Treasurer (collects bubbles for you). Rusty Sprocket, Chief Engineer (auto-repair). Chief Barnaby Whistle, Safety Chief (sends emergency crews, longer disaster warnings). Flora Greenthumb, Head Gardener (beauty and auto-harvest). Full list in `CONTENT.md`.

### 6.16 Policies (Extended)

Cards you slot into a few policy slots at the Town Hall. Each is a clear bonus, some with a trade-off. Slots unlock with rank. Swapping is free. About thirty cards, including a safety set (fire drills, neighbourhood watch, a rainy-day fund).

### 6.17 Random events, weather and festivals (Extended)

Random events come from one deck with **good and bad cards**.

- **The blimp.** Drifts across the map now and then. Click it for a gift: a coin burst, a short frenzy, materials or a Mayor Point.
- **Festivals.** Started by the player with a cooldown. Confetti, stalls, a parade on your longest road, fireworks if it is night, and a city-wide boost for a few minutes.
- **Good surprises.** Market day, tourist buses, a food truck, a film crew, a meteor shower to click, a rainbow.
- **Bad surprises.** A tax audit, pothole season, a grumpy inspector, a paperwork storm. Small, short, and usually with a way to shrug them off.
- **Weather.** Sun, clouds, rain, thunderstorm, fog. Mostly visual with small themed effects in both directions (rain helps farms and slows shoppers; sun helps solar and shops and raises fire risk).
- **Seasons** are a strong candidate for a post-release update.

### 6.18 Landmarks (Extended)

Seventeen unique wonders. Each is a long project: place the foundation, then deliver coins and materials in stages while scaffolding rises. Each gives a city-wide bonus and a showpiece with its own animation (a turning Ferris wheel, a rocket launch, a lighthouse beam). Several also protect: the Rubber Duck Colossus scares the giant pigeon away.

### 6.19 Prestige: a second city (COMING SOON, after 0.0.1)

Prestige is **not part of 0.0.1**. It ships as a later update and is shown in the game as **"COMING SOON"**.

The design direction, agreed with the owner:

- **No wipe.** Your first city stays exactly as it is.
- Reaching **Prestige Level 1** takes a while: it is earned by reaching Absolute Madness, about 30 to 35 hours in.
- Prestiging **unlocks a second city in a different theme**, with its own building set and look. Candidate themes: Steampunk, Medieval, Wild West, Cyberpunk. Each theme needs a large amount of new art, which is why this is an update of its own.
- Cities strengthen each other with permanent bonuses. Further Prestige Levels unlock further themed cities.

In 0.0.1: a Prestige panel with a teaser and the "COMING SOON" banner, and a progress bar toward Prestige Level 1. Progress made now counts when the update arrives. **(Q 56)** The save format and the content system are prepared for several cities and themes from the first version, so the update does not break saves.

### 6.20 Automation and idle income (Core)

- Everything you do by hand early can be automated later, in this order: collecting, harvesting, repairing, dispatching crews, evolving homes, selling surplus, building from blueprints. Automation works **while you play**.
- **Idle income is deliberately very low.** When you are away the city earns only a small share of what it earns while you play: **1% at the start, upgradeable to a maximum of 25%.**
- **Idle income starts after 2 hours away.** As understood: a closed or hidden game earns nothing for the first 2 hours and the idle rate after that; a game left open but untouched keeps running normally for up to 2 hours and then drops to the idle rate until you return. **(Q 5a asks you to confirm this reading.)**
- Nothing bad happens while you are away: no breakdowns, no trouble, no disasters.
- A "Welcome back" panel shows what was earned, with a comment from Dindelflute.
- **Mayor's Momentum (Extended):** a meter that fills as you play hands-on and gives up to ×2 income. It fades over a few minutes when you stop.

### 6.21 Achievements, album and statistics (Extended)

- About 150 achievements, each worth a small permanent bonus. Some are secret and silly. One family is about surviving trouble in style.
- The **City Album** records every building and decoration you have placed, with flavour text. Completed pages give small bonuses.
- A statistics screen with lifetime numbers.

### 6.22 Photo mode (Extended)

Hide the interface, choose the time of day, and export a crisp PNG of the view or of the whole city. A giant pixel city is something people share.

### 6.23 Sandbox mode (Stretch)

A separate save type with unlimited coins, everything unlocked and no trouble, for pure building. No achievements.

### 6.24 Personalisation (Stretch)

Name the city, pick the flag colours that fly on the Town Hall, name districts with signposts.

## 7. Liveliness

The city must look busy without the player doing anything. All of this is cosmetic and costs nothing in the simulation.

| Layer | Things that move |
|---|---|
| Ground | Citizens on pavements (varied people, later children, dogs, joggers), cars, buses, delivery trucks, fire engines racing to a fire, boats, trains |
| Buildings | Chimney smoke, turbine rotors, fountains, flags, crop growth, construction pop-in, Ferris wheel, lighthouse beam, neon signs at night |
| Sky | Cloud shadows, gulls, the blimp, planes with shadows, fireworks, weather, storm fronts rolling in |
| Light | Day and night grade, lit windows in two patterns, street lamps, headlights, glows, lightning flashes |
| Trouble | Flames and dark smoke, flood water, protest signs at the Town Hall, repair crews and scaffolding |
| Feedback | Coins flying to the counter, floating numbers, confetti on rank-ups, sparkles on Overclocked buildings |
| Far zoom | Traffic as moving light dots, beacons blinking, window lights twinkling, cloud shadows, smoke plumes over a district in trouble |

## 8. The fair-trouble rules

Negative effects are part of the game. These rules keep them from ever feeling depressing. They are hard rules for design and code review.

1. **Nothing built is ever destroyed.** Buildings can be Damaged (out of service, visibly so) and are always repairable. Decorations, roads and layouts are never touched.
2. **Progress never goes backwards.** No loss of population, City Rank, upgrades, skill points, land, homes' tiers or achievements.
3. **Every setback is temporary.** Everything repairs or resolves by itself if ignored. Acting only makes it faster and cheaper.
4. **Every setback has an answer:** prevention (cover, upgrades, policies), a response (an action or a short minigame) and a recovery (repair). The player is never just a spectator.
5. **Disasters are announced.** There is always a warning phase with time to react.
6. **Bounded harm.** Only one disaster at a time, with a calm period after each. At most about a tenth of the city is Damaged at once. Happiness cannot push production below ×0.6. A coin loss is never more than a few minutes of income.
7. **There is always a silver lining:** relief money, a Rebuild Boom, a gift, a joke.
8. **Never while you are away.** Trouble starts only when you are at the game, and never during the tutorial (apart from its scripted lessons), a minigame, or the first minutes after loading.
9. **Layout is never punished.** No negative adjacency. Risk depends on protection, not on where you put things.
10. **Experimenting is free.** Move, demolish and respec cost nothing.

## 9. How each system survives a giant city

| System | With 100,000+ buildings |
|---|---|
| Income | Summed per building type, not per building. Constant cost per tick. |
| Bubbles | Capped per screen. A bubble then stands for a whole neighbourhood. Automation removes them. |
| Breakdowns | Global cap. Frequency does not grow with city size. |
| Trouble and disasters | Risk is a per-type share kept up to date as you build. Targets are sampled, never scanned. Damage is capped as a share of the city, and "Repair all" and crews handle the numbers. |
| Needs and synergy | Recalculated only when something nearby changes. |
| Citizens and traffic | Only simulated near the camera, with a budget. At far zoom they become light dots. |
| Building by hand | Brushes, blueprints, area tools, drones. |
| Requests and dilemmas | Always a handful. They scale their numbers to the city. |
| Rendering | GPU instancing near, pre-rendered district tiles far. See `ARCHITECTURE.md`. |
| Saving | Compact binary chunks, compressed, written in the background. |

## 10. Not in 0.0.1

Prestige and themed second cities (shown as "COMING SOON"), Electron and Steam integration, cloud saves, seasons, multiplayer or visiting other cities, mod support, controller support, a phone layout, languages beyond English (the text system is ready for them).

## 11. Glossary

| Term | Meaning |
|---|---|
| Tile | 16×16 art pixels. The unit of the building grid. |
| Chunk | 16×16 tiles. The unit of terrain painting and of a land plot. |
| Region | 4×4 chunks. The unit of far-zoom rendering. |
| Footprint | The tiles a building occupies. |
| Synergy | A bonus from specific neighbours within a radius. |
| Aura / cover | The area a civic building or decoration affects and protects. |
| Overclock | A temporary ×3 output boost after a manual repair. |
| Bubble | A clickable bonus floating over a building. |
| Evolution | A home moving to its next tier. |
| Type upgrade | A one-time purchase that improves every building of a type. |
| Count milestone | A ×2 for a type when you own enough of it. |
| Trouble | Any negative event. Small troubles are local; disasters are city-scale and announced. |
| Damaged | A building knocked out of service by trouble until it is repaired. Never destroyed. |
| City Watch | The panel with the five risk gauges and everything currently going wrong. |
| Rebuild Boom | A short production bonus after recovering from a disaster. |
| Idle income | The small share of income earned while away: 1% to 25%, starting after 2 hours. |
| Prestige | Unlocking a second, differently themed city without losing the first. Coming after 0.0.1. |
