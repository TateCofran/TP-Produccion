---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2026-12-29
probado_en_play_mode: Parcial
commit:
---

# Muertes por tipo de ataque en Enemy Studio

**Por qué:** antes terminaba la animación de muerte y `EnemyPool.ReturnEnemy` apagaba al enemigo en un cuadro. Ahora el cuerpo se deshace voxel por voxel según qué lo mató.

- **Basic:** cae y se desarma en bloques.
- **Sniper:** se abre desde la cabeza y los pedazos salen por detrás.
- **Ballista:** lo empuja y lo astilla en la dirección del tiro.
- **Mortar:** vuela en pedazos quemados.
- **Fire y lava:** se carboniza de los pies a la cabeza, con brasas que suben.
- **Tesla:** queda rígido, tiembla y salta en chispas.
- **Rift Cannon:** la grieta se lo traga hacia un punto.
- **Purifier:** se vuelve motas de luz.
- **Guillotine:** se parte en dos mitades que caen.
- **Reaper:** los pedazos vuelan hacia la torreta.

Vista **💀 Muertes** de Enemy Studio. Efecto y valores en `src/deathFx.js` (`DEATHS`), vista en `src/deathLab.js`.

## Probado

- Los 26 enemigos con los 10 ataques (260): todas terminan, sin errores, y el enemigo queda como estaba para volver al pool.
- Hasta 120 pedazos por muerte, en un solo dibujo.

## En Unity

- `Assets/Scripts/Enemies/Death/`: `DeathLook` (valores por ataque y qué torreta usa cada uno), `EnemyDissolve` (el cuerpo), `DeathBits` (los pedazos de todos los enemigos, tope de 1500) y `VoxelMeshInfo` (tamaño de voxel y colores de cada malla).
- Shaders `VoxelDeath` y `VoxelDeathBits`, con materiales en `Assets/Resources/Vfx/`.
- El enemigo vuelve al pool cuando no queda nada del cuerpo; los pedazos siguen solos.
- El daño sin torreta conocida (pulso del cambio de reino, choques de tiles, algunos proyectiles) usa la muerte de Basic. La lava usa la de Fire y los tiles de stun la de Tesla.
- Los que llegan al núcleo se van como antes.
- El parpadeo y las chispas de Tesla respetan *Reducir destellos*.

## Probado en Unity

- 152 tests. En Play, un enemigo con cada una de las diez torretas: cada una hace su muerte.
- Los enemigos que vuelven del pool salen con sus materiales de siempre.
- Editor, 60 muertes en el mismo cuadro: 11,4 ms por cuadro contra 10,3 ms sin el efecto. Con 200: 13,4 contra 12,3 ms.

## Falta

- Verlas en una partida real, con los jefes y al cambiar de reino en medio de una muerte.
- Medir en una build.
