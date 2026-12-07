# Mayor Madness: Interface, Controls and Title Screen

Status: **accepted direction** (owner's answers of 2026-12-06 applied). All interface art follows section 14 of the art bible: code-drawn nine-slice frames, Jersey 10 type, 2 CSS pixels per art pixel.

---

## 1. Principles

1. **The city is the star.** The interface sits at the edges and stays small. One key hides it all.
2. **One panel at a time.** Opening a panel closes the previous one. No window management.
3. **Every number explains itself.** Hover any value to see where it comes from, layer by layer.
4. **Show the consequence before the click.** Placement ghosts, upgrade previews and skill-node tooltips all show the before and after.
5. **Nothing appears before it is unlocked.** The interface grows with the City Rank.
6. **Feedback for everything.** Every action has a sound, a motion and a number.

## 2. Screens

| Screen | Contents |
|---|---|
| Title | Section 7 |
| Game | The city with the HUD |
| Panels | Upgrades, Master Plan, Council, Policies, Requests, City Watch, City Ledger, Landmarks, Achievements, Album, Statistics, Handbook, Settings, Prestige ("COMING SOON") |
| Overlays in the world | Minigame window, dialogue box, dilemma card, disaster warning banner, rank-up celebration, "Welcome back" panel, photo mode |
| Save slots | Three slots with a thumbnail, city name, rank, population and play time |

## 3. HUD layout

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [Lv 12 ▓▓▓░░] Maplebrook · Town     ●1.23M (+4.5K/s)  ☺86%  ⚡120/150   [☼ dial] [⚙] │
│ [Rank ▓▓▓▓▓░░░ 180/250 citizens]    Food 320 · Wood 88 · Stone 41 · …  ▾            │
│                                                                                │
│ ┌ To-Do / Requests ┐                                              ┌ Minimap ┐  │
│ │ ▸ Build a school │                                              │         │  │
│ │ ▸ Granny Maple…  │                                              └─────────┘  │
│ └──────────────────┘                                              [overlays]   │
│                                                                                │
│                               (the city)                                      │
│                                                                                │
│                                                   [Upgrades!] [Plan] [Council] │
│                                                   [Policies] [Ledger] [More…]  │
│ ┌──────────────────────────────────────────────────────────────────────────┐  │
│ │ Roads │ Homes │ Shops │ Industry │ Civic │ Power │ Landmarks │ Decor │ Tools │
│ │ [slot][slot][slot][slot][slot][slot][slot][slot]  ◂ ▸     cost · count    │  │
│ └──────────────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **The look (from M6, decisions 63 and 64):** the city's name and rank are a plate at the top left: a gold medal with the rank's number, the name on a red ribbon, and the goal of the next rank under them. The numbers sit on sunk plates in the top middle; saves and settings are two icon buttons at the top right. Every tab, tool and panel button has an icon, the big choices are tall buttons, the build bar's slots are picture cards on plinths, and every piece casts a hard shadow to the bottom right. News (a new rank, Welcome back) comes in under the top bar and the city's plate, never over them.
- **Top bar:** Mayor level and XP, city name and rank, coins with income per second, happiness, power, the City Watch badge, the day dial, settings. Below it the rank progress bar and a collapsible materials tray.
- **City Watch badge:** a small shield that is calm when nothing is wrong, shows a count when troubles are open, and pulses during a disaster warning. Clicking it opens the City Watch panel: five risk gauges with hints, the forecast, a list of what is going wrong with "go there" buttons, and "Repair all".
- **Warning banner:** when a disaster is announced, a banner slides in under the top bar with its name, a countdown and the one thing you can do about it. It never covers the city centre and never needs to be dismissed.
- **Left:** the To-Do list early, the request tracker later. Open troubles appear here too, each as one line with an icon.
- **Right:** minimap (click to jump), overlay toggles.
- **Bottom:** the build bar with category tabs and slots showing the 24×24 mini icon, price and owned count. A slot glows when affordable. The Decor tab has sub-categories and a search field because it holds hundreds of items.
- **Bottom right:** panel buttons. A button shows a small badge when something inside is affordable or new.
- **Power plate (from Town, decision 69):** a bolt and supplied/wanted, white while covered, amber while short, red in a brownout. Its tip says what power adds and, while short, what to build; a click opens the City Ledger. A brownout is told in the status line when it starts and when it ends.
- **City Ledger (from M6, decision 68):** opens with L, with its button at the bottom right, whose badge counts the amber lines, or with a click on a material or the power in the top bar. From Town the power has the first line: how much of the demand is covered, supplied, wanted and the difference, and the same kind of hint. One line for each material the city has, makes or uses: what is stored and how full its room is, then made, used and net a second. Under it a hint: in amber with an alert icon when it is short (what to build), otherwise how it stands (enough, how long the stock lasts, what the surplus sells for).
- **Needs (from Village, decision 70):** a home's card has a row of its needs under its lines: each need's icon on a slot, with a green tick when met, or faded with a red badge when not (a supply met in part keeps its colour and has the badge), then "2 of 3 met". A need's tip says it is met, or what would bring it: the types that serve it and how far they reach, the share of a supply with what to build, or the power plant to build. The card of a building that serves a need says for how many homes, with the need's icon, how far it reaches and for how many citizens, and its Beauty. The build bar says what a building brings once homes want it. The Ledger's line of a material the citizens use says how much they want, and while Food is short that they are going hungry; the status line tells when hunger starts and when it ends.
- **Happiness (from Village, decision 75):** a plate in the top bar with the citizens' average happiness, 0 to 100, and a face that smiles from 75, frowns below 40 and is content between. Its tip says what happiness multiplies, where it comes from (needs met, hunger, brownout) and that a home's card shows which needs. A home's card has a Happiness line among its multipliers ("×1.66, 83 of 100: needs met +33"), its City line says what the citizens' happiness adds, and its row of needs ends with the home's own face.
- **Evolution (from Village, decision 75):** a home's card has a section for its next tier: the tier's miniature, "Next: Townhouse", what it gains ("12 citizens instead of 4"), and how many of the needs it takes are met in full, with a tick or an alert; under it, what else is missing. A gold Evolve button carries the fee in coins and materials, in red where short, and is faded until the home can evolve. A tier of a later rank says when it comes ("Next: Apartments, once the city is a Borough"), with its miniature faded and no button. An arrow bubble floats over up to four homes on screen that can evolve now; a click on it evolves the home. The status line tells the news ("Townhouse! 8 more citizens moved in."), and Ctrl+Z takes it back.
- **The plate beside the ghost (from M6, decision 77):** while a building is placed or moved, a small plate beside its ghost says what it would do at that spot: what it would earn or make there, each bonus the spot gives with a tick ("2 Farm Fields +32%", "Road +25%"), and dimmed with an arrow those it could get and does not ("Beside a road: +25%"). A home from Village adds its needs there and its face; a Well says whom it would reach, a decoration how many buildings it would make prettier, a Farm Field how many buildings it would help. A building being moved also says the same number where it stands now. Off the city's land or on water the plate says why it cannot go there; on a taken spot it steps aside, as the red ghost says enough. It never takes the pointer. Warnings of what a spot is exposed to ("no fire cover here") join it with the risks of M7.
- **Prestige button:** visible from City rank in the panel row, with a "COMING SOON" ribbon. It opens a teaser panel: silhouettes of differently themed skylines, a line from Dindelflute, and a progress bar toward Prestige Level 1.
- **Selection panel:** clicking a building opens a compact card near it: name, what it produces, the multiplier breakdown, its synergies as a list, and buttons for evolve, move and demolish. A works shows what it makes a second beside the icon of the material, and how well each of its inputs is supplied.

## 4. Controls

| Action | Mouse | Keyboard |
|---|---|---|
| Pan | Drag with the right or middle button, or the left button on empty ground | W A S D or arrows |
| Zoom | Wheel, toward the cursor. One notch is one step. | + and − |
| Whole city view | | M |
| Jump to Town Hall | | Home |
| Camera bookmarks | | Ctrl+1 to 4 to set, 1 to 4 to jump |
| Select | Left click | |
| Place | Left click. Drag for roads, fences and brushes. | |
| Cancel tool | Right click | Esc |
| Rotate variant or flip | | R |
| Bulldoze, Move, Blueprint | | B, V, C |
| Undo | | Ctrl+Z |
| Demolish the selected building | | Delete |
| Debug panel (development builds) | | F3 |
| Open panels | | U upgrades, P plan, Q requests, L ledger, X City Watch |
| Jump to the next trouble | | Space |
| Repair all | | Shift+R |
| Hide interface | | Tab |
| Photo mode | | F9 |

Touch (pinch to zoom, drag to pan, tap to place) works at a basic level; a phone layout is not part of 0.0.1.

## 5. Overlays

Toggled from the minimap corner once there is a minimap. Until then (M6) they open at Town from a column of buttons at the top right, under the Saves and Settings buttons. One overlay is on at a time: its button is gold and pressed, and its legend opens to the left of the column with the overlay's name, a sentence on what it shows, a swatch for each of its colours (drawn with `Pix`, as the colour lies over a building or over the ground) and, where the economy keeps them, counts. The button again, the legend's close button or Escape (the last step of the Escape chain) turns it off. An overlay and a panel are not open together (principle 2; the legend counts as a panel): opening the Upgrades or the Ledger turns the overlay off, and turning an overlay on closes the panel that is open. While the column is there, an open panel stands to its left, so no button is ever under it (decision 86).

Under an overlay the whole city is veiled: greyed to a fifth of its colour and darkened towards ink. What the overlay is about is drawn over the veil in its colour, at the lightness of each of its own pixels, so buildings keep their shading and their lit windows. A colour that means something is missing is light grey with darker stripes on every fourth diagonal, which reads without colour vision. The look is the same by day and by night and at every zoom (decision 78).

| Overlay | Shows |
|---|---|
| Needs | Coverage of one chosen need, chosen in the legend: homes with it in green, homes without it striped grey, what brings it in its own colours, and its reach tinted in the need's colour with a line along the edge. The legend counts the homes with and without it. |
| Risk | One chosen risk (fire, crime, illness, traffic): protected areas clear, unprotected areas hatched in amber. Damaged buildings are marked. (M7) |
| Synergy | Gold for buildings that get a bonus from their neighbours, striped grey for those that could and have nothing near, green for those that give one; lines from the selected or ghost building to everything it benefits from (gold) or benefits (green) |
| Beauty | The ground in four steps of pink, from +2% to +30% or more; decorations keep their colours |
| Land | Owned plots, plots for sale with prices (shown by the Land tool) |
| Power | What uses power in gold (striped while the supply is short), what makes it in pale blue; the legend says how much is supplied and what it multiplies |
| Productivity | Each building's local multiplier (Beauty, synergy, road, customers) in five steps from striped grey (none) through teal to gold (×2 or more), to find the best and weakest spots |

Overlays use colours that remain distinguishable with common colour-vision differences, and always pair colour with an icon or pattern.

## 6. Juice

Small things that make it feel good. All follow the art bible's animation rules (few frames, whole pixels).

- Buildings pop in with squash and a puff of dust.
- Coins from bubbles fly along an arc to the coin counter, which ticks up with a rising pitch.
- Floating numbers in the pixel font with an ink outline.
- A purchase you could not afford before makes its slot shine once when it becomes affordable.
- Rank-up: the camera eases to the Town Hall, fireworks, confetti, a banner, Dindelflute plays his flute.
- Evolving a home: the new sprite pops in with its dust, and its new citizens rise over it as a number with teal sparkles. A moment of scaffolding before the pop comes with the scaffolding overlay of M7.
- A building that brings a need (decision 85): when it is placed, the need's icon rises over the homes on screen that now have a need they want, as big as the icons in the bubbles, at most twelve, spread over them, with a few sparkles in the need's colour; the status line says how many ("10 homes nearby have Education now.").
- Overclocked buildings sparkle and their smoke doubles.
- Buying a skill node sends a pulse along its connections.
- Trouble has juice too: flames lick and dark smoke rises, a fire engine races over, storm clouds roll across the map with lightning, crews raise scaffolding and the building pops back to normal with a sparkle.
- The relief payment and the Rebuild Boom arrive with a small fanfare, so a disaster ends on an up note.
- Screen shake is used only for earthquakes, lightly, and is off with reduced motion. Flashes are short and can be turned off.

## 7. Title screen

The first impression, and the place where "a giant living pixel city" is promised before the player has built anything.

**Composition.** The real game renderer shows a hand-authored showcase city (stored as a blueprint, simulated live), with the camera drifting slowly along a planned path: over a harbour, up a boulevard, past a Ferris wheel, across a park. Time of day runs faster than in the game, so within a minute the visitor sees day, a golden dusk, and night with every window and lamp lit.

**Logo.** "MAYOR MADNESS" in chunky code-drawn pixel letters: gold face, plum outline, a hard shadow to the bottom-right in keeping with the light direction. A tiny skyline grows out of the top edge of the letters. A mayoral sash hangs across the "M". On load the letters drop in one by one with a squash, then idle with a slow shine that sweeps left to right. Two or three versions will be shown to the owner.

**Life.** A blimp crosses towing a banner with the version number. Gulls. Cloud shadows. Fireworks over the logo every so often at night. Dindelflute stands at the bottom-left on a small balcony and waves; he reacts when hovered (tips his hat) and clicked (plays three notes).

**Menu.** A pixel panel at the lower right: Continue (with the city name and rank), New City, Load, Settings, Credits. Keyboard and mouse both work. Hovering a button plays a soft tick and nudges it by one pixel.

**First run.** With no save, the menu shows only New City and Settings, and Dindelflute holds a sign: "Mayor wanted."

**Loading.** Sprite generation happens behind the title's first frame. A segmented pixel progress bar fills while a Dindelflute tip is shown. Target: under 2.5 seconds.

**Music.** The main theme starts on the title screen and continues into the game without a cut.

## 8. Settings

| Group | Options |
|---|---|
| Display | Interface scale (2×, 3×, 4×), fullscreen, day and night on or always day, weather effects, flashes, reduced motion |
| Performance | Automatic, or manual limits for citizens, traffic, particles and far-zoom detail; frame-rate cap |
| Audio | Master, music, effects, ambience; mute when in background |
| Game | Trouble level (Calm, Normal, Mayhem), number notation, Dindelflute chatter, confirmations, edge scrolling |
| Saves | Slots, export, import, autosave interval, wipe |
| About | Version, credits, changelog |

## 9. Accessibility

- All interface text is real text at the two sizes the pixel font supports, with strong contrast on the dark panels.
- Nothing depends on colour alone.
- Time pressure is mild and optional. Minigames have no fail state. Every trouble resolves by itself if left alone; acting only makes it cheaper. The Calm trouble level halves how often things go wrong.
- Warnings are never sound-only or colour-only: each has a banner, an icon and text.
- Reduced motion and no-flash options.
- Everything reachable with the mouse alone. Key rebinding is planned after 0.0.1.

## 10. Responsive rules

- Minimum window 1280×720. The interface scale is the largest integer at which the HUD fits.
- The world canvas always fills the window. The HUD anchors to edges, so ultrawide screens simply show more city.
- Text never sits inside a frame it can overflow: frames size to their longest label, as the art bible warns.
