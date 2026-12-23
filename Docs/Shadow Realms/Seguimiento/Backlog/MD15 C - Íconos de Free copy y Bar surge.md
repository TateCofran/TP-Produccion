---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-16
probado_en_play_mode: "No"
commit: "1fa6c22"
---

# MD15 C - Íconos de Free copy y Bar surge

Parte del [[Backlog]]. Especificación: [[15_balance_ritmo_y_recorte]] (C3).

## Notas

La `RewardTable` ahora usa dos tipos nuevos de `RewardType`: `FreeCopy` y `BarSurge`. Las zonas muestran el ícono de `RewardZoneSystem.icons` según el tipo; sin ícono, la zona se ve solo con el borde.

## Por qué no se hizo

Los sprites se asignan en el Editor.

## Falta implementar

GameScene → `RewardZones` → `RewardZoneSystem.icons`: agregar una entrada para `FreeCopy` y otra para `BarSurge` con su sprite.

## 2026-12-23

`GameUiInstaller` asigna los íconos de `FreeCopy`, `BarSurge` y `ExtraModifierPick`. Ya asignados en la escena. Falta ver el tamaño en el preview del tile.
