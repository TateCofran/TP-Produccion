---
title: Production Plan (Roadmap)
tags: [shadow-realms, produccion, roadmap, seguimiento]
actualizado: 2026-12-25
---

# Production Plan (Roadmap)

Plan to publish Shadow Realms on Steam. Design in the [[GDD]], mechanics in [[Features]], tasks in the [[Backlog]], store texts in [[Store texts]].

There is no release date yet. Weeks count from **T0**, the day the Steamworks fee is paid. Durations are estimates for a small team working part time: adjust them after the first milestone.

> [!important] Replaces the old date
> The release before December 31, 2026 is no longer possible on Steam. The account does not exist yet, and a first game needs at least 30 days from the fee to the release and 2 weeks of public Coming Soon page.

## Where the project is

- **Design**: closed for the release. 51 waves (5 zones and the final battle), 25 enemies and the final boss, 4 shrines and the boss lair, 11 turrets, 26 tiles, 37 modifiers and 8 legendaries.
- **Code**: every release system is in Unity.
- **Not proven**: the balance of waves 31 to 51. The systems from December 22 to 25 were tested one by one. No full run has been played with all of them.
- **Not started**: Steamworks, Steam build, save file, achievements, demo.
- **Ready since December 25**: posters, Steam capsules, store texts, GDD and one FDD per mechanic.

## Release strategy

Two paths. The first one is recommended.

- **Path A, with Next Fest (recommended)**: demo in the Steam Next Fest of June 14 to 21, 2027, and release after it. It gives five months to balance and collect wishlists, and the only big free showcase before October. The February 2027 edition was cancelled. The release must be after the Fest, and it is better to avoid the Summer Sale (June 24 to July 8): the target window is the second half of July.
- **Path B, as soon as possible**: about 9 to 11 weeks from T0. It loses Next Fest, because the event only accepts unreleased games, and leaves little time to collect wishlists.

## Milestones

### M0. Steamworks account (T0, week 0)

- Create the Steamworks account with the legal data of the person or company that will collect the money.
- Sign the agreements and pay the fee of 100 USD.
- Complete bank, tax and identity verification. It takes 2 to 7 business days.
- Change the company and product names in Unity (today DefaultCompany and TP-Produccion).
- **Done when**: the app exists and has its App ID.
- **Do it first**: the 30 day wait starts with the payment and does not depend on the state of the game.

### M1. One full run (weeks 0 to 2)

- Play the 51 waves from start to end, at least 3 times, with a clean save and with everything unlocked.
- Play the new tutorial (19 steps) by hand and with someone who never saw the game.
- Fix every blocking bug. Measure time per run and FPS in a build, not in the Editor.
- Close the open decisions: camera height, Big Goblin auras, start of the next wave.
- **Done when**: three people finish a run without help and without a blocking bug.

### M2. Balance and playtest (weeks 2 to 6)

- Two rounds with 5 to 8 people who play tower defense or roguelites.
- Tune in this order: bar speed, waves 10, 20, 30, 40, 50 and 51, clashes, x3 odds, Collapse levels.
- Targets: 45 to 60 minutes per full run (estimate for 51 waves, to be confirmed in M1), first victory between runs 5 and 10, no turret in more than half of the winning runs.
- **Done when**: the second round reaches the targets and at least 6 of 10 players start a second run without being asked.

### M3. Public store page (weeks 2 to 6)

- Upload capsules, 5 or more gameplay screenshots, trailer, texts in English and Spanish, tags and system requirements.
- Fill the content survey, including the use of AI tools during development.
- Send the page to review with 3 weeks of margin. Valve asks for 7 business days and the queue has reached 12.
- Publish the page as Coming Soon.
- **Done when**: anybody can add the game to their wishlist.

### M4. Steam build (weeks 5 to 9)

