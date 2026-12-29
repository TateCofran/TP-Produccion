---
title: Dirección de arte
tags: [shadow-realms, diseño, arte]
actualizado: 2026-12-29
---

# Dirección de arte

El estilo final de Shadow Realms es **voxel**. Enemigos, torretas, tiles, núcleo, santuarios, decorado, niebla, efectos y UI siguen el mismo lenguaje. La identidad visual oficial está en [[GDD#4.1.1 Visual Identity]].

## Reglas visuales

- **Mortal Realm:** pasto verde, piedra y luz azul.
- **Shadow Realm:** suelo negro y seco, zanjas que brillan y luz carmesí.
- El amarillo es solo para recompensas y el rojo solo para amenazas.
- La niebla y el borde de las zonas de recompensa se tienen que leer con el zoom más lejano.
- Títulos en Jersey 15 y el resto de los textos en Inter.

## Cómo se hace un asset

1. Se modela y anima por código en Enemy Studio (`Tools/EnemyStudio`), y se revisa ahí con la vista de juego.
2. Se exporta a `Assets/Models/` como `.glb`. Las rutas por tipo están en `Tools/EnemyStudio/README.md`.
3. Se instala en Unity con los menús `Shadow Realms > Voxel`.
4. Se revisa en Play Mode.

## Dónde está cada cosa

- **Modelos:** `Assets/Models/` (Enemies, Turrets, Tiles, Impacts, Abilities, Shrines, Props, Hub).
- **Animaciones:** `Assets/Animations/Voxel/`.
- **Shaders:** `Assets/Shader/Voxel/`.
- **Materiales:** `Assets/Materials/Voxel/`.
- **Efectos:** `Assets/Prefabs/VFX/`.

## Valores que se copian a mano

Si cambian en Enemy Studio, hay que cambiarlos también en Unity:

- **Sinergias:** `SynergyModels.cs`.
- **Muertes:** `DeathLook.cs`.
- **Reglas del terreno:** `VoxelTerrain.hlsl`.
