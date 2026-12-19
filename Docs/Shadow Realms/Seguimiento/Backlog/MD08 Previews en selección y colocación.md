---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-06
probado_en_play_mode: "Parcial"
commit: "6bea087"
---

# MD08 Previews en selección y colocación

Parte del [[Backlog]]. Especificación: [[08_previews_seleccion]].

## Notas

Play Mode: el panel de tiles muestra los íconos de los layouts con colores por efecto, nombre chico y 'Lv X'. El panel de torretas muestra los 5 íconos generados y el tooltip con daño, rango, cadencia y afinidad. El fantasma del tile coincide con el tile real en las 25 celdas (posición y rotación), no tiene colliders ni CellSlot ni PathCellEffect, está en la layer Ghost y se oculta al confirmar. La torreta queda exactamente donde estaba el fantasma (error 0). Cancelar no suma duplicado y vuelve a abrir el panel; colocar suma 1 y cierra el panel en el acto. Diferencia con el MD: el fantasma de torreta va en TurretPlacer, porque es el que coloca torretas en la escena (placeWithUI = false); también funciona en el camino de ShiftingWorldUI. Corrección de paso: cancelar con TurretPlacer antes dejaba el panel cerrado y la elección trabada; ahora lo vuelve a abrir.

## Por qué no se hizo

No se probó con el mouse real el tinte verde/rojo, el hover de las salidas, Tab/Enter, el aviso 'Reward!' ni el '+N' de N11. Se probaron por código.

## Falta implementar

En el Editor: revisar el layout de los botones (armé un preview de 64 px arriba, el nombre chico debajo y el badge en la esquina; el MD sugiere 96-128 px) y revisar los 5 íconos en Assets/Sprites/TurretIcons. Probar a mano el hover y el teclado. Investigar 2 avisos 'The referenced script (Unknown) on this Behaviour is missing!' que salen al cargar GameScene en Play; no hay scripts faltantes en escenas, prefabs ni controllers.
