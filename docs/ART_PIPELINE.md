# Mayor Madness: Art Pipeline

`docs/art/ART_INSTRUCTIONS.md` is the art bible and **wins every disagreement**. `docs/art/art-reference.js` is the canonical example code. `docs/art/reference-sheet.png` is a render of the prototype's sprites for quick visual reference.

This file only adds what the bible does not cover: how its rules are applied in this codebase, what is new for a game of this size, and how the large amount of art gets made without losing quality.

---

## 1. What carries over unchanged

- The `Pix` toolkit, `PAL`, `hash2`, `mulberry32`, `mixHex` and every helper (`win`, `door`, `slab`, `plasterWall`, `brickWall`, `stoneBase`, `chimney`, `gableRoof`, `glassWall`, `awning`, `produce`, `bspr`, `lit`, `ellShadow`, `frame9`, `button9`, `barSegment`). They are ported to TypeScript modules with the same names, signatures and output. A snapshot test proves the port is pixel-identical to the reference.
- Every existing sprite: four home tiers with their variants, farm, workshop, market, fountain, turbine, bank, town hall, trees, bushes, rock, roads, lamp, people, cars, icons, bubbles, glows, clouds, gulls, UI frames.
- The ground painter, the layer order, the shadow pass, the day and night grade and the night lights.
- The ten rules that do not bend, and the draw, render, look, fix loop.

## 2. What is new

| Topic | Approach | Needs the user's agreement |
|---|---|---|
| **GPU atlases** | Finished `Pix` buffers are packed into textures instead of one canvas each. The pixels are identical; a browser test compares the GPU's picture with a plain painter's algorithm texel by texel. | No |
| **Far zoom** | Below 1× the integer-zoom rule cannot hold. Small sprite sets are generated from each `Pix` by a palette-preserving reduction, and distant regions are pre-rendered. Section 3b describes the method and the two candidate looks. | Agreed. The look is question 59, with renders in `docs/art/review/`. |
| **Landmark height** | Some landmarks need more than 57 rows above their footprint. Rule: allowed only for footprints of 3×3 or larger, never more than 1.5× the footprint depth plus 57 rows, and each one is reviewed in a street scene. | Agreed |
| **New ramps** | New materials (snow, desert rock, neon, fire, flood water, copper patina) get ramps that follow the ramp rule in section 4 of the bible and are checked on the contact sheet beside the existing ones. | Agreed. Each new ramp is shown on a contact sheet. |
| **Portraits** | Dindelflute and the council are drawn with `Pix` at about 48×48, with the same light, ramps and tinted outline. They are the largest hand-placed pixel work in the game and get extra look-fix passes. | No |
| **Logo and title** | Drawn with `Pix`, not with a font. Two or three versions are shown to the owner. | Agreed |
| **Animation in the shader** | Frames are still separate code-drawn sprites. The GPU only chooses which frame to show. | No |
| **Biomes** | The ground painter gets new classes (snow, desert sand, rock) with the same rules: a few flat tones, hard boundaries, sparse decals. | Agreed |
| **Damaged and trouble looks** | A building knocked out by trouble must look it. One generic transform, `damaged(p)`, turns any finished building into its Damaged version the way the prototype's broken workshop does by hand: registered windows go dark, a few hashed crack lines in the wall ramp's darkest tone, soot near the roof, and the night layer is cleared. Fire, flood water, snow and scaffolding are separate animated overlay sprites drawn on top. So 115 buildings need no hand-drawn second version, and damage never looks like a different art style. | No |
| **Weather and disaster effects** | Storm clouds, lightning, rain, a tornado funnel, a meteor, the giant pigeon: all code-drawn sprites and particles on the world grid, a few frames each, following the animation rules. Lightning is a one-frame multiply and add on the grade, off with the no-flash setting. | No |
| **Themes (after 0.0.1)** | The Prestige update adds differently themed cities (Steampunk, Medieval, Wild West, Cyberpunk are candidates). Each theme is a full art set: its own ramps, building families, terrain decals, people and vehicles, built with the same toolkit and rules. The registry is organised by theme from the start. | With that update |

