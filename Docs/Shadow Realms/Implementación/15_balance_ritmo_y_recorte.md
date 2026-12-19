---
tags: [shadow-realms, implementacion]
md: "15"
estado: "Implementado"
---

> [!info] Seguimiento
> [[MD15 Balance, ritmo y recorte]] — ver [[Backlog]]. Diseño en [[GDD]]. Origen: análisis de diseño y mercado del 2026-11-16.

# 15 — Balance, ritmo de partida y recorte

> Leé primero [[00_PROMPT]]. Al terminar cada bloque, actualizá la nota [[MD15 Balance, ritmo y recorte]] en `Seguimiento/Backlog/` y el [[REPORTE_IMPLEMENTACION]].

Depende de los MD 01 a 14. Se implementa por bloques **A → F**, con un commit por bloque (`feat: MD15 <bloque> <nombre>`) y parando después de cada uno para que lo pruebe en Play Mode.

**Importante sobre las rutas:** este MD se escribió leyendo solo el vault (`Docs/Shadow Realms`), sin abrir `Assets/`. Los nombres de clases y assets salen de [[Arquitectura]], de las fichas de `Juego/` y del reporte. Antes de editar, verificá cada ruta y nombre; si algo no existe o se llama distinto, usá el equivalente real y anotalo en el reporte. Si el cambio choca con cómo funciona el código, frená y explicame el conflicto.

Todos los valores numéricos son iniciales. Van en campos `[SerializeField]` o en los assets, nunca hardcodeados, para poder ajustarlos sin tocar código.

## Objetivo

1. Corregir datos de balance que hoy rompen roles (torretas, velocidades, jefes).
2. Bajar la duración de la partida a 25–35 minutos: 30 oleadas en vez de 45.
3. Menos elecciones de modificador y con más peso: cada 5 oleadas en vez de cada 3.
4. Que las esencias sirvan dentro de la partida: además de ser XP, cargan la barra del modo activo.
5. Cerrar las decisiones abiertas (curva de nivel, tiles Basic, defensa, zoom).
6. Recortar contenido para el release y comprimir la meta-progresión a 10 niveles por barra.
7. Agregar niveles de dificultad post-victoria.

## Contexto en el GDD

Cambia las secciones 1.9, 2.1.1, 2.2.1, 2.3, 2.3.1, 2.4, 2.4.1, 2.4.2, 2.5, 2.5.2, 2.5.3, 2.6.1, 2.6.3, 2.6.4 y 2.6.5. La actualización del GDD es parte de este MD (ver "Documentación" al final).

---

## A. Datos de balance y decisiones abiertas

### A1. Torretas (`Assets/Scriptable Object/Turrets/Turrets/`)

- `sniperTurret.asset`: `fireRate` 0.1 → **0.4**. Hoy hace 1.7 de daño por segundo contra 7 de la Basic.
- `PurifierTurret.asset`: `damage` 8 → **2**. Hoy hace 40 de daño por segundo con rango 7.
- Antes de cambiar nada, confirmá en el código que el daño por segundo efectivo es `damage × fireRate` para estas dos (la Purifier usa un haz continuo). Si no lo es, no apliques el cambio y pasame la fórmula real.
- Poné en el reporte una lista con el daño por segundo de nivel 1 de las 13 torretas, calculado desde el código, no desde el asset.

### A2. Enemigos (`Assets/Scriptable Object/Enemies/Zone1..3/`)

- `FastGoblin.asset`: velocidad 1 → **2**. Hoy es igual de rápido que el Minion.
- `MiniBossGoblin.asset`: velocidad 1.5 → **0.8**.
- `MiniBossSkeleton.asset` (Black Knight): velocidad 1.7 → **0.9**. La forma fantasma después de revivir mantiene su velocidad alta actual; verificá que sea un multiplicador y que no quede lenta.
- `MiniBossVampire.asset` (Progenitor): velocidad 1.7 → **1.0**.
- `MinionVampire.asset`: vida 50 → **80**.
- `BossGoblin.asset`: vida 1000 → **2500**.
- `BossSkeleton.asset` (Necromancer): vida 2000 → **6000**.
- `BossVampire.asset` (Fallen Angel): vida 5000 → **15000**.

### A3. Identidad de la zona 3: `Ability_HealOnAllyDeath`

