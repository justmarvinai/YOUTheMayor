# Mayor Madness: Game Design Document

Status: **proposed**. Nothing here is final until the answers in `USER_QUESTIONS.md` are in. Items marked **(Q n)** depend on a question.

Related documents: `CONTENT.md` (every building, item and list), `ECONOMY.md` (formulas and pacing), `SKILL_TREE.md`, `TUTORIAL.md`, `UI_UX.md`, `ARCHITECTURE.md`, `art/ART_INSTRUCTIONS.md`.

---

## 1. The game in one page

**Mayor Madness** is a cozy, inflated incremental city builder for the browser (later Steam). The eccentric former mayor, Dindelflute, hands you the keys to a sleepy hamlet. You place buildings on a top-down pixel-art map, earn coins, buy upgrades, fulfil your citizens' wishes and expand, until the hamlet is an absurd, endless megacity that is alive at every zoom level.

- **Genre:** incremental / idle with a light management layer.
- **View:** 3/4 top-down pixel art on a 16 px tile grid, exactly as defined in the art bible.
- **Session shape:** playable in 5-minute check-ins or 2-hour building sessions. It earns while you are away.
- **Platform:** desktop browser, deployed on Vercel. Electron and Steam come after 0.0.1.
- **Audience:** people who like Cookie Clicker-style growth and people who like decorating a city, in the same game.

What makes it different from other idle games: the numbers are attached to a place. Every upgrade is visible in a city you designed, and the city has no size limit.

## 2. Design pillars

Every feature is checked against these six. If a feature fights a pillar, the feature changes.

1. **Madness of scale.** The city has no cap. Every system must work with 50 buildings and with 500,000.
2. **Numbers go up.** There is always something affordable soon. Bonuses multiply each other. Coins reach absurd magnitudes.
3. **Alive at every zoom.** People, traffic, smoke, lights, weather and sky life. Zooming all the way out is a reward.
4. **Carrots, never sticks.** Needs, adjacency and repairs are bonuses. Nothing decays, nobody leaves, nothing is ever lost.
5. **Your city, your way.** Free placement. Optimal layouts exist but are optional. Decoration is a first-class activity.
6. **Hand-made by code.** All world art follows the art bible and looks like one hand drew it.

A seventh, quieter rule: **simple first.** One new idea is introduced at a time, and each system has one screen and one sentence that explains it.

## 3. Tone

Warm, playful, a little absurd. The early game is a storybook village. As the city grows, the content gets stranger: a hamster-wheel power station, a statue of Dindelflute that he commissioned himself, a space elevator, a colossal rubber duck. The humour is in names, flavour text, citizen requests and Dindelflute's commentary. Family friendly. **(Q 1, Q 51)**

## 4. Core loops

| Loop | Length | What the player does | What they get |
|---|---|---|---|
| Touch | seconds | Pop bonus bubbles, play a repair minigame, click the blimp, place a building | Coins, a boost, a satisfying sound and animation |
| Build | minutes | Spend coins on buildings, upgrades and land; answer a citizen request | Higher income, a prettier city, new requests |
| Grow | a session | Reach the next City Rank, unlock a building family, spend Mayor Points, start a landmark | New mechanics and content |
| Legacy | days and weeks | Win re-elections, fill the City Charter, finish landmarks and the album, sculpt the megacity | Permanent multipliers and bragging rights |

Active and idle play both work. Idle income never stops. Active play adds bonuses on top (bubbles, repairs, events, momentum), which makes it roughly three to five times faster than idling. **(Q 5)**

## 5. The first hour

This is the experience the tutorial and the early balance must produce.

| Time | What happens |
|---|---|
| 0:00 | Title screen. New City. Dindelflute hands over the key in front of the Town Hall. |
| 0:01 | Pan and zoom. Lay a road. Place three cottages. Citizens move in and start walking around. |
| 0:03 | First coins. Pop rent bubbles. Buy a farm field, watch it grow, harvest it. |
| 0:06 | Market stall turns food into coins. First type upgrade. First decoration with its small bonus. |
| 0:10 | **Village.** Lumber camp and quarry. The workshop breaks down (scripted) and the first minigame fixes it. |
| 0:20 | A fountain satisfies a need and a cottage evolves into a townhouse. First land plot bought. |
| 0:40 | **Town.** Skill tree opens. Wind turbine and power. The requests board. First advisor hired. |
| 1:00 | Around 80 buildings, a few thousand coins per second, automation starting. The player knows every core system and has a long list of things they want next. |

