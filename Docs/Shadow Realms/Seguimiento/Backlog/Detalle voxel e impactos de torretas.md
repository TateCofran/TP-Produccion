---
tags: [shadow-realms, backlog]
estado: "Falta en el Editor"
fecha: 2026-12-22
probado_en_play_mode: "Sí, automático"
commit: ""
---

# Detalle voxel e impactos de torretas

Parte del [[Backlog]].

## Notas

- Se reexportaron desde Enemy Studio los 15 enemigos, las 13 torretas y los 19 tiles con más detalle. Los nombres internos no cambiaron, así que los prefabs siguen siendo los mismos.
- Se exportaron por primera vez los 23 impactos: modelos en `Assets/Models/Impacts` y prefabs en `Assets/Prefabs/VFX/VoxelImpacts`.
- `TurretImpactVfx` está en las 13 torretas y guarda sus impactos: golpe, golpe fuerte, golpe máximo y efecto sostenido.
- Golpe fuerte: disparo doble de Sniper, corte de Guillotine a jefes, baja de Reaper, escudo roto por Purifier y Rift Cannon a media carga. Golpe máximo: Rift Cannon cargado.
- War Banner y Warden emiten su pulso cuando alcanzan a una torreta nueva o cambia su radio. Energy lo emite cada 2,5 segundos.
- Tesla ya no muestra la bola azul vieja junto al rayo voxel.
- Mortar marca y explota sobre el camino. Antes usaba la altura del centro de la celda, medio metro más abajo.
- El anillo fijo de War Banner y Warden (`AuraVisual`) se dibuja sobre el piso. Antes quedaba medio metro más abajo, tapado.
- Para volver a exportar: guardar desde Enemy Studio y usar en Unity `Shadow Realms > Voxel > Actualizar clips e impactos (sin rearmar prefabs)`.
- Prueba automática en GameScene: oleada 5 con las 13 torretas y pruebas aparte por torreta. Se vieron los 23 impactos. Los 14 tests de EditMode pasan.

## Falta implementar

- Jugar una partida y revisar tamaños, legibilidad con muchas torretas y FPS.
- Las 20 habilidades de enemigos ya están en Unity: [[Habilidades voxel de enemigos]].
