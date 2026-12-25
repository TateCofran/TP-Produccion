---
title: FDD 01 - Realm Switching
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 01 - Realm Switching

Part of [[Features]]. Parent document: [[GDD]] (sections 1.3 and 2.6.2).

## Purpose

Force one constant decision: extend the road or strengthen the defense. The player is always in one of two realms and can only build one kind of thing in each.

## Player experience

Switching should feel like a commitment. The player reads the board, decides that the road is long enough or the firepower is short, and pays for the change with a cooldown during which they live with that choice.

## Rules

- The run starts in the Mortal Realm.
- Mortal Realm builds tiles. Shadow Realm builds turrets.
- The player can switch at any time, during waves included, if the cooldown is over and the game is not paused.
- Switching has no cost and gives no essences.
- Turrets have an affinity (Mortal, Shadow or Neutral): bonus in their own realm, penalty in the other one. Neutral turrets have neither.
- Some enemies can only be damaged in one realm: [[Skull]] in the Shadow Realm and [[Nightmare]] in the Mortal Realm.
- Kills give the essence of the active realm.

## Parameters

- Cooldown: 10 s (`toggleCooldownSeconds`).
- LO2 Rift Walker: cooldown -80%, so 2 s.
- N15 Shift Charge: entering the Mortal Realm adds 15% to the tile bar.
- Affinity bonus 0.3 and off-realm penalty 0.2 on every turret with an affinity.
- Default key: J. The HUD button does the same.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Screen ripple that starts at the core, in the color of the destination realm. A short fade replaces it when camera shake is off.
- Ground, fog, light and music change with the realm. Mortal is blue, Shadow is crimson.
- Short slow motion at x1 speed only.
- Trying to switch during the cooldown shakes the ring and plays the unavailable sound.
- Enemies that cannot be damaged in the active realm look like ghosts and carry a sign (Mortal only, Shadow only).

## Interactions with other features

- [[FDD 02 - Build Bars and Choices]]: decides which bar fills at full speed.
- [[FDD 05 - Turrets]]: affinity, and the charge of the Rift Cannon resets on every switch.
- [[FDD 10 - Run Modifiers]]: modifiers are offered for the realm the player is in.
- [[FDD 11 - Essences]]: decides which essence a kill gives.

## Edge cases

- The tutorial can block switching (`AllowWorldSwitch`).
- A paused game ignores the key and the button.
- The cooldown uses game time: at x3 speed it passes three times faster.

## Implementation

`ShiftingWorldMechanic` owns the state, the cooldown and both bars. `WorldState` publishes the active realm to the rest of the game. `ShiftingWorldAudio`, `WorldShiftPostFX` and `FogWorldMaterialSwitcher` handle the presentation.

## Acceptance criteria

- Switching works from the key and from the HUD button with the same result.
- A second switch before 10 s of game time does nothing except play the unavailable feedback.
- All turret stats, enemy ghosts, ground and music match the active realm in the same second.
- A Skull takes no damage in the Mortal Realm and shows its sign when hit.

## Open points

- J is far from WASD and cannot be remapped. Decide a default closer to the left hand and add key rebinding before the Steam build.
