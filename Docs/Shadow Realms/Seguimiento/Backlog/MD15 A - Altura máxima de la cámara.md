---
tags: [shadow-realms, backlog]
estado: "Pendiente de decisión"
fecha: 2026-11-16
probado_en_play_mode: "No"
commit: "3e054db"
---

# MD15 A - Altura máxima de la cámara

Parte del [[Backlog]]. Especificación: [[15_balance_ritmo_y_recorte]] (A8). Decisión: [[Niebla, zoom y plano Fog viejo]].

## Notas

El zoom ahora mueve la cámara entre `minHeight` 10 y `maxHeight` 32 con FOV fijo 60. Con la cámara a 45°, ver la grilla inicial de niebla completa (radio 6, 13 × 13 tiles de 5,25) centrada en el core pide unos 48 de altura. `CameraController.fitFogAtMaxZoom` sube `maxHeight` sola al crear la niebla y lo deja en el log.

## Por qué no se hizo

Los dos pedidos del MD (máximo 32 y ver toda la niebla) no se cumplen a la vez con FOV 60.

## Falta implementar

Probar en Play Mode y elegir: (a) dejar el ajuste automático; (b) subir `fixedFov`; (c) bajar el radio de la niebla; (d) aceptar ver la niebla parcial con 32 (apagar `fitFogAtMaxZoom`).
