---
title: FDD 08 - Fog of War and Camera
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 08 - Fog of War and Camera

Part of [[Features]]. Parent document: [[GDD]] (sections 2.5.1 and 2.5.4).

## Purpose

Make the road an exploration tool and hide rewards that are worth a detour.

## Player experience

Zooming out shows glowing borders in the dark. The player decides if the road can afford to go there.

## Rules

- Everything outside the road is covered by fog.
- A placed tile replaces the fog under it and reveals the area.
- Fog only hides. It never blocks a placement.
- Zone borders are visible only when the camera is far enough, or always with N12 Pathfinder.
- The camera moves on the board and zooms along its view axis.

## Parameters

- Fog radius for gameplay: 6 tiles around the start. The drawing covers everything the camera sees.
- Zoom: height from 10 to 32, raised automatically so the whole fog grid fits. Field of view 60.
- Zones visible from 60% of the zoom range (`visibleZoomThreshold`).
- LN2 Cartographer reveals 2 tiles around the whole road.
- N11 Fog Harvest: 1 Mortal Essence per revealed cell.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- The fog is made of voxel columns with its own look in each realm.
- Revealed cells dissolve from the new tile outward.

## Interactions with other features

- [[FDD 09 - Reward and Cursed Zones]] hides its zones here.
- [[FDD 03 - Path Building]] is the only way to reveal, together with LN2.

## Edge cases

- Zones appear only in cells that are still covered.
- Camera panning is faster the higher the camera is.
- The wheel does nothing over the UI, except while peeking at the board from the modifier panel.

## Implementation

`FogOfWarSystem` keeps the cells and events. `FogVoxelRenderer` draws only what is in view. `CameraController` handles pan and zoom.

## Acceptance criteria

- No fog cell remains under a placed tile.
- No edge of the fog is visible at any zoom or position.
- Zone borders appear and disappear at the same zoom value.

## Open points

- Final maximum height is still an open decision: automatic fit asks for about 48 with field of view 60.
- Limit how far the camera can go from the board.
