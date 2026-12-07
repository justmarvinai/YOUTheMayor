# Mayor Madness: Economy and Balance

Status: **accepted direction** (owner's answers of 2026-12-06 applied). Every number here is a starting value. They will be tuned with the headless balance simulator (milestone M8) against the pacing targets in section 10.

All formulas live in one module (`src/sim/economy.ts`) and all constants in `src/data`, so balance changes never touch system code.

---

## 1. Principles

1. **City size follows the exponent.** Costs grow geometrically per building type, so each ×10 of income buys a roughly fixed number of new buildings. The size of the city is the size of the number.
2. **Multiply, do not add.** Each bonus source is its own multiplier layer. Within a layer bonuses add; layers multiply each other. This gives the inflated feel and keeps every source relevant.
3. **Playing is what pays.** Full income flows only while the player is at the game. Idle income is a trickle (section 9).
4. **Trouble is bounded.** Negative effects are temporary and capped (section 8). Good management avoids most of them.
5. **Decorating is never taxed.** Decorations and roads have flat prices.
6. **Something is always nearly affordable.** The next purchase in at least one category should be less than about two minutes away.

## 2. Cost of buildings

```
cost(type, n) = base(type) × growth(type) ^ n        n = how many of that type you own
bulk cost of k more = base × growth^n × (growth^k − 1) / (growth − 1)
```

| Kind | Growth per purchase | Reason |
|---|---|---|
| Homes, common shops, farms | 1.05 to 1.07 | You want hundreds and later thousands |
| Processors, civic buildings | 1.10 to 1.15 | You need fewer; each matters more |
| Power, storage | 1.12 | |
| Large late buildings | 1.20 to 1.30 | Dozens, not thousands |
| Landmarks | Fixed staged cost | One each |
| Roads, paths, decorations | Flat, scaled by City Rank | Never taxed |
| Land plots | 1.18 per plot owned | The main long-term sink |

Higher tiers also cost materials. Material costs grow more slowly than coin costs so the production chain stays relevant without becoming a wall.

```
materials(type, n) = ⌈amount(type) × growth(type) ^ (n ÷ 2)⌉        for each material of its bill
```

As built in M6 (decisions 66 and 83): Bakery 10 Wood, General Store 10 Planks, Sawmill 20 Wood, Workshop 25 Planks, Windmill 15 Wood, Water Wheel 10 Planks, School 20 Planks, Trading Post 20 Planks, Clinic 20 Stone, Brickworks 25 Stone, Water Tower 20 Bricks, Solar Farm 10 Bricks, Warehouse 30 Planks and 20 Bricks. The 30th Sawmill costs about 5 times the first one's Wood where its coins are about 27 times.

Demolishing refunds exactly what the last one cost, materials included, so building and removing is neutral. Undoing a demolition needs the coins and the materials back.

## 3. Output of a building

```
output = base × typeMult × localMult × globalMult × state
```

**typeMult** (same for every building of the type):

- Type upgrades from the shop: ×2 or ×3 each, about 8 tiers per type.
- Count milestones: ×2 at 10, 25, 50, 100, 150, 200, 300, 400, 500, then every 250.

**localMult** (depends on where the building stands):

```
localMult = (1 + synergies) × (1 + road) × (1 + power) × (1 + beauty) × overclock
```

| Term | Value |
|---|---|
| Synergies | Sum of the building's neighbour bonuses, each capped, and at most +150% together (`ECONOMY.synergy.cap`, decision 76). Each is cap × (1 − e^(−count × each ÷ cap)): about +each for the first, never quite the cap (decision 67). Now: a Lumber Camp counts trees within 3 tiles (+8% each, at most +100%); a Bakery counts Farm Fields, a Sawmill Lumber Camps, a Workshop Sawmills and a Brickworks Quarries, each within 4 tiles (+25% each, at most +50%: about +20% for one, +32% for two); a Quarry counts rocks within 3 tiles, of the land or placed (+20% each, at most +100%); a Farm Field counts Windmills within 4 tiles (+75% each, at most +75%: about +47% for one) (decision 83). A works' synergies scale what it takes as well as what it makes. |
| Road | +25% if a road or lane touches the footprint |
| Power | +100% × (supply ÷ demand, at most 1) for buildings that use power. Worked out for the whole city when something changes; a works also takes that much more of its inputs (decision 69). Now: a Hamster Wheel Station supplies 6, a Wind Turbine 10, a Water Wheel 12 and a Solar Farm 25; the Bakery and the General Store use 1, the Sawmill 2, the Workshop and the Brickworks 3, the Bank 4. |
| Beauty | Up to +50%: 50% × (1 − e^(−points ÷ 8)). Points come from decorations within 3 tiles (a Flower Bed 2, a Well 3, a Fountain 6, a Park 8) and from nature: half a point for each tree or bush within 3 tiles, at most 4 (decision 72). |
| Overclock | ×3 for 60 s after a manual repair, otherwise ×1 |

**state** (what is wrong with it right now):

| State | Factor |
|---|---|
| Normal | ×1 |
| Broken down | ×0.5 until fixed (self-fixes after 3 minutes) |
| In a local trouble (crime wave, traffic jam, pests…) | ×0.5 to ×0.7 for a few minutes |
| Damaged by a disaster or fire | ×0 until repaired |
| On strike | ×0 until resolved (ends by itself after 5 minutes) |

**globalMult** (the whole city):

```
globalMult = happiness × rank × skills × council × policies × landmarks
           × achievements × events × momentum
```

| Layer | Range at the end of 0.0.1 content |
|---|---|
| Happiness | ×0.6 to ×2 (up to ×4 with skills) |
| City Rank | ×2 per rank |
| Skill tree | Large; the main lever in the middle game |
| Council | ×1 to about ×10 across all advisors |
| Policies | ×1 to about ×2 |
| Landmarks | ×1.5 to ×3 each |
| Achievements | +1% each |
| Events | Temporary, both ways: festival ×2, frenzy ×7, Rebuild Boom ×1.25, market crash ×0.7 on shops |
| Momentum | ×1 to ×2 during hands-on play |

A Prestige layer will be added to this list with the Prestige update.

## 4. Homes and happiness

```
population      = capacity(tier) × populationUpgrades
rent per second = population × rentPerCitizen(tier) × happinessFactor(this home) × localMult × globalMult
```

| Tier | Capacity | Needs met to evolve |
|---|---|---|
| Cottage | 4 | none |
| Townhouse | 12 | 2 |
| Apartments | 40 | 4 |
| Glass Tower | 150 | 6 |
| Sky Garden Tower | 600 | 8 |
| Spire of Tomorrow | 2,500 | 10 |
| Mega-Block | 25,000 | placed directly |
| Arcology | 1,000,000 | placed directly |

Population never shrinks and homes never devolve.

Evolution as built in M6 (decision 74; the numbers are starting values for M8):

| Into | From | Opens at | Needs met in full | Fee of the first | Rent per citizen |
|---|---|---|---|---|---|
| Cottage (bought) | | Hamlet | | 15 coins | 0.02 |
| Townhouse | Cottage | Village | 2 | 100 coins and 10 Wood | 0.025 |
| Apartments | Townhouse | Borough | 4 | 2,000 coins and 20 Planks | 0.03 |
| Glass Tower | Apartments | Big City | 6 | 40,000 coins and 30 Bricks | 0.035 |

- A need counts when it is met in full: a cover need the home has, or a supply need the city meets entirely.
- The fee grows like a price with how many of the tier the city owns: coins × 1.07 ^ owned, materials × 1.07 ^ (owned ÷ 2) (section 2).
- Demolishing an evolved home gives back the last fee into its tier and what one more of the tier below costs now, down to the Cottage, so building, evolving and demolishing again is neutral. Undo takes an evolution back.

**Happiness of a home**, 0 to 100:

```
happiness = 50 + needs − trouble                                   (kept between 0 and 100)
needs     = 50 × (met needs ÷ needs available at this rank)
trouble   = hunger (up to 20) + brownout (up to 10) + 10 for each local trouble in range
            (crime wave, flu, recent disaster) + unrest
```

- As built in M6 (decision 73): a supply need counts as far as it is met, a share between 0 and 1, so `needs` = 50 × (cover needs the home has + the supply shares) ÷ the needs open at the city's rank. Local troubles and unrest come with M7.
- Hunger is proportional to the Food shortfall: 0 when supply covers demand, 20 when there is no Food at all.
- Brownout applies when Power supply is below 50% of demand. Its depth runs from 0 at half covered to 1 with nothing covered; a city with no power plant has no brownout (decision 69).

Needs as built in M6 (decisions 70 and 71; the numbers are starting values for M8):

| Need | Kind | Opens at | Met by |
|---|---|---|---|
| Water | cover | Village | a Well within 4 tiles |
| Leisure | cover | Village | a Fountain within 6 tiles |
| Food | supply | Village | the stockpile: 0.005 a citizen a second; going short is hunger |
| Power | supply | Town | the grid: the share of the demand it covers, 0 without a plant |
| Goods | supply | Town | the stockpile: 0.002 a citizen a second |
| Education | cover | Borough | a School within 6 tiles (decision 81) |
| Health | cover | Borough | a Clinic within 6 tiles |
| Transit | cover | Borough | a Bus Stop within 3 tiles |

- Leisure is also met by a Park within 4 tiles or a Playground within 5, and Water by a Water Tower within 10.
- A cover need is met when any tile of the home lies within the building's footprint widened by its radius (a square).
- A supply need is met as far as the citizens had what they wanted in the last tick: between 0 and 1.
- The School, the Clinic and the Bus Stop open at Town, a rank before homes want what they bring (decision 81). Safety, Culture and Shopping come later.

**From happiness to a factor** (for a home's rent, and for the city-wide multiplier using the population-weighted average):

```
happiness ≥ 50:  factor = 1 + (happiness − 50) ÷ 50 × (cap − 1)        cap = 2, raised by skills
happiness < 50:  factor = 1 − (50 − happiness) ÷ 50 × 0.4              never below 0.6
```

A new city with no services and no trouble sits at exactly ×1.

If city happiness stays below 30 for several minutes, a strike may start in one building family.

## 5. Shops

```
income = base × (1 + customers) × (1 + stocked) × typeMult × localMult × globalMult × state
customers = min(cap, residents within radius ÷ residentsPerStep × step)
stocked   = +100% × share of the city's Goods demand that is met
```

The customers term is the main reason to mix shops into residential areas. It is capped so a shop in the wrong place still earns its base.

## 6. Materials

- Every producer and processor has a recipe: inputs and outputs per second.
- Each tick, a type's activity is limited by the scarcest input in the stockpile. Missing input slows it; it never stops other types.
- Storage per material = base + warehouses. When full, the surplus is sold at 50% of market value (100% with a Trading Post, more with upgrades).
- Citizens consume Food and Goods in proportion to population, from the rank each need opens (section 4): one more user in the run at the stage of the material's tier, sharing with the shops in proportion. Nothing is used while the player is away. A Food shortfall causes hunger (section 4). A Goods shortfall leaves the Goods need unmet and lowers the shops' stock bonus.
- Repairs after disasters cost a small amount of coins or basic materials.
- The City Ledger shows production, consumption and net for each material.

As built in M6 (decision 65; the numbers are starting values for M8):

| Material | Tier | Market value | Room without warehouses |
|---|---|---|---|
| Food | 1 | 1 | 500 |
| Wood | 1 | 1 | 500 |
| Stone | 1 | 1 | 500 |
| Planks | 2 | 3 | 300 |
| Bricks | 2 | 3 | 300 |
| Goods | 3 | 8 | 200 |

- A recipe's multipliers (type, spot, City Rank) scale what it takes and what it gives alike, so a better building also needs more. A shop's stock is per building and does not grow with multipliers.
- A tick runs in stages: producers first, then the works whose highest input is tier 1, then tier 2, and so on. Works of one stage that want the same material share what there is in proportion. A shop's stock bonus follows the share it got.
- Room = the material's own room × (1 + the sum of every building's `storage` share) × the `storage` stat. Surplus sells for value × 50% × the `sale` stat. Both open at Village; a Hamlet keeps everything without limit.
- A harvest by hand goes into the stockpile; the next tick sells what does not fit.

The first chain (M6), per building at base, before multipliers:

| Building | Rank | Takes a second | Gives a second |
|---|---|---|---|
| Lumber Camp | 2 | | 0.5 Wood; +8% a tree within 3 tiles, at most +100% |
| Sawmill | 2 | 0.5 Wood | 0.25 Planks |
| Workshop | 3 | 0.5 Planks | 0.2 Goods |
| General Store (stock) | 2 | 0.1 Goods | its stock bonus |

The second chain and the rest of ranks 2 to 4 (M6, decision 83):

| Building | Rank | Takes a second | Gives a second |
|---|---|---|---|
| Quarry | 2 | | 0.5 Stone; +20% a rock within 3 tiles, at most +100% |
| Fishing Hut (by the water) | 2 | | 0.6 Food |
| Brickworks | 3 | 0.5 Stone | 0.25 Bricks; up to +50% near Quarries |
| Windmill | 3 | | nothing; the Farm Fields within 4 tiles grow about 47% more |
| Warehouse | 4 | | every material's room +50% of its own |
| Trading Post | 4 | | while the city owns one, surplus sells for its full value (`sale` ×2); a second adds nothing |

- The City Ledger opens at Village with the stockpile (question 64, decision 68). A line is amber while the buildings that use its material got less than they wanted. Its hint follows the chain down to the first material that is missing, and names the open type that makes it which the city owns most of, and how many more: the gap ÷ what one would make at the average spot of those the city has.

## 7. Hands-on bonuses

| Source | Value |
|---|---|
| Bonus bubble | 30 s of that building's (later: that neighbourhood's) income. Uncollected bubbles pay 25% by themselves after 30 s. |
| Hand harvest | A ripe field harvested by click gives ×2 that cycle. Otherwise it harvests itself. |
| Manual repair | Overclock ×3 for 60 s on the building and its neighbours, plus XP |
| Quick response | Dousing a fire within 30 s prevents the damage entirely and gives XP |
| Blimp gift | 5 to 15 minutes of income, or a ×7 frenzy for 30 s, or materials, or a Mayor Point |
| Momentum | Fills with actions, up to ×2 income, fades over a few minutes |

