# Art review sheets

One set of sheets per batch of art, for the owner to look at. Sprites are shown enlarged on the grass colour, the way they are judged while drawing. Newest batch first.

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
