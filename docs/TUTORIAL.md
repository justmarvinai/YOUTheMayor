# Mayor Madness: Onboarding and Dindelflute

Status: **accepted direction** (owner's answers of 2026-12-06 applied). Dialogue lines are samples that set the voice; final text is written in milestone M11.

---

## 1. Dindelflute

The former mayor and the player's guide.

| | |
|---|---|
| **Who** | Mayor of the hamlet for 43 years. Retired last Tuesday. Has not left the building. |
| **Wants** | To see the town become something grand, and to have a statue. Mostly the statue. |
| **Personality** | Warm, proud, theatrical, forgetful. Gives confident advice that is correct about two times in three, and admits it cheerfully. Never scolds the player. |
| **Voice** | Old-fashioned and delighted. "Splendid!", "In my day…", "my dear successor". Short sentences. One joke per message at most. |
| **Look** | Round, elderly, enormous white moustache, top hat with a gold band, mayoral sash over a plum tailcoat, a small flute in his breast pocket that he plays badly when pleased. |
| **Art** | A code-drawn portrait (about 48×48 art pixels) with expressions: neutral, delighted, thinking, surprised, proud, sheepish, asleep. A 5×9 world sprite with a top hat who strolls around the Town Hall. |

He appears in the tutorial, when a new system unlocks, before and after disasters, in the "Welcome back" panel, in requests, and as occasional chatter (which can be switched off).

## 2. Principles

1. **Do, don't read.** Every step is one action in the real game. No slideshow.
2. **One idea per step.** At most two short speech bubbles before the player acts.
3. **Show where.** A spotlight dims everything except the target, with a bouncing pixel arrow.
4. **Never trap.** After the first three steps the player can wander off; the step waits. "Skip tutorial" is always available and asks for confirmation once.
5. **Reward every step.** Coins, a free building, or XP, with a sound.
6. **Teach systems when they unlock,** not all at the start.
7. **Replayable.** The Mayor's Handbook keeps every lesson.

## 3. The opening (about 8 minutes)

The opening is scripted so that every placement is affordable and every wait is short.

| # | Step | Dindelflute says (sample) | Player does | Reward |
|---|---|---|---|---|
| 0 | Intro | "Ah! There you are. The new mayor! I am Dindelflute. I was the old mayor. Very old. Here, take the key before I change my mind." | Clicks through three bubbles | The key (a little fanfare) |
| 1 | Camera | "First, have a look at your kingdom. Er, town. Drag to look around. Scroll to zoom." | Pans and zooms | 10 coins |
| 2 | Road | "A town needs a road. Roads are optional, but things beside them do rather better." | Drags a short road from the Town Hall | 20 coins |
| 3 | Homes | "Now, people! Put three cottages by your road." | Places three cottages (the ghost shows the road bonus) | Citizens arrive and walk about |
| 4 | Bubbles | "They pay rent by themselves. But pop those coin bubbles for a bonus. I never could resist." | Pops three bubbles | Coins fly to the counter |
| 5 | Farm | "People eat. Constantly. Plant a field." | Places a farm, watches it grow (sped up this once), harvests | Food |
| 6 | Shop | "A market stall turns food and neighbours into coins. Put it where people live." | Places a market stall; the ghost shows the customer bonus | First type upgrade becomes affordable |
| 7 | Upgrade | "See that glowing button? That makes every cottage better. Forever. I love that button." | Buys the first upgrade | Income visibly jumps |
| 8 | Decoration | "Now make it pretty. A tree, a bench. Pretty things make people generous." | Places a decoration; sees the Beauty bonus | A free set of five decorations |
| 9 | Goal | "Fifty citizens and we may call ourselves a Village. I shall fetch my good hat." | Sees the rank bar and the to-do list | Free play begins |

After step 9 the **Mayor's To-Do list** (three small goals at a time) carries the player to Village without further dialogue.

## 4. Lessons at unlock time

Each is two or three bubbles and one guided action.

| When | Lesson | Guided action |
|---|---|---|
| Village | Materials | Build a Lumber Camp and a Sawmill; open the stockpile |
| Village | Breakdowns | A scripted breakdown of the first Workshop; play "Tighten Up"; see the Overclock |
| Village | Needs and evolution | Place a Fountain Plaza; evolve a Cottage |
| Village | Land | Buy the first plot |
| Town | Master Plan | Spend the first Mayor Point |
| Town | Power | Build a Wind Turbine; see the powered bonus |
| Town | Requests | Open the board; accept the first request |
| Town | Trouble and the City Watch | Open the City Watch; a small scripted fire starts next to the Town Hall; play "Douse It"; build a Fire Station and watch the Fire gauge drop |
| Town | Council | Hire Penny Pinchworth |
| Borough | Policies | Slot the first policy |
| Borough | Brushes and blueprints | Paint a row of houses; save and stamp a blueprint |
| Borough | Disasters | The first thunderstorm is announced; Dindelflute explains warning, impact and recovery; "Repair all" afterwards; the relief payment arrives |
| Borough | Dilemmas | The first decision card |
| City | Landmarks | Lay a foundation and deliver the first stage |
| Big City | Trade, weather, photo mode | One line each |
| Megacity | Madness ring | One line, with a raised eyebrow |
| Absolute Madness | Prestige teaser | Dindelflute unrolls a map of somewhere else entirely. "COMING SOON." |

Sample, the breakdown lesson:

> **Dindelflute (surprised):** "Oh dear. The workshop has stopped. This happens. It happened to me daily."
> **Dindelflute (delighted):** "Click the wrench and give those bolts a twist. Fix it yourself and it runs like the clappers for a minute!"

Sample, the first fire:

> **Dindelflute (surprised):** "Smoke! That is not the bakery. Well, it is the bakery, but it is not supposed to be."
> **Dindelflute (thinking):** "Click the flames, quickly now. And build a fire station, so next time somebody competent turns up."

Sample, before the first storm:

> **Dindelflute (thinking):** "My knee says storm. My knee is never wrong. You have about a minute."

Sample, the "Welcome back" panel:

> **Dindelflute (sheepish):** "Welcome back! While you were away I kept an eye on things. Mostly I napped. The town earned 1,240 coins. It does much better when you are here."

## 5. Supporting systems

- **Dialogue box:** portrait on the left, typewriter text, click to complete or continue, a "skip" control. Built once and reused for requests, council and events.
- **Spotlight and arrow:** can target a world tile, a building, a build-bar slot or any interface element.
- **Step engine:** each lesson is data: a trigger, lines, a target, a completion condition, a reward. Lessons survive saving and reloading mid-step.
- **Mayor's Handbook:** an in-game reference that fills in as lessons are completed. One short page per system with a picture. Searchable.
- **Hints:** if the player has not done something useful for a while (unspent Mayor Points, a full stockpile, an affordable rank-up), a small non-blocking hint appears on the relevant button. Never a pop-up.
- **Loading tips:** short Dindelflute quotes on the title and loading screens.

## 6. What the tutorial must not do

- Block the screen with text the player has to read before doing anything.
- Force a specific layout beyond the first road and cottages.
- Introduce more than one new system per rank-up.
- Repeat itself to players who start a second city (offer "I've been mayor before" at the start).
- Let real trouble happen before it has been taught. No random troubles before the City Watch lesson and no disasters before the disaster lesson. The scripted fire and the first storm are gentle and cannot go badly.
