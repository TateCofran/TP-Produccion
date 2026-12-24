---
tags: [shadow-realms, backlog]
estado: "Hecho"
fecha: 2026-11-09
probado_en_play_mode: "Sí"
commit: "c616aa4 (bloque A) + 49ce8f6 (bloque B) + tileDpsScale 0,85"
---

# MD14 Optimización y game feel

Parte del [[Backlog]]. Especificación: [[14_optimizacion_y_game_feel]].

## Notas

Bloque A (`c616aa4`), medido en build de desarrollo con `BenchmarkScenario` (oleada 41, x3, 12 torretas):

- Scripts en Update: 0,53 → 0,17 ms por frame.
- GC por frame: −36% a −53% según la corrida.
- Sin picos de más de 33 ms.
- El promedio del Main Thread varía mucho entre corridas por la espera de la GPU, así que el total no muestra una mejora clara.
- Las torretas ahora se registran en `TurretManager` (antes no había ninguno en la escena).
- `UIAudioManager` ya no busca botones en cada frame.

Bloque B (`49ce8f6`), todo probado en Play Mode:

- Tiles DPS con ticks de 0,5 s por enemigo y un solo número que crece.
- Estados visibles (slow, stun, exposed).
- Giro igual a x1 y a x3.
- Preview de la próxima oleada con íconos generados.
- Aviso de spawn por salida.
- Largo del camino en el hover.
- Límite de 5 voces por clip.
- MVP en ResultScene.
- Sin cámara lenta en el cambio de mundo a x2 y x3.

## Por qué no se hizo

- A7: el instancing de la niebla está activado, pero el SRP Batcher tiene prioridad en URP y las celdas no se dibujan instanciadas. No reescribí el render de la niebla sin aprobación.

## Falta implementar

- Hecho (2026-12-24), en el GDD: el dps de los tiles es daño por segundo con `tileDpsScale` 0,85 (aprobado; el cruce de un Straight DPS da 25,5).
- Decidir si la niebla pasa a `Graphics.RenderMeshInstanced` (hoy cuesta unos 45 draw calls).
- Tener en cuenta [[Defensa de los enemigos]]: con ticks chicos, la defensa plana anula el daño de los tiles.
- El puntaje numérico de ResultScene queda pendiente de decisión.
