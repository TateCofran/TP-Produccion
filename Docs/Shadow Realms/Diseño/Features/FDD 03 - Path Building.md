---
title: FDD 03 - Path Building
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 03 - Path Building

Part of [[Features]]. Parent document: [[GDD]] (section 2.5).

## Purpose

Let the player design the road the enemies walk. It is the main hook of the game and the first thing a new player should do.

## Player experience

Every tile is a trade: longer road, better coverage, a reward to reach or a new lane that brings enemies from another side in exchange for faster building.

## Rules

- Tiles are 5x5 cells with a fixed layout of road and grass. They attach to an open exit of the road.
- Enemies enter through the open exits and walk to the core.
- Turrets stand on the grass cells of the placed tiles.
- A tile with several exits opens lanes. The enemies of a wave are split between lanes, not multiplied.
- Dead End closes a lane and gives 15 essences. It cannot close the last open exit.
- Graft goes on top of a placed tile and opens an exit on one of its sides. It needs free grass, no turret in the way and room for a whole tile behind.
- A placed tile replaces the fog under it.

## Parameters

- Shapes in the release: Straight, Curve, T, Cross, Fork T, Fork Y, Ring, Fork Fire-Ice, Serpent, Dead End and Graft.
- 26 tiles in the release, counting shape and effect.
- Road cells: 5 on a Straight tile, 3 on a Dead End, 2 on a Graft.
- The core takes a 5x5 tile at the end of the road. Nothing can be built there.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- The ghost of the tile shows on the chosen exit before placing it.
- Tab and Shift+Tab move between exits, Enter confirms.
- The preview shows the effect zone it would form, the turrets that win or lose their bonus and the clashes that appear.
- Placed tiles fall and bounce, with dust.
- Spawn points warn before the enemies come out.

## Interactions with other features

- [[FDD 04 - Tile Effects]] and [[FDD 07 - Synergies and Element Clashes]]: where the road goes decides what turrets gain.
- [[FDD 08 - Fog of War and Camera]] and [[FDD 09 - Reward and Cursed Zones]]: the road is the exploration tool.
- [[FDD 02 - Build Bars and Choices]]: more lanes, faster bars.

## Edge cases

- An exit that points at the core or at another tile closes or becomes a spawn point.
- The options offered must always include a possible placement.
- A reward zone can never make the road impossible.
- A Graft cannot be placed on the first tile, the door of the core.

## Implementation

`GridGenerator` (with `GridGenerator.Graft`) owns the board and raises `OnTilePlaced`. `TileLayout` holds each shape. `Candidates` and `Placements` find valid positions. `TileGhostPreview` draws the ghost.

## Acceptance criteria

- Every offered tile can be placed on at least one exit.
- After any placement, every open exit has a route to the core.
- The number of enemies of a wave is the same with 1 lane and with 4.
- A Dead End is not offered or not placeable when only one exit is open.

## Open points

- The +N cells label always says +5 with the current layouts. Decide between keeping it, showing the road cells or removing it.
