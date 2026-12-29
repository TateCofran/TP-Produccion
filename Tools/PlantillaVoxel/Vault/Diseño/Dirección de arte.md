---
title: Dirección de arte
tags: [{{SLUG}}, diseño, arte]
actualizado: {{FECHA}}
---

# Dirección de arte

El estilo de {{PROYECTO}} es **voxel**: personajes, objetos, escenario, efectos y UI usan el mismo lenguaje.

## Reglas del estilo

- Un voxel mide 5 cm (`V = 0.05`). Si una pieza necesita otro tamaño, se usa la mitad o el doble.
- Los modelos se dibujan en voxels normales. El Studio duplica la resolución, bisela las esquinas y hornea sombras, filos y grano en la paleta.
- Cada color de la paleta dice de qué está hecho: `stone`, `wood`, `metal`, `cloth`, `leather`, `skin`, `bone`, `fur`, `glow` o `-` (liso).
- Los personajes miran hacia +Z, con los pies en y = 0.
- Lo que brilla (ojos, fuego, cristales) va en un material de luz aparte.
- Paletas cortas: entre 6 y 13 colores por modelo.

## Colores con significado

Completar antes de modelar. Un color con significado no se usa para otra cosa.

- **Recompensas:**
- **Amenazas:**
- **Jugador o aliados:**
- **Escenario:**

## Tipografía

- **Títulos:** Jersey 15.
- **Textos:** Inter.

## Cómo se hace un asset

1. Se modela y anima por código en Voxel Studio (`Tools/VoxelStudio`).
2. Se revisa ahí con la vista *Juego*, que es la que más se parece a la cámara del juego.
3. *Guardar en Unity* lo exporta a `Assets/Models/<Categoría>/` como `.glb`.
4. En Unity, el menú `Voxel Pipeline > Instalar modelos` arma clips, animador y prefab.
5. Se revisa en Play Mode.

## Dónde está cada cosa

- **Código de los modelos:** `Tools/VoxelStudio/src/models/`.
- **Modelos exportados:** `Assets/Models/`. No se editan a mano.
- **Animaciones y animadores:** `Assets/Animations/Voxel/`. Se generan de nuevo en cada instalación.
- **Prefabs:** `Assets/Prefabs/Voxel/`. Acá sí se agregan scripts, colliders y lo que haga falta.
