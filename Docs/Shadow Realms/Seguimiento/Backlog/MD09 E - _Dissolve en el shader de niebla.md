---
tags: [shadow-realms, backlog]
estado: "Falta en el Editor"
fecha: 2026-11-06
probado_en_play_mode: "Sí"
commit: "7bbdbdb"
---

# MD09 E - _Dissolve en el shader de niebla

Parte del [[Backlog]]. Especificación: [[09_game_feel_y_pulido]].

## Notas

Clouds.shadergraph no tiene _Dissolve. FogOfWarSystem lo usa si existe; si no, hace una animación de encogido desde el lado más cercano con ruido (0.4 s).

## Por qué no se hizo

Editar el Shader Graph a mano es frágil.

## Falta implementar

Agregar _Dissolve y _DissolveDirection con Alpha Clipping en Clouds.shadergraph (pasos en el checklist del reporte).
