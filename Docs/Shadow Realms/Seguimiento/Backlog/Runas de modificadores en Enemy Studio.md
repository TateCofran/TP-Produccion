---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity y Enemy Studio"
fecha: 2026-12-23
probado_en_play_mode: "Parcial"
commit: ""
---

# Runas de modificadores en Enemy Studio

Parte del [[Backlog]]. Sigue a [[UI voxel en Enemy Studio]]. Referencia: la pantalla "Select a Perk" de Hextalia.

## Qué cambió

- El número va primero y grande; debajo, qué mejora. Los 33 modificadores tienen su texto corto en `MODIFIER_HERO` (`gameData.js`).
- El costo va en naranja (Blood Price, Horde Bounty, Narrow Path).
- La carta muestra qué torretas o tiles del jugador mejoran, y el total si ya tiene una runa del mismo efecto.
- Las runas bajan colgadas de cadenas. Al elegir, la runa vuela a su lugar en la máquina.
- Botón "See the board" (V): esconde las cartas sin despausar.
- El detalle de cada runa activa usa el mismo formato.

## Falta

- Decidir si se puede volver a tirar la elección, como en Hextalia. Es una regla nueva.

## 2026-12-23

- Si se cambia la UI: **Shadow Realms > Voxel > Rearmar solo la UI (sin íconos)** rehace la carta, el panel y los textos vacíos.
- Los números salen de los `entries` de cada `ModifierSO`. N09, N13 y O10 no están en el Studio: sus textos se escribieron con los valores de Unity.
- También entran las flechas de afinidad sobre las torretas y la opción "Reduce flashes" (Options > Screen). Para que aparezca en el menú: **Shadow Realms > Voxel > Rearmar solo la UI del menú**.
- Escenas armadas, 46 tests EditMode en verde y probado en Play a 1920x1080: cartas, legendarias, ver el tablero, flechas y "Reduce flashes".
- Corregido al probar: detalle de la runa superpuesto, flechas muy altas y botón del tablero sobre el núcleo.
- Falta: teclas V y Esc, íconos en el preview del tile y una partida entera.
