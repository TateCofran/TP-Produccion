---
tags: [shadow-realms, implementacion]
---

> [!info] Reporte de Claude Code
> Detalle de lo implementado por MD. El estado resumido está en [[Backlog]].

# Reporte de implementación — MD 01 a 15

Última actualización: 2026-11-16. Rama `main`, un commit por MD (el MD 09, uno por bloque). **Ningún commit está pusheado.** El seguimiento por tarea está en [[Backlog]].

- **01 Esencias por kill** — Commit: `8a31777`; Estado: ✅ Hecho. Probado en Play Mode
- **02 Sin tope de nivel** — Commit: `d19587a`; Estado: ✅ Hecho (curva pendiente de decisión)
- **03 Duplicados de tiles** — Commit: `4da6a65`; Estado: ✅ Hecho (tiles Basic pendientes de decisión). Probado en Play Mode
- **04 Modificadores** — Commit: `e098157` + O09 `cc92285`; Estado: 🟡 Lógica hecha. Falta la UI en el Editor. O09 resuelto (+30% energía)
- **05 Niebla y zoom** — Commit: `5e8d039`; Estado: 🟡 Hecho. **Conflicto con el zoom máximo**
- **06 Zonas de recompensa** — Commit: `f8bb878` + fix `0b922fa`; Estado: ✅ Hecho. El fix asigna la `RewardTable`, que había quedado vacía
- **07 Mejoras permanentes** — Commit: `de36b87`; Estado: ❌ Reemplazado y eliminado por el MD 13 (`0465fd2`)
- **08 Previews en selección** — Commit: `6bea087`; Estado: ✅ Hecho. Probado en Play Mode
- **09 A Riesgos técnicos** — Commit: `7a8a9c9` + `2805fad`; Estado: ✅ Hecho. **Revisá los textos del tutorial** (abajo). `TutorialManager` reactivado en `2805fad`
- **09 B Economía y decisiones** — Commit: `b94514f`; Estado: ✅ Hecho. Probado en Play Mode
- **09 C Combate** — Commit: `3631ad7`; Estado: ✅ Hecho. Probado en Play Mode. Incluye el arreglo pendiente del Progenitor
- **09 D Core y cámara** — Commit: `ef4a2b6`; Estado: ✅ Hecho. Probado en Play Mode
- **09 E Features nuevas** — Commit: `7bbdbdb`; Estado: ✅ Hecho. Probado en Play Mode. Disolve de niebla con alternativa (ver decisiones)
- **09 F Opcional** — Estado: ⏸️ No hecho: el MD dice que solo se hace si lo pedís. El punto 26 además está pendiente de decisión
- **10 Torretas nuevas** — Commit: `cd725a7`; Estado: ✅ Hecho. Probado en Play Mode. Modelos provisorios (ver MD 10)
- **11 Variantes de tiles** — Commit: `7262457`; Estado: ✅ Hecho. Probado en Play Mode
- **12 A Sinergias** — Commit: `6ba8c17`; Estado: ✅ Hecho. Probado en Play Mode
- **12 B+C Élites y bounty** — Commit: `5caa7d3`; Estado: ✅ Hecho. Probado en Play Mode (un solo commit: comparten `Enemy.cs`)
- **12 D Legendarios** — Commit: `083d70c`; Estado: ✅ Hecho. Probado en Play Mode salvo Primal Ground. Necesita el panel de modificadores del MD 04 para verse en el juego real
- **13 Meta-progresión y loadout** — Commit: `0465fd2`; Estado: ✅ Hecho. Probado en Play Mode. Curva aprobada (20 / 2)
- **14 A Optimización** — Commit: `c616aa4`; Estado: ✅ Hecho. Medido en build de desarrollo. La niebla no se dibuja instanciada por el SRP Batcher (ver MD 14)
- **14 B Game feel** — Commit: `49ce8f6`; Estado: ✅ Hecho. Probado en Play Mode. `tileDpsScale` aprobado en 0,85 (daño por cruce 25,5, igual que antes)
- **15 A Balance y decisiones** — Commit: `3e054db` + fix `eb249e9`; Estado: 🟡 Hecho, sin probar en Play Mode. Purifier queda en 8 (decidido)
- **15 B 30 oleadas y modificadores cada 5** — Commit: `962662e`; Estado: 🟡 Hecho, sin probar en Play Mode
- **15 C Economía dentro de la partida** — Commit: `1fa6c22`; Estado: 🟡 Hecho, sin probar en Play Mode
- **15 D+E Recorte, 10 niveles y Collapse** — Commit: `96f7792`; Estado: 🟡 Hecho, sin probar en Play Mode (un solo commit: comparten `ProgressionStore`)
- **15 F Presentación y legibilidad** — Commit: `b017f6f`; Estado: 🟡 Hecho, sin probar en Play Mode. Falta medir FPS de la onda

**Verificación general:**
- Compila sin errores después de cada MD y cada bloque.
- Los únicos warnings de compilación son los 9 `CS0414` que ya estaban antes de empezar.
- 0 scripts faltantes en las 4 escenas y en todos los prefabs.
- Desde el MD 08 las pruebas se hacen en **Play Mode**, entrando desde el Menú (porque `SoundManager` vive en Menu.unity). Antes de eso las pruebas fueron en modo Edit; los MD 01, 03, 04, 05 y 06 se repasaron después en Play Mode.
- Para que el Editor avance frames con la ventana en segundo plano, durante las pruebas puse `Application.runInBackground = true` **solo en runtime** (no queda guardado).
- Al probar el tutorial puse la PlayerPref `Tutorial_Completed = 1` en esta máquina.
- En Play aparecen 2 avisos `The referenced script (Unknown) on this Behaviour is missing!` al cargar GameScene. No hay scripts faltantes en escenas, prefabs, controllers ni assets; no encontré el origen.

Quedan sin commitear cosas que no tocan estos MD:
- `Fantasy Meter.mat` y `M_FillRed.mat` (los modifica Unity en runtime);
- `Packages/`, `Docs/`, `GDD_Revision.md`, `.mcp.json`, `Assets/Plugins/` y `ProjectSettings/Packages/`.

---

## Tus decisiones pendientes

1. **MD 02, curva de nivel:** queda lineal. El único punto de cambio es `TurretLevelData.GetLevelBonus(level)`, en `Turret/DupeSystem/ITurretDupeSystem.cs`.
2. **MD 03, tiles Basic:** subirlos de nivel no cambia nada (no tienen efecto), pero el nivel se muestra igual. Con el modificador N07 (Toxic Trail), hacen daño fijo; ese daño no escala con el nivel.
3. **MD 04, O09 Power Grid (conflicto):** el MD pide multiplicar "el radio del efecto" de la torreta Energy. `TurretEnergy` **no tiene radio**: suma energía por segundo a la barra global de modos, sin área.
   - **Resuelto:** O09 ahora da +30% de energía generada. El stat se renombró a `EnergyOutput`, `TurretEnergy.GetChargePerSecond()` lo multiplica y O09 se agregó al `otherPool` (15 modificadores).
4. **MD 05, zoom máximo (conflicto):** la cámara está a 10 de altura con 45° de inclinación y `maxZoom` = 70. La grilla de niebla con `radiusInTiles` 8 mide unos ±42 unidades. Solo con FOV es imposible verla entera: haría falta un FOV de más de 150°.
   - Dejé `minZoom`/`maxZoom` sin tocar.
   - **Opciones:** (a) un zoom que también suba la cámara en Y; (b) bajar `radiusInTiles` a unos 3 o 4; (c) aceptar que con zoom out se ven solo las zonas cercanas.
5. **MD 05, plano de niebla viejo:** el objeto `Fog` de GameScene es un cubo de 400×400 en y = -0.5, con `BoxCollider` y `FogWorldMaterialSwitcher`. Funciona como fondo, por debajo de los tiles, y no queda redundante con los fog tiles. Lo dejé tal cual. ¿Lo saco?
6. **MD 07, costos:** no cambié ningún costo existente (lista abajo). La mejora nueva Core Vitality necesitaba algún valor: le puse los de la propuesta como **provisorios**.
7. **MD 09 A, tutorial deshabilitado — resuelto:** el componente `TutorialManager` (`Managers/Tutorial`) estaba desactivado desde el commit `8148e40` (24/10). Lo reactivé en `2805fad`. Probado en Play Mode: en una partida normal (tutorial ya completado) queda inactivo y todo está permitido; con el botón Tutorial los 14 pasos avanzan con sus eventos, y Skip libera todo.
8. **MD 09 A, textos del tutorial:** el MD pedía revisarlos antes del commit. Como no estabas, los commiteé; están abajo para que los revises y te los cambio.
9. **MD 09 B, "+N cells":** `TileOptionButton` muestra el camino simple más largo entre la entrada y una salida del layout (DFS sobre las celdas Path, barato). **Con los 25 layouts actuales siempre da +5**, porque todos van del centro de un borde al centro de otro. El cálculo exacto con `IRunnerService.TryGetRouteLength` exige simular la colocación y no aporta más. Opciones: (a) dejarlo así; (b) mostrar la cantidad de celdas Path (varía de 5 a 9); (c) sacarlo.
10. **MD 09 E, disolve de la niebla:** el shader de la niebla es `Assets/Shader/Clouds.shadergraph` y **no tiene `_Dissolve`**. `FogOfWarSystem` usa `_Dissolve` (y `_DissolveDirection`) por `MaterialPropertyBlock` si el material lo tiene. Si no lo tiene, hace una animación equivalente: el fog tile se encoge desde el lado más cercano al tile colocado y se hunde, con retardo por distancia y ruido, en 0.4 s. Recién después vuelve al pool. Para el disolve real ver el checklist.
11. **MD 09 C, retroceso de cañón:** solo la Tesla tiene un hijo reconocible (`Cañon`). Basic, Fire y Sniper son modelos con huesos sin un "barrel" claro: asigná `TurretShotFeedback.barrel` en cada prefab si querés retroceso. El muzzle flash funciona en todas.
12. **MD 08 D, conflicto menor:** el MD ubica la colocación de torretas en `ShiftingWorldUI`, pero en la escena `placeWithUI` está desactivado y la hace `TurretPlacer`. El fantasma (`TurretGhostPreview`) funciona por los dos caminos.

---

## MD 01 — Esencias por kill (`8a31777`)

Hecho: `essenceReward` en `EnemyData` y en los 15 assets; `IsSummoned`/`MarkAsSummoned`; `WorldSwitchPoints` escucha kills y cambios de modo; `ResetTotals()`; popup agrupado (`batchWindow` 0.5 s, tiempo unscaled); `blue/redEssenceMultiplier`.

- **Cambiar de mundo con J no da esencias** — Verificado: ✅; Cómo: Por código: se borró el `Update` que sumaba.
- **Minion en Normal da azul, en Other da roja** — Verificado: ✅; Cómo: Prueba en modo Edit (en tu equipo la mejora roja está en nivel 5, ×1.5).
- **Llegar al core no da esencias** — Verificado: ✅; Cómo: Prueba en modo Edit.
- **Los minions invocados dan 0** — Verificado: ✅; Cómo: Prueba en modo Edit con `MarkAsSummoned`.
- **Black Knight da esencias una sola vez** — Verificado: ✅; Cómo: Por código: `OnPreDeath` + guard `_removedFromWave`.
- **ResultScene y EssenceBank igual que antes** — Verificado: ✅; Cómo: Por código: `EndRun` no cambió.
- **Reiniciar resetea a 0** — Verificado: ✅; Cómo: Prueba en modo Edit con `ResetTotals()`.

## MD 02 — Sin tope de nivel (`d19587a`)

