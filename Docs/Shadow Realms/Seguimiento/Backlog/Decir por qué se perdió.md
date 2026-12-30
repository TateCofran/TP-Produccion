---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-30
probado_en_play_mode: Sí
commit: "34ea396"
---

# Decir por qué se perdió

Sale del check 002 de [[50 checks de desarrollo]].

## Notas

- La pantalla de derrota muestra oleada, tiempo, enemigos eliminados, mejor torreta y mejor pieza. Es lo que salió bien.
- Nada dice qué enemigos llegaron al núcleo, por qué carril ni en qué reino estaban. El dato no se guarda en ningún lado.
- Importa más en este juego que en otros: algunos enemigos solo reciben daño en un reino, y quien no lo entendió pierde sin saber por qué.

## Qué cambió

- La pantalla de derrota muestra el enemigo que más dañó el núcleo: cuánta vida quitó y cuántos llegaron.
- Si solo recibe daño en un reino, lo dice y cuenta cuántos llegaron siendo inmunes.
- Se elige por daño, no por cantidad. Al ganar no aparece.
- Código: `RunStats.AddCoreDamage`, `RunStats.WorstThreat` y `ResultProgressionUI.BuildThreat`.

## Probado

- Tests: 181 de 181, con uno nuevo para este dato.
- En Play: oleada 15 sin torretas hasta perder; mostró 2 Caballeros Negros y 10 de daño.
- El renglón de inmunes se miró cargando los datos por código, no con enemigos inmunes llegando al núcleo.

## Falta

- No dice por qué carril entraron.
- Preguntarle a la próxima persona que pruebe si entendió por qué perdió.