## 6. Systems

Each system has a priority: **Core** (the game does not work without it), **Extended** (planned for 0.0.1), **Stretch** (0.0.1 if time allows, otherwise later).

### 6.1 World and land (Core)

- The world is an **infinite, seeded, procedurally generated landscape**: meadows, forests, lakes, rivers, beaches and sea, painted per pixel with smooth coasts as in the art reference. **(Q 13)**
- Terrain matters lightly: fishing huts need a coast, lumber camps like nearby trees, quarries and mines are stronger on deposit tiles. Bridges cross water. A late-game tool fills water and digs ponds. **(Q 16)**
- **Land plots.** You start with a 48×48 tile area around the Town Hall. More land is bought one 16×16 plot at a time, each a little more expensive than the last. Unowned land is visible and beautiful, but you cannot build there yet. Plots can contain small surprises (a deposit, a ruin, a hidden gift). **(Q 8)**
- Far from the start, the landscape changes into other **biomes** (desert, snow) with their own buildings and decorations. **(Q 14)**
- A day lasts 12 real minutes with dawn, day, dusk and night. Windows, lamps and headlights come on at night. **(Q 41)**

### 6.2 Building and placement (Core)

- Pick from the build bar, see a ghost, click to place. Buildings pop in with the squash animation from the art bible.
- **Placement is free.** No building requires a road, power line or pipe to function. **(Q 7)**
- The ghost shows what this exact spot would yield ("+35% from 2 farms, +25% road") before you click. This is how optional optimisation is taught without a manual.
- **Move is free. Demolish refunds 100%.** Experimenting costs nothing.
- **Tools for scale** arrive as the city grows, because nobody should click 10,000 times:
  - Drag to paint roads, paths, fences and hedges (auto-tiling).
  - Line and area brushes that place many buildings in one drag (Borough rank).
  - **Blueprints:** save any rectangle of your city as a stamp and paste it elsewhere for the summed cost (Borough rank).
  - Area upgrade and area evolve brushes.
  - Construction Drones that fill in a queued blueprint by themselves (Madness tier).
- Undo for the last placement actions.

### 6.3 Currencies and stats (Core)

| Name | What it is | Where it comes from | What it is for |
|---|---|---|---|
| **Coins** | The main currency. Grows to absurd numbers. | Rent, shops, selling materials, events | Buildings, upgrades, land, advisors |
| **Population** | Number of citizens | Homes | City Rank, shop customers |
| **Happiness** | 0 to 100%, city-wide | Fulfilled needs | A global production multiplier |
| **Power** | Supply and demand, no stockpile | Power buildings | Doubles the output of powered buildings |
| **Materials** | Stockpiled goods in tiers | Production buildings | Building costs, processing, requests, selling |
| **Mayor XP / Level** | Your personal level | Almost every action | Mayor Points |
| **Mayor Points** | Skill currency | Levels, ranks, achievements | The Master Plan skill tree |
| **Approval** | A meter that fills over a term | Requests, repairs, needs, milestones | Triggers a re-election |
| **Golden Keys** | Prestige currency | Re-elections | The City Charter (permanent perks) |

### 6.4 Buildings (Core)

Around 110 functional building types plus 17 landmarks, in seven families, unlocked by City Rank. The full list is in `CONTENT.md`.

| Family | Role | Examples |
|---|---|---|
| **Homes** | Population and rent. Evolve in place when needs are met. | Cottage, Townhouse, Apartments, Glass Tower, Arcology |
| **Shops** | Coins. Earn more with more residents nearby. | Market Stall, Bakery, Cinema, Mall |
| **Industry** | Materials. Raw producers and processors. | Farm, Lumber Camp, Sawmill, Steel Mill |
| **Civic** | Satisfy needs in a radius. | Fountain, School, Clinic, Theatre, Bus Stop |
| **Power and storage** | Power supply, material storage, trade. | Wind Turbine, Solar Farm, Warehouse, Harbour |
| **Landmarks** | One per city, huge, built in stages, city-wide bonus. | Clock Tower, Ferris Wheel, Space Elevator |
| **Decor and nature** | Beauty in a small radius. Hundreds of items. | Trees, benches, statues, hedges, plazas |

