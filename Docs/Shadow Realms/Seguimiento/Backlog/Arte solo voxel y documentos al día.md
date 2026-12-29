---
tags: [shadow-realms, backlog]
estado: "Hecho, quedan efectos viejos sin uso"
fecha: 2026-12-29
probado_en_play_mode: "Parcial"
commit: ""
---

# Arte solo voxel y documentos al día

Parte del [[Backlog]]. Guía de arte: [[Dirección de arte]].

## Notas

- Se eliminó el estilo de arte anterior: láminas de concepto, modelos, materiales, animaciones, shaders, instaladores del Editor y escena de muestra. Nada de eso se veía en el juego.
- Los prefabs de tiles, pasto y núcleo ya no guardan el modelo viejo, que estaba apagado en la raíz.
- Los efectos que todavía tenían referencias (escudos, auras y partículas de enemigos, muertes y niebla despejada) no cambian de aspecto. Se renombraron y pasaron a `Assets/Materials/Voxel/VFX`, `Assets/Shader/Voxel` y `Assets/Prefabs/VFX/EnemyEffects`.
- 77 materiales de torretas volvieron a su shader original de URP. Ningún prefab ni escena los usa.
- Nota nueva: [[Dirección de arte]].
- [[00_PROMPT]]: los MD 01 a 15 figuran como implementados, y la Collection reemplaza al mazo de 3 a 5 piezas.

- Regla de comentarios (decidido el 2026-12-29): se permiten si son breves y explican un porqué. Los que ya estaban no se tocaron.
- Compila sin errores y pasan los 153 tests de EditMode. En los prefabs no faltan scripts, mallas ni materiales.

## Play Mode (2026-12-29)

- GameScene con 6 tiles y 17 enemigos de las zonas 1 a 3 generados a mano, no una partida real.
- Se ven bien tiles, pasto, núcleo, escudos y la niebla al despejarse. Las muertes lanzan el efecto de su zona.
- Los efectos renombrados, mirados uno por uno, tienen su material y su shader.
- Sin errores. Hay un aviso de script faltante que ya estaba: `DefaultVolumeProfile.asset` guarda cuatro componentes de paquetes que no están.

## Falta implementar

- Decidir si se borran los efectos viejos de escudos, auras y habilidades: los prefabs de enemigos todavía los referencian, pero el código ya no los lee y en Play Mode no se vieron. El juego muestra los de voxel.
- [[Intro animada en Enemy Studio]]: sigue en pausa hasta cerrar el juego.
- Partida completa de 51 oleadas: ver M1 en el [[Roadmap]].
