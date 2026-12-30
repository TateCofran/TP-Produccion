---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-29
probado_en_play_mode: Parcial
commit: "4d566b3"
---

# Freno por cantidad de torretas

Sigue a [[Dificultad desde la oleada 11]]: quien usa todas las barras llegaba holgado a la oleada 20 con 98 torretas.

## Qué cambió

- **Barra de torretas:** las primeras 20 torretas no cambian nada. Desde ahí, cada una hace que la siguiente cueste 8% más de carga. Con 30 torretas la barra va al 56% de su velocidad; con 60, al 24%.
- **Cuenta para** el tiempo, las esencias y la energía. No para las recompensas que llenan la barra.
- **Al quitar una torreta** la barra se acelera de nuevo.
- **Se ajusta en** `ShiftingWorldMechanic`: `freeTurrets` y `extraTurretCost`.
- **Interfaz:** renglón en el panel de oleada, "Torretas: 30 (barra -44%)", solo cuando hay freno.
- **Oleada 21:** 10 Evil Eye en lugar de 20 y 30 Vampire más, con las mismas esencias. Es la de respiro y a veces le ganaba hasta a quien usa todas las barras.
- **Traducción:** dos plantillas con la misma prioridad se ordenaban al azar ("{0} and {1}" y "{0} Stun"). Ahora decide el orden del archivo (`Loc.Load`).

## Medido con un jugador automático

Colección de nivel 1, sin santuarios elegidos ni modificadores. Una partida por caso y con azar: sirve de orientación.

- **Usa todas las barras, oleada 20:** de 98 torretas a 61. Aguantaba entre 6 y 7,8 veces la vida; ahora entre 3 y 3,8.
- **Usa el 40% de las barras, oleada 20:** de 50 torretas a 41. Aguanta entre 2,4 y 4 veces la vida; antes, entre 1,7 y 2,3.
- **Usa el 40%, hasta la 30:** pierde en la 26.
- **Usa todas, hasta la 28:** en esa partida perdía en la 21 (corregida) y en la 26.

## Probado

- Tests: 169 de 169, con uno nuevo para el freno.

## Falta

- Jugarlo a mano.
- Ver en pantalla el renglón en español ya acortado.
- Medir la zona 3 otra vez con la 21 corregida, y las zonas 4 y 5 con el freno.
