# Mayor Madness: Interface, Controls and Title Screen

Status: **proposed**. All interface art follows section 14 of the art bible: code-drawn nine-slice frames, Jersey 10 type, 2 CSS pixels per art pixel.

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
| Panels | Upgrades, Master Plan, Council, Policies, Requests, City Ledger, Landmarks, Achievements, Album, Statistics, Handbook, Settings |
| Overlays in the world | Minigame window, dialogue box, rank-up celebration, offline summary, photo mode |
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

- **Top bar:** Mayor level and XP, city name and rank, coins with income per second, happiness, power, the day dial, settings. Below it the rank progress bar and a collapsible materials tray.
- **Left:** the To-Do list early, the request tracker later.
- **Right:** minimap (click to jump), overlay toggles.
- **Bottom:** the build bar with category tabs and slots showing the 24×24 mini icon, price and owned count. A slot glows when affordable. The Decor tab has sub-categories and a search field because it holds hundreds of items.
- **Bottom right:** panel buttons. A button shows a small badge when something inside is affordable or new.
- **Selection panel:** clicking a building opens a compact card near it: name, what it produces, the multiplier breakdown, its synergies as a list, and buttons for evolve, move and demolish.

## 4. Controls

| Action | Mouse | Keyboard |
|---|---|---|
| Pan | Drag with the right or middle button, or the left button on empty ground | W A S D or arrows |
| Zoom | Wheel, toward the cursor | + and − |
| Whole city view | | M |
| Jump to Town Hall | | Home |
| Camera bookmarks | | Ctrl+1 to 4 to set, 1 to 4 to jump |
| Select | Left click | |
| Place | Left click. Drag for roads, fences and brushes. | |
| Cancel tool | Right click | Esc |
| Rotate variant or flip | | R |
| Bulldoze, Move, Blueprint | | B, V, C |
| Undo | | Ctrl+Z |
| Open panels | | U upgrades, P plan, Q requests, L ledger |
| Hide interface | | Tab |
| Photo mode | | F9 |

Touch (pinch to zoom, drag to pan, tap to place) works at a basic level; a phone layout is not part of 0.0.1. **(Q 28)**

## 5. Overlays

Toggled from the minimap corner. Each tints the world and adds simple icons.

| Overlay | Shows |
|---|---|
| Needs | Coverage of one chosen need: covered homes in green, uncovered in neutral grey (not red; nothing is wrong, something is available) |
| Synergy | Lines from the selected or ghost building to everything it benefits from or benefits |
| Beauty | A soft heat map |
| Land | Owned plots, plots for sale with prices |
| Power | Which buildings use power and the current bonus |
| Productivity | Each building's local multiplier as a colour, to find the best and weakest spots |

Overlays use colours that remain distinguishable with common colour-vision differences, and always pair colour with an icon or pattern. **(Q 37)**

## 6. Juice

Small things that make it feel good. All follow the art bible's animation rules (few frames, whole pixels).

- Buildings pop in with squash and a puff of dust.
- Coins from bubbles fly along an arc to the coin counter, which ticks up with a rising pitch.
- Floating numbers in the pixel font with an ink outline.
- A purchase you could not afford before makes its slot shine once when it becomes affordable.
- Rank-up: the camera eases to the Town Hall, fireworks, confetti, a banner, Dindelflute plays his flute.
- Evolving a home: scaffolding for a moment, then the new sprite pops.
- Overclocked buildings sparkle and their smoke doubles.
- Buying a skill node sends a pulse along its connections.
- Screen shake is not used. Flashes are short and can be turned off.

## 7. Title screen

The first impression, and the place where "a giant living pixel city" is promised before the player has built anything.

**Composition.** The real game renderer shows a hand-authored showcase city (stored as a blueprint, simulated live), with the camera drifting slowly along a planned path: over a harbour, up a boulevard, past a Ferris wheel, across a park. Time of day runs faster than in the game, so within a minute the visitor sees day, a golden dusk, and night with every window and lamp lit.

**Logo.** "MAYOR MADNESS" in chunky code-drawn pixel letters: gold face, plum outline, a hard shadow to the bottom-right in keeping with the light direction. A tiny skyline grows out of the top edge of the letters. A mayoral sash hangs across the "M". On load the letters drop in one by one with a squash, then idle with a slow shine that sweeps left to right. **(Q 23)**

**Life.** A blimp crosses towing a banner with the version number. Gulls. Cloud shadows. Fireworks over the logo every so often at night. Dindelflute stands at the bottom-left on a small balcony and waves; he reacts when hovered (tips his hat) and clicked (plays three notes).

**Menu.** A pixel panel at the lower right: Continue (with the city name and rank), New City, Load, Settings, Credits. Keyboard and mouse both work. Hovering a button plays a soft tick and nudges it by one pixel.

**First run.** With no save, the menu shows only New City and Settings, and Dindelflute holds a sign: "Mayor wanted."

**Loading.** Sprite generation happens behind the title's first frame. A segmented pixel progress bar fills while a Dindelflute tip is shown. Target: under 2.5 seconds.

**Music.** The main theme starts on the title screen and continues into the game without a cut. **(Q 36)**

## 8. Settings

| Group | Options |
|---|---|
| Display | Interface scale (2×, 3×, 4×), fullscreen, day and night on or always day, weather effects, flashes, reduced motion |
| Performance | Automatic, or manual limits for citizens, traffic, particles and far-zoom detail; frame-rate cap |
| Audio | Master, music, effects, ambience; mute when in background |
| Game | Number notation, Dindelflute chatter, confirmations, edge scrolling |
| Saves | Slots, export, import, autosave interval, wipe |
| About | Version, credits, changelog |

## 9. Accessibility

- All interface text is real text at the two sizes the pixel font supports, with strong contrast on the dark panels.
- Nothing depends on colour alone.
- No timing pressure anywhere; minigames have no fail state.
- Reduced motion and no-flash options.
- Everything reachable with the mouse alone. Key rebinding is planned after 0.0.1. **(Q 37)**

## 10. Responsive rules

- Minimum window 1280×720. The interface scale is the largest integer at which the HUD fits.
- The world canvas always fills the window. The HUD anchors to edges, so ultrawide screens simply show more city.
- Text never sits inside a frame it can overflow: frames size to their longest label, as the art bible warns.
