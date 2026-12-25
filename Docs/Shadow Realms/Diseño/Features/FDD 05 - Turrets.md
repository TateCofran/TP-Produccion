---
title: FDD 05 - Turrets
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 05 - Turrets

Part of [[Features]]. Parent document: [[GDD]] (section 2.4).

## Purpose

Give the player distinct sources of damage with clear roles. Each turret has one property that is understood at a glance.

## Player experience

Turrets are few and valuable: the player thinks about the cell, the neighbors and the realm in which the turret is strongest.

## Rules

- A turret is chosen from the turret bar and placed on a free grass cell.
- There is no cost and no upgrade button. Turrets level up with copies.
- The player can set the target priority: closest, farthest, highest health or lowest health.
- A turret can be removed. Removing it does not give anything back.
- Affinity changes the stats with the active realm.

## Parameters

- [[Basic Turret]] (Mortal): 7 damage, range 2, rate 1. Unlocked from the start.
- [[Fire Turret]] (Shadow): burn of 4 per second, range 3. Unlocked from the start.
- [[Tesla Turret]] (Shadow): 4 damage to up to 3 enemies, range 5. Unlocked from the start.
- [[Sniper Turret]] (Mortal): 17 damage, range 10, rate 0.4. Level 2.
- [[Mortar]] (Mortal): 14 area damage, radius 1.5, range 9 with a minimum, rate 0.35. Level 3.
- [[Ballista]] (Neutral): 10 damage that pierces a line, range 11, rate 0.5. Level 4.
- [[Energy Turret]] (Neutral): 2 damage and 2 energy per second, range 2. Level 5.
- [[War Banner]] (Neutral): no attack. +15% damage and +10% fire rate in a radius of 2.5 cells, plus 3% and 2% per level. Banners do not stack. Level 6.
- [[Guillotine]] (Shadow): 8% of maximum health per hit on common enemies, 4% on MiniBosses and 1% on Bosses, range 5, rate 0.25. Level 7.
- [[Purifier]] (Mortal): beam of 8 damage per second, x3 against shields, range 7. Level 8.
- [[Rift Cannon]] (Shadow): 6 damage that grows 8% per second in the same realm, up to x3, range 7. Level 9.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Pixelated range circle in the color of the affinity, gold for Neutral. Green or red while placing.
- The info panel shows stats, level, copies, synergy and target priority.
- The HUD meter and the damage panel show how much each turret type dealt in the zone.
- Each turret has its own voxel model, shot and impact.

## Interactions with other features

- [[FDD 06 - Duplicate Upgrades]], [[FDD 07 - Synergies and Element Clashes]] and [[FDD 10 - Run Modifiers]] multiply the base stats.
- [[FDD 12 - Enemies and Bosses]]: the Fallen Angel disables and destroys turrets.

## Edge cases

- The Purifier is the only source that damages invulnerable shields.
- The Rift Cannon loses its charge on every realm switch.
- A turret destroyed by a boss frees its cell.
- Warden and Reaper are out of the release and must never be offered.

## Implementation

`TurretDataSO` and `TurretDatabaseSO` hold the data. `TurretPlacer` and `CellSlot` place turrets. `TurretTargeting`, `TurretShooter` and the classes in `Turret/Variants` handle the behavior. `TurretDamageCalculator` joins every bonus.

## Acceptance criteria

- Measured damage per second at level 1 matches the GDD, without affinity or synergy.
- Shift+left click and middle click remove the turret under the cursor and free the cell.
- Right click or Escape cancels the placement and keeps the choice.
- 11 turrets can appear in a run with everything unlocked.

## Open points

- Add text for the minimum range of the Mortar in its card.
- The entity sheets still say that 8 turrets use a tinted model. They have their own voxel model since December: update the sheets.
