---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity"
fecha: 2026-12-23
probado_en_play_mode: "Sí, falta una partida completa"
commit: ""
---

# Colección y modificadores de probabilidad

Parte del [[Backlog]]. Reemplaza el loadout de [[MD13 Meta-progresión y loadout]].

## Qué cambió

- Todo lo desbloqueado entra activado y puede salir en la partida. No hay máximo de 5.
- En *Collection* se apaga lo que no se quiere, con un mínimo de 3 tiles y 3 torretas. Se guarda al tocar y muestra cada cuánto sale cada pieza.
- N16 a N18: los tiles de daño, ralentización o stun salen con peso triple.
- O16 Specialist (la torreta de mayor nivel), O17 y O18 (las de cada reino): peso triple.
- LO4 Signature: una opción siempre es la torreta de mayor nivel.
- La carta muestra la probabilidad antes y después. No se ofrecen si no cambian nada.

- Desbloqueo: N16 y O16 en nivel 3, N17 y O17 en 4, N18 y O18 en 5, LO4 en 8.

## En Unity

- `LoadoutStore` guarda solo lo apagado. `RunLoadout` se vuelve a leer al empezar cada partida: lo recién desbloqueado entra en la siguiente.
- `OfferDraw` hace el sorteo con pesos y calcula lo que muestran las cartas. Un tile y su espejo cuentan como una sola pieza.
- Los modificadores de una torreta (Fire, Tesla, Sniper, Energy) piden que esté colocada.
- Las opciones favorecidas llevan la etiqueta "x3".

## Limitación

- El porcentaje de los tiles no tiene en cuenta cuáles entran en las salidas abiertas.

## Falta

- Jugar una partida completa y ver si el peso triple y los niveles se sienten bien.
