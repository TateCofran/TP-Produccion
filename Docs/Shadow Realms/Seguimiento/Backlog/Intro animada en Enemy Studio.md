---
tags: [shadow-realms, backlog]
estado: "En pausa hasta cerrar el juego"
fecha: 2026-12-25
probado_en_play_mode: "No"
commit: "97f0247"
---

# Intro animada en Enemy Studio

Parte del [[Backlog]]. Vista *Intro* de `Tools/EnemyStudio`. Reemplazaría las tres imágenes fijas de `IntroScene`.

## Historia

El Rey Escindido era el guardián del núcleo que une los dos reinos. Quiso quedarse con los dos, el núcleo se rajó, y se partieron el mundo y él. De la grieta salieron la niebla y los jefes. Quien juega es el nuevo guardián.

## Tomas (45 s)

- 0 a 8: el núcleo entero. Cada reino le trae su esencia. *Two realms. One heart.*
- 8 a 16: los constructores paran y llega el rey. *Its guardian wanted both.*
- 16 a 23: toca el cristal, se raja, el piso se separa y el rey cae partido. Sin texto.
- 23 a 31: niebla y los cinco jefes, uno por zona, con el color de cada una. *From the crack, they came.*
- 31 a 39: núcleo herido, dos tiles de camino, cambio de reino y tres torretas. *Build the road. Raise the turrets.*
- 39 a 45: la cámara se aleja y aparece el logo. *Hold the core.*

## Probado en el navegador

- Las seis tomas, cuadro por cuadro y de cerca.
- Ir y volver en la barra da siempre el mismo cuadro.
- Al salir, Grilla y Zonas se ven bien.
- Sin medir: cuadros por segundo de la reproducción seguida.

## Decisión (2026-12-25)

- Queda solo en Enemy Studio. Se retoma y se pasa a Unity cuando el juego esté cerrado.

## Falta

- Visto bueno del equipo.
- Pasarla a Unity: `IntroScene`, que corra sola la primera vez, que se pueda saltar y un botón en el menú para verla de nuevo.
- Sonido y música.
- Final de unos 10 segundos al ganar (idea).

## Encontrado de paso

- Niebla: al despejar una celda, los cubos de las esquinas no terminaban de irse. Corregido en el studio (`fogOfWar.js`). Corregido también en el juego (`VoxelFogOfWar.shader`), ver [[Pantalla de resultado y fichas con íconos]].
