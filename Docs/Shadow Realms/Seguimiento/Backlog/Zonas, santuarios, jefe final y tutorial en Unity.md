---
tags: [shadow-realms, backlog]
estado: "Hecho, falta balance"
fecha: 2026-12-25
probado_en_play_mode: "Parcial"
commit: "1249aed"
---

# Zonas, santuarios, jefe final y tutorial en Unity

Parte del [[Backlog]]. Diseño: [[Zonas, santuarios y jefe final en Enemy Studio]] y [[FDD 17 - Tutorial]].

## Qué hay

- 4 santuarios y la guarida, ubicados al azar en cada partida (`ShrineSystem`).
- Aspecto por zona que se extiende desde donde cae el jefe (`ZoneController`).
- 13 enemigos nuevos, 11 habilidades y oleadas 31 a 51.
- Tutorial de 19 pasos (`TutorialManager`, `TutorialCard`) y 16 pistas de primera vez (`FirstTimeTips`).
- Instalador: menú *Shadow Realms / Voxel / Instalar zonas, santuarios y jefe final*.

## Probado en Play Mode

- Santuarios, zonas 3 a 6, las 11 habilidades, la guarida con el jefe de la oleada 10, la batalla final hasta la victoria.
- Tutorial completo de forma automática, con vuelta al menú.
- Oleada 38 con 44 torretas y 62 enemigos: 77 FPS en el editor.

## Falta

- Balance: vida, velocidad y cantidades de las zonas 4, 5 y la batalla final son una propuesta.
- Jugar una partida completa de 51 oleadas y medir cuánto dura.
- Que alguien que no conoce el juego haga el tutorial.

## Decisión (2026-12-25)

- El lanzamiento sale con las 51 oleadas. [[Roadmap]], FDD 10, 12 y 14, textos de la tienda y tráiler actualizados.
- El primer corte del tráiler no muestra las zonas 4 y 5.
- Si el balance no llega, para volver a 30 oleadas: `WaveManager.maxWaves` = 30 en GameScene. Para sacar los santuarios: apagar el objeto `Shrines`.
