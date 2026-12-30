---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-30
probado_en_play_mode: Sí
commit: "cb1a6bc"
---

# Guardar lo ganado en cada oleada

Sale del check 031 de [[50 checks de desarrollo]].

## Qué pasaba

- Se guardaba solo al ganar, al perder o al salir desde la pausa. Cerrar la ventana, Alt+F4 o un cuelgue perdían las esencias y los hitos de toda la partida.

## Qué cambió

- **Al terminar cada oleada** se anota el total ganado hasta ahí, con los hitos. No se suma todavía al progreso: subir de nivel a mitad de partida cambiaría los modificadores que se ofrecen.
- **Si la partida termina bien,** la anotación se borra y se paga el total de siempre. La pantalla de resultado no cambia.
- **Si se corta,** se paga la próxima vez que se abre el juego, o al empezar otra partida.
- **No se anota** en el tutorial, en el benchmark ni cuando el último enemigo de la oleada rompe el núcleo, porque esa partida ya se pagó.
- *Borrar todo* también borra lo pendiente.
- Código: `GameManager.SavePendingRun`, `ProgressionStore.SavePendingRun` y `ClaimPendingRun`.

## Probado

- Tests: 177 de 177, con 3 nuevos.
- En Play, desde el menú: dos oleadas ganadas (24 esencias) y el proceso matado en la tercera. Al abrir de nuevo se pagaron 24 una sola vez.
- En Play: perder el núcleo con el último enemigo de una oleada paga una vez y no deja nada pendiente.

## Falta

- Lo ganado en la oleada que estaba en curso se pierde.
- El pago es silencioso: al volver al menú no hay un aviso de que se recuperó la partida.
- Las oleadas se jugaron por código, no a mano. Tampoco se probó en un build.
- No reemplaza guardar la partida entera para continuarla después.
