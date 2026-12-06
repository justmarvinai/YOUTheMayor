# Mayor Madness: The Master Plan (skill tree)

Status: **accepted direction** (owner's answers of 2026-12-06 applied). Target for 0.0.1: about 350 nodes.

The Master Plan is the player's long-term build. It is drawn as a city map of its own: a pixel-art constellation you pan and zoom, with the Town Hall at the centre and eight districts of nodes radiating outward.

---

## 1. Rules

- **Currency:** Mayor Points, mostly one per Mayor Level.
- **Unlock:** City Rank 3 (Town). Dindelflute introduces it.
- **Adjacency:** a node can be bought when it touches a node you own. You start with the centre.
- **Respec:** free and unlimited, whole tree or one branch.
- **Every node is a bonus.** No node has a downside.
- **Idle income has a ceiling.** All sources of idle rate together stop at 25% (the owner's limit). The tree provides most of it.
- **Resilience is a build choice.** Nodes that lower risk, soften disasters and speed recovery sit mainly in Heart of the City and Grid and Road, so a player can choose to be a careful mayor or a daring one.
- **Presets:** save and load up to three builds (Stretch).

## 2. Node types

| Type | Cost | Share of the tree | Purpose |
|---|---|---|---|
| Small | 1 | about 70% | A plain bonus: "+10% shop income", "+1 tile school radius" |
| Notable | 2 | about 22% | A stronger or more interesting bonus with a name and flavour text |
| Keystone | 5 | about 8% | Changes how something works or unlocks a feature, building or automation |

Small nodes come in short chains (three to five in a row, each a little stronger) leading to a notable. Each branch has three or four keystones: one early, the rest deeper.

## 3. Branches

| Branch | Theme | Typical small nodes | Example notables | Example keystones |
|---|---|---|---|---|
| **Golden Ledger** | Shops and coins | Shop income, customer radius, bubble value | *Window Shopping:* shops count residents 2 tiles farther | *Chain Stores:* count milestones for shops come 20% sooner |
| **Iron Gears** | Industry and materials | Production speed, storage, sale price | *Night Shift:* industry +25% at night | *Just in Time:* processors never slow below 50% for lack of input |
| **Hearth and Home** | Homes and population | Rent, capacity, cheaper evolution | *Bunk Beds:* homes hold 25% more | *Urban Renewal:* evolving a home refunds half its cost as Mayor XP |
| **Green Thumb** | Nature and Beauty | Beauty strength and radius, farm yield | *Arborist:* each tree near a home counts double | *Garden City:* Beauty also boosts industry |
| **Grid and Road** | Power, transport, sturdy infrastructure | Power supply, road bonus, transit radius, storm and flood resistance | *Lightning Rods:* thunderstorms start half as many fires | *Main Street:* a building touching two roads gets the road bonus twice |
| **Heart of the City** | Needs, happiness, safety, requests | Civic radius, happiness multiplier, lower risk, faster recovery, request rewards | *Silver Lining:* the Rebuild Boom lasts twice as long | *Unshakeable:* Damaged buildings keep working at 50% · *Beloved Mayor:* the happiness cap rises from ×2 to ×3 |
| **Clockwork Mayor** | Automation and idle income | Automation speed and reach, idle rate (from 1% toward the 25% maximum) | *Sleepless City:* idle rate +3 points | *Autopilot:* bubbles collect at 100% value without clicking |
| **Mayor's Hustle** | Hands-on play | Bubble value, Overclock length, blimp frequency, Momentum, emergency rewards | *First Responder:* dousing a fire Overclocks the building | *Golden Touch:* every 20th bubble is golden and worth ×20 |

### The Madness ring

An outer ring that opens at City Rank 8 and links the tips of the branches. It holds the strangest keystones:

- *Cheese Standard:* Food is also a currency; surplus Food earns interest.
- *Pocket Dimension:* storage is unlimited.
- *Hamster Union:* Hamster Wheel Stations scale with population.
- *Déjà Vu:* blimp gifts trigger twice.
- *City That Never Sleeps:* night bonuses apply all day.
- *Mayor Squared:* Mayor Points earned from now on count double for the Madness ring.
- *Weatherproof:* thunderstorms, heatwaves and floods only bring their silver linings.
- *Pigeon Whisperer:* the giant pigeon becomes a tourist attraction.

## 4. Size and shape

| Part | Nodes |
|---|---|
| Centre | 1 |
| 8 branches × about 36 | about 290 |
| Cross-links between neighbouring branches (hybrid notables) | about 24 |
| Madness ring | about 36 |
| **Total** | **about 350** |

Layout is polar. Each branch owns a 45° sector. Depth is the distance from the centre. Nodes are grouped into small clusters (a named neighbourhood of five to eight nodes) connected by short paths, so the tree reads as districts and streets rather than a spider web. Neighbouring branches are thematically related so that the cross-links make sense (Homes next to Heart, Heart next to Green Thumb, Green Thumb next to Iron Gears through farming, and so on).

Positions are computed from the data by a deterministic layout function, then nudged by hand where needed. Nobody types 350 pairs of coordinates.

## 5. Data format

Nodes are plain data in `src/data/skilltree/`, one file per branch:

```ts
{
  id: 'ledger.window_shopping',
  type: 'notable',
  cluster: 'high_street',
  after: ['ledger.customers_3'],          // what it connects to
  effect: { stat: 'shop.customerRadius', add: 2 },
  icon: 'shop_window',
}
```

Effects use the same modifier system as upgrades, policies, advisors and achievements: a stat name and an operation (`add`, `mul`, `set`, `unlock`). One code path applies every bonus in the game, so adding a node never needs new system code unless it is a keystone with a new rule.

Chains of small nodes are generated from a short description (stat, steps, value per step) to keep the files small and the balance consistent.

## 6. Interface

- Full-screen panel with its own canvas. Drag to pan, wheel to zoom, the same feel as the city.
- Nodes are 16×16 pixel icons in frames: round for small, square for notable, a gold octagon for keystones. Owned nodes are lit, available ones pulse gently, locked ones are dim.
- Hover shows the effect, the current total for that stat, and the path cost from your nearest owned node. Clicking a distant node offers to buy the whole path.
- Search box that highlights matching nodes ("rent", "idle").
- Each branch has a background tint and a tiny landmark illustration so you always know where you are.
- A sound and a small burst when a node is bought; a bigger moment for a keystone.

## 7. Pacing

- First point at Town rank; the player can afford about 10 nodes in the first two hours.
- About 260 points by Absolute Madness (roughly 32 hours of play, so a point every seven minutes or so). The tree cannot be finished without Madness Levels, so choices matter for a long time but nothing is permanently missed.
- Early small nodes are worth +5% to +10%. Deep ones are worth more, so the tree keeps up with the economy's inflation.
