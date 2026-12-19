---
tags: [shadow-realms, decision]
estado: "Resuelta"
area: "Niebla y cámara"
origen: "[[MD05 Niebla y zoom]]"
fecha: 2026-11-09
---

# Niebla, zoom y plano Fog viejo

## Contexto

Con la cámara a 10 de altura, ningún FOV deja ver la grilla de niebla completa (radio 8). Sigue en escena el plano Fog viejo de 400×400.

Origen: [[MD05 Niebla y zoom]].

## Opciones

- (a) Un zoom que suba la cámara en vez de cambiar el FOV.
- (b) Bajar el radio de la grilla a 3–4.
- (c) Aceptar la vista parcial.
- Aparte: sacar o no el plano Fog viejo.

## Decisión

Resuelta con la opción (a) en [[15_balance_ritmo_y_recorte]] (bloque A8), 2026-11-16.

- La rueda mueve la cámara sobre su eje de vista entre `minHeight` 10 y `maxHeight` 32, con FOV fijo 60. WASD escala con la altura.
- `radiusInTiles` de la niebla pasa de 8 a 6.
- Si la altura máxima no alcanza para ver toda la grilla inicial con la cámara centrada en el core, `CameraController` la sube sola al iniciar (`fitFogAtMaxZoom`). Con FOV 60 y cámara a 45° hacen falta unos 48 de altura.
- El plano Fog viejo de 400×400 se queda como fondo.
