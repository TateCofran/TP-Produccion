---
title: FDD 13 - Elite and Bounty Enemies
tags: [shadow-realms, fdd, diseño]
estado: "Implemented"
actualizado: 2026-12-25
---

# FDD 13 - Elite and Bounty Enemies

Part of [[Features]]. Parent document: [[GDD]] (sections 2.3.1 and 2.3.2).

## Purpose

Break the routine inside a wave with small surprises that ask for a quick reaction.

## Player experience

A colored aura is a warning, a golden runner is a chance.

## Rules

- From zone 2, common enemies can appear as elites. MiniBosses and Bosses never do.
- An elite has one random affix, an aura, a prefix in its name and gives triple essences.
- From wave 4, except in boss waves, a wave can bring one bounty.
- The bounty is a Fast enemy of the zone. It does no damage: if it reaches the core, it escapes.

## Parameters

- Elite chance: 0% in zone 1, 6% in zone 2, 12% in zone 3. Collapse levels 3, 6 and 9 add 3 points in every zone.
- Hasted +35% speed. Armored takes 30% less damage. Regenerating heals 2% per second. Shielded +50% health as shield. Splitter leaves 2 minions.
- Bounty: 15% per wave, 8 s after it starts. Double health, x1.4 speed.
- Bounty reward: 60% for 30 essences, 40% for a free copy.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Aura per affix and text over the health bar.
- Bounty: golden shine, Bounty spotted! message and an arrow at the edge of the screen.

## Interactions with other features

- [[FDD 09 - Reward and Cursed Zones]]: cursed packs are elites.
- [[FDD 16 - Collapse Levels]]: raises the elite chance.
- [[FDD 06 - Duplicate Upgrades]]: free copy.

## Edge cases

- Splitter creates its minions before the wave counts the death.
- If the wave ends before the 8 s, the bounty does not appear.
- A bounty counts as an enemy of the wave.

## Implementation

`EliteSpawnRules.asset` and `EliteController`. `BountySpawner` and `BountyMarker`.

## Acceptance criteria

- No elites in zone 1 at Collapse 0, except the cursed pack.
- A bounty that reaches the core takes no health from it.
- A wave with a Splitter ends when the last minion dies.