Design rules for buildings:

- Each building does one thing that fits in one sentence.
- Homes are the only buildings with per-building levels (they evolve and change sprite). Everything else improves through **type-wide upgrades** ("all Bakeries ×2") and **count milestones** (own 10, 25, 50, 100… of a type for ×2 each). This keeps a 100,000-building city manageable.
- Costs rise per type with each one you own. Decorations and roads have flat prices so creativity is never taxed.

### 6.5 Synergy: the optional puzzle (Core)

Buildings and decorations give bonuses to specific neighbours within a radius.

- Examples: a bakery earns more near farms. A shop earns more with more residents nearby. A lumber camp works faster near trees. Homes are happier near parks. A building next to a road gets a delivery bonus. Decorations raise Beauty, which lifts rent and shop tips.
- **There are no negative adjacencies.** No pollution, noise or crime. A factory next to a house costs nothing; it just gains nothing. **(Q 10)**
- Bonuses have caps and diminishing returns, so a messy city still does well and a tuned city does better, but never ten times better.
- Overlays show coverage and synergy lines on demand.

### 6.6 Needs and happiness (Core)

Citizens have needs. A fulfilled need is a bonus. An unfulfilled need is simply a missing bonus.

- **Coverage needs** are met by a civic building within range of a home: Water, Leisure, Education, Health, Safety, Culture, Transit, Shopping.
- **Supply needs** are city-wide: Food, Goods, Power. They are met when the city produces what its population consumes.
- **Beauty** comes from decorations and nature near the home.
- Each met need raises that home's happiness. Happier homes pay more rent.
- **Evolution:** when enough needs are met, a home can evolve to the next tier (Cottage → Townhouse → Apartments → Tower → …) for a fee. Later this can be automated.
- The city's average happiness is a global production multiplier, from ×1.0 (nothing met) to ×2.0 (everything met), and higher through the skill tree. It never drops below ×1.0.
- New needs appear one at a time as the city ranks up.

### 6.7 Wants: the requests board (Extended)

Citizens also ask for things. Requests are small quests with funny writing.

- "My kids have nowhere to play. Could we get a playground near Elm Corner?"
- "The festival committee needs 500 planks."
- "Mayor, I counted. We have 49 bakeries. It hurts to look at."
- Up to five are open at once. They never expire and can be dismissed for free. Rewards: coins, materials, XP, Approval, a temporary city-wide boost, sometimes a unique decoration.
- Most are generated from templates that look at your actual city. Some are hand-written story chains from Dindelflute and the council.
- Clicking any walking citizen shows a name and a thought, which often hints at a local need.

### 6.8 Breakdowns and minigames (Core)

Buildings occasionally break. Fixing one is a 3 to 8 second minigame that cannot really be failed.

- Only while you are playing, never offline. A small cap on how many can be open at once (1 early, 3 later), no matter how big the city is. **(Q 43)**
- A broken building runs at half output. If you ignore it, the city repairs it by itself after three minutes.
- Fixing it yourself is rewarded: the building and its neighbours are **Overclocked** (×3 for 60 seconds), plus XP and coins. Breakdowns are opportunities.
- Ten minigames at launch, matched to building families: tighten the bolts, match the wires, stop the needle in the green, twist the pipes, scrub the grime, shoo the crows, repeat the lights, pump the handle, sort the parcels, flip the fuses. **(Q 44)**
- Automation: Repair Depots fix things in their radius, and the Chief Engineer advisor eventually fixes everything. Rare **golden breakdowns** with big rewards remain for players who enjoy the minigames.

### 6.9 Power (Core, simple)

One city-wide number: supply versus demand. Powered buildings produce double. If supply covers 70% of demand, the bonus is 70% of double. Nothing ever switches off. Power buildings escalate from windmills to a fusion reactor to something silly.

### 6.10 Materials and production chains (Core, simple)

