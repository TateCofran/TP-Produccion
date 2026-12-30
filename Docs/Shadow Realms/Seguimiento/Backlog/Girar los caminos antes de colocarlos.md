---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-29
probado_en_play_mode: Parcial
commit: "4d566b3"
---

# Girar los caminos antes de colocarlos

Sale de [[Comentarios de prueba 2026-12-29]].

- **Tecla E** (se cambia en Opciones): pasa a la siguiente forma de colocar la pieza en la flecha elegida. La vista previa y el ícono de la flecha giran.
- **Curvas, serpiente:** 2 formas. **Fuego-Hielo:** 2, las salidas se intercambian. **T:** 3, una nueva que abre a los dos lados.
- **Rectas, cruz, callejón, bifurcación Y y anillo:** una sola forma; la ayuda de la tecla no aparece.
- **Mejoras y copias:** una pieza girada sigue siendo la misma pieza.
- **Código:** `GridGenerator.Turn.cs` (formas que entran) y `TileLayout.Entrances` (la T entrada por el costado).
- **Lo ya colocado** no se gira ni se elimina.

## Probado

- Tests: cantidad de formas por pieza, en las cuatro direcciones.
- En Play, llamando a las funciones desde el editor: T abierta a los dos lados con enemigos caminando por ella, curva, serpiente y Fuego-Hielo giradas, Opciones y texto del tutorial.

## Falta

- Jugarlo con teclado y mouse.