Hecho:
- Se borraron `maxUpgradeLevel` y `MaxUpgradeLevel`.
- Se borraron los 4 scripts `TileLevelCap*` y el asset `TileLevelCapConfig`. El componente estaba en `Menu.unity` (GameObject `UpgradeSystem`) y lo saqué con el Editor.
- `Menu.unity` se reserializó con el formato de Unity 6.3, por eso el diff es grande; no hay cambios de contenido.

- **Torreta pasa de nivel 15** — Verificado: ✅; Cómo: Prueba en modo Edit: nivel 20 con daño 52.4 y multiplicador 4.8.
- No quedan referencias a `TileLevelCap*` / `MaxUpgradeLevel` — Verificado: ✅; Cómo: grep en scripts, escenas y prefabs.
- **Sin "Missing Script"** — Verificado: ✅; Cómo: Revisión de las 4 escenas y todos los prefabs.

## MD 03 — Duplicados de tiles (`4da6a65`)

Hecho:
- `Common/DupeProgression.cs` (requisito inicial 2, ×1.5 con `CeilToInt`), compartido por torretas y tiles.
- El sistema de tiles usa `TileLayout` como clave. Usé **la referencia del asset**, no `layout.name`, que es la opción que el MD permite cuando puede haber nombres repetidos.
- Sin bloqueo por mejora: se borraron `TileLevelingPermissionProvider` (estaba en `Menu.unity`, lo saqué), `TileStats`, `TileDataSO` y los 25 assets `TileData`.
- `GridGenerator`: se limpiaron los campos viejos en la escena y en `Managers.prefab`. El tile inicial no suma duplicado.
- Multiplicadores de nivel aplicados a todos los `PathCellEffect` del mismo layout.
- `slowMax` y `stunMax` aplicados.
- UI: se sacó `DontDestroyOnLoad` de `TileDupeUI` y `TurretDupeUI`. La etiqueta de cada opción muestra `"{layout}  Lv N (x/y)"` y la barra se actualiza por layout.

- **2 copias suben a nivel 2, mismos requisitos que torretas** — Verificado: ✅; Cómo: Prueba en modo Edit: tras 40 copias, torreta y tile quedan en `Lv 6 (10/18)`.
- **DPS y Slow no son duplicados entre sí, ni dos formas distintas** — Verificado: ✅; Cómo: Prueba en modo Edit.
- **Al subir de nivel, todas las copias DPS hacen más daño** — Verificado: ✅; Cómo: Prueba en modo Edit: las dos copias pasan de 10 a 12 de daño.
- Slow ≤ `slowMax`, stun ≤ `stunMax` — Verificado: ✅; Cómo: Prueba en modo Edit: slow 2 → 0.95, stun 50 → 10.
- **Reiniciar vuelve todo a nivel 1** — Verificado: ✅; Cómo: Por código: sistemas y UI se recrean con la escena y `GenerateFirst` llama a `ResetAllLevels`.
- **No hace falta comprar ninguna mejora** — Verificado: ✅; Cómo: El bloqueo está borrado.

**Nota:** desde el MD 08, los duplicados de torretas también se cuentan al **colocar** (antes se contaban al elegir la opción, aunque después canceles).

## MD 04 — Modificadores (`e098157`)

Hecho:
- `ModifierStat`, `ModifierSO` y el `GameModifiersManager` nuevo (stats sumados; propiedades calculadas; pools; `GetAvailable`; `OnModifierApplied`; recálculo de torretas; `Core.ModifyMaxHealth`).
- `ModifierWaveTrigger` (cada 3 oleadas, nunca después de la 45, pausa con `GameTime`). `NextWaveCountdownRoutine` usa `Time.deltaTime`, así que se frena con la pausa.
- `ModifierCardUI`, `ModifierPanelSelection.OpenPanel(options, cb)` / `OpenExtraPick()`, `ActiveModifiersHUD` + `ModifierIconHover`.
- `TurretDamageCalculator` aplicado en Projectile, BasicRaycastShooter, FireTurret y TeslaTurret.
- `TurretType.Sniper` y un campo nuevo `turretType` en `TurretDataSO`, asignado en las 5 torretas. No existía ningún campo de ese tipo: `type` es un string.
- Menú **Tools/Shadow Realms/Create Modifier Assets**: ya lo ejecuté y creó los 30 assets en `Assets/Scriptable Object/Modifiers/Normal|Other` (la carpeta real tiene espacio).
- En GameScene (`Managers/Game Modifier`): pools asignados (15 Normal, 15 Other) y `ModifierWaveTrigger` agregado.

Integraciones y detalles por modificador:

- **N01, O01, N14** — Integración: Velocidad de la barra en `ShiftingWorldMechanic`
- **N02, O02, N14** — Integración: Cantidad de opciones, limitada por la cantidad de botones
- **N03** — Integración: Reroll; Nota: Necesita un botón en el Editor
- **N04, N05, N06** — Integración: `PathEffectManager`
- **N07** — Integración: Celdas sin efecto hacen daño
- **N08** — Integración: El slow y el stun duran X s más; Nota: Se suma a la duración de cada aplicación
- **N09, O10** — Integración: Duplicado extra
- **N10** — Integración: Velocidad de los enemigos
- **N13, O13, O15** — Integración: Esencias
- **N15** — Integración: Carga la barra de tiles al cambiar a Normal
- **O06** — Integración: Wildfire; Nota: Radio de contagio `spreadRadius` 2.5, configurable
- **O07** — Integración: Tesla; Nota: +1 objetivo
- **O08** — Integración: Deadeye; Nota: Cada 4.º disparo de la Sniper hace daño x2
- **O11, O12** — Integración: Ejecutar / Boss Hunter; Nota: Solo daño de torretas
- **O14** — Integración: Blood Price
- **O15** — Integración: Horde Bounty; Nota: Cuenta y spawn reales, vía `WaveManager.EnemyCountMultiplier`

- **Al terminar la oleada 3 se pausa y aparecen 3 cards** — Verificado: 🟡; Cómo: Lógica verificada. **Necesita el panel en el Editor** (checklist).
- **En modo Other solo salen modificadores O** — Verificado: ✅; Cómo: Prueba en modo Edit con `GetRandomAvailable`.
- **Un modificador elegido no vuelve a salir** — Verificado: ✅; Cómo: Prueba en modo Edit.
- **O03 + O14 = +55% de daño** — Verificado: ✅; Cómo: `turretDamageMultiplier` = 1.55 en modo Edit.
- **N10 hace más lentos a los enemigos** — Verificado: ✅; Cómo: ×0.92 en modo Edit; se aplica en `Enemy.Update`.
- **O15 da más enemigos reales y ×2 esencias** — Verificado: ✅; Cómo: ×1.3 y ×2 en modo Edit; afecta a `SpawnManager` y a `WaveManager`.
- **Después de la oleada 45 no aparece el panel** — Verificado: ✅; Cómo: Por código: `IsLastWave()`.
- **Íconos en el HUD** — Verificado: 🟡; Cómo: Código listo. **Necesita el HUD en el Editor.**
- **Al reiniciar no queda ningún modificador** — Verificado: ✅; Cómo: Prueba en modo Edit con `ResetRun`; el manager se recrea con la escena.

## MD 05 — Niebla y zoom (`5e8d039`)

Hecho:
- `GridGenerator.OnTilePlaced`, `TileFootprint` (= 5, los 25 layouts son 5×5 de tamaño 1), `TileGap`, `InitialLayout`, `PlacedTileCount` y `GetPlacedTile`.
- `FogOfWarSystem`: grilla con pool, expansión, revelado por superposición, cambio de material con `sharedMaterial`, `OnFogRevealed` y la esencia de N11.
- Layer **Fog** creada (índice 10).
- GameObject `FogOfWar` en GameScene con los materiales `M_Blue` / `M_Red` del plano viejo.
- Sin prefab de niebla asignado, usa un quad generado en runtime.
- `CameraController`:
  - zoom suave con tiempo unscaled;
  - ignora el scroll sobre la UI;
  - expone `ZoomNormalized` y `OnZoomChanged`;
  - mantiene Q/R;
  - escribe el FOV en el `CinemachineCamera` del mismo objeto y en la `Camera`.
- Los spawn points son celdas de exit de tiles ya colocados, así que la niebla nunca los tapa.

- **Niebla alrededor del tile inicial** — Verificado: ✅; Cómo: Prueba en modo Edit: 288 fog tiles (17×17 menos el inicial).
- **Colocar un tile quita la niebla que tapa** — Verificado: ✅; Cómo: Prueba en modo Edit: revela 1, y 2 con superposición parcial; la grilla se expande.
- **La niebla no intercepta clicks** — Verificado: ✅; Cómo: Por código: los colliders se desactivan y se destruyen, y la colocación usa la layer `Cell`.
- **La niebla cambia de material con el mundo** — Verificado: ✅; Cómo: Por código (`WorldState.OnWorldChanged`). Falta verlo en Play Mode.
- **Zoom suave; no hace zoom sobre la UI** — Verificado: 🟡; Cómo: Por código. Falta probarlo en Play Mode.
- **N11 suma esencia azul al revelar** — Verificado: ✅; Cómo: Por código, vía `AddBlueEssence`. El HUD se sincroniza con `SetTotals`.
- **FPS** — Verificado: ❌; Cómo: No medí con el Profiler. Son unos 300 quads con material compartido.

## MD 06 — Zonas de recompensa (`f8bb878`)

Hecho:
- `RewardType`, `RewardTableSO` (asset en `Assets/Scriptable Object/Rewards/RewardTable.asset` con los pesos del MD), `RewardZone` (LineRenderer en loop con pulso y un ícono opcional) y `RewardZoneSystem`.
- Spawn, visibilidad por zoom o N12, reclamo, entrega con fallback, toast y VFX/SFX opcionales.
- GameObject `RewardZones` en GameScene con sus refs.
- Sin prefab, crea la zona en runtime con material `Sprites/Default`.

- **3 zonas al inicio; ocultas con zoom in** — Verificado: ✅; Cómo: Prueba en modo Edit: 3 zonas entre 2 y 6 tiles, ocultas.
- **Llegar con el camino da la recompensa y la zona desaparece** — Verificado: ✅; Cómo: Prueba en modo Edit.
- **Ninguna zona aparece sobre un tile colocado** — Verificado: ✅; Cómo: Solo usa celdas con niebla y descarta las que se superponen.
- `GetRandomCandidateSet` no cambia — Verificado: ✅; Cómo: No se tocó.
- **N12: siempre visibles y +50%** — Verificado: ✅; Cómo: Prueba en modo Edit: 25 → 38.
- **Cada 5 oleadas aparece una zona nueva si hay menos de 3** — Verificado: ✅; Cómo: Por código (`OnWaveEnded`).

## MD 07 — Mejoras permanentes (`de36b87`)

Hecho:
- `UpgradeLvlCapTile.asset` pasó a **Swift Builder** (`upgrade_tileBarSpeed`, 3 niveles, +10% por nivel, se suma a N01).
- `UpgradeTileDupeSystem.asset` pasó a **Treasure Seeker** (`upgrade_rewardZoneBonus`, 3 niveles, +20% por nivel, se suma a N12).
- More Essences pasó a "per kill"; los IDs no cambiaron.
- Mejora nueva **Core Vitality** (`upgrade_coreHealth`, categoría nueva `General`, 5 niveles, +2 de vida por nivel, la lee `Core.Start`).
- Compra con las dos monedas permitida para `General` (la validación existente ya solo restringe Lab y Workshop). Agregada al `UpgradeRepository`.
- Los niveles que hubieras comprado con los IDs viejos (`UpgradeLvlCapTile`, `UpgradeTileDupeSystem`) no se migran.

