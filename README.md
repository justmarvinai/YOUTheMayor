# Mayor Madness

An inflated incremental city builder with light management, in code-generated pixel art.

You inherit a sleepy hamlet from the eccentric former mayor, Dindelflute, and grow it into an absurd, endless pixel megacity that is alive at every zoom level. Earn coins, buy upgrades, fulfil your citizens' wishes, decorate with hundreds of items, and keep expanding. Things go wrong too: fires, crime waves, storms and the occasional giant pigeon keep the mayor busy, but nothing you build is ever lost. The city has no size limit and the game has no hard end.

![Reference art from the prototype](docs/art/reference-sheet.png)

## Status

**Milestone M3 is finished: building and saving. M4, the first playable loop, is in development.** The page opens your own city on an endless generated landscape, with fourteen zoom steps, day and night, drawn by a WebGL2 renderer that keeps every art pixel a whole number of screen pixels. A temporary build bar places buildings, roads and paths, bulldozes, moves, undoes and buys land; the city saves itself and comes back on the next visit, and the Saves panel has three slots with export and import. There are no coins or goals yet: those come with M4, which is in development. The debug panel (the Debug button or F3) has a "Build 100,000" button that opens a test city to prove the scale. See `ROADMAP.md` for the path to version 0.0.1 (the first full release) and `USER_QUESTIONS.md` for the answers so far.

The sprite sheets and the interface kit of M1 are at `?view=art`.

## Run it

Needs Node 22.

```bash
npm install
```

```bash
npm run dev
```

| Command | Does |
|---|---|
| `npm run dev` | Dev server with the world view |
| `npm run build` | Production build into `dist/` |
| `npm test` | Unit tests, including the comparison of every sprite with the prototype |
| `npm run test:e2e` | Browser tests against the production build |
| `npm run perf` | The performance scene alone: 100,000 buildings at every zoom |
| `npm run typecheck`, `npm run lint` | TypeScript and Biome checks |
| `npm run sheet` | Render the art contact sheet to `shots/sheet.png` |

## Documents

| File | What it is |
|---|---|
| `ROADMAP.md` | Milestones to 0.0.1 and the current state |
| `USER_QUESTIONS.md` | Questions for the project owner: the answers given, and the open follow-ups with recommended defaults |
| `CHANGELOG.md` | What changed |
| `docs/GDD.md` | Game design: pillars, loops and every system |
| `docs/CONTENT.md` | Every building, decoration, material, rank, advisor, minigame, event and disaster |
| `docs/ECONOMY.md` | Formulas and pacing targets |
| `docs/SKILL_TREE.md` | The Master Plan skill tree |
| `docs/TUTORIAL.md` | Onboarding and the character of Dindelflute |
| `docs/UI_UX.md` | Interface, controls and the title screen |
| `docs/ARCHITECTURE.md` | Technology, rendering, simulation, saving |
| `docs/ART_PIPELINE.md` | How the art bible is applied in this project |
| `docs/DECISIONS.md` | Why things are the way they are |
| `docs/art/ART_INSTRUCTIONS.md` | The art bible |
| `docs/art/art-reference.js` | The prototype's art code, the canonical example |
| `AGENTS.md`, `CLAUDE.md` | Working rules for AI coding agents |

## Technology

TypeScript and Vite today; a custom WebGL2 renderer and Preact for the interface from the next milestones. No image assets: every sprite is drawn by code when the game starts. Hosted on Vercel as a static site. Electron and Steam follow after 0.0.1.
