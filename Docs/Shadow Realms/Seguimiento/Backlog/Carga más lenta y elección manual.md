---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity y Enemy Studio"
fecha: 2026-12-23
probado_en_play_mode: "Parcial"
commit: ""
---

# Carga más lenta y elección manual

Parte del [[Backlog]]. Cambia valores de [[UI de partida y menú]].

- Barras de tiles y torretas: de 20 a 10 % por segundo (de 5 a 10 s para llenarse, en su reino). `speedPerSecond`.
- Cambio de mundo: de 5 a 10 s. `toggleCooldownSeconds`.
- La elección ya no se abre sola: la barra llena espera hasta que se la toca (`TryOpenChoice`).
- Lo que las esencias cargan de más mientras se coloca una torreta ya no se pierde.
- Sin la corona sobre la torreta con más daño.

## Falta

- Jugar una partida completa: con la mitad de carga hay menos tiles y torretas por oleada.