Target: a hands-on player earns about three times what an open but untouched game earns.

## 8. Trouble

### Risk

For each of the five risks (Fire, Crime, Illness, Traffic, Unrest):

```
exposed share = buildings outside the matching cover ÷ all buildings            (0 to 1)
chance of a small trouble = base rate(kind, City Rank) × (0.1 + 0.9 × exposed share)
                          × trouble level × reductions from skills, advisors and policies
```

- A fully covered city keeps a tenth of the base rate (bad luck exists), so cover is always worth building and never perfect.
- Trouble level: Calm ×0.5, Normal ×1, Mayhem ×2 (Mayhem also raises rewards).
- Targets are picked among unprotected buildings.

### Pacing at Normal

| Kind | How often during attended play | Typical cost if ignored |
|---|---|---|
| Breakdown | About every 90 s, at most 3 waiting | One building at half speed for 3 minutes |
| Small trouble | Every 6 to 10 minutes in an exposed city, rare in a covered one | A neighbourhood at 50 to 70% for 3 to 5 minutes |
| Random event card | Every few minutes, about two good for each bad | Bad cards: a few percent for a few minutes |
| Disaster | Every 30 to 45 minutes from Town rank, at least 20 minutes apart | Up to a tenth of the city out of service until repaired |
| Dilemma | About every 15 minutes | A trade-off, not a loss |