Hoy Vampire y Skeleton son el mismo enemigo con otro modelo.

1. Crear `Assets/Scripts/Enemies/Abilities/HealOnAllyDeath.cs`, con el mismo patrón que las otras habilidades de esa carpeta.
2. Cuando muere un enemigo a menos de `radius` (inicial 2.5), el dueño se cura `healPercent` (inicial 0.15) de su vida máxima. Respeta el anti-heal de `EnemyEffects`.
3. Usar `Enemy.OnAnyEnemyKilled` y `Enemy.Effects`; sin `GetComponent` ni `FindObjectsByType` por evento (reglas del MD 14).
4. Asignarla a `MinionVampire.asset` y actualizar su `abilityDescription`: `"Heals 15% of its health when a nearby enemy dies."`.
5. VFX: reutilizar el de curación del Evil Eye desde `VfxPool`.

### A4. Guillotine contra jefes

En el script de la Guillotine (`Turret/Variants/`), agregar `[SerializeField, Range(0f, 1f)] private float bossPercentMultiplier = 0.25f` y aplicarlo a la parte porcentual del daño cuando el objetivo es Boss. MiniBoss sin cambios.

### A5. Curva de bonus por nivel (cierra [[Curva de bonus por nivel]])

En `TurretLevelData.GetLevelBonus(level)` (`Turret/DupeSystem/ITurretDupeSystem.cs`), reemplazar el crecimiento lineal por rendimientos decrecientes:

- multiplicador objetivo de cada stat que hoy escala = `1 + levelCurveFactor × log2(level)`, con `levelCurveFactor` inicial **0.35**.
- Referencia: nivel 1 = 1.00; nivel 2 = 1.35; nivel 4 = 1.70; nivel 8 = 2.05; nivel 16 = 2.40.
- Mantener la firma y el significado del valor de retorno, para que `TurretLevelApplier` y `TileLevelApplier` no cambien. Si hoy devuelve el bonus y no el multiplicador, devolver `levelCurveFactor × log2(level)`.
- Los tiles usan la misma función. Si un efecto tiene tope natural (slow), verificar que no pase de 0.9.
- Poner en el reporte el daño por segundo de la Basic y el daño por cruce de un Straight DPS en los niveles 1, 2, 4, 8 y 16, antes y después.

### A6. Tiles Basic no suben de nivel (cierra [[Tiles Basic al subir de nivel]])

1. En `TileDupeSystem`, un layout sin efecto (`defaultPathMods` vacío y sin `perCellOverrides` con efecto) no suma copias ni sube de nivel.
2. `TileOptionButton` y el panel de tile seleccionado no muestran `Lv X` ni la barra de copias para esos layouts.
3. LN1 Unified Ground no los agrupa.
4. N07 Toxic Trail sigue funcionando igual.

### A7. Defensa y élite Armored (cierra [[Defensa de los enemigos]])

1. `defense` queda en 0 en los 15 `EnemyData`. No se asignan valores base.
2. En `EliteController`, el afijo Armored deja de sumar +3 de defensa y pasa a reducir el daño recibido un **30%** (`armoredDamageReduction = 0.3f`), aplicado en `EnemyHealth.TakeDamage` como multiplicador. Motivo: un tick de tile DPS es de unos 2.1 de daño y cualquier defensa plana lo anula.
3. Texto del afijo en la UI: `"Armored: takes 30% less damage"`.

### A8. Zoom y niebla (cierra [[Niebla, zoom y plano Fog viejo]])

1. El zoom de la cámara deja de cambiar solo el FOV: la rueda mueve la cámara a lo largo de su eje de vista, entre `minHeight` (el actual, 10) y `maxHeight` (inicial 32), con suavizado. El FOV queda fijo en el valor actual de zoom medio.
2. WASD sigue funcionando; la velocidad de paneo escala con la altura.
3. `FogOfWarSystem.radiusInTiles` 8 → **6**.
4. Con el zoom al máximo se tiene que ver la grilla de niebla completa cuando la cámara está centrada en el core.
5. El plano `Fog` viejo de 400×400 se queda como fondo.

### Criterios de aceptación del bloque A

