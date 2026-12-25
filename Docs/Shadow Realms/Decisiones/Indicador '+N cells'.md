---
tags: [shadow-realms, decision]
estado: "Resuelta"
area: "UI de tiles"
origen: "[[MD09 B - '+N cells' siempre da +5]]"
fecha: 2026-11-09
---

# Indicador '+N cells'

## Contexto

El indicador calcula el camino simple más largo de la entrada a una salida. Con los layouts actuales siempre da 5, así que no distingue opciones.

Origen: [[MD09 B - '+N cells' siempre da +5]].

## Opciones

- (a) Dejarlo.
- (b) Mostrar la cantidad de celdas de camino (5 a 9).
- (c) Sacarlo.

## Decisión

Se saca el "+N cells". El botón muestra la cantidad de celdas de camino del layout, y el hover sobre una salida muestra el largo total del camino resultante, la diferencia y el tiempo estimado. Ver [[14_optimizacion_y_game_feel]] (B7).

**2026-12-25**: también se saca la cantidad de celdas del botón. Ver [[Opciones, teclas y español]].