### Caps

- One disaster at a time. A calm period after each.
- At most about 10% of buildings Damaged at once.
- A direct coin loss is at most 3 minutes of current income.
- Worst case for the whole city during a badly handled disaster: about 60% of normal income, for minutes.
- No trouble starts while the player is away, in the tutorial, in a minigame, or in the first 10 minutes after loading.

### Repair

| Way | Cost | Time |
|---|---|---|
| Click Repair, or Repair all | 60 s of the building's own income, or a few basic materials | Instant |
| Crews from a Repair Depot, Fire Station or Emergency HQ in range | Free | About 60 s |
| Do nothing | Free | About 10 minutes |

### Silver linings

- **Relief payment** after every disaster: half of the income lost while it lasted (all of it with an Insurance Office, more with upgrades).
- **Rebuild Boom:** +25% production for 5 minutes after the last repair.
- A themed gift per disaster (see `CONTENT.md`).

Design target: a player who prepares and responds comes out of a disaster about even or slightly ahead. A player who ignores it loses a few minutes of progress.

## 9. Idle income

Set by the owner: idle earnings are very low.

```
idle rate = 1% of active income at the start, upgradeable to at most 25%
earned while away = active income per second × idle rate × (time away − 2 hours)
```

| Situation | What the city earns |
|---|---|
| You are playing | Full income |
| Game open, no input | Full income for up to 2 hours, then the idle rate until you return |
| Game closed or tab hidden, first 2 hours | Nothing |
| Game closed or tab hidden, after 2 hours | The idle rate |

