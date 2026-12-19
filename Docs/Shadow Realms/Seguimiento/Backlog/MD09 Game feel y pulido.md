---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-06
probado_en_play_mode: "Sí"
commit: "A 7a8a9c9 · B b94514f · C 3631ad7 · D ef4a2b6 · E 7bbdbdb"
---

# MD09 Game feel y pulido

Parte del [[Backlog]]. Especificación: [[09_game_feel_y_pulido]].

## Notas

Bloques A–E hechos y probados en Play Mode (entrando desde el Menú). A: ModalPanelQueue (un panel a la vez, por prioridad), Log.cs con Conditional(UNITY_EDITOR) en 34 logs frecuentes, 5 pasos nuevos de tutorial + 3 eventos. B: orbes de esencia (pool, bezier, máx. 20, punch del contador), chime en cadena, '+N cells', aviso 'Modifier in N waves'. C: HitFlash, números de daño con pool, VFX de muerte por zona, retroceso/muzzle/trazado/rayo de torretas, banner y barra de boss con cámara lenta y shake. D: CameraShake por trauma, viñeta del core y pulso de vida. E: disolve de niebla, haz/burst/toast/SFX al reclamar zonas, flash de level up en todas las instancias, cámara lenta + aberración + crossfade con low-pass al cambiar de mundo, shake del anillo con J en cooldown, cards animadas, celdas que caen con rebote y polvo (no había TilePlacementSequencer en la escena). Profiler, oleada 41 (200 enemigos) a x3: promedio 7.3 ms, p99 15.5 ms, 4 frames > 33 ms (en el Editor). Detalle en Docs/Shadow Realms/Implementación/REPORTE_IMPLEMENTACION.md.

## Por qué no se hizo

Bloque F no hecho: el MD dice que es opcional y solo se hace si se pide. El punto 26 además está pendiente de decisión.

## Falta implementar

Revisar los textos del tutorial (en el reporte). Decidir si se reactiva el TutorialManager (está deshabilitado en la escena desde el 24/10). Asignar barrel en Basic/Fire/Sniper para el retroceso. Opcional: _Dissolve en Clouds.shadergraph y clips de audio reales. Bloque F si lo querés.
