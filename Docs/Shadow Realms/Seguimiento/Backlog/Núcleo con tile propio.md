---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity y Enemy Studio"
fecha: 2026-12-23
probado_en_play_mode: "Sí, falta una partida completa"
commit: ""
---

# Núcleo con tile propio

Parte del [[Backlog]]. Se ve sobre el [[Terreno de los reinos]].

## Qué cambió

- **Tamaño:** el núcleo pasa de una celda a un tile de 5x5, detrás del final del camino. No se puede construir ahí.
- **Diseño:** gradas, escalones, garras doradas, columnas, faroles, jardineras de cristal y una avenida que lo une al camino.
- **Tubos:** un tanque por reino, con diez niveles que siguen la barra de Tiles (azul) y la de Turrets (rojo). Un caño de cobre lleva la carga al pedestal del cristal.
- **Daño:** ya no hay grietas pintadas. El cristal se separa en bloques y pierde un trozo por golpe hasta dejar el corazón a la vista. Las cuatro columnas se quiebran de a una.
- **Cámara inicial:** empieza más atrás, para que el núcleo no quede tapado por la UI.

## Afecta el balance

- Los enemigos caminan unas 2,5 celdas más: antes golpeaban al tocar el borde del núcleo viejo y ahora llegan a los escalones.
- El lugar del núcleo queda ocupado: una salida que apunte ahí se cierra o pasa a ser un punto de aparición.

## Técnico

- Modelo: `coreVoxel.js` en Enemy Studio, exportado a `TileCore.glb`. El clip *Damage* muestra ahí cómo se rompe.
- `CoreVisual` mueve los trozos, las columnas y los tanques en Unity.
- El objeto *Core* sigue en la última celda del camino. Solo se corrieron el modelo y su caja de contacto.
- Menú: *Shadow Realms > Voxel > Instalar núcleo*.
- Tests: `RealmTerrainTests`.

## Pendiente

- Verlo en una partida completa.
- Hecho (2026-12-24): se sacó `WorldProgressMaterialFiller`, que llenaba los tubos viejos.
