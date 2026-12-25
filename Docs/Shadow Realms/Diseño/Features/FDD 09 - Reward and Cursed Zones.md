---
title: FDD 09 - Reward and Cursed Zones
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 09 - Reward and Cursed Zones

Part of [[Features]]. Parent document: [[GDD]] (section 2.5.3).

## Purpose

Reward exploration with power inside the run, and offer optional risk.

## Player experience

A yellow border is a gift that costs road. A red border is a bet: two prizes now, an elite pack in the next wave.

## Rules

- Zones sit in the fog with a yellow (reward) or red (cursed) border.
- A zone is claimed when a placed tile covers any part of it.
- A reward zone gives one reward. A cursed zone gives two and adds an elite pack to the next wave.
- The pack comes out of the exit closest to the zone. The wave preview shows it with a red border.
- New zones appear farther than the farthest placed tile.

## Parameters

- 3 zones at the start, between 2 and 6 tiles away. At most 3 active.
- A new one can appear every 5 waves.
- 1 of every 3 generated zones is cursed.
- Reward weights: Free copy 50, Bar surge 30, Extra pick 20.
- Elite pack: 6 common enemies of the zone, all elite. In zone 1 all of them are Hasted.
- N12 Pathfinder and LN2 Cartographer: +1 copy in Free copy.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Beam and burst in the color of the reward, a tone per reward type and a message with what was received.
- Cursed zones say: Cursed zone claimed: elite pack incoming.

## Interactions with other features

- [[FDD 06 - Duplicate Upgrades]]: Free copy.
- [[FDD 02 - Build Bars and Choices]]: Bar surge fills both bars.
- [[FDD 10 - Run Modifiers]]: Extra pick opens the modifier panel once.
- [[FDD 13 - Elite and Bounty Enemies]]: the cursed pack uses the same affixes.

## Edge cases

- Without anything that can level up, Free copy becomes Bar surge.
- A single tile can claim two zones.
- Claiming a cursed zone between waves affects the wave that comes next.

## Implementation

`RewardZoneSystem` spawns, shows and claims zones. `RewardTable.asset` holds the weights. `SpawnManager.QueueCursedPack` adds the pack.

## Acceptance criteria

- No zone gives only essences.
- The pack has 6 elites and appears in the preview before the wave.
- Over 300 generated zones, 100 are cursed.

## Open points

- Final sound for each reward. Today a generated tone is used when there is no clip.
- Free copy and Bar surge icons need a look in play.
