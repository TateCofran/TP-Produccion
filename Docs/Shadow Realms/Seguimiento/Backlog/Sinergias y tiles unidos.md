---
tags: [shadow-realms, backlog]
estado: "Implementado en Unity"
fecha: 2026-12-24
probado_en_play_mode: "Sí"
commit: "60fa236"
---

# Sinergias y tiles unidos

Parte del [[Backlog]]. Está en Unity y en Enemy Studio (vista *Sinergias*).

## Aspecto

- **Tiles con efecto:** un cauce hundido y encendido (lava, hielo, rieles, veneno) en vez de una celda decorada.
- **Tiles juntos:** el cauce sigue de una celda a otra sin cortes. De 2 a 3 celdas se ensancha; desde 4 crecen los adornos y el efecto avanza sobre el pasto vecino.
- **Sinergia:** un canal une el tile con un marco alrededor de la torreta. La torreta suma braseros, cristales, bobinas o raíces y toma el color del efecto.

## Reglas

- **Tamaño de la zona:** las celdas del mismo efecto que se tocan por el lado forman una zona. El bono de la torreta vale x1 con menos de 10 celdas, x1,5 desde 10 y x2 desde 20 (un tile recto trae 5: son dos y cuatro). El aspecto usa sus propios cortes, 2 y 4 celdas.
- **Tope:** Energy, War Banner y Rift Cannon aceptan cualquier efecto y llegan a x1,25 y x1,5.
- **Varias zonas:** cuenta la más grande, no se suman.
- **Choques:** en el borde entre dos efectos distintos.
  - Vapor (DPS + Slow): los enemigos reciben más daño por un momento.
  - Descarga (Stun + Slow): el aturdimiento salta a otro enemigo.
  - Estallido (DPS + Anti-heal): el que muere encima explota.
  - Corte (Stun + Anti-heal): los enemigos cercanos tampoco se curan.
  - DPS + Stun y Slow + Anti-heal no reaccionan.
- **Vista previa:** antes de colocar se ve la zona que se formaría, qué torretas ganan o pierden bono y qué choques aparecen.

## Números iniciales de los choques

- Vapor: +25 % de daño recibido por 2 s.
- Descarga: 0,5 s de stun al enemigo más cercano a menos de 2,5 celdas; cada enemigo participa una vez cada 3 s.
- Estallido: 20 % de la vida máxima del que muere, en 1,5 celdas; también si muere hasta 1 s después de salir.
- Corte: sin curación por 4 s a 2,5 celdas.
- Se editan en `SynergyTable.asset`, igual que los multiplicadores y los cortes de tamaño.

## Pruebas

- EditMode: 101 de 101.
- Play Mode: los cuatro choques con enemigos, vista previa de tiles y de torretas, los dos reinos y los tiles atados a un reino.
- FPS con 44 tiles y 50 torretas, sin oleada: 127 con el aspecto nuevo y 116 con el anterior.
- No se jugó una partida completa.

## Pendiente

- Balancear los choques en una partida.

## Técnico

- Reglas: `EffectZones` (zonas y choques), `SynergyService` (tablero y bonos), `ClashEffects` (daño y efectos).
- Aspecto: `Synergy/Look/`. `SynergyModels` arma las mallas en el momento y las guarda; `SynergyTerrain` reparte el trabajo en varios cuadros. El brillo y el movimiento salen de `VoxelSynergy.shader`.
- Vista previa: `TileSynergyPreview` y `SynergyOverlay`.
- Materiales: menú *Shadow Realms > Voxel > Instalar sinergias*.
- El diseño del estudio (`src/models/tileSynergy.js`) no se exporta: un cambio ahí se pasa a mano a `SynergyModels`.
- Error corregido: al recompilar, `TileLayout.GraftedCells` pasaba de nulo a lista vacía y el fantasma de los tiles no se veía.
