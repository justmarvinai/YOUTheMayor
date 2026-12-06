# Changelog

All notable changes to Mayor Madness are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Version **0.0.1** will be the first full release. Development builds before it are tagged `0.0.1-dev.N`, where N is the roadmap milestone.

Entries are written for players and for the project owner: what changed and why it matters, not which files moved.

## [Unreleased]

### Added

- The project plan: game design document, content bible, economy model, skill tree design, onboarding script, interface design, technical architecture, art pipeline and decision log (all under `docs/`).
- `ROADMAP.md` with fifteen milestones leading to 0.0.1.
- `USER_QUESTIONS.md`: the open questions, each with a recommended default.
- `AGENTS.md` and `CLAUDE.md`: working rules for AI coding agents.
- The art bible and the prototype's art code, stored unchanged under `docs/art/`, with a rendered reference sheet.

Milestone M1, "Skeleton and art toolkit" (2026-12-06), the first code:

- **The project builds.** A TypeScript and Vite project with linting, unit tests, browser tests, a GitHub Actions check on every push, and the configuration for Vercel.
- **All of the prototype's art now lives in the game's code.** The pixel toolkit, the palette, every helper and every sprite: 224 sprites and 4 light glows, each with a permanent id such as `home.cottage.v2` or `civic.town-hall`.
- **Proof that nothing changed on the way.** A test runs the original art code beside the new code and compares every sprite, shadow, night light and glow pixel by pixel. A second test does the same for the finished sprite sheet in a real browser and compares it with `docs/art/reference-sheet.png`. From now on a stored fingerprint per sprite makes any accidental change to a sprite fail the tests.
- **A development page** (what the Vercel preview will show until the game exists): the prototype's sprite sheet, every sprite by id with a day and night switch and three zoom steps, and the interface kit: panels, the gold panel, five button styles with pressed states, progress bars, the Jersey 10 pixel font and the interface colours. Everything on it is drawn by code; the page loads no image files and nothing from other servers.
- **Art tools**: `npm run sheet` renders a contact sheet of any sprites, by day or by night; `tools/shot.js` takes screenshots of any page or part of a page; `npm run export:png` writes every sprite as a PNG with a manifest.
- Review sheets of this milestone are in `docs/art/review/` (all sprites by day and by night, and the interface kit).
- One new small question for the owner: 58 in `USER_QUESTIONS.md`, about the grey used for disabled buttons. Answered the same day: the grey stays.
- The owner connected the repository to Vercel; the M1 build is deployed.
- The owner gave permission to start milestone M2 (world and renderer). `AGENTS.md` now says "IN DEVELOPMENT, milestone M2".

### Changed

The plan was updated on 2026-12-06 with the owner's answers to questions 2, 3, 4 and 5. Every other question keeps its recommended default.

- **Trouble is now a real part of the game.** The earlier "bonuses only" design is replaced by "Trouble, never heartbreak": two-sided happiness, shortages that hurt, a City Watch with five risk gauges, small local troubles, bad-luck events, ten announced disasters and Mayor's Dilemmas. Civic buildings now protect as well as please.
- **Ten fair-trouble rules** keep it from ever feeling depressing: nothing built is destroyed (buildings become Damaged and can be repaired), progress never goes backwards, everything resolves by itself, disasters are announced, harm is capped, there is always a silver lining, nothing bad happens while you are away, and layout is never punished.
- **Idle income is very low.** 1% of active income, upgradeable to at most 25%, starting after 2 hours away. This replaces the earlier 50% to 100% offline earnings.
- **Shorter road to the top, no hard end.** A first playthrough reaches Absolute Madness, the Prestige Level 1 threshold, after about 30 to 35 hours (was about 120). Madness Levels continue endlessly.
- **Prestige moves to an update after 0.0.1.** It never wipes and will unlock a second city in a new theme. In 0.0.1 it is shown as "COMING SOON" with a progress bar. Re-elections, Golden Keys and the City Charter are removed from 0.0.1.
- Saves and content are planned for several cities and themes from the first version, so the Prestige update will not break saves.
- New content in the plan: Weather Station, Pumping Station, Insurance Office, Emergency HQ, protective decorations, two emergency minigames ("Douse It", "Patch It"), a Trouble family of achievements.
- The roadmap changed to match: trouble arrives in M7, events and disasters in M9, the Prestige teaser in M13.
- `AGENTS.md`: the "carrots only" rule is replaced by the fair-trouble rules.
- `docs/DECISIONS.md`: decisions marked Accepted; two superseded (10 and 11); five added (19 to 23).
- `USER_QUESTIONS.md`: answers recorded; six follow-up questions added (5a and 53 to 57).

- The owner accepted the defaults for the six follow-up questions (5a and 53 to 57) and gave permission to start coding milestone M1. `AGENTS.md` now says "IN DEVELOPMENT, milestone M1".
