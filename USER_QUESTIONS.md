# Questions for you

These are the things I need from you to build Mayor Madness the way you imagine it. Every question has a **recommended default** (marked ★). The plan in `docs/` is written as if you accept all of them.

## How to answer

The fastest way: reply **"all defaults"** and list only the numbers you want to change, for example:

> All defaults, except: 2 = B, 9 = Deep, 14 = add a jungle biome, 21 = give him a monocle.

You can also write your answer on the `Your answer:` line under any question and tell me you have edited the file.

## The ten that matter most

If you only have five minutes, these change the most: **2, 4, 6, 9, 12, 13, 15, 18, 27, 36**.

## How I understood your brief

Please correct anything that is wrong here.

- "MASSIVE, no limit" means an **endless map** and an engine built so that a city of hundreds of thousands of buildings still runs smoothly, and can be seen whole when zoomed out.
- "Inflated incremental" means **numbers that grow to absurd sizes** (far beyond trillions), with many bonuses multiplying each other.
- "Light management" means a few simple balances (materials, power, citizens' needs) that reward attention but **never punish** neglect.
- The art is **all drawn by code** in the exact style of your art instructions. No image files.
- 0.0.1 is the **first full release** on Vercel. Electron and Steam come after it and are not built now.

---

## A. Vision and scope

### 1. Tone
The plan is cozy and whimsical, getting sillier as the city grows (a hamster-wheel power station early, a space elevator and a giant rubber duck late).
- ★ **A.** Cozy with absurd humour that escalates.
- **B.** Cozy and grounded. Keep everything realistic, no sci-fi or silly buildings.
- **C.** Full madness from the first minute.

Your answer:

### 2. Prestige (the "start again stronger" layer most incremental games have)
In this game the city is the reward, so I would not wipe it.
- ★ **A.** **No wipe.** "Re-elections": you win a new term, get permanent perks, and the city stays exactly as it is.
- **B.** Classic reset: found a new city from scratch with a big multiplier. The old city is kept as a save you can visit.
- **C.** Both: A in 0.0.1, B added later as "found a second city in the region".

Your answer:

### 3. Fail states
- ★ **A.** None at all. No bankruptcy, no disasters, nobody leaves, nothing burns down.
- **B.** Rare cosmetic "disasters" that are really bonus events (a friendly monster wanders through and leaves a gift).

Your answer:

### 4. How long should the game last?
Active play time to reach the final City Rank the first time. After that the game continues endlessly with "Madness Levels".
- **A.** About 40 hours.
- ★ **B.** About 120 hours of active play (months for someone who checks in twice a day).
- **C.** Much longer. Make it a game for a year.

And the start: ★ reach the second rank in about 10 minutes and the third in about 40.

Your answer:

### 5. Idle versus active
- ★ **A.** Both work. Idle income never stops. Playing actively is about 3 to 5 times faster. Offline earnings start at 2 hours and 50% and can be upgraded to several days and 100%.
- **B.** Mostly idle. Active play adds little.
- **C.** Mostly active. Offline earnings are small.

Your answer:

### 6. How do buildings get placed?
- ★ **A.** **You place everything yourself,** with tools that scale: drag-to-paint roads, brushes that place rows and areas, copy-and-paste blueprints, and late-game drones that build a blueprint for you.
- **B.** Zoning, as in SimCity: you paint residential, commercial and industrial zones and buildings appear by themselves. Less control, less clicking.
- **C.** A with an optional zoning tool for players who want it (more work for me, later milestone).

Your answer:

### 7. Roads
- ★ **A.** Optional. Buildings work anywhere. A building touching a road gets a bonus, and roads carry the traffic that makes the city look alive.
- **B.** Required. A building must touch a road to work.
- **C.** Purely decorative, no bonus.

Your answer:

### 8. Land
- ★ **A.** You own a starting area and **buy more land plot by plot**. It is a satisfying money sink and gives a steady goal. The map itself is endless.
- **B.** No land buying. Build anywhere on the endless map from the start.

Your answer:

### 9. How many materials?
- **Lean:** 6 (Food, Wood, Stone, Planks, Bricks, Goods).
- ★ **Standard:** 11 in five tiers, unlocked gradually (adds Ore, Steel, Glass, Tech, and late-game Stardust).
- **Deep:** 16 or more, with longer production chains.

Your answer:

### 10. Negative neighbours
- ★ **A.** None. A factory next to homes costs nothing. Only positive bonuses exist.
- **B.** Mild ones (factories slightly reduce nearby Beauty). More "city builder", but it punishes some layouts.

Your answer:

### 11. Sandbox mode
A separate save with unlimited money and everything unlocked, for pure building.
- ★ **A.** Yes, in 0.0.1 if time allows (it is cheap to build).
- **B.** Not needed.

Your answer:

### 12. Content amount for 0.0.1
Proposed in `docs/CONTENT.md`: about **110 functional buildings**, **17 landmarks**, **250+ decorations**, **10 minigames**, **350 skill nodes**, **400 upgrades**, **150 achievements**, **12 advisors**, **5 biomes**. Every sprite is hand-coded and reviewed, so this is the biggest part of the work.
- ★ **A.** This amount.
- **B.** Smaller first release (about 60 buildings, 120 decorations), more in updates.
- **C.** Even more. Tell me what to add.

Anything you want that is missing from `docs/CONTENT.md`? Anything in it you dislike?

Your answer:

---

## B. World and camera

### 13. Shape of the world
- ★ **A.** An endless mainland with lakes, rivers, forests and coasts.
- **B.** An endless sea of islands (more bridges and harbours, more water).
- **C.** One very large but finite map.

Your answer:

### 14. Biomes in 0.0.1
- ★ **A.** Meadow, forest and coast near the start. Desert and snow far out, each with a few own buildings and decorations.
- **B.** Only meadow, forest and coast. Other biomes in updates.
- **C.** More. Tell me which (jungle, volcanic, swamp, candy land…).

Your answer:

### 15. Zooming far out
Your art instructions require whole-number zoom so pixels stay crisp. To see a giant city whole, the camera must go below 1×, which breaks that rule. My plan is to treat far zoom as its own designed view.
- ★ **A.** Allow zoom levels 1/2, 1/4, 1/8 and 1/16 with specially generated small sprites that keep the palette and the crisp look. **I will show you rendered examples of two styles before locking this.**
- **B.** Same, but smooth (blended) shrinking, like a photo of the city from a plane.
- **C.** No zoom below 1×. A separate full-screen map shows the whole city as coloured blocks instead.

Your answer:

### 16. Changing the land
- ★ **A.** A late-game tool to fill water and dig ponds. Trees can be cut and planted at any time.
- **B.** Full terraforming from early on.
- **C.** None. The land is what it is.

Your answer:

### 17. Seasons
Spring, summer, autumn and winter looks multiply the art work.
- ★ **A.** Not in 0.0.1. First big update after release.
- **B.** In 0.0.1 (I would reduce other content to make room).
- **C.** Never.

Your answer:

### 18. Very tall sprites
Your art instructions limit a sprite to about 57 pixel rows (3.5 tiles) above its footprint "without the user agreeing", because tall sprites hide what is behind them. Landmarks such as a space elevator or a sky needle want more.
- ★ **A.** Keep the limit for normal buildings. Allow landmarks and the largest late-game buildings (footprint 3×3 or bigger) to go taller, each one checked in a street scene.
- **B.** Keep the limit for everything.
- **C.** Relax it generally for late-game towers too.

Your answer:

### 19. World seed
- ★ **A.** A random world for every new city, with the option to type a seed and to share yours.
- **B.** The same hand-tuned world for everyone.

Your answer:

---

## C. Art and characters

### 20. New colours
New materials (snow, desert rock, neon signs, copper patina, lava glow) need new colour ramps. Your instructions allow this if they follow the ramp rule.
- ★ **A.** Yes. I add ramps by the rule and show each on a contact sheet.
- **B.** Ask me before each new ramp.

Your answer:

### 21. Dindelflute
Proposed: round, elderly, enormous white moustache, top hat with a gold band, mayoral sash over a plum tailcoat, a small flute in his breast pocket that he plays badly when pleased. Warm, proud, theatrical, forgetful. Mayor for 43 years, retired last Tuesday, has not left the building. He wants a statue of himself.
- ★ **A.** That is him.
- **B.** Changes (tell me: age, look, personality, a first name, anything he must or must not be).

Your answer:

### 22. Citizens
- ★ **A.** The prototype's people plus some variety: hats, children, workers, joggers, pets later.
- **B.** Keep exactly the prototype's people.

Your answer:

### 23. Logo
- ★ **A.** "MAYOR MADNESS" in chunky gold pixel letters with a plum outline, a tiny skyline growing from the top of the letters and a mayoral sash across the M. Drawn by code. I will show you two or three versions.
- **B.** You have a logo or a direction in mind (describe it or send it).

Your answer:

### 24. Interface style
- ★ **A.** The dark indigo pixel panels with gold accents from your art instructions.
- **B.** A lighter style (parchment and wood).

Your answer:

### 25. The prototype
Your art file mentions a prototype called "Pixelopolis". I only have its art code.
- ★ **A.** Start the game code fresh and reuse only the art.
- **B.** You will send the prototype's game code too, because there are things in it you want kept.

Is there anything about how the prototype played that I should know, good or bad?

Your answer:

### 26. Name
The game is "Mayor Madness" and the repository is "YOUTheMayor".
- ★ **A.** Title: **Mayor Madness**. No subtitle.
- **B.** Use "YOU the Mayor" as a subtitle or tagline.
- **C.** Something else.

Your answer:

---

## D. Technology and project

### 27. Technology
Proposed: TypeScript, Vite, my own WebGL renderer (needed for a city without limits), a small library (Preact) for menus and panels, and no game engine. Details and reasons are in `docs/ARCHITECTURE.md` and `docs/DECISIONS.md`.
- ★ **A.** Approved. You choose the tools.
- **B.** I have requirements (a specific engine, framework or plain JavaScript).

Your answer:

### 28. Devices
- ★ **A.** Desktop browsers with mouse and keyboard. Touch works at a basic level (pinch, drag, tap) but there is no phone layout in 0.0.1.
- **B.** Phones and tablets must be fully supported in 0.0.1.

Your answer:

### 29. Minimum machine
- ★ **A.** 60 frames per second on a typical 2020 laptop with built-in graphics at 1080p, with automatic quality scaling below that.
- **B.** Aim lower (older office PCs).
- **C.** Aim higher (assume a gaming PC).

Your answer:

### 30. Saves
- ★ **A.** Saved in the browser on the player's device, three slots, with export and import of a save file. Cloud saves come with Steam later.
- **B.** Cloud saves with accounts in 0.0.1 (needs a backend such as Supabase and a login; more work and ongoing cost).

Your answer:

### 31. Analytics
- ★ **A.** None. The game makes no network requests at all.
- **B.** Anonymous usage statistics (for example Vercel Analytics) to see how far players get.

Your answer:

### 32. Vercel
I will prepare the project so Vercel can deploy it with no settings. Someone has to connect the GitHub repository in the Vercel dashboard once.
- ★ **A.** You connect the repository. `main` is the live game, every other branch gets a preview link that I use to show you milestones.
- **B.** Already connected (tell me the project name or URL).
- **C.** Something else (custom domain, password-protected previews…).

Your answer:

### 33. How I deliver work
The repository is empty and I am working on the branch `claude/determined-keller-8jvuyl`.
- ★ **A.** I push each milestone to a branch and open a pull request when you ask. You merge into `main`.
- **B.** I push directly to `main`.

Your answer:

### 34. Repository and licences
- ★ **A.** Private repository, proprietary game. I only use third-party code under permissive licences (MIT and similar), and the font Jersey 10 (Open Font License).
- **B.** Different (open source, other rules).

Your answer:

### 35. Languages
- ★ **A.** English only in 0.0.1, with all text prepared so other languages can be added easily.
- **B.** English and German in 0.0.1.
- **C.** Other languages (which?).

Your answer:

### 36. Sound and music
You did not mention audio. A game like this needs it.
- ★ **A.** Sound effects and simple chiptune music generated by code (no files, fits the all-code approach). The music can be replaced later.
- **B.** Code-generated sound effects, and you provide the music.
- **C.** No audio in 0.0.1.

Your answer:

### 37. Accessibility
- ★ **A.** Colour-blind-safe overlays, an option to reduce motion and flashes, interface scaling, no time pressure anywhere. Key rebinding after 0.0.1.
- **B.** Key rebinding in 0.0.1 as well.

Your answer:

### 38. Who can play the web version?
- ★ **A.** The full game is public on Vercel while it is developed and at 0.0.1. No monetisation in the web version. Steam is the paid version later.
- **B.** The web version becomes a limited demo once Steam is planned.
- **C.** Keep it private (password) until you say otherwise.

Your answer:

### 39. Will saves survive updates?
- ★ **A.** From 0.0.1 on, always. Before 0.0.1, development builds may occasionally reset saves.
- **B.** Saves must also survive every development build (possible, but it slows early development).

Your answer:

### 40. Testing
- ★ **A.** Automatic tests for the game rules, the save system and the art (so sprites cannot change by accident), plus a performance check with a 100,000-building city.
- **B.** Minimal testing, move faster.

Your answer:

---

## E. Game feel

### 41. Day and night
- ★ **A.** A full day takes 12 minutes. Night has lit windows and small themed bonuses. A setting turns it off (always day).
- **B.** Longer days (24 minutes or more).
- **C.** Follow the player's real clock.

Your answer:

### 42. Collecting
- ★ **A.** Income always flows by itself. Buildings also pop **bonus bubbles** you can click for extra. Ignored bubbles pay out a smaller amount by themselves. Later, an advisor collects them for you.
- **B.** Classic: buildings fill up and stop until you click to collect. More clicking, a little punishing.

Your answer:

### 43. Breakdowns
- ★ **A.** About one every 90 seconds of play, at most three waiting at once regardless of city size, never while away. A broken building runs at half speed and fixes itself after three minutes. Fixing it yourself gives a strong one-minute boost.
- **B.** More frequent and more important.
- **C.** Rarer.

Your answer:

### 44. Minigames
Ten are planned (`docs/CONTENT.md` section 13): tighten bolts, match wires, stop the needle in the green, twist pipes, scrub grime, shoo crows, repeat lights, pump a handle, sort parcels, flip fuses. Each takes 3 to 8 seconds and cannot be lost.
- ★ **A.** Good.
- **B.** Changes (add, remove, make them harder or longer).

Your answer:

### 45. Citizens
To allow a city without limits, the people and cars you see are **decoration**: they are spawned around the camera to match the local population, but they are not individually simulated and do not affect income.
- ★ **A.** Fine.
- **B.** I want real individual citizens with homes and jobs (this limits city size considerably).

Your answer:

### 46. Big numbers
- ★ **A.** Short names first (K, M, B, T, Qa, Qi … Dc), then scientific (1.23e36). A setting switches to scientific everywhere.
- **B.** Scientific from the start.
- **C.** Long made-up names all the way (million, billion … vigintillion …).

Your answer:

### 47. Game speed
- ★ **A.** No speed buttons. It is an idle game; time is the resource. The game pauses only inside a minigame or a tutorial step.
- **B.** Pause and 2× / 3× buttons.

Your answer:

### 48. Save slots
- ★ **A.** Three cities.
- **B.** One.
- **C.** Unlimited.

Your answer:

### 49. How much does Dindelflute talk?
- ★ **A.** A short guided tutorial (about 8 minutes, skippable), a few lines whenever a new system unlocks, occasional funny remarks that can be switched off.
- **B.** Much more: a running commentary and story.
- **C.** Much less: tutorial only.

Your answer:

### 50. Your references
Which games should this feel like, and which should it not? (For example: Cookie Clicker, Idle Miner, SimCity, Townscaper, Pocket City, Anno, Stardew Valley's look…) One or two words per game is enough.

Your answer:

### 51. Age rating
- ★ **A.** Family friendly. No violence, no adult themes. The casino and pub are cartoonish.
- **B.** Remove gambling and alcohol buildings entirely.

Your answer:

### 52. Steam, later
Nothing is built for Steam before 0.0.1, but I can respect constraints now so the port is easy.
- ★ **A.** Support any window from 1280×720 up, including ultrawide and Steam Deck's 1280×800. Controller support comes with the Steam version.
- **B.** Other constraints you already know about.

Your answer:

---

## Anything else?

If there is something you imagine in this game that you have not seen anywhere in the plan, write it here. It is much cheaper to add it now than after the systems are built.

Your answer:
