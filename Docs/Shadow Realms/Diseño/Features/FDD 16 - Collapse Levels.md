---
title: FDD 16 - Collapse Levels
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 16 - Collapse Levels

Part of [[Features]]. Parent document: [[GDD]] (section 2.6.1).

## Purpose

Give the target audience a ladder after the first victory, at a low production cost.

## Player experience

Winning is the beginning. Each level asks for a cleaner build.

## Rules

- Winning a run on Collapse N unlocks Collapse N+1.
- The player picks the level in the collection panel once Collapse 1 is unlocked.
- Penalties are cumulative.
- There is no numeric score: the Collapse level replaces it.

## Parameters

- 10 levels.
- Each level: +12% enemy health, +3% enemy speed and +10% essences.
- Levels 3, 6 and 9: +3 points of elite chance in every zone.
- Levels 5 and 10: -1 maximum health of the core.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- HUD: Collapse N next to the wave.
- Result screen: level played and Collapse N+1 unlocked.

## Interactions with other features

- [[FDD 12 - Enemies and Bosses]], [[FDD 13 - Elite and Bounty Enemies]] and [[FDD 14 - Waves and Core]] receive the multipliers.
- [[FDD 11 - Essences]]: the extra essences also charge the bars.

## Edge cases

- Winning a level already beaten unlocks nothing.
- Collapse 5 or more with Blood Price leaves the core with very little health. The card must show the result.

## Implementation

`CollapseTable.asset`, `RunLoadout.CollapseLevel`, `GameModifiersManager` and `ProgressionStore`.

## Acceptance criteria

- On Collapse 10 enemies have +120% health and +30% speed, and the core has 8 health.
- A defeat never unlocks a level.
- The selector does not appear before the first victory.

## Open points

- Verify that Collapse 10 can be won.
- A good candidate for Steam achievements (levels 1, 5 and 10).
