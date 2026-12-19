---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-06
probado_en_play_mode: "Parcial"
commit: "5e8d039 + 3e054db"
---

# MD05 Niebla y zoom

Parte del [[Backlog]]. Especificación: [[05_niebla_y_zoom]].

## Notas

Play Mode: la grilla de niebla tiene 288 celdas y se revela debajo de cada tile colocado. El zoom responde sin errores.

## Por qué no se hizo

Con la cámara a 10 de altura, ningún FOV deja ver la grilla completa (radio 8).

## Falta implementar

Decidir entre un zoom que suba la cámara, bajar el radio a 3-4 o aceptar la vista parcial. Decidir si se saca el plano Fog viejo (400×400).

> [!success] Resuelto por el MD 15 (2026-11-16)
> El zoom mueve la cámara en altura con FOV fijo y la niebla pasó a radio 6. Ver [[Niebla, zoom y plano Fog viejo]] y [[MD15 A - Altura máxima de la cámara]].