- Eleven materials in five tiers **(Q 9)**: Food, Wood, Stone → Planks, Bricks, Ore → Steel, Glass, Goods → Tech → Stardust.
- Producers make them, processors convert them, the city stockpile holds them. There is no logistics simulation: one shared stockpile, no trucks to route.
- Uses: building costs for higher tiers, upgrades, landmark stages, requests, feeding and supplying citizens, and selling.
- If a processor lacks input it slows down proportionally. If storage is full, the surplus is sold automatically. Nothing is wasted.
- A **City Ledger** screen shows every flow in green or amber, with a one-line hint for each amber line ("Build 2 more sawmills").

### 6.11 City Rank (Core)

The spine of progression. Twelve ranks, then endless Madness Levels.

Hamlet → Village → Town → Borough → City → Big City → Metropolis → Megacity → Megalopolis → Gigalopolis → Ecumenopolis → **Absolute Madness** → Madness Level 2, 3, 4…

Each rank needs a population and one or two other goals, and each one celebrates loudly: fireworks, a new Town Hall look at some ranks, a global multiplier, new buildings, and usually one new system. Ranks are how the game stays simple: nothing is shown before it is needed.

### 6.12 Upgrades (Core)

A shop of one-time purchases in the Cookie Clicker tradition: type upgrades, global upgrades, synergy upgrades, click and bubble upgrades, offline upgrades. Around 400, most generated from tier tables, some unique and funny. New ones appear as you approach being able to afford them.

### 6.13 Mayor level and the Master Plan (Core)

- Almost everything gives Mayor XP. Each level gives a Mayor Point.
- The **Master Plan** is the massive skill tree: around 350 nodes in eight branches around a central node, with an outer "Madness" ring of game-changing keystones. Details in `SKILL_TREE.md`.
- Respec is free. Experimenting is encouraged.

### 6.14 City Council: advisors (Extended)

Twelve characters with portraits, each hired once and levelled up. Each owns one area and one automation.

Examples: Penny Pinchworth, Treasurer (collects bubbles for you). Rusty Sprocket, Chief Engineer (auto-repair). Flora Greenthumb, Head Gardener (beauty and auto-harvest). Brick Masonby, Master Builder (cheaper building, auto-evolve). Full list in `CONTENT.md`.

### 6.15 Policies (Extended)

Cards you slot into a few policy slots at the Town Hall. Each is a clear bonus, some with a mild trade-off between two bonuses. Slots unlock with rank. Swapping is free. About thirty cards.

### 6.16 Events, weather and festivals (Extended)

- **The blimp.** Drifts across the map now and then. Click it for a gift: a coin burst, a short frenzy, materials or a Mayor Point.
- **Festivals.** Started by the player with a cooldown. Confetti, stalls, a parade on your longest road, fireworks if it is night, and a city-wide boost for a few minutes.
- **Visitors and oddities.** Tourist buses, a food truck, a film crew, a meteor shower, and at Madness ranks a UFO.
- **Weather.** Sun, clouds, rain, thunderstorm, fog. Mostly visual, with small themed bonuses (rain helps farms, sun helps solar and shops). Never a penalty.
- **Seasons** are a strong candidate for the first post-release update. **(Q 17)**

### 6.17 Landmarks (Extended)

Seventeen unique wonders. Each is a long project: place the foundation, then deliver coins and materials in stages while scaffolding rises. Each gives a city-wide bonus and a showpiece with its own animation (a turning Ferris wheel, a rocket launch, a lighthouse beam).

### 6.18 Re-election and the City Charter (Extended)

The prestige layer, **without a wipe**. **(Q 2)**

- Approval fills through play. When it is full you can call an election. You always win; the margin depends on how well the city is doing.
- A win starts a new **term**: Golden Keys to spend on permanent Charter perks, a term multiplier, a parade, and a new set of term goals. The city stays exactly as it is.
- Each term's Approval requirement is larger, so elections stay a milestone.

### 6.19 Automation and offline progress (Core)

- Everything you do by hand early can be automated later, in this order: collecting, harvesting, repairing, evolving homes, selling surplus, building from blueprints.
- **Offline:** when you return, a "While you were away" panel shows what was earned. Base: 50% efficiency for up to 2 hours, upgradeable to 100% and several days. No breakdowns and no missed opportunities while away.
- **Mayor's Momentum (Extended):** a meter that fills as you play actively and gives up to ×2 income. It fades slowly when you stop. It is a bonus for playing, not a penalty for leaving.

