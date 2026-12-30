---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-29
probado_en_play_mode: Parcial
commit: "4d566b3"
---

# Barras cargadas, cámara con el mouse y descripciones

Salen de [[Comentarios de prueba 2026-12-29]].

- **Barras:** la partida empieza con las dos llenas (`startCharged` en `ShiftingWorldMechanic`).
- **Cámara:** se arrastra con el botón derecho o el del medio y el suelo sigue al cursor (`CameraController.HandleDrag`).
- **Clic derecho y del medio:** siguen cancelando y quitando torretas, pero ahora cuentan al soltar y solo si no se arrastró (`MouseDrag`).
- **Tutorial:** el paso de la cámara menciona el arrastre.
- **Descripciones:** campo `description` en cada torreta, en inglés y español. Se ven en la colección al pasar por la torreta.
- **Colección con Colapso:** quien ya ganó una vez no ve la ayuda "Haz clic en una pieza…", para que la descripción entre.

## Probado

- 155 tests.
- En Play: las dos barras al 100% al empezar y las 11 descripciones de la colección, con y sin selector de Colapso.
- La cuenta del arrastre, por código: el punto agarrado queda bajo el cursor.

## Falta

- Arrastrar con un mouse de verdad, y ver que el clic derecho siga cancelando.
