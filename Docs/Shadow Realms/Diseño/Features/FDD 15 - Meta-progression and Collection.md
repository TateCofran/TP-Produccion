---
title: FDD 15 - Meta-progression and Collection
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 15 - Meta-progression and Collection

Part of [[Features]]. Parent document: [[GDD]] (section 2.6.1).

## Purpose

Give a reason for the next run by widening the options, never by raising stats.

## Player experience

Each run opens something that changes how to play. The collection lets the player clean the pool to look for a build.

## Rules

- One XP bar per realm. Mortal unlocks tiles and Mortal modifiers. Shadow unlocks turrets and Shadow modifiers.
- Everything unlocked enters the next run switched on.
- The player can switch pieces off, with at least 3 tiles and 3 turrets on.
- Modifiers cannot be switched off.
- Milestones give XP once: first zone 1 boss, first zone 2 boss and first victory.
- There are no permanent stat upgrades.

## Parameters

- 10 levels per bar. XP for the next level: 20 x level^2 (20, 80, 180, 320, 500...).
- 15,040 XP to reach level 10. The rest is lost.
- Milestone: +300 XP in both bars.
- Starting content: Straight Basic, Curve Basic and Straight DPS; Basic, Fire and Tesla; N01, N02, N04, N09, N13, O01, O02, O03, O04 and O10.
- Unlocks per level in the GDD, section 2.6.1.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Menu hub with three rooms: Progression, Play and Collection.
- Locked content is a silhouette with its level.
- The collection shows how often each piece appears.
- The result screen fills the bars and shows new unlocks, best turret and best tile.

## Interactions with other features

- [[FDD 11 - Essences]] is the source of XP.
- [[FDD 02 - Build Bars and Choices]] draws from the collection.
- [[FDD 16 - Collapse Levels]] continues the progression after the victory.

## Edge cases

- A save with too few pieces on turns the first ones back on.
- Old saves are migrated and clamped to the current table.
- Content out of the release never shows, not even as a silhouette.

## Implementation

`ProgressionStore`, `LoadoutStore` and `RunLoadout`, with `UnlockTable.asset` and `XpCurve.asset`. Everything is saved in `PlayerPrefs`.

## Acceptance criteria

- The fourth piece switched off with only 3 on is rejected.
- Closing the game after a run keeps XP and unlocks.
- Every item of the unlock table can be reached and appears in a run.

## Open points

- Move the save from `PlayerPrefs` to a file. In Windows `PlayerPrefs` goes to the registry, so Steam Cloud cannot sync it.
- The registry path uses the company and product names, today DefaultCompany and TP-Produccion. Change them before any public build: changing them later erases the progress of the players.
