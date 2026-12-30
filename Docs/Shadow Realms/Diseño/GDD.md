---
title: GDD — Game Design Document
tags: [shadow-realms, gdd, diseño]
estado: oficial
actualizado: 2026-12-25
---

> [!important] Official GDD
> This note is the single source of truth for Shadow Realms and is the only version that will keep being updated. Changes are logged in the [[#6. Changelog|Changelog]] at the end of this note.

> [!info] Related documents
> - [[Features]]: one Feature Design Document per mechanic, with values, edge cases and acceptance criteria.
> - [[Roadmap]]: production plan up to the Steam release.
> - [[Store texts]]: short and long description for the store.

# 1. Game Overview

## 1.1 Game Concept

Shadow Realms is a dark fantasy tower defense where the player alternates between two modes: the **Normal Mode**, focused on building the path (tiles), and the **Other World Mode**, focused on building turrets. The game calls them **Mortal Realm** and **Shadow Realm**. Managing when to switch modes is essential to surviving 30 progressively more challenging waves.

## 1.2 Genre

Shadow Realms is a tower defense with roguelite elements and a unique mechanic: swapping modes to choose between creating more distance between the enemies and the core, or concentrating firepower close to the core.

## 1.3 Unique Selling Points

- **Change between Modes** — Description: Each mode has pros and cons that emphasize the player's playstyle; Features: Shift mechanic to switch between building paths and building turrets
- **Path construction & exploration** — Description: The player builds a unique path and explores a map hidden by fog; Features: Tile choices when the tile bar is full; fog is revealed as the path grows; reward zones
- **Duplicate-based upgrades** — Description: Turrets and tiles level up by placing copies, with no level cap; Features: Same duplicate system for turrets and tiles
- **Run modifiers** — Description: Every 5 waves the player picks a modifier that changes the run; Features: 19 Mortal and 18 Shadow modifiers, all combinable, plus 8 legendary ones offered after the bosses of zones 1 to 4
- **Collection** — Description: Every unlocked turret and tile can appear in the run; the player can turn off the ones they don't want (at least 3 of each stay on); Features: Unlocked through two XP bars, one per mode
- **Turret–tile synergies** — Description: Turrets next to path cells with certain effects gain bonuses that grow with the size of the zone, and different effects react where they touch; Features: Where the path goes matters for where turrets go
- **Dark Fantasy Aesthetic** — Description: Artwork and environments that capture the dark fantasy genre; Features: Voxel models with dark graphical effects

## 1.4 Language

English and Latin American Spanish. The first time the game uses the language of the system, and it can be changed in Options at any moment, even during a run. More translations may come later.

## 1.5 Platform

PC, via Steam and [Itch.io](https://itch.io).

## 1.6 Monetization

Premium game with a one-time purchase price.

## 1.7 Target Audience

Hardcore gamers between 16 and 35 years old who appreciate challenging games with an affinity for strategy and replayability. This audience enjoys mastering intricate mechanics and takes pride in overcoming difficult challenges.

## 1.8 Feature Set

- Dual Mode system
  - Switch between Normal Mode (tiles) and Other World Mode (turrets) to fit your playstyle.
- Path building with fog of war
  - Choose your path; each placed tile reveals the fog it covers.
- Reward zones
  - Yellow-bordered zones hidden in the fog that give a reward when the path reaches them.
- Duplicate upgrades without level cap
  - Placing a copy of a turret or tile levels it up.
- Modifiers every 5 waves
  - 19 Mortal and 18 Shadow, combinable, plus 8 legendary ones.
- Essences per kill
  - The only resource of the game. Earned by killing enemies; they are the XP of each mode.
- Collection
  - Everything unlocked can appear; turn off the pieces you don't want (at least 3 turrets and 3 tiles stay on).
- Meta-progression with one XP bar per mode
  - Each level unlocks new tiles, turrets and modifiers.
- Turret–tile synergies, elite enemies and bounty enemies
- Run summary with the best turret and the best tile
- Medieval dark fantasy visual style
- Ambient music per mode

## 1.9 Project Scope

- **Waves** — Description: Maximum waves the player can reach; Beta: 51 waves (5 zones of 10 and the final battle); runs of 45–60 minutes (estimate, not measured); Desired: Infinite waves
- **Enemies** — Description: Goblins, skeletons and vampires with variations; Beta: 25 enemies, 5 per zone, plus the final boss; Desired: 2 more enemy variants
- **Turrets** — Description: Turret types; Beta: 11 in the release: Basic, Fire, Tesla, Sniper, Energy, Mortar, Ballista, Rift Cannon, War Banner, Purifier, Guillotine (Reaper and Warden are out of the release); Desired: Turret fusion
- **Tiles** — Description: Path tiles with shape and effect; Beta: Effects: Basic, DPS, Slow, Stun, Hybrid, Anti-heal. Shapes: straight, curve, T, cross, Fork, Dead End, Serpent, Fork Y, Ring, Graft (World-locked and Exposure tiles are out of the release); Desired: More effects
- **Modifiers** — Description: Picked every 5 waves; Beta: 19 Mortal and 18 Shadow (37) + 4 legendary per mode (8)
- **Meta-progression** — Description: One XP bar per realm; Beta: 10 levels per bar, plus 10 Collapse difficulty levels after the first victory; Desired: More unlocks

## 1.10 Story / Background Story

**Balance between two worlds**

At the edges of existence, the world was built on the delicate balance between two planes: the normal world, a stable manifestation of order and matter, and the dark world, a chaotic spiritual reflection where the evil energy that sustains all forms of life dwells. For centuries, this balance was maintained by ancestral guardians, beings charged with protecting the core: a spiritual heart that unifies both realities and holds the structure of the world together.

**Role of the player and the Menace**

The player embodies one of these guardians, called to take control of the core during one of the most critical stages of its history. The waves of enemies are not mere invaders, but pure expressions of the impending collapse between planes.

# 2. Gameplay and Mechanics

## 2.1 Gameplay

Shadow Realms is a tower defense in which the player builds the path and the turrets, levels them up with duplicates, explores a map hidden by fog and switches between two modes: Normal Mode (tiles) and Other World Mode (turrets).

The player must make decisions on multiple levels: which tiles and turrets to place, where to expand the path, when to switch modes, which reward zones to chase and which modifiers to choose.

There is no gold. Essences are the only resource.

### 2.1.1 Core Loop

- **Collection** — Description: Everything unlocked is on and can be offered. The player can turn pieces off, keeping at least 3 turrets and 3 tiles.; Gameplay features: Deck building
- **Prepare** — Description: Both build bars start full, so the run opens with a tile and a turret to choose. After that they fill with time. The first wave starts with the Start wave button or when the first tile or turret is placed.; Gameplay features: Strategic planning
- **Defend** — Description: Enemies walk the path. Turrets attack them and tile effects (DPS, Slow, Stun) apply. Each kill gives essences of the active realm, which also charge the build bar of that realm.; Gameplay features: Essences per kill
- **Build** — Description: The bar of the active mode fills with time (about 10 s at base speed), with essences and faster with more open enemy lanes; the bar of the other mode fills at a quarter of the speed. When a bar is full, the player presses it to choose between options: tiles in the Mortal Realm, turrets in the Shadow Realm. Placing a copy of something already placed levels it up.; Gameplay features: Duplicate upgrades
- **Explore** — Description: Each tile placed over fog reveals that area. Zooming out shows yellow-bordered reward zones and red-bordered cursed zones. Reaching one with the path gives its reward.; Gameplay features: Fog of war, reward zones
- **Adapt** — Description: Every 5 waves the player chooses 1 of 3 modifiers.; Gameplay features: Modifiers
- **Progress and restart** — Description: At the end of the run, Mortal Essence fills the Mortal Realm XP bar and Shadow Essence fills the Shadow Realm XP bar. Each level unlocks new tiles, turrets or modifiers for the next runs.; Gameplay features: Meta-progression

### 2.1.2 Mechanics Overview

- **Mode Switching**: Swap modes to fit your playstyle: build more path to keep enemies far from the core and have more time, or place more turrets and defend close to the core. Has a cooldown of 10 s.
- **Duplicate upgrades**: Placing a copy of an already placed turret or tile increases its level. There is no level cap for turrets or tiles.
- **Fog of war**: The map outside the path is covered by fog tiles. A placed path tile replaces the fog it covers.
- **Camera zoom**: The mouse wheel zooms in and out. Zooming out lets the player see reward zones through the fog.
- **Reward zones**: Areas with a yellow border that give a reward when the path reaches them.
- **Modifiers**: Every 5 waves, pick 1 of 3 modifiers. They stack with each other.
- **Essences**: Earned per kill, by mode. The only resource of the game.

### 2.1.3 Player Progression

**2.1.3.1 Starting Conditions and Early Game**

The player starts with the core at full health, both build bars full and no turrets or tiles placed beyond the starting path. The objective is to survive wave after wave while deciding which turrets and tiles to place and how to expand the path. Placing copies of the same turret or tile levels it up.

**2.1.3.2 In-run progression**

Progression inside a run comes from four sources: duplicate levels on turrets and tiles, modifiers chosen every 5 waves, rewards from reward zones, and the path length the player has built.

**2.1.3.3 Path Choices**

When the tile bar is full, the player chooses one of the offered tiles to extend the path. Smart path building multiplies turret damage, gives more reaction time, reveals the map and leads the path towards reward zones.

**2.1.3.4 Late game**

Each run provides experience that shapes future games. Players can experiment with new strategies and setups tailored to their playstyle. Combined with modifiers and reward zones, no two runs are the same.

**2.1.3.5 Metagame Experience**

There are no permanent stat upgrades. Essences earned during a run are XP: Mortal Essence (blue) fills the Mortal Realm bar and Shadow Essence (red) fills the Shadow Realm bar. Each level unlocks content (see [[#2.6.1 Meta-progression and Collection]]). Progression widens the player's options instead of making them stronger.

## 2.2 Resources

### 2.2.1 Essences

Essences are the only resource of the game. There are two types:

- **Mortal Essence** (blue): earned for each enemy killed while the player is in the Mortal Realm (Normal mode).
- **Shadow Essence** (red): earned for each enemy killed while the player is in the Shadow Realm (Other World mode).

The two realms are always called **Mortal Realm** and **Shadow Realm** in the UI (`WorldNames`). Essences are not earned by switching modes; only kills give essences. The bounty, Dead End tiles and some modifiers can give extra essences.

**Essences charge the build bar.** Every essence gained also charges the bar of its realm: Mortal Essence charges the tile bar and Shadow Essence charges the turret bar, at 0.4% of a bar per essence (`EssenceBarCharger.chargePerEssence`). Charge that does not fit while a panel is open is kept (up to one bar) and applied when the panel closes. Without modifiers this gives about 0.04 extra bars on wave 3, 0.4 on wave 10, 1 on wave 20 and 1 on wave 27.

Each enemy gives an amount based on its type. Initial values, to be balanced:

- **Minion**: 1
- **Fast**: 1
- **Big / Support**: 3
- **MiniBoss**: 15
- **Boss**: 50

Rules:

- Only kills count. Enemies that reach the core or are recycled by the pool give nothing.
- Enemies that revive (Black Knight) give essences only on their final death.
- Enemies spawned by other enemies (Progenitor on death, Boss Goblin minions) give 0.
- Essence modifiers, Collapse levels and elite enemies (x3) multiply the base value.

Essences are not spent: at the end of the run they become XP of their mode ([[#2.6.1 Meta-progression and Collection]]).

## 2.3 Enemies

- [[Goblin Minion]] (zone 1, Minion). Strengths: Appears in large numbers. Weaknesses: Moderate health, damage and speed.
- [[Goblin Sprint]] (zone 1, Fast). Strengths: Twice as fast as the Goblin Minion; sprints at low health. Weaknesses: Low health.
- [[Big Goblin]] (zone 1, Big). Strengths: Lot of health; speeds up nearby allies. Weaknesses: Very low speed.
- [[MiniBoss Goblin]] (zone 1, MiniBoss). Strengths: High stats, shields itself at low health, deals 5 damage to the core. Weaknesses: Only spawns on specific waves.
- [[Boss Goblin]] (zone 1, Boss). Strengths: Very high health, spawns minions, destroys the core if it reaches it. Weaknesses: Very slow, only on wave 10.
- [[Skeleton]] (Esqueleto; zone 2, Minion). Strengths: Appears in large numbers. Weaknesses: Moderate health, damage and speed.
- [[Skull]] (Calavera; zone 2, Fast). Strengths: Fast; sprints at low health. Weaknesses: Low health.
- [[Skeleton Mage]] (Mago Esqueleto; zone 2, Big). Strengths: Shields other enemies, very dangerous in groups. Weaknesses: No threat when alone.
- [[Black Knight]] (Caballero Negro; zone 2, MiniBoss). Strengths: Revives upon death and sprints to the core. Weaknesses: Very slow.
- [[Necromancer]] (Nigromante; zone 2, Boss). Strengths: Invulnerable linked shield. Weaknesses: Weak once the shield is disabled.
- [[Vampire]] (Vampiro; zone 3, Minion). Strengths: Appears in large numbers; heals 15% of its health when a nearby enemy dies (blocked by Anti-heal). Weaknesses: Moderate damage and speed.
- [[Nightmare]] (Pesadilla; zone 3, Fast). Strengths: Fast; sprints at low health. Weaknesses: Low health.
- [[Evil Eye]] (Ojo Maligno; zone 3, Big). Strengths: Heals enemies periodically. Weaknesses: No threat when alone.
- [[Progenitor]] (zone 3, MiniBoss). Strengths: Heals itself periodically, spawns enemies on death. Weaknesses: Vulnerable to high damage output.
- [[Fallen Angel]] (Ángel Caído; zone 3, Boss). Strengths: Disables turrets nearby and can destroy turrets at low health. Weaknesses: Ability has a cooldown.

Enemy sheets with the stats from the assets: [[Contenido.base#Enemigos]].

Balance notes (MD 15): MiniBosses are slower than the minions of their zone (Goblin 0.8, Black Knight 0.9, Progenitor 1.0); the Black Knight ghost form keeps its old high speed. Boss health: Goblin King 2,500, Necromancer 9,000, Fallen Angel 15,000. Enemies have no base defense (see [[Defensa de los enemigos]]).

Enemies increase in complexity not only in strength and number but in their relationship with the game's systems. Some require specific actions to be defeated, forcing the player to adapt. Enemies can have a mode in which they are more vulnerable (world affinity).

**Deaths:** a killed enemy falls apart voxel by voxel, in a way that tells which attack did it: the Mortar blows it up, the Guillotine cuts it in two, the Tesla turns it into sparks, the Rift Cannon swallows it, the Purifier turns it into light and the Reaper takes the pieces. Damage with no turret behind it uses the death of the Basic Turret; lava uses the one of the Fire Turret.

### 2.3.1 Elite enemies

From zone 2, common enemies (not MiniBosses or Bosses) can spawn as elites: 6% chance in zone 2 (waves 11–20) and 12% from zone 3 on (waves 21–51). Collapse levels 3, 6 and 9 add 3 points in every zone, zone 1 included. An elite has one random affix, a colored aura and a name prefix, and gives x3 essences.

- **Hasted**: +35% speed
- **Armored**: Takes 30% less damage
- **Regenerating**: Heals 2% of max health per second
- **Shielded**: +50% health as shield
- **Splitter**: Spawns 2 minions on death

### 2.3.2 Bounty enemy

From wave 4 (except boss waves), there is a 15% chance per wave that a golden bounty enemy appears. It is faster, has double health and does not damage the core: if it reaches the core, it escapes. Killing it gives 30 essences of the active mode or a free copy of something already placed.

## 2.4 Turrets

Turrets are placed from the turret panel when the Other World bar is full. Only turrets that are on in the collection are offered. Each turret has base stats, a unique property and a world affinity (bonus in its mode, penalty outside it).

Design rule: **tiles control, turrets deal damage.** No turret applies slow or stun.

- [[Basic Turret]] — Unique property: Low damage, high rate of fire
- [[Fire Turret]] — Unique property: Damage per tick
- [[Energy Turret]] (Generator) — Unique property: Generates more energy
- [[Tesla Turret]] (Electric) — Unique property: Damages several enemies
- [[Sniper Turret]] — Unique property: High damage and range, long cooldown
- [[Mortar]] — Unique property: Arcing shot with area damage; minimum range; Affinity: Normal
- [[Ballista]] — Unique property: Bolt that pierces every enemy in a line; strong on straight paths; Affinity: Neutral
- [[Rift Cannon]] — Unique property: Damage grows the longer the player stays in the same world; resets on switch; Affinity: Other
- [[War Banner]] — Unique property: Does not attack; buffs damage and fire rate of nearby turrets (banners do not stack); Affinity: Neutral
- [[Purifier]] — Unique property: Continuous beam, x3 damage against shields; the only source that can damage invulnerable shields; Affinity: Normal
- [[Guillotine]] — Unique property: Slow strike that deals a % of the target's max health (a quarter of the MiniBoss percent against Bosses); Affinity: Other
- [[Reaper]] — Out of the release (MD 15). Low damage; its kills give +100% essences
- [[Warden]] — Out of the release (MD 15). Does not attack; protects nearby turrets

Turret sheets with the stats from the assets: [[Contenido.base#Torretas]].

Damage per second at level 1, measured from the code (no affinity, no synergy): Basic 7, Fire 4 (each hit adds a burn of 4, and it can burn several enemies), Tesla 4 per target (up to 3 targets), Sniper 6.8, Energy 2 plus 2 energy/s, Mortar 4.9 in area, Ballista 5 piercing, Rift Cannon 6 to 18, Purifier 8 (x3 against shields), Guillotine 2% of max health per second against common enemies, War Banner 0.

### 2.4.1 Turret levels (duplicates)

- Placing a copy of a turret type that is already placed increases that turret's level.
- Each level requires a number of copies defined by the duplicate table (the same table is used by tiles, see [[#2.5.2 Tile levels (duplicates)]]).
- There is **no level cap**. Each level multiplies damage, range and fire rate by `1 + 0.35 × log2(level)`: level 2 = x1.35, level 4 = x1.70, level 8 = x2.05, level 16 = x2.40. See [[Curva de bonus por nivel]].
- There is no gold cost and no upgrade button: the only way to upgrade is with duplicates.

### 2.4.2 Turret–tile synergies

A turret placed on a grass cell next to a path cell with a specific effect gains a bonus. Synergies are shown in the placement ghost (in the color of the effect, see [[#2.5 Path Building]]) and in the turret info panel.

- [[Basic Turret|Basic]] — Neighbor effect: DPS; Bonus: +15% fire rate
- [[Fire Turret|Fire]] — Neighbor effect: DPS; Bonus: Burn lasts +50%
- [[Tesla Turret|Tesla]] — Neighbor effect: Stun; Bonus: +30% damage to stunned enemies
- [[Sniper Turret|Sniper]] — Neighbor effect: Slow; Bonus: +30% damage to slowed enemies
- [[Energy Turret|Energy]] — Neighbor effect: Any effect; Bonus: +20% energy
- [[Mortar]] — Neighbor effect: Slow or Stun; Bonus: +25% explosion radius
- [[Ballista]] — Neighbor effect: Slow; Bonus: +25% damage
- [[Rift Cannon]] — Neighbor effect: Any effect; Bonus: Charge grows x1.5 faster
- [[War Banner]] — Neighbor effect: Any effect; Bonus: +1 cell aura radius
- [[Purifier]] — Neighbor effect: Anti-heal; Bonus: +50% damage
- [[Guillotine]] — Neighbor effect: Stun; Bonus: x1.5 health percentage

**Zone size.** Path cells with the same effect that touch by a side form a zone, and the bonus grows with it: x1 below 10 cells, x1.5 from 10, x2 from 20 (a straight tile has 5 cells, so two and four of them). Energy, War Banner and Rift Cannon accept any effect, so they get x1, x1.25 and x1.5. If a turret touches several zones, only the biggest one counts.

**Element clashes.** Where two different effects touch, the border reacts in both realms (starting values, to be balanced):

- Steam (DPS + Slow): enemies take +25% damage for 2 s
- Chain (Stun + Slow): the closest other enemy within 2.5 cells is stunned for 0.5 s; an enemy takes part once every 3 s
- Burst (DPS + Anti-heal): an enemy that dies on it, or up to 1 s after leaving, explodes for 20% of its max health within 1.5 cells
- Cut (Stun + Anti-heal): enemies within 2.5 cells cannot be healed for 4 s
- DPS + Stun and Slow + Anti-heal do not react

**Preview.** Before placing a tile, the ghost shows the zone it would form, the turrets whose bonus changes and the new clashes.

## 2.5 Path Building

When the tile bar (Normal Mode) is full, the player presses it to see 3 choices of pre-created tiles from their collection. Each tile has a fixed shape (size and layout of cells) and an effect. Mirrored shapes count as the same tile.

Before placing it, the player can turn a tile with a key (E by default) and the preview shows the result. Only ways that fit are offered: a curve goes left or right, a T opens ahead and to one side or to both sides, the Serpent is mirrored, and in Fork Fire-Ice the two exits trade places. Straight tiles, the cross and the Dead End have a single way. A placed tile cannot be turned or removed.

- **Basic**: No effect
- **DPS**: Damage per second while on the tile. The game applies 85% of the value of the tile (`tileDpsScale`): crossing a Straight DPS deals 25.5
- **Slow**: Reduces speed
- **Stun**: Stuns for a short time
- **Hybrid**: Two effects on different cells of the same tile (Slow + DPS, Stun + DPS)
- **World-locked**: Works only in one world, with double strength (out of the release)
- **Exposure**: Enemies on the tile can be targeted in both worlds (out of the release)
- **Anti-heal**: Enemies that cross it cannot be healed for 4 s

- **Straight, curve, T, cross**: Base shapes
- **Fork, T, Cross**: Two or more exits. Every open exit is an enemy spawn lane, and each lane beyond the first makes both build bars fill 10% faster (shown in the HUD as `Lanes: N (+X% build speed)`). Enemies of a wave are split between the lanes, not multiplied
- **Dead End**: No exits: closes a lane and gives 15 essences. It cannot close the last open exit
- **Serpent**: Long winding path with little grass
- **Fork Y, Ring, Fork Fire-Ice**: Forks with other shapes. In Fork Fire-Ice each exit has its own effect (DPS and Slow)
- **Graft**: Placed on top of a tile that is already on the map: opens a new exit on one of its sides. Needs free grass without a turret and room behind

Tile sheets (one per shape and effect, mirrors included): [[Contenido.base#Tiles]].

Effect colors are fixed across the whole UI (`EffectPalette.asset`): DPS orange, Slow cyan, Stun electric white, Anti-heal green, Exposure violet. Yellow is only for rewards and red only for threats; Mortal Realm is blue and Shadow Realm is pink-red.

This allows the player to:

- Redirect the path to pass through more heavily defended areas.
- Prolong the path to maximize turret damage.
- Reveal the map and reach reward zones.

### 2.5.1 Fog of war

- Everything outside the built path is covered by **fog tiles**. The player cannot see what is under the fog.
- When a path tile is placed over fog, it **replaces** the fog cells it occupies and reveals them.
- Fog only hides the map; it does not block placement.

### 2.5.2 Tile levels (duplicates)

- Tiles use exactly the same logic as turrets.
- A tile counts as a duplicate only if it is **exactly the same**: same shape and same effect. (Example: an L-shaped Slow tile is not a duplicate of an L-shaped Stun tile, nor of a straight Slow tile.)
- Each level requires the same number of copies per level as turrets.
- There is **no level cap** for tiles. Each level multiplies the tile's effect strength (DPS damage, slow percentage, stun duration) with the same curve as turrets; slow never goes above 90%.
- **Basic tiles (no effect) do not level up** and do not show a level or a copies bar. See [[Tiles Basic al subir de nivel]].

### 2.5.3 Reward zones

- Reward zones are areas of the map hidden under the fog, marked with a **yellow border**.
- The border is visible through the fog only when the player zooms out with the mouse wheel.
- When the path reaches a reward zone (a placed tile covers it), the player gets its reward and the zone is consumed.
- No zone gives only essences. Rewards (weights): **Free copy** (50): +1 copy to a random placed tile or turret that can level up, or a Bar surge if there is none; **Bar surge** (30): fills both build bars; **Extra pick** (20): opens the modifier panel once. [[N12 Pathfinder]] and [[LN2 Cartographer]] add +1 copy to Free copy.
- **Cursed zones**: one of every three generated zones has a **red border**. Claiming it gives two rewards, and the next wave brings an extra pack of 6 common enemies of the current zone, all elite, from the exit closest to the zone (Hasted in zone 1). The wave preview shows the pack with a red border.
- Tile options generated by the panel must always allow a valid path; a reward zone must never make the path impossible.

### 2.5.4 Camera

- The mouse wheel moves the camera along its view axis, between a minimum (10) and a maximum height (32, raised automatically so the whole fog grid fits when the camera is centered on the core). The field of view is fixed.
- Camera movement keeps working with WASD at any zoom level, faster the higher the camera is. Holding the right or the middle button and dragging moves it too: the ground follows the cursor.
- Switching realms plays a screen ripple from the core in the color of the destination realm (a short fade when camera shake is off).

### 2.5.5 Shrines and the boss lair

Places on the map worth building towards. They are visible from the start. Four shrines, one per quarter of the map, 3 to 4.6 tiles away from the core, and one lair, farther away. A tile that shares a side with one turns it on for the rest of the run. Each one helps what is within 4.5 m of its center.

- **Forge**: turrets nearby deal 50% more damage
- **Watchtower**: turrets nearby reach 30% further, and it opens the fog around it
- **Obelisk**: turrets nearby keep their realm bonus in both realms
- **Graveyard**: enemies that die nearby give double essence
- **Boss Lair**: the next Boss comes out with 25% less health. It works once, and the next zone brings a new lair

**Every change of zone** (when a Boss falls): the shrines and the lair that nobody used come down as the new land reaches them, the ground swallows the rubble and the fog closes over their place, which can be built on again. Then four new shrines appear 2 to 4.6 tiles away from the open ends of the road, and a new lair, except in the final zone. The ones that are lit stay for the rest of the run. A tile that touches one before the land reaches it still saves it.

Each one falls in its own way: the furnace of the Forge blows up, the floors of the Watchtower collapse one over the other, the crypt of the Graveyard splits open and its souls and crow escape, the Obelisk bursts, hangs in the air and drops at once, and the roof of the Lair caves in. Its builders always leave in a beam of light before.

## 2.6 Game Systems

### 2.6.1 Meta-progression and Collection

There are no permanent stat upgrades. There is one XP bar per realm, filled with the essences of that realm at the end of each run (won or lost).

- **Mortal Realm bar**: unlocks tiles (shapes and effects) and Normal modifiers, including legendary ones.
- **Shadow Realm bar**: unlocks turrets and Other World modifiers, including legendary ones.
- XP to next level = baseXp × level ^ exponent, with **baseXp 20** and **exponent 2.5** (`XpCurve.asset`): 20, 113, 312, 640, 1,118 … XP. Each bar has **10 levels**; reaching level 10 takes 15,040 XP. Extra XP at level 10 is discarded. See [[Curva de XP de la meta-progresión]].
- **Milestones**: the first time the player beats the Boss of each of the 5 zones and wins a run, both bars get +300 XP once each (1,800 XP per bar in total), shown in ResultScene with its own line.
- A perfect 51-wave run gives 7,916 base essences (3,496 in the first 30 waves, 2,129 in zone 4, 2,267 in zone 5 and 24 in the final battle), about 3,950 per bar if both realms are used evenly, plus up to 1,800 XP per bar in milestones the first time. A first win takes a new bar to level 7, and each of the next three wins adds about one level: 10 is reached with the fourth (without elites, bounty or modifiers). The first levels stay fast: a run lost at wave 10 already reaches level 3 or 4.

**Starting content**: tiles Straight Basic, Curve Basic and Straight DPS; turrets Basic, Fire and Tesla; modifiers N01, N02, N04, N09, N13 and O01, O02, O03, O04, O10.

**Collection**: every unlocked turret and tile starts on and can be offered from the next run. The player can turn pieces off, keeping at least 3 turrets and 3 tiles on; each change is saved at once and the panel shows how often each piece appears and, for turrets, a short sentence with what they do. All unlocked modifiers are available. Locked content is shown as a silhouette with the level that unlocks it. Content out of the release (Warden, Reaper, Straight DPS (Normal-locked), Straight Slow (Other-locked), Straight Exposure) is never shown.

- **Mortal level 2**: [[Tile Straight Slow|Straight Slow]], [[Tile T Basic|T Basic]], [[N05 Frozen Ground|N05]]
- **Mortal level 3**: [[Tile Curve DPS|Curve DPS]], [[Tile Straight Stun|Straight Stun]], [[N06 Shock Stones|N06]], [[N16 Scorched Path|N16]]
- **Mortal level 4**: [[Tile Serpent|Serpent]], [[Tile Curve Slow|Curve Slow]], [[N03 Reroll|N03]], [[N17 Frozen Path|N17]]
- **Mortal level 5**: [[Tile Fork Y|Fork Y]], [[Tile Curve Stun|Curve Stun]], [[N10 Heavy Soil|N10]], [[N18 Shocking Path|N18]]
- **Mortal level 6**: [[Tile Dead End|Dead End]], [[Tile Fork T|Fork T]], [[Tile Graft|Graft]], [[N14 Narrow Path|N14]], [[N19 Crossroads|N19]]
- **Mortal level 7**: [[Tile Hybrid Slow-DPS|Hybrid Slow+DPS]], [[Tile T DPS|T DPS]], [[Tile T Slow|T Slow]], [[N07 Toxic Trail|N07]], Legendary [[LN1 Unified Ground|LN1]]
- **Mortal level 8**: [[Tile Hybrid Stun-DPS|Hybrid Stun+DPS]], [[Tile T Stun|T Stun]], [[Tile Curve Anti-heal|Curve Anti-heal]], [[N08 Lingering Curse|N08]], [[N11 Fog Harvest|N11]], Legendary [[LN4 Endless Roads|LN4]]
- **Mortal level 9**: [[Tile Ring|Ring]], [[Tile Cross Basic|Cross Basic]], [[Tile Cross DPS|Cross DPS]], [[N12 Pathfinder|N12]], Legendary [[LN2 Cartographer|LN2]]
- **Mortal level 10**: [[Tile Fork Fire-Ice|Fork Fire-Ice]], [[Tile Cross Slow|Cross Slow]], [[Tile Cross Stun|Cross Stun]], [[N15 Shift Charge|N15]], Legendary [[LN3 Primal Ground|LN3]]

- **Shadow level 2**: [[Sniper Turret|Sniper]], [[O05 Eagle Eye|O05]]
- **Shadow level 3**: [[Mortar]], [[O11 Executioner|O11]], [[O16 Specialist|O16]]
- **Shadow level 4**: [[Ballista]], [[O13 Essence Reaper|O13]], [[O17 Mortal Arms|O17]]
- **Shadow level 5**: [[Energy Turret|Energy]], [[O09 Power Grid|O09]], [[O18 Shadow Arms|O18]]
- **Shadow level 6**: [[War Banner]], [[O06 Wildfire|O06]]
- **Shadow level 7**: [[Guillotine]], [[O07 Chain Lightning|O07]], Legendary [[LO1 Worldless|LO1]]
- **Shadow level 8**: [[Purifier]], [[O08 Deadeye|O08]], [[O12 Boss Hunter|O12]], Legendary [[LO4 Signature|LO4]]
- **Shadow level 9**: [[Rift Cannon]], [[O14 Blood Price|O14]], Legendary [[LO2 Rift Walker|LO2]]
- **Shadow level 10**: [[O15 Horde Bounty|O15]], Legendary [[LO3 Arsenal|LO3]]

Unlocks by level, generated from `UnlockTable.asset`: [[Contenido.base#Desbloqueos]].

**Collapse levels**: winning a run on Collapse N unlocks Collapse N+1 (up to 10). The Collection panel shows a `Collapse: N` selector once Collapse 1 is unlocked. Each level adds, cumulatively: +12% enemy health, +3% enemy speed and +10% essences. Levels 3, 6 and 9 add 3 points of elite chance in every zone (zone 1 included); levels 5 and 10 remove 1 core max health (`CollapseTable.asset`). The HUD shows `Collapse N` next to the wave number, and ResultScene shows the level played and `Collapse N+1 unlocked`. There is no numeric score: Collapse levels replace it.

### 2.6.2 Mode Switching

The player can switch modes during waves. Switching has a cooldown of 10 s. Each mode has its own progress bar: the one of the active mode fills at full speed and the other one at a quarter. Bar speed modifiers count in both cases. The first 20 turrets placed do not change the turret bar; each one above makes the next one cost 8% more charge (`ShiftingWorldMechanic.freeTurrets`, `extraTurretCost`): with 30 turrets it fills at 56% of its speed and with 60 at 24%. It counts for time, essences and energy, not for rewards that fill the bar, and the wave panel shows it. Switching modes does not give essences.

### 2.6.3 Modifiers

- Every 5 waves (from wave 5 to wave 50) the game pauses and shows **3 modifiers** of the **realm the player is currently in**. The player picks one. That makes 10 picks per run.
- If the active realm has fewer than 3 available modifiers, the panel is filled with random ones from the other realm. If there are none at all, the panel does not open.
- Modifiers that need a turret are only offered when it is on the board, and the ones that need a tile when it is on in the collection: O06 (Fire), O07 (Tesla), O08 (Sniper), O09 (Energy), N04 (a DPS tile), N05 (a Slow tile), N06 (a Stun tile), N08 (a Slow or Stun tile), N07 (a tile without effect).
- There are **19 Mortal modifiers** and **18 Shadow modifiers**, plus 4 legendary ones per mode.
- All modifiers **stack with each other**: bonuses to the same stat are added; bonuses to different stats apply independently. There are no exclusive modifiers.
- Each modifier can be picked once per run. Already picked modifiers are not offered again.
- Some modifiers have a trade-off, which must be clearly shown in the card.
- Values are initial and will be balanced in testing.

**Normal Mode modifiers (tiles)**

- [[N01 Fast Builder|N01]] — Name: Fast Builder; Effect: Tile bar fills 20% faster; Type: Bar
- [[N02 Wide Choice|N02]] — Name: Wide Choice; Effect: The tile panel shows 4 options instead of 3; Type: Choice
- [[N03 Reroll|N03]] — Name: Reroll; Effect: 1 free reroll of tile options each time the panel opens; Type: Choice
- [[N04 Burning Ground|N04]] — Name: Burning Ground; Effect: DPS tiles deal +25% damage; Type: Tile effect
- [[N05 Frozen Ground|N05]] — Name: Frozen Ground; Effect: Slow tiles slow 15% more; Type: Tile effect
- [[N06 Shock Stones|N06]] — Name: Shock Stones; Effect: Stun tiles stun 0.3 s longer; Type: Tile effect
- [[N07 Toxic Trail|N07]] — Name: Toxic Trail; Effect: Basic tiles deal small damage over time; Type: Tile effect
- [[N08 Lingering Curse|N08]] — Name: Lingering Curse; Effect: Tile effects stay on the enemy 1 s after it leaves the tile; Type: Tile effect
- [[N09 Twin Tiles|N09]] — Name: Twin Tiles; Effect: Each placed tile has a 20% chance to count as 2 copies; Type: Duplicates
- [[N10 Heavy Soil|N10]] — Name: Heavy Soil; Effect: All enemies move 8% slower on the whole path; Type: Global
- [[N11 Fog Harvest|N11]] — Name: Fog Harvest; Effect: Each fog cell revealed gives 1 Normal Essence; Type: Exploration
- [[N12 Pathfinder|N12]] — Name: Pathfinder; Effect: Reward zones are visible at any zoom; Free copy rewards give +1 copy; Type: Exploration
- [[N13 Essence Road|N13]] — Name: Essence Road; Effect: +25% Normal Essence per kill; Type: Economy
- [[N14 Narrow Path|N14]] — Name: Narrow Path; Effect: The tile panel shows 1 less option, but the tile bar fills 35% faster; Type: Trade-off
- [[N15 Shift Charge|N15]] — Name: Shift Charge; Effect: Switching to Normal Mode fills 15% of the tile bar instantly; Type: Shift
- [[N16 Scorched Path|N16]] — Name: Scorched Path; Effect: Damage tiles are 3 times as likely to be offered; Type: Odds
- [[N17 Frozen Path|N17]] — Name: Frozen Path; Effect: Slow tiles are 3 times as likely to be offered; Type: Odds
- [[N18 Shocking Path|N18]] — Name: Shocking Path; Effect: Stun tiles are 3 times as likely to be offered; Type: Odds
- [[N19 Crossroads|N19]] — Name: Crossroads; Effect: Tiles that open a new lane are 3 times as likely to be offered; Type: Odds

**Other World Mode modifiers (turrets)**

- [[O01 Fast Forge|O01]] — Name: Fast Forge; Effect: Turret bar fills 20% faster; Type: Bar
- [[O02 Armory|O02]] — Name: Armory; Effect: The turret panel shows 4 options instead of 3; Type: Choice
- [[O03 Sharpened|O03]] — Name: Sharpened; Effect: All turrets deal +15% damage; Type: Stats
- [[O04 Overclock|O04]] — Name: Overclock; Effect: All turrets fire 15% faster; Type: Stats
- [[O05 Eagle Eye|O05]] — Name: Eagle Eye; Effect: All turrets get +15% range; Type: Stats
- [[O06 Wildfire|O06]] — Name: Wildfire; Effect: Enemies killed while burning spread the burn to a nearby enemy; Type: Turret
- [[O07 Chain Lightning|O07]] — Name: Chain Lightning; Effect: Tesla Turrets hit 1 extra enemy; Type: Turret
- [[O08 Deadeye|O08]] — Name: Deadeye; Effect: Every 4th Sniper shot deals double damage; Type: Turret
- [[O09 Power Grid|O09]] — Name: Power Grid; Effect: Energy Turrets generate 30% more energy; Type: Turret
- [[O10 Twin Forge|O10]] — Name: Twin Forge; Effect: Each placed turret has a 20% chance to count as 2 copies; Type: Duplicates
- [[O11 Executioner|O11]] — Name: Executioner; Effect: Turrets deal +50% damage to enemies below 25% health; Type: Stats
- [[O12 Boss Hunter|O12]] — Name: Boss Hunter; Effect: Turrets deal +30% damage to MiniBosses and Bosses; Type: Stats
- [[O13 Essence Reaper|O13]] — Name: Essence Reaper; Effect: +25% Other World Essence per kill; Type: Economy
- [[O14 Blood Price|O14]] — Name: Blood Price; Effect: Turrets deal +40% damage, but the core loses 3 max health; Type: Trade-off
- [[O15 Horde Bounty|O15]] — Name: Horde Bounty; Effect: 30% more enemies per wave, but essences per kill are doubled; Type: Trade-off
- [[O16 Specialist|O16]] — Name: Specialist; Effect: Your highest level turret is 3 times as likely to be offered; Type: Odds
- [[O17 Mortal Arms|O17]] — Name: Mortal Arms; Effect: Turrets of the Mortal Realm are 3 times as likely to be offered; Type: Odds
- [[O18 Shadow Arms|O18]] — Name: Shadow Arms; Effect: Turrets of the Shadow Realm are 3 times as likely to be offered; Type: Odds

**Legendary modifiers**

After beating the bosses of zones 1 to 4 (waves 10, 20, 30 and 40), the player picks 1 of up to 2 unlocked legendary modifiers of the active mode. They are shown before the regular modifier panel of that wave and break a rule of the game.

- [[LN1 Unified Ground|LN1]] — Name: Unified Ground; Effect: Tiles with the same effect count as duplicates of each other
- [[LN2 Cartographer|LN2]] — Name: Cartographer; Effect: Reveals fog 2 tiles around the whole path; all reward zones visible; Free copy rewards give +1 copy
- [[LN3 Primal Ground|LN3]] — Name: Primal Ground; Effect: Tiles apply their normal and their flipped effect in both worlds
- [[LN4 Endless Roads|LN4]] — Name: Endless Roads; Effect: One tile option always opens a new lane
- [[LO1 Worldless|LO1]] — Name: Worldless; Effect: Turrets always get their affinity bonus and never their off-world penalty
- [[LO2 Rift Walker|LO2]] — Name: Rift Walker; Effect: World switch cooldown −80%
- [[LO3 Arsenal|LO3]] — Name: Arsenal; Effect: Each placed turret adds 1 copy to every placed turret type
- [[LO4 Signature|LO4]] — Name: Signature; Effect: One turret option is always your highest level turret

Modifier sheets: [[Contenido.base#Modificadores]].

### 2.6.4 Difficulty Scaling

Difficulty increases through 51 waves by scaling:

- Amount of enemies
- Combination of enemies
- Density of enemy spawns

Waves are designed to punish over-reliance on one strategy and to offer peaks of tension. After the first victory, Collapse levels add difficulty on top (see [[#2.6.1 Meta-progression and Collection]]).

### 2.6.5 Rounds System

The waves are split into 5 zones of 10 waves (`WaveManager.WavesPerZone`), each one with its own enemy set, MiniBosses and a Boss on its last wave. Wave 51 is the final battle. When a Boss falls, the look of the next zone spreads over the map from there (`ZoneController`).

- **Zone 1 (waves 1–10): Goblins.** Minion, Sprint and Big are introduced. MiniBoss on waves 5 and 9. Boss Goblin on wave 10.
- **Zone 2 (waves 11–20): Skeletons.** Support enemies (Skeleton Mage) and the Black Knight appear. Wave 20: Necromancer with 4 MiniBosses.
- **Zone 3 (waves 21–30): Vampires.** Healers (Evil Eye) and the Progenitor appear. Wave 30: Fallen Angel.
- **Zone 4 (waves 31–40): The Cinder Forge.** Ember Imp, Ember Hound (can only be hurt in the Shadow Realm), Magma Brute and Iron Executioner. Wave 40: Forge Tyrant, who disables the turrets around him.
- **Zone 5 (waves 41–50): The Rift.** Rift Stalker, Void Medusa (can only be hurt in the Mortal Realm), Crystal Sentinel and Rift Herald. Wave 50: The Devourer, who cuts the range of the turrets around it.
- **Final battle (wave 51).** The Sundered King. At half health he splits in two, and each half can only be hurt in its own realm.

Numbers of zones 4, 5 and the final battle are a first proposal and need balance.

Detailed wave by wave breakdown (generated from `WaveList.asset`): [[Oleadas]].

**Wave types**

- **Introductory:** easy waves that present a new enemy; no more than 2 enemy types.
- **Complete:** difficult waves with many enemies, using different speeds to stack enemies.
- **Accelerating:** one or two enemy types appearing at a progressively faster pace.
- **Boss waves:** spike in enemy quantity, placed to protect the MiniBoss or Boss.

**Design considerations**

- Every enemy has an internal value calculated from its health, armor and speed. Every wave has an estimated value that must be reached to fulfill its difficulty requirement. This value is a design tool; it is not used in code.
- Density is hand-tuned.

**2.6.5.1 Progressive Tension Curve**

The difficulty curve rises steadily, with spikes on MiniBoss and Boss waves. Each zone opens with a short rest after the Boss and closes with its hardest wave. Base health per zone: 7,995, 104,300, 210,590, 316,650 and 470,600, and 83,960 in the final battle. Zones 4 and 5 have recipes of their own: zone 4 presses with hordes of Imps and Hounds, zone 5 with walls of Sentinels healed by Medusas. A test checks that every zone has more health and pays more essences than the one before (`ZoneAndTutorialTests`).

### 2.6.6 Replayability Systems

- The player is expected to lose at least once per zone, on boss waves. Every run gives XP, so losing still unlocks content and pushes the player to try new combinations.
- The Collection changes which tiles and turrets can appear, and synergies reward building path and turrets together.
- Elite and bounty enemies add variation inside each wave.
- Modifiers make every run different: 10 picks out of 37 possible modifiers, plus 4 legendary picks out of 8.
- Cursed reward zones and Collapse levels add optional risk.
- Path building and fog make the map different on every run.
- Reward zones reward exploration and risk.

### 2.6.7 Core Health and End of the Run

- The core has 10 health. Enemies take some when they arrive: Minion and Fast 1, Big 3, MiniBoss 5 and Boss 100.
- At 0 health the run is lost. Surviving wave 51 wins it.
- After each wave there is a 10 s countdown. The next wave does not start by itself: it waits for the Start wave button or for the next placement.

## 2.7 Goals

### 2.7.1 Purposeful Goal Structure

The goal structure provides direction and purpose at every stage, from the first wave to mastery of the game's mechanics, through interlinked goals that develop with each run.

### 2.7.2 Short-Term Goals: Immediate Survival

Survive the next wave: place turrets and tiles wisely, decide the right moment to switch modes and decide which reward zones are worth chasing.

### 2.7.3 Medium-Term Goals: Completing the Run

Survive all 51 waves and defeat the final boss. This demands planning: building efficient routes, leveling key turrets and tiles with duplicates, managing mode switches and choosing modifiers that combine well with the current build.

### 2.7.4 Long-Term Goals: Progression and Mastery

Level up both XP bars to unlock every tile, turret and modifier, and master the combinations and synergies that can beat all 51 waves, first on the base difficulty and then on the 10 Collapse levels.

### 2.7.5 Rewards Adaptation

Every decision, every mode switch, every tile and turret placement is part of a system that rewards both survival and experimentation.

### 2.7.6 Tutorial

A practice run of 19 steps: the map (core, camera, fog, shrines, lair, reward zones), building (bars, tiles, realms, turrets, synergies, copies) and a wave with a first modifier. Most steps end when the player does the action, and the core cannot fall. It starts by itself the first time, and from its button in the menu. What only shows up later is explained once, the first time it happens in a normal run (`FirstTimeTips`), and the player can turn those tips off.

# 3. UI/UX

## 3.1 HUD

- **Wave** — Position: Top-right; Description: Current wave, enemies and amounts of the next one, open lanes and the Start wave button
- **Time** — Position: Top-left; Description: Menu, pause, speed (x1, x2, x3), run clock and the button that opens the damage of each turret type in the zone
- **Selected turret / tile** — Position: Bottom-left; Description: Stats, level, copies toward next level, targeting (turrets) and "Remove" button. No upgrade button: upgrades are done with duplicates
- **Switch Modes** — Position: Bottom-middle; Description: Realm switch with its cooldown, with the core health around it; tile bar and Mortal Essence on the left, turret bar and Shadow Essence on the right. A full bar says Choose and opens its options when pressed
- **Modifier panel** — Position: Center (pause); Description: Every 5 waves, 3 modifier cards of the active mode. V hides it for a moment to look at the board
- **Boss** — Position: Top; Description: Name and health bar of the Boss
- **Active modifiers** — Position: Side; Description: Icons of the modifiers picked this run

### 3.1.1 Controls

- **WASD, arrows, or drag with the right or middle button**: move the camera
- **Mouse wheel**: zoom (Q and R do the same)
- **J**: switch realm
- **Left click**: choose, place, select
- **Right click (without dragging) or Escape**: cancel a turret placement and keep the choice
- **Shift + left click or middle click**: remove the turret under the cursor
- **Tab and Shift + Tab**: move between the exits when placing a tile. **Enter** confirms
- **E**: turn the tile before placing it
- **1 to 9**: pick a card, or select a turret type when no card is open
- **V**: hide the modifier panel to look at the board
- **Escape**: close the open panel, or pause

Keyboard and mouse only. The keys to move, zoom, switch realm, look at the board, turn and place a tile can be changed in Options. If a key is already in use, the two actions trade keys. Escape, the numbers, the arrows and the mouse are fixed.

### 3.1.2 Options and Accessibility

- The same panel opens from the menu and from the pause, with four tabs: General, Sound, Screen and Controls.
- Language: English or Spanish.
- Music and effects volume.
- Window mode (borderless, fullscreen or windowed), resolution and quality (Low, Medium or High).
- Keys, with a button to restore them.
- Reduce flashes: lowers the flash when the core is hit and removes the shake.
- Reset progress (only in the menu): asks first, then goes back to level 1 in both realms. The options stay.
- Effects are told apart by color and also by the shape of the tile (lava, ice, rails, poison).
- Pending for the release: text size.

## 3.2 Scenes

- **Main Menu**: A hub with three rooms: Progression (XP bars and upcoming unlocks), Play and Collection. Options and Exit in the corner
- **Collection**: Turn unlocked turrets and tiles on or off (at least 3 of each on)
- **Game Scene**: Main gameplay
- **Result Screen**: Win or loss message, time, waves, kills, essences, best turret and best tile, XP bars filling and new unlocks. There is no numeric score

# 4. Art

## 4.1 Concept Art

The concept art shapes the visual and thematic essence of the game: art style, character designs, environments and atmosphere, aligned with the dark fantasy aesthetic. Fog tiles and the yellow border of reward zones must read clearly at maximum zoom out.

### 4.1.1 Visual Identity

- Everything is made of voxels: enemies, turrets, tiles, core, fog and UI.
- **Mortal Realm**: green grass, stone and blue light. **Shadow Realm**: dry black ground with glowing trenches and crimson light.
- The logo and the key art use the same split: red for Shadow, blue for Realms.
- Yellow is only for rewards and red only for threats.
- Titles use Jersey 15 and the rest of the text uses Inter.
- The models are built in Enemy Studio (`Tools/EnemyStudio`) and exported to Unity as GLB. Workflow and asset paths: [[Dirección de arte]].

## 4.2 Audio

- Music: ambient music per mode.
- Sound effects: arrow, fire, lightning, UI clicks. Pending: modifier pick, reward zone reached, fog reveal.

# 5. Technical & Production

## 5.1 Milestones

- **Concept Game** — Description: Final approval of game concept and pitch; Date: August 7; Dependencies: Pitch, research
- **Documentation** — Description: Development of the documentation; Date: August 21; Dependencies: High Concept, GDD
- **Prototype** — Description: Playable prototype; Date: August 21; Dependencies: Prototype testing
- **Alpha Release** — Description: First internal version with core gameplay; Date: September 18; Dependencies: Prototype feedback, assets
- **Feedback Check** — Description: Gameplay adjustments; Date: September 25; Dependencies: Alpha feedback
- **Art Assets Locked** — Description: All art assets finalized; Date: November 27; Dependencies: Art assets
- **Sound Design Complete** — Description: All music and SFX finalized; Date: November 27; Dependencies: Sounds and effects
- **Beta Release** — Description: Public release for broader testing; Date: November 27; Dependencies: All previous milestones
- **Release** — Description: Final release on Steam; Date: No date yet, see the [[Roadmap]]; Dependencies: Steamworks account, full runs, balance, store page and Steam reviews

## 5.2 Testing & QA

Our QA methodology was aimed at polishing bugs and gameplay inconsistencies as we released more builds:

- Play the whole game from beginning to end looking for bugs and inconsistencies: broken enemy spawns, unintended difficulty, path generation, turret malfunction, etc.
- Document bugs in Trello, explaining the steps to reproduce them.
- Note inconsistencies such as waves differing from the planning or turret damage scaling differently than proposed.
- Fix the inconsistencies (the game data is easy to edit without coding) and merge the changes into the main branch.

Two people outside the project tested the whole game:

- Tester "A": PC gamer for five years, does not play strategy or tower defense games.
- Tester "B": console and mobile gamer who has played some tower defense games.

Questions asked: 1) What did you dislike? 2) Would you play it again? 3) Is there anything you would like us to change?

Answers from "A" (paraphrased): 1) Some slow enemies made the waves much longer. 2) No, it's not a genre I enjoy. 3) Maybe make it more "spectacular".

Answers from "B" (paraphrased): 1) Some enemies are not balanced. 2) Yes, at least until I win it once. 3) I would like more turret variety.

Takeaways (testing was done late in development):

- The testers were not really the target demographic.
- The Big enemy was too slow: even when spawning first, it was the last to die. Its speed was increased and its armor slightly reduced.
- We would like to add more turrets to the game.

## 5.3 Technical Specifications

- Engine: Unity 6000.3 with URP. Language: C#.
- Main packages: Cinemachine, Input System, Visual Effect Graph, TextMeshPro and glTFast.
- Platform: Windows 64-bit. Reference resolution: 1920x1080.
- Scenes in the build: Menu, GameScene and ResultScene.
- Reference performance: 90 FPS in the Editor at 1080p on wave 28, with 45 tiles and 50 turrets.
- Save: `PlayerPrefs`. It has to move to a file before the Steam build so Steam Cloud can sync it.
- System requirements: to be measured with a build.

## 5.4 Release Requirements

- Steamworks account, content survey (with the use of AI tools) and system requirements.
- Store page public as Coming Soon for at least two weeks.
- Trailer with gameplay, 5 or more gameplay screenshots and the capsule set.
- Page and build approved by Valve.
- Credits with the licenses of music, models and fonts.

Dates, order and risks in the [[Roadmap]].

# 6. Changelog

- **2026-11-06**: This GDD becomes the official one; content ported from GDD Beta (2 modes: tiles / turrets).
- **2026-11-06**: Gold, corruption and core level removed. Essences are the only resource.
- **2026-11-06**: No level cap for turrets or tiles.
- **2026-11-06**: Tiles level up with duplicates, same logic and copies per level as turrets. A duplicate must have the same shape and effect.
- **2026-11-06**: Essences are earned per kill (by mode) instead of by switching modes.
- **2026-11-06**: Modifiers every 3 waves: 15 per mode, combinable.
- **2026-11-06**: Fog tiles, mouse wheel zoom and reward zones with yellow border.
- **2026-11-07**: Permanent upgrades removed. Meta-progression is one XP bar per mode; essences are the XP.
- **2026-11-07**: Loadout: 3–5 turrets and 3–5 tiles chosen before each run.
- **2026-11-07**: 8 new turrets: Mortar, Ballista, Rift Cannon, War Banner, Purifier, Guillotine, Reaper, Warden.
- **2026-11-07**: New tiles: Fork, Dead End, Serpent, Plaza, Hybrid, World-locked, Exposure, Anti-heal.
- **2026-11-07**: Turret–tile synergies, elite enemies, bounty enemy and 6 legendary modifiers.
- **2026-11-09**: XP curve updated to the values in the project (baseXp 20, exponent 2). Wave by wave breakdown added ([[Oleadas]]). O09 Power Grid text matches the asset (+30% energy). Links to the entity sheets in `Juego/`.
- **2026-11-16 (MD 15 A)**: Balance data: Sniper fire rate 0.4; Goblin Sprint speed 2; slower MiniBosses; Bosses with 2.5x–3x health; Vampire heals when a nearby enemy dies; Guillotine does a quarter of its percent against Bosses. Level curve `1 + 0.35 × log2(level)`. Basic tiles do not level up. No base defense; Armored elites take 30% less damage. Zoom by height and fog radius 6.
- **2026-11-16 (MD 15 B)**: 30 waves in 3 zones of 10 (old list kept as `WaveList_45`). Modifiers every 5 waves (5 picks), legendary after waves 10 and 20. Modifier pool filled from the other realm when short, and filtered by the loadout.
- **2026-11-16 (MD 15 C)**: Essences charge the build bar of their realm. Open lanes make the bars fill faster. Reward zones give Free copy, Bar surge or Extra pick; cursed zones with an elite pack.
- **2026-11-16 (MD 15 D)**: Warden, Reaper, Straight DPS (Normal-locked), Straight Slow (Other-locked) and Straight Exposure out of the release. Purifier synergy with Anti-heal, Rift Cannon with any effect. 10 levels per XP bar and one-time milestone XP.
- **2026-11-16 (MD 15 E)**: Collapse difficulty levels 0–10 after the first victory. Replaces starting from a zone and the numeric score.
- **2026-11-16 (MD 15 F)**: Realms are called Mortal Realm and Shadow Realm; essences Mortal Essence and Shadow Essence. Fixed effect palette. Wave preview marks the realm where each enemy is vulnerable. Screen ripple on realm switch.
- **2026-12-23**: The loadout becomes the Collection: everything unlocked can appear and pieces can be turned off. 7 modifiers that change the odds of the choices (N16–N18, O16–O18, LO4). Turret modifiers need that turret on the board.
- **2026-12-24**: Plaza removed. New tiles Fork Y, Ring, Fork Fire-Ice and Graft; new modifiers N19 and LN4. Enemies that cannot be damaged show a ghost and a sign.
- **2026-12-24**: Synergy bonus grows with the size of the effect zone. Element clashes (Steam, Chain, Burst, Cut). Preview of synergies before placing a tile. Joined effect tiles and turrets dressed by their synergy.
- **2026-12-24**: This document reviewed against the project: 30 waves, modifiers every 5 waves (37 plus 8 legendary), Collection, build bars that start empty and are opened by hand, current HUD and result screen.
- **2026-12-25**: One Feature Design Document per mechanic ([[Features]]). Added controls, options and accessibility, core health and end of the run, visual identity, technical specifications and release requirements. The release no longer has a fixed date: it follows the [[Roadmap]].
- **2026-12-25**: Zones 4 and 5, final battle on wave 51, shrines and boss lair, a look per zone, and a new tutorial with first time tips. The release ships with the 51 waves.
- **2026-12-25**: Every change of zone brings down the unused shrines and lair, each with its own collapse, and new ones appear near the open ends of the road.
- **2026-12-25**: Spanish added. Options panel with language, window mode, resolution, quality and keys. Tile cards no longer show the number of path cells.
- **2026-12-29**: Zones 4 and 5 rebalanced: recipes of their own, no drop after wave 30, and more essences than zone 3 (Magma Brute 4, Crystal Sentinel 6, Iron Executioner and Rift Herald 20).
- **2026-12-29**: Removing a turret with Shift + click or the middle button asks for a second click. Bar speed modifiers also count for the bar of the other realm. Waves 14 and 23 are no longer much easier than the ones around them.
- **2026-12-29**: Killed enemies fall apart according to the attack that killed them. Reset progress in the options.
- **2026-12-29**: XP curve exponent from 2 to 2.5. Level 10 takes 15,040 XP instead of 5,700: about four wins instead of one.
- **2026-12-29**: From the first external test: both bars start full, the camera moves by dragging with the mouse, and the Collection says what each turret does.
- **2026-12-29**: Tiles can be turned before placing them (E).
- **2026-12-29**: Harder from wave 11: zone 2 enemies have 50% to 80% more health, waves 11, 14 to 16, 18 and 19 bring more Skeleton Mages, wave 12 loses six of them, and health in waves 21, 24 and 25 is evened out.
- **2026-12-29**: From 20 turrets on, each one placed slows the turret bar down.
