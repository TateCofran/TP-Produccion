---
title: FDD 12 - Enemies and Bosses
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 12 - Enemies and Bosses

Part of [[Features]]. Parent document: [[GDD]] (section 2.3).

## Purpose

Ask a different question in each zone. Difficulty comes from the relation of each enemy with the systems of the player, not only from health.

## Player experience

Goblins teach the basics, skeletons ask for burst and shield breaking, vampires ask for control of healing. The forge attacks the turrets, the Rift skips parts of the road, and the king asks for a defense that works in both realms.

## Rules

- 25 enemies in 5 zones. Each zone has Minion, Fast, Big, MiniBoss and Boss. The final boss comes in wave 51, with minions of zones 4 and 5.
- Enemies walk to the core by the shortest route from their exit. Only the Fallen Angel, the Iron Executioner, the Forge Tyrant and The Devourer act against turrets.
- Reaching the core deals their damage and removes them.
- Enemies have no base defense.
- Fast enemies double their speed at 50% health.

## Parameters

- [[Goblin Minion]]: 20 health, speed 1. [[Goblin Sprint]]: 15, speed 2. [[Big Goblin]]: 100, speed 0.5, +50% speed to nearby allies.
- [[MiniBoss Goblin]]: 250, speed 0.8, shield of 100% of its health at 25%.
- [[Boss Goblin]]: 2,500, speed 0.5, 3 goblins every 5 s.
- [[Skeleton]]: 75, speed 1.25. [[Skull]]: 30, speed 5, only vulnerable in the Shadow Realm. [[Skeleton Mage]]: 350, speed 0.8, shields of 50%.
- [[Black Knight]]: 1,350, speed 0.9, comes back once as a fast ghost with 50% health.
- [[Necromancer]]: 9,000, speed 0.8, invulnerable until its 5 skeletons die.
- [[Vampire]]: 80, speed 1.25, heals 15% when a nearby enemy dies. [[Nightmare]]: 50, speed 5, only vulnerable in the Mortal Realm. [[Evil Eye]]: 400, speed 1, heals 10% to allies every 5 s.
- [[Progenitor]]: 1,500, speed 1, heals 10% every 5 s and leaves 3 vampires.
- [[Fallen Angel]]: 15,000, speed 1, disables turrets for 10 s. At 25% health it destroys a random turret and doubles its speed.
- Ember Imp: 130, speed 1.25, leaps forward. Ember Hound: 90, speed 3.5, only vulnerable in the Shadow Realm, +60% speed to nearby allies for 4 s. Magma Brute: 650, speed 0.8, plates that absorb 30% of its health.
- Iron Executioner: 3,000, speed 0.9. Forge Tyrant: 30,000, speed 0.7, disables the turrets around him.
- Rift Stalker: 200, speed 1.3, comes out further down the road. Void Medusa: 200, speed 1.5, only vulnerable in the Mortal Realm, heals 20% to allies every 7 s. Crystal Sentinel: 1,000, speed 0.8, turns into a wall with 75% less damage.
- Rift Herald: 5,000, speed 0.8, opens gates for Rift Stalkers. The Devourer: 50,000, speed 0.8, cuts the range of turrets.
- The Sundered King: 80,000, speed 0.6. At half health he splits in two halves, each one only vulnerable in its own realm.
- Core damage: Minion and Fast 1, Big 3, MiniBoss 5, Boss 100.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Health bar in blocks, with a light blue part for shields and its own frame for elites and MiniBosses.
- Bosses have a name and a bar at the top of the screen.
- The first time an enemy appears, a card explains its ability.
- Damage numbers: cream for turrets, orange for the road, gold for big hits, Blocked for shields.

## Interactions with other features

- [[FDD 14 - Waves and Core]] decides when they appear.
- [[FDD 04 - Tile Effects]]: Anti-heal against zone 3.
- [[FDD 05 - Turrets]]: Purifier against shields, Guillotine against health.

## Edge cases

- Speed buffs are capped at x2.
- A lethal hit kills even if an ability triggers at low health.
- A wave ends only when the enemies spawned by others are dead.
- Several Big Goblins add their auras, up to the cap.

## Implementation

`EnemyData` assets hold the stats. `Enemy`, `EnemyHealth` and `EnemyEffects` run them. Abilities are components in `Enemies/Abilities`. `EnemyPool` recycles them.

## Acceptance criteria

- The Necromancer takes no damage while a linked skeleton lives, except from the Purifier.
- A Boss that reaches the core ends the run.
- Every ability matches the text of its card.
- EnemyAbilityTests pass.

## Open points

- Decide if the auras of several Big Goblins should add up.
- The numbers of zones 4 and 5 and the final battle are a first proposal. The balance of waves 10, 25, 29, 30 and 31 to 51 has to be seen in full runs.
