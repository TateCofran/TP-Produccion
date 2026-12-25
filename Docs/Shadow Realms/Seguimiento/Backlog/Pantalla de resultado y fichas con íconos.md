---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-12-25
probado_en_play_mode: "Parcial"
commit: "1249aed"
---

# Pantalla de resultado y fichas con íconos

Parte del [[Backlog]].

## Qué cambió

- **Runas de carta extra (Wide Choice y Armory):** la cuenta estaba bien, pero con 3 tiles o 3 torretas en la colección no hay una cuarta pieza para mostrar. Ahora solo se ofrecen si hay más piezas que cartas. Lo mismo para Reroll (`OfferDraw.IsUseful`).
- **Textos:** "+1 Tile card to choose from" y "+1 Turret card to choose from".
- **Niebla:** los cubos de las esquinas quedaban a la mitad de su tamaño y se borraban de golpe. Ahora terminan de irse (`VoxelFogOfWar.shader`).
- **Resultado** (`ResultProgressionUI`): tamaño fijo, ya no se corta. Camino de oleadas con los jefes, la partida a la izquierda, las recompensas a la derecha. Muestra cuánta XP falta y qué da el próximo nivel. Los desbloqueos son íconos que se achican para entrar todos.
- **Fichas** (`PieceFacts`): íconos y números en la Colección, al pasar el mouse por las cartas y en el resultado.

## Probado

- Play Mode, con datos inventados en memoria: derrota en la oleada 21 con 28 desbloqueos y todo desbloqueado de una vez (66).
- Cuatro cartas de tile y de torreta con las dos runas puestas.
- Colección con la ficha del Mortar.
- Tests EditMode.

## Falta

- Terminar una partida de verdad y ver la pantalla con sus datos.
