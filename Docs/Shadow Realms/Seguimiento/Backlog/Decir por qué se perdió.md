---
tags: [shadow-realms, backlog]
estado: Para decidir
fecha: 2026-12-30
probado_en_play_mode: "No"
commit:
---

# Decir por qué se perdió

Sale del check 002 de [[50 checks de desarrollo]].

## Notas

- La pantalla de derrota muestra oleada, tiempo, enemigos eliminados, mejor torreta y mejor pieza. Es lo que salió bien.
- Nada dice qué enemigos llegaron al núcleo, por qué carril ni en qué reino estaban. El dato no se guarda en ningún lado.
- Importa más en este juego que en otros: algunos enemigos solo reciben daño en un reino, y quien no lo entendió pierde sin saber por qué.

## Falta implementar

- Contar en `RunStats` el daño al núcleo por tipo de enemigo y el reino activo en ese momento.
- Una línea en el resultado, por ejemplo: "Lo que más daño hizo: 14 Sabuesos, inmunes en el Reino Mortal".
- Antes de hacerlo, preguntarle a la próxima persona que pruebe por qué cree que perdió.
