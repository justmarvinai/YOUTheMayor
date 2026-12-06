# Mayor Madness

An inflated incremental city builder with light management, in code-generated pixel art.

You inherit a sleepy hamlet from the eccentric former mayor, Dindelflute, and grow it into an absurd, endless pixel megacity that is alive at every zoom level. Earn coins, buy upgrades, fulfil your citizens' wishes, decorate with hundreds of items, and keep expanding. Things go wrong too: fires, crime waves, storms and the occasional giant pigeon keep the mayor busy, but nothing you build is ever lost. The city has no size limit and the game has no hard end.

![Reference art from the prototype](docs/art/reference-sheet.png)

## Status

**Planning.** The design and the technical plan are written, and the owner's answers of 2026-12-06 are worked into them. No game code exists yet; coding starts when the owner gives permission. See `ROADMAP.md` for the path to version 0.0.1 (the first full release) and `USER_QUESTIONS.md` for the answers so far and the few follow-up questions.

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

## Planned technology

TypeScript, Vite, a custom WebGL2 renderer, Preact for the interface, and no image assets: every sprite is drawn by code when the game starts. Hosted on Vercel as a static site. Electron and Steam follow after 0.0.1.