## 3. Sprite ids and the registry

Every sprite gets a stable string id (`home.cottage.v2`, `shop.bakery`, `decor.bench.red`, `civic.fountain.f1`). The registry maps ids to sprite records. Building definitions in `src/data` refer to ids, never to functions. The in-game sprite sheet and the contact sheet list sprites by id.

How an id is built:

- Lower-case words joined by dots; a word may contain hyphens (`home.glass-tower.v0`). A test enforces the format.
- The first word is the family, and it decides where the sprite appears on the sheets: `home`, `shop`, `industry`, `civic`, `power`, `nature`, `road`, `decor`, `people`, `vehicle`, `bubble`, `icon`, `mini`, `fx`, `sky`, `ui`. A new family must be added to the sheet's list, or the development page refuses to start. That is deliberate: no sprite can exist without being inspectable.
- Then the thing, then what distinguishes this sprite from its siblings: `.v2` a variant, `.s3` a growth stage, `.f1` an animation frame, `.m05` a road connection mask, `.r` `.l` `.u` `.d` a direction, `.broken` or `.pressed` a state.
- An id never changes once a save file or a building definition can refer to it.

A sprite record keeps everything the bible lists (`c`, `w`, `h`, `p`, `fw`, `fh`, `ax`, `ay`, `shc`, `emv`, attachment points) and adds its atlas rectangles. One difference from the prototype: the pixel buffer `p` is the source of truth, and the canvases (`c`, `shc`, `em`) are made on first use. Ground shadows and lamp light are kept as pixel buffers (`shp`, `emp`), and glows as plain RGBA data, so the renderer can pack all of them into atlases.

### The loop in this project

The art is TypeScript, so the tools serve the project themselves; nothing has to be running first.

| Command | Result |
|---|---|
| `node tools/shot.js "tools/sheet.html?ids=home.*,shop.bank#8" shots/a.png` | A contact sheet of the sprites whose ids match, at 8×, on the grass colour |
| `node tools/shot.js "tools/sheet.html?ids=home.*&night=1#6" shots/n.png` | The same by night: graded, windows lit, glows added |
| `npm run sheet` | Every sprite at 8× into `shots/sheet.png` |
| `node tools/shot.js "index.html?zoom=3&night=1" shots/page.png 1500 900` | The development page (later: the game) |
| `npm run export:png` | One PNG per sprite, its night variants and shadow, and a manifest, into `art-out/` |
| `npm run hashes:update` | Accept changed sprite pixels after looking at them |

Then open the PNG and look at it. `shots/` and `art-out/` are not committed; review sheets for the owner go to `docs/art/review/`.

Sprite code (`src/art/sprites/` and `src/art/helpers.ts`) is excluded from the automatic formatter. The bible's style is one feature per line, and a formatter would break those lines apart.

### 3b. Sprites at far zoom

Nobody draws the small sprites; `src/art/lod.ts` derives them at boot, for 1/2, 1/4, 1/8 and 1/16:

- At level n, every block of 2ⁿ×2ⁿ pixels becomes one pixel. Its colour is the most frequent colour of the block, so the result uses only colours of the sprite itself. Ties go to the darker colour, which keeps windows and doors.
- Every level is made from the full-size sprite, never from the level before. Halving a half loses the roof colour by level 3.
- A block becomes a pixel when at least 40% of it is filled (50% for shadows). Night lights are generous: 10% of a block being lit is enough, so a far town still glitters.
- The block grid starts at the sprite's anchor, not at its corner. A building therefore looks the same on every tile, and the reduced ground lines up with the reduced sprites.
- The outline is the one choice: **bold** lets outline pixels win at half size, so a half-size house is a tiny icon with a full dark outline; **clean** leaves the outline out at every level, so only the body remains. From 1/4 outwards an outline would swallow the sprite, so neither look keeps it there.