- [ ] Lista de daño por segundo de las 13 torretas en el reporte.
- [ ] El Goblin Sprint llega al core antes que un Minion que salió a la vez.
- [ ] Los tres MiniBoss son más lentos que los minions de su zona.
- [ ] Un Vampire se cura cuando muere otro enemigo cerca, y no se cura si pasó por un tile Anti-heal.
- [ ] La Guillotine le saca a un Boss un cuarto de lo que le saca a un MiniBoss en porcentaje.
- [ ] Un tile Basic no muestra nivel; un tile DPS de nivel 4 hace 1.70 veces el daño del nivel 1.
- [ ] Un élite Armored recibe daño de los tiles DPS.
- [ ] Zoom máximo: se ve toda la niebla.

---

## B. Ritmo: 30 oleadas y modificadores cada 5

### B1. `WaveList.asset` pasa de 45 a 30 oleadas

Tres zonas de 10. MiniBoss en la oleada 5 y 9 de cada zona, Boss en la 10. No se editan las recetas: se conservan estas y se reordenan. Antes de tocar el asset, duplicarlo como `WaveList_45.asset`.

- **Zona 1** — nueva 1 = vieja 1; 2 = 3; 3 = 4; 4 = 6; 5 = 5; 6 = 8; 7 = 9; 8 = 12; 9 = 10; 10 = 15.
- **Zona 2** — nueva 11 = vieja 17; 12 = 18; 13 = 21; 14 = 24; 15 = 20; 16 = 23; 17 = 27; 18 = 29; 19 = 25; 20 = 30.
- **Zona 3** — nueva 21 = vieja 32; 22 = 34; 23 = 33; 24 = 38; 25 = 35; 26 = 39; 27 = 41; 28 = 43; 29 = 40; 30 = 45.

Se eliminan las viejas 2, 7, 11, 13, 14, 16, 19, 22, 26, 28, 31, 36, 37, 42 y 44 (relleno y oleadas de un solo tipo de soporte).

Además:

1. `wavesToWin` = 30 en GameScene **y** en `GameManager.prefab` (hoy el prefab tiene 20).
2. Buscar en todo `Assets/Scripts/` los números 15, 30 y 45 y cualquier `/ 15` o `% 15` usados como tamaño de zona (élites por zona en `EliteController`, VFX de muerte por zona, `BossFeedback`, `LegendaryTrigger`, `BountySpawner`, música, `ResultSceneController`). Reemplazarlos por una única fuente: `WaveManager.WavesPerZone` (`[SerializeField] int wavesPerZone = 10`) y `WaveManager.GetZone(wave)`.
3. El bounty sigue desde la oleada 4 y nunca en oleadas de Boss.
4. Poner en el reporte, por zona, la suma de esencias base y de duración de spawn nuevas.

### B2. Modificadores cada 5 oleadas

1. `ModifierWaveTrigger.everyNWaves` = **5**. Se dispara después de las oleadas 5, 10, 15, 20 y 25: 5 elecciones por partida.
2. `LegendaryTrigger`: después de las oleadas 10 y 20 (Boss de zona 1 y 2), usando `WavesPerZone`. El legendario se muestra antes que el modificador común, como hoy.
3. El aviso `"Modifier in N waves"` del HUD usa el intervalo nuevo.

### B3. Pool con menos de 3 opciones

En `GameModifiersManager.GetAvailable` o en quien arma las opciones del panel:

1. Si el modo activo tiene menos de 3 modificadores disponibles, completar hasta 3 con disponibles del otro modo, elegidos al azar.
2. Si entre los dos modos hay menos de 3, mostrar los que haya. Si hay 0, no abrir el panel ni pausar.
3. Lo mismo para las opciones extra de N02/O02.

### B4. Filtrar modificadores por el mazo

1. En `ModifierSO`, agregar dos campos opcionales: `TurretType[] requiresAnyTurret` y `TileEffectKind[] requiresAnyTileEffect`.
2. `GetAvailable` descarta un modificador si tiene requisitos y `RunLoadout` no contiene ninguna torreta o ningún tile con ese efecto.
3. Asignar en los assets:
   - `O06_Wildfire`: Fire.
   - `O07_ChainLightning`: Tesla.
   - `O08_Deadeye`: Sniper.
   - `O09_PowerGrid`: Energy.
   - `N04_BurningGround`: efecto DPS.
   - `N05_FrozenGround`: efecto Slow.
   - `N06_ShockStones`: efecto Stun.
   - `N08_LingeringCurse`: Slow o Stun.
