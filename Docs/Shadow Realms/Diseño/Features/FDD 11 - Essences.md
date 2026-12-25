---
title: FDD 11 - Essences
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 11 - Essences

Part of [[Features]]. Parent document: [[GDD]] (section 2.2).

## Purpose

One resource that connects fighting, building and progression, with no shop.

## Player experience

Killing well makes the next choice arrive sooner, and even a lost run leaves progress.

## Rules

- Each kill gives the essence of the active realm: Mortal (blue) or Shadow (red).
- Every essence also charges the bar of its realm.
- Essences are not spent. At the end of the run they become XP of their realm.
- Enemies that reach the core give nothing.
- Enemies that revive pay on their final death. Summoned enemies pay nothing.

## Parameters

- Minion 1, Fast 1, Big and Support 3, MiniBoss 15, Boss 50.
- Elites x3. Bounty 30.
- Dead End 15 on placement.
- N13 and O13: +25% of their essence. O15: double per kill.
- Collapse: +10% per level.
- Bar charge: 0.4% per essence.
- A perfect 30 wave run gives 3,261 base essences.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Orbs fly from the enemy to the bar of the realm, with a chime.
- Mortal Essence is blue and Shadow Essence is red in every screen.

## Interactions with other features

- [[FDD 02 - Build Bars and Choices]]: charge.
- [[FDD 15 - Meta-progression and Collection]]: XP.
- [[FDD 01 - Realm Switching]]: chooses the color.

## Edge cases

- Essences earned with a full bar are stored for the next one.

## Implementation

`WorldSwitchPoints` counts, `EssenceBarCharger` charges the bars, `EssenceBank` passes totals to the result screen, `EssenceOrbFX` and `EssenceChime` give feedback.

## Acceptance criteria

- The totals of the result screen match the sum of the kills.
- The skeletons of the Necromancer and the goblins of the Orc King give 0.
- The Black Knight pays once.

## Open points

- Confirm the 0.4 charge in play.
