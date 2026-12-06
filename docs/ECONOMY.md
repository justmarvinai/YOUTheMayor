# Mayor Madness: Economy and Balance

Status: **proposed**. Every number here is a starting value. They will be tuned with the headless balance simulator (milestone M8) against the pacing targets in section 9.

All formulas live in one module (`src/sim/economy.ts`) and all constants in `src/data`, so balance changes never touch system code.

---

## 1. Principles

1. **City size follows the exponent.** Costs grow geometrically per building type, so each ×10 of income buys a roughly fixed number of new buildings. A city with income around 1e30 has a few thousand buildings; around 1e300 it has hundreds of thousands. The size of the city is the size of the number.
2. **Multiply, do not add.** Each bonus source is its own multiplier layer. Within a layer bonuses add; layers multiply each other. This gives the inflated feel and keeps every source relevant.
3. **Nothing goes below base.** Every multiplier is ≥ 1.
4. **Decorating is never taxed.** Decorations and roads have flat prices.
5. **Something is always nearly affordable.** The next purchase in at least one category should be less than about two minutes away during active play.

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

Demolishing refunds exactly what the last one cost, so building and removing is neutral.

## 3. Output of a building

```
output = base × typeMult × localMult × globalMult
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
| Synergies | Sum of the building's neighbour bonuses, each capped. Typical total cap +150%. |
| Road | +25% if a road or lane touches the footprint |
| Power | +100% × (supply ÷ demand, at most 1) for buildings that use power |
| Beauty | Up to +50% from decorations nearby, with diminishing returns |
| Overclock | ×3 for 60 s after a manual repair, otherwise ×1 |

**globalMult** (the whole city):

```
globalMult = happiness × rank × skills × council × policies × landmarks
           × achievements × charter × term × events × momentum
```

| Layer | Range at the end of 0.0.1 content |
|---|---|
| Happiness | ×1 to ×2 (up to ×4 with skills) |
| City Rank | ×2 per rank |
| Skill tree | Large; the main lever in the middle game |
| Council | ×1 to about ×10 across all advisors |
| Policies | ×1 to about ×2 |
| Landmarks | ×1.5 to ×3 each |
| Achievements | +1% each |
| Charter and term | Grows with every re-election |
| Events | Temporary: festival ×2, frenzy ×7 |
| Momentum | ×1 to ×2 during active play |

## 4. Homes

```
population = capacity(tier) × populationUpgrades
rent per second = population × rentPerCitizen(tier) × (1 + happiness of this home) × localMult × globalMult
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

Population is always full. Happiness adds rent; it never removes residents.

A home's happiness is the share of its available needs that are met, weighted equally. City happiness is the population-weighted average and becomes the global Happiness multiplier.

## 5. Shops

```
income = base × (1 + customers) × (1 + stocked) × typeMult × localMult × globalMult
customers = min(cap, residents within radius ÷ residentsPerStep × step)
stocked   = +100% × share of the city's Goods demand that is met
```

The customers term is the main reason to mix shops into residential areas. It is capped so a shop in the wrong place still earns its base.

## 6. Materials

- Every producer and processor has a recipe: inputs and outputs per second.
- Each tick, a type's activity is limited by the scarcest input in the stockpile. Missing input slows it; it never stops other types.
- Storage per material = base + warehouses. When full, the surplus is sold at 50% of market value (100% with a Trading Post, more with upgrades).
- Citizens consume Food and Goods in proportion to population. The share supplied is the Food and Goods supply need (a bonus, section 4).
- The City Ledger shows production, consumption and net for each material.

## 7. Active play bonuses

| Source | Value |
|---|---|
| Bonus bubble | 30 s of that building's (later: that neighbourhood's) income. Uncollected bubbles pay 25% by themselves after 30 s. |
| Hand harvest | A ripe field harvested by click gives ×2 that cycle. Otherwise it harvests itself. |
| Manual repair | Overclock ×3 for 60 s on the building and its neighbours, plus XP |
| Blimp gift | 5 to 15 minutes of income, or a ×7 frenzy for 30 s, or materials, or a Mayor Point |
| Momentum | Fills with actions, up to ×2 income, fades over a few minutes |

Target: active play earns three to five times what idling earns at the same stage.

## 8. Offline

```
earned = income per second × min(time away, cap) × efficiency
```

Base cap 2 hours and efficiency 50%. Upgrades, the Dindelflute Memorial and the Automation branch raise them to several days and 100%. Materials accrue the same way. No breakdowns, bubbles or events happen offline.

## 9. Pacing targets **(Q 4)**

Active play time to reach each rank on a first playthrough. Idle-heavy players take several times longer in real time.

| Rank | Target time | Rough income per second | Rough building count |
|---|---|---|---|
| Hamlet | 0:00 | 1 | 5 |
| Village | 0:10 | 20 | 20 |
| Town | 0:40 | 1e3 | 80 |
| Borough | 2 h | 1e5 | 250 |
| City | 5 h | 1e8 | 700 |
| Big City | 10 h | 1e12 | 1,500 |
| Metropolis | 18 h | 1e18 | 3,000 |
| Megacity | 30 h | 1e27 | 6,000 |
| Megalopolis | 45 h | 1e40 | 12,000 |
| Gigalopolis | 65 h | 1e60 | 25,000 |
| Ecumenopolis | 90 h | 1e90 | 50,000 |
| Absolute Madness | 120 h | 1e130 | 100,000 |
| Madness Levels | endless | beyond | beyond |

The building counts assume the bulk tools and blueprints; they are what makes the later rows reachable by hand.

## 10. Mayor XP and points

- XP comes from placing buildings, upgrades, bubbles, repairs, requests and achievements, scaled by City Rank so it stays meaningful.
- XP needed per level grows by about 1.35× per level.
- One Mayor Point per level, plus points from ranks, some achievements and events. Target: about 350 points by Absolute Madness, enough to fill most of the tree but not all of it, with the rest earned in Madness Levels.

## 11. Approval, elections and Golden Keys

- Approval comes from requests (most), manual repairs, needs reaching thresholds, rank-ups and landmarks.
- Term N needs `1000 × 2.2^N` Approval.
- Golden Keys from an election = base for the term × a factor from the vote margin (which depends on happiness and requests done). The margin only changes the size of the reward.
- Each term also gives a permanent ×1.5 term multiplier.

## 12. Number format **(Q 46)**

Coins display with three significant digits: 1,234 → 1.23K → 1.23M → B, T, Qa, Qi, Sx, Sp, Oc, No, Dc, then scientific notation (1.23e36). A setting switches to scientific or engineering notation throughout.

## 13. Balance workflow

1. Change constants in `src/data`.
2. Run the balance simulator. It plays a scripted greedy player (buy the best payback, evolve when possible, expand when full) at a chosen activity level and prints time-to-rank against the table in section 9.
3. Check the three profiles: active, casual (15 minutes twice a day) and idle (once a day).
4. Play the first hour by hand. The simulator cannot feel boredom.