Anything new that is drawn at full size gets its far versions for free. Two things to check for a new sprite: that it is still recognisable at 1/2, and that its roof colour survives at 1/8 (a roof that is mostly highlight stripes turns pale).

| Command | Result |
|---|---|
| `node tools/lod-sheet.js shots/lod.png 4 same` | Chosen sprites at every level in both looks; with `same`, small levels are enlarged to the size of the original |
| `npm run review:world` | The review sheets of the world view in `docs/art/review/`: both looks at 1/2, 1/4 and 1/8, by day and by night, and close zoom by day, dusk and night |
| `node tools/terrain-map.js shots/map.png 4242 16 3072` | A map of the land around the town, one pixel per tile, for tuning terrain |
| `node tools/shot.js "index.html?zoom=0.25&day=0.85&stress=6000&hud=0" shots/far.png 1280 800` | Any view of the world: `zoom`, `x`, `y` (tiles), `day` (0 to 1), `t` (animation time), `lod` (bold or clean), `stress` (test buildings), `sky=0`, `hud=0` |

## 4. Making a lot of art without losing the hand-made look

1. **Design comment first.** Every building function starts with the comment the bible asks for: the one identifying feature, footprint and size, ramps, what is lit and what moves, the charming details, how variants differ.
2. **Helpers over copies.** When a third building needs the same construction, it becomes a helper. Expected new helpers: `signBoard`, `neonSign`, `flatRoof` with rooftop props, `dome`, `column`, `fenceRun`, `crate` and `barrel`, `parasol`, `scaffold`, `crowd`, `smokeStack`, `tankRound`, `solarPanel`, `crane`.
3. **Parametric decorations.** One function, many items: a bench takes a wood ramp and a length; a flower bed takes a shape and a flower ramp; a statue takes a plinth and a figure bitmap. This is how 250+ decorations stay consistent.
4. **Batches by family.** Sprites are drawn a family at a time (all Village shops, all power buildings) so they are compared with each other on one contact sheet.
5. **The loop, every time.** Write, render at 6× or 8×, look, fix, render again; at least two passes per sprite. Then a scene check at zoom 1, 3 and 5, by day and by night, next to existing buildings.
6. **A review sheet per batch.** Each batch ends with a contact-sheet PNG saved under `docs/art/review/` so the user can look at the whole family and ask for changes.
7. **Snapshot hashes.** Once a sprite is accepted its pixel hash is stored. Any later change to its pixels fails a test until the change is confirmed on purpose.

## 5. Checklist for a new building

- [ ] Design comment written
- [ ] Width equals footprint × 16, bottom row on the footprint's bottom edge, 1 px margin, `outline()` called once at the end
- [ ] One roof ramp, one wall ramp, one accent, neutrals; a fourth colour only as a few pixels
- [ ] Left lit, right shaded, shadows to the bottom-right, touching planes differ by a ramp step
- [ ] Windows and doors at standard sizes, aligned, registered in `p.em`
- [ ] Two or three charming details
- [ ] Within the height budget for its class
- [ ] `bspr` shadow length about 15 to 20% of the sprite height
- [ ] Reads from its silhouette at 1×
- [ ] Night variants checked: right windows lit, frames dark
- [ ] 24×24 mini drawn for the build bar (redrawn simpler, not shrunk)
- [ ] Half-size far-zoom version checked
- [ ] Damaged version (from `damaged(p)`) checked by day and night
- [ ] Added to the contact sheet and the in-game sheet; review PNG saved; hash stored
- [ ] Definition and strings added in `src/data`

## 6. Order of art work

Art is produced alongside the systems that need it, not at the end. See `ROADMAP.md` for which families land in which milestone. The existing prototype sprites cover the first playable loop, so system work is never blocked on art.