- "Active income" is the city's base income at the moment you left, without temporary boosts.
- Idle time counts for at most 7 days.
- Materials accrue at the same rate.
- No breakdowns, bubbles, events or trouble happen while away.
- Sources of idle rate, which together are capped at 25%: the Clockwork Mayor branch of the skill tree (most of it), Dindelflute as an advisor, the Dindelflute Memorial, one policy and a few upgrades.

The owner confirmed this reading on 2026-12-06 (follow-up 5a): a closed game or a tab in the background earns nothing for the first 2 hours, and time away counts for at most 7 days.

## 10. Pacing targets

Set by the owner: about **30 to 35 hours of play from the start to Prestige Level 1**, and no hard end. Because idle income is small, these are close to real play hours.

| Rank | Target play time | Rough income per second | Rough building count |
|---|---|---|---|
| Hamlet | 0:00 | 1 | 5 |
| Village | 0:10 | 20 | 20 |
| Town | 0:40 | 1e3 | 80 |
| Borough | 1:30 | 1e5 | 200 |
| City | 3 h | 1e8 | 500 |
| Big City | 5 h | 1e12 | 1,000 |
| Metropolis | 8 h | 1e18 | 2,000 |
| Megacity | 12 h | 1e26 | 3,500 |
| Megalopolis | 16 h | 1e36 | 6,000 |
| Gigalopolis | 21 h | 1e50 | 10,000 |
| Ecumenopolis | 26 h | 1e70 | 16,000 |
| **Absolute Madness** = Prestige Level 1 threshold | **32 h** | 1e100 | 25,000 |
| Madness Levels | endless | beyond | beyond |

