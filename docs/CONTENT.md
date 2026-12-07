# Mayor Madness: Content Bible

Status: **accepted** as the content target for version 0.0.1 (owner's answers of 2026-12-06). Names, sizes and unlock ranks are first drafts and will move during balancing. Numbers live in `ECONOMY.md`.

How to read the tables:

- **Size** is the footprint in tiles, width × depth. Sprites are taller than their footprint within the art bible's height budget.
- **Rank** is the City Rank that unlocks it: 1 Hamlet, 2 Village, 3 Town, 4 Borough, 5 City, 6 Big City, 7 Metropolis, 8 Megacity, 9 Megalopolis, 10 Gigalopolis, 11 Ecumenopolis, 12 Absolute Madness.
- **Look** is the one feature that identifies it at 1× zoom, as the art bible requires for every building.
- ✔ means the sprite already exists in the prototype art. ✔ M3, ✔ M4 and so on mark sprites drawn since, in that milestone.

Totals: about 115 functional buildings, 17 landmarks, 250+ decorations, 10 road and path types, 12 minigames, 10 disasters.

---

## 1. Homes

### Evolution line (all 2×2, evolve in place)

| Tier | Name | Rank | Needs met to evolve into it | Look | Variants |
|---|---|---|---|---|---|
| 1 | Cottage ✔ | 1 | none | Side-gabled shingle roof, chimney, flower boxes | 5 |
| 2 | Townhouse ✔ | 2 | 2 | Front gable, shutters, door canopy | 4 |
| 3 | Apartments ✔ | 4 | 4 | Flat roof with water tank, balconies, shop awning | 4 |
| 4 | Glass Tower ✔ | 6 | 6 | Curtain wall, terrace ring, helipad, beacon | 3 |
| 5 | Sky Garden Tower | 8 | 8 | Stepped tower with hanging gardens on every setback | 3 |
| 6 | Spire of Tomorrow | 10 | 10 | Tapered white tower, glowing rings, antenna | 3 |

### Special homes (placed directly)

| Name | Size | Rank | Does | Look |
|---|---|---|---|---|
| Farmhouse | 2×2 | 2 | Home that boosts nearby farms | Barn-red walls, hay loft door |
| Log Cabin | 2×2 | 2 | Happier near trees | Log walls, stone chimney, woodpile |
| Beach Hut | 1×1 | 3 | Tiny home on sand | Striped walls, surfboard |
| Treehouse | 2×2 | 4 | Built in forest without clearing it | House in a canopy, rope ladder |
| Houseboat | 2×1 | 5 | Home on water | Deck, chimney, life ring |
| Mansion | 3×3 | 5 | High rent, loves Beauty | Hedged garden, fountain, turrets |
| Igloo Lodge | 2×2 | 7 | Snow biome home | Dome with warm window |
| Adobe House | 2×2 | 7 | Desert biome home | Flat clay roof, blue door |
| Mega-Block | 4×4 | 9 | Huge population | Courtyard block with sky bridge |
| Arcology | 6×6 | 11 | A city in a building | Glass pyramid over an inner park |

## 2. Shops

Earn coins. More residents nearby means more customers. A Bakery earns more near Farm Fields (decision 76).

| Name | Size | Rank | Look |
|---|---|---|---|
| Lemonade Stand ✔ M4 | 1×1 | 1 | Tiny counter, yellow parasol |
| Market Stall ✔ | 2×2 | 1 | Striped awnings, produce crates |
| Bakery ✔ M4 | 2×2 | 2 | Pretzel sign, warm window, chimney |
| General Store ✔ M4 | 2×2 | 2 | Porch with barrels, hanging sign |
| Café | 2×2 | 3 | Terrace with parasols and tiny tables |
| Grocer | 2×2 | 3 | Fruit crates out front, green awning |
| Bookshop | 2×2 | 3 | Bay window stacked with books |
| Florist | 2×2 | 3 | Buckets of flowers, glass front |
| Pub | 2×2 | 4 | Timber frame, swinging sign, lantern |
| Restaurant | 3×2 | 4 | Long red awning, menu board |
| Toy Shop | 2×2 | 4 | Giant teddy on the roof |
| Ice-Cream Parlour | 2×2 | 4 | Cone on the roof, pastel stripes |
| Bank ✔ | 3×2 | 5 | Columns, pediment, copper dome |
| Cinema | 3×3 | 5 | Marquee with chasing lights |
| Hotel | 3×3 | 5 | Flags, doorman canopy, many windows |
| Department Store | 3×3 | 5 | Corner clock, display windows |
| Supermarket | 4×3 | 5 | Big sign, trolley bay |
| Arcade | 2×2 | 6 | Neon sign that blinks at night |
| Office Block | 2×2 | 6 | Grid facade, rooftop antenna |
| Shopping Mall | 5×4 | 7 | Glass atrium roof, fountain court |
| Casino | 4×4 | 7 | Gold trim, neon crown |
| Corporate HQ | 3×3 | 7 | Dark glass tower with logo band |
| TV Studio | 4×3 | 7 | Satellite dish, tall mast |
| Stock Exchange | 4×3 | 8 | Ticker band that scrolls at night |
| Mega Mall | 6×6 | 10 | Four wings around a glass dome |
| Bank of Infinite Money | 4×4 | 12 | Giant vault door, coin fountain |

## 3. Industry

Produce and process materials.

| Name | Size | Rank | Does | Look |
|---|---|---|---|---|
| Farm Field ✔ | 3×2 | 1 | Food. Four growth stages, several crops. | Fenced soil rows, scarecrow |
| Lumber Camp ✔ M6 | 3×2 | 2 | Wood. Stronger near trees. | Log piles, saw horse, small hut |
| Quarry ✔ M6 | 3×3 | 2 | Stone. Stronger on a deposit. | Stepped pit, wooden crane |
| Sawmill ✔ M6 | 3×2 | 2 | Wood → Planks. Faster near Lumber Camps. | Open shed, spinning blade, plank stack |
| Fishing Hut ✔ M6 | 2×2 | 2 | Food. Needs a coast. | Pier, drying nets, rowing boat |
| Workshop ✔ | 3×2 | 3 | Planks → Goods. Faster near Sawmills. | Sawtooth roof, striped chimney |
| Windmill ✔ M6 | 2×2 | 3 | Boosts farms nearby | Turning sails |
| Orchard | 3×3 | 3 | Food and Beauty | Rows of fruit trees, ladder, baskets |
| Dairy Ranch | 4×3 | 3 | Food | Red barn, paddock with cows |
| Brickworks ✔ M6 | 3×2 | 3 | Stone → Bricks | Twin kiln chimneys, brick stacks |
| Mine | 3×3 | 4 | Ore. Stronger on a deposit. | Headframe wheel, minecart track |
| Steel Mill | 4×3 | 4 | Ore → Steel | Furnace that glows at night |
| Greenhouse | 3×2 | 4 | Food in any biome | Glass roof, plants visible inside |
| Warehouse ✔ M6 | 3×2 | 4 | Raises storage | Curved metal roof, loading dock |
| Trading Post ✔ M6 | 2×2 | 4 | Sells surplus at a better price | Scales sign, crates, awning |
| Glassworks | 3×2 | 5 | Stone → Glass | Round furnace, blue glass panes |
| Factory | 4×3 | 5 | Planks + Steel → Goods | Long sawtooth roof, three stacks |
| Soda Works | 3×2 | 5 | Food → Goods | Copper tanks, bottle sign |
| Recycling Centre | 3×2 | 6 | Returns some materials from all consumption | Coloured bins, conveyor |
| Electronics Plant | 4×3 | 6 | Glass + Steel → Tech | White box, blue stripe, roof vents |
| Harbour | 5×3 | 6 | Trade and big storage. Needs a coast. | Cranes, containers, a ship |
| Vertical Farm | 2×2 | 7 | Lots of Food on a small footprint | Glass tower with green floors |
| Robotics Lab | 3×3 | 7 | Boosts all industry | Dome with a robot arm |
| Mega Factory | 6×4 | 9 | Mass Goods and Tech | Pipes, many stacks, a rail spur |
| Stardust Collider | 6×6 | 11 | Tech → Stardust | A glowing ring |

Crops for farm fields: Wheat ✔, Pumpkins ✔, Lavender ✔, Corn, Tomatoes, Sunflowers. The crop is picked per field and is cosmetic.

## 4. Civic

Fulfil a need for homes within a radius **and protect that radius against the matching trouble** (see section 14), or provide a city service.

| Name | Size | Rank | Fulfils, protects or does | Look |
|---|---|---|---|---|
| Town Hall ✔ | 4×3 | 1 | The city centre. Changes look at ranks 5 and 9. | Clock tower, flag |
| Well ✔ M4 | 1×1 | 1 | Water (small radius). Protects against burst pipes and drought. | Stone ring, little roof, bucket |
| Fountain Plaza ✔ | 2×2 | 2 | Leisure | Animated fountain |
| Park ✔ M6 | 2×2 | 2 | Leisure and Beauty | Pond, bench, flower beds |
| Playground ✔ M6 | 2×2 | 2 | Leisure | Swing set, slide, sandpit |
| School ✔ M6 | 3×2 | 3 | Education | Bell tower, yard |
| Clinic ✔ M6 | 2×2 | 3 | Health. Protects against flu waves. | Green cross sign |
| Bus Stop ✔ M6 | 1×1 | 3 | Transit (small radius). Protects against traffic jams. | Shelter and sign |
| Tax Office | 2×2 | 3 | Collects bubbles in a radius | Coin sign, tidy columns |
| Bandstand | 2×2 | 3 | Culture | Octagonal roof, bunting |
| Water Tower ✔ M6 | 2×2 | 4 | Water (large radius) | Tank on legs |
| Fire Station | 3×2 | 3 | Safety. Protects against fires and sends fire crews. | Red doors, hose tower |
| Police Station | 3×2 | 4 | Safety. Protects against crime waves. | Blue lamp, notice board |
| Library | 3×2 | 4 | Education | Columns, open-book sign |
| Post Office | 2×2 | 4 | Better request rewards | Red post box, parcel stack |
| Repair Depot | 2×2 | 4 | Auto-repairs breakdowns and Damaged buildings in a radius | Garage door, tool wall, van |
| Weather Station | 2×2 | 4 | Longer disaster warnings and a forecast | Spinning anemometer, radar dish |
| Pumping Station | 2×2 | 4 | Water (large). Protects against floods. | Big pipes, hand wheel |
| Insurance Office | 2×2 | 5 | Bigger relief payments after disasters | Umbrella sign, tidy brick front |
| Grand Park | 4×4 | 5 | Leisure and Beauty (large) | Lake, paths, gazebo |
| Hospital | 4×3 | 5 | Health (large). Protects against epidemics. | Wings, helipad |
| Theatre | 3×3 | 5 | Culture | Marquee, masks emblem |
| High School | 4×3 | 5 | Education (large) | Sports court, clock |
| Sports Field | 4×3 | 5 | Leisure | Pitch, small stand |
| Swimming Pool | 3×2 | 5 | Leisure | Blue pool, slide, loungers |
| Train Station | 5×3 | 5 | Transit (large) | Clock, glass canopy, platform |
| Museum | 4×3 | 6 | Culture (large) | Columns, banners, dinosaur outside |
| University | 5×4 | 6 | Education (huge), more Mayor XP | Quad, clock tower |
| Stadium | 6×5 | 6 | Leisure (huge) | Oval stands, floodlights, moving crowd |
| Zoo | 5×4 | 6 | Leisure and Culture | Enclosures, giraffe above the fence |
| Emergency HQ | 3×3 | 6 | City-wide emergency crews; faster recovery from disasters | Siren tower, helicopter pad, big map window |
| Opera House | 4×4 | 7 | Culture (huge) | Shell roof |
| Observatory | 3×3 | 7 | Education. Early meteor warnings. The dome opens at night. | Dome with slit and telescope |
| Botanical Garden | 4×3 | 7 | Beauty (huge) | Glass palm house |
| Airport | 8×5 | 7 | Transit (city-wide), tourists | Runway, tower, planes taking off |
| Monorail Station | 3×2 | 9 | Transit (huge) | Raised platform, sleek train |

## 5. Power

| Name | Size | Rank | Look |
|---|---|---|---|
| Hamster Wheel Station ✔ M6 | 2×2 | 3 | A giant wheel with a very determined hamster |
| Wind Turbine ✔ | 2×2 | 3 | Three-blade rotor |
| Water Wheel ✔ M6 | 2×2 | 3 | Wheel in the water, mill house (needs a shore) |
| Solar Farm ✔ M6 | 3×2 | 4 | Blue panel rows |
| Coal Plant | 4×3 | 4 | Tall striped stacks, coal heap |
| Gas Plant | 3×3 | 5 | Spherical tanks, pipes |
| Battery Bank | 2×2 | 5 | White cabinets, green lights |
| Hydro Dam | 6×3 | 6 | Curved wall, spillway (needs water) |
| Nuclear Plant | 5×4 | 7 | Two cooling towers with steam |
| Geothermal Plant | 3×3 | 8 | Steam vents, red pipes |
| Fusion Reactor | 5×5 | 9 | Glowing torus under glass |
| Sun Catcher | 6×6 | 11 | A field of mirrors around a blinding tower |

## 6. Landmarks

One of each per city. Built in stages with scaffolding. Each gives a city-wide bonus and has its own animation. Landmarks may exceed the normal height budget (agreed by the owner): only with a footprint of 3×3 or larger, and each one is checked in a street scene.

| Name | Size | Rank | Bonus theme | Look |
|---|---|---|---|---|
| Old Clock Tower | 3×3 | 3 | Faster bubbles | Tall clock, bell that swings |
| Dindelflute Memorial | 3×3 | 4 | Idle income rate | A statue he commissioned himself |
| Ferris Wheel | 4×4 | 5 | Happiness | Turning wheel, lit at night |
| Grand Cathedral | 5×4 | 5 | Culture everywhere | Twin spires, rose window |
| Grand Lighthouse | 3×3 | 6 | Trade | Sweeping beam at night |
| Royal Castle | 6×5 | 6 | Rent | Walls, towers, banners |
| Triumphal Arch | 4×2 | 7 | Request rewards | Stone arch, eternal flame |
| Sky Needle | 3×3 | 7 | All shops | Saucer on a needle |
| Rocket Launch Site | 6×6 | 8 | Tech and events | A rocket that actually launches |
| Pyramid of Bureaucracy | 6×6 | 8 | Cheaper everything. Immune to paperwork storms. | A pyramid of filing cabinets |
| Rubber Duck Colossus | 5×5 | 9 | Leisure everywhere. Scares off the giant pigeon. | A giant duck in the water |
| Biodome | 6×6 | 9 | Food and Beauty | Glass geodesic dome, jungle inside |
| Space Elevator | 5×5 | 10 | All industry | A cable that leaves the top of the screen |
| Weather Machine | 5×5 | 10 | Choose the weather | Spinning rings, lightning |
| Clock of Ages | 5×5 | 11 | Game speed bonuses | Giant gears, floating hands |
| The Golden Mayor | 6×6 | 12 | Everything | A colossal golden statue of the mayor |
| Infinity Fountain | 6×6 | 12 | Endless Madness Levels | A fountain that pours coins |

## 7. Decorations and nature

Flat prices. Each adds a little Beauty in a small radius. Most come in several colours or shapes generated from one parametric sprite function, as the art bible recommends.

| Category | Items | Examples |
|---|---|---|
| Trees | 24 | Round ✔, pine ✔, blossom ✔, autumn ✔, fruit ✔ (as garden trees, one tile wide ✔ M4), birch, willow, palm, cypress, oak, topiary shapes (ball and cone ✔ M4) |
| Bushes and hedges | 16 | Bushes ✔, berry bushes ✔, auto-tiling hedge in 3 heights, hedge arch, hedge maze pieces |
| Flowers | 30 | Flower beds in 10 colours and 3 shapes (5 colours of the round bed ✔ M4), planters (trough and urn ✔ M4), flower clock |
| Rocks and ground | 10 | Rocks ✔, boulders, logs, stumps, mushrooms ✔ M4 |
| Park furniture | 24 | Benches (3 ✔ M4), picnic tables ✔ M4, gazebos, pergolas, bird baths ✔ M4, sundials ✔ M4 |
| Statues and monuments | 22 | Busts, heroes, animals, obelisks, abstract art, a statue of a pigeon ✔ M4 |
| Water features | 12 | Ponds in 3 sizes, lily ponds, small fountains, a duck pond ✔ M4, a koi pond |
| Fences and walls | 12 sets | Auto-tiling picket, iron, stone wall, brick wall, with gates |
| Lights | 10 | Lamp post ✔, double lamp, lantern strings, floodlight, neon signs |
| Street furniture | 30 | Hydrant, post box ✔ M4, bin, bike rack, phone booth, newspaper stand, street clock, signposts, parking meters, traffic lights |
| Market and festive | 22 | Bunting, balloon arch, food carts, flag poles ✔ M4, maypole, banners |
| Play and sport | 14 | Swings, slide, seesaw, basketball hoop, chess table, skate ramp |
| Farm and rustic | 14 | Hay bales ✔ M4, scarecrows ✔ M4 (keep pests off nearby fields), carts ✔ M4, beehives ✔ M4, windpump |
| Protective props | 8 | Lightning rods, sandbag walls and auto-tiling seawalls, fire hydrants, sirens, storm shutters |
| Coast and water | 12 | Buoys, pier pieces, beach umbrellas, sandcastles, moored boats |
| Biome sets | 16 | Cacti, desert rocks, snowmen, ice sculptures |
| Madness | 16 | Crashed UFO, giant garden gnome, portal arch, dinosaur skeleton, a very large boot |

## 8. Roads and paths

All one tile wide and auto-tiling from a four-neighbour mask as in the art bible.

| Name | Rank | Notes |
|---|---|---|
| Dirt Track ✔ M4 | 1 | Cheapest. Small road bonus. |
| Asphalt Road ✔ | 1 | Pavement, lane lines, zebra crossings, lamp posts. Cars drive here. |
| Cobble Lane | 3 | Pedestrians and slow cars. Adds Beauty. |
| Boulevard | 6 | Tree-lined, bigger road bonus. |
| Gravel Path ✔ M3, Stone Path | 2 | Pedestrians only. |
| Brick Plaza, Marble Plaza | 4 | Open paving for squares. |
| Boardwalk | 3 | Works on sand and shallow water. |
| Bridge | 4 | Appears automatically where a road crosses water. |
| Rail track and trains | Stretch | With the Train Station. |

## 9. Materials

| Tier | Material | Made by | Used for |
|---|---|---|---|
| 1 | Food | Farms, fishing, orchards, ranches | Feeds citizens (supply need), Soda Works |
| 1 | Wood | Lumber Camp | Planks, early buildings |
| 1 | Stone | Quarry | Bricks, Glass, early buildings |
| 2 | Planks | Sawmill | Goods, buildings |
| 2 | Bricks | Brickworks | Buildings |
| 2 | Ore | Mine | Steel |
| 3 | Steel | Steel Mill | Goods, Tech, buildings |
| 3 | Glass | Glassworks | Tech, towers |
| 3 | Goods | Workshop, Factory, Soda Works | Supplies citizens (supply need), shop bonus |
| 4 | Tech | Electronics Plant | Late buildings, landmarks |
| 5 | Stardust | Stardust Collider | Madness content |

## 10. City Ranks

Population targets are placeholders until balancing. The twelve ranks are paced for about 30 to 35 hours of play (`ECONOMY.md` section 10). There is no hard end: Madness Levels continue forever.

| # | Rank | Population | Also needs | Unlocks (besides buildings) |
|---|---|---|---|---|
| 1 | Hamlet | 0 | | Roads, building, bubbles, decorations |
| 2 | Village | 50 | 1 Market Stall | Materials and the City Ledger (question 64), breakdowns and minigames, upgrades shop, land plots, first needs |
| 3 | Town | 250 | 1 Fountain Plaza | Skill tree, power, requests board, first advisor, overlays, **City Watch and trouble** |
| 4 | Borough | 1,000 | 1 School | Three new needs: Education, Health and Transit (decision 81); policies, brushes and blueprints, dilemmas, first disasters |
| 5 | City | 5,000 | 1 landmark | Landmarks, festivals, new Town Hall look |
| 6 | Big City | 25,000 | 3 needs at 80% | Trade, weather, photo mode |
| 7 | Metropolis | 100,000 | 1 Stadium or Airport | Second biome content, tourists |
| 8 | Megacity | 500,000 | 3 landmarks | Madness branch of the skill tree |
| 9 | Megalopolis | 2.5 M | 1 Fusion Reactor | Construction Drones, new Town Hall look |
| 10 | Gigalopolis | 25 M | 6 landmarks | Stardust |
| 11 | Ecumenopolis | 500 M | 1 Arcology | Final landmarks |
| 12 | Absolute Madness | 10 B | The Golden Mayor | Endless Madness Levels. **Prestige Level 1 threshold** ("COMING SOON" in 0.0.1). |

## 11. City Council

| Advisor | Role | Passive | Automation unlocked |
|---|---|---|---|
| Dindelflute | Mayor Emeritus | Idle income rate | Tips and commentary |
| Penny Pinchworth | Treasurer | Coin income | Collects bubbles |
| Flora Greenthumb | Head Gardener | Beauty effect | Harvests farms |
| Rusty Sprocket | Chief Engineer | Overclock strength | Repairs breakdowns |
| Brick Masonby | Master Builder | Cheaper buildings | Evolves homes |
| Professor Quillfeather | Head of Schools | Mayor XP | Buys affordable upgrades (optional) |
| Dr. Tilly Tonic | City Doctor | Happiness effect, shorter flu waves | |
| Chief Barnaby Whistle | Safety Chief | Lower risk, longer disaster warnings | Dispatches emergency crews |
| Volta Zapwell | Energy Director | Power supply | |
| Captain Marlow Tidewell | Harbourmaster | Sale prices | Sells surplus smartly |
| Gus Gridlock | Transit Planner | Road bonus | |
| Mirabelle Fortescue | Festival Director | Event rewards | Runs festivals when ready |

## 12. Policies (about 30)

Three examples per theme. Each is a bonus; a few trade one thing for another.

| Theme | Examples |
|---|---|
| Money | Tourist Tax (shops +15%), Rent Reform (rent +15%), Thrift Week (building costs −5%) |
| Industry | Double Shifts (industry +20%), Apprenticeships (processors +15%), Free Coffee (Overclock lasts longer) |
| People | Car-Free Sundays (happiness effect +10%), School Milk (education radius +2), Long Weekends (festival cooldown shorter) |
| Nature | Green Belt (beauty +20%), Tree Day (trees are free), Clean Rivers (water-side bonuses +25%) |
| Active play | Mayor's Rounds (bubbles +30%), Open Workshops (minigame rewards +50%), Blimp Parade (more blimps) |
| Safety | Fire Drills (fire damage −30%), Neighbourhood Watch (crime risk −25%), Rainy Day Fund (relief payments +50%) |
| Automation | Autopilot (automation +15%), Night Watchman (idle rate +2 points), Welcome Wagon (×2 income for 5 minutes when you return from a break) |

## 13. Minigames

Ten repair minigames and two emergency minigames. All take 3 to 8 seconds, need only the mouse, and cannot be lost. A wrong move just does not count.

| Name | Used by | You do |
|---|---|---|
| Tighten Up | Workshops, factories | Click the three wobbling bolts |
| Wire It | Power, tech | Drag three coloured wires to matching sockets |
| In the Green | Mills, plants | Click when the needle is in the green zone |
| Pipe Twist | Water, breweries | Rotate two or three pipe pieces to connect the flow |
| Scrub | Shops, food | Rub the grime off a window |
| Shoo! | Farms, orchards | Click the crows |
| Blink Back | Civic, studios | Repeat a three-light sequence |
| Pump It | Fountains, wells, fire station | Click the handle five times |
| Sort It | Post, warehouse, harbour | Drag three parcels to the right bins |
| Fuse Box | Homes, offices | Flip switches to match the pattern |
| **Douse It** (emergency) | Fires | Click the flames before they grow back |
| **Patch It** (emergency) | Storm, quake and pigeon damage | Drag planks over the cracks |

## 14. Events and trouble

Rules for everything negative are in `GDD.md` section 8 and numbers in `ECONOMY.md` section 8. In short: announced, temporary, answerable, bounded, never destructive, never while away.

### Good events

| Event | Trigger | Effect |
|---|---|---|
| Blimp | Every few minutes of play | Click for a gift |
| Festival | Player-started, cooldown | City-wide boost, parade, fireworks at night |
| Market Day | Random, with shops | Shops ×2 briefly, extra stalls appear |
| Tourist Buses | Rank 7+ | Coin bursts at landmarks |
| Food Truck | Random | Parks for a while, gives a bubble |
| Film Crew | Random | Bonus for the building they film |
| Meteor Shower | Random nights | Click falling stars for Mayor XP |
| Rainbow | After rain | Short happiness boost |
| Dindelflute's Birthday | Rare | A gift and a speech |
| Friendly UFO | Madness ranks | Leaves Tech |
| Golden Breakdown | Rare | Big-reward minigame |

### Bad luck cards (small, short)

| Event | Effect | Way out |
|---|---|---|
| Tax Audit | Lose up to 3 minutes of income | A Bank halves it |
| Pothole Season | Road bonus halved for 3 minutes | Ends by itself; Gus Gridlock shortens it |
| Grumpy Inspector | One building type −25% for 3 minutes | Click him and offer tea |
| Paperwork Storm | Upgrades cost 15% more for 5 minutes | Wait, or own the Pyramid of Bureaucracy |
| Pigeon Invasion | Beauty switched off on one plaza | Shoo them |
| Power Surge | Breakdowns twice as likely for 3 minutes | Battery Bank absorbs it |

### Small troubles (local; they strike unprotected areas)

| Trouble | Hits | Effect | Prevented by | Response |
|---|---|---|---|---|
| Fire | A building without fire cover | Out of service and burning; Damaged if not doused in time; may jump to one or two unprotected neighbours | Fire Station, hydrants | "Douse It", or fire crews in range |
| Crime Wave | A shopping area without police cover | Shops there at 50% for 5 minutes, a small coin loss | Police Station | Ends sooner with cover nearby |
| Flu | A district without health cover | Homes there less happy, workplaces slower for 5 minutes | Clinic, Hospital | Ends by itself |
| Traffic Jam | A busy area without transit | Shops there at 70% for 5 minutes | Bus Stop, Train Station, more roads | Ends by itself |
| Burst Pipe | An area without water cover | Road bonus off there for 5 minutes | Well, Water Tower | "Pipe Twist" |
| Pests | Farms and orchards | Field at 50% until shooed | Scarecrows, Windmill | "Shoo!" |
| Brownout | The whole city when power is under 50% | Lights flicker, homes less happy | Enough power, Battery Bank | Build power |
| Strike | One building family when city happiness stays under 30 | That family stops | Happiness | A dilemma: concede, negotiate, or wait 5 minutes |

### Disasters (city-scale, always announced)

| Disaster | From rank | Warning | Impact | Prepare and respond | Silver lining |
|---|---|---|---|---|---|
| Thunderstorm | 3 | Dark clouds, 60 s | Lightning starts several fires; a short blackout | Fire cover, lightning rods | Rain boosts farms; a rainbow |
| Heatwave | 4 | Forecast | Farms −40%, fire risk doubled for 5 minutes | Water cover, pools and parks | Solar +50%, ice-cream shops ×3 |
| Flood | 4 | River rising, 90 s | Buildings near water are flooded and stop for a few minutes | Pumping Station, seawalls, a sandbag action | Fertile soil: farms +25% afterwards |
| Blackout | 5 | Flickering | Power supply halved for 3 minutes | Battery Bank | A starry night: happiness boost with an Observatory |
| Market Crash | 6 | A falling ticker | Shop income −30% for 5 minutes | Bank, Insurance Office | Bargain week: buildings cost 10% less meanwhile |
| Epidemic | 6 | News bulletin | City happiness −15 where there is no health cover | Hospitals | A grateful city: happiness boost afterwards |
| Earthquake | 6 | Rumble, 20 s | A share of buildings in one region Damaged | Emergency HQ, "Patch It" | Uncovers a deposit |
| Tornado | 7 | Siren, 45 s | Buildings along its path Damaged | Weather Station, Emergency HQ | Leaves a cow on a roof |
| Meteor | 8 | A streak in the sky, 30 s | A crater zone of Damaged buildings | Observatory (longer warning and a deflect action) | Leaves Stardust or ore |
| Giant Pigeon | 9 | A very large shadow | Perches on tall buildings and Damages them | A big "Shoo!"; the Rubber Duck Colossus | Drops a golden feather |

A Damaged building is out of service and looks it. It is never removed. It can be repaired at once for a small cost, by crews in range for free, or by waiting.

### Mayor's Dilemmas (about 40 cards)

A decision card with two or three options. Examples:

| Card | Options |
|---|---|
| "The workers want a raise." | Pay 3 minutes of income for +10% industry for 15 minutes · Refuse and risk a short strike |
| "A circus wants the park for a week." | Yes: happiness up, Beauty there off for 5 minutes · No: nothing happens |
| "A film crew wants to blow up a warehouse. Tastefully." | Yes: a big payment, the warehouse is Damaged · No: a small tip for your time |
| "The council proposes a statue of the council." | Fund it: a unique decoration · Decline: they sulk for 2 minutes (requests pay less) |
| "Storm coming. Close the shops early?" | Close: no damage to shops, no shop income during the storm · Stay open: income and risk |

## 15. Requests

About 60 templates and 40 hand-written ones. Template families: build something near something, own a number of something, deliver materials, reach a need level in an area, decorate a street, fix breakdowns, hold a festival, reach an income.

Recurring characters give requests a voice: Granny Maple (wants benches everywhere), young Pip (wants playgrounds and ice cream), Farmer Odd (crows, always crows), Ms. Ledger from Accounts (counts things), and Dindelflute (wants statues of Dindelflute).

## 16. Achievements (about 150)

| Family | Examples |
|---|---|
| Size | Population and building-count milestones |
| Wealth | Coin magnitudes, income per second |
| Collection | Own every building of a family, complete album pages |
| Skill | Fix 100 breakdowns, perfect minigames, pop 1,000 bubbles |
| Trouble | Douse 100 fires, come through each disaster, a tornado leaves a cow on a roof, end a strike with cake |
| Design | Place 500 decorations, a park of a certain size, a fully happy district |
| Story | Finish the tutorial, reach each rank, build landmarks |
| Secret | Build a ring of fountains around the Town Hall, own exactly 404 buildings, click Dindelflute 100 times |

## 17. Citizens, vehicles and wildlife (cosmetic)

- **People:** the 20 colour combinations from the prototype ✔, plus hats ✔ (sun hat, flat cap, bobble hat, three colours each), children ✔ (shorter; short hair or bunches), workers in overalls ✔ (on their way to a works; hard hat or bare-headed), joggers, and Dindelflute himself strolling near the Town Hall in his top hat.
- **Vehicles:** cars in 7 colours ✔, bus ✔ (3 colours; a round from the Town Hall), delivery van ✔ (3 stripes; to the shops), truck ✔ (3 cabs, white or wooden box; to the works), taxi, fire engine and repair van (they drive to trouble), tractor near farms, rowing boats ✔, sailing boats ✔, fishing boats ✔, cargo ship ✔, plane, train (stretch).
- **Sky and animals:** gulls ✔, cloud shadows ✔, blimp ✔ (clickable from M9), hot-air balloons, pigeons on plazas, ducks on ponds, cows in paddocks.

## 18. Biomes

| Biome | Where | Terrain | Special content |
|---|---|---|---|
| Meadow | Start | Grass in three tones, flowers | Everything basic |
| Forest | Near | Dense trees, darker grass | Cabins, treehouses, lumber bonus |
| Coast and lakes | Near | Sand, shallows, deep water | Fishing, harbour, boardwalk, beach huts |
| Desert | Far | Sand tones, mesas, cacti | Adobe homes, solar bonus |
| Snow | Far | Snow, ice lakes, snowy pines | Igloo lodges, ice decorations |