### 6.20 Achievements, album and statistics (Extended)

- About 150 achievements, each worth a small permanent bonus. Some are secret and silly.
- The **City Album** records every building and decoration you have placed, with flavour text. Completed pages give small bonuses.
- A statistics screen with lifetime numbers.

### 6.21 Photo mode (Extended)

Hide the interface, choose the time of day, and export a crisp PNG of the view or of the whole city. A giant pixel city is something people share.

### 6.22 Sandbox mode (Stretch) **(Q 11)**

A separate save type with unlimited coins and everything unlocked, for pure building. No achievements.

### 6.23 Personalisation (Stretch)

Name the city, pick the flag colours that fly on the Town Hall, name districts with signposts.

## 7. Liveliness

The city must look busy without the player doing anything. All of this is cosmetic and costs nothing in the simulation.

| Layer | Things that move |
|---|---|
| Ground | Citizens on pavements (varied people, later children, dogs, joggers), cars, buses, delivery trucks, boats, trains |
| Buildings | Chimney smoke, turbine rotors, fountains, flags, crop growth, construction pop-in, Ferris wheel, lighthouse beam, neon signs at night |
| Sky | Cloud shadows, gulls, the blimp, planes with shadows, fireworks, weather |
| Light | Day and night grade, lit windows in two patterns, street lamps, headlights, glows |
| Feedback | Coins flying to the counter, floating numbers, confetti on rank-ups, sparkles on Overclocked buildings |
| Far zoom | Traffic as moving light dots, beacons blinking, window lights twinkling, cloud shadows, district-sized smoke |

## 8. The "never punish" rules

These are hard rules for design and code review.

1. No stat ever falls below its base value. Bonuses are added, never removed below ×1.
2. Nothing is destroyed, stolen, burnt down or abandoned.
3. Nothing expires. Requests wait forever. Bubbles and harvests collect themselves at normal value if ignored.
4. Being away is never worse than not having played. Breakdowns and timed events only happen during play.
5. Move and demolish are free and fully refunded.
6. Respec is free.
7. Every minigame can be completed by anyone, in seconds.
8. No placement is forbidden for efficiency reasons. Only physical rules apply: inside owned land, not on top of something else, right terrain for the few terrain-bound buildings.

## 9. How each system survives a giant city

| System | With 100,000+ buildings |
|---|---|
| Income | Summed per building type, not per building. Constant cost per tick. |
| Bubbles | Capped per screen. A bubble then stands for a whole neighbourhood. Automation removes them. |
| Breakdowns | Global cap. Frequency does not grow with city size. |
| Needs and synergy | Recalculated only when something nearby changes. |
| Citizens and traffic | Only simulated near the camera, with a budget. At far zoom they become light dots. |
| Building by hand | Brushes, blueprints, area tools, drones. |
| Requests | Always at most five. They scale their numbers to the city. |
| Rendering | GPU instancing near, pre-rendered district tiles far. See `ARCHITECTURE.md`. |
| Saving | Compact binary chunks, compressed, written in the background. |

## 10. Not in 0.0.1

Electron and Steam integration, cloud saves, seasons, several cities in one region, multiplayer or visiting other cities, mod support, controller support, a phone layout, languages beyond English (the text system is ready for them).

## 11. Glossary

| Term | Meaning |
|---|---|
| Tile | 16×16 art pixels. The unit of the building grid. |
| Chunk | 16×16 tiles. The unit of terrain painting and of a land plot. |
| Region | 4×4 chunks. The unit of far-zoom rendering. |
| Footprint | The tiles a building occupies. |
| Synergy | A bonus from specific neighbours within a radius. |
| Aura | The area a civic building or decoration affects. |
| Overclock | A temporary ×3 output boost after a manual repair. |
| Bubble | A clickable bonus floating over a building. |
| Evolution | A home moving to its next tier. |
| Type upgrade | A one-time purchase that improves every building of a type. |
| Count milestone | A ×2 for a type when you own enough of it. |
| Term | The period between two re-elections. |
