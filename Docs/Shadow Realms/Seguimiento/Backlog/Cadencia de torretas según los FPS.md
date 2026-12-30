---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-30
probado_en_play_mode: Sí
commit: "aa21f38"
---

# Cadencia de torretas según los FPS

Sale del check 025 de [[50 checks de desarrollo]].

## Notas

- **Qué pasaba:** `TurretShooter.Update` reiniciaba la espera con `fireCountdown = 1 / FireRate` y perdía el tiempo que se pasó del cuadro. La cadencia real se redondeaba a cuadros enteros, así que cambiaba con los FPS y con la velocidad x1, x2 o x3.
- **A quién le pegaba:** a las torretas rápidas. Hoy, sobre todo al Purifier (5 por segundo). Hasta 1 por segundo casi no se notaba.
- **Medido antes del arreglo** con el componente real, 30 s de juego y FPS fijos. Purifier, 5 disparos por segundo configurados:
  - x1 a 30 FPS: 4,30. A 60 FPS: 4,63. A 120 FPS: 5,00.
  - x3 a 30 FPS: 5,00. A 60 FPS: **4,00 (-20%)**. A 120 FPS: 5,00.
- **Subir la cadencia podía no servir:** a x3 y 60 FPS, 5,5 y 6 por segundo daban lo mismo, 5,00.
- **El Purifier perdía daño de verdad:** calcula el daño de cada golpe con la cadencia configurada, no con la real.
- **Enemigos:** el movimiento se midió igual y está bien. El peor caso es 5% más lento (velocidad 3,5 a x3).

## Qué cambió

- El tiempo que sobra de un cuadro cuenta para el disparo siguiente: `TurretShooter.TickFire`.
- Sigue siendo un disparo por cuadro como máximo, y un cuadro largo no deja una ráfaga acumulada.

## Probado

- La misma medición en Play Mode: el Purifier queda entre 5,00 y 5,03 por segundo en las ocho combinaciones de FPS y velocidad. 5,5, 6 y 7 por segundo también dan lo suyo.
- Tests: 174 de 174, con 5 casos nuevos (`TurretFireRateTests`). Con el código viejo fallan 4 de esos 5.

## Falta

- Balance: no se tocó. El Purifier pega hasta 25% más que antes a x3 y 60 FPS, y las torretas rápidas aprovechan mejor el War Banner. Conviene mirarlo en una partida.