4. N07 Toxic Trail requiere al menos un tile sin efecto en el mazo; resolverlo con un valor `None`/`Basic` del enum si existe, o con un bool `requiresBasicTile`.

### Criterios de aceptación del bloque B

- [ ] La partida termina con victoria al superar la oleada 30; Boss en 10, 20 y 30.
- [ ] El panel de modificadores aparece 5 veces; el legendario, después de la 10 y la 20.
- [ ] Élites: 0% en oleadas 1–10, 6% en 11–20, 12% en 21–30.
- [ ] Con solo el contenido inicial desbloqueado, las 5 elecciones muestran 3 opciones.
- [ ] Sin Tesla en el mazo, O07 no aparece nunca.
- [ ] No queda ningún 15, 30 o 45 hardcodeado como tamaño de zona.

---

## C. Economía dentro de la partida

### C1. Las esencias cargan la barra del modo activo

Hoy las barras se llenan solo por tiempo (y por `TurretEnergy`). Las esencias siguen siendo la XP de fin de partida y, además:

1. Crear `Assets/Scripts/SwitchMechanic/EssenceBarCharger.cs` (MonoBehaviour en GameScene).
2. Se suscribe a los eventos de ganancia de esencias que ya existen (`OnBlueEssenceGained` / `OnRedEssenceGained` en `WorldSwitchPoints`, o el equivalente actual). Así entra todo: kills, élites x3, Reaper, bounty, Dead End, zonas y modificadores de esencias.
3. Esencia azul → barra de tiles. Esencia roja → barra de torretas. Carga = `amount × chargePerEssence`, con `[SerializeField, Min(0f)] private float chargePerEssence = 0.4f`, en las mismas unidades que usa N15 Shift Charge (15 = 15% de la barra). Usar el mismo método público por el que entra la energía de `TurretEnergy`; no escribir el campo de la barra directo.
4. Si la barra ya está llena y hay un panel abierto, la carga sobrante se guarda hasta un máximo de una barra (`maxBankedCharge = 100`) y se aplica al cerrar el panel.
5. No lo cambies de 0.4 hasta que yo lo apruebe. Medí y poné en el reporte cuántas barras extra da en las oleadas nuevas 3, 10, 20 y 27 sin modificadores.

### C2. Carriles abiertos

Hoy un tile con varias salidas (T, Cross, Fork) abre carriles de spawn sin dar nada a cambio.

1. En el sistema que llena las barras (`ShiftingWorldMechanic` o donde esté la velocidad de llenado), multiplicar la velocidad de las dos barras por `1 + laneBonus × (openExits - 1)`, con `laneBonus` inicial **0.10** y `openExits` = `SpawnPointService.GetSpawnPoints().Count`, mínimo 1.
2. Recalcular al colocar un tile.
3. HUD: junto a las barras, `"Lanes: N (+X% build speed)"` cuando N > 1.
4. Tooltip de Fork/T/Cross: `"+1 enemy lane, +10% build speed"` por salida extra. Tooltip de Dead End: `"Closes this lane, +15 essences"` (sin cambios; ahora esas esencias cargan la barra por C1).
5. Decime en el reporte cómo se reparten hoy los enemigos entre carriles (se dividen o se multiplican). No lo cambies.

### C3. Zonas de recompensa con premio dentro de la partida

En la `RewardTable` de `RewardZoneSystem`:

1. Sacar la recompensa de solo esencias (hoy 10 azul + 10 rojo).
2. Tabla nueva, con pesos:
   - **Free copy** (peso 50): +1 copia a un tile o torreta ya colocado, al azar. Si no hay nada colocado que suba de nivel, pasa a Bar surge.
   - **Bar surge** (peso 30): llena las dos barras.
   - **Extra pick** (peso 20): abre el panel de modificadores una vez, con las reglas de B3.
3. N12 Pathfinder y LN2 Cartographer: su bonus de recompensa pasa a ser +1 copia extra en Free copy; en las otras dos no cambia nada.

### C4. Zona de riesgo

