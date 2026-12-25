---
title: FDD 04 - Tile Effects
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 04 - Tile Effects

Part of [[Features]]. Parent document: [[GDD]] (section 2.5).

## Purpose

Make the road a weapon. The design rule is: tiles control, turrets deal damage.

## Player experience

The player shapes how enemies arrive (slower, stunned, unable to heal) so the turrets can finish them.

## Rules

- DPS deals damage per second while the enemy is on the tile.
- Slow reduces speed. Several slows do not add up: the strongest one counts.
- Stun stops the enemy for a short time. A new stun only extends the current one.
- Anti-heal blocks every heal for a few seconds after crossing it.
- Hybrid tiles have two effects on different cells.
- Basic tiles have no effect and do not level up.
- No turret applies slow or stun.

## Parameters

- DPS: 5 per second on a Straight tile, applied at 85% (`tileDpsScale`). Crossing it deals 25.5 at speed 1.
- Slow: 35% on a Straight tile. The limit is 90%.
- Stun: 0.5 s on a Straight tile.
- Anti-heal: 4 s.
- N04 Burning Ground +25% DPS. N05 Frozen Ground 15% more slow. N06 Shock Stones +0.3 s of stun. N08 Lingering Curse keeps the effect 1 s after leaving. N07 Toxic Trail gives small damage to Basic tiles.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Fixed colors: DPS orange, Slow cyan, Stun electric white, Anti-heal green.
- Effect tiles look like a sunken channel (lava, ice, rails, poison) that continues between neighbors.
- Slowed and stunned enemies show it on their model.
- Tile damage uses one orange number that grows while the enemy is on the road.

## Interactions with other features

- [[FDD 06 - Duplicate Upgrades]]: each level raises the strength of the effect.
- [[FDD 07 - Synergies and Element Clashes]]: effects feed turrets and react with each other.
- [[FDD 12 - Enemies and Bosses]]: Anti-heal answers Vampire, Evil Eye and Progenitor.

## Edge cases

- Speed buffs are capped at x2 before the slow is applied, so a buffed enemy is still slowed.
- LN3 Primal Ground applies the normal and the flipped effect in both realms.
- Exposure and the realm-locked tiles are out of the release and must never appear.

## Implementation

`TileLayout.PathModifiers` defines the values, `PathEffectManager` and `PathCellEffect` apply them, `EnemyEffects` keeps the state of each enemy. Colors come from `EffectPalette.asset`.

## Acceptance criteria

- An enemy at speed 1 loses 25.5 health crossing a level 1 Straight DPS.
- A Vampire does not heal for 4 s after crossing Anti-heal.
- No combination of levels and modifiers slows more than 90%.
- The four effects can be told apart at maximum zoom out in both realms.

## Open points

- Check the stun and anti-heal prefabs in both realms in the Editor: the colors changed on 2026-12-22 and were not reviewed in play.
