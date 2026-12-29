---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-29
probado_en_play_mode: Parcial
commit:
---

# Botón para borrar el progreso

En **Opciones → General**, fila *Progreso*. Pregunta antes de borrar, con *Cancelar* como respuesta destacada.

- **Borra:** esencias y niveles de los dos reinos, desbloqueos, hitos, Colapso, lo apagado en la colección, tutorial y consejos vistos.
- **No toca:** idioma, volumen, pantalla, teclas y destellos.
- Solo está en el menú. En la pausa no aparece: la partida en curso guardaría sus esencias después.
- Al borrar se recarga el menú, para que todo muestre el nivel 1.
- Código: `ProgressionStore.ResetAll` y `OptionsPanelUI`. La pregunta (`UiKit.Ask`) es la misma de *Salir de la partida*.

## Probado

- Test del borrado, con copia y restauración del progreso real.
- En Play: el botón, la pregunta, cancelar y la recarga del menú.

## Falta

- Apretar *Borrar todo* en el juego: no se hizo para no tocar el progreso real.