- **Laboratory sin Lvl Cap ni Tile Dupe System** — Verificado: ✅; Cómo: El repositorio lista More Normal Essences, Swift Builder y Treasure Seeker.
- **More Essences dice "per kill"** — Verificado: ✅; Cómo: Assets actualizados.
- **Tabla de ingresos y costos** — Verificado: ✅; Cómo: Abajo.
- **Core Vitality sube la vida inicial** — Verificado: 🟡; Cómo: Por código. **Necesita una lista General en el menú** (checklist).

### Ingresos esperados por partida

Base sin mejoras ni O15. Se calculó con `WaveList` × `essenceReward`, sin minions invocados y sin zonas de recompensa (que suman unos 25 por zona). El reparto azul/rojo depende del tiempo en cada modo; la tabla supone 50/50.

- **Oleada 15 (14 completas)** — Esencias totales: 316; Azul (≈50%): ~158; Rojo (≈50%): ~158
- **Oleada 30 (29 completas)** — Esencias totales: 1582; Azul (≈50%): ~791; Rojo (≈50%): ~791
- **Oleada 45 (44 completas)** — Esencias totales: 4348; Azul (≈50%): ~2174; Rojo (≈50%): ~2174
- **Victoria (45 completas)** — Esencias totales: 4698; Azul (≈50%): ~2349; Rojo (≈50%): ~2349

Los costos actuales son planos y muy bajos para estos ingresos: Lvl Cap 15, More Essences 5, Tile Dupe 10, mejoras de torreta 15. Con una partida a la oleada 15 se compraba casi todo.

### Costos propuestos (por nivel, **sin aplicar**)

- **Swift Builder** — Moneda: Azul; Nv1: 60; Nv2: 120; Nv3: 200; Total: 380
- **Treasure Seeker** — Moneda: Azul; Nv1: 50; Nv2: 100; Nv3: 170; Total: 320
- **More Normal Essences** — Moneda: Azul; Nv1: 30; Nv2: 60; Nv3: 100; Nv4: 150; Nv5: 210; Total: 550
- **Turret Damage** — Moneda: Rojo; Nv1: 40; Nv2: 70; Nv3: 110; Nv4: 160; Nv5: 220; Total: 600
- **Turret Fire Rate** — Moneda: Rojo; Nv1: 40; Nv2: 70; Nv3: 110; Nv4: 160; Nv5: 220; Total: 600
- **Turret Range** — Moneda: Rojo; Nv1: 40; Nv2: 70; Nv3: 110; Nv4: 160; Nv5: 220; Total: 600
- **More Other World Essences** — Moneda: Rojo; Nv1: 30; Nv2: 60; Nv3: 100; Nv4: 150; Nv5: 210; Total: 550
- **Core Vitality (provisorio, ya aplicado)** — Moneda: Azul + Rojo; Nv1: 40+40; Nv2: 80+80; Nv3: 130+130; Nv4: 190+190; Nv5: 260+260; Total: 700+700

Totales del árbol: unas **1950 azules** y **3050 rojas**. Eso equivale a unas 2 o 3 partidas que lleguen a la oleada 30, o a unas 12 que mueran en la 15, para completarlo.

## MD 08 — Previews en selección y colocación (`6bea087`)

Hecho:
- **Íconos de tiles:** `Tiles/UI/TileIconGenerator` (textura de 16 px por celda, `FilterMode.Point`, cacheada por layout) con los colores de `TileIconPalette` (asset en `Assets/Scriptable Object/Tiles/`). Borde blanco en la entrada, punto blanco en las salidas.
- **Botones:** `Tiles/UI/TileOptionButton` y `Turret/UI/TurretOptionButton` (preview, nombre chico, "Lv X", barra de copias, badge "LEVEL UP!" y tooltip). El tooltip lo dibuja `UI/OptionTooltip`, que se crea solo si no existe. `ShiftingWorldUI` usa `Bind` si el botón tiene el componente y si no, el texto de antes.
- **Íconos de torretas:** campo `icon` en `TurretDataSO` y menú **Tools/Shadow Realms/Bake Turret Icons** (y "(Force)"). Ya lo corrí: 5 PNG en `Assets/Sprites/TurretIcons/` asignados a los 5 assets.
- **Fantasma de tile:** `GridGenerator.TryGetPlacementForExit` reutiliza `TryFindPlacement` (nada duplicado) y devuelve `TilePlacementInfo`. `GhostLayoutInstantiator` usa los mismos prefabs de celda, pero sin colliders ni componentes de gameplay. `TileGhostPreview`:
  - cachea por layout, rotación y flip;
  - entra con escala 0.9 → 1 y alpha 0 → 0.6 en 0.12 s unscaled;
  - ilumina la zona de recompensa con "Reward!" y su ícono;
  - con N11 muestra "+N".
- **Shader y layer:** `Shader/Ghost/GhostFresnel.shader` (URP unlit transparente con fresnel), material `Assets/Materials/Ghost/M_Ghost.mat` y layer **Ghost** (11), que `cellLayers` excluye.
- **Botones de salida:**
  - flecha rotada según la dirección de salida, más el mini ícono del tile;
  - hover muestra el fantasma;
  - Tab y Shift+Tab recorren las salidas y Enter confirma;
  - click derecho o Escape cancela, como antes.
- **Fantasma de torreta:** `Turret/Ghost/TurretGhostPreview` sigue al mouse por las celdas, verde en las libres y rojo en las ocupadas, con el círculo de rango del nivel actual. `CellSlot.GetPlacementPose` sale de `TryPlace`.
- **Arreglos:**
  - el duplicado de torreta se suma recién al colocar;
  - cancelar vuelve a abrir el panel (antes, con `TurretPlacer`, la elección quedaba trabada);
  - el panel se cierra en el acto, sin las esperas de 1.5 s.

- **3 imágenes de layouts con colores, nombre y nivel chicos** — Verificado: ✅; Cómo: Play Mode + captura
- **Íconos de torretas** — Verificado: ✅; Cómo: Play Mode + captura (5 íconos generados)
- **Fantasma exacto; el tile real coincide** — Verificado: ✅; Cómo: Play Mode: 25 de 25 celdas con la misma posición y rotación
- **El fantasma no se clickea ni afecta enemigos** — Verificado: ✅; Cómo: 0 colliders, 0 `CellSlot`, 0 `PathCellEffect`, layer Ghost
- **Fantasma de torreta verde/rojo con rango** — Verificado: 🟡; Cómo: Pose idéntica a la real (error 0). El tinte por hover no se probó con el mouse real
- **Cancelar no suma duplicado** — Verificado: ✅; Cómo: Play Mode
- **El panel de torretas se cierra en el acto** — Verificado: ✅; Cómo: Play Mode

## MD 09 — Game feel y pulido

Todo lo nuevo está en `Assets/Scripts/Feedback/`. Los valores globales (shake, cámara lenta, flash, orbes, chime y hits) están en `Assets/Resources/FeedbackSettings.asset` (clase `FeedbackSettings`, que se carga sola). El feedback de UI usa tiempo unscaled; el del mundo, tiempo escalado.

### A. Riesgos técnicos (`7a8a9c9`)
- **`ModalPanelQueue`** (en `Managers/ModalPanelQueue`): `Enqueue(open, isOpen, prioridad)`. Abre de a un panel, con prioridad modificador > extra pick > tiles/torretas. Tiles, torretas, modificadores y extra pick pasan todos por la cola. Mientras hay un modificador abierto, las barras de modo esperan en 100.
- **`Core/Log.cs`**: `Log.Info` / `Log.Warn`, con `[Conditional("UNITY_EDITOR")]` y formato `[Clase] mensaje`. Reemplazó 34 `Debug.Log` de código frecuente (dupes, barras, cambio de mundo, colocación, oleadas, niebla, zonas). Se borraron 4 logs basura de `TurretDupeUI` que no tenían prefijo.
- **Tutorial:**
  - eventos nuevos `RaiseModifierChosen`, `RaiseRewardClaimed` y `RaiseZoomedOut` (este último cuando el zoom pasa 0.8);
  - 5 pasos nuevos;
  - el paso viejo "Essences Per World Switch" quedó desactualizado por el MD 01 y lo reemplacé por "Essences Per Kill".

- **Nunca dos paneles a la vez** — Verificado: ✅; Cómo: Play Mode: con las dos barras en 100 se abre solo tiles; torretas espera y se abre al colocar el tile. Orden por prioridad comprobado
- **Un build de desarrollo no muestra logs frecuentes** — Verificado: ✅; Cómo: Por código: `Conditional("UNITY_EDITOR")`
- **El tutorial cubre las mecánicas nuevas** — Verificado: ✅; Cómo: Play Mode: los 14 pasos avanzan en orden (`TutorialManager` reactivado en `2805fad`)

**Textos del tutorial para revisar** (en `TutorialManager.BuildSteps`):

- **Paso 3** — Título: Fog Of War; Texto: The land around your path is hidden by fog. Every tile you place clears the fog under it. Zoom out with the MOUSE WHEEL (or R) to see more of the map.; Avanza con: Zoom out
- **Paso 4** — Título: Place Your First Tile; Texto: Choose a tile and place a path. Hover an exit arrow to preview where the tile will go.; Avanza con: Tile colocado
- **Paso 5** — Título: Tile Copies; Texto: Every time you place a tile you already own, it gets a copy. Collect enough copies and that tile levels up: all of its cells deal more damage, slow more or stun longer. The bar under each option shows its copies.; Avanza con: Continue
- **Paso 6** — Título: Reward Zones; Texto: Golden squares inside the fog are reward zones. Place a tile over one to claim it: essences or an extra modifier.; Avanza con: Continue
- **Paso 12** — Título: Essences Per Kill; Texto: Every enemy you kill gives essences. In the Normal World you earn blue essences, in the Other World red essences. They are your XP: blue fills the Normal bar (tiles), red fills the Other World bar (turrets).; Avanza con: Continue
- **Paso 13** — Título: Modifiers; Texto: Every few waves you will choose one modifier out of several cards. Modifiers last the whole run. The cards depend on the world you are in.; Avanza con: Continue

Los pasos de modificador y de zona son "Continue", porque el tutorial termina después de la primera oleada y no llega a ofrecer ninguno. Los eventos `ModifierChosen` y `RewardClaimed` quedan disponibles por si se reordena.

### B. Economía y decisiones (`b94514f`)
- **`EssenceOrbFX`** (en el Canvas del HUD):
  - cada kill que da esencias manda un orbe con pool por una bezier con control arriba, en 0.5–0.7 s con ease-in;
  - es una gota azul en Normal o una llama roja en Other, para no depender del color;
  - máximo 20 orbes; los que sobran se suman al último;
  - al llegar, el contador hace un punch de 1.15 en 0.1 s y recién ahí suma. Para que el HUD no salte, `EssencePopupUI` lleva la cuenta de lo que está "en vuelo".
  - Las ganancias externas (zonas, N11) siguen usando el popup de texto.
- **`EssenceChime`**: pitch +0.05 por kill dentro de 1 s, con tope de +0.5. No había SFX de esencia: genera un chime en runtime, enrutado al grupo `SFX` del mixer. Se puede asignar un clip.
- **"+N cells"** en `TileOptionButton` (ver decisión 9).
- **`UIController`**: texto "Modifier in N waves", que pulsa cuando falta 1. Lo calcula `ModifierWaveTrigger.WavesUntilNextOffer()`. Se oculta si no hay panel de modificadores, si no quedan modificadores o después de la última oferta.

- **Cada kill manda un orbe del color/ícono y el número sube al llegar** — Verificado: ✅; Cómo: Play Mode + captura; real 4, mostrado 0 hasta que llegan
- **Aviso de modificador en el HUD** — Verificado: ✅; Cómo: Play Mode ("Modifier in 3 waves" y pulso con 1). Necesita el panel de modificadores para aparecer en el juego real

