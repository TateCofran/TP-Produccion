---
title: FDD 17 - Tutorial
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 17 - Tutorial

Part of [[Features]]. Parent document: [[GDD]] (sections 2.1 and 3).

## Purpose

Teach the loop in one guided wave: build road, change realm, place a turret, explore.

## Player experience

The player learns by doing, with one instruction at a time, and can leave whenever they want.

## Rules

- It starts by itself the first time the game is played, and from the Tutorial button in the Play room.
- 19 steps. Each one advances when the player does the action.
- Actions not explained yet are blocked.
- Skip releases everything at any moment.
- The core cannot fall while it runs.
- In a normal run the tutorial is off. Each new thing is explained once, the first time it happens (16 tips), and the tips can be turned off.

## Parameters

- Steps cover the core, camera, fog, shrines, lair, reward zones, tile bar, tile, realm switch, turret bar, turret, synergies, copies, wave, realms in combat, modifiers and the five lands.
- Texts live in `TutorialManager`, and the ones of the tips in `FirstTimeTips`.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Card at the left with progress, title, text and goal. It steps aside while a choice is open.
- A gold frame or arrow points at the thing of the HUD or the map, and the camera goes there.

## Interactions with other features

- It can block [[FDD 01 - Realm Switching]], [[FDD 05 - Turrets]] and the start of [[FDD 14 - Waves and Core]].

## Edge cases

- Skip during a placement must leave the choice available.
- Pausing keeps the current step.

## Implementation

`TutorialManager`, `TutorialStep`, `TutorialCard`, `FirstTimeTips`, `TutorialEventHub` and `TutorialProgress`.

## Acceptance criteria

- A person who never saw the game finishes it without help.
- All 19 steps advance with the current HUD.
- After Skip nothing stays blocked.

## Open points

- Watch someone who never saw the game play it.
