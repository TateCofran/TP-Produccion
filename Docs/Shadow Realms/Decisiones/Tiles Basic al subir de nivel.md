---
tags: [shadow-realms, decision]
estado: "Resuelta"
area: "Tiles"
origen: "[[MD03 Duplicados de tiles]]"
fecha: 2026-11-09
---

# Tiles Basic al subir de nivel

## Contexto

Subir de nivel un tile aumenta la fuerza de su efecto. Los tiles Basic no tienen efecto, así que hoy subir de nivel no les da nada.

Origen: [[MD03 Duplicados de tiles]].

## Opciones

- (a) Los Basic no suben de nivel y no muestran barra de duplicados.
- (b) Cada nivel da un bonus chico propio (por ejemplo, esencias al colocar o daño mínimo como [[N07 Toxic Trail]]).
- (c) Suben de nivel solo como progreso visual, sin efecto.

## Decisión

Resuelta con la opción (a) en [[15_balance_ritmo_y_recorte]] (bloque A6), 2026-11-16.

- Un layout sin efecto no suma copias ni sube de nivel (`TileDupeSystem.IsLevelable`).
- El botón de opción, la barra de copias y el tooltip no muestran nivel para esos layouts.
- LN1 Unified Ground no los agrupa.
- [[N07 Toxic Trail]] sigue funcionando igual.