1. Nuevo tipo de zona en `RewardZoneSystem`: `RewardZoneKind { Normal, Cursed }`. Al generar las zonas, 1 de cada 3 es Cursed (mínimo 1 si hay 3 o más).
2. Borde **rojo** en vez de amarillo, visible con las mismas reglas que las normales.
3. Al cubrirla con un tile: da dos recompensas de la tabla de C3 y marca la próxima oleada como maldita, con un pack extra de `cursedPackSize` (inicial 6) enemigos comunes de la zona actual, todos élite, saliendo por la salida más cercana a la zona.
4. Toast: `"Cursed zone claimed: elite pack incoming"`. El preview de la próxima oleada (MD 14 B5) muestra el pack con borde rojo.
5. En la zona 1 (sin élites) el pack usa el afijo Hasted.

### C5. Bounty

Sin cambios de valores: sus 30 esencias ahora cargan la barra por C1. Verificar que la opción "free copy" siga funcionando.

### Criterios de aceptación del bloque C

- [ ] Matar enemigos en modo Normal sube la barra de tiles además del contador de esencias; en modo Other, la de torretas.
- [ ] O15 Horde Bounty llena las barras claramente más rápido.
- [ ] Con 3 salidas abiertas, las barras se llenan 20% más rápido y el HUD lo muestra; al cerrar una con Dead End baja a 10%.
- [ ] Ninguna zona da solo esencias.
- [ ] Una zona Cursed da dos recompensas y la oleada siguiente trae el pack de élites.
- [ ] El XP de fin de partida sigue saliendo de los mismos totales de esencias.

---

## D. Recorte de contenido y meta-progresión

No se borra ningún asset, prefab ni script. Lo recortado sale de `UnlockTable.asset`, y por lo tanto del Loadout y de la partida. `LoadoutStore` ya descarta lo que no está desbloqueado.

### D1. Contenido que sale del release

- Torretas: **Warden** y **Reaper**.
- Tiles: **Straight DPS (Normal-locked)**, **Straight Slow (Other-locked)** y **Straight Exposure**.
- Sinergias que dependían de eso, en `SynergyTable.asset`:
  - Purifier: Exposure → **Anti-heal**, bonus +50% de daño.
  - Rift Cannon: World-locked → **cualquier efecto**, mismo bonus (carga x1.5).
- El panel Progression y el Loadout no muestran siluetas de lo recortado.
- `ProgressionStore.IsUnlocked` devuelve `false` para lo recortado aunque un save viejo lo tenga.

### D2. `UnlockTable.asset`: 10 niveles por barra

Contenido inicial sin cambios (tiles Straight Basic, Curve Basic, Straight DPS; torretas Basic, Fire, Tesla; modificadores N01, N02, N04, N09, N13, O01, O02, O03, O04, O10).

Barra Normal:

- **Nivel 2**: Straight Slow, T Basic, N05.
- **Nivel 3**: Curve DPS, Straight Stun, N06.
- **Nivel 4**: Serpent, Curve Slow, N03.
- **Nivel 5**: Plaza, Curve Stun, N10.
- **Nivel 6**: Dead End, Fork T, N14.
- **Nivel 7**: Hybrid Slow+DPS, T DPS, T Slow, N07, legendario LN1.
- **Nivel 8**: Hybrid Stun+DPS, T Stun, Curve Anti-heal, N08, N11.
- **Nivel 9**: Cross Basic, Cross DPS, N12, legendario LN2.
- **Nivel 10**: Cross Slow, Cross Stun, N15, legendario LN3.

Barra Other World:

- **Nivel 2**: Sniper, O05.
- **Nivel 3**: Mortar, O11.
- **Nivel 4**: Ballista, O13.
- **Nivel 5**: Energy, O09.
- **Nivel 6**: War Banner, O06.
- **Nivel 7**: Guillotine, O07, legendario LO1.
- **Nivel 8**: Purifier, O08, O12.
- **Nivel 9**: Rift Cannon, O14, legendario LO2.
- **Nivel 10**: O15, legendario LO3.

Además:

1. Nivel máximo de cada barra = 10. Si el máximo sale de la tabla, alcanza con el asset; si está hardcodeado (16 / 14), pasarlo a derivarse de la tabla.
2. Saves existentes: nivel mayor a 10 se recorta a 10 y el XP sobrante se descarta. Un mazo guardado con contenido recortado se completa con contenido inicial.
3. `XpCurve.asset` no cambia (baseXp 20, exponent 2): nivel 10 = 5.700 XP por barra.

### D3. XP por hitos

