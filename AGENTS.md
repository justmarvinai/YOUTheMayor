# AGENTS.md

Working rules for any AI coding agent in this repository. `CLAUDE.md` imports this file and adds Claude-specific notes.

**Mayor Madness** is a browser game: an inflated incremental city builder with light management (needs to meet, trouble to handle, the odd disaster), in code-generated pixel art, with a city that has no size limit. Deployed on Vercel. Electron and Steam come after version 0.0.1.

---

## 0. Development gate (read this first)

> **STATUS: WAITING FOR THE OWNER. Milestone M6 (management layer) is finished; M7 is not allowed yet.**
>
> The project owner has said: *"You will NEVER start coding without me allowing you to."*
> Permission was given for M1, M2, M3, M4, M5 and then M6 (2026-12-07: "Start with M6"). M6 was finished on 2026-12-07. Permission does not cover M7: until the owner allows M7, only documents, answers to the owner's questions and fixes to finished milestones that the owner asks for may be written. Update this box whenever the owner allows the next milestone, and record it in `CHANGELOG.md`.

Approval of one milestone or feature is not approval of the next thing that looks related. When in doubt, ask.

## 1. Read before working

| Document | Read it when |
|---|---|
| `ROADMAP.md` | Always. It says what the current milestone and next action are. |
| `USER_QUESTIONS.md` | Always. The owner's answers override the proposed defaults in every other document. |
| `docs/GDD.md` | Before any gameplay work |
| `docs/ARCHITECTURE.md` | Before any code |
| `docs/art/ART_INSTRUCTIONS.md` (the art bible) | Before drawing or changing **any** sprite. Sections 1 to 5 at minimum. |
| `docs/ART_PIPELINE.md` | With the art bible |
| `docs/CONTENT.md`, `docs/ECONOMY.md`, `docs/SKILL_TREE.md`, `docs/TUTORIAL.md`, `docs/UI_UX.md` | When working in that area |
| `docs/DECISIONS.md` | Before proposing a different approach to something already decided |

## 2. The owner's standing wishes

1. Never start coding without permission, milestone by milestone (section 0).
2. Give the pixel art your absolute best. The art bible is law.
3. The game must feel directed and designed, but do not overcomplicate anything.
4. The city must be able to become absurdly large. Nothing may impose a limit.
5. There is real management: trouble, negative events and disasters exist, so the mayor has something to rule. They must never feel extremely depressing.
6. Never punish free design. Where a player puts things is always their choice.
7. It is an active game. Idle income is very low: 1% of active income, upgradeable to 25% at most, starting after 2 hours away.
8. No hard end. A first playthrough reaches Prestige Level 1 after about 30 to 35 hours. Prestige itself (a second city in a new theme) comes after 0.0.1 and is shown as "COMING SOON" until then.
9. Everything runs on Vercel as a static site.

## 3. Design rules that code must respect

- **Fair trouble.** Negative effects are part of the game, inside ten hard rules (`docs/GDD.md` section 8). In short: nothing built is ever destroyed (buildings become Damaged and are repairable); progress never goes backwards; every setback is temporary and resolves by itself; every setback has prevention, a response and a recovery; disasters are announced; harm is capped; there is always a silver lining; nothing bad happens while the player is away; layout is never punished; experimenting is free. A negative mechanic that breaks one of these is a bug.
- **Several cities, several themes, later.** A save is a mayor's career with a list of cities; 0.0.1 has one. Every piece of content belongs to a theme; 0.0.1 has one. Simulation code takes a city as an argument and keeps no global city state.
- **Scale.** No loop over all buildings, tiles or citizens in the frame or the simulation tick. Aggregate per type, react to changes, budget everything that is per-object. See `docs/GDD.md` section 9 and `docs/ARCHITECTURE.md` section 5.
- **Data-driven content.** Buildings, upgrades, skill nodes, policies, requests and so on are data in `src/data`. Systems never special-case a named item.
- **One modifier system.** Every bonus and every penalty in the game is a stat name plus an operation.
- **One new idea per City Rank.** Do not surface a system before its unlock.

## 4. Art rules (short form; the art bible is the full form)

1. All world and interface art is drawn in code with `Pix` at boot. **No image files, SVG, CSS drawings or icon fonts.**
2. Deterministic: `hash2` or seeded `mulberry32` in sprite code. Never `Math.random()`.
3. Palette ramps only. New ramps follow the ramp rule and need the owner's agreement.
4. 16 px tiles, integer positions, integer zoom, nearest-neighbour.
5. Light from the top-left. Shadows fall to the bottom-right.
6. Sprite pixels are fully opaque or empty.
7. 1 px margin, then `outline()` once, last.
8. A building sprite is exactly as wide as its footprint and sits on the footprint's bottom edge.
9. Every window is registered for night lighting.
10. **Render it and look at it.** At least two render-look-fix passes per sprite, then a scene check by day and night. Never judge a sprite from its code.

