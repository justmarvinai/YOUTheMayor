# Art review sheets

One set of sheets per batch of art, for the owner to look at. Sprites are shown enlarged on the grass colour, the way they are judged while drawing. Newest batch first.

## M5: boats on the water and the blimp (2026-12-07)

New art in the style of the art bible, 54 sprites, each drawn both ways round and lit from the top left either way (the light does not flip with the picture). The boats are seen from the side and anchored at the middle of their waterline, with a soft shadow on the water; the foam behind them has no outline, as it is water and not a thing. The blimp is shaded as stacked teardrops, the art bible's recipe for round things. A first blimp of 42 pixels looked smaller than the cargo ship at zoom 1; it is now 52.

| Sheet | Shows |
|---|---|
| `m5-boats-blimp.png` | Every boat and the blimp at 5× on the water colour, by day and by night (fishing boats, cargo ship and blimp lit); the foam at 4× in its three sizes and three frames; the bay by the town at zoom 3 with a rowing boat and the blimp's shadow on the water; a lake at zoom 3 by day and by night; the coast at zoom 1 by day and by night; the coast at 1/4 and its middle enlarged 3×; the blimp at zoom 5 by day, and by night the other way round with its beacon on. |

## M5: a citizen's thought (2026-12-07)

The bubble is a standard panel; the two puffs of its trail are new interface art, 7×7 and 4×4, shaded as little balls in the panel's frame colours and lit from the top left. A first version with the panel's dark fill inside read as holes in the street; the frame colours read as part of the bubble.

| Sheet | Shows |
|---|---|
| `m5-thought.png` | The game at zoom 3 on a 2× screen: a citizen's thought over their head by day, one that hangs below a citizen near the top bar, one at night, and one at zoom 1; then the trail and the citizen close up on a 4× screen. |

## M5: smoke, dust and the animated buildings (2026-12-07)

No sprite was drawn for these. The particles follow the art bible (section 12) to the number; the sheet shows them so they can be judged before trouble uses the dark ones.

| Sheet | Shows |
|---|---|
| `m5-particles.png` | Every kind of particle at 5× on the grass colour, eight frames each, by day and by night (from `tools/particles.html`): a home's chimney, the works' plume, the dust of a new building, and the dark smoke and sparks of a damaged building, which M7 will use. Then the game at zoom 4: a street of chimneys smoking by day and by night, and the dust as a General Store is put up. Last, the animated buildings in the game: the fountain, the flag and the rotor in three frames, and crops at three ages. |

## M4: the first new buildings, decorations and the Dirt Track (2026-12-07)

New art in the style of the art bible (question 61). Each sheet shows the sprites enlarged on the grass colour by day and by night, then in a scene, then the miniatures as the build bar shows them.

| Sheet | Shows |
|---|---|
| `m4-village-buildings.png` | Lemonade Stand, Bakery, General Store and Well, both looks of each at 6× by day and by night; a high street with all four at zoom 5, by day and by night; every new miniature at 4×; the Shops tab as it is in the game |
| `m4-decorations.png` | All 34 decorations at 5× by day and by night (the last one, the prototype's lamp post, is not new: the roads put it up); a little park at zoom 3 by day and by night, and at zoom 5; the Decor tab with its sub-categories and an item's tooltip |
| `m4-dirt-track.png` | The 16 tiles of the Dirt Track at 8× by day and by night, after three road pieces; a loop round the park and a lane to the farm at zoom 1; far zoom at 1/2 and 1/8, enlarged |

## M4: the effects of play (2026-12-06)

No sprite was drawn for these: they are the effects that the game paints over the world and the interface, made from the coin and wheat icons, the pixel font and the palette.

| Sheet | Shows |
|---|---|
| `m4-play-effects.png` | A coin bubble popped (the amount floats up, the coins fly to the counter); a wheat bubble over a ripe field and its harvest, at night; the ×2 of a count milestone, enlarged 2×; the upgrades panel; a new rank by day and at night (banner, confetti, fireworks over the Town Hall). The world is at zoom 2, as in the game. |

## M3: the gravel path (2026-12-06)

The first new sprites of the game: 16 auto-tiles of a gravel path (question 60).

| Sheet | Shows |
|---|---|
| `m3-gravel-path.png` | The 16 tiles at 8× by day and by night, next to three road pieces, and a small square with paths at zoom 3 (day and night), 1 and 5 |

## M2: the world view and the far-zoom looks (2026-12-06)

No sprite was drawn or changed in this milestone. These sheets show the new renderer, and the small sprites that are generated for far zoom. The town is the test city: random buildings on a street grid, denser towards the middle. The owner chose look A, "bold" (question 59); the game has only that look now, and `npm run review:world` renders only it (into `shots/review/`, so these sheets stay as they were shown).

| Sheet | Shows |
|---|---|
| `m2-far-zoom-true-size.png` | The same town at 1/2, 1/4 and 1/8 in both candidate looks, A "bold" (chosen) and B "clean", as the game showed them. This is the sheet for question 59. |
| `m2-far-zoom-enlarged.png` | The middle of those pictures enlarged 3×, to look at single buildings |
| `m2-far-zoom-night.png` | Both looks by night: lit windows, street lights, headlights |
| `m2-close-zoom.png` | The town at 2× by day, at dusk and by night |

## M1: the prototype's art, ported (2026-12-06)

Nothing here is newly drawn except the interface pieces. The sprites are the prototype's, and tests prove them pixel-identical to it.

| Sheet | Shows |
|---|---|
| `m1-all-sprites-day.png` | All 224 sprites and 4 glows at 4×, in id order |
| `m1-all-sprites-night.png` | The same by night: graded, windows lit, glows added |
| `m1-interface-kit.png` | Panels, buttons, progress bars, the pixel font and the interface colours. The "Disabled" button uses the new grey of question 58. |

Cloud shadows are shown at 27% so their shape can be judged; the game lays them over the city at 8.5%.