### C. Combate (`3631ad7`)
- **`HitFlash`**, en los 15 prefabs de enemigos:
  - emisión blanca de 0.06 s por `MaterialPropertyBlock` y punch de 1.08 en 0.08 s;
  - como máximo un flash cada 0.05 s;
  - activa `_EMISSION` en instancias del material; para que esa variante entre en el build, `FeedbackSettings` referencia `M_LitEmissionVariant`.
- **`EnemyDeathFeedback`**: VFX de muerte por zona con `VfxPool`. Los prefabs nuevos están en `Prefabs/Effects/Death/` (goblin verde, esqueleto hueso, vampiro carmesí), más grandes para Big, MiniBoss y Boss. **No hay shader de disolve en el proyecto**, así que el enemigo vuelve al pool como antes.
- **`TurretShotFeedback`**:
  - retroceso del cañón y muzzle flash con pool en `BasicProjectileShooter`, `BasicRaycastShooter`, `FireTurret` y `TeslaTurret`;
  - trazado de 0.05 s en la Sniper;
  - `LineRenderer` con ruido entre los saltos de la Tesla.
- **`DamageNumbers`**: textos con pool y máximo 40. Los golpes de más del 30% de la vida máxima salen más grandes y en naranja. `DamageTextPopup` ahora sirve para texto 3D y de UI.
- **`BossFeedback`**:
  - banner "BOSS: nombre" de 2 s;
  - pan de cámara suave al spawn y vuelta;
  - barra de vida grande arriba;
  - al morir, cámara lenta de 0.3 s a 0.3x (`GameTime.RequestSlowMotion`, nuevo) y shake fuerte.

- **Cada golpe se nota (flash y punch)** — Verificado: ✅; Cómo: Play Mode + captura
- **Las muertes tienen VFX** — Verificado: ✅; Cómo: Play Mode (`VFX_Death_Skeleton` en el pool)
- **Los bosses tienen banner y barra** — Verificado: ✅; Cómo: Play Mode + captura; la barra baja a 0.60 tras el 40% de daño
- **Cámara lenta y shake al morir el boss** — Verificado: ✅; Cómo: timeScale 0.3 y trauma 0.9; se libera a 1

Bugs encontrados en la prueba y corregidos:
- el primer golpe tras reaparecer del pool no generaba número (`EnemyHealth.OnHealthReset`, nuevo);
- el VFX de muerte no salía porque el enemigo vuelve al pool antes de `OnDied`.

### D. Core y cámara (`ef4a2b6`)
- **`CameraShake`** en Main Camera:
  - shake por trauma (`AddTrauma`) que decae, con offset Perlin;
  - se aplica solo durante el render (`beginCameraRendering` / `endCameraRendering`), así no pelea con `CameraController` ni con el pan;
  - intensidad desde `FeedbackSettings` y la PlayerPref `Options_CameraShake` (lista para el bloque F).
- **`CoreHitFeedback`**:
  - viñeta roja de 0.3 s como overlay de UI, porque la escena no tiene un Volume con viñeta para el core;
  - shake corto y pulso del texto de vida en `UIController`;
  - con 3 de vida o menos, la viñeta queda tenue y fija.

- **Un golpe al core tiene viñeta y shake** — Verificado: ✅; Cómo: Play Mode + captura; con vida 3 la viñeta queda en 0.28

### E. Features nuevas (`7bbdbdb`)
- **Niebla:** disolve en 0.4 s con dirección y ruido (decisión 10).
- **Zonas de recompensa:**
  - el borde ya pulsaba;
  - al reclamar: haz vertical de 0.6 s, burst de partículas del color de la recompensa (`Prefabs/Effects/Feedback/VFX_RewardBurst`), toast con lo ganado (se crea en el HUD si no está asignado) y un SFX por `RewardType` (clip por tipo o tono generado con pitch distinto).
- **`LevelUpFeedback`**: con `OnTurretLevelUp` / `OnTileLevelUp`, todas las instancias del tipo o layout hacen flash a la vez, aparece un "Lv X" flotante sobre cada una y suena un SFX con pitch que sube con el nivel.
- **Cambio de mundo:**
  - cámara lenta de 0.15 s a 0.3x;
  - aberración cromática y distorsión de 0.2 s (`WorldShiftPostFX`, Volume global creado en runtime);
  - crossfade de 0.5 s con barrido de low-pass en `ShiftingWorldAudio`.
  - Si apretás J durante el cooldown, el anillo hace shake y suena un buzz de "no disponible".
- **Cards de modificadores:** entrada escalonada (0.08 s, escala 0.8 → 1 y alpha), hover a 1.05 con brillo del color del modo, y al confirmar la elegida crece mientras las otras se desvanecen. Todo unscaled.
- **Colocación de tiles:** **no había ningún `TilePlacementSequencer` en la escena**, así que las celdas no se animaban. Lo agregué al `GridManager`. Ahora cada celda cae con rebote y polvo (`VFX_TileDust`), escalonada por distancia a la entrada.

- **La niebla se disuelve** — Verificado: ✅; Cómo: Play Mode (variante de transformación)
- **Las zonas tienen haz al reclamarse** — Verificado: ✅; Cómo: Play Mode + captura (haz, burst, toast)
- **Level up con flash en todas las instancias** — Verificado: ✅; Cómo: Play Mode: 52 renderers, etiqueta y pitch 1.08
- **Cambio de mundo con cámara lenta y crossfade** — Verificado: ✅; Cómo: Play Mode: timeScale 0.3 y vuelta a 1; peso del volume 0; low-pass vuelve a 22 kHz
- **Cards con entrada, hover y confirmación** — Verificado: ✅; Cómo: Play Mode con un panel temporal
- **Las celdas caen con rebote y polvo** — Verificado: ✅; Cómo: Play Mode + captura (25 celdas animando)

### FPS (Profiler)
Oleada más densa (**41, 200 enemigos**), velocidad **x3**, 12 torretas, vida infinita, todo el feedback activo. Muestras del `ProfilerRecorder` "Main Thread", 4000 frames en el **Editor**:

- **7.3 ms (~136 FPS)** — p50: 5.6 ms; p95: 12.7 ms; p99: 15.5 ms; Frames > 16.7 ms: 17; Frames > 33 ms: 4

Los 4 picos coinciden con capturas de pantalla y comandos del MCP que mandé durante la medición. Es una medición en el Editor; conviene repetirla en un build de desarrollo.

## MD 10 — Torretas nuevas (`cd725a7`)

El juego pasa de 5 a 13 torretas. Los assets están en `Assets/Scriptable Object/Turrets/Turrets/` y los prefabs en `Assets/Prefabs/Turrets/`; todas quedaron en `Database.asset` y con ícono. Se generan con **Tools/Shadow Realms/Create New Turrets (MD 10)** (`Editor/NewTurretsCreator.cs`), que se puede volver a correr.

**Modelos:** no hay modelos de catapulta, balista ni estandarte en el proyecto (`PolygonDungeonRealms` solo trae 5 prefabs de escenario). Cada torreta reutiliza uno de los 5 modelos existentes, con materiales tintados propios (`Assets/Materials/Turrets/`) y alguna pieza extra: el estandarte del War Banner, la hoja de la Guillotine y la cúpula del Warden. Son provisorios.

- **Mortar** — Base: Fire; Implementación: `MortarTurret` + `MortarProjectile` (parábola al punto del suelo, daño en área con `TurretDamageCalculator`, círculo de impacto durante el vuelo) + `MinRangeTargeting` (2.5)
- **Ballista** — Base: Sniper; Implementación: `BallistaTurret`: perforación en línea con −10% por enemigo previo (mínimo 50%). Targeting `PriorityTargeting.MostAdvanced` (enemigo más adelantado en la ruta)
- **Rift Cannon** — Base: Tesla; Implementación: `BasicRaycastShooter` + `RiftCannonTurret` (`IDamageMultiplierProvider`): +8%/s en el mismo mundo, tope +200%, descarga al cambiar de mundo, emisivo según la carga
- **War Banner** — Base: Basic; Implementación: `WarBannerAura`: cada 0.5 s busca torretas en 2.5 celdas y registra `TurretStats.AddExternalBuff`. Varios banners **no se suman** (se toma el mayor). +3% de daño y +2% de cadencia por nivel
- **Purifier** — Base: Tesla; Implementación: `PurifierTurret`: rayo continuo, tick cada 0.2 s (`fireRate` 5, `damage` = DPS). x3 contra escudo de vida; contra la invulnerabilidad de `LinkedShield` hace el 100% con `DamageFlags.IgnoreInvulnerable`. Targeting `Shielded`
- **Guillotine** — Base: Sniper; Implementación: `GuillotineTurret`: `damage` del asset = % de vida máxima (8), 4% contra bosses, +0.5% por nivel. Targeting `HighestMaxHealth`
- **Reaper** — Base: Basic; Implementación: `ReaperTurret`: marca `Enemy.LastHitSource` solo si su golpe mata; `WorldSwitchPoints` multiplica por +100% (+10% por nivel). Guadaña breve en cada kill
- **Warden** — Base: Energy; Implementación: `WardenAura` + `WardenRegistry`: protege en 2.5 celdas (+0.25 por nivel). `Ability_DisableTowersEMP` y `Ability_DestroyRandomTurretOnLowHP` lo consultan y muestran un VFX de "bloqueado"

Otros cambios:
- `TurretType` tiene los 8 tipos nuevos. Las de soporte usan `type = support`, así `Turret` no exige shooter.
- `EnemyHealth`: `TakeDamage(float, DamageFlags)`, sin romper la firma vieja. `HasShield` = invulnerable o escudo de vida (`ShieldExtra`, que se descuenta primero al recibir daño).
- `TurretTargeting`: hooks `IsValidTarget` / `PriorityScore` para las subclases.
- `TurretInfoPanel`: texto `ExtraInfo` arriba del panel con buffs del banner, protección del Warden, carga del Rift y los datos propios de cada torreta (`ITurretInfoProvider`).
- `TurretDupeUI.GetTurretData`: si una torreta todavía no tiene copias, devuelve nivel 1 con 0/2 en lugar de 0/0.

**Diferencia con el MD:** el MD trata a `ShieldOnLowHP` como una invulnerabilidad, pero en el código ese escudo es un boost de vida (`TryApplyShieldAuraBoost`), igual que `ShieldAura`. El Purifier lo trata como escudo de vida (x3). La única invulnerabilidad real es la de `LinkedShield`.

- **Las 8 se eligen en el panel, se colocan y suben de nivel** — Verificado: ✅; Cómo: Play Mode: aparecen en el panel; las 8 colocadas y en nivel 2 tras 2 duplicados
- **Mortar no dispara a enemigos pegados y hace área** — Verificado: ✅; Cómo: Play Mode: sin objetivo a 1.2 u; la explosión daña al del centro y al vecino a 1 u, no al de 4 u
- **Ballista daña a toda la fila** — Verificado: ✅; Cómo: Play Mode: 3 enemigos en línea reciben 100/90/80%; el de afuera, 0
- **Rift Cannon crece y se resetea** — Verificado: ✅; Cómo: Play Mode: +200% tras 60 s, 0% al cambiar de mundo, +3% medio segundo después
- **War Banner: buff visible y no se suma** — Verificado: ✅; Cómo: Play Mode: +18%/+12% en nivel 2, visible en el panel; con 2 banners el multiplicador queda igual
- Purifier daña al Nigromante con `LinkedShield`; el resto no — Verificado: ✅; Cómo: Play Mode: un golpe normal de 500 hace 0; 5 ticks del Purifier hacen 12.7
- **Guillotine saca un % visible a un boss** — Verificado: ✅; Cómo: Play Mode: 4.5% al Boss Goblin (45 de 1000), 8.5% a un Heavy (nivel 2)
- **Reaper da el doble de esencias** — Verificado: ✅; Cómo: Play Mode: kill normal 2, kill del Reaper 4
- **Warden: el Ángel Caído no desactiva ni destruye dentro del radio** — Verificado: ✅; Cómo: Play Mode: la torreta protegida no se desactivó ni se destruyó en 3 intentos; las demás sí
- **Las 13 torretas tienen ícono** — Verificado: ✅; Cómo: `Bake Turret Icons`: 13 sprites