1. En `ProgressionStore`, agregar hitos de una sola vez (se guardan por id): `first_boss_zone1`, `first_boss_zone2`, `first_victory`.
2. Cada hito da `milestoneXp` (inicial **300**) a las **dos** barras, sumado en ResultScene después de las esencias, con una línea propia: `"First time: Goblin King defeated  +300 XP"`.
3. Poner en el reporte el XP total de una partida perfecta de 30 oleadas y cuántas partidas hacen falta para el nivel 10 de las dos barras muriendo en la oleada 10, 20 y ganando.

### Criterios de aceptación del bloque D

- [ ] Warden, Reaper y los 3 tiles recortados no aparecen en Progression, Loadout ni partida, con save nuevo y con save viejo.
- [ ] Purifier y Rift Cannon muestran su sinergia nueva en el fantasma y en el panel.
- [ ] Las dos barras llegan como máximo a nivel 10 y todo lo de la lista se desbloquea en el nivel indicado.
- [ ] Matar al primer Boss por primera vez da el hito una sola vez.
- [ ] 0 scripts faltantes y 0 referencias rotas en escenas y prefabs.

---

## E. Niveles de dificultad post-victoria

Cierra [[Empezar desde una zona]] con la opción (a): no se hace. Lo reemplaza esto.

1. `ProgressionStore`: `MaxCollapseUnlocked` (int, 0 al inicio, tope 10). Ganar una partida en el nivel N desbloquea el N + 1.
2. Panel Loadout: selector `"Collapse: 0"` con flechas, de 0 a `MaxCollapseUnlocked`. Oculto si `MaxCollapseUnlocked` es 0. El valor elegido viaja en `RunLoadout.CollapseLevel`.
3. Crear `Assets/Scripts/Progression/CollapseTableSO.cs` y `Assets/Scriptable Object/Progression/CollapseTable.asset`. Por nivel, acumulativo:
   - vida de enemigos +12%;
   - velocidad de enemigos +3%;
   - esencias ganadas +10% (compensa con más carga de barra y más XP).
   - En los niveles 3, 6 y 9, además: +3 puntos de probabilidad de élite en todas las zonas (incluida la 1).
   - En los niveles 5 y 10, además: la vida máxima del core baja 1.
4. Aplicarlo con los multiplicadores que ya existen en `GameModifiersManager` (enemy health / speed / essence), como un aporte fijo que se suma al iniciar la partida y no cuenta como modificador elegido.
5. HUD: `"Collapse N"` junto al número de oleada si N > 0. ResultScene: muestra el nivel y, si se desbloqueó el siguiente, `"Collapse N+1 unlocked"`.

### Criterios de aceptación del bloque E

- [ ] Sin victorias, el selector no se ve.
- [ ] Ganar en Collapse 0 desbloquea el 1 y queda guardado al reiniciar el juego.
- [ ] En Collapse 3 un Goblin Minion tiene 20 × 1.36 de vida y hay élites en la zona 1.

---

## F. Presentación y legibilidad

### F1. Un solo nombre por mundo

Solo textos de UI y tutorial; no se renombra ninguna clase, enum ni asset.

- Modo Normal → `"Mortal Realm"`.
- Modo Other World → `"Shadow Realm"`.
- Reemplazar en HUD, tooltips, tutorial, Loadout, Progression y ResultScene toda variante: Normal Mode, Normal World, Other World, Other World Mode, Dark Mode, Dark World.
- Las esencias pasan a llamarse `"Mortal Essence"` (azul) y `"Shadow Essence"` (roja).
- Centralizar los dos nombres en una clase estática `WorldNames` para no repetir strings.

### F2. Paleta fija de efectos

1. Crear `Assets/Scripts/UI/EffectPaletteSO.cs` y `Assets/Scriptable Object/UI/EffectPalette.asset` con un color por `TileEffectKind` y tres colores de sistema:
   - DPS: naranja `#FF7A1A`.
   - Slow: cian `#3FD0FF`.
   - Stun: blanco eléctrico `#E8F0FF`.
   - Anti-heal: verde `#7BC043`.
   - Exposure: violeta `#A66BFF`.
   - Reward (zonas normales, bounty): amarillo `#FFD23F`.
   - Threat (Boss, aviso de spawn, zona Cursed): rojo `#E5383B`.
   - Mortal `#4FA3FF` y Shadow `#FF4D6D` para barras y esencias.
