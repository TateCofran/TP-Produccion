---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity"
fecha: 2026-12-22
probado_en_play_mode: "Parcial"
commit: ""
---

# Niebla nueva en Enemy Studio

Parte del [[Backlog]]. Relacionado: [[MD06 Zonas de recompensa]].

## Notas

- Enemy Studio tiene una niebla voxel animada alrededor del tablero de la Simulación, color bruma en Mortal Realm y malva en Shadow Realm.
- Zona con recompensa: la niebla se hunde y gira en dorado alrededor del ícono del premio. Zona maldita: se eriza en rojo.
- Tile nuevo: el hueco se abre desde el centro, empuja los cubos hacia afuera y manda una onda por la niebla vecina.
- Si el tile cae sobre una zona, el premio se cobra en ese momento.

## En Unity

- `FogVoxelRenderer` dibuja la niebla. `FogOfWarSystem` sigue decidiendo qué celdas la tienen y `RewardZone` ya no dibuja nada.
- Shaders en `Assets/Shader/Voxel/` y materiales en `Assets/Materials/Voxel/Fog/`.
- La niebla baja donde se apunta un tile, para ver qué queda debajo.
- Las tonalidades cambian desde el núcleo hacia afuera al cambiar de mundo.
- Se reinstala con `Shadow Realms > Voxel > Instalar niebla voxel`.

## Falta

- Jugar una partida: confirmar el cobro de una zona colocando un tile encima y que la altura no moleste.
