---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity"
fecha: 2026-12-23
probado_en_play_mode: "Sí, falta una partida completa"
commit: ""
---

# Niebla infinita, radio, barras y números de daño

Parte del [[Backlog]].

## Qué cambió

- **Niebla:** cubre todo lo que ve la cámara, a cualquier zoom y al desplazarse. Las celdas que cuentan para el juego (recompensas, revelado) son las mismas.
- **Radio de las torretas:** círculo pixelado en el piso, con el color del reino de la torreta (dorado si es neutral). Verde o rojo al colocar. También lo usan los auras de War Banner y Warden.
- **Barra de vida:** pixel art, con bloques. Lo perdido queda claro un momento y después se vacía. Destello y sacudida según el golpe, parpadeo con poca vida, cierre al morir. Marco propio para élites y mini jefes, parte celeste para el escudo.
- **Números de daño:** fuente del juego con contorno. Crema para torretas, naranja para el camino, dorado y más grande para golpes fuertes (más del 40% de la vida). "Blocked" cuando un escudo anula el golpe. Desde mil se abrevian (1.2k).
- El texto de los élites va sobre la barra, en una línea.

## Técnico

- `FogVoxelRenderer.CollectCells` elige las celdas a la vista; las lejanas usan la mitad de columnas.
- `RangeDisc`, `EnemyHealthBar` y `HealthBarBillboarder` (una sola llamada de dibujo para las barras, sin Canvas por enemigo).
- Materiales en `FeedbackSettings`. Se rearman con *Shadow Realms > Voxel > Instalar radio, barras de vida y números de daño*.
