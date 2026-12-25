---
title: FDD 06 - Duplicate Upgrades
tags: [shadow-realms, fdd, diseño]
estado: "Implemented"
actualizado: 2026-12-25
---

# FDD 06 - Duplicate Upgrades

Part of [[Features]]. Parent document: [[GDD]] (sections 2.4.1 and 2.5.2).

## Purpose

Replace gold and upgrade menus with one rule: placing a copy makes every piece of that type stronger.

## Player experience

Seeing a known piece in the options is good news. The player chooses between depth (level up what they have) and width (a new tool).

## Rules

- Placing a turret or a tile that is already on the board adds one copy to its type.
- With enough copies the type goes up a level. The copies return to zero and the next level asks for more.
- The level belongs to the type: every piece of that type on the board gets it.
- A tile is a duplicate only if shape and effect are the same. Mirrored shapes count as the same tile.
- There is no level cap.
- Basic tiles do not level up.

## Parameters

- Copies for the next level: 2, 3, 5, 8, 12, 18... Each requirement is the previous one x1.5, rounded up (`DupeProgression`).
- Multiplier: 1 + 0.35 x log2(level). Level 2 = x1.35, level 4 = x1.70, level 8 = x2.05, level 16 = x2.40.
- Turrets: applies to damage, range and fire rate.
- Tiles: applies to damage, slow and stun. Slow is capped at 90%.
- N09 Twin Tiles and O10 Twin Forge: 20% chance to count as 2 copies.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Cards show the current level and the copies toward the next one.
- Level up plays a flash on every piece of the type.
- The info panel shows level and copies.

## Interactions with other features

- [[FDD 09 - Reward and Cursed Zones]]: Free copy.
- [[FDD 13 - Elite and Bounty Enemies]]: a bounty can give a free copy.
- [[FDD 10 - Run Modifiers]]: LN1 Unified Ground joins tiles with the same effect. LO3 Arsenal adds a copy to every placed type. LO4 Signature always offers the highest level turret.

## Edge cases

- A copy can arrive without a placement (rewards). It must level up exactly the same.
- LN1 merges the copies already collected when it is taken.
- Free copies only go to types on the board that can level up.

## Implementation

`DupeProgression` is shared by `TurretDupeSystem` and `TileDupeSystem`. `LevelCurve` holds the multiplier. `TurretLevelApplier` and `TileLevelApplier` apply it.

## Acceptance criteria

- The third copy of a requirement of 3 raises the level and leaves 0 copies.
- Pieces placed before and after the level up have the same stats.
- A Curve Slow does not add copies to a Straight Slow without LN1.

## Open points

- LO3 Arsenal grows without a limit in long runs. Confirm its value in balance tests.
