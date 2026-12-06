# CLAUDE.md

@AGENTS.md

The file above holds the project rules. Everything in it applies. The notes below are specific to Claude Code.

## Start of every session

1. Check the development gate in `AGENTS.md` section 0. If it says PLANNING or WAITING FOR THE OWNER, write documents only.
2. Read "Where we are" in `ROADMAP.md` and any new answers in `USER_QUESTIONS.md`.
3. Tell the owner in one or two sentences what you are about to do.

## End of every session

1. `CHANGELOG.md` and `ROADMAP.md` reflect what happened.
2. Work is committed and pushed to the session's branch. The container is temporary; anything not pushed is lost.
3. The final message says plainly what is done, what is not, and what needs the owner.

## Working with the owner

- The owner wants to be asked, not surprised. Open design questions go into `USER_QUESTIONS.md` with a recommended default, and the owner is told that new questions exist.
- Never start coding without explicit permission. A plan being liked is not permission.
- Show art, do not describe it. Send the rendered contact sheet or screenshot when asking for an opinion on sprites.
- Explain choices briefly and in plain language. The owner decides direction; you own the craft.

## Art loop in the cloud environment

- Chromium and Playwright are already installed. Use `require('playwright')` and `chromium.launch()` with no options. Do not run `playwright install` and do not add another Playwright version.
- Render with the contact sheet and screenshot script (`tools/sheet.html`, `tools/shot.js` from M1; see appendix E of the art bible), then open the PNG with the Read tool and actually look at it.
- Judge sprites on the grass colour, at 6× or 8×, and again in a scene at zoom 1, 3 and 5, by day and by night.
- Save a review sheet under `docs/art/review/` for each batch and send it to the owner.

## Scale of work

- Prefer doing the work directly. Use sub-agents for wide searches or for clearly independent pieces (for example two unrelated sprite families), and give them the art bible path and the checklist.
- Large content batches (a family of buildings, a branch of the skill tree) are one unit of work with one review at the end.

## Verification

- For simulation changes: unit tests plus the balance simulator when numbers change.
- For rendering changes: the performance scene and screenshots at several zooms.
- For interface changes: open the game in the headless browser, perform the interaction, take a screenshot and look at it.
- Say what was verified and how. Do not claim something works because the code looks right.
