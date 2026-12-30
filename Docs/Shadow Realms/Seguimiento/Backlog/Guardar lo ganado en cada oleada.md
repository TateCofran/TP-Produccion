---
tags: [shadow-realms, backlog]
estado: Pendiente
fecha: 2026-12-30
probado_en_play_mode: "No"
commit:
---

# Guardar lo ganado en cada oleada

Sale del check 031 de [[50 checks de desarrollo]].

## Notas

- `GameManager.SaveProgress` corre al ganar, al perder y al salir desde la pausa.
- Nada escucha el cierre de la aplicación. Cerrar la ventana, Alt+F4 o un cuelgue pierden las esencias y los hitos de toda la partida, que dura más de 35 minutos.
- Se vio en el código; no se cerró el juego a mitad de una partida para probarlo.

## Falta implementar

- Registrar al terminar cada oleada solo lo nuevo, para que el final no lo pague otra vez.
- La pantalla de resultado muestra la suba completa de la partida: tiene que seguir haciéndolo.
- Un test: guardar en dos oleadas y al final da lo mismo que guardar una sola vez.
- No reemplaza guardar la partida entera para continuarla después.