---

## MD 11 — Variantes de tiles (`7262457`)

- 10 layouts nuevos en `Scriptable Object/Tiles/Special` (ForkT, DeadEnd, Serpent, Plaza, Hybrid-SlowDps, Hybrid-StunDps, UpDPS-Normal, UpSlow-Other, UpExposure, LeftAntiHeal) y prefabs `PathExposure` / `PathAntiHeal`. Menú `Tools/Shadow Realms/Create Tile Variants (MD 11)`.
- Espejos: `TileLayout.mirrorOf` / `DupeKey`. Comparten duplicados y se desbloquean con su original.
- Dead End: nunca cierra el último carril; da 15 esencias con orbe.
- Bloqueados por mundo: inactivos y desaturados en el otro mundo, ×2 en el suyo.
- Exposure: el enemigo pasa a ser targeteable. Anti-heal: bloquea `Heal`.

**Pares espejados**: Right → Left, RightDPS → LeftDPS, RightSlow → LeftSlow, RightStun → LeftStun, Up-Right → Up-Left, Up-RightDPS → Up-LeftDPS, Up-RightSlow → Up-LeftSlow, Up-RightStun → Up-LeftStun.

## MD 12 — Sinergias, élites, bounty y legendarios

### A. Sinergias (`6ba8c17`)
- `SynergyTableSO` (13 reglas, `Scriptable Object/Synergy/SynergyTable.asset`), `TurretSynergy`, `SynergyService`.
- Probado: Tesla junto a un tile Stun muestra "+30% damage vs stunned" en el fantasma y en el panel; daño 10 → 13 contra aturdido; colocar el tile Stun después activa la sinergia de la Tesla ya puesta.

### B. Élites (`5caa7d3`)
- `EliteSpawnRules` (0% / 6% / 12% por zona), afijos Hasted, Armored, Regenerating, Shielded y Splitter. Aura de color y etiqueta con el prefijo.
- Probado: tasas 0,00% / 6,08% / 11,74% en 20.000 tiradas; 0 en bosses. Big2 normal da 6 esencias, élite 18 (×3). Splitter genera 2 Minion2 summoned.

### C. Bounty (`5caa7d3`)
- `BountySpawner` (desde la oleada 4, 15%, no en oleadas de boss), `BountyMarker` (vida ×2, velocidad ×1,4, dorado), `OffscreenIndicator`.
- Probado: toast, flecha en el borde, al morir +30 esencias, al llegar al core no hace daño (10/10 con la vida infinita apagada).
- Nota: el bounty es un Sprint, y los Sprint solo se pueden atacar en su mundo (regla existente).

### D. Legendarios (`083d70c`)
- 6 `ModifierSO` en `Modifiers/Legendary`. `LegendaryTrigger` en las oleadas 15 y 30, con prioridad `Legendary` (3) en `ModalPanelQueue`. Cards con marco dorado y partículas (`LegendaryCardFX`). En el HUD van primero y con marco dorado.
- Probado (con un panel armado en runtime porque la escena no tiene `ModifierPanelSelection`): después de la 15 abre primero el legendario (2 opciones) y luego el común.
  - Unified Ground: dos layouts DPS distintos con 1 copia cada uno quedan en un Lv 2 compartido.
  - Cartographer: revela 24 tiles de niebla, recompensas ×2, zonas siempre visibles.
  - Rift Walker: cooldown 5 s → 1 s.
  - Worldless: multiplicador fuera de su mundo 0,8 → 1,3.
  - Arsenal: colocar una torreta suma 1 copia a los otros tipos colocados, sin recursión. Solo al colocar, no con copias gratis.
  - Primal Ground: implementado, **sin probar en Play Mode**.

## MD 13 — Meta-progresión y loadout (`0465fd2`)

- Eliminado: todo `Upgrades/` y `Scriptable Object/Upgrades/`. Los archivos de tope de nivel ya no existían. Se limpiaron `Core`, `TurretStats`, `TurretOptionButton`, `RewardZoneSystem`, `WorldSwitchPoints` y `ShiftingWorldMechanic`. Menu: se sacaron `UpgradeListUI`, `UpgradeDetailUI`, `UpgradeSystemBootstrap` y `EssenceDisplayUI` de la escena antes de borrar los scripts. Ningún "Missing Script" en escenas ni prefabs (verificado con `GetMonoBehavioursWithMissingScriptCount`).
- Datos: `UnlockTableSO`, `XpCurveSO`, `ProgressionStore`, `LoadoutStore`, `RunLoadout`. `ProgressionSettings` vive en `Resources` (une tabla, curva, tabla de sinergias y tiles de respaldo). Menú `Tools/Shadow Realms/Create Progression Assets (MD 13)` y `Reset Progression`.
- **Todos los assets de la tabla existen** (26 tiles, 13 torretas, 36 modificadores).
- `EssenceBank` quedó como fachada de `ProgressionStore` (lo que menos rompe). Migración: las keys viejas (108 azules / 82 rojas en tu PC) pasaron a XP una sola vez y se borraron → Normal Lv 3, Other Lv 2.
- Menu: Laboratory → **Progression** (dos barras "Lv X — a / b" y la ruta de los próximos 3 niveles con siluetas). Workshop → **Loadout** (modo "Save"). Play abre el Loadout como overlay (Start / Back) antes de cargar la escena.
- Paso de tutorial: la primera vez, el Loadout muestra un texto guía arriba. Se marca como visto al apretar Start.
- Probado en Play Mode:
  - Jugador nuevo: mazo Up / Left / UpDPS + Basic / Fire / Tesla; 5 modificadores por modo.
  - Máximo 5 por columna, las bloqueadas no entran, Start desactivado con menos de 3.
  - GridGenerator solo ofrece tiles del mazo (y sus espejos). Respaldo: con un mazo de solo Dead End y un carril, aparecen Up y Left y se loguea el warning.
  - Torretas: 50 armados de opciones, 0 duplicados y 0 fuera del mazo.
  - Fin de partida +300 / +200: Normal 108 → 408 (Lv 4), Other 82 → 282 (Lv 4). ResultScene anima las barras, 3 level ups con flash y sonido, 5 cards (UpStun, Shock Stones, Mortar, Ballista, Executioner).
  - Lo nuevo aparece en el Loadout y en el pool de modificadores.

### Calibración de la curva

Esencias esperadas por partida (solo kills, `WaveList.asset` + `essenceReward`, 50/50 entre modos → por barra):

- **Oleada 15** — Total: 421; Por barra: ~210
- **Oleada 30** — Total: 1.834; Por barra: ~917
- **Gana (45)** — Total: 4.698; Por barra: ~2.349

Con los valores del MD (`baseXp` 100, `exponent` 1,4) el nivel 10 cuesta 9.240 XP: unas 12 partidas con el perfil de abajo, y el máximo (29.960 XP) ~24. **Aprobado**: `baseXp` 20, `exponent` 2 en el asset (el código conserva 100 / 1,4 como default).

- **Normal Lv 10** — XP: 5.700; Partidas (perfil mixto*): ~8
- **Other Lv 14 (máximo)** — XP: 16.380; Partidas (perfil mixto*): ~16
- **Normal Lv 16 (máximo)** — XP: 24.800; Partidas (perfil mixto*): ~20

*Perfil: 3 partidas muriendo en la 15, 7 en la 30 y después mitad victorias (~1.633 por barra). Las zonas de recompensa, élites, bounty y Dead End suman ~10% más.

## MD 14 — Optimización y game feel

### A. Optimización (`c616aa4`)

Medición:

- Escenario: oleada 41, velocidad x3, 12 torretas (incluidos War Banner y Warden), 6 tiles extra, vida infinita, feedback activo. Lo arma `Core/BenchmarkScenario.cs`, que solo se activa con `-benchmark` en la línea de comandos. Graba hasta 30 s o hasta que termina la oleada.
- Build de desarrollo (Windows, D3D11, RTX 4070 SUPER, 1920x1080 en ventana). Se genera con `Tools/Shadow Realms/Benchmark/Build Development Player` en `../TP-Produccion-Builds/Benchmark` (fuera del repo). Cada corrida escribe un `.txt` y una captura `.raw` del Profiler en `AppData/LocalLow/DefaultCompany/TP-Produccion`.
- El tiempo del Main Thread varía mucho entre corridas del mismo build (el código original dio 2,64, 5,32 y 2,73 ms), porque incluye la espera de la GPU (`Gfx.WaitForPresentOnGfxThread`). Por eso se compiló el código original en otra carpeta y se alternaron las corridas.

Antes (código original, la corrida más estable, `base2`):

- Main Thread: promedio 2,73 ms; p50 2,61; p95 3,85; p99 4,35.
- Frames de más de 16,7 ms: 0. De más de 33 ms: 0.
- GC Alloc por frame: promedio 2.582 bytes; máximo 133.270.
- Las 5 entradas más caras (Total, ms por frame): `PostLateUpdate.FinishFrameRendering` 0,79; `RenderPipelineManager.DoRenderLoop_Internal` 0,79; `Inl_UniversalRenderTotal` 0,79; `Inl_RenderCameraStack` 0,78; `Update.ScriptRunBehaviourUpdate` 0,53.
- Dentro de los scripts, lo más caro era `UIAudioManager.Update` con 0,38 ms por frame.

Después (`opt2`, corrida alternada con la anterior):

- Main Thread: promedio 2,93 ms; p50 2,86; p95 3,63; p99 3,99.
- Frames de más de 16,7 ms: 0. De más de 33 ms: 0.
- GC Alloc por frame: promedio 1.217 bytes (−53%); máximo 131.990.
- Las 5 entradas más caras (Total, ms por frame): `PostLateUpdate.FinishFrameRendering` 1,33; `RenderPipelineManager.DoRenderLoop_Internal` 0,88; `Inl_UniversalRenderTotal` 0,87; `Inl_RenderCameraStack` 0,86; `RenderSingleCameraInternal: Main Camera` 0,55.
- `Update.ScriptRunBehaviourUpdate` bajó de 0,53 a 0,17 ms por frame (−68%). `PlayerUpdateCanvases` bajó de 0,28 a 0,23.
- El promedio total no baja porque esta corrida tuvo 0,42 ms de espera de presentación de la GPU (`Gfx.WaitForPresentOnGfxThread`), que en `base2` no apareció. El otro par alternado dio 5,32 ms antes y 4,45 ms después, con GC de 3.350 a 2.145 bytes.
- No hubo picos de más de 33 ms en ninguna corrida.

Cambios:

- A1 `PathCellEffect`: caché por collider (`IPathAffectable`, `EnemyEffects`, `Enemy`, id), lista de colliders ignorados, un solo chequeo de "próximo cooldown" por enemigo antes de calcular, `GetEffective` una vez por aplicación, `PathEffectManager` cacheado en `OnEnable`, limpieza de cooldowns en `OnTriggerExit` y poda cuando hay más de 32 entradas. Probado: el daño entra en el enter, 50 stays en el mismo frame no repiten el golpe y las entradas se borran al salir.
- A2 `TurretTargeting`: `retargetInterval` 0,12 s, mantiene el objetivo mientras siga vivo, targeteable y en rango, busca en el mismo frame si se pierde, y el primer chequeo tiene un desfase aleatorio. Probado: Closest, Farthest, HighestHealth y LowestHealth eligen bien, y al matar al objetivo cambia de inmediato.
- A3 auras: las torretas no se registraban en `TurretManager` (no había ninguno en la escena). Ahora `TurretManager` se crea solo, las torretas se registran al colocarse y se desregistran al desactivarse, y existe `OnTurretsChanged`. `WarBannerAura` y `WardenAura` refrescan por evento, al subir de nivel y con un refresh de seguridad cada 2 s, con un `HashSet` y una lista reutilizados. `SynergyService.RefreshAll` itera las torretas de `TurretManager` (cada `Turret` conoce su `CellSlot`). Probado: al colocar, el banner buffea 2 torretas y el Warden protege 2; al sacar una, quedan 1 y 1.
- A4 barras de vida: empiezan ocultas, aparecen con el primer daño y se ocultan 3 s después de volver a vida llena. Los Boss no la muestran. Un solo `HealthBarBillboarder` orienta las visibles con la cámara cacheada. Partes cacheadas, sin `transform.Find` después de iniciar. Probado: oculta al aparecer, visible al primer golpe, orientación exacta, oculta 3,8 s después de curarse.
- A5 `EnemyTracker`: índice en `Enemy.TrackerIndex`, swap-remove, conteos sin LINQ y `GetActiveEnemies(List<Enemy>)`. El único bucle que mata mientras recorre (Mortar) va de atrás para adelante, así que el swap no lo afecta. `FireTurret` ya no hace `foreach` sobre la lista (generaba basura).
- A6: `Enemy.Effects`; `SpeedAura` sin `GetComponent`; `TurretSynergy` se registra en su `Turret` y los disparos de Tesla, Fire, Basic, Ballista, Mortar y Energy lo leen de ahí. El Rigidbody de los enemigos ya era kinematic, sin interpolación y con detección discreta.
- Extra: `UIAudioManager` hacía `FindObjectsByType<Button>` en cada frame y volvía a agregar los listeners. Ahora solo hace un raycast de UI al soltar el click.
- A7 niebla: GPU instancing activado en `M_Blue` y `M_Red`. **Aviso**: el proyecto usa el SRP Batcher, que tiene prioridad sobre el instancing en URP, así que en el Frame Debugger las celdas salen como SRP Batch y no como instanced (0 instanced batches). La niebla visible cuesta unos 45 draw calls y 9 SetPass. El disolve es por transform (el shader `Clouds` no tiene `_Dissolve`), así que no rompe nada. Las celdas reveladas ya se desactivaban al terminar. Para usar instancing real habría que dibujar la niebla con `Graphics.RenderMeshInstanced` o sacar ese material del SRP Batcher; no lo hice sin tu aprobación.
- Ningún `FindObjectsByType` queda en `Update`, en refresh periódicos ni en `OnTriggerStay`.

### B. Game feel (`49ce8f6`)

- B1 daño continuo de los tiles DPS:
  - `PathModifiers.dps` es daño por segundo. `PathEffectManager` reemplaza `damageCooldown` por `damageTickInterval` (0,5 s) y suma `tileDpsScale` (0,85, aprobado). Daño por tick = dps × escala × intervalo × fuerza del mundo × modificadores, en `float`, sin redondeo.
  - El tick es por enemigo (lo guarda `EnemyEffects`), no por celda: aunque el enemigo pise dos celdas a la vez, recibe un solo tick cada 0,5 s. Así es daño por segundo de verdad.
  - `IPathAffectable` suma `ApplyInstantDamage(float)`; la versión `int` llama a la nueva. N07 (`BasicTileDamage`) se toma como dps y el slow del Other World también pasa a `float`.
  - Probado: tick de 1,0 con nivel 1; 1,2 con nivel 2; 1,5 con nivel 2 + N04. Sin redondeos.
  - **Daño por cruce** de un Straight DPS de 5 celdas (`Tile-UpDPS`, dps 5) para un Goblin Minion a velocidad 1, medido en Play Mode:
    - Antes: 25 (un golpe de 5 por celda; cada celda tenía su propio cooldown de 10 s).
    - Después: 12 (12 ticks de 1,0 en unos 6 s).
  - **Aviso**: el MD suponía que antes había un solo golpe por cruce y que 0,4 daba el doble. En la medición real el valor nuevo es la mitad del anterior. Para igualarlo, `tileDpsScale` tendría que ser 0,85; para el doble, 1,7. **Aprobado 0,85**: el cruce da 25,5 (12 ticks de 2,125), igual que antes pero continuo. Hay que actualizar en el GDD que el dps de los tiles es daño por segundo con escala 0,85.
  - **Aviso**: la defensa es plana por golpe. Con ticks de 1, un élite Armored (+3) no recibe daño de los tiles. Ver [[Defensa de los enemigos]].
- B2 números de daño: escuchan el nuevo evento `EnemyHealth.OnAnyDamageTaken` (con la fuente del daño) y acumulan por enemigo en una ventana de 0,25 s (para tiles, 0,25 s + el intervalo del tick). El número crece con un punch de 1,1 y pasa al estilo grande al superar `bigHitThreshold`. Probado: durante el cruce de un tile DPS hubo un solo número activo, que fue sumando los ticks.
- B3 giro de los enemigos: `Slerp` con `1 - exp(-turnSharpness × dt)`, `turnSharpness` 12. Con el mismo tiempo de juego (0,15 s) queda el mismo ángulo a x1 y a x3 (14,9°); antes quedaban 6,8° y 38°.
- B4 estados visibles (`EnemyStatusVisuals`, lo agrega el pool):
  - Slow: tinte azul por `MaterialPropertyBlock` (`_BaseColor`) según el porcentaje, y el `Animator` a `CurrentSpeedMultiplier`.
  - Stun: partículas girando sobre la cabeza y el `Animator` en 0.
  - Exposed: anillo pulsante del color del mundo contrario.
  - `HitFlash` usa la emisión del material, así que no se pisan. Con el bounty activo, el tinte parte del dorado. Todo se apaga al volver al pool.
  - Probado en Play Mode (capturas): tinte 0,45 con slow 0,6, animator 0,4; stun con partículas y animator 0; anillo rojo en Normal.
- B5 preview de la próxima oleada: `WavePreviewUI` en el HUD, mientras no hay oleada en curso. Lee `WaveRecipeList`, agrupa por tipo, muestra ícono y cantidad, borde naranja para MiniBoss y rojo para Boss, y tooltip con nombre y habilidad. Los íconos se generaron con `Tools/Shadow Realms/Bake Enemy Icons` (nuevo campo `EnemyData.icon`, 15 íconos en `Assets/Sprites/EnemyIcons`). Probado: oleada 1 = 10 Minion; oleada 15 = 7 Sprint, 18 Minion, 10 Big, 1 Boss, igual que `WaveList.asset`.
- B6 aviso de spawn: 1 s antes de cada grupo, una luz y partículas (`SpawnWarningPulse`, por `VfxPool`) en cada salida que va a usar el grupo, en rojo y más grande si trae MiniBoss o Boss. Usa tiempo escalado. Si la espera entre grupos es de 1 s o más, el aviso entra en esa espera; si no, el grupo sale un poco más tarde. El primer grupo de cada oleada sale 1 s después. `warningLeadSeconds` en `SpawnManager` (0 lo apaga). Probado: con una salida, el aviso cae en esa salida; con un Fork T (2 salidas), un aviso en cada una.
- B7 preview del camino: al hacer hover sobre una salida, el fantasma muestra "Path N cells (+D) Ts", el camino más corto entre todas las salidas después de colocar. Se calcula con las distancias de `RunnerService` más un BFS dentro del layout. `TileOptionButton` muestra las celdas de camino del layout ("5 cells" a "9 cells") en lugar de "+N cells". Probado: con un Fork de dos salidas de 29 celdas, colocar en una deja la otra como la más corta (+0); un Serpent en una salida única daría 38 (+9).
- B8 límite de voces: `SfxLimiter` (5 instancias por clip, 0,04 s entre reproducciones, pitch ±0,06, volumen ±10%, configurables en `FeedbackSettings`) con un pool de `AudioSource` que copia el mixer de la torreta. Los únicos SFX de esos grupos que existen en el juego son los impactos de Basic, Fire y Tesla; los golpes y muertes de enemigos no tienen sonido y los orbes usan `EssenceChime`, que queda afuera. Probado en la oleada 41 a x3: 123 reproducidos, 60 descartados, máximo 5 a la vez.
- B9 resumen de partida: `Core/RunStats.cs` registra daño y kills por tipo de torreta y por layout de tile, el nivel máximo al final y la oleada. `EnemyHealth.TakeDamage` tiene sobrecargas con `Component source` (las viejas siguen funcionando) y la fuente queda en `Enemy.LastHitSource`. ResultScene muestra la torreta MVP y el tile MVP con daño, nivel y kills, y "Wave N / 45 (%)". Probado: "wave 41/45 (91%), Mortar 3155 de daño Lv 1, UpDPS 5042 de daño Lv 2". El puntaje numérico queda pendiente de decisión ([[Puntaje en ResultScene]]).
- B10 cámara lenta a velocidad alta: con x2 o x3, el cambio de mundo no aplica la cámara lenta (la aberración y el crossfade siguen) y la del boss dura la mitad. Toggle `slowMotionAtHighSpeed` en `FeedbackSettings` (apagado). El cambio de mundo pasó a un método `SwitchWorld()`. Probado: a x3 no hay cámara lenta (factor 1); a x1 sí (0,3).
- Compila sin errores; los únicos warnings son los 9 `CS0414` de antes.

## MD 15 — Balance, ritmo y recorte

Implementado el 2026-11-16, bloques A a F de corrido, a pedido ("hacerlos todos automáticamente"). Un commit por bloque; D y E van juntos porque comparten `ProgressionStore`.

**No probado en Play Mode**: el servidor UnityMCP no conectó en esta sesión. La compilación se verificó con `dotnet build` sobre `Assembly-CSharp-Editor.csproj` después de cada bloque: 0 errores y los mismos 9 `CS0414` de antes. Con Unity abierto, al volver al Editor va a recompilar y puede pedir recargar GameScene (la edité desde disco).

### A. Datos de balance y decisiones abiertas (`3e054db` + `eb249e9`)

- A1 torretas:
  - `sniperTurret.asset`: `fireRate` 0,1 → 0,4. Confirmado: `TurretShooter` dispara cada `1 / fireRate` y el raycast hace `damage`, así que el daño por segundo pasa de 1,7 a 6,8.
  - `PurifierTurret.asset`: **no aplicado**. El haz hace `damage × (1 / fireRate)` por tick y hace un tick cada `1 / fireRate`, así que el daño por segundo real es `damage` (8), no `damage × fireRate` (40). Bajarlo a 2 lo dejaría en 2 de daño por segundo. Fórmula real: daño por segundo = `damage` (x3 contra enemigos con escudo de vida). **Decisión (2026-11-16): queda en 8.**
- Daño por segundo de nivel 1, calculado desde el código (sin afinidad, sin sinergias, sin modificadores):
  - Basic: 7 (proyectil de 7 por segundo).
  - Fire: 2 mientras quema; la quemadura hace como máximo `damage` (4) por enemigo, a `damage × 0,5` por segundo. Un objetivo nuevo reinicia la quemadura.
  - Tesla: 4 por objetivo; encadena hasta 3 objetivos (12 en total).
  - Sniper: 6,8 (antes 1,7).
  - Energy: 2, más 2 de energía por segundo para la barra.
  - Mortar: 4,9 en área (radio 1,5).
  - Ballista: 5 al primero, perfora con −10% por enemigo (mínimo 50%).
  - Rift Cannon: 6, sube hasta 18 (+8% por segundo en el mismo mundo, tope +200%).
  - War Banner: 0 (buff).
  - Purifier: 8 (24 contra escudos).
  - Guillotine: 8% de la vida máxima por golpe cada 4 s (2% por segundo) contra comunes; 4% contra MiniBoss y 1% contra Boss.
  - Reaper: 6 (fuera del release).
  - Warden: 0 (fuera del release).
  - La afinidad suma 30% en su mundo y resta 20% fuera.
