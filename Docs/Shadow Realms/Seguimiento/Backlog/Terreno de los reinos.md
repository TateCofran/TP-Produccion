---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity"
fecha: 2026-12-23
probado_en_play_mode: "Sí, falta una partida completa"
commit: ""
---

# Terreno de los reinos

Parte del [[Backlog]]. Usa las [[Variaciones de la celda de pasto]].

## Qué cambió

- **Shadow se ve distinto:** pasto muerto, piedra fría, zanjas de bloques con luz violeta en el fondo y flores que brillan. Lava, hielo y veneno conservan su color, porque informan un efecto.
- **Onda al cambiar de reino:** el suelo se transforma por bloques desde el mapa inicial, junto con la niebla.
- **Viento:** se mueven las briznas y el pasto alto. Flores, piedras y hongos quedan quietos.
- **Contraste en combate:** con enemigos en el mapa el pasto se oscurece, y vuelve al terminar la oleada.
- **Núcleo:** ver [[Núcleo con tile propio]].
- **Restos:** cada enemigo eliminado deja bloques en el camino, que se hunden dos oleadas después. Los que llegan al núcleo no dejan.
- Es solo visual: no cambia ningún número del juego.

## Técnico

- Shader `Shadow Realms/Voxel Terrain` (URP Lit más `VoxelTerrain.hlsl`), con materiales en `Materials/Voxel/Terrain`.
- `RealmTerrain` y `BattleRemains` están en el objeto *RealmTerrain* de GameScene. Ahí se regulan *Front Glow*, *Combat Focus*, *Blocks Per Enemy* y *Waves To Stay*.
- Las zanjas son bloques de 4 voxels que faltan, en ángulo recto. La malla sigue plana: el shader calcula paredes y fondo. La misma regla está en `realmGround.js` de Enemy Studio; si se cambia una, hay que cambiar la otra.
- El brillo del frente de la onda respeta la opción de reducir destellos.
- Menú: *Shadow Realms > Voxel > Instalar terreno de los reinos*.
- Tests: `RealmTerrainTests`.

## Pendiente

- Verlo en una partida completa y medir el rendimiento con el mapa grande.
