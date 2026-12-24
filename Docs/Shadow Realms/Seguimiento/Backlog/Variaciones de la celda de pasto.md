---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity y Enemy Studio"
fecha: 2026-12-23
probado_en_play_mode: "Sí, falta una partida completa"
commit: ""
---

# Variaciones de la celda de pasto

Parte del [[Backlog]].

## Qué cambió

- Seis variaciones además de la lisa: flores, piedras, tierra, pasto alto, hongos y trébol.
- Todas tienen el mismo borde que la celda original (altura, color y briznas): empalman entre sí y con los caminos, aunque estén giradas.
- El 60% de las celdas queda liso. Dos celdas vecinas nunca repiten variación.
- Al poner una torreta, su celda pasa a pasto liso para que nada atraviese la base. Si se quita, vuelve el adorno.
- Es solo visual: no cambia dónde se puede construir ni las probabilidades.

## Técnico

- Se dibujan en Enemy Studio (`buildGrassCell`, en `tilesVoxel.js`) y se exportan como `CellGrass_*.glb`.
- `GrassCellVariant`, en `CellPrefab`, elige según la posición. *Plain Share* regula cuántas quedan lisas.
- Para sumar otra: exportar un `CellGrass_*.glb` y usar *Shadow Realms > Voxel > Instalar variaciones de pasto*. `GrassVariantTests` avisa si el borde no coincide.
