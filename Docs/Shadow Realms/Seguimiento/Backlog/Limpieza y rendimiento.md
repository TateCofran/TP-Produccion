---
tags: [shadow-realms, backlog]
estado: Hecho
fecha: 2027-01-01
probado_en_play_mode: Parcial
commit: ab49bd3
---

# Limpieza y rendimiento

Aplica los puntos chicos de [[Auditoría 2027-01-01]].

## Rendimiento

- **Búsqueda de objetivo:** una torreta sin nadie a su alcance espera 0,12 s entre búsquedas, igual que las demás. Antes buscaba en cada cuadro. Si pierde su objetivo, busca otro en el momento.
- **Música:** los temas del menú, de la partida y de la intro se leen del disco (`Streaming`) en lugar de ocupar 50, 32 y 5 MB. Los efectos se cargan con la escena.
- **Círculos de alcance:** los ocultos no hacen ningún cálculo.
- **Benchmark:** usa 60 torretas y 14 tiles extra. Acepta `-benchmarkWave` y `-benchmarkTurrets`. Ya no deja una partida cortada en el guardado. Sus resultados no se comparan con los anteriores, que usaban 12 torretas.

## Medido

Oleada 27, x3, 70 torretas, en el editor. Una corrida antes y una después:

- Cuadro promedio: 21,0 → 17,7 ms. p95: 26,7 → 23,0 ms.
- `TurretTargeting`: 2,15 → 0,84 ms.
- El resto de la diferencia puede ser variación entre corridas.

## Código que se sacó

- 20 scripts, unas 1.350 líneas. Entre ellos `ProjectilePool`, que creaba 30 proyectiles por partida sin uso, `Projectile` y `PathExitTracker`.
- Sus objetos en `GameScene` (`ProjectileManager` y `Pathfinder`) y los prefabs `Projectile` y `Pathfinder`.
- `EnemyTracker.OnEnemyKilled`, que nunca se disparaba, y la interfaz `ISpawnPointsService`.

## Probado

- Tests: 184 de 184, con 2 nuevos (`TurretTargetingTests`).
- Sin errores en consola ni scripts faltantes en `GameScene` y los prefabs.
- En Play: las torretas disparan y la música de la partida suena en `Streaming`.

## Falta

- Escuchar la música y los efectos a mano, y abrir el menú.
- Medir en un build.
- Decidir si los alcances de las torretas recién colocadas se ocultan solos. Hoy quedan a la vista hasta seleccionar una torreta y soltarla.
- No se tocó: la repetición entre War Banner y Warden, los métodos sueltos y los 87 MB de assets sin uso.