- A2 enemigos: Goblin Sprint velocidad 2; MiniBoss Goblin 0,8; Black Knight 0,9; Progenitor 1,0; Vampire vida 80; Goblin King 2.500; Necromancer 6.000; Fallen Angel 15.000.
  - La forma fantasma del Black Knight es un multiplicador (`Ability_SecondLifeBerserk.speedMultiplier`). Para que no quede lenta lo subí de 5 a 9,5 en `EnemyMiniBossPrefab2`: 0,9 × 9,5 = 8,55, igual que antes (1,7 × 5 = 8,5).
- A3 `Ability_HealOnAllyDeath` (`Enemies/Abilities/HealOnAllyDeath.cs`, mismo patrón que las demás): cuando muere un enemigo a menos de 2,5 se cura 15% de su vida máxima. Usa `Enemy.OnAnyEnemyKilled` y el contexto (`Enemy.Effects`), sin búsquedas por evento. Respeta el anti-heal (`IsHealBlocked`). VFX: el `healPulseVfx` del Evil Eye por `VfxPool`. Agregada al prefab `DirectEnemy3` (el que usa `MinionVampire.asset`) y descripción actualizada.
- A4 Guillotine: `bossPercentMultiplier` 0,25 sobre la parte porcentual solo contra Boss (Boss, Boss2, Boss3). MiniBoss sin cambios. El texto de la torreta muestra los tres porcentajes.
- A5 curva de nivel: clase `LevelCurve` (en `ITurretDupeSystem.cs`) con `Multiplier(nivel) = 1 + factor × log2(nivel)`. `levelCurveFactor` es `[SerializeField]` en `TurretDupeSystem` (0,35). `GetLevelBonus` mantiene la firma y devuelve el incremento de ese nivel, así la suma da el multiplicador. Torretas: daño, rango y cadencia. Tiles (`TileLevelData`): daño, slow y stun, con el slow topeado en 0,9 en `PathCellEffect`.
  - Daño por segundo de la Basic, antes → después: nivel 1: 7 → 7; nivel 2: 9,7 → 12,8; nivel 4: 16,2 → 20,2; nivel 8: 34,4 → 29,4; nivel 16: 91 → 40,3. Antes subían daño (+20% por nivel) y cadencia (+15%) por separado; ahora los dos usan el mismo multiplicador.
  - Daño por cruce de un Straight DPS, antes → después: nivel 1: 25,5 → 25,5; nivel 2: 30,6 → 34,4; nivel 4: 40,8 → 43,4; nivel 8: 61,2 → 52,3; nivel 16: 102 → 61,2. Un tile DPS de nivel 4 hace 1,70 veces el daño del nivel 1.
- A6 tiles Basic: `TileDupeSystem.IsLevelable` (sin efecto en `defaultPathMods` ni en `perCellOverrides`). Esos layouts no suman copias, no muestran `Lv X` ni barra de copias (botón, barra y tooltip) y LN1 no los agrupa. N07 no se toca (usa `PathCellEffect.IsBasicCell`).
- A7 defensa: los 15 `EnemyData` ya tenían `defense` 0. Armored ahora reduce el daño 30% (`armoredDamageReduction`, con `FormerlySerializedAs` del campo viejo) como multiplicador en `EnemyHealth.TakeDamage`. La etiqueta del élite muestra "Armored: takes 30% less damage".
- A8 zoom y niebla:
  - `CameraController` reescrito: la rueda mueve la cámara sobre su eje de vista entre `minHeight` 10 y `maxHeight` 32, con suavizado. FOV fijo en 60 (`fixedFov`, el valor con el que arranca la cámara de GameScene). WASD escala con la altura.
  - `radiusInTiles` 8 → 6 (script y escena).
  - **Aviso**: con FOV 60 y la cámara a 45°, ver la grilla inicial completa (13 × 13 tiles de 5,25) centrada en el core pide unos 48 de altura, no 32. `fitFogAtMaxZoom` sube `maxHeight` sola al crear la niebla y lo deja en el log. Si preferís otro FOV, cambiá `fixedFov`.
  - El plano Fog viejo queda como fondo.
  - `RewardZoneSystem` sigue usando `ZoomNormalized` (ahora por altura).

### B. Ritmo: 30 oleadas y modificadores cada 5 (`962662e`)

- `WaveList.asset` reordenado a 30 oleadas con el mapeo del MD; copia en `WaveList_45.asset`. MiniBoss en 5, 9, 15, 19, 25 y 29; Boss en 10, 20 y 30.
- `wavesToWin` 30 en GameScene y en `GameManager.prefab` (tenía 20). `maxWaves` 30 en `WaveManager` (script, escena y `Managers.prefab`).
- Fuente única del tamaño de zona: `WaveManager.WavesPerZone` (`wavesPerZone` 10), `GetZone(wave)`, `IsBossWave(wave)` e `IsMiniBossWave(wave)` (lee la receta). Reemplazado en `EliteSpawnRules` (se fue su `wavesPerZone` 15), `BountySpawner` (se fueron `bossWaves` y `wavesPerZone`), `LegendaryTrigger` (ahora `legendaryAfterZones` 1 y 2), `DayNightController` (15/30), `EventUIController` (%3, %5, %15), `RunStats` (45). `BenchmarkScenario` pasa de la oleada 41 a la 27 (la misma receta).
  - No había nada por zona en VFX de muerte, `BossFeedback`, música ni `ResultSceneController`.
- El bounty sigue desde la oleada 4 y nunca en oleadas de Boss.
- Por zona (esencias base y duración de spawn):
  - Zona 1: 173 enemigos, 296 esencias, 224 s.
  - Zona 2: 627 enemigos, 980 esencias, 272 s.
  - Zona 3: 1.170 enemigos, 1.985 esencias, 548 s.
  - Total: 3.261 esencias (antes 4.698) y unos 17 minutos de spawn.
- B2: `everyNWaves` 5 (script y escena): elecciones después de 5, 10, 15, 20 y 25. El legendario sale después de 10 y 20, antes que el común. El aviso "Modifier in N waves" usa el intervalo nuevo (`ModifierWaveTrigger.Interval`).
- B3: `GameModifiersManager.GetOfferOptions` completa hasta 3 con modificadores del otro modo; si no hay ninguno, no abre el panel ni pausa. Lo usan el trigger de oleada y el Extra pick. **Nota**: N02 y O02 agregan opciones de tiles y torretas, no de modificadores; la regla se aplicó al Extra pick, que es la única opción extra de modificadores.
- B4: `ModifierSO` tiene `requiresAnyTurret`, `requiresAnyTileEffect` y `requiresBasicTile` (el enum `TileEffectKind` no tiene `None`). `GetAvailable` descarta los que no cumplen con `RunLoadout`. Asignados en O06, O07, O08, O09, N04, N05, N06, N08 y N07.

### C. Economía dentro de la partida (`1fa6c22`)

- C1 `SwitchMechanic/EssenceBarCharger.cs`, agregado al GameObject `ShiftWorldManager` de GameScene. Escucha `OnBlueEssenceGained` / `OnRedEssenceGained` de `WorldSwitchPoints` (entra todo: kills, élites, bounty, Dead End, N11, etc.). Carga = cantidad × `chargePerEssence` 0,4.
  - No existía un método público de carga (la energía de `TurretEnergy` entra por `WorldEnergyRegistry` como velocidad, y N15 escribía el campo directo). Agregué `ShiftingWorldMechanic.AddCharge(bar, cantidad)`, que devuelve lo que no entró; N15 ahora lo usa también.
  - Lo que no entra mientras el panel está abierto o la barra está llena se guarda hasta 100 y se aplica al cerrar el panel (`OnBarReset`).
  - Barras extra sin modificadores (esencias base × 0,4 / 100): oleada 3: 0,04; oleada 10: 0,42; oleada 20: 1,01; oleada 27: 1,04. Van solo a la barra del modo en que se mata.
- C2 carriles: no existe `SpawnPointService`; el equivalente es `GridGenerator.GetSpawnPoints()`. `ShiftingWorldMechanic` multiplica la velocidad de llenado (activa y pasiva de las dos barras) por `1 + laneBonus × (salidas − 1)`, `laneBonus` 0,10, y recalcula al colocar un tile. HUD: `Lanes: N (+X% build speed)` cuando N > 1 (`ShiftingWorldUI.lanesLabel`; si está vacío lo crea debajo de las barras). Tooltip de tiles con salidas extra: "+1 enemy lane, +10% build speed".
  - Reparto de enemigos entre carriles: **se dividen**. `SpawnManager` saca cada enemigo de la siguiente salida en round-robin (los Boss, de la más lejana). No cambié nada.
- C3 `RewardTable`: Free copy (50), Bar surge (30), Extra pick (20). La tabla vieja era 25 azul / 25 rojo / copia de torreta / copia de tile / extra pick. Free copy elige al azar entre torretas y tiles colocados que suben de nivel (del mazo); si no hay, da Bar surge. N12 y LN2 dan +1 copia en Free copy (descripciones actualizadas).
- C4 zonas Cursed: `RewardZoneKind`. Una de cada tres zonas generadas (la 3.ª de las iniciales). Borde rojo. Al reclamarla da dos recompensas y `SpawnManager.QueueCursedPack` mete en la próxima oleada 6 comunes de la zona actual, todos élite (Hasted en zona 1), por la salida más cercana a la zona, con aviso de spawn. Toast "Cursed zone claimed: elite pack incoming". El preview de oleada muestra el pack con borde rojo.
- C5 bounty: sin cambios; sus esencias cargan la barra por C1. La copia gratis sigue usando `FreeTileDupe` / `FreeTurretDupe`.
- El XP de fin de partida sale de los mismos totales de `WorldSwitchPoints`.

### D. Recorte de contenido y meta-progresión (`96f7792`, junto con E)

- `UnlockTable.asset` reescrito con la tabla de 10 niveles por barra. Afuera: Warden, Reaper, `Tile-UpDPS-Normal`, `Tile-UpSlow-Other`, `Tile-UpExposure`. No se borró ningún asset. Como no están en la tabla, `IsUnlocked` da `false` aunque un save viejo los tenga, y el Progression y el Loadout no los muestran.
  - Mapeo de nombres: Straight = `Tile-Up*`, Curve = `Tile-Left*`, T = `Tile-Up-Left*`, Cross = `Tile-alldirections*`.
  - `Tools/Shadow Realms/Create Progression Assets` actualizado a la misma tabla, para que no la pise con la vieja.
- `SynergyTable.asset`: Purifier con Anti-heal y +50% de daño; Rift Cannon con cualquier efecto (carga x1,5).
- Nivel máximo: sale de la tabla (10 y 10). `ProgressionStore` recorta el nivel y el XP: el XP sobrante se descarta, y un save con más XP se recorta una sola vez al cargar. El panel muestra "Lv 10 — MAX". El mazo guardado con contenido recortado se completa con contenido inicial (`LoadoutStore` ya lo hacía).
- D3 hitos: `first_boss_zone1`, `first_boss_zone2` (matar al Boss, por `RunStats`) y `first_victory`. +300 XP (`ProgressionSettings.milestoneXp`) a las dos barras, una sola vez por id. ResultScene muestra "First time: Goblin King defeated  +300 XP".
  - Partida perfecta de 30 oleadas: 3.261 esencias base (unas 1.630 por barra si se reparte el tiempo) + 900 XP por barra en hitos la primera vez.
  - Partidas para nivel 10 (5.700 XP) en las dos barras, sin élites, bounty ni modificadores y repartiendo mitad y mitad: ganando, 3; muriendo en la oleada 20, unas 9 (638 por barra más el hito del primer Boss); muriendo en la oleada 10, entre 40 y 60 (95 a 148 por barra). Los élites (x3), el bounty y las zonas suben esos números.