Reuse helpers. Write a helper when a third sprite needs the same construction. Do not copy and edit pixel code.

Two things to know about the art code:

- Sprite code (`src/art/sprites/` and `src/art/helpers.ts`) is not auto-formatted. It is written one feature per line, as in the art bible, and the formatter would break that up.
- The sprites ported from the prototype must stay pixel-identical to `docs/art/art-reference.js`. `npm test` compares them and fails on any difference. A deliberate change to an existing sprite needs the owner's agreement first, then `npm run hashes:update`.

## 5. Code rules

- TypeScript strict. No `any` without a comment explaining why.
- Dependency direction: `core` ← `art`, `data` ← `sim` ← `render`, `agents`, `ui`. The simulation imports no DOM, rendering or interface code.
- Money is `Decimal`. Do not mix it with plain numbers.
- Simulation randomness comes from the named seeded streams. `Math.random()` is for cosmetic effects only.
- All player-visible text goes through the string table.
- No new runtime dependency without the owner's agreement. Current allowance: `preact`, `@preact/signals`, `break_infinity.js`.
- No network requests at runtime. No CDN assets.
- Changing the save format requires a migration and a migration test.
- Comments explain why, not what. Match the surrounding style.

## 6. Commands

| Command | Does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build into `dist/` |
| `npm run typecheck` | TypeScript without emitting |
| `npm run lint` | Biome lint and format check (`npm run format` fixes what it can) |
| `npm test` | Unit tests, including the art parity and sprite hash tests |
| `npm run test:e2e` | Playwright tests against the production build, including the pixel comparison of the renderer and the performance scene |
| `npm run perf` | Only the performance scene: 100,000 buildings, main-thread time and draw calls at every zoom |
| `npm run sheet` | Render the art contact sheet to `shots/sheet.png` |
| `node tools/shot.js <page> <out.png> [width] [height] [selector]` | Screenshot of a contact sheet or of the game. The header of the file lists the options (only some ids, night, zoom). The world view takes `zoom`, `x`, `y`, `day`, `t`, `lod`, `stress`, `sky=0`, `hud=0` in the query. |
| `npm run export:png` | Write every sprite as a PNG with a manifest into `art-out/` |
| `npm run review:world` | Review sheets of the world view into `shots/review/` (far zoom by day and night, close zoom by day, dusk and night) |
| `node tools/scene.js <out.png> <building ids> [zoom] [day] [width] [height]` | Chosen buildings in the world view, every look of each, in a row by a road; a building that needs the shore gets a second picture by the water |
| `node tools/lod-sheet.js <out.png> [scale] [same]` | The far-zoom versions of chosen sprites at every level |
| `node tools/terrain-map.js <out.png> [seed] [step] [tiles across]` | A map of the generated land |
| `npm run hashes:update` | Accept changed sprite pixels on purpose (rewrites the stored hashes) |
| `npm run balance` | Headless balance simulation (from M8) |

## 7. Workflow for a task

1. Read `ROADMAP.md`. Take the next unticked item of the current milestone unless the owner asked for something else.
2. Read the documents that cover it.
3. Implement the smallest complete version. Add or update tests.
4. For art: run the render-look-fix loop and save a review sheet.
5. Run typecheck, lint and tests. Run the game and check the change in it.
6. Update `CHANGELOG.md` under Unreleased, in plain language.
7. Tick the item in `ROADMAP.md`. Update "Where we are" if the milestone changed.
8. If a design or technical decision changed, update the affected document and add an entry to `docs/DECISIONS.md`.
9. Commit with a clear message (`feat:`, `fix:`, `art:`, `docs:`, `perf:`, `test:`, `chore:`). Push to the working branch. Open a pull request only when the owner asks.

## 8. Definition of done

- It works in the running game, not only in tests.
- It holds at scale: checked against the stress city where relevant.
- It respects the fair-trouble rules (`docs/GDD.md` section 8).
- It is data-driven and uses the string table.
- Typecheck, lint and tests pass.
- Art has passed the checklist in `docs/ART_PIPELINE.md` section 5.
- `CHANGELOG.md` and `ROADMAP.md` are updated.
- Report honestly what was done, what was not, and what was not verified.

## 9. Do not

- Write game code for a milestone the owner has not allowed yet (section 0).
- Add image, audio or font assets to the game. The self-hosted Jersey 10 font is the one exception. Review renders under `docs/` are fine.
- Introduce a negative effect that breaks a fair-trouble rule: a destroyed building, lost progress, a permanent penalty, an unannounced disaster, anything bad while the player is away, a penalty for layout, or a fail state.
- Hard-code a map size or an entity limit.
- Edit `docs/art/ART_INSTRUCTIONS.md` or `docs/art/art-reference.js`. They are the owner's reference.
- Put secrets, personal data or AI model names in the repository or in commit messages.
