---
title: FDD 14 - Waves and Core
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 14 - Waves and Core

Part of [[Features]]. Parent document: [[GDD]] (sections 2.6.4 and 2.6.5).

## Purpose

Give the run its rhythm and its end condition.

## Player experience

A run of 45 to 60 minutes (estimate, not measured) in five acts, each closed by a boss, and a final battle.

## Rules

- 51 waves: 5 zones of 10 and the final battle. MiniBosses in waves 5 and 9 of each zone (also 7 in zones 4 and 5) and Boss in wave 10. The Sundered King comes in wave 51.
- The first wave starts with the Start wave button or with the first placement.
- A wave ends when no enemy is alive. A 10 s countdown follows and then the HUD says Ready!.
- The next wave does not start by itself. It starts with the button or with the next placement, also during the countdown.
- The core has health. Each enemy that arrives takes some. At 0 the run is lost.
- Surviving wave 51 wins the run.
- Win or lose, the essences become XP.

## Parameters

- Core health: 10 (`maxHealth`). O14 takes 3. Collapse levels 5 and 10 take 1 each.
- Countdown: 10 s (`nextWaveDelaySeconds`).
- Enemies: 173 in zone 1, 627 in zone 2, 1,170 in zone 3, 763 in zone 4, 763 in zone 5 and 25 in the final battle. Total 3,521.
- Spawn time: 1,845 s for the 51 waves.
- Speed: x1, x2 and x3, and pause.
- Wave by wave detail in [[Oleadas]].

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Current wave and next enemies with amounts at the top right.
- The core loses a shard of its crystal and a column as it takes damage. The HUD shows health as crystals.
- Core hit: red blocks at the edge, a number and shake. Warning at 3 health or less.
- Boss entrance with its name.

## Interactions with other features

- [[FDD 12 - Enemies and Bosses]] and [[FDD 13 - Elite and Bounty Enemies]] fill the waves.
- [[FDD 03 - Path Building]]: lanes split the enemies.
- [[FDD 10 - Run Modifiers]]: its offers depend on the wave number.

## Edge cases

- Enemies added during the wave (summons, bounty, cursed pack) keep it open.
- Two waves cannot run at the same time.
- Losing and winning both go through the same end of run, which can only happen once.

## Implementation

`WaveManager` and `WaveList.asset` hold the waves. `SpawnManager` distributes them between exits. `Core` and `CoreVisual` handle the core. `GameManager` ends the run.

## Acceptance criteria

- The 51 waves can be played in order without a stuck wave.
- The run ends once: XP is never added twice.
- A run at x1 by a new player takes 45 to 60 minutes.

## Open points

- Because the next wave waits, a player can fill both bars before every wave at no risk. Decide between starting the wave when the countdown ends, or keeping the wait and removing the countdown.
- No full run with the systems of 2026-12-22 to 25 has been played yet. It is the first task of the [[Roadmap]].
- Check what happens to the XP when the player leaves from the pause menu, and say it in the menu.