### E. Niveles Collapse (`96f7792`)

- `ProgressionStore.MaxCollapseUnlocked` (0 a 10). Ganar en el nivel máximo desbloqueado abre el siguiente.
- Selector "Collapse: N" con flechas en `LoadoutPanelUI` (oculto con 0); el valor viaja en `RunLoadout.CollapseLevel` y se recuerda.
- `Progression/CollapseTableSO.cs` y `Scriptable Object/Progression/CollapseTable.asset` (asignado en `ProgressionSettings`): +12% vida, +3% velocidad, +10% esencias por nivel; +3 puntos de élite en 3, 6 y 9 (en todas las zonas); −1 vida máxima del core en 5 y 10.
- Se aplica al iniciar la partida en `GameModifiersManager` como aporte fijo (no cuenta como modificador elegido). No existía un multiplicador de vida de enemigos: agregué `ModifierStat.EnemyHealth` (al final del enum) y se aplica en `Enemy.ResetEnemy`. En Collapse 3 un Goblin Minion tiene 20 × 1,36 = 27,2.
- HUD: "Collapse N" junto al número de oleada. ResultScene: el nivel jugado y "Collapse N+1 unlocked".

### F. Presentación y legibilidad (`b017f6f`)

- F1 `UI/WorldNames.cs`: "Mortal Realm", "Shadow Realm", "Mortal Essence", "Shadow Essence". Reemplazado en Progression, Loadout, ResultScene, tutorial, tooltips de tiles y torretas, toasts, contadores de esencias (GameScene y `Canvas.prefab`) y descripciones de N11, N13, N15 y O13.
- F2 `UI/EffectPaletteSO.cs` y `Scriptable Object/UI/EffectPalette.asset`, con los colores del MD. Se lee con `EffectPaletteSO.Current` (referenciado en `ProgressionSettings`, que está en Resources), así que no hace falta asignarlo a mano. Usado en: colores de tiles de los íconos y el fantasma (`TileIconPalette.GetPathColor`), tintes de slow y stun y anillo de exposed (`EnemyStatusVisuals`), color de la sinergia en el fantasma de torreta, bordes de zonas normales y Cursed, aviso de spawn, bordes de Boss y pack Cursed en el preview, dorado del bounty y colores de barras de `UiKit`. El stun pasa de amarillo a blanco eléctrico.
- F3 el preview de oleada es `UI/WavePreviewUI.cs` (no `UIController`). Punto Mortal o Shadow en la esquina y línea "Vulnerable in: ..." en el tooltip.
  - `vulnerableIn` actual de los 15 enemigos: todos Neutral salvo Skull (`FastSkeleton`), Shadow Realm, y Nightmare (`FastVampire`), Mortal Realm.
- F4 onda: ampliada en `WorldShiftPostFX` (el pulso existente del cambio de mundo). Un Canvas overlay con un anillo generado en runtime que nace en el core proyectado y cubre la pantalla en `rippleDuration` 0,45 s (tiempo unscaled), con el color del mundo de destino. Si `Options_CameraShake` está en 0, es un fundido de 0,2 s. No hizo falta Renderer Feature. La cámara lenta a x2 y x3 sigue como en el MD 14. **Falta medir FPS** en el benchmark.

### Criterios de aceptación

Ninguno se verificó en Play Mode (sin UnityMCP). Verificado por código y datos:

- A: lista de daño por segundo en este reporte; Goblin Sprint 2 contra Minion 1; MiniBoss más lentos que sus minions (0,8 < 1; 0,9 < 1,25; 1,0 < 1,25); Vampire con anti-heal; Guillotine 1% contra 4%; Basic sin nivel y DPS de nivel 4 = 1,70; Armored recibe daño de tiles.
- B: 30 oleadas con Boss en 10, 20 y 30; 5 elecciones y legendario en 10 y 20; élites 0% / 6% / 12% por `GetZone`; sin 15, 30 ni 45 de zona en `Assets/Scripts`.
- C, D, E y F: implementados; falta probarlos en una partida real, y los bloques B y C necesitan el panel de modificadores del MD 04.

### Checklist del Editor (MD 15)

1. Al volver a Unity, recargar GameScene si lo pide (se editaron `GameScene.unity`, `Canvas.prefab`, `GameManager.prefab`, `Managers.prefab`, `DirectEnemy3.prefab` y `EnemyMiniBossPrefab2.prefab` desde disco).
2. GameScene → `ShiftWorldManager`: verificar que tenga `EssenceBarCharger` (agregado por YAML; las referencias se buscan solas).
3. Opcional: `ShiftingWorldUI.lanesLabel` con un TMP propio para el texto de carriles. Si está vacío, se crea debajo de las barras.
4. `Collapse N` usa el texto de oleada del HUD; el selector del Menu se arma solo en `LoadoutPanelUI`. No hace falta nada.
5. Renderer Feature para la onda: no hizo falta.
6. `EffectPalette.asset` ya está asignado en `ProgressionSettings`. No hay que asignarlo en escenas.
7. `RewardZoneSystem.icons`: agregar íconos para `FreeCopy` y `BarSurge`.
8. Si se vuelve a correr la herramienta de assets de modificadores, revisar que no borre `requiresAnyTurret`, `requiresAnyTileEffect` y `requiresBasicTile`.
9. Correr el benchmark (`-benchmark`, ahora oleada 27) para medir la onda y las barras.

## Checklist del Editor

### GameScene — Panel de modificadores (MD 04)
1. Crear un Canvas (o usar el del HUD) → hijo `ModifierPanel` (Image de fondo oscuro, a pantalla completa, **desactivado**) → hijo `CardContainer` con `HorizontalLayoutGroup`.
2. Crear 2 prefabs de card: `ModifierCardNormal` y `ModifierCardOther`. Cada uno con `Button`, `ModifierCardUI` y, en sus campos, `nameText` (TMP), `descriptionText` (TMP) e `iconImage` (Image).
3. Agregar `ModifierPanelSelection` en un GameObject activo (no dentro del panel desactivado). Asignar `panel` = ModifierPanel, `cardContainer` = CardContainer, `cardNormalWorldPrefab` y `cardOtherWorldPrefab`.
4. En `Managers/Game Modifier` → `ModifierWaveTrigger.panel`: asignar ese `ModifierPanelSelection`. Si queda vacío, lo busca solo.
5. Opcional: asignar un `icon` (Sprite) en los 30 assets de `Assets/Scriptable Object/Modifiers/`.

### GameScene — HUD de modificadores activos (MD 04)
1. GameObject con `ActiveModifiersHUD` → `iconContainer` (con `HorizontalLayoutGroup`, por ejemplo arriba a la izquierda), `iconPrefab` (un `Image` de 40×40 con Raycast Target activado), `tooltipRoot` (panel desactivado), `tooltipTitle` y `tooltipDescription` (TMP).

### GameScene — Opciones extra y reroll (MD 04)
1. `ShiftingWorldUI.tileButtons`: agregar un 4.º botón (duplicar uno de los 3) para N02. Hacer lo mismo en `turretButtons` para O02.
2. Botón **Reroll** en el panel de tiles → asignarlo en `ShiftingWorldUI.tileRerollButton` y su TMP en `tileRerollLabel`. Se oculta solo si no hay rerolls.

### GameScene — Niebla (MD 05)
1. Opcional: prefab `FogTile` con la raíz cubriendo 1×1 en XZ (por ejemplo un hijo Quad con rotación X 90), **sin collider**, layer `Fog`, material con GPU instancing. Asignarlo en `FogOfWar → FogOfWarSystem.fogTilePrefab`.
2. Revisar `heightOffset` (0.3) y los materiales `M_Blue` / `M_Red`, que hoy son los del plano viejo.

### GameScene — Zonas de recompensa (MD 06)
1. Prefab `RewardZone`: GameObject con `RewardZone` y `LineRenderer`, material unlit amarillo emisivo en `borderMaterial`, y un hijo `SpriteRenderer` asignado a `icon`.
2. En `RewardZones → RewardZoneSystem`: asignar `zonePrefab` e `icons` (un sprite por `RewardType`). Opcionales: `toastText` (TMP en el HUD), `claimVfxPrefab`, `claimAudioSource` + `claimClip`.

### Menu — Progression y Loadout (MD 13)
- Los paneles se construyen en runtime. Si querés un diseño propio, reemplazá `ProgressionPanelUI` / `LoadoutPanelUI` por prefabs.
- Las cámaras `CameraLab` y los objetos `MapAnimationLab` / `MapAnimationWorkshop` siguen en la escena con sus nombres viejos.

### Menu — Mejoras General (MD 07, obsoleto)
1. Duplicar el panel de la lista Laboratory (o Workshop) → en su `UpgradeListUI` poner `category = General`, mismo `repository`. Conectar `UpgradeDetailUI.listUI` a esa lista, o duplicar también el detalle.
2. Agregar un botón en el menú para abrir ese panel, igual que Laboratory / Workshop.

### Panel de tile seleccionado (MD 03)
- No existe un panel como `TurretInfoPanel` para tiles. El nivel y el progreso se ven en las opciones del panel de tiles. Si querés un panel al clickear un tile colocado, es una tarea nueva.

### GameScene — Botones de opción (MD 08)
1. Ya armé un layout base en los 6 botones: preview de 64 px arriba, nombre chico, "Lv X", badge "LEVEL UP!" en la esquina y "+N cells" arriba a la izquierda. El MD sugiere un preview de 96–128 px: si agrandás el botón, agrandá `Preview`.
2. Revisar los 5 íconos de `Assets/Sprites/TurretIcons/`. Para regenerarlos: **Tools/Shadow Realms/Bake Turret Icons (Force)**.
3. Opcional: ajustar colores en `Assets/Scriptable Object/Tiles/TileIconPalette.asset` y el material `Assets/Materials/Ghost/M_Ghost.mat`.

### Niebla — disolve real (MD 09 E)
1. Abrir `Assets/Shader/Clouds.shadergraph`. Activar **Alpha Clipping** en Graph Settings.
2. Agregar las propiedades `_Dissolve` (Float, 0..1) y `_DissolveDirection` (Vector3), con esos reference names exactos.
3. Alpha Clip Threshold = `_Dissolve`. Alpha = `Simple Noise(UV × 8)` mezclado con `Dot(Position(World).xz − centro, _DissolveDirection.xz)` normalizado.
4. Con eso, `FogOfWarSystem` usa el disolve del shader en lugar de la animación de escala.

### Torretas (MD 09 C)
1. En cada prefab de `Assets/Prefabs/Turrets/`, asignar `TurretShotFeedback.barrel` a la pieza que debería retroceder (hoy solo la Tesla la detecta sola).

### Torretas nuevas (MD 10)
1. Reemplazar los modelos provisorios por modelos propios cuando los haya: en cada prefab `Turret<Nombre>Prefab`, cambiar los hijos visuales y mantener los componentes. Volver a correr **Bake Turret Icons (Force)**.
2. Opcional: asignar `TurretShotFeedback.barrel` en Mortar, Ballista, Guillotine y Reaper para el retroceso.

### Audio (MD 09 B y E)
1. Opcional: asignar clips reales en `EssenceChime.clip` (ShiftWorldManager), `RewardZoneSystem.claimClips` (uno por `RewardType`), `LevelUpFeedback.levelUpClip` y `ShiftingWorldAudio.unavailableClip`. Sin clip, se usan tonos generados.
