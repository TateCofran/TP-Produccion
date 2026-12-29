---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-29
probado_en_play_mode: Sí
commit:
---

# Correcciones de la auditoría

Las cuatro de prioridad alta de [[Auditoría 2026-12-29]].

- **Salir al menú desde la pausa:** pregunta antes, muestra las esencias ganadas y las guarda junto con los hitos. Escape cierra la pregunta. `GameManager.LeaveRun`, `PauseMenuAutoWire`.
- **Lentitud:** cada una termina a su tiempo y vale la más fuerte activa. `SlowStack`.
- **Fuego:** cada disparo suma una quemadura entera, y puede quemar a varios enemigos a la vez. Pasa de cerca de 1 a 4 de daño por segundo a nivel 1. `FireTurret`.
- **Decimales:** Basic, Sniper, Rift Cannon, Tesla y Fuego pegan lo mismo que muestran.

## Probado

- 145 tests de EditMode (3 nuevos).
- En Play: Basic 9,1 por golpe; Fuego 3,2 por segundo fuera de su reino, y dos enemigos quemándose a la vez; lentitud de 70% que baja a 20%; salida al menú con las esencias guardadas.

## Falta mirar

- Balance: Fuego es bastante más fuerte que antes y las lentitudes fuertes duran menos. Conviene verlo en una partida.
- Wildfire (O06) se contagia más, porque ahora hay más enemigos quemándose.
- La tecla Escape sobre la pregunta se probó por código, no con el teclado.
