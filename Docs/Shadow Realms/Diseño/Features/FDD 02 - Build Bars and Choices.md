---
title: FDD 02 - Build Bars and Choices
tags: [shadow-realms, fdd, diseño]
estado: "Implemented, needs a full run"
actualizado: 2026-12-25
---

# FDD 02 - Build Bars and Choices

Part of [[Features]]. Parent document: [[GDD]] (sections 2.1.1, 2.4 and 2.5).

## Purpose

Set the building pace and turn every build into a choice between options. Two bars replace gold: time and kills give the right to choose, not a price list.

## Player experience

The player always has something about to be ready. A full bar waits for them, so choosing is never an interruption.

## Rules

- There is one bar per realm: tiles (Mortal) and turrets (Shadow). Both start empty.
- The bar of the active realm fills at full speed and the other one at a quarter of it.
- A full bar stops filling and waits. It opens only when the player presses it.
- An opened bar shows 3 options drawn from the collection. The player takes one and places it.
- Cancelling a placement goes back to the options without losing the choice.
- Placing the piece empties the bar.
- Open lanes beyond the first make both bars fill faster.
- Essences also charge the bar of their realm. What does not fit is stored and applied when the bar empties.

## Parameters

- Fill speed: 10% per second, so 10 s for a bar (`speedPerSecond`).
- Inactive realm: x0.25 (`passiveMultiplier`).
- Lane bonus: +10% per open lane beyond the first (`laneBonus`).
- Essence charge: 0.4% of a bar per essence (`chargePerEssence`), with up to one full bar stored (`maxBankedCharge`).
- Options: 3. N02 Wide Choice and O02 Armory show 4. N14 Narrow Path shows 1 less tile.
- N01 Fast Builder and O01 Fast Forge: +20% speed. N14: +35% tile bar speed.
- Energy Turrets add their energy to the bar of the active realm.

> [!note] Source
> Values checked against the scripts and entity sheets on 2026-12-25. Prefabs and ScriptableObjects can override script defaults; the asset always wins.

## Feedback and UI

- Both bars sit at the bottom next to the realm switch. A full bar says Choose.
- Cards arrive on a conveyor. Keys 1 to 9 pick a card.
- The extra card of N02 and O02 has the Extra option tag. Cards favored by a modifier have the x3 tag.
- The HUD shows Lanes: N (+X% build speed).

## Interactions with other features

- [[FDD 01 - Realm Switching]] and [[FDD 11 - Essences]] decide the filling speed.
- [[FDD 15 - Meta-progression and Collection]] defines what can be offered.
- [[FDD 10 - Run Modifiers]] changes the number of options and their odds.

## Edge cases

- Only one modal panel opens at a time. The others wait in `ModalPanelQueue`.
- A tile and its mirrored version count as one piece in the draw.
- With no valid position for a tile, that tile must not be offered.
- Placing a turret reports twice: the second report must not erase the stored charge.

## Implementation

`ShiftingWorldMechanic` fills the bars and opens the choice (`TryOpenChoice`). `EssenceBarCharger` adds and stores essence charge. `OfferDraw` draws weighted options. `ShiftingWorldUI`, `TileOptionButton` and `TurretOptionButton` show them.

## Acceptance criteria

- From an empty bar, with one lane and no kills, the active bar is full in 10 s of game time.
- A full bar never opens by itself.
- Cancelling a placement keeps the same options.
- Charge received while a panel is open is applied after it closes.

## Open points

- The lane bonus and the 0.4 charge were never tuned in a full run. More forks since 2026-12-24 also mean faster bars.
