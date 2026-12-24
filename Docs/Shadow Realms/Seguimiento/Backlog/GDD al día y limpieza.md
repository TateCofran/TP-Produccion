---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-12-24
probado_en_play_mode: "No"
commit: "e6d2e74"
---

# GDD al día y limpieza

Parte del [[Backlog]].

## GDD

- 30 oleadas en vez de 45 y modificadores cada 5 oleadas en vez de 3.
- 19 modificadores Mortal, 18 Shadow y 8 legendarios.
- La Collection reemplaza al loadout de 3 a 5 piezas.
- Las barras empiezan vacías y se abren a mano. El reino inactivo carga a un cuarto de la velocidad.
- Daño por segundo de los tiles, HUD, menú y pantalla de resultados como están en el proyecto.

## Limpieza

- Se sacó `WorldProgressMaterialFiller` del proyecto y de GameScene. Ya estaba apagado.
- Se sacaron cinco colores sin uso de `TileIconPalette`.
- `M_FillRed 1` queda: lo usa la torreta Energy.
