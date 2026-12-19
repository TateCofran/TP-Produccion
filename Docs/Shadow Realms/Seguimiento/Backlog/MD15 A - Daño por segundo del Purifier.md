---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-16
probado_en_play_mode: "No"
commit: ""
---

# MD15 A - Daño por segundo del Purifier

Parte del [[Backlog]]. Especificación: [[15_balance_ritmo_y_recorte]] (A1).

## Notas

El MD pedía bajar `damage` del Purifier de 8 a 2, suponiendo que hace 40 de daño por segundo (`damage × fireRate`). En el código, el haz hace `damage × (1 / fireRate)` por tick y un tick cada `1 / fireRate`, así que el daño por segundo real es `damage`: 8 (24 contra escudos de vida).

## Por qué no se hizo

El MD dice que si la fórmula no es `damage × fireRate`, no se aplica el cambio y se informa la fórmula real.

## Falta implementar

Nada. Decidido el 2026-11-16: queda en 8 de daño por segundo (opción a). No se cambia el asset.