2. Usarlo en: íconos de `TileOptionButton`, tintes de estado de `EnemyEffects` (MD 14 B4), íconos de sinergia, bordes de zonas, aviso de spawn y preview de oleada. Reemplazar los colores hardcodeados que haya en esos scripts.
3. Si hoy el Stun usa amarillo, pasa al blanco eléctrico: el amarillo queda solo para recompensas.

### F3. Vulnerabilidad por mundo en el preview de oleada

En el preview de la próxima oleada (`UI/UIController.cs`, MD 14 B5):

1. Si `EnemyData.vulnerableIn` no es neutral, mostrar en la esquina del ícono un punto del color Mortal o Shadow.
2. El tooltip agrega la línea `"Vulnerable in: Mortal Realm"` o `"Vulnerable in: Shadow Realm"`.
3. Poner en el reporte la lista de los 15 enemigos con su `vulnerableIn` actual, para sumarla a las fichas.

### F4. Onda al cambiar de mundo

1. Al cambiar de mundo, una onda expansiva en pantalla que nace en la posición del core proyectada a pantalla y cubre todo en `rippleDuration` (inicial 0.45 s, tiempo unscaled), con el color del mundo de destino.
2. Implementarla sobre el pulso visual que ya existe al cambiar de mundo (ampliarlo, no duplicarlo). Si hace falta un Full Screen Pass de URP, dejá el paso del Renderer Feature en el checklist del Editor.
3. Respeta la opción `Options_CameraShake` como "reducir efectos": si está apagada, la onda es un fundido simple de 0.2 s.
4. A velocidad x2 y x3 no hay cámara lenta (como ya hace el MD 14).

### Criterios de aceptación del bloque F

- [ ] En ninguna pantalla aparecen "Normal Mode", "Other World", "Dark Mode" ni variantes.
- [ ] Slow, Stun y DPS usan el mismo color en el botón de tile, el tinte del enemigo y el ícono de sinergia.
- [ ] El preview de oleada marca en qué mundo es vulnerable cada enemigo.
- [ ] La onda se ve al cambiar de mundo y no baja los FPS en el escenario de benchmark.

---

## Documentación (al terminar todos los bloques)

Formato del vault: texto y listas, sin tablas ni imágenes.

1. `Diseño/GDD.md`: actualizar las secciones nombradas en "Contexto en el GDD" y agregar las entradas del Changelog con la fecha de cada bloque.
2. `Diseño/Oleadas.md`: regenerar desde `WaveList.asset` (30 oleadas).
3. `Juego/`: regenerar las fichas de torretas y enemigos tocados; marcar las fichas de contenido recortado con `estado: "Fuera del release"` sin borrarlas; regenerar los desbloqueos.
4. `Decisiones/`: pasar a `Resuelta` y completar la sección Decisión en [[Curva de bonus por nivel]], [[Tiles Basic al subir de nivel]], [[Defensa de los enemigos]], [[Niebla, zoom y plano Fog viejo]] y [[Empezar desde una zona]]. [[Puntaje en ResultScene]]: resuelta como "sin puntaje numérico; lo reemplazan los niveles Collapse".
5. `Implementación/REPORTE_IMPLEMENTACION.md`: sección "MD 15" por bloque, con las mediciones pedidas y el checklist del Editor.

## Checklist del Editor que espero en el reporte

- GameScene: `EssenceBarCharger`, texto de carriles en el HUD, texto `Collapse N`.
- Menu: selector de Collapse en el panel Loadout.
- Renderer Feature de la onda, si hizo falta.
- Asignación de `EffectPalette.asset` donde no se pueda desde código.

## Fuera de alcance (no lo hagas en este MD)

- Armar el panel de modificadores y su HUD en GameScene: sigue siendo el checklist pendiente del MD 04 y lo hago yo en el Editor. Los bloques B y C dependen de que exista; mientras tanto probá con el panel armado en runtime, como en el MD 12 D.
- Modelos nuevos de torretas. Queda como tarea de arte: un pedestal común y un sigilo emisivo distinto por torreta ([[Modelos de las torretas T1–T8]]).
- Paletas de iluminación por mundo y rediseño de la UI.
- Reescribir el render de la niebla.
- Puntaje numérico, oleadas infinitas y fusión de torretas.

## Pendiente de decisión

Nada. Los valores marcados como iniciales se ajustan después de probar cada bloque.