With about 115 buildings, 17 landmarks and 350 skill nodes spread over 32 hours, something new unlocks every 10 to 15 minutes on average.

The building counts assume the brushes and blueprints from Borough rank onward. Madness Levels keep the same growth rules, so a city can keep growing to hundreds of thousands of buildings after the threshold.

## 11. Mayor XP and points

- XP comes from placing buildings, upgrades, bubbles, repairs, handling trouble, requests and achievements, scaled by City Rank so it stays meaningful.
- XP needed per level grows by about 1.35× per level.
- One Mayor Point per level, plus points from ranks, some achievements and events. Target: about 260 points by Absolute Madness (one every seven minutes or so), enough for most of the tree but not all of it. The rest comes from Madness Levels.

## 12. Prestige (after 0.0.1)

Not balanced yet. Fixed points so far: the threshold for Prestige Level 1 is Absolute Madness at about 32 hours; nothing is wiped; the reward is a second city in a new theme plus permanent cross-city bonuses. The economy keeps one open multiplier layer for it. The numbers are designed with that update.

## 13. Number format

Coins display with three significant digits: 1,234 → 1.23K → 1.23M → B, T, Qa, Qi, Sx, Sp, Oc, No, Dc, then scientific notation (1.23e36). A setting switches to scientific notation throughout.

## 14. Balance workflow

1. Change constants in `src/data`.
2. Run the balance simulator. It plays a scripted greedy player (buy the best payback, evolve when possible, expand when full, cover risks to a chosen degree) and prints time-to-rank against the table in section 10.
3. Check three profiles: a hands-on player who manages well, a hands-on player who ignores trouble, and a player who mostly leaves the game open. The second must still progress, just more slowly; the third must clearly fall behind the first.
4. Play the first hour by hand. The simulator cannot feel boredom or frustration.
