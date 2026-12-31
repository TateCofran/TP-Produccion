---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-30
probado_en_play_mode: Parcial
commit: 6c5d493
---

# Colores invertidos desde la segunda partida

Apareció al rehacer las capturas de [[Tráiler y capturas dicen 30 oleadas]].

## Notas

- En el ejecutable, la niebla y el terreno salían a veces rojos, verdes o magenta. En el editor nunca pasaba.
- `ZoneController` leía la luz ambiente de `RenderSettings.ambientProbe` al cargar la escena. `GameScene` no tiene luz horneada: el editor calcula ese dato, pero el ejecutable lo deja sin inicializar.
- En 12 partidas seguidas del ejecutable salió cero o un número absurdo, de hasta 10^37. Con cero no se nota tanto: el juego se ve más oscuro que en el editor.

## Qué cambió

- La luz ambiente de la primera zona es un valor fijo en `ZoneController`, el mismo que da el editor. Las otras zonas siguen saliendo de ahí.
- Test nuevo: con basura en la sonda, la luz sigue en un rango normal.

## Probado

- 182 de 182 tests.
- Ejecutable de Windows: 11 partidas con el mismo valor, y más de 50 capturas en las cinco zonas y los dos reinos sin colores raros. Las partidas las manejó un script, no una persona.

## Falta

- Mirar en una partida normal si el brillo gusta: el ejecutable ahora se ve más claro que antes.
