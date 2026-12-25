---
title: FDD 07 - Synergies and Element Clashes
tags: [shadow-realms, fdd, diseño]
estado: "Implemented"
actualizado: 2026-12-25
---

# FDD 07 - Synergies and Element Clashes

Part of [[Features]]. Parent document: [[GDD]] (section 2.4.2).

## Purpose

Join the two halves of the game: the road built in one realm decides how strong the turrets of the other one are.

## Player experience

The player starts planning zones: four Slow tiles together for a Sniper nest, or a border of lava and ice that weakens everything that crosses it.

## Rules

- A turret next to a road cell with the right effect gets its bonus.
- Cells with the same effect that touch by a side form a zone. The bonus grows with the size of the zone.
- If a turret touches several zones, only the biggest one counts.
- Where two different effects touch, the border reacts in both realms.
- DPS with Stun and Slow with Anti-heal do not react.

## Parameters

- Basic + DPS: +15% fire rate. Fire + DPS: burn +50%. Tesla + Stun: +30% damage to stunned. Sniper + Slow: +30% damage to slowed. Ballista + Slow: +25% damage.
- Mortar + Slow or Stun: +25% radius. Purifier + Anti-heal: +50% damage. Guillotine + Stun: percentage x1.5.
- Energy + any: +20% energy. Rift Cannon + any: charge x1.5 faster. War Banner + any: +1 cell of radius.
- Zone size: x1 below 10 cells, x1.5 from 10, x2 from 20. Turrets that accept any effect get x1, x1.25 and x1.5.
- Steam (DPS + Slow): +25% damage taken for 2 s.
- Chain (Stun + Slow): stuns the closest enemy within 2.5 cells for 0.5 s, once every 3 s per enemy.
- Burst (DPS + Anti-heal): an enemy that dies there, or up to 1 s after leaving, explodes for 20% of its maximum health in 1.5 cells.
- Cut (Stun + Anti-heal): no healing within 2.5 cells for 4 s.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Joined tiles look like one channel. From 4 cells the effect grows over the grass.
- A channel joins the road and the turret, and the turret takes the color of the effect.
- The previews of tiles and turrets show zones, bonuses gained or lost and new clashes before confirming.

## Interactions with other features

- [[FDD 03 - Path Building]], [[FDD 04 - Tile Effects]] and [[FDD 05 - Turrets]] are its inputs.
- [[FDD 12 - Enemies and Bosses]]: Cut and Anti-heal are the main answer to zone 3.

## Edge cases

- Hybrid tiles can create a clash inside themselves.
- A new tile can make a bonus go down for no turret: zones only grow.
- A Graft can open road next to a turret that had no synergy.

## Implementation

`EffectZones` finds zones and clashes. `SynergyService` keeps the board and the bonuses. `ClashEffects` applies the reactions. Values live in `SynergyTable.asset`. The look is in `Synergy/Look`.

## Acceptance criteria

- Two joined Straight Slow tiles (10 cells) raise the Sniper bonus from 30% to 45%.
- The number in the preview matches the one in the info panel after placing.
- All 101 EditMode tests pass.
- 44 tiles and 50 turrets run above 90 FPS on the development PC.

## Open points

- The four clashes have starting values. They need balance in a full run.