- Install the Steamworks SDK (Steamworks.NET or Facepunch).
- Move the save from `PlayerPrefs` to a file and connect Steam Cloud.
- Achievements: 12 to 20, with bosses, first victory, Collapse 1, 5 and 10, and one per legendary group.
- ~~Options: key rebinding, resolution, window mode and quality.~~ Done, see [[Opciones, teclas y español]]. Resolution and window mode still have to be tested in a build.
- Remove debug keys and cheats from the release build.
- Test 16:10, 21:9 and Steam Deck (1280x800).
- Crash reports.
- **Done when**: the build installs and runs from Steam on a clean PC, and the game has been played 5 minutes from there.

### M5. Demo (weeks 8 to 12)

- Content: tutorial, zone 1 and its boss, with a limited collection. End with a wishlist screen.
- Publish it on itch.io first for feedback, and then on Steam.
- **Done when**: the demo passes the Steam review.

### M6. Steam Next Fest (path A)

- April 25, 2027: registration deadline. The page must be public by then.
- May 3: Steam takes the trailers for the official video.
- May 17: demo build and store page sent to review, to be in the Press Preview.
- June 3: Press Preview starts.
- June 14 to 21: Fest. Stream, answer in the forum and fix within the day.
- **Done when**: the feedback is sorted into before release, after release and discarded.

### M7. Release candidate (3 weeks before the release)

- Content freeze. Only bug fixes.
- Send the build to review with 3 weeks of margin.
- Propose the price. Suggested range: 10 to 15 USD, with regional prices.
- Prepare the announcement, keys for press and creators, and launch discount.
- **Done when**: page and build are approved.

### M8. Release

- Check two weeks before: inside the last 14 days the date can only be changed by asking Valve.
- Publish on Tuesday, Wednesday or Thursday, and stay available for 72 hours.
- Fix critical bugs in the first 24 to 48 hours.

### M9. After the release

- Week 1: fixes and balance.
- ~~Months 1 to 2: translations, starting with the languages with more wishlists.~~ Seven done on 2027-01-01, see [[Siete idiomas nuevos]]. They still need a native review.
- Months 2 to 4, first update: Reaper, Warden and the realm-locked tiles can come back here. Zones 4 and 5, the final battle, the shrines and the lair moved into the release on December 25, 2026.

## Shortest calendar (path B)

- Week 0: fee paid.
- Week 1 to 2: verification ready.
- Week 3: store page sent to review.
- Week 5 to 6: page public. The 2 weeks of Coming Soon start.
- Week 6 to 7: build sent to review.
- Week 9 to 11: release. The 30 days from the fee are already covered.

## Risks

- **Too much content for the time left to balance it.** Probability high, impact high. The release content is frozen: every new idea goes to M9. The release now has 21 more waves to balance than the first plan. If M2 does not reach its targets, cut content instead of adding systems: the first cut is going back to 30 waves (`WaveManager.maxWaves`).
- **Slow Steam reviews.** Probability high, impact medium. Send page and build with 3 weeks of margin and never on the last day.
- **Players lose their progress.** Probability medium, impact high. Change names and save system before the first public build.
- **Assets without a clear license.** Probability medium, impact high. Write down source and license of every sound, model and font. Include the OFL text of Jersey 15 in the credits. Check the music files and the Polygon Dungeon Realms pack.
- **Undeclared AI content.** Probability medium, impact high. There is at least one generated image in `Assets/Sprites`. List what ships in the build and declare it, or replace it.
- **Low visibility.** Probability high, impact high. Page public as early as possible, demo and Next Fest.
- **First minutes are not understood.** Probability medium, impact high. The tutorial opens by default in the first session and is tested with new people in every round.

## Next 7 days

1. Pay the Steamworks fee and start the verification.
2. Play three full runs and write down every problem in the [[Backlog]].
3. Change the company and product names in Unity.
4. Decide path A or B.
5. Make the list of assets with source and license.

## Sources

- [Steamworks onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- [Steamworks review process](https://partner.steamgames.com/doc/store/review_process)
- [Coming Soon pages](https://partner.steamgames.com/doc/store/coming_soon)
- [Steam Next Fest June 2027](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027)
- [Review times of up to 12 business days, Inven Global](https://www.invenglobal.com/articles/28152/valve-says-steam-pre-release-reviews-now-take-up-to-12-business-days)
