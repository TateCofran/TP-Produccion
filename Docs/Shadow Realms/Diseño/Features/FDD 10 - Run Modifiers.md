---
title: FDD 10 - Run Modifiers
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 10 - Run Modifiers

Part of [[Features]]. Parent document: [[GDD]] (section 2.6.3).

## Purpose

Make each run different and give the player a build to pursue.

## Player experience

Ten moments per run in which the game stops and asks what kind of defense this is going to be. Four of them come with a legendary that breaks a rule.

## Rules

- Every 5 waves, from 5 to 50, the game pauses and offers 3 modifiers of the active realm.
- If there are fewer than 3, the other realm fills the gap. If there are none, the panel does not open.
- Each modifier can be taken once per run. All of them stack.
- A modifier that needs a turret is offered only if that turret is on the board. One that needs a tile, only if that tile is on in the collection.
- Odds modifiers are not offered if they would change nothing.
- After the bosses of waves 10, 20, 30 and 40 the player first picks 1 of up to 2 unlocked legendaries of the active realm.
- Trade-offs are always written on the card.

## Parameters

- 19 Mortal modifiers (N01 to N19) and 18 Shadow modifiers (O01 to O18).
- 8 legendaries: LN1 to LN4 and LO1 to LO4.
- Odds modifiers: weight x3.
- Interval: 5 waves (`everyNWaves`). Full list in the GDD, section 2.6.3.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Modifiers look like runes. Picked ones stay in the HUD with a tooltip.
- V hides the panel for a moment to look at the board.
- Keys 1 to 9 pick a card.
- Odds cards show the chance before and after.
- A countdown shows the waves left for the next pick.

## Interactions with other features

- Changes the stats of [[FDD 02 - Build Bars and Choices]], [[FDD 04 - Tile Effects]], [[FDD 05 - Turrets]], [[FDD 06 - Duplicate Upgrades]] and [[FDD 11 - Essences]].
- [[FDD 15 - Meta-progression and Collection]] decides which ones are unlocked.

## Edge cases

- Wave 51 gives no modifier: the run ends.
- Blood Price can lower the maximum health of the core, never below 1.
- Horde Bounty changes the enemy count from the next wave.
- The legendary panel and the regular one never overlap.

## Implementation

`ModifierWaveTrigger` and `LegendaryTrigger` decide when. `GameModifiersManager` keeps stats by `ModifierStat`. `ModifierSO` holds each modifier. `ModifierPanelSelection` shows the cards.

## Acceptance criteria

- A 51 wave run gives exactly 10 regular picks and up to 4 legendary ones, without counting Extra pick.
- O08 Deadeye never appears without a Sniper on the board.
- Every number on a card matches the real change of the stat.

## Open points

- Check in full runs that x3 odds are noticeable without deciding the run.
